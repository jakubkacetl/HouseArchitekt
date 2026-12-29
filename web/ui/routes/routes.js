const ns = "http://www.w3.org/2000/svg";
const mm = value => Number((value * 1000).toFixed(6));

export function startRoutes(root, { getActive, RouteDraft, onCommit, cancelOthers }) {
  const field = name => root.querySelector(`#routes-${name}`);
  const floor = field("floor"), select = field("select"), kind = field("kind"), phase = field("phase");
  const plan = field("plan"), status = field("status"), detail = field("detail");
  const finish = field("finish"), draftCancel = field("draft-cancel");
  const confirm = field("confirm"), cancel = field("cancel");
  let draft = null, pending = false;

  function message(text, error = false) {
    status.textContent = text;
    status.toggleAttribute("data-error", error);
  }
  function discardDraft() {
    draft?.free(); draft = null;
    finish.disabled = draftCancel.disabled = true;
  }
  function cancelAll() {
    if (pending) getActive()?.editor.cancel_route_preview();
    pending = false; confirm.disabled = cancel.disabled = true;
    discardDraft();
  }
  function scene(preview = false) {
    const active = getActive();
    if (!active || !floor.value) return { routes: [] };
    return JSON.parse(preview ? active.editor.preview_route_scene(floor.value) : active.editor.route_scene(floor.value));
  }
  function node(tag, attributes = {}, parent = plan) {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    parent.append(element);
    return element;
  }
  function draftPoints() { return draft ? JSON.parse(draft.points_json()).map(point => ({ x_mm: mm(point.x), y_mm: mm(point.y) })) : []; }
  function draw(preview = pending) {
    const value = scene(preview); plan.replaceChildren();
    const all = [];
    for (const route of value.routes) {
      all.push(...route.points);
      const polyline = node("polyline", {
        points: route.points.map(point => `${point.x_mm},${point.y_mm}`).join(" "),
        class: "routes-line", "aria-selected": String(route.id === select.value),
      });
      const caption = node("title", {}, polyline); caption.textContent = `${route.system} · ${route.id}`;
      polyline.addEventListener("click", event => { event.stopPropagation(); cancelAll(); select.value = route.id; draw(false); });
    }
    const points = draftPoints(); all.push(...points);
    if (points.length > 1) node("polyline", { points: points.map(point => `${point.x_mm},${point.y_mm}`).join(" "), class: "routes-draft" });
    for (const point of points) node("circle", { cx: point.x_mm, cy: point.y_mm, r: 45, class: "routes-point" });
    if (all.length) {
      const xs = all.map(point => point.x_mm), ys = all.map(point => point.y_mm);
      const x = Math.min(...xs), y = Math.min(...ys);
      plan.setAttribute("viewBox", `${x - 300} ${y - 300} ${Math.max(1000, Math.max(...xs) - x + 600)} ${Math.max(1000, Math.max(...ys) - y + 600)}`);
    } else plan.setAttribute("viewBox", "0 0 6000 4000");
    const selected = value.routes.find(route => route.id === select.value);
    detail.textContent = selected ? `${selected.system} · ${selected.kind}, ${Math.round(selected.lengthMm)} mm, ${selected.points.length} bodů` : "";
  }
  function render() {
    cancelAll();
    const active = getActive(); root.hidden = !active;
    if (!active) return;
    try {
      const project = JSON.parse(active.json);
      const oldFloor = floor.value, oldRoute = select.value;
      floor.replaceChildren(...project.floors.map(item => new Option(item.name, item.id)));
      floor.value = project.floors.some(item => item.id === oldFloor) && oldFloor === project.active ? oldFloor : project.active ?? project.floors[0]?.id ?? "";
      const value = scene();
      select.replaceChildren(new Option("Vyberte trasu", ""), ...value.routes.map(route => new Option(`${route.id} · ${route.system}`, route.id)));
      select.value = value.routes.some(route => route.id === oldRoute) ? oldRoute : "";
      draw(false);
      field("undo").disabled = !active.editor.undo_count(); field("redo").disabled = !active.editor.redo_count();
      message("");
    } catch (error) { message(`Trasy nelze zobrazit: ${error.message ?? error}`, true); }
  }
  function clickPoint(event) {
    const transform = plan.getScreenCTM();
    if (!transform) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    try {
      if (!draft) {
        cancelOthers();
        draft = RouteDraft.start(p.x, p.y);
      } else draft.append(p.x, p.y, event.shiftKey);
      finish.disabled = false; draftCancel.disabled = false;
      draw(false); message("Rozpracovaná trasa; pravým kliknutím nebo tlačítkem dokončete návrh.");
    } catch (error) { message(`Bod odmítnut: ${error.message ?? error}`, true); }
  }
  function propose() {
    if (!draft) return;
    const active = getActive();
    if (!active) return;
    try {
      const id = `route-${crypto.randomUUID()}`;
      const [system, type] = kind.value.split(":");
      const input = draft.create_input(id, system, type, phase.value);
      cancelOthers();
      if (!active.editor.begin_route_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_route_preview(floor.value, id, input);
      pending = true; confirm.disabled = cancel.disabled = false;
      discardDraft(); draw(true);
      message("Návrh trasy. Potvrďte nebo zrušte.");
    } catch (error) {
      active.editor.cancel_route_preview();
      pending = false; confirm.disabled = cancel.disabled = true;
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  plan.addEventListener("click", event => { if (!pending) clickPoint(event); });
  plan.addEventListener("contextmenu", event => { event.preventDefault(); propose(); });
  finish.addEventListener("click", propose);
  draftCancel.addEventListener("click", () => { discardDraft(); draw(false); message("Kreslení zrušeno."); });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      const changed = getActive().editor.commit_route_preview();
      pending = false; confirm.disabled = cancel.disabled = true;
      if (changed) onCommit(); else render();
      message(changed ? "Trasa uložena jedním krokem historie." : "Projekt se nezměnil.");
    } catch (error) { cancelAll(); render(); message(`Potvrzení selhalo: ${error.message ?? error}`, true); }
  });
  cancel.addEventListener("click", () => { cancelAll(); draw(false); message("Náhled zrušen."); });
  floor.addEventListener("change", () => {
    cancelAll(); const shared = root.ownerDocument.querySelector("#variant-floor");
    shared.value = floor.value; shared.dispatchEvent(new Event("change", { bubbles: true }));
  });
  for (const input of [kind, phase]) input.addEventListener("change", () => { cancelAll(); draw(false); });
  select.addEventListener("change", () => { cancelAll(); draw(false); });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && (draft || pending)) { event.preventDefault(); cancelAll(); draw(false); message("Kreslení nebo náhled zrušen."); }
  });
  for (const [id, action] of [["undo", "undo"], ["redo", "redo"]]) field(id).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { message(`Historie selhala: ${error.message ?? error}`, true); }
  });
  return { render, cancelAll };
}
