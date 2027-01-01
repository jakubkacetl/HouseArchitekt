// Náhradní projekce čte stejné primitivy a stejnou kameru jako WebGL.
export function drawCanvas(canvas, triangles, networks, project, normal) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return false;
  const { width, height } = canvas;
  ctx.fillStyle = "#e8eff4"; ctx.fillRect(0, 0, width, height);
  const sorted = triangles.map(item => ({ ...item, projected: item.vertices.map(project) }))
    .sort((a, b) => a.projected.reduce((sum, p) => sum + p[2], 0) - b.projected.reduce((sum, p) => sum + p[2], 0));
  for (const item of sorted) {
    const light = normal(item.vertices);
    ctx.fillStyle = `rgb(${item.color.map(c => Math.round(Math.max(0, Math.min(1, c * light)) * 255)).join(",")})`;
    ctx.beginPath(); ctx.moveTo(item.projected[0][0], item.projected[0][1]);
    for (const p of item.projected.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.closePath(); ctx.fill();
  }
  ctx.lineWidth = Math.max(1, (window.devicePixelRatio || 1) * 1.5);
  for (const { a, b, color } of networks.lines) {
    ctx.strokeStyle = `rgb(${color.map(c => Math.round(c * 255)).join(",")})`;
    const start = project(a), end = project(b);
    ctx.beginPath(); ctx.moveTo(start[0], start[1]); ctx.lineTo(end[0], end[1]); ctx.stroke();
  }
  for (const { at, color } of networks.markers) {
    ctx.fillStyle = `rgb(${color.map(c => Math.round(c * 255)).join(",")})`;
    const point = project(at);
    ctx.beginPath(); ctx.arc(point[0], point[1], Math.max(3, (window.devicePixelRatio || 1) * 3), 0, Math.PI * 2); ctx.fill();
  }
  return true;
}
