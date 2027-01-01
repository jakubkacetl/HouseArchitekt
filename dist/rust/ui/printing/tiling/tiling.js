// T36a: jediná odpověď pdf_tiled_sheet, jediná vykreslená předloha T35.
import { renderPdfPage, encodePdf } from "../export/export.js";

const pxPerMm = 3;

function sameRect(a, b) {
  return a && b && ["x", "y", "width", "height"].every(key => a[key] === b[key]);
}

function validate(set) {
  const { source, plan, pages } = set;
  if (source?.format !== "A2" || source.widthMm !== 594 || source.heightMm !== 420 ||
      !plan?.sourceId || !plan?.sourceRevision || !sameRect(plan.sourceMm, { x: 0, y: 0, width: 594, height: 420 }) ||
      plan.marginMm !== 8 || plan.overlapMm !== 10 || !Array.isArray(pages) ||
      pages.length !== plan.tiles?.length || pages.length !== plan.rows * plan.columns) {
    throw new Error("Neplatná sada děleného výkresu.");
  }
  for (const [index, page] of pages.entries()) {
    const tile = page.tile, expected = plan.tiles[index];
    if (!tile || tile.id !== expected?.id || tile.number !== index + 1 ||
        tile.row !== expected.row || tile.column !== expected.column ||
        !sameRect(tile.sourceMm, expected.sourceMm) || !sameRect(tile.contentMm, expected.contentMm) ||
        page.format !== "A4" || page.widthMm !== plan.pageWidthMm || page.heightMm !== plan.pageHeightMm ||
        ![210, 297].includes(page.widthMm) || ![210, 297].includes(page.heightMm) ||
        page.widthMm + page.heightMm !== 507) {
      throw new Error("Díly nepatří ke stejné předloze a revizi.");
    }
    const s = tile.sourceMm, d = tile.contentMm;
    if (s.width !== d.width || s.height !== d.height || d.x < plan.marginMm || d.y < plan.marginMm ||
        d.x + d.width > page.widthMm - plan.marginMm || d.y + d.height > page.heightMm - plan.marginMm ||
        s.x < 0 || s.y < 0 || s.x + s.width > source.widthMm || s.y + s.height > source.heightMm) {
      throw new Error("Výřez přesahuje list nebo tiskový okraj.");
    }
  }
}

function mark(ctx, x, y, vertical, tile) {
  ctx.beginPath();
  if (vertical) {
    ctx.moveTo(x, y - 2); ctx.lineTo(x, y);
    ctx.moveTo(x, tile.contentMm.y + tile.contentMm.height);
    ctx.lineTo(x, tile.contentMm.y + tile.contentMm.height + 2);
  } else {
    ctx.moveTo(x - 2, y); ctx.lineTo(x, y);
    ctx.moveTo(tile.contentMm.x + tile.contentMm.width, y);
    ctx.lineTo(tile.contentMm.x + tile.contentMm.width + 2, y);
  }
  ctx.stroke();
}

function tileCanvas(sourceCanvas, page, set) {
  const { plan } = set, { tile } = page, s = tile.sourceMm, d = tile.contentMm;
  const canvas = document.createElement("canvas");
  canvas.width = page.widthMm * pxPerMm;
  canvas.height = page.heightMm * pxPerMm;
  const ctx = canvas.getContext("2d");
  ctx.scale(pxPerMm, pxPerMm);
  ctx.fillStyle = "white"; ctx.fillRect(0, 0, page.widthMm, page.heightMm);
  // Rozměry zdroje i cíle jsou stejné v papírových mm; žádný fit ani další měřítko.
  ctx.drawImage(sourceCanvas, s.x * pxPerMm, s.y * pxPerMm, s.width * pxPerMm, s.height * pxPerMm,
    d.x, d.y, d.width, d.height);
  ctx.strokeStyle = "#293c37"; ctx.lineWidth = .25;
  const half = plan.overlapMm / 2;
  if (tile.column > 1) mark(ctx, d.x + half, d.y, true, tile);
  if (tile.column < plan.columns) mark(ctx, d.x + d.width - half, d.y, true, tile);
  if (tile.row > 1) mark(ctx, d.x, d.y + half, false, tile);
  if (tile.row < plan.rows) mark(ctx, d.x, d.y + d.height - half, false, tile);
  ctx.fillStyle = "#293c37"; ctx.textAlign = "center";
  ctx.font = "2.2mm sans-serif";
  ctx.fillText(`${set.source.title} · ${tile.number}/${set.pages.length} · R${tile.row} S${tile.column}`,
    page.widthMm / 2, page.heightMm - 5, page.widthMm - 2 * plan.marginMm);
  ctx.font = "1.8mm sans-serif";
  ctx.fillText(tile.id, page.widthMm / 2, page.heightMm - 2, page.widthMm - 2 * plan.marginMm);
  return canvas;
}

/** Přijme jeden neměnný výsledek pdf_tiled_sheet a vrátí PDF s fyzickými A4 MediaBoxy. */
export async function renderTiledPdf(tiledSet, metadata) {
  validate(tiledSet);
  const sourceCanvas = renderPdfPage(tiledSet.source, metadata);
  const images = [];
  try {
    for (const page of tiledSet.pages) {
      const canvas = tileCanvas(sourceCanvas, page, tiledSet);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .95));
      if (!blob) throw new Error("Obrázek dílu se nepodařilo připravit.");
      images.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: page.widthMm,
        height: page.heightMm, imageWidth: canvas.width, imageHeight: canvas.height });
      canvas.width = canvas.height = 0;
    }
    return encodePdf(images);
  } finally {
    sourceCanvas.width = sourceCanvas.height = 0;
  }
}
