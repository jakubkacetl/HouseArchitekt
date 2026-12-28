const mm = value => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value);
const activeFloor = project => project.floors.find(f => f.id === project.active) ?? project.floors[0];
const assembly = floor => (floor.ceiling ?? []).reduce((sum, layer) => sum + layer.mm, 0);

export function startLevels(root, { getActive, onCommit, cancelOthers }) {
  const field = id => root.querySelector(`#level-${id}`);
  const form = field("floor-form"), mode = field("mode"), name = field("name");
  const z = field("z"), height = field("height"), status = field("status");
  const confirm = field("confirm"), cancel = field("cancel"), rows = field("rows");
  const assemblyKind = field("assembly-kind"), layerAction = field("layer-action");
  const layerIndex = field("layer-index"), layerName = field("layer-name"), layerMm = field("layer-mm");
  const foundationBottom = field("foundation-bottom"), foundationTop = field("foundation-top");
  let pending = false;

  function current() { return JSON.parse(getActive().json); }
  function cancelAll() {
    const wasPending = pending;
    if (pending) getActive()?.editor.cancel_level_preview();
    pending = false;
    confirm.disabled = cancel.disabled = true;
    if (wasPending && getActive()) {
      table(current()); showAssembly(current());
      status.textContent = "Náhled zrušen bez zápisu.";
      status.removeAttribute("data-error");
    }
  }
  function showAssembly(project) {
    const floor = activeFloor(project);
    const layers = floor?.[assemblyKind.value] ?? [];
    field("assembly-summary").textContent = floor ?
      `${floor.name}: ${layers.length ? layers.map(layer => `${layer.name} ${layer.mm} mm`).join(" + ") : "bez vrstev"}; celkem ${mm(layers.reduce((sum, layer) => sum + layer.mm, 0))} mm.` : "";
    const previous = layerIndex.value;
    layerIndex.replaceChildren(...layers.map((layer, index) => new Option(`${index + 1}. ${layer.name}`, String(index))));
    if (layers.some((_, index) => String(index) === previous)) layerIndex.value = previous;
    const foundation = project.foundation;
    field("foundation-summary").textContent = foundation ?
      `Spodní ${mm(foundation.bottom * 1000)} mm, horní ${mm(foundation.top * 1000)} mm.` : "Základy nejsou zadané.";
  }
  function syncLayerFields() {
    const layers = activeFloor(current())?.[assemblyKind.value] ?? [];
    const layer = layers[Number(layerIndex.value)];
    layerName.disabled = !["add", "rename"].includes(layerAction.value);
    layerMm.disabled = !["add", "thickness"].includes(layerAction.value);
    layerIndex.disabled = layerAction.value === "add";
    layerName.value = layerAction.value === "add" ? "" : layer?.name ?? "";
    layerMm.value = layerAction.value === "add" ? "10" : layer?.mm ?? "";
  }
  function table(stored, proposal = null) {
    const original = new Map(stored.floors.map(f => [f.id, f]));
    const proposed = new Map((proposal?.floors ?? []).map(f => [f.id, f]));
    rows.replaceChildren();
    for (const floor of [...stored.floors].sort((a, b) => a.z - b.z)) {
      const next = proposal ? proposed.get(floor.id) : floor;
      const row = document.createElement("tr");
      const cells = [floor.name, `${mm(floor.z * 1000)} mm`,
        next ? `${mm(next.z * 1000)} mm${next.z !== floor.z ? " · změna" : ""}` : "Odstraněno",
        next ? `${mm(next.height * 1000)} mm` : "—",
        next ? `${mm(assembly(next))} mm` : "—"];
      for (const value of cells) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      if (next && (next.z !== floor.z || next.height !== floor.height || assembly(next) !== assembly(floor))) row.dataset.changed = "";
      rows.append(row);
    }
    for (const floor of proposal?.floors ?? []) {
      if (original.has(floor.id)) continue;
      const row = document.createElement("tr");
      for (const value of [floor.name, "—", `${mm(floor.z * 1000)} mm · nové`,
        `${mm(floor.height * 1000)} mm`, `${mm(assembly(floor))} mm`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      row.dataset.changed = "";
      rows.append(row);
    }
  }
  function fields() {
    const project = current();
    if (mode.value === "add") {
      const defaults = JSON.parse(getActive().editor.new_floor_defaults());
      name.value = ""; z.value = defaults.zMm; height.value = defaults.heightMm;
    } else {
      const floor = activeFloor(project);
      name.value = floor.name; z.value = floor.z * 1000; height.value = floor.height * 1000;
    }
  }
  function render() {
    cancelAll();
    const active = getActive();
    root.hidden = !active;
    if (!active) return;
    mode.value = "edit";
    fields();
    const project = JSON.parse(active.json);
    table(project);
    showAssembly(project);
    syncLayerFields();
    foundationBottom.value = project.foundation ? project.foundation.bottom * 1000 : "";
    foundationTop.value = project.foundation ? project.foundation.top * 1000 : "";
    field("remove").disabled = project.floors.length <= 1;
    field("foundation-remove").disabled = !project.foundation;
    field("undo").disabled = !active.editor.undo_count();
    field("redo").disabled = !active.editor.redo_count();
  }
  function preview(update, label) {
    cancelOthers();
    cancelAll();
    const active = getActive();
    if (!active) return;
    try {
      if (!active.editor.begin_level_preview()) throw new Error("Náhled patří jinému nástroji.");
      const proposal = JSON.parse(update(active.editor));
      pending = true;
      confirm.disabled = cancel.disabled = false;
      table(JSON.parse(active.json), proposal);
      showAssembly(proposal);
      status.textContent = `${label} Potvrďte nebo zrušte návrh.`;
      status.removeAttribute("data-error");
    } catch (error) {
      active.editor.cancel_level_preview();
      pending = false;
      table(JSON.parse(active.json));
      showAssembly(JSON.parse(active.json));
      status.textContent = `Návrh odmítnut: ${error.message ?? error}`;
      status.dataset.error = "";
    }
  }
  mode.addEventListener("change", () => { cancelAll(); fields(); table(current()); });
  for (const select of [assemblyKind, layerAction, layerIndex]) select.addEventListener("change", () => {
    cancelAll(); showAssembly(current()); syncLayerFields();
  });
  for (const input of [name, z, height]) input.addEventListener("input", () => {
    if (pending) { cancelAll(); table(current()); status.textContent = "Údaje se změnily. Vytvořte nový náhled."; }
  });
  for (const input of [layerName, layerMm, foundationBottom, foundationTop]) input.addEventListener("input", () => {
    if (pending) { cancelAll(); status.textContent = "Údaje se změnily. Vytvořte nový náhled."; }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const project = current(), floor = activeFloor(project);
    if (mode.value === "add") {
      const id = `floor-${crypto.randomUUID()}`;
      preview(editor => editor.update_floor_add_preview(id, name.value, z.valueAsNumber, height.valueAsNumber), "Nové podlaží.");
    } else {
      preview(editor => editor.update_floor_preview(floor.id, name.value, z.valueAsNumber, height.valueAsNumber), "Úprava podlaží.");
    }
  });
  field("layer-form").addEventListener("submit", event => {
    event.preventDefault();
    const floor = activeFloor(current());
    const base = assemblyKind.value === "floorBase";
    const action = layerAction.value;
    const index = Number(layerIndex.value);
    preview(editor => action === "thickness" ?
      editor.update_level_layer_preview(floor.id, base, index, layerMm.valueAsNumber) :
      editor.update_level_layer_structure_preview(floor.id, base, action, index, layerName.value, layerMm.valueAsNumber),
    "Návrh skladby.");
  });
  field("foundation-form").addEventListener("submit", event => {
    event.preventDefault();
    preview(editor => editor.update_foundation_preview(false, foundationBottom.valueAsNumber, foundationTop.valueAsNumber), "Návrh základů.");
  });
  field("foundation-remove").addEventListener("click", () => {
    preview(editor => editor.update_foundation_preview(true, 0, 0), "Odstranění základů.");
  });
  field("recalculate").addEventListener("click", () => {
    const id = activeFloor(current()).id;
    preview(editor => editor.update_level_recalculation_preview(id), "Výslovný přepočet úrovní.");
  });
  field("remove").addEventListener("click", () => {
    const floor = activeFloor(current());
    preview(editor => editor.update_floor_remove_preview(floor.id), `Odstranění ${floor.name}.`);
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_level_preview();
      pending = false;
      if (changed) onCommit(); else render();
      status.textContent = changed ? "Změna potvrzena jedním krokem historie." : "Projekt se nezměnil.";
    } catch (error) {
      cancelAll(); render(); status.textContent = `Potvrzení selhalo: ${error.message ?? error}`; status.dataset.error = "";
    }
  });
  cancel.addEventListener("click", () => {
    cancelAll(); status.textContent = "Náhled zrušen bez zápisu.";
  });
  for (const [button, action] of [[field("undo"), "undo"], [field("redo"), "redo"]]) {
    button.addEventListener("click", () => {
      cancelOthers(); cancelAll();
      try { if (getActive().editor[action]()) onCommit(); else render(); }
      catch (error) { status.textContent = String(error); status.dataset.error = ""; }
    });
  }
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && pending) { event.preventDefault(); cancelAll(); table(current()); }
  });
  return { render, cancelAll };
}
