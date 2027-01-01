const mm = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });

export function drawDimensions(dimensions, { x, y }, add) {
  const local = p => ({ x: x(p), y: y(p) });
  const shift = (p, v, k) => ({ x: p.x + k * v.x, y: p.y + k * v.y });
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const unit = (a, b, length) => ({ x: (b.x - a.x) / length, y: (b.y - a.y) / length });
  const line = (a, b) => add("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y,
    stroke: "#557d6f", "pointer-events": "none" });
  for (const d of dimensions) {
    const [a, b] = d.ends.map(local);
    const length = distance(a, b);
    if (length < .01) continue;
    const axis = unit(a, b, length);
    const normal = { x: -axis.y, y: axis.x };
    const mark = { x: .72 * (axis.x + normal.x), y: .72 * (axis.y + normal.y) };
    const sign = d.negative ? -1 : 1;
    for (const [i, end] of [a, b].entries()) {
      line(shift(local(d.anchors[i]), normal, sign * 4), shift(end, normal, sign * 8));
      line(shift(end, mark, -4), shift(end, mark, 4));
    }
    line(a, b);
    const size = d.label_axis ? Math.max(9, Math.min(13, Math.floor(length) - 5)) : 13;
    const label = add("text", { "data-dimension-id": d.id, "text-anchor": "middle",
      "dominant-baseline": "central", "font-size": size, "font-weight": 600,
      fill: "#34594e", stroke: "#f8fbf9", "stroke-width": 4, "paint-order": "stroke",
      "pointer-events": "none" }, mm.format(Number(d.length_mm.toFixed(6))) + "\u00a0mm");
    let center = shift(a, axis, length / 2), direction = axis;
    if (d.label_axis) {
      const [start, end] = d.label_axis.map(local);
      const span = distance(start, end);
      direction = unit(start, end, span);
      const padding = Math.min(label.getComputedTextLength() / 2 + 4, span / 2);
      const station = (center.x - start.x) * direction.x + (center.y - start.y) * direction.y;
      center = shift(start, direction, Math.max(padding, Math.min(station, span - padding)));
    }
    let angle = Math.atan2(direction.y, direction.x) * 180 / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;
    label.setAttribute("transform", `translate(${center.x} ${center.y}) rotate(${angle})`);
  }
}

export function drawTool({ edges, preview }, transform, add) {
  const { x, y } = transform;
  for (const [a, b] of edges) {
    add("line", { x1: x(a), y1: y(a), x2: x(b), y2: y(b),
      stroke: "#35586b", "stroke-width": 1.2, "pointer-events": "none" });
  }
  if (!preview) return;
  if (preview.line) drawDimensions([preview.line], transform, (tag, attrs, text) =>
    add(tag, tag === "line" ? { ...attrs, stroke: "#087059", "stroke-dasharray": "5 4" } : attrs, text));
  const { cursor, snapped } = preview;
  add("circle", { cx: x(cursor), cy: y(cursor), r: 4, stroke: "#087059",
    fill: snapped ? "#087059" : "#fff", "pointer-events": "none" });
}
