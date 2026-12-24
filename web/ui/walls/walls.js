import { drawPlan } from "./plan.js";

// Zaokrouhlení patří jen do formuláře. Nezměněná délka nesmí přepočítat osu.
const displayedLength = mm => Number(mm.toFixed(6));

export function startWalls(root, { getActive, onCommit }) {
  const field = name => root.querySelector("#wall-" + name);
  const form = field("form"), choose = field("select"), status = field("status");
  const length = field("length"), thickness = field("thickness"), material = field("material");
  const confirm = field("confirm"), cancel = field("cancel");
  const undo = field("undo"), redo = field("redo");
  const figure = root.querySelector("figure");
  let floorId, selected, pending = false;

  function message(text, error = false) {
    status.toggleAttribute("data-error", error);
    status.textContent = text;
  }

  function stop() {
    if (pending) getActive()?.editor.cancel_wall_preview();
    pending = false;
    confirm.disabled = cancel.disabled = true;
  }

  function show(wall, previous) {
    drawPlan(field("plan"), field("details"), wall, previous);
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
    show(selected);
    message("Při změně délky zůstane A pevné. S bodem B se posunou připojené konce zdí.");
  }

  function render() {
    stop();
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
    form.hidden = figure.hidden = !walls.length;
    undo.disabled = !active.editor.undo_count();
    redo.disabled = !active.editor.redo_count();
    load();
  }

  choose.addEventListener("change", load);
  form.addEventListener("input", () => {
    if (pending) {
      stop();
      show(selected);
      message("Údaje se změnily. Zobrazte nový náhled.");
    }
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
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
    if (event.key === "Escape" && pending) {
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
  return { render };
}
