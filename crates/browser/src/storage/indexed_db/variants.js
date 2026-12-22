const databaseName = "HouseArchitektRust";
const variantsStore = "variants";
const settingsStore = "settings";
const activeKey = "activeVariant";

function matches(record, expected) {
  return record?.id === expected.id && record.revision === expected.revision && record.json === expected.json;
}

export async function openVariantStorage() {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(variantsStore, { keyPath: "id" });
      request.result.createObjectStore(settingsStore);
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
      tx.oncomplete = () => resolve(readResult);
      tx.onabort = () => reject(tx.error ?? new Error("Transakce byla přerušena."));
      action(tx, (result) => { readResult = result; });
    });
  }

  return {
    close() {
      database.close();
    },
    load() {
      return transaction([variantsStore, settingsStore], "readonly", (tx, result) => {
        const variants = tx.objectStore(variantsStore).getAll();
        const active = tx.objectStore(settingsStore).get(activeKey);
        active.onsuccess = () => result({ variants: variants.result, activeId: active.result ?? null });
      });
    },
    create(record) {
      return transaction([variantsStore, settingsStore], "readwrite", (tx) => {
        tx.objectStore(variantsStore).add(record);
        tx.objectStore(settingsStore).put(record.id, activeKey);
      });
    },
    read(id) {
      return transaction(variantsStore, "readonly", (tx, result) => {
        const request = tx.objectStore(variantsStore).get(id);
        request.onsuccess = () => result(request.result);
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
      return changeExisting(variantsStore, expected, (tx) => {
        tx.objectStore(variantsStore).put(record);
        return record;
      });
    },
    remove(expected) {
      return changeExisting([variantsStore, settingsStore], expected, (tx) => {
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
