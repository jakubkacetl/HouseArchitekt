// Číselný editor radiátorů nad jedním VariantProject; výpočty patří Rustu.
const metres = value => Number(value) / 1000;
const mm = value => Number((value * 1000).toFixed(6));

export function startRadiators(root, { getActive, getPhase, getPlan, radiatorsVisible, panBy,
  onCommit, onPreviewChange = () => {}, cancelOthers }) {
  const field = key => root.querySelector(`#heating-${key}`);
  const status = field("status"), deviceSelect = field("device"), routeSelect = field("route");
  const confirm = field("confirm"), cancel = field("cancel"), heights = field("point-heights");
  const plan = getPlan(), gesture = field("gesture"), category = field("category");
  const area = field("underfloor"), areaForm = field("underfloor-form");
  const areaSelect = field("underfloor-zone"), areaOutput = field("underfloor-result");
  let floorId = "", pending = false, selectedAfterCommit = "", selectedAreaAfterCommit = "";
  let pointer = null;
  const message = (text, error = false) => {
    status.textContent = text; status.toggleAttribute("data-error", error);
  };
  function cancelAll() {
    if (pointer) {
      const current = pointer; pointer = null;
      if (current.active) current.editor.cancel_heating_preview();
      if (plan.hasPointerCapture(current.id)) plan.releasePointerCapture(current.id);
    }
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
  function areaSnapshot() { return JSON.parse(getActive().editor.underfloor_snapshot(floorId)); }
  function areaScene(preview = false) {
    const editor = getActive().editor;
    return JSON.parse(preview ? editor.preview_underfloor_scene(floorId, "all") : editor.underfloor_scene(floorId, "all"));
  }
  function selectedArea() { return areaSnapshot().find(item => item.id === areaSelect.value); }
  function fillArea() {
    const item = field("underfloor-mode").value === "edit" ? selectedArea() : null;
    field("underfloor-submit").disabled = field("underfloor-mode").value === "edit" && !item;
    field("underfloor-remove").disabled = !item;
    field("underfloor-name").value = item?.name ?? "";
    field("underfloor-phase").value = item?.phase ?? "existing";
    for (const [key, value] of Object.entries({ ax: item?.a?.x, ay: item?.a?.y,
      bx: item?.b?.x, by: item?.b?.y })) field(`underfloor-${key}`).value = value == null ? "" : mm(value);
    field("underfloor-spacing").value = item?.spacing ?? 150;
    field("underfloor-limit").value = item?.limit ?? 80;
    field("underfloor-leads").value = item?.leads ?? 4;
    field("underfloor-direction").value = item?.direction ?? "x";
    const zone = areaScene().zones.find(value => value.id === item?.id);
    areaOutput.textContent = zone?.layout
      ? `${zone.layout.areaM2} m² · ${zone.layout.circuits.length} smyček · ${zone.layout.rows} řad · v ploše ${zone.layout.inAreaMm.toFixed(6)} mm · celkem s přívody ${zone.layout.totalMm.toFixed(6)} mm`
      : zone ? `Plochu nelze odvodit: ${zone.error ?? zone.status}` : "Vyberte ruční topnou plochu.";
  }
  function syncCategory() {
    const underfloor = category.value === "underfloor";
    field("device-form").hidden = field("route-form").hidden = underfloor;
    field("gesture-field").hidden = field("gesture-help").hidden = underfloor;
    area.hidden = !underfloor;
    areaForm.querySelector("fieldset").disabled = !underfloor;
    if (underfloor) { gesture.value = ""; plan.dataset.heatingGesture = ""; }
  }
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
    if (!active) { gesture.value = ""; plan.dataset.heatingGesture = ""; }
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
      const oldArea = selectedAreaAfterCommit || areaSelect.value;
      const areas = areaSnapshot();
      areaSelect.replaceChildren(new Option("Vyberte plochu", ""),
        ...areas.map(item => new Option(`${item.name || "Plocha"} · ${item.id}`, item.id)));
      areaSelect.value = areas.some(item => item.id === oldArea) ? oldArea : "";
      selectedAreaAfterCommit = ""; fillArea(); syncCategory();
      field("undo").disabled = !active.editor.undo_count();
      field("redo").disabled = !active.editor.redo_count();
      message("");
    } catch (error) { message(`Radiátory nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function preview(operation, underfloor = false) {
    cancelOthers(); cancelAll(); const active = getActive(); if (!active) return;
    try {
      if (!active.editor.begin_heating_preview()) throw new Error("Náhled patří jinému nástroji.");
      if (underfloor) active.editor.update_underfloor_preview(floorId, JSON.stringify(operation));
      else active.editor.update_radiator_preview(floorId, JSON.stringify(operation));
      pending = true; confirm.disabled = cancel.disabled = false;
      onPreviewChange(true);
      if (underfloor) {
        const zone = areaScene(true).zones.find(item => item.id === (selectedAreaAfterCommit || areaSelect.value));
        areaOutput.textContent = zone?.layout
          ? `Návrh: ${zone.layout.areaM2} m² · ${zone.layout.circuits.length} smyček · ${zone.layout.rows} řad · celkem ${zone.layout.totalMm.toFixed(6)} mm`
          : "Náhled odstranění plochy.";
      }
      message(underfloor ? "Náhled podlahové plochy připraven." : "Náhled radiátoru připraven.");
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
  areaForm.addEventListener("submit", event => {
    event.preventDefault();
    if (category.value !== "underfloor") return;
    const values = ["ax", "ay", "bx", "by"].map(key => field(`underfloor-${key}`).valueAsNumber);
    const spacing = field("underfloor-spacing").valueAsNumber;
    const limit = field("underfloor-limit").valueAsNumber;
    const leads = field("underfloor-leads").valueAsNumber;
    if (![...values, spacing, limit, leads].every(Number.isFinite) || !Number.isInteger(spacing)) {
      message("Zadejte konečné rohy v mm, celočíselnou rozteč v mm a délky v metrech.", true); return;
    }
    const [ax, ay, bx, by] = values;
    const change = { name: field("underfloor-name").value.trim(),
      phase: field("underfloor-phase").value,
      a: { x: metres(ax), y: metres(ay) }, b: { x: metres(bx), y: metres(by) },
      spacing, limit, leads, direction: field("underfloor-direction").value };
    if (field("underfloor-mode").value === "add") {
      const id = `underfloor-${crypto.randomUUID()}`;
      selectedAreaAfterCommit = id;
      preview({ kind: "create", item: { id, system: "underfloor", type: "zone", ...change } }, true);
    } else if (areaSelect.value) preview({ kind: "edit", id: areaSelect.value, change }, true);
  });
  field("underfloor-remove").addEventListener("click", () => {
    if (category.value === "underfloor" && areaSelect.value)
      preview({ kind: "remove", id: areaSelect.value }, true);
  });
  function world(event) {
    const matrix = plan.getScreenCTM();
    if (!matrix) throw new Error("Půdorys nemá převod souřadnic.");
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }
  function formDevice(x, y) {
    const kind = field("type").value, angle = field("angle").valueAsNumber;
    if (![x, y, angle].every(Number.isFinite)) throw new Error("Zadejte polohu a úhel.");
    return { id: `radiator-${crypto.randomUUID()}`, system: "radiator", type: kind,
      name: field("name").value.trim(), phase: field("phase").value,
      p: { x: metres(x), y: metres(y) }, angle,
      mountHeight: field("height").value === "" ? null : metres(field("height").valueAsNumber),
      ...(kind === "radiator" ? {
        length: metres(field("length").valueAsNumber), depth: metres(field("depth").valueAsNumber),
        watts: field("watts").value === "" ? null : field("watts").valueAsNumber,
      } : {}) };
  }
  function redraw(preview, viewBox) {
    onPreviewChange(preview);
    if (preview && viewBox) plan.setAttribute("viewBox", viewBox);
  }
  function updatePointer(event) {
    const current = pointer;
    if (!current || event.pointerId !== current.id) return;
    if (current.kind === "pan") {
      const before = world({ clientX: current.clientX, clientY: current.clientY });
      const after = world(event);
      panBy(after.x - before.x, after.y - before.y);
      current.clientX = event.clientX; current.clientY = event.clientY;
      return;
    }
    if (!current.active && Math.hypot(event.clientX - current.clientX, event.clientY - current.clientY) < 4) return;
    if (getActive()?.editor !== current.editor || floorId !== current.floorId) {
      cancelAll(); return;
    }
    try {
      if (!current.active) {
        cancelOthers();
        if (!current.editor.begin_heating_preview()) throw new Error("Náhled patří jinému nástroji.");
        current.active = true;
      }
      current.valid = false;
      let operation;
      if (current.kind === "rotate") {
        const angle = current.editor.radiator_dragged_angle(event.clientX - current.centerX,
          event.clientY - current.centerY, event.shiftKey, event.ctrlKey || event.metaKey, current.angle);
        operation = { kind: "edit", id: current.deviceId, change: { angle } };
        field("angle").value = angle;
      } else {
        const at = world(event);
        const position = { x: metres(current.baseX + at.x - current.startX),
          y: metres(current.baseY + at.y - current.startY) };
        operation = current.kind === "place"
          ? { kind: "create", item: { ...current.device, p: position } }
          : { kind: "edit", id: current.deviceId, change: { position } };
        field("x").value = mm(position.x); field("y").value = mm(position.y);
      }
      current.editor.update_radiator_preview(floorId, JSON.stringify(operation));
      current.valid = true;
      redraw(true, current.viewBox);
      message("Náhled tahu radiátoru; uvolnění potvrdí jeden krok.");
    } catch (error) {
      current.valid = false;
      redraw(false);
      message(`Tah odmítnut: ${error.message ?? error}`, true);
    }
  }
  function stopPointer(cancelled) {
    if (!pointer) return;
    const current = pointer; pointer = null;
    if (plan.hasPointerCapture(current.id)) plan.releasePointerCapture(current.id);
    if (current.kind === "pan" || !current.active) return;
    if (cancelled || !current.valid || getActive()?.editor !== current.editor || floorId !== current.floorId) {
      current.editor.cancel_heating_preview(); redraw(false);
      if (!cancelled) message("Neplatný poslední návrh se nepotvrdil.", true);
      return;
    }
    try {
      const changed = current.editor.commit_heating_preview();
      redraw(false);
      if (changed) onCommit(); else render();
      message(changed ? "Gesto potvrzeno jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) {
      current.editor.cancel_heating_preview(); redraw(false);
      message(`Gesto odmítnuto: ${error.message ?? error}`, true);
    }
  }
  plan.addEventListener("pointerdown", event => {
    if (category.value !== "radiator" || !gesture.value || pointer || !getActive()) return;
    if (event.button !== 0 || event.altKey) {
      if (![0, 1, 2].includes(event.button)) return;
      try { plan.setPointerCapture(event.pointerId); } catch { return; }
      pointer = { id: event.pointerId, kind: "pan", clientX: event.clientX, clientY: event.clientY };
      event.preventDefault(); return;
    }
    if (pending) { message("Nejprve potvrďte nebo zrušte náhled.", true); return; }
    if (!radiatorsVisible()) { message("Nejprve zapněte vrstvu radiátorů.", true); return; }
    const active = getActive(), hit = event.target.closest("[data-id]");
    const view = scene().devices.find(item => item.id === hit?.dataset.id);
    if (view) {
      field("mode").value = "edit"; deviceSelect.value = view.id; fillDevice();
      if (gesture.value === "place") return;
      const item = device(), at = world(event);
      const center = new DOMPoint(view.xMm, view.yMm).matrixTransform(plan.getScreenCTM());
      try { plan.setPointerCapture(event.pointerId); } catch { return; }
      pointer = { id: event.pointerId, kind: gesture.value, editor: active.editor, floorId,
        deviceId: item.id, baseX: mm(item.p.x), baseY: mm(item.p.y),
        startX: at.x, startY: at.y, clientX: event.clientX, clientY: event.clientY,
        centerX: center.x, centerY: center.y, angle: item.angle ?? 0,
        viewBox: plan.getAttribute("viewBox"), active: false, valid: false };
      plan.focus(); event.preventDefault(); return;
    }
    if (gesture.value !== "place" || field("mode").value !== "add" || hit) return;
    try {
      cancelOthers();
      const at = world(event), item = formDevice(at.x, at.y);
      if (!active.editor.begin_heating_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_radiator_preview(floorId, JSON.stringify({ kind: "create", item }));
      try { plan.setPointerCapture(event.pointerId); }
      catch (error) { active.editor.cancel_heating_preview(); throw error; }
      selectedAfterCommit = item.id;
      pointer = { id: event.pointerId, kind: "place", editor: active.editor, floorId,
        device: item, baseX: at.x, baseY: at.y, startX: at.x, startY: at.y,
        clientX: event.clientX, clientY: event.clientY,
        viewBox: plan.getAttribute("viewBox"), active: true, valid: true };
      plan.focus(); redraw(true, pointer.viewBox);
      message("Umístění je v náhledu; uvolnění potvrdí jeden krok.");
      event.preventDefault();
    } catch (error) {
      active.editor.cancel_heating_preview(); redraw(false);
      message(`Umístění odmítnuto: ${error.message ?? error}`, true);
    }
  });
  plan.addEventListener("pointermove", updatePointer);
  plan.addEventListener("pointerup", event => {
    if (pointer?.id !== event.pointerId) return;
    if (pointer.kind !== "pan") updatePointer(event);
    stopPointer(false);
  });
  plan.addEventListener("pointercancel", event => { if (pointer?.id === event.pointerId) stopPointer(true); });
  plan.addEventListener("lostpointercapture", event => { if (pointer?.id === event.pointerId) stopPointer(true); });
  gesture.addEventListener("change", () => { cancelAll(); plan.dataset.heatingGesture = gesture.value; });
  root.ownerDocument.addEventListener("keydown", event => {
    if (event.key === "Escape" && (pending || pointer)) {
      event.preventDefault(); cancelAll(); message("Náhled nebo gesto zrušeno."); return;
    }
    const editingText = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName);
    if (category.value !== "radiator" || !gesture.value || event.key.toLowerCase() !== "r" || editingText || event.altKey
      || event.ctrlKey || event.metaKey || !getActive() || !deviceSelect.value
      || !(event.target === plan || root.contains(event.target))) return;
    event.preventDefault();
    const item = device(); if (!item || pointer) return;
    try {
      const angle = getActive().editor.radiator_quarter_turn(item.angle ?? 0);
      field("angle").value = angle;
      preview({ kind: "edit", id: item.id, change: { angle } });
    } catch (error) { message(`Otočení odmítnuto: ${error.message ?? error}`, true); }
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
  cancel.addEventListener("click", () => { cancelAll(); if (category.value === "underfloor") fillArea(); message("Náhled zrušen."); });
  category.querySelector('[value="underfloor"]').disabled = false;
  category.addEventListener("change", () => { cancelAll(); syncCategory(); message(""); });
  for (const input of [field("underfloor-mode"), areaSelect]) {
    input.addEventListener("change", () => { cancelAll(); fillArea(); });
  }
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
  return { render, cancelAll, gestureActive: () => category.value === "radiator" && !!gesture.value,
    deactivate: () => { cancelAll(); gesture.value = ""; plan.dataset.heatingGesture = ""; } };
}
