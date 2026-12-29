import { drawExterior } from "./plan.js";

const mm = value => Number((value * 1000).toFixed(6));
const metres = value => Number(value) / 1000;
const option = id => new Option(id, id);
const id = prefix => `${prefix}-${crypto.randomUUID()}`;

export function startExterior(root, { getActive, onCommit, cancelOthers }) {
  const field = key => root.querySelector(`#exterior-${key}`);
  const status = field("status"), confirm = field("confirm"), cancel = field("cancel");
  const plan = field("plan"), fenceMode = field("fence-mode"), fenceSelect = field("fence-select");
  const gateMode = field("gate-mode"), gateFence = field("gate-fence"), gateSelect = field("gate-select");
  const surfaceMode = field("surface-mode"), surfaceSelect = field("surface-select");
  let pending = false, floorId = null;
  const source = () => JSON.parse(getActive().json);
  const floor = () => { const project = source(); return project.floors.find(item => item.id === project.active) ?? project.floors[0]; };
  const snapshot = (preview = false) => JSON.parse(preview ? getActive().editor.preview_exterior_snapshot(floorId) : getActive().editor.exterior_snapshot(floorId));
  const scene = preview => JSON.parse(preview ? getActive().editor.preview_exterior_scene(floorId) : getActive().editor.exterior_scene(floorId));
  const currentFence = () => snapshot().fences.find(item => item.id === fenceSelect.value);
  const currentGate = () => snapshot().fences.find(item => item.id === gateFence.value)?.gates.find(item => item.id === gateSelect.value);
  const currentSurface = () => snapshot().outdoor.find(item => item.id === surfaceSelect.value);
  function message(value, error = false) { status.textContent = value; status.toggleAttribute("data-error", error); }
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_exterior_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
  }
  function visibility() {
    return { fences: field("show-fences").checked, gates: field("show-gates").checked,
      devices: field("show-devices").checked, surfaces: field("show-surfaces").checked,
      phase: field("phase").value,
      devicePhases: new Map((floor()?.installations ?? []).map(item => [item.id, item.phase ?? "existing"])) };
  }
  function draw(preview = false) {
    drawExterior(plan, scene(preview), visibility());
    const data = snapshot(preview);
    const rows = field("rows"); rows.replaceChildren();
    for (const fence of data.fences) {
      const row = document.createElement("tr");
      for (const value of [fence.id, `${fence.gates.length} bran`, `${mm(fence.thickness)} / ${mm(fence.height)} mm`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      rows.append(row);
    }
    for (const surface of data.outdoor) {
      const row = document.createElement("tr");
      for (const value of [surface.id, surface.kind, `${surface.points.length} bodů`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      rows.append(row);
    }
  }
  function number(key) { return field(key).valueAsNumber; }
  function set(key, value) { field(key).value = value; }
  function fenceFields() {
    const item = fenceMode.value === "edit" ? currentFence() : null;
    const values = item ? { ax: mm(item.a.x), ay: mm(item.a.y), bx: mm(item.b.x), by: mm(item.b.y),
      thickness: mm(item.thickness), height: mm(item.height) } :
      { ax: 0, ay: 0, bx: 3000, by: 0, thickness: 150, height: 1600 };
    for (const [key, value] of Object.entries(values)) set(`fence-${key}`, value);
    field("fence-submit").disabled = fenceMode.value === "edit" && !item;
    field("fence-remove").disabled = !item;
  }
  function gateFields() {
    const item = gateMode.value === "edit" ? currentGate() : null;
    const values = item ? { kind: item.type, offset: mm(item.offset), width: mm(item.width),
      height: mm(item.height), outward: item.outward } :
      { kind: "gate", offset: 1500, width: 1000, height: 1500, outward: false };
    for (const [key, value] of Object.entries(values)) {
      if (key === "outward") field("gate-outward").checked = value;
      else set(`gate-${key}`, value);
    }
    field("gate-submit").disabled = !gateFence.value || gateMode.value === "edit" && !item;
    field("gate-remove").disabled = !item;
  }
  function surfaceFields() {
    const item = surfaceMode.value === "edit" ? currentSurface() : null;
    set("surface-kind", item?.kind ?? "driveway");
    set("surface-width", item?.width == null ? 3000 : mm(item.width));
    set("surface-points", item ? item.points.map(point => `${mm(point.x)} ${mm(point.y)}`).join("\n") : "0 0\n3000 0");
    field("surface-width").closest("label").hidden = field("surface-kind").value === "lawn";
    field("surface-submit").disabled = surfaceMode.value === "edit" && !item;
    field("surface-remove").disabled = !item;
  }
  function render() {
    cancelAll();
    const active = getActive(); root.hidden = !active;
    if (!active) return;
    try {
      floorId = floor().id;
      const data = snapshot();
      const selectedFence = fenceSelect.value, selectedParent = gateFence.value;
      const selectedGate = gateSelect.value, selectedSurface = surfaceSelect.value;
      fenceSelect.replaceChildren(...data.fences.map(item => option(item.id)));
      gateFence.replaceChildren(...data.fences.map(item => option(item.id)));
      surfaceSelect.replaceChildren(...data.outdoor.map(item => option(item.id)));
      if (data.fences.some(item => item.id === selectedFence)) fenceSelect.value = selectedFence;
      if (data.fences.some(item => item.id === selectedParent)) gateFence.value = selectedParent;
      const gates = data.fences.find(item => item.id === gateFence.value)?.gates ?? [];
      gateSelect.replaceChildren(...gates.map(item => option(item.id)));
      if (gates.some(item => item.id === selectedGate)) gateSelect.value = selectedGate;
      if (data.outdoor.some(item => item.id === selectedSurface)) surfaceSelect.value = selectedSurface;
      fenceFields(); gateFields(); surfaceFields(); draw();
      field("undo").disabled = !active.editor.undo_count(); field("redo").disabled = !active.editor.redo_count();
      message("");
    } catch (error) { message(`Exteriér nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function preview(update) {
    cancelOthers(); cancelAll();
    const active = getActive(); if (!active) return;
    try {
      if (!active.editor.begin_exterior_preview()) throw new Error("Náhled patří jinému nástroji.");
      update(active.editor);
      pending = true; confirm.disabled = cancel.disabled = false;
      draw(true); message("Návrh exteriéru. Potvrďte nebo zrušte.");
    } catch (error) {
      active.editor.cancel_exterior_preview(); pending = false;
      confirm.disabled = cancel.disabled = true;
      try { draw(); } catch { /* neplatný návrh už byl zahozen */ }
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  function point(x, y) { return { x: metres(x), y: metres(y) }; }
  field("fence-form").addEventListener("submit", event => {
    event.preventDefault(); const add = fenceMode.value === "add", old = add ? null : currentFence();
    const target = add ? id("fence") : fenceSelect.value;
    const input = { ...(old ?? {}), id: target,
      a: { ...(old?.a ?? {}), ...point(number("fence-ax"), number("fence-ay")) },
      b: { ...(old?.b ?? {}), ...point(number("fence-bx"), number("fence-by")) },
      thickness: metres(number("fence-thickness")), height: metres(number("fence-height")),
      gates: old?.gates ?? [] };
    preview(editor => editor.update_fence_preview(floorId, target, add ? "add" : "edit", JSON.stringify(input)));
  });
  field("fence-remove").addEventListener("click", () => preview(editor => editor.update_fence_preview(floorId, fenceSelect.value, "remove", "")));
  field("gate-form").addEventListener("submit", event => {
    event.preventDefault(); const add = gateMode.value === "add", old = add ? null : currentGate();
    const target = add ? id("gate") : gateSelect.value;
    const input = { ...(old ?? {}), id: target, type: field("gate-kind").value,
      offset: metres(number("gate-offset")), width: metres(number("gate-width")),
      height: metres(number("gate-height")), outward: field("gate-outward").checked };
    preview(editor => editor.update_gate_preview(floorId, gateFence.value, target, add ? "add" : "edit", JSON.stringify(input)));
  });
  field("gate-remove").addEventListener("click", () => preview(editor => editor.update_gate_preview(floorId, gateFence.value, gateSelect.value, "remove", "")));
  function pointsFromText() {
    return field("surface-points").value.trim().split(/\n+/).map(line => {
      const values = line.trim().split(/[\s;,]+/).map(Number);
      if (values.length !== 2 || values.some(value => !Number.isFinite(value))) throw new Error("Každý bod zadejte jako X Y v mm.");
      return point(values[0], values[1]);
    });
  }
  field("surface-form").addEventListener("submit", event => {
    event.preventDefault();
    try {
      const add = surfaceMode.value === "add", old = add ? null : currentSurface(), target = add ? id("outdoor") : surfaceSelect.value;
      const kind = field("surface-kind").value;
      const input = { ...(old ?? {}), id: target, kind, points: pointsFromText() };
      if (kind === "lawn") delete input.width; else input.width = metres(number("surface-width"));
      preview(editor => editor.update_surface_preview(floorId, target, add ? "add" : "edit", JSON.stringify(input)));
    } catch (error) { message(error.message ?? String(error), true); }
  });
  field("surface-remove").addEventListener("click", () => preview(editor => editor.update_surface_preview(floorId, surfaceSelect.value, "remove", "")));
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_exterior_preview(); pending = false;
      if (changed) onCommit(); else render();
      message(changed ? "Exteriér uložen jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) { cancelAll(); render(); message(String(error), true); }
  });
  cancel.addEventListener("click", () => { cancelAll(); render(); message("Náhled zrušen."); });
  for (const [key, update] of [["fence-mode", fenceFields], ["fence-select", fenceFields],
    ["gate-mode", gateFields], ["gate-select", gateFields], ["surface-mode", surfaceFields], ["surface-select", surfaceFields]]) {
    field(key).addEventListener("change", () => { cancelAll(); update(); draw(); });
  }
  gateFence.addEventListener("change", () => {
    cancelAll(); const gates = snapshot().fences.find(item => item.id === gateFence.value)?.gates ?? [];
    gateSelect.replaceChildren(...gates.map(item => option(item.id))); gateFields(); draw();
  });
  field("surface-kind").addEventListener("change", () => {
    field("surface-width").closest("label").hidden = field("surface-kind").value === "lawn";
  });
  for (const key of ["show-fences", "show-gates", "show-devices", "show-surfaces", "phase"]) {
    field(key).addEventListener("change", () => draw(pending));
  }
  for (const input of root.querySelectorAll("input,select,textarea")) {
    input.addEventListener("input", () => {
      if (pending) { cancelAll(); draw(); message("Údaje se změnily. Vytvořte nový náhled."); }
    });
  }
  for (const action of ["undo", "redo"]) field(action).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { message(String(error), true); }
  });
  function refreshVisibility() { if (getActive()) draw(pending); }
  return { render, cancelAll, refreshVisibility };
}
