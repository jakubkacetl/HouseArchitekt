import { recoveryKey, removeRecovery, saveRecovery } from "./recovery.js";

const savedState = "Uloženo v prohlížeči.";
export const conflictState = "Konflikt varianty. Záznam v databázi se změnil nebo byl odstraněn v jiné kartě.";

export function variantDraft(id, json, base = null) {
  return { id, json, base, saveState: base ? savedState : "", conflict: false };
}

export function createDraftStorage(openStorage, update, updateRecoveries) {
  let connection;

  async function withStorage(action) {
    const opening = connection ??= openStorage();
    let storage;
    try {
      storage = await opening;
      return await action(storage);
    } catch (error) {
      if (connection === opening) {
        connection = undefined;
        storage?.close();
      }
      throw error;
    }
  }

  function backUp(draft, error) {
    draft.retry = !draft.conflict;
    draft.backupKey ??= recoveryKey();
    try {
      saveRecovery(draft.backupKey, draft.json);
      draft.backupJson = draft.json;
      draft.saveState = `${error} Lokální záloha je uložená.`;
      updateRecoveries();
    } catch (backupError) {
      draft.saveState = `${error} Lokální zálohu nelze uložit. ${backupError.message ?? backupError} Stáhněte JSON nebo si zkopírujte jeho obsah.`;
    }
  }

  async function save(draft) {
    if (draft.conflict) {
      backUp(draft, conflictState);
      return;
    }
    while (draft.base?.json !== draft.json) {
      const { id, base, json } = draft;
      draft.retry = false;
      draft.saveState = "Ukládám variantu…";
      update(draft);
      try {
        const next = await withStorage(async (storage) => {
          if (base) return storage.save(base, json);
          const record = { id, revision: 1, json };
          await storage.create(record);
          return { status: "saved", record };
        });
        if (next.status === "conflict") {
          draft.conflict = true;
          backUp(draft, conflictState);
          return;
        }
        draft.base = next.record;
      } catch (error) {
        backUp(draft, `Zápis do databáze selhal. ${error.message ?? error}`);
        return;
      }
    }
    draft.retry = false;
    draft.saveState = savedState;
    if (draft.backupJson !== undefined) {
      try {
        removeRecovery({ key: draft.backupKey, json: draft.backupJson });
        draft.backupJson = undefined;
        updateRecoveries();
      } catch (error) {
        draft.saveState = `${savedState} Starší zálohu nelze odstranit. ${error.message ?? error}`;
      }
    }
  }

  function persist(draft) {
    draft.pending ??= save(draft).finally(() => {
      draft.pending = null;
      update(draft);
    });
    return draft.pending;
  }

  return { withStorage, persist, backUp };
}
