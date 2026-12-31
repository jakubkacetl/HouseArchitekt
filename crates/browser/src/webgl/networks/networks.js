// Projekce čtecích prostorových bodů. Délky a vazby vlastní Rust T23/T27.
const colors = {
  electricity: [0.88, 0.66, 0.13], water: [0.12, 0.49, 0.78],
  drain: [0.49, 0.39, 0.31], gas: [0.78, 0.65, 0.08],
  radiator: [0.72, 0.30, 0.15], underfloor: [0.12, 0.60, 0.48],
};
const xyz = point => [point.xMm, point.yMm, point.zMm];

function arcPoints(turn, z) {
  const a = turn.from, b = turn.to;
  const dx = b.xMm - a.xMm, dy = b.yMm - a.yMm;
  const chord = Math.hypot(dx, dy);
  if (!chord || !turn.radiusMm) return [[a.xMm, a.yMm, z], [b.xMm, b.yMm, z]];
  const radius = Math.max(turn.radiusMm, chord / 2);
  const offset = Math.sqrt(Math.max(0, radius * radius - chord * chord / 4));
  const side = turn.sweep ? 1 : -1;
  const cx = (a.xMm + b.xMm) / 2 - dy / chord * offset * side;
  const cy = (a.yMm + b.yMm) / 2 + dx / chord * offset * side;
  const start = Math.atan2(a.yMm - cy, a.xMm - cx);
  const end = Math.atan2(b.yMm - cy, b.xMm - cx);
  let sweep = end - start;
  if (side > 0 && sweep < 0) sweep += Math.PI * 2;
  if (side < 0 && sweep > 0) sweep -= Math.PI * 2;
  const steps = Math.max(4, Math.ceil(Math.abs(sweep) * 8));
  return Array.from({ length: steps + 1 }, (_, i) => [
    cx + radius * Math.cos(start + sweep * i / steps),
    cy + radius * Math.sin(start + sweep * i / steps), z,
  ]);
}

function boxEdges(device) {
  const { widthMm: w, depthMm: d, heightMm: h, angleRad: angle } = device;
  if (!(w > 0 && d > 0 && h > 0)) return [];
  const { xMm: x, yMm: y, zMm: z } = device.at;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const points = [];
  for (const zz of [0, h]) for (const yy of [-d / 2, d / 2]) for (const xx of [-w / 2, w / 2])
    points.push([x + xx * ca - yy * sa, y + xx * sa + yy * ca, z + zz]);
  return [[0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7],
    [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => [points[a], points[b]]);
}

export function networkPrimitives(networks) {
  const lines = [], markers = [];
  const addPath = (points, color) => {
    for (let i = 1; i < points.length; i++) lines.push({ a: points[i - 1], b: points[i], color });
  };
  for (const route of networks?.routes ?? []) addPath(route.points.map(xyz), colors[route.system] ?? colors.electricity);
  for (const passage of networks?.passages ?? []) addPath(passage.points.map(xyz), colors[passage.system] ?? colors.electricity);
  for (const device of networks?.devices ?? []) {
    const color = colors[device.system] ?? colors.electricity;
    markers.push({ at: xyz(device.at), color });
    for (const [a, b] of boxEdges(device)) lines.push({ a, b, color });
  }
  for (const floor of networks?.loops ?? []) for (const zone of floor.zones) {
    if (!zone.layout) continue;
    const color = colors.underfloor, z = zone.zMm;
    for (const row of zone.layout.rowGeometry) addPath([
      [row.from.xMm, row.from.yMm, z], [row.to.xMm, row.to.yMm, z],
    ], color);
    for (const turn of zone.layout.turns) addPath(arcPoints(turn, z), color);
    for (const path of zone.layout.leadPaths) {
      const points = path.map(point => [point.xMm, point.yMm, z]);
      if (zone.manifoldZMm != null && points.length)
        points.push([points.at(-1)[0], points.at(-1)[1], zone.manifoldZMm]);
      addPath(points, color);
    }
  }
  return { lines, markers };
}
