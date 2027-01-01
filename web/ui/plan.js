// Jediný převod mezi klientskými pixely, souřadnicemi SVG a pracovními mm.
export function planTransform(svg, view) {
  const { width, height } = svg.viewBox.baseVal;
  const x = p => width / 2 + view.panX + (p.x_mm - view.centerX) * view.scale;
  const y = p => height / 2 + view.panY + (p.y_mm - view.centerY) * view.scale;
  function pointer(event) {
    const matrix = svg.getScreenCTM();
    const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const pixels = Math.hypot(matrix.a, matrix.b);
    return {
      x: local.x, y: local.y, pixelsPerUnit: pixels, pixelsPerMm: pixels * view.scale,
      x_mm: view.centerX + (local.x - width / 2 - view.panX) / view.scale,
      y_mm: view.centerY + (local.y - height / 2 - view.panY) / view.scale
    };
  }
  return { x, y, pointer };
}
