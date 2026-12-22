const databaseName = "HouseArchitektRust";
const variantsStore = "variants";
const settingsStore = "settings";
const activeKey = "activeVariant";

export async function openVariantStorage() {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(variantsStore, { keyPath: "id" });
      request.result.createObjectStore(settingsStore);
    };
    request.onsuccess = () => resolve(request.result);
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
    activate(id) {
      return transaction([variantsStore, settingsStore], "readwrite", (tx, result) => {
        const request = tx.objectStore(variantsStore).getKey(id);
        request.onsuccess = () => {
          if (request.result !== undefined) {
            tx.objectStore(settingsStore).put(id, activeKey);
            result(true);
          } else {
            result(false);
          }
        };
      });
    },
    save(record) {
      return transaction(variantsStore, "readwrite", (tx, result) => {
        const store = tx.objectStore(variantsStore);
        const request = store.get(record.id);
        request.onsuccess = () => {
          const previous = request.result;
          // Revize patří k ID projektu. Smazaný projekt se opožděným zápisem neobnoví.
          if (previous && Number.isSafeInteger(previous.revision) && previous.revision < record.revision) {
            store.put(record);
            result(true);
          } else {
            result(previous?.revision === record.revision && previous.json === record.json);
          }
        };
      });
    },
    remove(id) {
      return transaction([variantsStore, settingsStore], "readwrite", (tx) => {
        const settings = tx.objectStore(settingsStore);
        const active = settings.get(activeKey);
        active.onsuccess = () => {
          if (active.result === id) settings.delete(activeKey);
          tx.objectStore(variantsStore).delete(id);
        };
      });
    },
  };
}
