// Čistá SVG projekce odvozené Rust electrical_scene; nečte ani nemění v1 data.
const ns = "http://www.w3.org/2000/svg";

function add(parent, tag, attributes = {}) {
  const node = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  parent.append(node);
  return node;
}

export function drawElectricalDevices(svg, scene, { append = false } = {}) {
  if (!append) svg.replaceChildren();
  for (const device of scene.devices) {
    const color = device.circuitColor ?? "#375d79";
    const group = add(svg, "g", {
      "data-id": device.id,
      "data-kind": device.kind,
      "data-group": device.group,
      "data-circuit": device.circuit ?? "",
    });
    if (device.fenceId) {
      add(group, "line", {
        x1: device.xMm, y1: device.yMm,
        x2: device.renderedXMm, y2: device.renderedYMm,
        stroke: color, "stroke-width": 12, "stroke-dasharray": "32 20",
      });
      add(group, "circle", {
        cx: device.xMm, cy: device.yMm, r: 30,
        fill: "white", stroke: color, "stroke-width": 12,
      });
    }
    const symbol = add(group, "g", {
      transform: `translate(${device.renderedXMm} ${device.renderedYMm}) rotate(${device.angleDeg})`,
    });
    add(symbol, "rect", {
      x: -device.widthMm / 2, y: -device.depthMm / 2,
      width: device.widthMm, height: device.depthMm,
      rx: Math.min(device.widthMm, device.depthMm) / 8,
      fill: "white", stroke: color, "stroke-width": 16,
    });
    add(symbol, "line", {
      x1: 0, y1: 0, x2: device.widthMm / 2 + 55, y2: 0,
      stroke: color, "stroke-width": 14,
    });
    if (device.count > 1) {
      const count = add(symbol, "text", {
        x: 0, y: 0, fill: color, "text-anchor": "middle",
        "dominant-baseline": "middle", "font-size": 65,
      });
      count.textContent = String(device.count);
    }
    add(group, "title").textContent = `${device.kind} · ${device.group} · ${device.circuit ?? "bez okruhu"}`;
  }
}
