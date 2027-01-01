const fmt = value => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value);
const ns = "http://www.w3.org/2000/svg";

export function startStairs(root, { getActive, onCommit, cancelOthers }) {
  const mode = root.querySelector("#stair-mode");
  const select = root.querySelector("#stair-select");
  const status = root.querySelector("#stair-status");
  const rows = root.querySelector("#stair-rows");
  const svg = root.querySelector("#stair-plan");
  const confirm = root.querySelector("#stair-confirm");
  const cancel = root.querySelector("#stair-cancel");
  const field = name => root.querySelector(`#stair-${name}`);
  let pending = false;

  function floorId() {
    const project = JSON.parse(getActive().json);
    return project.active ?? project.floors[0]?.id;
  }
  function layout() { return JSON.parse(getActive().editor.stair_layout(floorId())); }
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_stair_preview();
    pending = false;
    confirm.disabled = cancel.disabled = true;
  }
  function polygon(points, kind, label) {
    const element = document.createElementNS(ns, "polygon");
    element.setAttribute("points", points.map(p => `${p.x_mm},${p.y_mm}`).join(" "));
    element.setAttribute("class", kind);
    element.setAttribute("aria-label", label);
    svg.append(element);
  }
  function show(data) {
    rows.replaceChildren(); svg.replaceChildren();
    const chosen = select.value;
    select.replaceChildren(...data.outgoing.map(stair => new Option(`${stair.id} → ${stair.to_floor_name}`, stair.id)));
    if (data.outgoing.some(stair => stair.id === chosen)) select.value = chosen;
    const points = [...data.outgoing.flatMap(stair => stair.ceiling_cutout), ...data.floor_cutouts.flat()];
    if (points.length) {
      const xs = points.map(p => p.x_mm), ys = points.map(p => p.y_mm);
      const x = Math.min(...xs), y = Math.min(...ys);
      svg.setAttribute("viewBox", `${x - 250} ${y - 250} ${Math.max(1000, Math.max(...xs) - x) + 500} ${Math.max(1000, Math.max(...ys) - y) + 500}`);
    }
    for (const stair of data.outgoing) {
      const row = document.createElement("tr");
      for (const value of [stair.id, stair.to_floor_name, `${fmt(stair.rise_mm)} mm`,
        `${stair.rises}`, `${fmt(stair.riser_mm)} mm`, `${fmt(stair.tread_mm)} mm`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      rows.append(row);
      polygon(stair.ceiling_cutout, "stair-outgoing", `Rameno ${stair.id} a otvor stropu`);
    }
    for (const cutout of data.floor_cutouts) polygon(cutout, "stair-incoming", "Otvor podlahy pro příchozí schodiště");
    field("empty").hidden = !!(data.outgoing.length || data.floor_cutouts.length);
    select.disabled = mode.value === "add" || !data.outgoing.length;
    field("remove").disabled = !data.outgoing.length || mode.value === "add";
  }
  function fields() {
    const data = layout();
    const stair = mode.value === "edit" ? data.outgoing.find(item => item.id === select.value) : null;
    if (stair) {
      field("submit").disabled = false;
      for (const [key, value] of [["ax", stair.a.x_mm], ["ay", stair.a.y_mm],
        ["bx", stair.b.x_mm], ["by", stair.b.y_mm], ["width", stair.width_mm], ["rises", stair.rises]]) field(key).value = value;
      field("target").textContent = `${stair.to_floor_name}: převýšení ${fmt(stair.rise_mm)} mm`;
    } else if (mode.value === "add") {
      try {
        const defaults = JSON.parse(getActive().editor.stair_defaults(floorId()));
        for (const [key, value] of [["ax", 0], ["ay", 0], ["bx", 0], ["by", 2000],
          ["width", defaults.width_mm], ["rises", defaults.rises]]) field(key).value = value;
        field("target").textContent = `Cíl ${defaults.to_floor_id}: převýšení ${fmt(defaults.rise_mm)} mm`;
        field("submit").disabled = false;
      } catch (error) {
        field("target").textContent = String(error);
        field("submit").disabled = true;
      }
    } else {
      field("target").textContent = "V tomto podlaží není schodiště.";
      field("submit").disabled = true;
    }
  }
  function render() {
    cancelAll();
    const active = getActive();
    root.hidden = !active;
    if (!active) return;
    try {
      const data = layout(); show(data); fields();
      field("undo").disabled = !active.editor.undo_count();
      field("redo").disabled = !active.editor.redo_count();
    } catch (error) {
      status.textContent = `Schodiště nelze odvodit: ${error.message ?? error}`;
      status.dataset.error = "";
    }
  }
  function preview(update, description) {
    cancelOthers(); cancelAll();
    const active = getActive();
    try {
      if (!active.editor.begin_stair_preview()) throw new Error("Náhled patří jinému nástroji.");
      const proposed = JSON.parse(update(active.editor));
      pending = true; confirm.disabled = cancel.disabled = false;
      show(proposed);
      status.textContent = `${description} Potvrďte nebo zrušte.`;
      status.removeAttribute("data-error");
    } catch (error) {
      active.editor.cancel_stair_preview();
      status.textContent = `Návrh odmítnut: ${error.message ?? error}`;
      status.dataset.error = "";
    }
  }
  root.querySelector("#stair-form").addEventListener("submit", event => {
    event.preventDefault();
    const add = mode.value === "add";
    const id = add ? `stairs-${crypto.randomUUID()}` : select.value;
    preview(editor => editor.update_stair_preview(floorId(), id, add,
      field("ax").valueAsNumber, field("ay").valueAsNumber,
      field("bx").valueAsNumber, field("by").valueAsNumber,
      field("width").valueAsNumber, field("rises").valueAsNumber), "Návrh schodiště.");
  });
  field("remove").addEventListener("click", () => preview(editor =>
    editor.update_stair_remove_preview(floorId(), select.value), "Odstranění schodiště."));
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_stair_preview();
      pending = false;
      if (changed) onCommit(); else render();
      status.textContent = changed ? "Změna uložena jedním krokem historie." : "Projekt se nezměnil.";
    } catch (error) {
      cancelAll(); render(); status.textContent = `Potvrzení selhalo: ${error.message ?? error}`; status.dataset.error = "";
    }
  });
  cancel.addEventListener("click", () => { cancelAll(); render(); status.textContent = "Náhled zrušen."; });
  mode.addEventListener("change", () => { cancelAll(); show(layout()); fields(); });
  select.addEventListener("change", () => { cancelAll(); fields(); });
  for (const input of root.querySelectorAll("#stair-form input")) input.addEventListener("input", () => {
    if (pending) { cancelAll(); status.textContent = "Údaje se změnily. Vytvořte nový náhled."; }
  });
  for (const [id, action] of [["undo", "undo"], ["redo", "redo"]]) field(id).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { status.textContent = String(error); status.dataset.error = ""; }
  });
  return { render, cancelAll };
}
