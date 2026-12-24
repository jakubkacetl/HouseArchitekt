const mm = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 3 });
const point = p => "(" + mm.format(p.x_mm) + ", " + mm.format(p.y_mm) + ")";

export function drawPlan(svg, details, wall, previous = null) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", "0 0 520 270");
  function add(tag, attrs, text = "") {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.textContent = text;
    svg.append(node);
  }
  const axes = [...wall.neighbors, wall];
  const old = previous ? [...previous.neighbors, previous] : [];
  const all = axes.concat(old);
  const xs = all.flatMap(w => [w.a.x_mm, w.b.x_mm]);
  const ys = all.flatMap(w => [w.a.y_mm, w.b.y_mm]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(...all.map(w => w.thickness_mm));
  const scale = Math.min(450 / (x1 - x0 + pad), 200 / (y1 - y0 + pad));
  const x = p => 260 + (p.x_mm - (x0 + x1) / 2) * scale;
  const y = p => 135 + (p.y_mm - (y0 + y1) / 2) * scale;
  function line(w, stroke, width, dash = "none") {
    add("line", { x1: x(w.a), y1: y(w.a), x2: x(w.b), y2: y(w.b),
      stroke, "stroke-width": width, "stroke-dasharray": dash });
  }
  for (const w of axes) {
    const color = w === wall ? (previous ? "#b65a12" : "#155b80") : "#93aab7";
    line(w, color, Math.max(1, w.thickness_mm * scale));
  }
  for (const w of old) line(w, "#384954", 1.5, "5 4");
  for (const [label, p] of [["A", wall.a], ["B", wall.b]]) {
    add("circle", { cx: x(p), cy: y(p), r: 4, fill: "#fff", stroke: "#142e41", "stroke-width": 2 });
    add("text", { x: x(p), y: y(p) - 11, "text-anchor": "middle", "font-weight": 700,
      fill: "#142e41", stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" }, label);
  }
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
}
