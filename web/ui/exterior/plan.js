const ns = "http://www.w3.org/2000/svg";

export function drawExterior(svg, scene, { fences = true, gates = true, devices = true, surfaces = true, phase = "all", devicePhases = new Map(), excludedDeviceIds = new Set() } = {}, { append = false } = {}) {
  if (!append) svg.replaceChildren();
  const add = (parent, tag, attrs = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    parent.append(node);
    return node;
  };
  const defs = add(svg, "defs");
  const driveway = add(defs, "pattern", { id: "exterior-driveway-grain", patternUnits: "userSpaceOnUse", width: 800, height: 800 });
  add(driveway, "rect", { width: 800, height: 800, fill: "#747e81" });
  // Pevné rozmístění zrna zaručuje stejný vzor při posunu a měřítku plánu.
  for (let row = 0; row < 16; row++) for (let col = 0; col < 16; col++) {
    const seed = (row * 53 + col * 29) % 7;
    if (seed === 0) continue;
    add(driveway, "rect", { x: col * 50 + seed * 3, y: row * 50 + seed * 2,
      width: 17 + seed * 2, height: 17 + seed * 2,
      fill: ["#4b565a", "#596467", "#889194", "#a8afb0"][seed % 4] });
  }
  const sidewalk = add(defs, "pattern", { id: "exterior-sidewalk-slabs", patternUnits: "userSpaceOnUse", width: 1200, height: 1200 });
  add(sidewalk, "rect", { width: 1200, height: 1200, fill: "#8d7c66" });
  for (let row = 0; row < 6; row++) for (let col = -1; col < 5; col++) {
    add(sidewalk, "rect", { x: (col + (row % 2) * 0.5) * 300, y: row * 200,
      width: 292, height: 192, fill: ["#e4d3b7", "#d6c3a4", "#efdec4", "#dfcbad"][(row * 3 + col + 8) % 4] });
  }
  const points = [...scene.fences.flatMap(f => [f.a, f.b]), ...scene.surfaces.flatMap(s => s.points)];
  const xs = points.map(p => p.x_mm), ys = points.map(p => p.y_mm);
  const minX = xs.length ? Math.min(...xs) : 0, maxX = xs.length ? Math.max(...xs) : 6000;
  const minY = ys.length ? Math.min(...ys) : 0, maxY = ys.length ? Math.max(...ys) : 4000;
  if (!append) svg.setAttribute("viewBox", `${minX - 1200} ${minY - 1200} ${Math.max(2000, maxX - minX + 2400)} ${Math.max(2000, maxY - minY + 2400)}`);
  if (surfaces) for (const surface of scene.surfaces) {
    const path = surface.points.map((p, index) => `${index ? "L" : "M"}${p.x_mm} ${p.y_mm}`).join(" ");
    const fill = surface.pattern === "solid" ? surface.fill : `url(#exterior-${surface.pattern})`;
    if (surface.kind === "lawn") add(svg, "path", { d: `${path} Z`, fill, stroke: surface.edge, "stroke-width": 10 });
    else add(svg, "path", { d: path, fill: "none", stroke: fill,
      "stroke-width": surface.width_mm, "stroke-linejoin": "round", "stroke-linecap": "butt" });
  }
  for (const fence of scene.fences) {
    const dx = fence.b.x_mm - fence.a.x_mm, dy = fence.b.y_mm - fence.a.y_mm;
    const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
    const at = offset => ({ x: fence.a.x_mm + ux * offset, y: fence.a.y_mm + uy * offset });
    const spans = [...fence.gates].sort((a, b) => a.start_mm - b.start_mm);
    let from = 0;
    for (const gate of spans) {
      if (fences && gate.start_mm > from) {
        const a = at(from), b = at(gate.start_mm);
        add(svg, "line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#4e5e57", "stroke-width": fence.thickness_mm });
      }
      from = gate.end_mm;
    }
    if (fences && length > from) {
      const a = at(from), b = at(length);
      add(svg, "line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "#4e5e57", "stroke-width": fence.thickness_mm });
    }
    if (gates) for (const gate of spans) {
      const a = at(gate.start_mm), b = at(gate.end_mm), sign = gate.outward ? -1 : 1;
      add(svg, "line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        stroke: "#365b54", "stroke-width": 15, "stroke-dasharray": "80 45" });
      const hinge = gate.kind === "gate" ? [a, b] : [a];
      for (const point of hinge) add(svg, "line", { x1: point.x, y1: point.y,
        x2: point.x - uy * sign * (gate.end_mm - gate.start_mm) / hinge.length,
        y2: point.y + ux * sign * (gate.end_mm - gate.start_mm) / hinge.length,
        stroke: "#365b54", "stroke-width": 20 });
    }
    if (devices) for (const device of fence.devices) {
      if (excludedDeviceIds.has(device.id)) continue;
      const itemPhase = devicePhases.get(device.id) ?? "existing";
      if (phase === "before" && itemPhase === "new" || phase === "after" && itemPhase === "removed") continue;
      add(svg, "circle", { cx: device.rendered.x_mm, cy: device.rendered.y_mm, r: 65, fill: "#fff", stroke: "#087059", "stroke-width": 16 });
      add(svg, "line", { x1: device.rendered.x_mm, y1: device.rendered.y_mm,
        x2: device.rendered.x_mm + Math.cos(device.angle_rad) * 110,
        y2: device.rendered.y_mm + Math.sin(device.angle_rad) * 110,
        stroke: "#087059", "stroke-width": 20 });
    }
  }
}
