const ns = "http://www.w3.org/2000/svg";
const add = (svg, tag, attrs = {}) => {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  svg.append(node);
  return node;
};

// SVG pouze kreslí odvozený Rust pohled. Délky, prostupy a rozteče se tu nepočítají.
export function drawDrywall(svg, scene, rooms, layers, { append = false } = {}) {
  if (!append) svg.replaceChildren();
  const all = [...rooms.flatMap(room => room.outline),
    ...scene.partitions.flatMap(wall => [wall.a, wall.b]),
    ...scene.ceilings.flatMap(grid => grid.roomOutline)];
  if (all.length && !append) {
    const xs = all.map(point => point.x_mm), ys = all.map(point => point.y_mm);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    svg.setAttribute("viewBox", `${minX - 300} ${minY - 300} ${Math.max(1000, Math.max(...xs) - minX) + 600} ${Math.max(1000, Math.max(...ys) - minY) + 600}`);
  } else if (!append) svg.setAttribute("viewBox", "0 0 6000 4000");
  rooms.forEach((room, index) => {
    const polygon = add(svg, "polygon", {
      points: room.outline.map(p => `${p.x_mm},${p.y_mm}`).join(" "), class: "drywall-room",
      "data-room": index, tabindex: 0, role: "button", "aria-label": `Místnost ${index + 1}`,
    });
    polygon.setAttribute("title", room.labels.join(" / ") || `Místnost ${index + 1}`);
  });
  const line = (segment, className) => add(svg, "line", {
    x1: segment.a.x_mm, y1: segment.a.y_mm, x2: segment.b.x_mm, y2: segment.b.y_mm, class: className,
  });
  if (layers.ceilings) for (const grid of scene.ceilings) {
    if (grid.error) continue;
    for (const segment of grid.main) line(segment, "drywall-cd-main");
    for (const segment of grid.mount) line(segment, "drywall-cd-mount");
    for (const segment of grid.ud) line(segment, "drywall-ud");
    for (const segment of grid.cutEdges) line(segment, "drywall-cut");
    for (const point of grid.hangers) add(svg, "circle", { cx: point.x_mm, cy: point.y_mm, r: 22, class: "drywall-hanger" });
  }
  if (layers.partitions) for (const wall of scene.partitions) {
    line(wall, "drywall-wall").setAttribute("data-wall", wall.wallId);
    if (wall.error) continue;
    for (const opening of wall.openings) line({ a: opening.planA, b: opening.planB }, "drywall-opening");
    for (const stud of wall.studs) add(svg, "circle", {
      cx: stud.plan.x_mm, cy: stud.plan.y_mm,
      r: stud.kind === "ua" ? 42 : 28, class: stud.kind === "ua" ? "drywall-ua" : "drywall-cw",
    });
  }
}
