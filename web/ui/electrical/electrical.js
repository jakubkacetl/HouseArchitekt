// Formulář pracuje jen s jedinou otevřenou VariantProject a Rust náhledem.
const mm = value => Number((value * 1000).toFixed(6));
const metres = value => Number(value) / 1000;
const groups = { power: "Silnoproud", lighting: "Spínače a osvětlení", data: "Data a slaboproud", controls: "Čidla a ovládání" };

export function startElectrical(root, { getActive, getPhase, onCommit, onPreviewChange = () => {}, cancelOthers }) {
  const field = name => root.querySelector(`#electrical-${name}`);
  const form = field("device-form"), mode = field("mode"), select = field("select"), kind = field("type");
  const confirm = field("confirm"), cancel = field("cancel"), status = field("status");
  let floorId = null, pending = false, remembered = "";
  function message(text, error = false) { status.textContent = text; status.toggleAttribute("data-error", error); }
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_electrical_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
    onPreviewChange(false);
  }
  function snapshot() { return JSON.parse(getActive().editor.electrical_snapshot(floorId)); }
  function scene() { return JSON.parse(getActive().editor.electrical_scene(floorId, getPhase())); }
  function selected() { return snapshot().find(item => item.id === select.value); }
  function updateKind() {
    const type = scene().deviceTypes.find(item => item.kind === kind.value);
    field("count-field").hidden = kind.value !== "socketGroup";
    field("count").required = kind.value === "socketGroup";
    field("fence-field").hidden = !type?.fenceMountable;
    field("fence-hint").hidden = !type?.fenceMountable || !field("fence").value;
    if (!type?.fenceMountable) field("fence").value = "";
  }
  function fill() {
    const item = mode.value === "edit" ? selected() : null;
    field("submit").disabled = mode.value === "edit" && !item;
    field("remove").disabled = !item;
    kind.value = item?.type ?? kind.value;
    field("name").value = item?.name ?? "";
    field("phase").value = item?.phase ?? "existing";
    field("x").value = item?.p ? mm(item.p.x) : 0;
    field("y").value = item?.p ? mm(item.p.y) : 0;
    field("angle").value = item?.angle ?? 0;
    field("height").value = item?.mountHeight == null ? "" : mm(item.mountHeight);
    field("mount").value = item?.mount ?? "";
    field("count").value = item?.count ?? 2;
    field("circuit").value = item?.circuit ?? "";
    field("fence").value = item?.fenceId ?? "";
    updateKind();
  }
  function render() {
    cancelAll();
    const active = getActive(); root.hidden = !active;
    if (!active) return;
    try {
      const project = JSON.parse(active.json);
      const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
      floorId = floor.id;
      field("floor-name").textContent = `Podlaží: ${floor.name}`;
      const data = snapshot(), view = scene(), current = remembered || select.value;
      select.replaceChildren(...data.map(item => new Option(`${item.name || item.type} · ${item.id}`, item.id)));
      if (data.some(item => item.id === current)) select.value = current;
      remembered = "";
      const previousType = kind.value;
      kind.replaceChildren(...Object.entries(groups).map(([group, label]) => {
        const options = document.createElement("optgroup"); options.label = label;
        options.append(...view.deviceTypes.filter(item => item.group === group).map(item => new Option(item.kind, item.kind)));
        return options;
      }));
      if (view.deviceTypes.some(item => item.kind === previousType)) kind.value = previousType;
      field("fence").replaceChildren(new Option("Bez plotu", ""), ...(floor.fences ?? []).map(item => new Option(item.id, item.id)));
      field("circuit-names").replaceChildren(...view.circuits.map(item => new Option(item.name)));
      const color = field("color"), previousColor = color.value;
      color.replaceChildren(new Option("Bez vlastní barvy", ""), ...view.circuitPalette.map(value => new Option(value, value)));
      if (view.circuitPalette.includes(previousColor)) color.value = previousColor;
      fill();
      field("undo").disabled = !active.editor.undo_count();
      field("redo").disabled = !active.editor.redo_count();
      message("");
    } catch (error) { message(`Elektro nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function preview(operation) {
    cancelOthers(); cancelAll();
    const active = getActive(); if (!active) return;
    try {
      if (!active.editor.begin_electrical_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_electrical_preview(floorId, JSON.stringify(operation));
      pending = true; confirm.disabled = cancel.disabled = false;
      onPreviewChange(true);
      message("Návrh elektrozařízení. Potvrďte nebo zrušte.");
    } catch (error) {
      active.editor.cancel_electrical_preview();
      pending = false; confirm.disabled = cancel.disabled = true;
      onPreviewChange(false);
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  function values() {
    const x = field("x").valueAsNumber, y = field("y").valueAsNumber;
    const angle = field("angle").valueAsNumber, height = field("height").value;
    if (![x, y, angle].every(Number.isFinite)) throw new Error("Zadejte konečné souřadnice a natočení.");
    return {
      type: kind.value, name: field("name").value.trim(), phase: field("phase").value,
      p: { x: metres(x), y: metres(y) }, angle,
      mountHeight: height === "" ? null : metres(field("height").valueAsNumber),
      mount: field("mount").value || null,
      count: kind.value === "socketGroup" ? field("count").valueAsNumber : null,
      circuit: field("circuit").value.trim() || null,
      fenceId: field("fence").value || null,
    };
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    try {
      const value = values();
      if (mode.value === "add") {
        const id = `electrical-${crypto.randomUUID()}`; remembered = id;
        preview({ kind: "create", device: { id, system: "electricity", ...value } });
      } else {
        const { type, p, ...rest } = value;
        preview({ kind: "edit", id: select.value, change: { kind: type, position: p, ...rest } });
      }
    } catch (error) { message(error.message ?? String(error), true); }
  });
  field("remove").addEventListener("click", () => preview({ kind: "remove", id: select.value }));
  field("circuit-form").addEventListener("submit", event => {
    event.preventDefault();
    preview({ kind: "circuitColor", name: field("color-name").value.trim(), color: field("color").value || null });
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_electrical_preview();
      pending = false; confirm.disabled = cancel.disabled = true;
      onPreviewChange(false);
      if (changed) onCommit(); else render();
      message(changed ? "Elektro uloženo jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) { cancelAll(); render(); message(String(error), true); }
  });
  cancel.addEventListener("click", () => { cancelAll(); message("Náhled zrušen."); });
  for (const input of [mode, select]) input.addEventListener("change", () => { cancelAll(); fill(); });
  kind.addEventListener("change", () => { cancelAll(); updateKind(); });
  field("fence").addEventListener("change", () => { cancelAll(); updateKind(); });
  for (const input of root.querySelectorAll("input,select")) input.addEventListener("input", () => {
    if (pending) { cancelAll(); message("Údaje se změnily. Vytvořte nový náhled."); }
  });
  for (const action of ["undo", "redo"]) field(action).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { message(String(error), true); }
  });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && pending) { event.preventDefault(); cancelAll(); message("Náhled zrušen."); }
  });
  return { render, cancelAll };
}
