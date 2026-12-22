const prefix = "housearchitekt-rust-recovery:";

export function listRecoveries() {
  const recoveries = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const json = localStorage.getItem(key);
    if (json !== null) recoveries.push({ key, json });
  }
  return recoveries;
}

export function saveRecovery(key, json) {
  localStorage.setItem(key, json);
}

export function removeRecovery({ key, json }) {
  if (localStorage.getItem(key) === json) localStorage.removeItem(key);
}

export function recoveryKey() {
  return `${prefix}${crypto.randomUUID()}`;
}

export function watchRecoveries(update) {
  window.addEventListener("storage", (event) => {
    if (event.storageArea === localStorage && (event.key === null || event.key.startsWith(prefix))) {
      update();
    }
  });
}

function variantFile(json, name) {
  const fileName = `${name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")}.json`;
  return new File([json], fileName, { type: "application/json" });
}

export function downloadVariant(json, name) {
  const file = variantFile(json, name);
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveVariantFile(json, name) {
  if (typeof window.showSaveFilePicker !== "function") {
    downloadVariant(json, name);
    return;
  }
  const file = variantFile(json, name);
  let handle;
  try {
    handle = await window.showSaveFilePicker({
      suggestedName: file.name,
      types: [{ description: "Projekt JSON", accept: { "application/json": [".json"] } }],
    });
  } catch (error) {
    if (error.name === "AbortError") return;
    throw error;
  }
  const writable = await handle.createWritable();
  try {
    await writable.write(file);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
}
