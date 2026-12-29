const ns = "http://www.w3.org/2000/svg";
const mm = value => Number((value * 1000).toFixed(6));

export function startRoutes(root, { getActive, RouteDraft, onCommit, cancelOthers }) {
  const field = name => root.querySelector(`#routes-${name}`);
  const floor = field("floor"), select = field("select"), kind = field("kind"), phase = field("phase");
  const plan = field("plan"), status = field("status"), detail = field("detail");
  const segmentSelect = field("segment"), insertX = field("insert-x"), insertY = field("insert-y"), insert = field("insert");
  const shiftX = field("shift-x"), shiftY = field("shift-y"), shift = field("shift");
  const nodeSelect = field("node"), moveX = field("move-x"), moveY = field("move-y"), move = field("move");
  const finish = field("finish"), draftCancel = field("draft-cancel");
  const confirm = field("confirm"), cancel = field("cancel");
  let draft = null, pending = false, selectedSegment = "", selectedNode = "";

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
    const selected = value.routes.find(route => route.id === select.value);
    segmentSelect.replaceChildren(new Option("Vyberte úsek", ""), ...((selected?.segments ?? []).map(part =>
      new Option(`${part.startIndex + 1}–${part.endIndex + 1} · ${Math.round(part.lengthMm)} mm`, String(part.endIndex)))));
    segmentSelect.value = selected?.segments.some(part => String(part.endIndex) === selectedSegment) ? selectedSegment : "";
    insert.disabled = !selected || !segmentSelect.value || pending || !!draft;
    shift.disabled = !selected || !segmentSelect.value || Number(segmentSelect.value) <= 1 || Number(segmentSelect.value) >= selected.points.length - 1 || pending || !!draft;
    nodeSelect.replaceChildren(new Option("Vyberte vnitřní uzel", ""), ...((selected?.points.slice(1, -1) ?? []).map((point, index) =>
      new Option(`${index + 2} · ${Math.round(point.x_mm)}, ${Math.round(point.y_mm)} mm`, String(index + 1)))));
    nodeSelect.value = selected?.points.some((_, index) => index > 0 && index + 1 < selected.points.length && String(index) === selectedNode) ? selectedNode : "";
    move.disabled = !selected || !nodeSelect.value || pending || !!draft;
    for (const route of value.routes) {
      all.push(...route.points);
      for (const part of route.segments) {
        const a = route.points[part.startIndex], b = route.points[part.endIndex];
        const line = node("line", { x1: a.x_mm, y1: a.y_mm, x2: b.x_mm, y2: b.y_mm,
          class: "routes-line", "aria-selected": String(route.id === select.value),
          ...(route.id === select.value && String(part.endIndex) === selectedSegment ? { "data-segment-selected": "" } : {}) });
        const caption = node("title", {}, line); caption.textContent = `${route.system} · ${route.id} · úsek ${part.startIndex + 1}`;
        line.addEventListener("click", event => {
          event.stopPropagation(); cancelAll();
          if (select.value !== route.id) selectedNode = "";
          select.value = route.id;
          selectedSegment = String(part.endIndex);
          const transform = plan.getScreenCTM();
          if (transform) {
            const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
            insertX.value = Number(position.x.toFixed(3)); insertY.value = Number(position.y.toFixed(3));
          }
          draw(false);
        });
      }
      if (route.id === select.value) for (let index = 1; index + 1 < route.points.length; index++) {
        const point = route.points[index];
        const circle = node("circle", { cx: point.x_mm, cy: point.y_mm, r: 55, class: "routes-node",
          ...(String(index) === selectedNode ? { "data-node-selected": "" } : {}) });
        circle.addEventListener("click", event => {
          event.stopPropagation(); cancelAll(); selectedNode = String(index);
          moveX.value = point.x_mm; moveY.value = point.y_mm; draw(false);
        });
      }
    }
    const points = draftPoints(); all.push(...points);
    if (points.length > 1) node("polyline", { points: points.map(point => `${point.x_mm},${point.y_mm}`).join(" "), class: "routes-draft" });
    for (const point of points) node("circle", { cx: point.x_mm, cy: point.y_mm, r: 45, class: "routes-point" });
    if (all.length) {
      const xs = all.map(point => point.x_mm), ys = all.map(point => point.y_mm);
      const x = Math.min(...xs), y = Math.min(...ys);
      plan.setAttribute("viewBox", `${x - 300} ${y - 300} ${Math.max(1000, Math.max(...xs) - x + 600)} ${Math.max(1000, Math.max(...ys) - y + 600)}`);
    } else plan.setAttribute("viewBox", "0 0 6000 4000");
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
  insert.addEventListener("click", () => {
    const active = getActive();
    if (!active || !select.value || !segmentSelect.value) return;
    try {
      const x = insertX.valueAsNumber, y = insertY.valueAsNumber;
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("Zadejte obě souřadnice v mm.");
      cancelOthers(); cancelAll();
      if (!active.editor.begin_route_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_route_preview(floor.value, select.value, JSON.stringify({
        kind: "insertVertex", index: Number(segmentSelect.value), at: { x: x / 1000, y: y / 1000 },
      }));
      pending = true; confirm.disabled = cancel.disabled = false;
      draw(true); message("Návrh vložení bodu. Potvrďte nebo zrušte.");
    } catch (error) {
      active.editor.cancel_route_preview(); pending = false;
      confirm.disabled = cancel.disabled = true; draw(false);
      message(`Vložení odmítnuto: ${error.message ?? error}`, true);
    }
  });
  shift.addEventListener("click", () => {
    const active = getActive();
    if (!active || !select.value || !segmentSelect.value || shift.disabled) return;
    try {
      const dx = shiftX.valueAsNumber, dy = shiftY.valueAsNumber;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw new Error("Zadejte obě změny v mm.");
      cancelOthers(); cancelAll();
      if (!active.editor.begin_route_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_route_preview(floor.value, select.value, JSON.stringify({
        kind: "moveSegment", index: Number(segmentSelect.value), dx: dx / 1000, dy: dy / 1000,
      }));
      pending = true; confirm.disabled = cancel.disabled = false;
      draw(true); message("Návrh posunu vnitřního úseku. Potvrďte nebo zrušte.");
    } catch (error) {
      active.editor.cancel_route_preview(); pending = false;
      confirm.disabled = cancel.disabled = true; draw(false);
      message(`Posun odmítnut: ${error.message ?? error}`, true);
    }
  });
  move.addEventListener("click", () => {
    const active = getActive();
    if (!active || !select.value || !nodeSelect.value) return;
    try {
      const x = moveX.valueAsNumber, y = moveY.valueAsNumber;
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("Zadejte obě souřadnice v mm.");
      cancelOthers(); cancelAll();
      if (!active.editor.begin_route_preview()) throw new Error("Náhled patří jinému nástroji.");
      active.editor.update_route_preview(floor.value, select.value, JSON.stringify({
        kind: "moveVertex", index: Number(nodeSelect.value), target: { x: x / 1000, y: y / 1000 },
      }));
      pending = true; confirm.disabled = cancel.disabled = false;
      draw(true); message("Návrh posunu vnitřního uzlu. Potvrďte nebo zrušte.");
    } catch (error) {
      active.editor.cancel_route_preview(); pending = false;
      confirm.disabled = cancel.disabled = true; draw(false);
      message(`Posun odmítnut: ${error.message ?? error}`, true);
    }
  });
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
  select.addEventListener("change", () => { cancelAll(); selectedSegment = ""; selectedNode = ""; draw(false); });
  segmentSelect.addEventListener("change", () => { cancelAll(); selectedSegment = segmentSelect.value; draw(false); });
  nodeSelect.addEventListener("change", () => {
    cancelAll(); selectedNode = nodeSelect.value;
    const point = scene().routes.find(route => route.id === select.value)?.points[Number(selectedNode)];
    if (selectedNode && point) { moveX.value = point.x_mm; moveY.value = point.y_mm; }
    draw(false);
  });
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
