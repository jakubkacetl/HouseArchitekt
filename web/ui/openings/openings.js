const mm = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });
import { renderPlan, wallPosition } from "./plan.js";
import { renderLocal } from "./local.js";

export function startOpenings(root, { getActive, onCommit }) {
  const choose = root.querySelector("#opening-select");
  const field = root.querySelector("#opening-field");
  const part = root.querySelector("#opening-part");
  const value = root.querySelector("#opening-value");
  const form = root.querySelector("#opening-form");
  const confirm = root.querySelector("#opening-confirm");
  const cancel = root.querySelector("#opening-cancel");
  const undo = root.querySelector("#opening-undo");
  const redo = root.querySelector("#opening-redo");
  const status = root.querySelector("#opening-status");
  const parts = root.querySelector("#opening-parts");
  const label = root.querySelector("#opening-label");
  const plan = root.querySelector("#opening-plan");
  const planNote = root.querySelector("#opening-plan-note");
  const localPreview = root.querySelector("#opening-local-preview");
  const section = root.querySelector("#opening-section");
  let pending = false;
  let drag = null;

  function selection() {
    try { return JSON.parse(choose.value); } catch { return null; }
  }
  function snapshot() {
    const active = getActive();
    const selected = selection();
    if (!active || !selected) return null;
    return JSON.parse(active.editor.opening_snapshot(...selected));
  }
  function show(data, isPreview = false) {
    parts.replaceChildren();
    if (!data) { label.textContent = ""; renderPlan(plan, null); renderLocal(localPreview, section, null); return; }
    for (const entry of data.parts) {
      const row = document.createElement("tr");
      for (const text of [entry.id, `${mm.format(entry.start_mm)}–${mm.format(entry.end_mm)}`, mm.format(entry.length_mm), mm.format(entry.height_mm), mm.format(entry.width_mm), mm.format(entry.transverse_mm)]) {
        const cell = document.createElement("td");
        cell.textContent = text;
        row.append(cell);
      }
      parts.append(row);
    }
    const groups = new Map();
    for (const entry of data.parts) {
      if (entry.coupling != null) groups.set(entry.coupling, [...groups.get(entry.coupling) ?? [], entry.id]);
    }
    label.textContent = [...groups].filter(([, ids]) => ids.length >= 2).map(([group, ids]) =>
      `S${group}: ${ids.join(" + ")} · ${data.rod_counts[group] ?? 0} tyče · ${data.coupling_notes[group] ?? ""}`
    ).join("; ");
    status.textContent = isPreview ? "Platný náhled. Potvrďte nebo zrušte změnu." : "Potvrzený stav varianty.";
    const active = getActive();
    const selected = selection();
    const scene = JSON.parse(isPreview ? active.editor.preview_opening_plan(...selected) : active.editor.opening_plan(...selected));
    renderPlan(plan, scene, isPreview);
    const pair = JSON.parse(isPreview ? active.editor.preview_opening_local_scene(...selected)
      : active.editor.opening_local_scene(...selected));
    renderLocal(localPreview, section, pair);
    planNote.textContent = scene.legacy_position
      ? "Půdorys historické polohy překladu je jen pro čtení."
      : "Půdorys otevřené varianty. Táhněte modrý bod u pravého okraje dveří; změnu potvrďte, zrušte nebo stiskněte Esc.";
    if (scene.legacy_position && !isPreview) status.textContent = "Historická poloha překladu: půdorys je jen pro čtení.";
  }
  function refreshFields() {
    const data = snapshot();
    const chosenPart = part.value;
    part.replaceChildren(...(data?.parts ?? []).map((entry) => new Option(entry.id, entry.id)));
    if (data?.parts.some((entry) => entry.id === chosenPart)) part.value = chosenPart;
    part.disabled = !data?.parts.length || field.value === "opening-width";
    const selectedPart = data?.parts.find((entry) => entry.id === part.value);
    value.value = field.value === "opening-width" ? (data?.width_mm ?? "")
      : field.value === "lintel-height" ? (selectedPart?.height_mm ?? "") : (selectedPart?.width_mm ?? "");
    show(data);
  }
  function stopPreview() {
    if (pending) getActive()?.editor.cancel_opening_preview();
    pending = false;
    confirm.disabled = cancel.disabled = true;
  }
  function cancelDrag() {
    if (!drag && !pending) return;
    if (drag && plan.hasPointerCapture(drag.pointerId)) plan.releasePointerCapture(drag.pointerId);
    drag = null;
    stopPreview();
    refreshFields();
    status.textContent = "Tažení nebo náhled zrušen bez zápisu.";
  }
  function render() {
    stopPreview();
    const active = getActive();
    root.hidden = !active;
    if (!active) return;
    const project = JSON.parse(active.json);
    const floor = project.floors.find((item) => item.id === project.active) ?? project.floors[0];
    const current = choose.value;
    const options = [];
    if (floor) for (const wall of floor.walls) for (const opening of wall.openings) {
      if (opening.type === "door") options.push(new Option(`${opening.id} · ${wall.id}`, JSON.stringify([floor.id, wall.id, opening.id])));
    }
    choose.replaceChildren(...options);
    if (options.some((option) => option.value === current)) choose.value = current;
    root.querySelector("#opening-empty").hidden = options.length > 0;
    form.hidden = !options.length;
    undo.disabled = !active.editor.undo_count();
    redo.disabled = !active.editor.redo_count();
    refreshFields();
  }
  choose.addEventListener("change", () => { stopPreview(); refreshFields(); });
  field.addEventListener("change", () => { stopPreview(); refreshFields(); });
  part.addEventListener("change", () => { stopPreview(); refreshFields(); });
  value.addEventListener("input", stopPreview);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    stopPreview();
    const active = getActive();
    const selected = selection();
    if (!active || !selected) return;
    try {
      if (!Number.isFinite(value.valueAsNumber)) throw new Error("Zadejte platný rozměr.");
      if (!active.editor.begin_opening_preview()) throw new Error("Náhled nelze zahájit.");
      const result = JSON.parse(active.editor.update_opening_preview(...selected, field.value, part.value, value.valueAsNumber));
      pending = true;
      confirm.disabled = cancel.disabled = false;
      show(result, true);
    } catch (error) {
      active.editor.cancel_opening_preview();
      status.textContent = `Změna odmítnuta: ${error.message ?? error}`;
      show(snapshot());
      status.textContent = `Změna odmítnuta: ${error.message ?? error}`;
    }
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_opening_preview();
      pending = false;
      if (changed) onCommit(); else render();
    } catch (error) { status.textContent = `Potvrzení selhalo: ${error.message ?? error}`; render(); }
  });
  cancel.addEventListener("click", () => { stopPreview(); refreshFields(); status.textContent = "Náhled zrušen."; });
  plan.addEventListener("pointerdown", (event) => {
    if (event.target.getAttribute("data-opening-handle") !== "right") return;
    stopPreview();
    const active = getActive();
    const selected = selection();
    if (!active || !selected || !active.editor.begin_opening_preview()) return;
    const scene = JSON.parse(active.editor.opening_plan(...selected));
    const wall = scene.walls.find((item) => item.id === scene.selected_wall_id);
    drag = { pointerId: event.pointerId, selected, wall,
      startWidth: scene.opening.width_mm,
      startRight: scene.opening_intervals.at(-1).right_mm };
    plan.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  plan.addEventListener("pointermove", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const active = getActive();
    const right = wallPosition(plan, drag.wall, event);
    const width = Math.round((drag.startWidth + 2 * (right - drag.startRight)) / 10) * 10;
    if (width === drag.startWidth) return;
    try {
      const result = JSON.parse(active.editor.update_opening_preview(...drag.selected, "opening-width", "", width));
      pending = true;
      confirm.disabled = cancel.disabled = false;
      show(result, true);
      status.textContent = "Náhled tažení. Potvrďte, zrušte nebo stiskněte Esc.";
    } catch (error) {
      pending = false;
      confirm.disabled = cancel.disabled = true;
      show(snapshot());
      status.textContent = `Tažení odmítnuto: ${error.message ?? error}`;
    }
  });
  plan.addEventListener("pointerup", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag = null;
    if (!pending) getActive()?.editor.cancel_opening_preview();
  });
  plan.addEventListener("pointercancel", cancelDrag);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && (drag || pending)) {
      event.preventDefault();
      cancelDrag();
    }
  });
  undo.addEventListener("click", () => { try { if (getActive().editor.undo()) onCommit(); } catch (error) { status.textContent = String(error); } });
  redo.addEventListener("click", () => { try { if (getActive().editor.redo()) onCommit(); } catch (error) { status.textContent = String(error); } });
  return { render, cancelAll: cancelDrag };
}
