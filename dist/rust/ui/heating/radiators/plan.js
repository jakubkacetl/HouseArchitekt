// Čistá SVG projekce odvozené Rust radiátorové scény.
const ns = "http://www.w3.org/2000/svg";
function add(parent, tag, attributes = {}) {
  const element = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  parent.append(element);
  return element;
}

export function drawRadiators(svg, scene, { append = false } = {}) {
  if (!append) svg.replaceChildren();
  for (const device of scene.devices) {
    const group = add(svg, "g", { "data-id": device.id, "data-kind": device.kind,
      transform: `translate(${device.xMm} ${device.yMm}) rotate(${device.angleDeg})` });
    add(group, "rect", { x: -device.lengthMm / 2, y: -device.depthMm / 2,
      width: device.lengthMm, height: device.depthMm, fill: "#fff",
      stroke: scene.color, "stroke-width": 16 });
    if (device.kind === "radiator") {
      for (let index = 1; index < 7; index++) {
        const x = -device.lengthMm / 2 + device.lengthMm * index / 7;
        add(group, "line", { x1: x, y1: -device.depthMm / 2,
          x2: x, y2: device.depthMm / 2, stroke: scene.color, "stroke-width": 9 });
      }
    } else {
      add(group, "circle", { cx: -device.lengthMm / 4, cy: 0, r: 28, fill: scene.color });
      add(group, "circle", { cx: device.lengthMm / 4, cy: 0, r: 28, fill: scene.color });
    }
    add(group, "title").textContent = `${device.name || device.kind}${device.watts == null ? "" : ` · ${device.watts} W`}`;
  }
}
