// Samostatný čtecí náhled řezu ze stejného aktivního Editoru jako 3D.
const svgNS = "http://www.w3.org/2000/svg";

export function startSection(root, { getActive, getOptions }) {
  const axis = root.querySelector("#section-axis");
  const position = root.querySelector("#section-position");
  const scale = root.querySelector("#section-scale");
  const svg = root.querySelector("#section-geometry");
  const caption = root.querySelector("#section-caption");
  const labels = root.querySelector("#section-labels");
  const status = root.querySelector("#section-status");

  function render() {
    svg.replaceChildren(); labels.replaceChildren(); caption.textContent = "";
    const active = getActive();
    if (!active) { status.textContent = "Otevřete variantu pro zobrazení řezu."; return; }
    const percent = Number(position.value), denominator = Number(scale.value);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100 || !Number.isSafeInteger(denominator) || denominator < 1) {
      status.textContent = "Zadejte polohu 0–100 % a kladné celočíselné měřítko."; return;
    }
    try {
      const drawing = JSON.parse(active.editor.section_scene(JSON.stringify({
        axis: axis.value, positionPercent: percent, scaleDenominator: denominator, ...getOptions(),
      })));
      const points = drawing.segments.flatMap(item => [item.aMm, item.bMm]);
      if (!points.length) { status.textContent = "Řez v této poloze neprotíná viditelné konstrukce."; return; }
      const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const width = Math.max(100, maxX - minX), height = Math.max(100, maxZ - minZ);
      svg.setAttribute("viewBox", `${minX - width * .06} ${-maxZ - height * .06} ${width * 1.12} ${height * 1.12}`);
      for (const item of drawing.segments) {
        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", item.aMm[0]); line.setAttribute("y1", -item.aMm[1]);
        line.setAttribute("x2", item.bMm[0]); line.setAttribute("y2", -item.bMm[1]);
        line.setAttribute("class", `section-${item.kind}`);
        svg.append(line);
      }
      for (const label of drawing.labels) {
        const entry = document.createElement("li");
        entry.textContent = `${label.floorId} · ${label.text}`;
        labels.append(entry);
      }
      caption.textContent = `${drawing.name} · podél ${drawing.axis.toUpperCase()} · poloha ${Math.round(drawing.positionMm)} mm · ${drawing.scaleLabel} · na papíře ${drawing.paperWidthMm.toFixed(1)} × ${drawing.paperHeightMm.toFixed(1)} mm`;
      status.textContent = "";
    } catch (error) {
      status.textContent = String(error);
    }
  }
  for (const control of [axis, position, scale]) control.addEventListener("change", render);
  return { render };
}
