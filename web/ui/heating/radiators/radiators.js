// Číselný editor radiátorů nad jedním VariantProject; výpočty patří Rustu.
const metres = value => Number(value) / 1000;
const mm = value => Number((value * 1000).toFixed(6));

export function startRadiators(root, { getActive, getPhase, onCommit, onPreviewChange = () => {}, cancelOthers }) {
  const field = key => root.querySelector(`#heating-${key}`);
  const status = field("status"), deviceSelect = field("device"), routeSelect = field("route");
  const confirm = field("confirm"), cancel = field("cancel"), heights = field("point-heights");
  let floorId = "", pending = false, selectedAfterCommit = "";
  const message = (text, error = false) => {
    status.textContent = text; status.toggleAttribute("data-error", error);
  };
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_heating_preview();
    pending = false; confirm.disabled = cancel.disabled = true; onPreviewChange(false);
  }
  function snapshot() { return JSON.parse(getActive().editor.radiator_snapshot(floorId)); }
  function scene(preview = false) {
    const editor = getActive().editor;
    return JSON.parse(preview ? editor.preview_radiator_scene(floorId, getPhase()) : editor.radiator_scene(floorId, getPhase()));
  }
  function device() { return snapshot().find(item => item.id === deviceSelect.value); }
  function route() { return scene().routes.find(item => item.id === routeSelect.value); }
  function fillDevice() {
    const item = field("mode").value === "edit" ? device() : null;
    const type = field("type"); type.disabled = !!item; type.value = item?.type ?? type.value;
    const radiator = type.value === "radiator";
    field("measurements").hidden = !radiator;
    field("name").value = item?.name ?? "";
    field("phase").value = item?.phase ?? "existing";
    field("x").value = item?.p ? mm(item.p.x) : 0;
    field("y").value = item?.p ? mm(item.p.y) : 0;
    field("angle").value = item?.angle ?? 0;
    field("height").value = item?.mountHeight == null ? "" : mm(item.mountHeight);
    field("length").value = item?.length == null ? 1000 : mm(item.length);
    field("depth").value = item?.depth == null ? 150 : mm(item.depth);
    field("watts").value = item?.watts ?? "";
    field("device-submit").disabled = field("mode").value === "edit" && !item;
    field("device-remove").disabled = !item;
    const derived = scene().devices.find(value => value.id === item?.id);
    field("device-detail").textContent = derived
      ? `${Math.round(derived.lengthMm)} × ${Math.round(derived.depthMm)} × ${Math.round(derived.heightMm)} mm; osa Z ${Math.round(derived.zMm)} mm; ${derived.watts == null ? "výkon nezadán" : `${derived.watts} W zadaných uživatelem`}`
      : "Vyberte radiátor nebo rozdělovač.";
  }
  function fillRoute() {
    const selected = route(), item = snapshot().find(value => value.id === selected?.id);
    field("route-submit").disabled = !item;
    field("route-type").value = item?.type ?? "supply";
    field("route-name").value = item?.name ?? "";
    field("route-phase").value = item?.phase ?? "existing";
    field("route-size").value = item?.size ?? "";
    heights.replaceChildren();
    for (const [index, point] of (selected?.points ?? []).entries()) {
      const label = document.createElement("label"), input = document.createElement("input");
      input.type = "number"; input.step = "any"; input.dataset.pointHeight = String(index);
      input.placeholder = `Odvozené Z ${Math.round(point.zMm)} mm`;
      input.value = item?.pointHeights?.[index] == null ? "" : mm(item.pointHeights[index]);
      label.append(`Bod ${index + 1} · výška (mm)`, input); heights.append(label);
    }
    field("route-detail").textContent = selected
      ? `Místní ${Math.round(selected.lengthMm)} mm; ${selected.connectedLengthMm == null ? "celek neúplný" : `celkem ${Math.round(selected.connectedLengthMm)} mm`}; ${selected.links.map(link => `${link.end}: ${link.status}`).join(", ") || "bez odkazu"}`
      : "Vyberte viditelný přívod nebo zpátečku radiátorů.";
  }
  function render() {
    cancelAll(); const active = getActive(); root.hidden = !active;
    if (!active) return;
    try {
      const project = JSON.parse(active.json);
      const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
      floorId = floor.id; field("floor").textContent = `Podlaží: ${floor.name}`;
      const oldDevice = selectedAfterCommit || deviceSelect.value, oldRoute = routeSelect.value;
      const view = scene();
      deviceSelect.replaceChildren(new Option("Vyberte prvek", ""),
        ...view.devices.map(item => new Option(`${item.name || item.kind} · ${item.id}`, item.id)));
      deviceSelect.value = view.devices.some(item => item.id === oldDevice) ? oldDevice : "";
      routeSelect.replaceChildren(new Option("Vyberte trasu", ""),
        ...view.routes.map(item => new Option(`${item.name || item.kind} · ${item.id}`, item.id)));
      routeSelect.value = view.routes.some(item => item.id === oldRoute) ? oldRoute : "";
      selectedAfterCommit = ""; fillDevice(); fillRoute();
      field("undo").disabled = !active.editor.undo_count();
      field("redo").disabled = !active.editor.redo_count();
      message("");
    } catch (error) { message(`Radiátory nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function preview(operation) {
    cancelOthers(); cancelAll(); const active = getActive(); if (!active) return;
    try {
      if (!active.editor.begin_heating_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_radiator_preview(floorId, JSON.stringify(operation));
      pending = true; confirm.disabled = cancel.disabled = false;
      onPreviewChange(true); message("Náhled radiátoru připraven.");
    } catch (error) {
      active.editor.cancel_heating_preview(); pending = false;
      confirm.disabled = cancel.disabled = true; onPreviewChange(false);
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  field("device-form").addEventListener("submit", event => {
    event.preventDefault();
    const x = field("x").valueAsNumber, y = field("y").valueAsNumber;
    if (![x, y].every(Number.isFinite)) return message("Zadejte souřadnice v mm.", true);
    const kind = field("type").value, radiator = kind === "radiator";
    const angle = field("angle").valueAsNumber;
    if (!Number.isFinite(angle)) return message("Zadejte úhel.", true);
    const change = { kind, name: field("name").value.trim(), phase: field("phase").value,
      position: { x: metres(x), y: metres(y) }, angle,
      mountHeight: field("height").value === "" ? null : metres(field("height").valueAsNumber) };
    if (radiator) {
      change.length = metres(field("length").valueAsNumber);
      change.depth = metres(field("depth").valueAsNumber);
      change.watts = field("watts").value === "" ? null : field("watts").valueAsNumber;
    }
    if (field("mode").value === "add") {
      const id = `radiator-${crypto.randomUUID()}`; selectedAfterCommit = id;
      preview({ kind: "create", item: { id, system: "radiator", type: kind,
        name: change.name, phase: change.phase, p: change.position,
        angle, mountHeight: change.mountHeight,
        ...(radiator ? { length: change.length, depth: change.depth, watts: change.watts } : {}) } });
    } else preview({ kind: "edit", id: deviceSelect.value, change });
  });
  field("device-remove").addEventListener("click", () => preview({ kind: "remove", id: deviceSelect.value }));
  field("route-form").addEventListener("submit", event => {
    event.preventDefault(); const selected = route(); if (!selected) return;
    const pointHeights = [...heights.querySelectorAll("[data-point-height]")]
      .map(input => input.value === "" ? null : metres(input.valueAsNumber));
    preview({ kind: "edit", id: selected.id, change: {
      kind: field("route-type").value, name: field("route-name").value.trim(),
      phase: field("route-phase").value,
      size: field("route-size").value === "" ? null : field("route-size").valueAsNumber,
      pointHeights: pointHeights.some(value => value != null) ? pointHeights : null,
    } });
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_heating_preview();
      pending = false; confirm.disabled = cancel.disabled = true; onPreviewChange(false);
      if (changed) onCommit(); else render();
      message(changed ? "Změna uložena jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) { cancelAll(); render(); message(String(error), true); }
  });
  cancel.addEventListener("click", () => { cancelAll(); message("Náhled zrušen."); });
  for (const input of [field("mode"), deviceSelect, routeSelect, field("type")]) {
    input.addEventListener("change", () => { cancelAll(); fillDevice(); fillRoute(); });
  }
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
