const ns = "http://www.w3.org/2000/svg";

function svgNode(name, attributes = {}) {
  const node = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/** Celý plán podlaží; souřadnice pocházejí z views::openings::scene. */
export function renderPlan(svg, scene, preview) {
  svg.replaceChildren();
  if (!scene) return;
  const { walls, opening } = scene;
  if (!walls.length) return;
  const xs = walls.flatMap((wall) => [wall.ax_mm, wall.bx_mm]);
  const ys = walls.flatMap((wall) => [wall.ay_mm, wall.by_mm]);
  const left = Math.min(...xs) - 450;
  const top = Math.min(...ys) - 550;
  const right = Math.max(...xs) + 450;
  const bottom = Math.max(...ys) + 450;
  svg.setAttribute("viewBox", `${left} ${top} ${right - left} ${bottom - top}`);
  svg.setAttribute("aria-label", `Půdorys podlaží ${scene.floor_id}, dveře ${opening.opening_id}${preview ? ", náhled" : ", potvrzená revize"}`);
  for (const wall of walls) {
    svg.append(svgNode("line", {
      x1: wall.ax_mm, y1: wall.ay_mm, x2: wall.bx_mm, y2: wall.by_mm,
      stroke: wall.id === scene.selected_wall_id ? "#596a74" : "#b0bec5",
      "stroke-width": wall.thickness_mm,
    }));
  }
  const wall = walls.find((item) => item.id === scene.selected_wall_id);
  if (!wall) return;
  const length = Math.hypot(wall.bx_mm - wall.ax_mm, wall.by_mm - wall.ay_mm);
  const angle = Math.atan2(wall.by_mm - wall.ay_mm, wall.bx_mm - wall.ax_mm) * 180 / Math.PI;
  const local = svgNode("g", { transform: `translate(${wall.ax_mm} ${wall.ay_mm}) rotate(${angle})` });
  for (const interval of scene.opening_intervals) {
    local.append(svgNode("rect", {
      x: interval.left_mm, y: -wall.thickness_mm / 2 - 2,
      width: interval.right_mm - interval.left_mm, height: wall.thickness_mm + 4,
      fill: interval.is_pocket ? "#e5edf1" : "white",
    }));
  }
  opening.parts.forEach((part, index) => {
    local.append(svgNode("rect", {
      x: part.start_mm, y: part.transverse_mm - part.width_mm / 2,
      width: part.end_mm - part.start_mm, height: part.width_mm,
      fill: index % 2 ? "#c96b32" : "#2777aa", stroke: "#18374d", "stroke-width": 12,
      "data-part-id": part.id,
    }));
  });
  for (const interval of scene.opening_intervals.slice(1)) {
    local.append(svgNode("line", {
      x1: interval.left_mm, x2: interval.left_mm,
      y1: -wall.thickness_mm / 2, y2: wall.thickness_mm / 2,
      stroke: "#18374d", "stroke-width": 12, "stroke-dasharray": "28 16",
    }));
  }
  for (const item of opening.labels) {
    const text = svgNode("text", {
      x: opening.center_mm, y: -wall.thickness_mm / 2 - 135,
      "text-anchor": "middle", "font-size": 150, fill: "#18374d",
    });
    text.textContent = item.text;
    local.append(text);
  }
  if (!scene.legacy_position) {
    const handle = svgNode("circle", {
      cx: scene.opening_intervals.at(-1).right_mm,
      cy: 0, r: 95, fill: "#0c5d91", stroke: "white", "stroke-width": 20,
      tabindex: 0, role: "button", "aria-label": `Táhnout pravý okraj dveří ${opening.opening_id}`,
      "data-opening-handle": "right",
    });
    local.append(handle);
  }
  svg.append(local);
  return { wall, length };
}

/** Převede pozici ukazatele na vzdálenost podél vybrané stěny v mm. */
export function wallPosition(svg, wall, event) {
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const local = point.matrixTransform(svg.getScreenCTM().inverse());
  const dx = wall.bx_mm - wall.ax_mm;
  const dy = wall.by_mm - wall.ay_mm;
  const length = Math.hypot(dx, dy);
  return ((local.x - wall.ax_mm) * dx + (local.y - wall.ay_mm) * dy) / length;
}
