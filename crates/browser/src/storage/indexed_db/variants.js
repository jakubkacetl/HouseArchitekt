const databaseName = "HouseArchitektRust";
const variantsStore = "variants";
const settingsStore = "settings";
const assetsStore = "attachments";
const activeKey = "activeVariant";
const marker = "house-asset:";

function pack(json, id) {
  const project = JSON.parse(json);
  const attachments = new Map();
  let changed = false;
  for (const floor of project.floors ?? []) {
    const underlay = floor.underlay;
    if (underlay && typeof underlay.image === "string" && underlay.image.startsWith("data:image/")) {
      const key = `${id}/${floor.id}/underlay`;
      attachments.set(key, underlay.image);
      underlay.image = marker + key;
      changed = true;
    }
    for (const route of floor.installations ?? []) {
      const record = route.record;
      if (record && typeof record.photo === "string" && record.photo.startsWith("data:image/")) {
        const key = `${id}/${floor.id}/${route.id}/photo`;
        attachments.set(key, record.photo);
        record.photo = marker + key;
        changed = true;
      }
    }
  }
  return { json: changed ? JSON.stringify(project) : json, attachments };
}

function hydrate(record, attachments) {
  if (!record) return record;
  if (typeof record.json !== "string") throw new Error("Záznam neobsahuje JSON projektu.");
  if (!record.json.includes(marker)) return record;
  const project = JSON.parse(record.json);
  const images = new Map(attachments.map(item => [item.id, item.data]));
  function image(value) {
    if (typeof value !== "string" || !value.startsWith(marker)) return value;
    const stored = images.get(value.slice(marker.length));
    if (!stored) throw new Error("Příloha varianty chybí.");
    return stored;
  }
  for (const floor of project.floors ?? []) {
    if (floor.underlay) floor.underlay.image = image(floor.underlay.image);
    for (const route of floor.installations ?? []) {
      if (route.record) route.record.photo = image(route.record.photo);
    }
  }
  return { ...record, json: JSON.stringify(project) };
}

function matches(record, expected) {
  return record?.id === expected.id && record.revision === expected.revision &&
    (record.json === expected.json || record.json === pack(expected.json, expected.id).json);
}

export async function openVariantStorage() {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(variantsStore)) request.result.createObjectStore(variantsStore, { keyPath: "id" });
      if (!request.result.objectStoreNames.contains(settingsStore)) request.result.createObjectStore(settingsStore);
      if (!request.result.objectStoreNames.contains(assetsStore)) request.result.createObjectStore(assetsStore, { keyPath: "id" });
    };
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Databázi blokuje jiné připojení."));
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
  database.onversionchange = () => database.close();

  function transaction(stores, mode, action) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(stores, mode);
      let readResult;
      tx.oncomplete = () => readResult instanceof Error ? reject(readResult) : resolve(readResult);
      tx.onabort = () => reject(tx.error ?? new Error("Transakce byla přerušena."));
      action(tx, (result) => { readResult = result; });
    });
  }

  return {
    close() {
      database.close();
    },
    load() {
      return transaction([variantsStore, settingsStore, assetsStore], "readonly", (tx, result) => {
        const variants = tx.objectStore(variantsStore).getAll();
        const active = tx.objectStore(settingsStore).get(activeKey);
        const attachments = tx.objectStore(assetsStore).getAll();
        attachments.onsuccess = () => {
          const damaged = [];
          const records = variants.result.map(item => {
            try { return hydrate(item, attachments.result); }
            catch (error) {
              damaged.push({ id: item.id, reason: error.message ?? String(error) });
              return item;
            }
          });
          result({ variants: records, activeId: active.result ?? null, damaged });
        };
      });
    },
    create(record) {
      const packed = pack(record.json, record.id);
      return transaction([variantsStore, settingsStore, assetsStore], "readwrite", (tx) => {
        tx.objectStore(variantsStore).add({ ...record, json: packed.json });
        for (const [id, data] of packed.attachments) tx.objectStore(assetsStore).put({ id, data });
        tx.objectStore(settingsStore).put(record.id, activeKey);
      });
    },
    read(id) {
      return transaction([variantsStore, assetsStore], "readonly", (tx, result) => {
        const request = tx.objectStore(variantsStore).get(id);
        const attachments = tx.objectStore(assetsStore).getAll();
        attachments.onsuccess = () => {
          try { result(hydrate(request.result, attachments.result)); }
          catch (error) { result(error); }
        };
      });
    },
    activate(expected) {
      return changeExisting([variantsStore, settingsStore], expected, (tx) => {
        tx.objectStore(settingsStore).put(expected.id, activeKey);
      });
    },
    save(expected, json) {
      const revision = expected.revision + 1;
      if (!Number.isSafeInteger(revision)) throw new Error("Byl dosažen limit revizí varianty.");
      const record = { id: expected.id, revision, json };
      const packed = pack(json, expected.id);
      return changeExisting([variantsStore, assetsStore], expected, (tx) => {
        const store = tx.objectStore(assetsStore);
        const keys = store.getAllKeys();
        keys.onsuccess = () => {
          for (const key of keys.result) if (key.startsWith(`${expected.id}/`) && !packed.attachments.has(key)) store.delete(key);
        };
        for (const [id, data] of packed.attachments) store.put({ id, data });
        tx.objectStore(variantsStore).put({ ...record, json: packed.json });
        return record;
      });
    },
    remove(expected) {
      return changeExisting([variantsStore, settingsStore, assetsStore], expected, (tx) => {
        const store = tx.objectStore(assetsStore);
        const keys = store.getAllKeys();
        keys.onsuccess = () => {
          for (const key of keys.result) if (key.startsWith(`${expected.id}/`)) store.delete(key);
        };
        const settings = tx.objectStore(settingsStore);
        const active = settings.get(activeKey);
        active.onsuccess = () => {
          if (active.result === expected.id) settings.delete(activeKey);
        };
        tx.objectStore(variantsStore).delete(expected.id);
      });
    },
  };

  function changeExisting(stores, expected, change) {
    return transaction(stores, "readwrite", (tx, result) => {
      const request = tx.objectStore(variantsStore).get(expected.id);
      request.onsuccess = () => {
        const current = request.result;
        // Revize i obsah musí odpovídat obálce, kterou karta skutečně četla nebo zapsala.
        if (matches(current, expected)) {
          result({ status: "saved", record: change(tx) });
        } else {
          result({ status: "conflict" });
        }
      };
    });
  }
}
