const svgNS = "http://www.w3.org/2000/svg";

function svgNode(name, attributes = {}) {
  const node = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

function label(svg, x, y, value) {
  const text = svgNode("text", { x, y, "font-size": 16, fill: "#18374d" });
  text.textContent = value;
  svg.append(text);
}

export function renderLocal(preview, section, pair) {
  preview.replaceChildren();
  section.replaceChildren();
  if (!pair) return;
  const [local, cut] = pair;
  const boxes = local.boxes;
  if (!boxes.length) return;
  const xMin = Math.min(...boxes.map((box) => box.x_min_mm));
  const xMax = Math.max(...boxes.map((box) => box.x_max_mm));
  const yMin = Math.min(...boxes.map((box) => box.y_min_mm));
  const zMin = Math.min(...boxes.map((box) => box.z_min_mm));
  const scale = 420 / Math.max(1, xMax - xMin);
  const colors = ["#2777aa", "#c96b32"];
  preview.setAttribute("viewBox", "0 0 520 260");
  boxes.forEach((box, index) => {
    const x = 40 + (box.x_min_mm - xMin) * scale;
    const width = (box.x_max_mm - box.x_min_mm) * scale;
    const shift = (box.y_min_mm - yMin) * 0.35;
    const top = 120 - (box.z_max_mm - zMin) * 0.4 + shift * 0.5;
    const height = (box.z_max_mm - box.z_min_mm) * 0.65;
    const depth = (box.y_max_mm - box.y_min_mm) * 0.23;
    preview.append(svgNode("rect", { x: x + shift, y: top, width, height,
      fill: colors[index % colors.length], stroke: "#18374d" }));
    preview.append(svgNode("polygon", { points: `${x + shift},${top} ${x + shift + depth},${top - depth} ${x + shift + width + depth},${top - depth} ${x + shift + width},${top}`,
      fill: "#9bd0e4", stroke: "#18374d" }));
    label(preview, 15, 222 + index * 20, `${box.id}: ${Math.round(box.z_max_mm)} mm`);
  });
  section.setAttribute("viewBox", "0 0 520 230");
  cut.boxes.forEach((box, index) => {
    section.append(svgNode("rect", {
      x: 260 + box.y_min_mm * 0.7,
      y: 170 - (box.z_max_mm - zMin) * 0.65,
      width: (box.y_max_mm - box.y_min_mm) * 0.7,
      height: (box.z_max_mm - box.z_min_mm) * 0.65,
      fill: colors[index % colors.length], stroke: "#18374d",
    }));
    label(section, 15, 30 + index * 23, `${box.id}: horní hrana ${Math.round(box.z_max_mm)} mm`);
  });
  for (const item of cut.labels) label(section, 15, 215, item.text);
}
