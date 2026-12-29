const number = value => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 4 }).format(value);
const svgNS = "http://www.w3.org/2000/svg";

export function startRooms(root, { getActive, onCommit, cancelOthers }) {
  const phase = root.querySelector("#room-phase");
  const select = root.querySelector("#room-select");
  const name = root.querySelector("#room-name");
  const rows = root.querySelector("#room-rows");
  const plan = root.querySelector("#room-plan");
  const status = root.querySelector("#room-status");
  const confirm = root.querySelector("#room-confirm");
  const cancel = root.querySelector("#room-cancel");
  let pending = false;

  function floorId() {
    const project = JSON.parse(getActive().json);
    return project.active ?? project.floors[0]?.id;
  }
  function layout(preview = false) {
    const active = getActive();
    if (!active) return null;
    const method = preview ? "preview_room_layout" : "room_layout";
    return JSON.parse(active.editor[method](floorId(), phase.value === "before"));
  }
  function draw(data) {
    rows.replaceChildren();
    plan.replaceChildren();
    const selected = select.value;
    select.replaceChildren(...data.rooms.map((room, index) =>
      new Option(room.labels.join(" / ") || `Bez názvu ${index + 1}`, String(index))));
    if (data.rooms.some((_, index) => String(index) === selected)) select.value = selected;
    const points = data.rooms.flatMap(room => room.outline);
    if (points.length) {
      const xs = points.map(point => point.x_mm), ys = points.map(point => point.y_mm);
      const minX = Math.min(...xs), minY = Math.min(...ys);
      const width = Math.max(1000, Math.max(...xs) - minX);
      const height = Math.max(1000, Math.max(...ys) - minY);
      plan.setAttribute("viewBox", `${minX - 200} ${minY - 200} ${width + 400} ${height + 400}`);
    }
    for (const [index, room] of data.rooms.entries()) {
      const row = document.createElement("tr");
      for (const value of [room.labels.join(" / ") || "Bez názvu", `${number(room.area_m2)} m²`]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
      const polygon = document.createElementNS(svgNS, "polygon");
      polygon.setAttribute("points", room.outline.map(point => `${point.x_mm},${point.y_mm}`).join(" "));
      polygon.setAttribute("tabindex", "0");
      polygon.setAttribute("aria-label", `${room.labels.join(" / ") || `Místnost ${index + 1}`}, ${number(room.area_m2)} m²`);
      polygon.addEventListener("click", () => { select.value = String(index); syncName(data); });
      polygon.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault(); select.value = String(index); syncName(data);
        }
      });
      plan.append(polygon);
    }
    root.querySelector("#room-empty").hidden = !!data.rooms.length;
    syncName(data);
  }
  function syncName(data) {
    name.value = data.rooms[Number(select.value)]?.labels[0] ?? "";
    name.disabled = !data.rooms.length;
    root.querySelector("#room-submit").disabled = !data.rooms.length;
  }
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_room_preview();
    pending = false;
    confirm.disabled = cancel.disabled = true;
  }
  function render() {
    cancelAll();
    const active = getActive();
    root.hidden = !active;
    if (!active) return;
    try {
      draw(layout());
      root.querySelector("#room-undo").disabled = !active.editor.undo_count();
      root.querySelector("#room-redo").disabled = !active.editor.redo_count();
    } catch (error) {
      status.textContent = `Místnosti nelze odvodit: ${error.message ?? error}`;
      status.dataset.error = "";
    }
  }
  root.querySelector("#room-form").addEventListener("submit", event => {
    event.preventDefault();
    cancelOthers(); cancelAll();
    const active = getActive();
    try {
      if (!active.editor.begin_room_preview()) throw new Error("Náhled patří jinému nástroji.");
      const proposed = JSON.parse(active.editor.update_room_label_preview(
        floorId(), phase.value === "before", Number(select.value), `room-${crypto.randomUUID()}`, name.value));
      pending = true;
      confirm.disabled = cancel.disabled = false;
      draw(proposed);
      status.textContent = "Návrh názvu. Potvrďte nebo zrušte.";
      status.removeAttribute("data-error");
    } catch (error) {
      active.editor.cancel_room_preview();
      status.textContent = `Návrh odmítnut: ${error.message ?? error}`;
      status.dataset.error = "";
    }
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_room_preview();
      pending = false;
      if (changed) onCommit(); else render();
      status.textContent = changed ? "Název uložen jedním krokem historie." : "Projekt se nezměnil.";
    } catch (error) {
      cancelAll(); render(); status.textContent = `Potvrzení selhalo: ${error.message ?? error}`; status.dataset.error = "";
    }
  });
  cancel.addEventListener("click", () => { cancelAll(); render(); status.textContent = "Náhled zrušen."; });
  phase.addEventListener("change", () => refreshVisibility());
  select.addEventListener("change", () => { cancelAll(); syncName(layout()); });
  name.addEventListener("input", () => { if (pending) { cancelAll(); status.textContent = "Údaje se změnily. Vytvořte nový náhled."; } });
  for (const [id, action] of [["room-undo", "undo"], ["room-redo", "redo"]]) {
    root.querySelector(`#${id}`).addEventListener("click", () => {
      cancelOthers(); cancelAll();
      try { if (getActive().editor[action]()) onCommit(); else render(); }
      catch (error) { status.textContent = String(error); status.dataset.error = ""; }
    });
  }
  function refreshVisibility() {
    if (getActive()) draw(layout(pending));
  }
  return { render, cancelAll, refreshVisibility };
}
