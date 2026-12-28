import { dimensionTool } from "../dimensions/tool.js";
import { drawPlan } from "./plan.js";

// Zaokrouhlení patří jen do formuláře. Nezměněná délka nesmí přepočítat osu.
const displayedLength = mm => Number(mm.toFixed(6));

export function startWalls(root, { getActive, onCommit, WallGesture }) {
  const field = name => root.querySelector("#wall-" + name);
  const form = field("form"), choose = field("select"), status = field("status");
  const splitForm = field("split-form"), splitOffset = field("split-offset");
  const length = field("length"), thickness = field("thickness"), material = field("material");
  const confirm = field("confirm"), cancel = field("cancel");
  const undo = field("undo"), redo = field("redo");
  const figure = root.querySelector("figure");
  const plan = field("plan");
  let floorId, selected, pending = false;
  let view = null, layout = null, drag = null;

  const at = event => layout.transform.pointer(event);

  const dimension = dimensionTool(field("dimension"), {
    context: () => ({ editor: getActive()?.editor, floorId }),
    redraw: () => show(selected),
    message,
    commit: () => {
      const previousView = view;
      onCommit();
      view = previousView;
    }
  });

  function cancelGesture() {
    if (dimension.active) {
      dimension.stop();
      message("Kótování ukončeno.");
      if (selected) show(selected);
    }
    if (!drag) return;
    const current = drag;
    drag = null;
    if (current.gesture) {
      current.gesture.cancel(current.editor, current.id);
      current.gesture.free();
    }
    if (plan.hasPointerCapture(current.id)) plan.releasePointerCapture(current.id);
    if (selected) show(selected);
  }

  function message(text, error = false) {
    status.toggleAttribute("data-error", error);
    status.textContent = text;
  }

  function stop() {
    cancelGesture();
    if (pending) getActive()?.editor.cancel_wall_preview();
    pending = false;
    confirm.disabled = cancel.disabled = true;
  }

  function show(wall, previous) {
    layout = drawPlan(plan, field("details"), wall, previous, view, dimension.layer);
    view = layout.view;
  }

  function load() {
    stop();
    selected = null;
    if (!choose.value) {
      message("");
      return;
    }
    selected = JSON.parse(getActive().editor.wall_snapshot(floorId, choose.value));
    length.value = displayedLength(selected.length_mm);
    thickness.value = selected.thickness_mm;
    material.value = selected.material ?? "";
    splitOffset.value = displayedLength(selected.length_mm / 2);
    show(selected);
    message("Při změně délky zůstane A pevné. S bodem B se posunou připojené konce zdí.");
  }

  function render() {
    stop();
    view = null;
    const active = getActive();
    root.hidden = !active;
    if (!active) return;
    const project = JSON.parse(active.json);
    const floor = project.floors.find(f => f.id === project.active) ?? project.floors[0];
    floorId = floor?.id;
    const current = choose.value;
    const walls = floor?.walls ?? [];
    choose.replaceChildren(...walls.map(w => new Option(w.id, w.id)));
    if (walls.some(w => w.id === current)) choose.value = current;
    field("empty").hidden = walls.length > 0;
    form.hidden = splitForm.hidden = figure.hidden = !walls.length;
    undo.disabled = !active.editor.undo_count();
    redo.disabled = !active.editor.redo_count();
    load();
  }

  field("dimension").addEventListener("click", () => {
    if (pending) return message("Nejprve potvrďte nebo zrušte náhled.", true);
    if (dimension.active) return cancelGesture();
    if (selected && !drag) dimension.start();
  });
  choose.addEventListener("change", () => { cancelGesture(); load(); });
  form.addEventListener("focusin", cancelGesture, true);
  splitForm.addEventListener("focusin", cancelGesture, true);
  plan.addEventListener("contextmenu", event => event.preventDefault());
  plan.addEventListener("pointerdown", event => {
    if (drag || !selected || ![0, 1, 2].includes(event.button)) return;
    if (pending) {
      message("Nejprve potvrďte nebo zrušte náhled z formuláře.", true);
      return;
    }
    const active = getActive();
    if (!active) return;
    const start = at(event);
    const pan = event.button !== 0 || event.altKey;
    const handle = pan || dimension.active ? null : event.target.getAttribute("data-wall-handle");
    let gesture = null;
    if (handle) {
      try {
        gesture = WallGesture.begin(active.editor, event.pointerId, floorId, selected.wall_id,
          handle, start.x, start.y, view.scale, layout.normal.x, layout.normal.y);
      } catch (error) {
        message(`Tažení nelze zahájit. ${error.message ?? error}`, true);
        return;
      }
    }
    try { plan.setPointerCapture(event.pointerId); }
    catch (error) {
      if (gesture) { gesture.cancel(active.editor, event.pointerId); gesture.free(); }
      message(`Ukazatel nelze zachytit. ${error.message ?? error}`, true);
      return;
    }
    drag = { id: event.pointerId, start, last: start, gesture, editor: active.editor,
      rightClick: dimension.active && event.button === 2 && !event.altKey,
      pan, wallId: event.target.getAttribute("data-wall-id") };
    event.preventDefault();
  });
  plan.addEventListener("pointerleave", () => {
    if (!drag && dimension.active) dimension.leave();
  });
  plan.addEventListener("pointermove", event => {
    if (!drag) {
      if (dimension.active) dimension.input(at(event), event.shiftKey);
      return;
    }
    if (drag.id !== event.pointerId) return;
    const current = at(event);
    if (drag.pan) {
      if (drag.rightClick && distancePx(current, drag.start) < 5) return;
      drag.rightClick = false;
      view.panX += current.x - drag.last.x;
      view.panY += current.y - drag.last.y;
      if (dimension.active) dimension.input(at(event), event.shiftKey);
      else show(selected);
    } else if (dimension.active) {
      dimension.input(current, event.shiftKey);
    } else if (drag.gesture) {
      try {
        const preview = drag.gesture.pointer_move(drag.editor, drag.id, current.x, current.y);
        if (preview) show(JSON.parse(preview), selected);
        message("");
      } catch (error) {
        show(selected);
        message(`Změna odmítnuta. ${error.message ?? error}`, true);
      }
    }
    drag.last = current;
  });
  function distancePx(p, start) {
    return Math.hypot(p.x - start.x, p.y - start.y) * p.pixelsPerUnit;
  }
  plan.addEventListener("pointerup", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const current = drag;
    drag = null;
    const end = at(event);
    if (plan.hasPointerCapture(event.pointerId)) plan.releasePointerCapture(event.pointerId);
    if (dimension.active) {
      const distance = distancePx(end, current.start);
      if (current.rightClick && event.button === 2 && distance < 5) cancelGesture();
      else if (!current.pan && distance < 9) dimension.input(end, event.shiftKey, true);
      return;
    }
    if (current.gesture) {
      try {
        const changed = current.gesture.pointer_up(current.editor, current.id, end.x, end.y);
        if (changed) onCommit(); else show(selected);
        message(changed ? "Tažení potvrzeno." : "Geometrie se nezměnila.");
      } catch (error) {
        show(selected);
        message(`Změna odmítnuta. ${error.message ?? error}`, true);
      } finally { current.gesture.free(); }
    // Původní select ignoruje Shift; nemění jednoduchý výběr ani geometrii úchytu.
    } else if (!current.pan && current.wallId
      && distancePx(end, current.start) < 9) {
      choose.value = current.wallId;
      load();
    }
  });
  plan.addEventListener("pointercancel", event => { if (drag?.id === event.pointerId) cancelGesture(); });
  plan.addEventListener("lostpointercapture", event => { if (drag?.id === event.pointerId) cancelGesture(); });
  form.addEventListener("input", () => {
    if (pending) {
      stop();
      show(selected);
      message("Údaje se změnily. Zobrazte nový náhled.");
    }
  });
  splitForm.addEventListener("input", () => {
    if (pending) {
      stop();
      show(selected);
      message("Vzdálenost se změnila. Zobrazte nový náhled.");
    }
  });
  splitForm.addEventListener("submit", event => {
    event.preventDefault();
    cancelGesture();
    stop();
    const active = getActive();
    if (!active || !selected) return;
    if (!active.editor.begin_wall_preview()) {
      message("Nejprve potvrďte nebo zrušte náhled jiného nástroje.", true);
      return;
    }
    pending = true;
    const newWallId = `wall-split-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      const preview = JSON.parse(active.editor.update_wall_split_preview(
        floorId, choose.value, splitOffset.valueAsNumber, newWallId));
      show(preview, selected);
      confirm.disabled = cancel.disabled = false;
      message("Oranžová zeď je náhled dělení. Potvrzení vytvoří jeden krok historie.");
    } catch (error) {
      stop();
      show(selected);
      message("Dělení odmítnuto. " + (error.message ?? error), true);
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    cancelGesture();
    stop();
    const active = getActive();
    if (!active || !selected) return;
    const changes = [
      length.valueAsNumber === displayedLength(selected.length_mm) ? undefined : length.valueAsNumber,
      thickness.valueAsNumber === selected.thickness_mm ? undefined : thickness.valueAsNumber,
      material.value === (selected.material ?? "") ? undefined : material.value,
    ];
    if (changes.every(value => value === undefined)) {
      show(selected);
      message("Údaje odpovídají potvrzenému stavu.");
      return;
    }
    if (!active.editor.begin_wall_preview()) {
      message("Nejprve potvrďte nebo zrušte náhled otvoru.", true);
      return;
    }
    pending = true;
    try {
      const preview = JSON.parse(active.editor.update_wall_preview(floorId, choose.value, ...changes));
      show(preview, selected);
      confirm.disabled = cancel.disabled = false;
      message("Oranžová zeď je náhled. Změna se uloží až po potvrzení.");
    } catch (error) {
      stop();
      show(selected);
      message("Změna odmítnuta. " + (error.message ?? error), true);
    }
  });

  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_wall_preview();
      pending = false;
      if (changed) onCommit(); else render();
      message(changed ? "Změna potvrzena." : "Geometrie se nezměnila.");
    } catch (error) {
      load();
      message("Potvrzení selhalo. " + (error.message ?? error), true);
    }
  });
  function discard() {
    load();
    message("Náhled zrušen bez zápisu.");
  }
  cancel.addEventListener("click", discard);
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && (drag || dimension.active)) {
      event.preventDefault();
      cancelGesture();
    } else if (event.key === "Escape" && pending) {
      event.preventDefault();
      discard();
    }
  });
  for (const [button, action] of [[undo, "undo"], [redo, "redo"]]) {
    button.addEventListener("click", () => {
      try {
        stop();
        if (getActive().editor[action]()) onCommit(); else render();
      } catch (error) {
        load();
        message(String(error), true);
      }
    });
  }
  return { render, cancelGesture, cancelAll: stop };
}
