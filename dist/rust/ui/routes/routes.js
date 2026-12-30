const ns = "http://www.w3.org/2000/svg";
const mm = value => Number((value * 1000).toFixed(6));

export function startRoutes(root, { getActive, RouteDraft, onCommit, onPreviewChange = () => {}, cancelOthers,
  getRouteView = () => ({ phase: "all", visible: true }) }) {
  const field = name => root.querySelector(`#routes-${name}`);
  const floor = field("floor"), select = field("select"), kind = field("kind"), phase = field("phase");
  const plan = field("plan"), status = field("status"), detail = field("detail"), legend = field("legend");
  const segmentSelect = field("segment"), insertX = field("insert-x"), insertY = field("insert-y"), insert = field("insert");
  const shiftX = field("shift-x"), shiftY = field("shift-y"), shift = field("shift");
  const nodeSelect = field("node"), moveX = field("move-x"), moveY = field("move-y"), move = field("move");
  const finish = field("finish"), draftCancel = field("draft-cancel");
  const confirm = field("confirm"), cancel = field("cancel");
  let draft = null, pending = false, pendingOwner = "route", selectedSegment = "", selectedNode = "";
  let pointer = null, suppressClick = false;

  function message(text, error = false) {
    status.textContent = text;
    status.toggleAttribute("data-error", error);
  }
  function discardDraft() {
    draft?.free(); draft = null;
    finish.disabled = draftCancel.disabled = true;
  }
  function cancelAll() {
    if (pointer) {
      const current = pointer; pointer = null;
      if (current.active) current.editor.cancel_route_preview();
      if (plan.hasPointerCapture(current.id)) plan.releasePointerCapture(current.id);
      suppressClick = false;
      onPreviewChange();
    }
    if (pending) {
      const editor = getActive()?.editor;
      if (pendingOwner === "plumbing") editor?.cancel_plumbing_preview();
      else if (pendingOwner === "gas") editor?.cancel_gas_preview();
      else if (pendingOwner === "heating") editor?.cancel_heating_preview();
      else editor?.cancel_route_preview();
    }
    pending = false; confirm.disabled = cancel.disabled = true;
    discardDraft();
  }
  function scene(preview = false) {
    const active = getActive();
    if (!active || !floor.value) return { routes: [], targets: [] };
    return JSON.parse(preview ? active.editor.preview_route_scene(floor.value) : active.editor.route_scene(floor.value));
  }
  function node(tag, attributes = {}, parent = plan) {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    parent.append(element);
    return element;
  }
  function draftPoints() { return draft ? JSON.parse(draft.points_json()).map(point => ({ x_mm: mm(point.x), y_mm: mm(point.y) })) : []; }
  function drawLegend(preview = false) {
    legend.replaceChildren();
    const active = getActive();
    if (!active) return;
    try {
      const { phase, visible, systems } = getRouteView();
      let value;
      try { value = JSON.parse(preview ? active.editor.preview_route_legend(phase) : active.editor.route_legend(phase)); }
      catch (error) { if (!preview) throw error; value = JSON.parse(active.editor.route_legend(phase)); }
      const byFloor = new Map(value.floors.map(floor => [floor.id, floor]));
      for (const floor of value.floors) {
        const section = document.createElement("section");
        section.dataset.active = String(floor.active);
        const heading = document.createElement("h3");
        heading.textContent = `${floor.name}${floor.active ? " · aktuální podlaží" : ""}`;
        section.append(heading);
        const shownRoutes = floor.routes.filter(route => !systems || systems.has(route.system));
        if (!visible || !shownRoutes.length) {
          const empty = document.createElement("small");
          empty.textContent = visible ? "Žádné viditelné trasy." : "Vrstva tras je skrytá.";
          section.append(empty);
        } else {
          const list = document.createElement("ul");
          for (const route of shownRoutes) {
            const item = document.createElement("li"), title = document.createElement("strong");
            title.textContent = `${route.code} · ${route.name || route.kind}`;
            item.append(title);
            const length = document.createElement("small");
            length.textContent = route.connectedLengthMm == null
              ? `Místní ${Math.round(route.localLengthMm)} mm · celek neúplný`
              : `Místní ${Math.round(route.localLengthMm)} mm · propojení ${Math.round(route.connectedLengthMm)} mm`;
            item.append(length);
            for (const link of route.links) {
              const targetFloor = byFloor.get(link.targetFloorId);
              const target = targetFloor?.routes.find(other => other.id === link.targetId);
              const note = document.createElement("small");
              if (link.status === "connected") {
                note.textContent = `${link.end} → ${targetFloor?.name ?? link.targetFloorId} · ${target?.code ?? link.targetId} · ${link.targetEnd}, ${Math.round(link.lengthMm)} mm`;
              } else {
                note.dataset.invalidLink = "";
                note.textContent = `${link.end} → ${link.targetId} · neúplná vazba (${link.status})`;
              }
              item.append(note);
            }
            list.append(item);
          }
          section.append(list);
        }
        legend.append(section);
      }
    } catch (error) { legend.textContent = `Legendu tras nelze odvodit: ${error.message ?? error}`; }
  }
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
          "data-route-id": route.id, "data-kind": "segment", "data-index": part.endIndex,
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
          "data-route-id": route.id, "data-kind": "vertex", "data-index": index,
          ...(String(index) === selectedNode ? { "data-node-selected": "" } : {}) });
        circle.addEventListener("click", event => {
          event.stopPropagation(); cancelAll(); selectedNode = String(index);
          moveX.value = point.x_mm; moveY.value = point.y_mm; draw(false);
        });
      }
      if (route.phase !== "removed") for (const index of [0, route.points.length - 1]) {
        const point = route.points[index], end = index === 0 ? route.start : route.end;
        const circle = node("circle", { cx: point.x_mm, cy: point.y_mm, r: 62,
          class: "routes-endpoint", "data-route-id": route.id, "data-kind": "endpoint", "data-index": index,
          "data-locked": String(end.locked) });
        node("title", {}, circle).textContent = `${route.system} · ${route.id} · ${index === 0 ? "začátek" : "konec"}${end.locked ? " · svázáno" : ""}`;
      }
    }
    for (const target of value.targets ?? []) {
      const circle = node("circle", { cx: target.x_mm, cy: target.y_mm, r: 65,
        class: "routes-target", "data-target-id": target.id, "data-system": target.system });
      node("title", {}, circle).textContent = `${target.system} · ${target.kind} · ${target.id}`;
      all.push(target);
    }
    const points = draftPoints(); all.push(...points);
    if (points.length > 1) node("polyline", { points: points.map(point => `${point.x_mm},${point.y_mm}`).join(" "), class: "routes-draft" });
    for (const point of points) node("circle", { cx: point.x_mm, cy: point.y_mm, r: 45, class: "routes-point" });
    if (all.length && !pointer?.active) {
      const xs = all.map(point => point.x_mm), ys = all.map(point => point.y_mm);
      const x = Math.min(...xs), y = Math.min(...ys);
      plan.setAttribute("viewBox", `${x - 300} ${y - 300} ${Math.max(1000, Math.max(...xs) - x + 600)} ${Math.max(1000, Math.max(...ys) - y + 600)}`);
    } else if (!pointer?.active) plan.setAttribute("viewBox", "0 0 6000 4000");
    detail.textContent = selected ? `${selected.system} · ${selected.kind}, místní ${Math.round(selected.lengthMm)} mm, ${selected.points.length} bodů${selected.connectedLengthMm == null ? ", celek neúplný" : `, celé propojení ${Math.round(selected.connectedLengthMm)} mm`}` : "";
    drawLegend(preview);
  }
  function render() {
    cancelAll();
    const active = getActive(); root.hidden = !active;
    if (!active) { legend.replaceChildren(); return; }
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
  function clickTarget(event, target) {
    const [system] = kind.value.split(":");
    const plumbing = target.id && ["water", "drain"].includes(system);
    const gas = target.id && system === "gas";
    const heating = target.id && system === "radiator";
    if (plumbing && !getActive().editor.plumbing_target_compatible(floor.value, system, target.id)) {
      message("Neslučitelné nebo odstraněné koncové zařízení; trasa zůstává rozpracovaná.", true);
      return;
    }
    if (gas && !getActive().editor.gas_target_compatible(floor.value, target.id)) {
      message("Neslučitelný nebo odstraněný plynový prvek; trasa zůstává rozpracovaná.", true);
      return;
    }
    if (heating && !getActive().editor.radiator_target_compatible(floor.value, target.id)) {
      message("Neslučitelný nebo odstraněný radiátorový prvek; trasa zůstává rozpracovaná.", true);
      return;
    }
    if (!plumbing && !gas && !heating && target.system !== system) {
      message("Bod patří jinému instalačnímu systému.", true);
      return;
    }
    try {
      if (!draft) {
        cancelOthers();
        draft = RouteDraft.start_at(target.x_mm, target.y_mm);
        finish.disabled = false; draftCancel.disabled = false;
        draw(false);
        message("Kreslení zahájeno na prvku; dalším kliknutím na cizí bod návrh ukončíte.");
      } else {
        draft.append_to(target.x_mm, target.y_mm, event.shiftKey);
        propose(target);
      }
    } catch (error) { message(`Napojení odmítnuto: ${error.message ?? error}`, true); }
  }
  function propose(target = null) {
    if (!draft) return;
    const active = getActive();
    if (!active) return;
    try {
      const id = `route-${crypto.randomUUID()}`;
      const [system, type] = kind.value.split(":");
      const input = draft.create_input(id, system, type, phase.value);
      const plumbingEnd = target?.id && ["water", "drain"].includes(system);
      const gasEnd = target?.id && system === "gas";
      const heatingEnd = target?.id && system === "radiator";
      cancelOthers();
      pendingOwner = plumbingEnd ? "plumbing" : gasEnd ? "gas" : heatingEnd ? "heating" : "route";
      if (plumbingEnd) {
        if (!active.editor.begin_plumbing_preview()) throw new Error("Náhled patří jinému nástroji.");
        active.editor.update_plumbing_preview(floor.value, JSON.stringify({
          kind: "createAtDevice", item: JSON.parse(input).route, end: "end", deviceId: target.id,
        }));
      } else if (gasEnd) {
        if (!active.editor.begin_gas_preview()) throw new Error("Náhled patří jinému nástroji.");
        active.editor.update_gas_preview(floor.value, JSON.stringify({
          kind: "createAtDevice", item: JSON.parse(input).route, end: "end", deviceId: target.id,
        }));
      } else if (heatingEnd) {
        if (!active.editor.begin_heating_preview()) throw new Error("Náhled patří jinému nástroji.");
        active.editor.update_radiator_preview(floor.value, JSON.stringify({
          kind: "createAtDevice", item: JSON.parse(input).route, end: "end", deviceId: target.id,
        }));
      } else {
        if (!active.editor.begin_route_preview()) throw new Error("Náhled patří jinému nástroji.");
        active.editor.update_route_preview(floor.value, id, input);
      }
      pending = true; confirm.disabled = cancel.disabled = false;
      discardDraft(); draw(true);
      message("Návrh trasy. Potvrďte nebo zrušte.");
    } catch (error) {
      if (pendingOwner === "plumbing") active.editor.cancel_plumbing_preview();
      else if (pendingOwner === "gas") active.editor.cancel_gas_preview();
      else if (pendingOwner === "heating") active.editor.cancel_heating_preview();
      else active.editor.cancel_route_preview();
      pending = false; confirm.disabled = cancel.disabled = true;
      message(`Návrh odmítnut: ${error.message ?? error}`, true);
    }
  }
  function worldPoint(event) {
    const transform = plan.getScreenCTM();
    return transform ? new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse()) : null;
  }
  function stopPointer(cancelled) {
    if (!pointer) return;
    const current = pointer; pointer = null;
    if (plan.hasPointerCapture(current.id)) plan.releasePointerCapture(current.id);
    const startOnEndpoint = !cancelled && !current.active && current.kind === "endpoint";
    if (current.active) {
      if (cancelled || !current.valid) current.editor.cancel_route_preview();
      else {
        try {
          const changed = current.editor.commit_route_preview();
          if (changed) onCommit();
        } catch (error) {
          current.editor.cancel_route_preview();
          message(`Potvrzení tahu selhalo: ${error.message ?? error}`, true);
        }
      }
      onPreviewChange();
      if (cancelled) message("Tah trasy zrušen.");
    }
    if (getActive()) draw(false);
    if (startOnEndpoint) {
      const route = scene().routes.find(item => item.id === current.routeId);
      const point = route?.points[current.index];
      if (route && point) clickTarget(null, { system: route.system, x_mm: point.x_mm, y_mm: point.y_mm });
    }
    setTimeout(() => { suppressClick = false; }, 0);
  }
  function updatePointer(event) {
    const current = pointer;
    if (!current || event.pointerId !== current.id || !current.draggable) return;
    if (!current.active && Math.hypot(event.clientX - current.clientX, event.clientY - current.clientY) < 4) return;
    const at = worldPoint(event);
    if (!at || getActive()?.editor !== current.editor) { stopPointer(true); return; }
    try {
      if (!current.active) {
        cancelOthers();
        if (!current.editor.begin_route_preview()) throw new Error("Náhled patří jinému nástroji.");
        current.active = true;
      }
      current.valid = false;
      const dx = at.x - current.start.x, dy = at.y - current.start.y;
      const input = current.kind === "vertex" || current.kind === "endpoint"
        ? { kind: "moveVertex", index: current.index,
          target: { x: (current.base.x_mm + dx) / 1000, y: (current.base.y_mm + dy) / 1000 } }
        : { kind: "moveSegment", index: current.index, dx: dx / 1000, dy: dy / 1000 };
      if (current.kind === "endpoint") input.kind = "moveEndpoint";
      current.editor.update_route_preview(floor.value, current.routeId, JSON.stringify(input));
      current.valid = true;
      draw(true); onPreviewChange();
      message("Náhled tahu trasy; uvolnění potvrdí jeden krok.");
    } catch (error) {
      current.valid = false;
      draw(false); onPreviewChange();
      message(`Tah odmítnut: ${error.message ?? error}`, true);
    }
  }
  plan.addEventListener("pointerdown", event => {
    if (event.button !== 0 || draft || pending || pointer) return;
    const hit = event.target.closest("[data-route-id]");
    if (!hit) return;
    const route = scene().routes.find(item => item.id === hit.dataset.routeId);
    const index = Number(hit.dataset.index), kind = hit.dataset.kind;
    if (!route || !Number.isInteger(index)) return;
    const start = worldPoint(event);
    if (!start) return;
    select.value = route.id;
    if (kind === "vertex") {
      selectedNode = String(index);
      moveX.value = route.points[index].x_mm; moveY.value = route.points[index].y_mm;
    } else if (kind === "segment") selectedSegment = String(index);
    const draggable = kind === "vertex" ? index > 0 && index + 1 < route.points.length
      : kind === "endpoint" ? !(index === 0 ? route.start : route.end).locked
      : kind === "segment" && route.points.length >= 3;
    pointer = { id: event.pointerId, editor: getActive().editor, routeId: route.id, kind, index,
      base: route.points[index], start, clientX: event.clientX, clientY: event.clientY,
      draggable, active: false, valid: false };
    suppressClick = true;
    plan.setPointerCapture(event.pointerId);
    event.preventDefault();
    draw(false);
  });
  plan.addEventListener("pointermove", updatePointer);
  plan.addEventListener("pointerup", event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (pointer.draggable) updatePointer(event);
    stopPointer(false);
  });
  plan.addEventListener("pointercancel", event => { if (pointer?.id === event.pointerId) stopPointer(true); });
  plan.addEventListener("lostpointercapture", event => { if (pointer?.id === event.pointerId) stopPointer(true); });
  plan.addEventListener("click", event => {
    if (suppressClick) { event.preventDefault(); event.stopPropagation(); suppressClick = false; return; }
    if (pending) return;
    const hit = event.target.closest("[data-target-id], [data-route-id]");
    if (hit?.dataset.targetId) {
      const target = scene().targets.find(item => item.id === hit.dataset.targetId);
      if (target) clickTarget(event, target);
      event.stopPropagation(); return;
    }
    if (hit?.dataset.kind === "endpoint") {
      const route = scene().routes.find(item => item.id === hit.dataset.routeId);
      const point = route?.points[Number(hit.dataset.index)];
      if (route && point) clickTarget(event, { system: route.system, x_mm: point.x_mm, y_mm: point.y_mm });
      event.stopPropagation(); return;
    }
    if (hit && draft) { event.stopPropagation(); return; }
    clickPoint(event);
  }, true);
  plan.addEventListener("contextmenu", event => { event.preventDefault(); propose(); });
  finish.addEventListener("click", () => propose());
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
      const editor = getActive().editor;
      const changed = pendingOwner === "plumbing" ? editor.commit_plumbing_preview()
        : pendingOwner === "gas" ? editor.commit_gas_preview()
          : pendingOwner === "heating" ? editor.commit_heating_preview() : editor.commit_route_preview();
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
    if (event.key === "Escape" && (draft || pending || pointer)) { event.preventDefault(); cancelAll(); draw(false); message("Kreslení nebo náhled zrušen."); }
  });
  for (const [id, action] of [["undo", "undo"], ["redo", "redo"]]) field(id).addEventListener("click", () => {
    cancelOthers(); cancelAll();
    try { if (getActive().editor[action]()) onCommit(); else render(); }
    catch (error) { message(`Historie selhala: ${error.message ?? error}`, true); }
  });
  return { render, cancelAll, refreshLegend: (preview = pending || !!pointer?.active) => drawLegend(preview) };
}
