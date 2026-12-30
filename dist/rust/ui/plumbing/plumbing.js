// Číselný panel nad jedinou VariantProject; pravidla patří Rustu.
const mm = metres => Number((metres * 1000).toFixed(6));
const metres = mmValue => Number(mmValue) / 1000;
const kinds = {
  water: [["outlet", "Vývod vody"], ["valve", "Uzávěr vody"], ["riser", "Stoupačka vody"]],
  drain: [["fixture", "Napojení předmětu"], ["drain", "Podlahová vpusť"], ["riser", "Odpadní stoupačka"], ["cleanout", "Čisticí kus"]],
};

export function startPlumbing(root, { getActive, getPhase, onCommit, onPreviewChange = () => {}, cancelOthers }) {
  const field = key => root.querySelector(`#plumbing-${key}`);
  const mode = field("mode"), deviceSelect = field("device"), system = field("system"), type = field("type");
  const routeSelect = field("route"), confirm = field("confirm"), cancel = field("cancel");
  const status = field("status"), heights = field("point-heights");
  let floorId = "", pending = false, remembered = "";
  const message = (text, error = false) => { status.textContent = text; status.toggleAttribute("data-error", error); };
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_plumbing_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
    onPreviewChange(false);
  }
  function snapshot() { return JSON.parse(getActive().editor.plumbing_snapshot(floorId)); }
  function scene(preview = false) {
    const editor = getActive().editor;
    return JSON.parse(preview ? editor.preview_plumbing_scene(floorId, getPhase()) : editor.plumbing_scene(floorId, getPhase()));
  }
  function device() { return snapshot().find(item => item.id === deviceSelect.value); }
  function pipe() { return scene().pipes.find(item => item.route.id === routeSelect.value); }
  function renderKinds(selected = "") {
    type.replaceChildren(...kinds[system.value].map(([id, name]) => new Option(name, id)));
    if (kinds[system.value].some(([id]) => id === selected)) type.value = selected;
  }
  function fillDevice() {
    const item = mode.value === "edit" ? device() : null;
    system.disabled = !!item;
    if (item) system.value = item.system;
    renderKinds(item?.type ?? type.value);
    field("name").value = item?.name ?? "";
    field("device-phase").value = item?.phase ?? "existing";
    field("x").value = item?.p ? mm(item.p.x) : 0;
    field("y").value = item?.p ? mm(item.p.y) : 0;
    field("device-height").value = item?.mountHeight == null ? "" : mm(item.mountHeight);
    field("device-submit").disabled = mode.value === "edit" && !item;
    field("device-remove").disabled = !item;
  }
  function fillRoute() {
    const selected = pipe(), item = snapshot().find(entry => entry.id === selected?.route.id);
    field("route-submit").disabled = !item;
    field("route-name").value = item?.name ?? "";
    field("route-phase").value = item?.phase ?? "existing";
    field("route-height-field").hidden = item?.system !== "water";
    field("slope-field").hidden = item?.system !== "drain";
    field("invert-field").hidden = item?.system !== "drain";
    field("route-height").value = item?.mountHeight == null ? "" : mm(item.mountHeight);
    field("size").value = item?.size ?? "";
    field("slope").value = item?.slope ?? 0;
    field("invert").value = item?.invert == null ? "" : mm(item.invert);
    heights.replaceChildren();
    for (const [index, point] of (selected?.route.points ?? []).entries()) {
      const label = document.createElement("label"), input = document.createElement("input");
      input.type = "number"; input.step = "any"; input.dataset.pointHeight = String(index);
      input.placeholder = `Odvozené Z ${Math.round(point.zMm)} mm`;
      input.value = item?.pointHeights?.[index] == null ? "" : mm(item.pointHeights[index]);
      label.append(`Bod ${index + 1} · výška (mm)`, input); heights.append(label);
    }
    field("route-detail").textContent = selected
      ? `${selected.route.system} · ${selected.route.kind}; místní ${Math.round(selected.route.lengthMm)} mm; ${selected.route.connectedLengthMm == null ? "celek neúplný" : `celkem ${Math.round(selected.route.connectedLengthMm)} mm`}; ${selected.route.links.map(link => `${link.end}: ${link.status}`).join(", ") || "bez odkazu"}`
      : "Vyberte viditelnou vodovodní nebo odpadní trasu.";
  }
  function render() {
    cancelAll();
    const active = getActive(); root.hidden = !active;
    if (!active) return;
    try {
      const project = JSON.parse(active.json);
      const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
      floorId = floor.id; field("floor").textContent = `Podlaží: ${floor.name}`;
      const view = scene(), oldDevice = remembered || deviceSelect.value, oldRoute = routeSelect.value;
      deviceSelect.replaceChildren(new Option("Vyberte prvek", ""), ...view.devices.map(item => new Option(`${item.name || item.kind} · ${item.id}`, item.id)));
      deviceSelect.value = view.devices.some(item => item.id === oldDevice) ? oldDevice : "";
      routeSelect.replaceChildren(new Option("Vyberte trasu", ""), ...view.pipes.map(item => new Option(`${item.route.name || item.route.kind} · ${item.route.id}`, item.route.id)));
      routeSelect.value = view.pipes.some(item => item.route.id === oldRoute) ? oldRoute : "";
      remembered = ""; fillDevice(); fillRoute();
      field("undo").disabled = !active.editor.undo_count();
      field("redo").disabled = !active.editor.redo_count();
      message("");
    } catch (error) { message(`Vodu a odpady nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function preview(operation) {
    cancelOthers(); cancelAll();
    const active = getActive(); if (!active) return;
    try {
      if (!active.editor.begin_plumbing_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_plumbing_preview(floorId, JSON.stringify(operation));
      pending = true; confirm.disabled = cancel.disabled = false;
      onPreviewChange(true);
      const value = scene(true);
      const selected = value.pipes.find(item => item.route.id === routeSelect.value);
      message(selected ? `Náhled: místní ${Math.round(selected.route.lengthMm)} mm; ${selected.route.connectedLengthMm == null ? "celek neúplný" : `celkem ${Math.round(selected.route.connectedLengthMm)} mm`}.` : "Náhled prvku připraven.");
    } catch (error) {
      active.editor.cancel_plumbing_preview(); pending = false;
      confirm.disabled = cancel.disabled = true; onPreviewChange(false);
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  field("device-form").addEventListener("submit", event => {
    event.preventDefault();
    const x = field("x").valueAsNumber, y = field("y").valueAsNumber;
    if (![x, y].every(Number.isFinite)) return message("Zadejte konečné souřadnice.", true);
    const value = { name: field("name").value.trim(), phase: field("device-phase").value,
      position: { x: metres(x), y: metres(y) },
      mountHeight: field("device-height").value === "" ? null : metres(field("device-height").valueAsNumber) };
    if (mode.value === "add") {
      const id = `plumbing-${crypto.randomUUID()}`; remembered = id;
      preview({ kind: "create", item: { id, system: system.value, type: type.value, name: value.name,
        phase: value.phase, p: value.position, mountHeight: value.mountHeight } });
    } else preview({ kind: "edit", id: deviceSelect.value,
      change: { kind: type.value, name: value.name, phase: value.phase, position: value.position, mountHeight: value.mountHeight } });
  });
  field("device-remove").addEventListener("click", () => preview({ kind: "remove", id: deviceSelect.value }));
  field("route-form").addEventListener("submit", event => {
    event.preventDefault();
    const selected = pipe(); if (!selected) return;
    const raw = snapshot().find(item => item.id === selected.route.id);
    const points = [...heights.querySelectorAll("[data-point-height]")].map(input => input.value === "" ? null : metres(input.valueAsNumber));
    const change = { name: field("route-name").value.trim(), phase: field("route-phase").value,
      pointHeights: points.some(value => value != null) ? points : null,
      size: field("size").value === "" ? null : field("size").valueAsNumber };
    if (raw.system === "drain") {
      change.slope = field("slope").valueAsNumber;
      change.invert = field("invert").value === "" ? null : metres(field("invert").valueAsNumber);
    } else change.mountHeight = field("route-height").value === "" ? null : metres(field("route-height").valueAsNumber);
    preview({ kind: "edit", id: selected.route.id, change });
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_plumbing_preview();
      pending = false; confirm.disabled = cancel.disabled = true; onPreviewChange(false);
      if (changed) onCommit(); else render();
      message(changed ? "Změna uložena jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) { cancelAll(); render(); message(String(error), true); }
  });
  cancel.addEventListener("click", () => { cancelAll(); message("Náhled zrušen."); });
  for (const input of [mode, deviceSelect, routeSelect]) input.addEventListener("change", () => {
    cancelAll(); fillDevice(); fillRoute();
  });
  system.addEventListener("change", () => { cancelAll(); renderKinds(); });
  for (const action of ["undo", "redo"]) field(action).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { message(String(error), true); }
  });
  root.addEventListener("input", event => {
    if (pending && event.target.matches("input,select")) {
      cancelAll(); message("Údaje se změnily. Vytvořte nový náhled.");
    }
  });
  return { render, cancelAll };
}
