// Čtecí preference zůstávají mimo v1 projekt a historii Editoru.
import { drawDrywall } from "../drywall/plan.js";
import { drawExterior } from "../exterior/plan.js";
import { drawElectricalDevices } from "../electrical/plan.js";
import { drawGasDevices } from "../gas/plan.js";
import { drawRadiators } from "../heating/radiators/plan.js";
import { drawUnderfloor } from "../heating/underfloor/plan.js";
const ns = "http://www.w3.org/2000/svg";
const groups = [
  ["rooms", "Místnosti"], ["beams", "Trámy"], ["lintels", "Překlady"],
  ["ceilingGrid", "Podhledy"], ["partitions", "SDK příčky"],
  ["chimneys", "Komíny"], ["fences", "Ploty"], ["gates", "Brány"],
  ["surfaces", "Venkovní plochy"], ["devices", "Uchycená zařízení"],
  ["routes", "Trasy instalací"],
  ["electrical", "Elektrozařízení"],
  ["gas", "Plyn"],
  ["radiators", "Radiátory"],
  ["underfloor", "Podlahové topení"],
];
const labelGroups = ["rooms", "beams", "lintels", "ceilingGrid", "outdoor", "routes"];

export function startLayers(root, { getActive, onVisibilityChange = () => {} }) {
  const phase = root.querySelector("#layers-phase");
  const switches = root.querySelector("#layers-switches");
  const svg = root.querySelector("#layers-plan");
  const underlayImages = new Map();
  const pan = { x: 0, y: 0 };
  const status = root.querySelector("#layers-status");
  const visibility = Object.fromEntries(groups.map(([key]) => [key, true]));
  let networkSystems = new Set(["electricity", "water", "drain", "gas", "radiator", "underfloor"]);
  const labels = Object.fromEntries(labelGroups.map(key => [key, true]));
  const legacy = [
    ["drywall-show-partitions", "partitions"], ["drywall-show-ceilings", "ceilingGrid"],
    ["exterior-show-fences", "fences"], ["exterior-show-gates", "gates"], ["exterior-show-devices", "devices"],
    ["exterior-show-surfaces", "surfaces"],
  ];
  const oldPhase = ["structure-phase-view", "drywall-phase", "exterior-phase"];
  const inputs = new Map();
  function syncLegacy() {
    for (const [id, key] of legacy) root.ownerDocument.getElementById(id).checked = visibility[key];
    const basis = ["before", "existing", "removed"].includes(phase.value) ? "before" : "after";
    root.ownerDocument.getElementById("room-phase").value = basis;
    for (const id of oldPhase) root.ownerDocument.getElementById(id).value = phase.value;
  }
  function changed() { syncLegacy(); render(); onVisibilityChange(); }
  for (const [key, title] of [...groups.map(([key, title]) => [key, title]),
    ...labelGroups.map(key => [`labels.${key}`, `Popisek · ${key}`])]) {
    const input = document.createElement("input");
    input.type = "checkbox"; input.checked = true;
    inputs.set(key, input);
    const label = document.createElement("label");
    label.append(input, ` ${title}`); switches.append(label);
    input.addEventListener("change", () => {
      if (key.startsWith("labels.")) labels[key.slice(7)] = input.checked;
      else visibility[key] = input.checked;
      changed();
    });
  }
  phase.addEventListener("change", changed);
  for (const [id, key] of legacy) root.ownerDocument.getElementById(id).addEventListener("change", event => {
    visibility[key] = event.currentTarget.checked;
    inputs.get(key).checked = visibility[key]; changed();
  });
  for (const id of oldPhase) root.ownerDocument.getElementById(id).addEventListener("change", event => {
    phase.value = event.currentTarget.value; changed();
  });
  root.ownerDocument.getElementById("room-phase").addEventListener("change", event => {
    phase.value = event.currentTarget.value; changed();
  });
  // Vlastnictví náhledu drží Editor. Stávající nástroje signalizují jeho
  // začátek a konec dostupností potvrzovacího tlačítka.
  const ownerPanel = root.closest("#active-variant");
  new MutationObserver(() => render()).observe(ownerPanel, {
    subtree: true, attributes: true, attributeFilter: ["disabled"],
  });

  function node(tag, attributes = {}, title = "") {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (title) {
      const caption = document.createElementNS(ns, "title");
      caption.textContent = title; element.append(caption);
    }
    svg.append(element);
    return element;
  }
  function line(a, b, kind, title = "") {
    node("line", { x1: a.x_mm, y1: a.y_mm, x2: b.x_mm, y2: b.y_mm, class: kind }, title);
  }
  function polygon(points, kind, title = "") {
    node("polygon", { points: points.map(p => `${p.x_mm},${p.y_mm}`).join(" "), class: kind }, title);
  }
  function draw(scene) {
    svg.replaceChildren();
    const all = [];
    const track = points => { all.push(...points); return points; };
    const active = getActive();
    if (active) {
      const project = JSON.parse(active.json);
      const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
      const u = floor?.underlay;
      if (u?.visible && typeof u.image === "string") {
        let image = underlayImages.get(u.image);
        if (!image) {
          image = new Image();
          image.onload = render;
          image.src = u.image;
          underlayImages.set(u.image, image);
          if (underlayImages.size > 8) underlayImages.delete(underlayImages.keys().next().value);
        }
        if (image.complete && image.naturalWidth) {
          const x = u.origin.x * 1000, y = u.origin.y * 1000;
          const width = image.naturalWidth * u.ratio * 1000;
          const height = image.naturalHeight * u.ratio * 1000;
          node("image", { x, y, width, height, opacity: u.opacity, href: u.image, class: "layers-underlay" });
          track([{ x_mm: x, y_mm: y }, { x_mm: x + width, y_mm: y + height }]);
        }
      }
    }
    for (const slice of scene.slices) {
      for (const room of slice.rooms?.rooms ?? []) polygon(track(room.outline), "layers-room", room.labels.join(" / "));
      for (const beam of slice.beams) for (const segment of beam.segments) {
        track([segment.a, segment.b]); line(segment.a, segment.b, "layers-beam", beam.id);
      }
      for (const lintel of slice.lintels) {
        track([lintel.a, lintel.b]); line(lintel.a, lintel.b, "layers-lintel", lintel.id);
      }
      if (slice.drywall) {
        for (const wall of slice.drywall.partitions) track([wall.a, wall.b]);
        for (const ceiling of slice.drywall.ceilings) track(ceiling.roomOutline);
        drawDrywall(svg, slice.drywall, [], { partitions: true, ceilings: true }, { append: true });
      }
      for (const label of slice.labels) {
        track([label.at]); node("text", { x: label.at.x_mm, y: label.at.y_mm, class: "layers-label" }, label.text).textContent = label.text;
      }
    }
    for (const chimney of scene.chimneys?.chimneys ?? []) polygon(track(chimney.outline), "layers-chimney", chimney.id);
    if (scene.exterior) {
      for (const fence of scene.exterior.fences) {
        track([fence.a, fence.b]);
        for (const device of fence.devices) track([device.rendered]);
      }
      for (const surface of scene.exterior.surfaces) track(surface.points);
      drawExterior(svg, scene.exterior, {
        ...scene.visibility,
        excludedDeviceIds: new Set([
          ...(scene.electrical?.devices ?? []).map(device => device.id),
          ...(scene.gas?.devices ?? []).map(device => device.id),
        ]),
      }, { append: true });
    }
    if (scene.electrical) {
      for (const device of scene.electrical.devices) track([{ x_mm: device.renderedXMm, y_mm: device.renderedYMm }]);
      drawElectricalDevices(svg, scene.electrical, { append: true });
    }
    if (scene.gas) {
      for (const device of scene.gas.devices) track([{ x_mm: device.renderedXMm, y_mm: device.renderedYMm }]);
      drawGasDevices(svg, scene.gas, { append: true });
    }
    if (scene.radiators) {
      for (const device of scene.radiators.devices) track([{ x_mm: device.xMm, y_mm: device.yMm }]);
      drawRadiators(svg, scene.radiators, { append: true });
    }
    if (scene.underfloor) {
      for (const zone of scene.underfloor.zones) {
        if (zone.a) track([{ x_mm: zone.a.xMm, y_mm: zone.a.yMm }]);
        if (zone.b) track([{ x_mm: zone.b.xMm, y_mm: zone.b.yMm }]);
        if (zone.layout?.outline) track(zone.layout.outline);
        for (const lead of zone.layout?.leadPaths ?? []) track(lead);
      }
      for (const manifold of scene.underfloor.manifolds ?? []) track([manifold.p]);
      drawUnderfloor(svg, scene.underfloor, { append: true });
    }
    for (const route of scene.routes?.routes ?? []) {
      if (!networkSystems.has(route.system)) continue;
      track(route.points);
      for (const segment of route.segments) {
        if (route.system === "gas") {
          const a = route.points[segment.startIndex], b = route.points[segment.endIndex];
          node("line", { x1: a.x_mm, y1: a.y_mm, x2: b.x_mm, y2: b.y_mm,
            stroke: scene.gas?.color ?? "#b58b00", "stroke-width": 35,
            "stroke-dasharray": (scene.gas?.routeDashes ?? [12, 4, 3, 4]).map(value => value * 10).join(" "),
          }, `${route.system} · ${route.id}`);
        } else if (route.system === "radiator") {
          const a = route.points[segment.startIndex], b = route.points[segment.endIndex];
          node("line", { x1: a.x_mm, y1: a.y_mm, x2: b.x_mm, y2: b.y_mm,
            stroke: route.kind === "return" ? scene.radiators?.returnColor ?? "#545d9d" : scene.radiators?.color ?? "#a44119",
            "stroke-width": 35,
            ...(route.kind === "return" ? { "stroke-dasharray": "80 30 20 30" } : {}),
          }, `${route.system} · ${route.id}`);
        } else {
          const a = route.points[segment.startIndex], b = route.points[segment.endIndex];
          node("line", { x1: a.x_mm, y1: a.y_mm, x2: b.x_mm, y2: b.y_mm,
            class: "layers-route", ...(route.color ? { style: `stroke: ${route.color}` } : {}) },
          `${route.code} · ${route.circuit ?? route.name} · ${route.id}`);
        }
      }
      if (labels.routes && route.points.length) {
        const at = route.labelPosition ?? route.points[Math.floor(route.points.length / 2)];
        track([at]);
        node("text", { x: at.x_mm, y: at.y_mm, class: "layers-label layers-route-label",
          ...(route.color ? { style: `fill: ${route.color}` } : {}) }, `${route.code} · ${route.circuit ?? route.name}`).textContent = route.code;
      }
    }
    for (const label of scene.exteriorLabels) {
      track([label.at]); node("text", { x: label.at.x_mm, y: label.at.y_mm, class: "layers-label" }, label.text).textContent = label.text;
    }
    if (all.length) {
      const xs = all.map(p => p.x_mm), ys = all.map(p => p.y_mm);
      const x = Math.min(...xs), y = Math.min(...ys);
      svg.setAttribute("viewBox", `${x - 300 - pan.x} ${y - 300 - pan.y} ${Math.max(1000, Math.max(...xs) - x + 600)} ${Math.max(1000, Math.max(...ys) - y + 600)}`);
    } else svg.setAttribute("viewBox", `${-pan.x} ${-pan.y} 6000 4000`);
  }
  function scene(preview = false) {
    const active = getActive();
    const project = JSON.parse(active.json);
    const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
    const options = JSON.stringify({ phaseView: phase.value, lintelNotes: false, ...visibility,
      ...Object.fromEntries(Object.entries(labels).map(([key, value]) => [`labels.${key}`, value])) });
    if (preview) return JSON.parse(active.editor.preview_layers_scene(floor.id, options));
    return JSON.parse(active.editor.layers_scene(floor.id, options));
  }
  function render() {
    const active = getActive();
    root.hidden = !active;
    if (!active) { svg.replaceChildren(); status.textContent = ""; return; }
    try {
      let value;
      try {
        value = scene(true);
      } catch {
        value = scene(false);
      }
      draw(value);
      status.textContent = "";
    } catch (error) {
      svg.replaceChildren(); status.textContent = `Půdorys vrstev nelze odvodit: ${error.message ?? error}`;
    }
  }
  function panBy(dx, dy) {
    pan.x += dx; pan.y += dy;
    const view = svg.viewBox.baseVal;
    svg.setAttribute("viewBox", `${view.x - dx} ${view.y - dy} ${view.width} ${view.height}`);
  }
  return { render, scene, plan: svg, panBy, phase: () => phase.value,
    request: () => ({ phaseView: phase.value, ...visibility }),
    setNetworkSystems(systems) { networkSystems = new Set(systems); render(); },
    networkSystems: () => networkSystems,
    visibleNetworkSystems: () => visibility.routes ? [...networkSystems].filter(system =>
      (system !== "electricity" || visibility.electrical) &&
      (system !== "gas" || visibility.gas) &&
      (system !== "radiator" || visibility.radiators) &&
      (system !== "underfloor" || visibility.underfloor)) : [],
    routeVisible: () => visibility.routes, electricalVisible: () => visibility.electrical,
    radiatorsVisible: () => visibility.radiators };
}
