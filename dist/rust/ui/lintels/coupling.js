const fmt = value => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value);
const ns = "http://www.w3.org/2000/svg";

export function startCoupling(root, { getActive, onCommit, cancelOthers }) {
  const field = key => root.querySelector(`#coupling-${key}`);
  const select = field("opening"), partFields = field("part-fields"), groupFields = field("group-fields");
  const status = field("status"), confirm = field("confirm"), cancel = field("cancel");
  let choices = [], pending = false;
  const project = () => JSON.parse(getActive().json);
  const floor = () => { const value = project(); return value.floors.find(f => f.id === value.active) ?? value.floors[0]; };
  const selected = () => choices[Number(select.value)];
  const layout = () => {
    const entry = selected();
    return JSON.parse(getActive().editor.coupling_layout(floor().id, entry.wall.id, entry.opening.id));
  };
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_structure_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
  }
  function draw(data) {
    const rows = field("rows"), svg = field("section"); rows.replaceChildren(); svg.replaceChildren(); field("group-rows").replaceChildren();
    for (const part of data.parts) {
      const row = document.createElement("tr");
      for (const value of [part.id, `${fmt(part.start_mm)}–${fmt(part.end_mm)} mm`,
        `${fmt(part.transverse_mm)} / ${fmt(part.width_mm)} mm`,
        part.coupling == null ? "Nezaznamenáno" : part.coupling === 0 ? "Nespřažený" : `S${part.coupling}`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      rows.append(row);
      const index = data.parts.indexOf(part), rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", part.transverse_mm - part.width_mm / 2);
      rect.setAttribute("y", index * 55); rect.setAttribute("width", part.width_mm); rect.setAttribute("height", 35);
      rect.setAttribute("class", part.coupling ? "coupled" : "plain"); svg.append(rect);
    }
    const bounds = data.parts.flatMap(part => [part.transverse_mm - part.width_mm / 2, part.transverse_mm + part.width_mm / 2]);
    const left = bounds.length ? Math.min(...bounds) : -100, right = bounds.length ? Math.max(...bounds) : 100;
    svg.setAttribute("viewBox", `${left - 50} -20 ${Math.max(200, right - left + 100)} ${Math.max(100, data.parts.length * 55 + 20)}`);
    for (const group of data.groups) {
      const row = document.createElement("tr");
      for (const value of [`S${group.number}`, group.member_ids.join(" / "),
        `${fmt(group.common_start_mm)}–${fmt(group.common_end_mm)} mm`,
        group.rod_count == null ? "Obecná značka" : `${group.rod_count} tyčí: ${group.rod_offsets_mm.map(fmt).join(" / ")} mm`,
        group.note]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      field("group-rows").append(row);
    }
    field("summary").textContent = `${data.unconnected} nespřažených, ${data.unrecorded} bez záznamu spřažení.`;
  }
  function fields() {
    const entry = selected(); partFields.replaceChildren(); groupFields.replaceChildren();
    field("submit").disabled = !entry;
    if (!entry) return;
    const notes = entry.opening.lintelCouplingNotes ?? {}, rods = entry.opening.lintelRodCounts ?? {};
    for (const part of entry.opening.lintels ?? []) {
      const label = document.createElement("label"); label.textContent = `${part.id} · skupina`;
      const group = document.createElement("select"); group.className = "coupling-part";
      for (const [value, title] of [["", "Nezaznamenáno"], ["0", "Nespřažený"],
        ...Array.from({ length: 6 }, (_, i) => [String(i + 1), `S${i + 1}`])]) group.add(new Option(title, value));
      group.value = part.coupling == null ? "" : String(part.coupling);
      label.append(group); partFields.append(label);
    }
    for (let group = 1; group <= 6; group++) {
      const wrapper = document.createElement("div"); wrapper.className = "coupling-group-field"; wrapper.dataset.group = String(group);
      const heading = document.createElement("strong"); heading.textContent = `S${group}`; wrapper.append(heading);
      const noteLabel = document.createElement("label"); noteLabel.textContent = "Poznámka";
      const note = document.createElement("textarea"); note.className = "coupling-note"; note.maxLength = 240; note.value = notes[group] ?? "";
      noteLabel.append(note); wrapper.append(noteLabel);
      const rodsLabel = document.createElement("label"); rodsLabel.textContent = "Počet tyčí (prázdné = obecná značka)";
      const count = document.createElement("input"); count.className = "coupling-rods"; count.type = "number"; count.min = "1"; count.max = "100"; count.step = "1"; count.value = rods[group] ?? "";
      rodsLabel.append(count); wrapper.append(rodsLabel); groupFields.append(wrapper);
    }
    syncGroups();
  }
  function syncGroups() {
    const groups = [...partFields.querySelectorAll("select")].map(input => input.value);
    for (const field of groupFields.children) {
      const number = field.dataset.group;
      field.hidden = groups.filter(group => group === number).length < 2;
    }
  }
  function render() {
    cancelAll(); const active = getActive(); root.hidden = !active; if (!active) return;
    try {
      const old = selected()?.opening.id;
      choices = floor().walls.flatMap(wall => wall.openings.filter(opening => (opening.lintels ?? []).length)
        .map(opening => ({ wall, opening })));
      select.replaceChildren(...choices.map((entry, index) => new Option(`${entry.wall.id} · ${entry.opening.id}`, String(index))));
      const index = choices.findIndex(entry => entry.opening.id === old);
      if (index >= 0) select.value = String(index);
      field("empty").hidden = !!choices.length;
      field("group-rows").replaceChildren();
      if (choices.length) draw(layout()); else { field("rows").replaceChildren(); field("section").replaceChildren(); field("summary").textContent = ""; }
      fields(); field("undo").disabled = !active.editor.undo_count(); field("redo").disabled = !active.editor.redo_count();
    } catch (error) { status.textContent = `Spřažení nelze zobrazit: ${error.message ?? error}`; status.dataset.error = ""; }
  }
  root.querySelector("form").addEventListener("submit", event => {
    event.preventDefault(); cancelOthers(); cancelAll();
    const active = getActive(), entry = selected();
    try {
      if (!active.editor.begin_structure_preview()) throw new Error("Náhled patří jinému nástroji.");
      const groups = [...partFields.querySelectorAll("select")].map(input => input.value === "" ? null : Number(input.value));
      const notes = {}, rods = {};
      for (const wrapper of groupFields.children) {
        if (wrapper.hidden) continue;
        const key = wrapper.dataset.group, note = wrapper.querySelector("textarea").value.trim();
        const count = wrapper.querySelector("input").value;
        if (note) notes[key] = note;
        if (count !== "") rods[key] = Number(count);
      }
      const proposed = JSON.parse(active.editor.update_coupling_preview(floor().id, entry.wall.id, entry.opening.id,
        JSON.stringify(groups), JSON.stringify(notes), JSON.stringify(rods)));
      pending = true; confirm.disabled = cancel.disabled = false;
      field("group-rows").replaceChildren(); draw(proposed);
      status.textContent = "Návrh spřažení. Potvrďte nebo zrušte."; status.removeAttribute("data-error");
    } catch (error) {
      active.editor.cancel_structure_preview(); status.textContent = `Návrh odmítnut: ${error.message ?? error}`; status.dataset.error = "";
    }
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try { const changed = getActive().editor.commit_structure_preview(); pending = false;
      if (changed) onCommit(); else render();
      status.textContent = changed ? "Spřažení uloženo jedním krokem historie." : "Projekt se nezměnil.";
    } catch (error) { cancelAll(); render(); status.textContent = String(error); status.dataset.error = ""; }
  });
  cancel.addEventListener("click", () => { cancelAll(); render(); status.textContent = "Náhled zrušen."; });
  select.addEventListener("change", () => { cancelAll(); field("group-rows").replaceChildren(); draw(layout()); fields(); });
  partFields.addEventListener("change", syncGroups);
  for (const [key, action] of [["undo", "undo"], ["redo", "redo"]]) field(key).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { status.textContent = String(error); status.dataset.error = ""; }
  });
  root.addEventListener("input", () => { if (pending) { cancelAll(); status.textContent = "Údaje se změnily. Vytvořte nový náhled."; } });
  return { render, cancelAll };
}
