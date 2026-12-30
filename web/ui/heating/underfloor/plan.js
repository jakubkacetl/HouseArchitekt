// Pouhá SVG projekce odvozených Rust bodů řad, oblouků a délek.
const ns = "http://www.w3.org/2000/svg";
function add(parent, tag, attributes = {}) {
  const element = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  parent.append(element);
  return element;
}

export function drawUnderfloor(svg, scene, { append = false } = {}) {
  if (!append) svg.replaceChildren();
  for (const manifold of scene.manifolds ?? []) {
    const group = add(svg, "g", { "data-underfloor-manifold-id": manifold.id });
    add(group, "circle", { cx: manifold.p.xMm, cy: manifold.p.yMm, r: 90,
      fill: "#ffffff", stroke: scene.color, "stroke-width": 18 });
    add(group, "text", { x: manifold.p.xMm + 110, y: manifold.p.yMm + 35,
      fill: scene.color, "font-size": 110 }).textContent = manifold.name || "Rozdělovač";
    add(group, "title").textContent = `${manifold.name || manifold.id} · Z ${manifold.zMm} mm`;
  }
  for (const zone of scene.zones) {
    const group = add(svg, "g", { "data-underfloor-id": zone.id, "data-status": zone.status });
    const title = add(group, "title");
    title.textContent = zone.layout
      ? `${zone.name || zone.id} · ${zone.layout.areaM2} m² · ${zone.layout.circuits.length} smyček · ${zone.layout.rows} řad · v ploše ${zone.layout.inAreaMm.toFixed(3)} mm · s přívody ${zone.layout.totalMm.toFixed(3)} mm`
      : `${zone.name || zone.id} · ${zone.error ?? "Plochu nelze odvodit."}`;
    const polygon = points => points.length ? `M ${points.map(p => `${p.xMm} ${p.yMm}`).join(" L ")} Z` : "";
    if (zone.layout?.outline?.length) {
      add(group, "path", { d: polygon(zone.layout.outline), fill: "#25ab9416",
        stroke: scene.color, "stroke-width": 12 });
      for (const hole of zone.layout.exclusions ?? [])
        add(group, "path", { d: polygon(hole), fill: "#ffffff", stroke: "#a64422",
          "stroke-width": 12, "stroke-dasharray": "40 30" });
    } else if (zone.a && zone.b) add(group, "path", {
      d: `M ${zone.a.xMm} ${zone.a.yMm} H ${zone.b.xMm} V ${zone.b.yMm} H ${zone.a.xMm} Z`,
      fill: zone.status === "ok" ? "#25ab9416" : "#a6442216",
      stroke: zone.status === "ok" ? scene.color : "#a64422",
      "stroke-width": 12,
      ...(zone.status === "ok" ? {} : { "stroke-dasharray": "60 35" }),
    });
    for (const row of zone.layout?.rowGeometry ?? []) {
      add(group, "line", { x1: row.from.xMm, y1: row.from.yMm,
        x2: row.to.xMm, y2: row.to.yMm,
        stroke: scene.loopColors[row.loopIndex % scene.loopColors.length], "stroke-width": 12 });
    }
    for (const turn of zone.layout?.turns ?? []) {
      add(group, "path", {
        d: `M ${turn.from.xMm} ${turn.from.yMm} A ${turn.radiusMm} ${turn.radiusMm} 0 0 ${Number(turn.sweep)} ${turn.to.xMm} ${turn.to.yMm}`,
        fill: "none", stroke: scene.loopColors[turn.loopIndex % scene.loopColors.length],
        "stroke-width": 12,
      });
    }
    for (const path of zone.layout?.leadPaths ?? [])
      add(group, "path", { d: `M ${path.map(p => `${p.xMm} ${p.yMm}`).join(" L ")}`,
        fill: "none", stroke: scene.color, "stroke-width": 9, "stroke-dasharray": "35 25" });
    if (zone.status === "error" && zone.a) {
      add(group, "text", { x: zone.a.xMm, y: zone.a.yMm, fill: "#a64422",
        "font-size": 120 }).textContent = zone.error ?? "Neplatná topná plocha";
    }
  }
}
