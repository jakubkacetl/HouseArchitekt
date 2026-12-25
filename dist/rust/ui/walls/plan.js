import { planTransform } from "../plan.js";
import { drawDimensions, drawTool } from "../dimensions/plan.js";

const mm = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 3 });
const point = p => "(" + mm.format(p.x_mm) + ", " + mm.format(p.y_mm) + ")";

export function drawPlan(svg, details, wall, previous = null, view = null, layer = null) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", "0 0 520 270");
  function add(tag, attrs, text = "") {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.textContent = text;
    svg.append(node);
    return node;
  }
  const axes = [...wall.neighbors, wall];
  const old = previous ? [...previous.neighbors, previous] : [];
  const all = axes.concat(old);
  const points = all.flatMap(w => [w.a, w.b])
    .concat(wall.dimensions.flatMap(d => [...d.anchors, ...d.ends]));
  const xs = points.map(p => p.x_mm);
  const ys = points.map(p => p.y_mm);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(...all.map(w => w.thickness_mm));
  view ??= { scale: Math.min(450 / (x1 - x0 + pad), 200 / (y1 - y0 + pad)),
    centerX: (x0 + x1) / 2, centerY: (y0 + y1) / 2, panX: 0, panY: 0 };
  const { scale } = view;
  const transform = planTransform(svg, view);
  const { x, y } = transform;
  function line(w, stroke, width, dash = "none", selectable = false) {
    add("line", { x1: x(w.a), y1: y(w.a), x2: x(w.b), y2: y(w.b),
      stroke, "stroke-width": width, "stroke-dasharray": dash, "pointer-events": "none" });
    if (selectable) add("line", { x1: x(w.a), y1: y(w.a), x2: x(w.b), y2: y(w.b),
      stroke: "transparent", "stroke-width": Math.max(12, width), "pointer-events": "stroke",
      "data-wall-id": w.wall_id, "data-wall-axis": "" });
  }
  if (!layer) for (const w of axes) {
    const color = w === wall ? (previous ? "#b65a12" : "#155b80") : "#93aab7";
    line(w, color, Math.max(1, w.thickness_mm * scale), "none", true);
  }
  for (const w of old) line(w, "#384954", 1.5, "5 4");
  drawDimensions(wall.dimensions, transform, add);
  if (layer) drawTool(layer, transform, add);
  if (!layer) for (const [label, p] of [["A", wall.a], ["B", wall.b]]) {
    add("circle", { cx: x(p), cy: y(p), r: 8, fill: "#fff", stroke: "#142e41",
      "stroke-width": 2, "data-wall-handle": label === "A" ? "end-a" : "end-b" });
    add("text", { x: x(p), y: y(p) - 11, "text-anchor": "middle", "font-weight": 700,
      fill: "#142e41", stroke: "#fff", "stroke-width": 3, "paint-order": "stroke",
      "pointer-events": "none" }, label);
  }
  const ux = (wall.b.x_mm - wall.a.x_mm) / wall.length_mm;
  const uy = (wall.b.y_mm - wall.a.y_mm) / wall.length_mm;
  const normal = { x: -uy, y: ux };
  const middle = { x_mm: (wall.a.x_mm + wall.b.x_mm) / 2 + normal.x * wall.thickness_mm / 2,
    y_mm: (wall.a.y_mm + wall.b.y_mm) / 2 + normal.y * wall.thickness_mm / 2 };
  if (!layer) add("circle", { cx: x(middle) + normal.x * 14, cy: y(middle) + normal.y * 14,
    r: 8, fill: "#fff", stroke: "#087059", "stroke-width": 2,
    "data-wall-handle": "thickness" });
  const neighbors = wall.neighbors.filter(w => wall.neighbors_at_b.includes(w.wall_id));
  const lines = [wall.wall_id + " · A " + point(wall.a) + " → B " + point(wall.b) + " mm",
    "Délka " + mm.format(wall.length_mm) + " mm · tloušťka " + mm.format(wall.thickness_mm) + " mm"];
  for (const n of neighbors) lines.push(n.wall_id + " · A " + point(n.a) + " → B " + point(n.b) + " mm");
  if (previous) lines.push("Přerušované čáry ukazují původní osy.");
  details.replaceChildren(...lines.map(text => {
    const row = document.createElement("div");
    row.textContent = text;
    return row;
  }));
  return { view, normal, transform };
}
