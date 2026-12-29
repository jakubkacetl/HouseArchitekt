import { drawDrywall } from "./plan.js";

const fmt = value => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value);
const metres = value => value / 1000;
const option = (label, value) => new Option(label, value);

export function startDrywall(root, { getActive, onCommit, cancelOthers }) {
  const field = key => root.querySelector(`#drywall-${key}`);
  const status = field("status"), confirm = field("confirm"), cancel = field("cancel");
  const wallSelect = field("wall-select"), ceilingSelect = field("ceiling-select"), roomSelect = field("room-select");
  const ceilingMode = field("ceiling-mode"), system = field("system"), board = field("board");
  let pending = false, floorId = null;
  const active = () => getActive();
  const source = () => JSON.parse(active().json);
  const floor = () => { const p = source(); return p.floors.find(f => f.id === p.active) ?? p.floors[0]; };
  const before = () => field("phase").value === "before";
  const scene = preview => JSON.parse(preview
    ? active().editor.preview_drywall_scene(floorId, before())
    : active().editor.drywall_scene(floorId, before()));
  const roomLayout = () => JSON.parse(active().editor.room_layout(floorId, false)).rooms;
  const currentWall = () => floor().walls.find(w => w.id === wallSelect.value);
  const currentCeiling = () => (floor().ceilingGrids ?? []).find(g => g.id === ceilingSelect.value);
  const message = (text, error = false) => { status.textContent = text; status.toggleAttribute("data-error", error); };

  function cancelAll() {
    if (pending) active()?.editor.cancel_drywall_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
  }
  function rows(host, cells) {
    host.replaceChildren();
    for (const values of cells) {
      const tr = document.createElement("tr");
      for (const value of values) {
        const td = document.createElement("td"); td.textContent = value; tr.append(td);
      }
      host.append(tr);
    }
  }
  function draw(data, selectedId = ceilingSelect.value) {
    drawDrywall(field("plan"), data, roomLayout(), {
      partitions: field("show-partitions").checked,
      ceilings: field("show-ceilings").checked && !before(),
    });
    rows(field("partition-rows"), data.partitions.map(w => [
      w.wallId, `${w.studs.filter(s => s.kind === "cw").length} / ${w.studs.filter(s => s.kind === "ua").length}`,
      `${fmt(w.cwLengthMm)} / ${fmt(w.uaLengthMm)} / ${fmt(w.uwLengthMm)} mm`, w.error ?? "Odvozeno",
    ]));
    rows(field("ceiling-rows"), data.ceilings.map(g => [
      g.id, `${fmt(g.areaM2)} m²`,
      `${fmt(g.mainLengthMm)} / ${fmt(g.mountLengthMm)} / ${fmt(g.perimeterMm)} mm · ${g.hangers.length} závěsů · ${g.connectors} křížení`,
      g.materials ? `${g.materials.boards} desek · CD ${g.materials.cdStock}, UD ${g.materials.udStock} ks · ${fmt(g.mass.totalKgM2)} kg/m²`
        : g.error ? "—" : "Ruční rastr", g.error ?? (g.complex ? "Prostupy / nika" : "Odvozeno"),
    ]));
    const selected = data.ceilings.find(g => g.id === selectedId) ?? data.ceilings[0];
    field("ceiling-summary").textContent = !selected ? "" : selected.error ? selected.error : selected.materials
      ? `${selected.grid.board ?? "Starší hmotnost"}, ${selected.grid.layers} vrstva/vrstvy, snížení ${selected.grid.drop} mm. ` +
        `Třída do ${selected.mass.classLimitKgM2} kg/m²; rozteče nosné CD / montážní CD / závěsů ` +
        `${selected.mass.mainSpacingMm} / ${selected.mass.mountSpacingMm} / ${selected.mass.hangerSpacingMm} mm. ` +
        `Výkaz: desky ${selected.materials.boards} ks, CD ${selected.materials.cdStock} ks, spojky CD ${selected.materials.cdSplices} ks, ` +
        `UD ${selected.materials.udStock} ks, kotvení UD ${selected.materials.udFixings} bodů, závěsy ${selected.hangers.length} ks, ` +
        `křížové spojky ${selected.connectors} ks, šrouby ${selected.materials.screwsPerLayer} ks na vrstvu, ` +
        `tmel ${fmt(selected.materials.fillerKg)} kg, páska ${fmt(selected.materials.jointTapeMm)} mm. ` +
        `Prostupy a vnitřní rohy vyžadují místní dopracování.`
      : `Starší ruční rastr: nosný CD ${fmt(selected.mainLengthMm)} mm, montážní CD ${fmt(selected.mountLengthMm)} mm, ` +
        `závěsy ${selected.hangers.length} ks, křížové spojky ${selected.connectors} ks.`;
  }
  function wallFields() {
    const grid = currentWall()?.sdkGrid;
    field("spacing").value = grid?.spacing ?? 625;
    field("jambs").value = grid?.jambs ?? "cw";
    field("partition-remove").disabled = !grid;
    field("partition-form").querySelector('button[type="submit"]').disabled = !currentWall();
  }
  function systemFields() {
    const manual = system.value === "manual", legacy = board.value === "legacy";
    field("manual-fields").hidden = !manual; field("d112-fields").hidden = manual;
    field("extra-wrap").hidden = legacy; field("mass-wrap").hidden = !legacy;
  }
  function ceilingFields() {
    const grid = ceilingMode.value === "edit" ? currentCeiling() : null;
    field("direction").value = grid?.direction ?? "x";
    system.value = grid?.system === "d112" ? "d112" : grid ? "manual" : "d112";
    board.value = grid?.system === "d112" && !grid.board ? "legacy" : grid?.board ?? "white";
    field("layers").value = grid?.layers ?? 1;
    for (const [key, value] of Object.entries({ mount: grid?.mount ?? 500, main: grid?.main ?? 1000,
      hanger: grid?.hanger ?? 900, "extra-mass": grid?.extraMass ?? 0, mass: grid?.mass ?? 15,
      drop: grid?.drop ?? 200, reserve: grid?.reserve ?? 10 })) field(key).value = value;
    field("substrate").value = grid?.substrate ?? "other";
    const roomIndex = grid && JSON.parse(active().editor.drywall_scene(floorId, false))
      .ceilings.find(item => item.id === grid.id)?.roomIndex;
    if (roomIndex != null) {
      roomSelect.value = String(roomIndex);
    }
    roomSelect.disabled = !roomSelect.options.length;
    field("ceiling-submit").disabled = ceilingMode.value === "edit" && !grid || !roomSelect.options.length;
    field("ceiling-remove").disabled = !grid || ceilingMode.value === "add";
    systemFields();
  }
  function render() {
    cancelAll(); const current = active(); root.hidden = !current;
    if (!current) return;
    try {
      floorId = floor().id;
      const selectedWall = wallSelect.value, selectedCeiling = ceilingSelect.value, selectedRoom = roomSelect.value;
      const walls = floor().walls.filter(w => w.material === "drywall" || w.sdkGrid);
      wallSelect.replaceChildren(...walls.map(w => option(w.id, w.id)));
      if (walls.some(w => w.id === selectedWall)) wallSelect.value = selectedWall;
      const grids = floor().ceilingGrids ?? [];
      ceilingSelect.replaceChildren(...grids.map(g => option(g.id, g.id)));
      if (grids.some(g => g.id === selectedCeiling)) ceilingSelect.value = selectedCeiling;
      const rooms = roomLayout();
      roomSelect.replaceChildren(...rooms.map((room, index) => option(`${room.labels.join(" / ") || `Místnost ${index + 1}`} · ${fmt(room.area_m2)} m²`, String(index))));
      if (rooms.some((_, index) => String(index) === selectedRoom)) roomSelect.value = selectedRoom;
      wallFields(); ceilingFields(); draw(scene(false));
      field("undo").disabled = !current.editor.undo_count(); field("redo").disabled = !current.editor.redo_count();
      message("");
    } catch (error) { message(`SDK nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function preview(update) {
    cancelOthers(); cancelAll(); const current = active(); if (!current) return;
    try {
      if (!current.editor.begin_drywall_preview()) throw new Error("Náhled patří jinému nástroji.");
      const selectedId = update(current.editor);
      const data = JSON.parse(current.editor.preview_drywall_scene(floorId, before()));
      pending = true; confirm.disabled = cancel.disabled = false;
      draw(data, selectedId); message("Návrh SDK. Potvrďte nebo zrušte.");
    } catch (error) {
      current.editor.cancel_drywall_preview(); pending = false; confirm.disabled = cancel.disabled = true;
      try { draw(scene(false)); } catch { /* odmítnutý návrh nemá odvozený pohled */ }
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  field("partition-form").addEventListener("submit", event => {
    event.preventDefault(); const wall = currentWall(); if (!wall) return;
    const input = { ...(wall.sdkGrid ?? {}), spacing: field("spacing").valueAsNumber, jambs: field("jambs").value };
    preview(editor => editor.update_partition_grid_preview(floorId, wall.id, wall.sdkGrid ? "edit" : "add", JSON.stringify(input)));
  });
  field("partition-remove").addEventListener("click", () => preview(editor => editor.update_partition_grid_preview(floorId, wallSelect.value, "remove", "")));
  field("ceiling-form").addEventListener("submit", event => {
    event.preventDefault();
    const add = ceilingMode.value === "add", old = add ? null : currentCeiling();
    const room = roomLayout()[Number(roomSelect.value)]; if (!room) { message("Vyberte uzavřenou místnost.", true); return; }
    const target = add ? `ceiling-${crypto.randomUUID()}` : ceilingSelect.value;
    const grid = { ...(old ?? {}), id: target,
      roomAnchor: { ...(old?.roomAnchor ?? {}), x: metres(room.anchor.x_mm), y: metres(room.anchor.y_mm) },
      direction: field("direction").value };
    if (system.value === "manual") {
      delete grid.system; delete grid.layers; delete grid.board; delete grid.mass; delete grid.extraMass;
      delete grid.drop; delete grid.reserve; delete grid.substrate;
      grid.mount = field("mount").valueAsNumber; grid.main = field("main").valueAsNumber;
      grid.hanger = field("hanger").valueAsNumber;
    } else {
      grid.system = "d112"; grid.layers = Number(field("layers").value);
      grid.drop = field("drop").valueAsNumber; grid.reserve = field("reserve").valueAsNumber;
      grid.substrate = field("substrate").value;
      delete grid.mount; delete grid.main; delete grid.hanger;
      if (board.value === "legacy") {
        delete grid.board; delete grid.extraMass; grid.mass = field("mass").valueAsNumber;
      } else {
        grid.board = board.value; grid.extraMass = field("extra-mass").valueAsNumber; delete grid.mass;
      }
    }
    preview(editor => { editor.update_ceiling_grid_preview(floorId, target, add ? "add" : "edit", JSON.stringify(grid)); return target; });
  });
  field("ceiling-remove").addEventListener("click", () => preview(editor => editor.update_ceiling_grid_preview(floorId, ceilingSelect.value, "remove", "")));
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = active().editor.commit_drywall_preview(); pending = false;
      if (changed) onCommit(); else render();
      message(changed ? "SDK uloženo jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) { cancelAll(); render(); message(`Potvrzení selhalo: ${error.message ?? error}`, true); }
  });
  cancel.addEventListener("click", () => { cancelAll(); render(); message("Náhled zrušen."); });
  for (const key of ["wall-select", "ceiling-select", "ceiling-mode"]) field(key).addEventListener("change", () => {
    cancelAll(); if (key === "wall-select") wallFields(); else ceilingFields(); draw(scene(false));
  });
  for (const key of ["system", "board"]) field(key).addEventListener("change", systemFields);
  for (const key of ["phase", "show-partitions", "show-ceilings"]) field(key).addEventListener("change", () => refreshVisibility());
  field("plan").addEventListener("click", event => {
    const wall = event.target.closest("[data-wall]"); const room = event.target.closest("[data-room]");
    if (wall) { wallSelect.value = wall.dataset.wall; wallFields(); }
    if (room) { roomSelect.value = room.dataset.room; ceilingMode.value = "add"; ceilingFields(); }
  });
  field("plan").addEventListener("keydown", event => {
    if (!["Enter", " "].includes(event.key) || !event.target.matches("[data-room]")) return;
    event.preventDefault(); roomSelect.value = event.target.dataset.room; ceilingMode.value = "add"; ceilingFields();
  });
  for (const input of root.querySelectorAll("input,select")) input.addEventListener("input", () => {
    if (pending) { cancelAll(); draw(scene(false)); message("Údaje se změnily. Vytvořte nový náhled."); }
  });
  for (const action of ["undo", "redo"]) field(action).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (active().editor[action]()) onCommit(); else render(); }
    catch (error) { message(String(error), true); }
  });
  function refreshVisibility() { if (active()) draw(scene(pending)); }
  return { render, cancelAll, refreshVisibility };
}
