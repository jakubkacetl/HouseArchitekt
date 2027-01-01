// Formulář pracuje jen s jedinou otevřenou VariantProject a Rust náhledem.
const mm = value => Number((value * 1000).toFixed(6));
const metres = value => Number(value) / 1000;
const groups = { power: "Silnoproud", lighting: "Spínače a osvětlení", data: "Data a slaboproud", controls: "Čidla a ovládání" };

export function startElectrical(root, { getActive, getPhase, getPlan, panBy, electricalVisible, onCommit, onPreviewChange = () => {}, cancelOthers }) {
  const field = name => root.querySelector(`#electrical-${name}`);
  const form = field("device-form"), mode = field("mode"), select = field("select"), kind = field("type");
  const confirm = field("confirm"), cancel = field("cancel"), status = field("status");
  const plan = getPlan(), gesture = field("gesture");
  let floorId = null, pending = false, remembered = "";
  let pointer = null;
  function message(text, error = false) { status.textContent = text; status.toggleAttribute("data-error", error); }
  function cancelAll() {
    if (pointer) {
      const current = pointer; pointer = null;
      if (current.active) current.editor.cancel_electrical_preview();
      if (plan.hasPointerCapture(current.id)) plan.releasePointerCapture(current.id);
    }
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
  function world(event) {
    const matrix = plan.getScreenCTM();
    if (!matrix) throw new Error("Půdorys nemá převod souřadnic.");
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }
  function pointAt(editor, fenceId, x, y) {
    return JSON.parse(editor.electrical_pointer_position(floorId, fenceId || "", x, y));
  }
  function redraw(preview, viewBox) {
    onPreviewChange(preview);
    if (preview && viewBox) plan.setAttribute("viewBox", viewBox);
  }
  function updatePointer(event) {
    const current = pointer;
    if (!current || event.pointerId !== current.id) return;
    if (current.kind === "pan") {
      const matrix = plan.getScreenCTM();
      if (!matrix) return;
      const inverse = matrix.inverse();
      const before = new DOMPoint(current.clientX, current.clientY).matrixTransform(inverse);
      const after = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
      if (Math.hypot(event.clientX - current.initialX, event.clientY - current.initialY) >= 5) current.moved = true;
      if (current.moved) panBy(after.x - before.x, after.y - before.y);
      current.clientX = event.clientX; current.clientY = event.clientY;
      return;
    }
    const moved = Math.hypot(event.clientX - current.clientX, event.clientY - current.clientY) >= 4;
    if (!current.active && !moved) return;
    try {
      if (!current.active) {
        cancelOthers();
        if (!current.editor.begin_electrical_preview()) throw new Error("Náhled patří jinému nástroji.");
        current.active = true;
      }
      current.valid = false;
      let operation;
      if (current.kind === "rotate") {
        const angle = current.editor.electrical_dragged_angle(
          event.clientX - current.centerX, event.clientY - current.centerY,
          event.shiftKey, event.ctrlKey || event.metaKey, current.angle);
        operation = { kind: "edit", id: current.deviceId, change: { angle } };
        field("angle").value = angle;
      } else {
        const at = world(event);
        const position = pointAt(current.editor, current.fenceId,
          current.baseX + at.x - current.startX, current.baseY + at.y - current.startY);
        operation = current.kind === "place"
          ? { kind: "create", device: { ...current.device, p: position } }
          : { kind: "edit", id: current.deviceId, change: { position } };
        field("x").value = mm(position.x); field("y").value = mm(position.y);
      }
      current.editor.update_electrical_preview(floorId, JSON.stringify(operation));
      current.valid = true; current.moved = true;
      redraw(true, current.viewBox);
      message("Náhled tahu elektrozařízení; uvolnění potvrdí jeden krok.");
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
    if (cancelled || !current.valid) {
      current.editor.cancel_electrical_preview(); redraw(false);
      if (!cancelled) message("Neplatný poslední návrh se nepotvrdil.", true);
      return;
    }
    if (current.kind === "place" && !current.moved) {
      pending = true; confirm.disabled = cancel.disabled = false;
      message("Umístění je v náhledu. Potvrďte nebo zrušte.");
      return;
    }
    try {
      const changed = current.editor.commit_electrical_preview();
      redraw(false);
      if (changed) onCommit(); else render();
      message(changed ? "Gesto potvrzeno jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) {
      current.editor.cancel_electrical_preview(); redraw(false);
      message(`Gesto odmítnuto: ${error.message ?? error}`, true);
    }
  }
  plan.addEventListener("contextmenu", event => event.preventDefault());
  plan.addEventListener("pointerdown", event => {
    if (plan.dataset.heatingGesture) return;
    if (pointer || !getActive()) return;
    if (event.button !== 0 || event.altKey) {
      if (![0, 1, 2].includes(event.button)) return;
      try { plan.setPointerCapture(event.pointerId); } catch { return; }
      pointer = { id: event.pointerId, kind: "pan", initialX: event.clientX, initialY: event.clientY,
        clientX: event.clientX, clientY: event.clientY, moved: false, active: false };
      event.preventDefault(); return;
    }
    if (pending) { message("Nejprve potvrďte nebo zrušte náhled.", true); return; }
    if (!electricalVisible()) { message("Nejprve zapněte vrstvu elektrozařízení.", true); return; }
    const hit = event.target.closest("[data-id]");
    const active = getActive();
    if (hit && scene().devices.some(item => item.id === hit.dataset.id)) {
      cancelOthers();
      mode.value = "edit"; select.value = hit.dataset.id; fill();
      const item = selected(), view = scene().devices.find(device => device.id === item.id);
      const center = new DOMPoint(view.renderedXMm, view.renderedYMm).matrixTransform(plan.getScreenCTM());
      try { plan.setPointerCapture(event.pointerId); } catch { return; }
      const at = world(event);
      pointer = { id: event.pointerId, kind: gesture.value, editor: active.editor,
        deviceId: item.id, fenceId: item.fenceId ?? "", baseX: mm(item.p.x), baseY: mm(item.p.y),
        startX: at.x, startY: at.y, clientX: event.clientX, clientY: event.clientY,
        centerX: center.x, centerY: center.y, angle: item.angle ?? 0,
        viewBox: plan.getAttribute("viewBox"), active: false, valid: false, moved: false };
      plan.focus(); event.preventDefault(); return;
    }
    if (mode.value !== "add") return;
    try {
      cancelOthers();
      const at = world(event), value = values(), id = `electrical-${crypto.randomUUID()}`;
      const position = pointAt(active.editor, value.fenceId, at.x, at.y);
      const device = { id, system: "electricity", ...value, p: position };
      if (!active.editor.begin_electrical_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_electrical_preview(floorId, JSON.stringify({ kind: "create", device }));
      try { plan.setPointerCapture(event.pointerId); }
      catch (error) { active.editor.cancel_electrical_preview(); throw error; }
      remembered = id;
      pointer = { id: event.pointerId, kind: "place", editor: active.editor, device,
        fenceId: value.fenceId, baseX: at.x, baseY: at.y, startX: at.x, startY: at.y,
        clientX: event.clientX, clientY: event.clientY,
        viewBox: plan.getAttribute("viewBox"), active: true, valid: true, moved: false };
      plan.focus(); redraw(true, pointer.viewBox);
      message("Umístění je v náhledu; uvolněním nebo tlačítkem návrh dokončete.");
      event.preventDefault();
    } catch (error) {
      active.editor.cancel_electrical_preview(); redraw(false);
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
  gesture.addEventListener("change", () => { cancelAll(); plan.dataset.electricalGesture = gesture.value; });
  root.ownerDocument.addEventListener("keydown", event => {
    if (event.key === "Escape" && (pending || pointer)) {
      event.preventDefault(); cancelAll(); message("Náhled nebo gesto zrušeno."); return;
    }
    const editingText = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName);
    if (event.key.toLowerCase() !== "r" || editingText || event.altKey || event.ctrlKey || event.metaKey
      || plan.dataset.heatingGesture
      || !getActive() || !select.value || !(event.target === plan || root.contains(event.target))) return;
    event.preventDefault();
    if (pointer) { message("Nejprve dokončete gesto.", true); return; }
    const item = selected(); if (!item) return;
    try {
      const angle = getActive().editor.electrical_quarter_turn(item.angle ?? 0);
      field("angle").value = angle;
      preview({ kind: "edit", id: item.id, change: { angle } });
    } catch (error) { message(`Otočení odmítnuto: ${error.message ?? error}`, true); }
  });
  return { render, cancelAll };
}
