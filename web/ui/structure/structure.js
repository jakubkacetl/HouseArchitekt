const ns = "http://www.w3.org/2000/svg";
const fmt = value => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value);
const option = (label, value) => new Option(label, value);

export function startStructure(root, { getActive, onCommit, cancelOthers }) {
  const field = key => root.querySelector(`#structure-${key}`);
  const status = field("status"), confirm = field("confirm"), cancel = field("cancel");
  const beamSelect = field("beam-select"), beamMode = field("beam-mode"), beamPlacement = field("beam-placement");
  const chimneySelect = field("chimney-select"), chimneyMode = field("chimney-mode");
  let pending = false;

  const project = () => JSON.parse(getActive().json);
  const floor = () => { const value = project(); return value.floors.find(f => f.id === value.active) ?? value.floors[0]; };
  const before = () => field("phase-view").value === "before";
  const beamLayout = () => JSON.parse(getActive().editor.beam_layout(floor().id, before()));
  const chimneyScene = () => JSON.parse(getActive().editor.chimney_scene(floor().id));
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_structure_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
  }
  function shape(svg, kind, points, title) {
    const element = document.createElementNS(ns, kind === "line" ? "line" : "polygon");
    element.setAttribute("class", title);
    if (kind === "line") {
      element.setAttribute("x1", points[0].x_mm); element.setAttribute("y1", points[0].y_mm);
      element.setAttribute("x2", points[1].x_mm); element.setAttribute("y2", points[1].y_mm);
    } else element.setAttribute("points", points.map(p => `${p.x_mm},${p.y_mm}`).join(" "));
    svg.append(element);
  }
  function frame(svg, points) {
    if (!points.length) { svg.setAttribute("viewBox", "0 0 6000 4000"); return; }
    const x = Math.min(...points.map(p => p.x_mm)), y = Math.min(...points.map(p => p.y_mm));
    svg.setAttribute("viewBox", `${x - 300} ${y - 300} ${Math.max(1000, Math.max(...points.map(p => p.x_mm)) - x) + 600} ${Math.max(1000, Math.max(...points.map(p => p.y_mm)) - y) + 600}`);
  }
  function drawBeams(layout) {
    const rows = field("beam-rows"), svg = field("beam-plan");
    rows.replaceChildren(); svg.replaceChildren();
    const points = layout.flatMap(beam => beam.segments.flatMap(s => [s.a, s.b])); frame(svg, points);
    for (const beam of layout) {
      const row = document.createElement("tr");
      for (const value of [beam.id, beam.error ?? `${beam.segments.length} úseků`,
        `${fmt(beam.width_mm)} × ${fmt(beam.height_mm)} mm`,
        `${fmt(beam.bottom_mm)} / ${fmt(beam.top_mm)} mm`, beam.reference]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      rows.append(row);
      for (const segment of beam.segments) shape(svg, "line", [segment.a, segment.b], "beam-segment");
    }
  }
  function drawChimneys(scene) {
    const rows = field("chimney-rows"), svg = field("chimney-plan");
    rows.replaceChildren(); svg.replaceChildren();
    frame(svg, [...scene.chimneys.flatMap(c => c.outline), ...scene.ceiling_cutouts.flatMap(c => c.outline)]);
    for (const cut of scene.ceiling_cutouts) shape(svg, "polygon", cut.outline, "chimney-cutout");
    for (const chimney of scene.chimneys) {
      const row = document.createElement("tr");
      for (const value of [chimney.id, String(chimney.flues.length),
        `${fmt(chimney.bottom_mm)} / ${fmt(chimney.top_mm)} mm`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      rows.append(row);
      shape(svg, "polygon", chimney.outline, "chimney-body");
      for (const flue of chimney.flues) {
        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", flue.center.x_mm); circle.setAttribute("cy", flue.center.y_mm);
        circle.setAttribute("r", flue.radius_mm); circle.setAttribute("class", "chimney-flue"); svg.append(circle);
      }
    }
    field("chimney-cut-summary").textContent = `Prostupy: podlaha ${scene.floor_cutouts.length}, strop ${scene.ceiling_cutouts.length}.`;
  }
  function sourceBeam() {
    return (floor().beams ?? []).find(beam => beam.id === beamSelect.value);
  }
  function sourceChimney() {
    return (floor().chimneys ?? []).find(chimney => chimney.id === chimneySelect.value);
  }
  function beamFields() {
    const beam = beamMode.value === "edit" ? sourceBeam() : null;
    const upper = project().floors.some(f => f.z > floor().z);
    const coords = beam ? {
      ax: beam.a?.x * 1000, ay: beam.a?.y * 1000, bx: beam.b?.x * 1000, by: beam.b?.y * 1000,
      anchorx: beam.roomAnchor?.x * 1000, anchory: beam.roomAnchor?.y * 1000,
      width: beam.width * 1000, height: beam.height * 1000, spacing: beam.spacing * 1000,
      angle: beam.angle, level: beam.level * 1000,
    } : { ax: 0, ay: 0, bx: 2000, by: 0, anchorx: 1000, anchory: 1000,
      width: 120, height: 240, spacing: 800, angle: 0, level: 0 };
    for (const [key, value] of Object.entries(coords)) field(`beam-${key}`).value = Number.isFinite(value) ? value : 0;
    beamPlacement.value = beam?.roomAnchor ? "room" : "direct";
    field("beam-reference").value = beam?.verticalReference ?? (upper ? "upperFloor" : "ceiling");
    field("beam-phase").value = beam?.phase ?? "existing";
    syncPlacement();
    field("beam-submit").disabled = beamMode.value === "edit" && !beam;
    field("beam-remove").disabled = beamMode.value === "add" || !beam;
  }
  function syncPlacement() {
    const room = beamPlacement.value === "room";
    for (const key of ["ax", "ay", "bx", "by"]) field(`beam-${key}`).closest("label").hidden = room;
    for (const key of ["anchorx", "anchory", "angle", "spacing"]) field(`beam-${key}`).closest("label").hidden = !room;
  }
  function chimneyFields() {
    const chimney = chimneyMode.value === "edit" ? sourceChimney() : null;
    const values = chimney ? { ax: chimney.a.x * 1000, ay: chimney.a.y * 1000,
      bx: chimney.b.x * 1000, by: chimney.b.y * 1000,
      flues: chimney.flues, height: chimney.height == null ? "" : chimney.height * 1000 } :
      { ax: 1000, ay: 1000, bx: 1500, by: 1500, flues: 1, height: "" };
    for (const [key, value] of Object.entries(values)) field(`chimney-${key}`).value = value;
    field("chimney-submit").disabled = chimneyMode.value === "edit" && !chimney;
    field("chimney-remove").disabled = chimneyMode.value === "add" || !chimney;
  }
  function render() {
    cancelAll();
    const active = getActive(); root.hidden = !active;
    if (!active) return;
    try {
      const selectedBeam = beamSelect.value, selectedChimney = chimneySelect.value;
      beamSelect.replaceChildren(...(floor().beams ?? []).map(b => option(b.id, b.id)));
      chimneySelect.replaceChildren(...(floor().chimneys ?? []).map(c => option(c.id, c.id)));
      if ([...beamSelect.options].some(o => o.value === selectedBeam)) beamSelect.value = selectedBeam;
      if ([...chimneySelect.options].some(o => o.value === selectedChimney)) chimneySelect.value = selectedChimney;
      drawBeams(beamLayout()); drawChimneys(chimneyScene()); beamFields(); chimneyFields();
      field("undo").disabled = !active.editor.undo_count(); field("redo").disabled = !active.editor.redo_count();
    } catch (error) { status.textContent = `Konstrukce nelze zobrazit: ${error.message ?? error}`; status.dataset.error = ""; }
  }
  function preview(update, kind) {
    cancelOthers(); cancelAll();
    const active = getActive();
    try {
      if (!active.editor.begin_structure_preview()) throw new Error("Náhled patří jinému nástroji.");
      const proposed = JSON.parse(update(active.editor));
      pending = true; confirm.disabled = cancel.disabled = false;
      if (kind === "beam") drawBeams(proposed); else drawChimneys(proposed);
      status.textContent = "Návrh konstrukce. Potvrďte nebo zrušte."; status.removeAttribute("data-error");
    } catch (error) {
      active.editor.cancel_structure_preview();
      status.textContent = `Návrh odmítnut: ${error.message ?? error}`; status.dataset.error = "";
    }
  }
  field("beam-form").addEventListener("submit", event => {
    event.preventDefault();
    const add = beamMode.value === "add";
    const input = { mode: beamPlacement.value,
      axMm: field("beam-ax").valueAsNumber, ayMm: field("beam-ay").valueAsNumber,
      bxMm: field("beam-bx").valueAsNumber, byMm: field("beam-by").valueAsNumber,
      anchorXMm: field("beam-anchorx").valueAsNumber, anchorYMm: field("beam-anchory").valueAsNumber,
      angle: field("beam-angle").valueAsNumber, spacingMm: field("beam-spacing").valueAsNumber,
      widthMm: field("beam-width").valueAsNumber, heightMm: field("beam-height").valueAsNumber,
      levelMm: field("beam-level").valueAsNumber, reference: field("beam-reference").value,
      phase: field("beam-phase").value };
    preview(editor => editor.update_beam_preview(floor().id,
      add ? `beam-${crypto.randomUUID()}` : beamSelect.value, add, JSON.stringify(input)), "beam");
  });
  field("beam-remove").addEventListener("click", () => preview(editor =>
    editor.update_beam_remove_preview(floor().id, beamSelect.value), "beam"));
  field("chimney-form").addEventListener("submit", event => {
    event.preventDefault();
    const add = chimneyMode.value === "add", height = field("chimney-height").value;
    preview(editor => editor.update_chimney_preview(floor().id,
      add ? `chimney-${crypto.randomUUID()}` : chimneySelect.value, add,
      field("chimney-ax").valueAsNumber, field("chimney-ay").valueAsNumber,
      field("chimney-bx").valueAsNumber, field("chimney-by").valueAsNumber,
      field("chimney-flues").valueAsNumber, height === "" ? null : Number(height)), "chimney");
  });
  field("chimney-remove").addEventListener("click", () => preview(editor =>
    editor.update_chimney_remove_preview(floor().id, chimneySelect.value), "chimney"));
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try { const changed = getActive().editor.commit_structure_preview(); pending = false;
      if (changed) onCommit(); else render();
      status.textContent = changed ? "Konstrukce uložena jedním krokem historie." : "Projekt se nezměnil.";
    } catch (error) { cancelAll(); render(); status.textContent = String(error); status.dataset.error = ""; }
  });
  cancel.addEventListener("click", () => { cancelAll(); render(); status.textContent = "Náhled zrušen."; });
  for (const [select, update] of [[beamMode, beamFields], [beamSelect, beamFields], [beamPlacement, syncPlacement],
    [chimneyMode, chimneyFields], [chimneySelect, chimneyFields]]) select.addEventListener("change", () => { cancelAll(); update(); });
  field("phase-view").addEventListener("change", () => refreshVisibility());
  for (const input of root.querySelectorAll("input,select")) input.addEventListener("input", () => {
    if (pending) { cancelAll(); status.textContent = "Údaje se změnily. Vytvořte nový náhled."; }
  });
  for (const [key, action] of [["undo", "undo"], ["redo", "redo"]]) field(key).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { status.textContent = String(error); status.dataset.error = ""; }
  });
  function refreshVisibility() {
    const current = getActive(); if (!current) return;
    const method = pending ? "preview_beam_layout" : "beam_layout";
    drawBeams(JSON.parse(current.editor[method](floor().id, before())));
  }
  return { render, cancelAll, refreshVisibility };
}
