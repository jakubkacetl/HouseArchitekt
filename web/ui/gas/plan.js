// Čistá SVG projekce Rust gas scene. Uchycení a rozměry se zde nepočítají.
const ns = "http://www.w3.org/2000/svg";

function add(parent, tag, attributes = {}) {
  const element = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  parent.append(element);
  return element;
}

export function drawGasDevices(svg, scene, { append = false } = {}) {
  if (!append) svg.replaceChildren();
  for (const device of scene.devices) {
    const group = add(svg, "g", { "data-id": device.id, "data-kind": device.kind, "data-system": "gas" });
    if (device.fenceId) {
      add(group, "line", { x1: device.xMm, y1: device.yMm,
        x2: device.renderedXMm, y2: device.renderedYMm,
        stroke: scene.color, "stroke-width": 12, "stroke-dasharray": "32 20" });
      add(group, "circle", { cx: device.xMm, cy: device.yMm, r: 30,
        fill: "white", stroke: scene.color, "stroke-width": 12 });
    }
    const symbol = add(group, "g", {
      transform: `translate(${device.renderedXMm} ${device.renderedYMm}) rotate(${device.angleRad * 180 / Math.PI})`,
    });
    add(symbol, "rect", { x: -device.widthMm / 2, y: -device.depthMm / 2,
      width: device.widthMm, height: device.depthMm, rx: 8,
      fill: "white", stroke: scene.color, "stroke-width": 16 });
    if (device.kind === "meter") {
      add(symbol, "circle", { cx: 0, cy: 0, r: Math.min(device.widthMm, device.depthMm) / 4,
        fill: "none", stroke: scene.color, "stroke-width": 10 });
    } else {
      add(symbol, "line", { x1: -device.widthMm / 4, y1: 0,
        x2: device.widthMm / 4, y2: 0, stroke: scene.color, "stroke-width": 12 });
    }
    add(group, "title").textContent = `${device.name || device.kind} · plyn`;
  }
}
