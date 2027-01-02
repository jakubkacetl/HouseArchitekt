// Jednotlivé listy T35. Všechny souřadnice kresby jsou již mm papíru z Rustu.
const pxPerMm = 3;
const ptPerMm = 72 / 25.4;

function pdf(jpegs) {
  const encoder = new TextEncoder(), chunks = [], offsets = [], pages = [];
  let length = 0, next = 3;
  const append = part => { const bytes = typeof part === "string" ? encoder.encode(part) : part; chunks.push(bytes); length += bytes.length; };
  const object = (id, ...parts) => { offsets[id] = length; append(`${id} 0 obj\n`); parts.forEach(append); append("\nendobj\n"); };
  append("%PDF-1.4\n"); append(new Uint8Array([37, 226, 227, 207, 211, 10]));
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  for (const { bytes, width, height, imageWidth, imageHeight } of jpegs) {
    const id = next; next += 3; pages.push(id);
    const w = width * ptPerMm, h = height * ptPerMm;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Drawing ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`, bytes, "\nendstream");
    const stream = `q\n${w} 0 0 ${h} 0 0 cm\n/Drawing Do\nQ\n`;
    object(id + 2, `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}endstream`);
  }
  object(2, `<< /Type /Pages /Kids [${pages.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  const start = length;
  append(`xref\n0 ${next}\n0000000000 65535 f \n`);
  for (let id = 1; id < next; id++) append(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  append(`trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}

function wrap(ctx, text, maxWidth) {
  const rows = [], words = String(text).split(/\s+/);
  let row = "";
  for (let word of words) {
    if (!word) continue;
    while (ctx.measureText(word).width > maxWidth) {
      let i = 1;
      while (i < word.length && ctx.measureText(word.slice(0, i + 1)).width <= maxWidth) i++;
      if (row) { rows.push(row); row = ""; }
      rows.push(word.slice(0, i)); word = word.slice(i);
    }
    if (!word) continue;
    const next = row ? `${row} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && row) { rows.push(row); row = word; } else row = next;
  }
  if (row) rows.push(row);
  return rows;
}

function draw(page, metadata) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(page.widthMm * pxPerMm);
  canvas.height = Math.ceil(page.heightMm * pxPerMm);
  const ctx = canvas.getContext("2d");
  ctx.scale(pxPerMm, pxPerMm);
  ctx.fillStyle = "white"; ctx.fillRect(0, 0, page.widthMm, page.heightMm);
  const sidebar = page.legend ? 100 : 0;
  const artRight = page.widthMm - 12 - sidebar - (sidebar ? 8 : 0);
  const artBottom = page.heightMm - 64;
  ctx.save(); ctx.beginPath(); ctx.rect(9, 9, artRight - 9, artBottom - 9); ctx.clip();
  for (const line of page.lines) {
    ctx.strokeStyle = line.color; ctx.lineWidth = line.widthMm;
    ctx.beginPath(); ctx.moveTo(...line.a); ctx.lineTo(...line.b); ctx.stroke();
  }
  const occupied = [];
  // Uloženou pozici okruhu zkus nejprve; ostatní značky hledají volné místo.
  for (const label of [...page.labels].sort((a, b) => Number(b.pinned) - Number(a.pinned))) {
    ctx.font = "2.8mm sans-serif";
    const rows = wrap(ctx, label.text, 48);
    if (!rows.length) continue;
    const w = Math.max(...rows.map(row => ctx.measureText(row).width)) + 3;
    const h = rows.length * 3.5 + 2;
    const choices = label.pinned ? [[-w / 2, -h / 2], [3, -h - 2], [-w - 3, -h - 2], [3, 3], [-w - 3, 3]] : [[3, -h - 2], [-w - 3, -h - 2], [3, 3], [-w - 3, 3], [0, -h - 5], [0, 6]];
    let chosen;
    const free = (x, y) => !occupied.some(box => x < box.x + box.w + 1 && x + w + 1 > box.x && y < box.y + box.h + 1 && y + h + 1 > box.y);
    for (const [dx, dy] of choices) {
      const x = Math.max(10, Math.min(artRight - w - 1, label.at[0] + dx));
      const y = Math.max(10, Math.min(artBottom - h - 1, label.at[1] + dy));
      if (free(x, y)) { chosen = { x, y, w, h }; break; }
    }
    if (!chosen) {
      for (let y = 10; y + h < artBottom && !chosen; y += 4) {
        for (let x = 10; x + w < artRight; x += 4) {
          if (free(x, y)) { chosen = { x, y, w, h }; break; }
        }
      }
    }
    if (!chosen) throw new Error("Popisky se nevejdou bez překryvu na jediný list.");
    occupied.push(chosen);
    ctx.fillStyle = "#fff"; ctx.fillRect(chosen.x, chosen.y, w, h);
    ctx.strokeStyle = "#d8e2de"; ctx.lineWidth = .15; ctx.strokeRect(chosen.x, chosen.y, w, h);
    ctx.fillStyle = label.color;
    rows.forEach((row, i) => ctx.fillText(row, chosen.x + 1.5, chosen.y + 3.2 + i * 3.5));
  }
  ctx.restore();
  ctx.strokeStyle = "#344b45"; ctx.lineWidth = .25;
  ctx.strokeRect(8, 8, page.widthMm - 16, page.heightMm - 16);
  if (page.legend) {
    const x = artRight + 5, max = page.widthMm - x - 13;
    let y = 15;
    ctx.fillStyle = "#344b45"; ctx.font = "bold 4mm sans-serif"; ctx.fillText("Legenda profesí", x, y); y += 7;
    ctx.font = "2.8mm sans-serif";
    for (const floor of page.legend.network.floors) {
      if (!floor.routes.length) continue;
      ctx.font = "bold 3mm sans-serif"; ctx.fillText(floor.name, x, y); y += 5;
      ctx.font = "2.8mm sans-serif";
      for (const route of floor.routes) {
        ctx.fillStyle = route.color || "#344b45";
        for (const row of wrap(ctx, `${route.code} ${route.name}${route.circuit ? ` · ${route.circuit}` : ""}`, max)) {
          if (y + 3.5 > artBottom) throw new Error("Legenda se nevejde na list; zvolte menší měřítko nebo méně tras.");
          ctx.fillText(row, x, y); y += 3.6;
        }
      }
      y += 2;
    }
    if (page.legend.network.circuits.length) {
      ctx.font = "bold 3mm sans-serif"; ctx.fillText("Okruhy", x, y); y += 5;
      ctx.font = "2.8mm sans-serif";
      for (const circuit of page.legend.network.circuits) {
        ctx.fillStyle = circuit.color || "#344b45";
        for (const row of wrap(ctx, circuit.name, max)) {
          if (y + 3.5 > artBottom) throw new Error("Okruhy se nevejdou do legendy.");
          ctx.fillText(row, x, y); y += 3.6;
        }
      }
    }
    ctx.fillStyle = "#344b45";
    for (const symbol of page.legend.symbols) {
      if (y + 4 > artBottom) throw new Error("Značky se nevejdou do legendy.");
      ctx.fillText(`${symbol.system} · ${symbol.kind}`, x, y); y += 4;
    }
  }
  // Popisové pole vpravo dole; text se zalamuje do vyhrazeného prostoru.
  const bx = Math.max(12, page.widthMm - 192), by = page.heightMm - 60, bw = page.widthMm - bx - 12;
  ctx.strokeStyle = "#344b45"; ctx.strokeRect(bx, by, bw, 48);
  ctx.fillStyle = "#344b45"; ctx.font = "bold 4mm sans-serif";
  ctx.fillText(page.title, bx + 3, by + 6, bw - 6);
  ctx.font = "2.8mm sans-serif";
  ctx.fillText(`${metadata.name} · ${metadata.site}`, bx + 3, by + 12, bw - 6);
  ctx.fillText(`Měřítko 1 : ${page.scaleDenominator} · ${page.format} · tisk 100 %`, bx + 3, by + 17, bw - 6);
  ctx.fillText(`Verze: ${metadata.version || "—"} · ${metadata.date}`, bx + 3, by + 22, bw - 6);
  ctx.fillText(`Zpracoval: ${metadata.author || "—"}`, bx + 3, by + 27, bw - 6);
  const note = wrap(ctx, `Poznámka: ${metadata.note || "—"}`, bw - 6);
  if (note.length > 4) throw new Error("Poznámka se nevejde do popisového pole.");
  note.forEach((row, i) => ctx.fillText(row, bx + 3, by + 33 + i * 3.4));
  return canvas;
}

// T36a kreslí jedinou hotovou T35 předlohu před vyříznutím celé sady.
export { draw as renderPdfPage, pdf as encodePdf };

export function startPdfExport(root, { getActive, getOptions }) {
  const form = root.querySelector("form"), status = root.querySelector("[role=status]");
  const kind = form.elements.namedItem("kind"), tileField = form.querySelector("[data-tile-sheet]");
  const tileSelect = form.elements.namedItem("tileSheet");
  function refreshTileSheets() {
    const tiled = kind.value === "tiles";
    tileField.hidden = !tiled; tileSelect.disabled = !tiled;
    if (!tiled) return;
    const selected = tileSelect.value;
    const active = getActive();
    const floors = active ? JSON.parse(active.editor.to_json()).floors || [] : [];
    const names = ["Půdorys", "Konstrukce", "Profese"];
    tileSelect.replaceChildren(...floors.flatMap((floor, floorIndex) =>
      names.map((name, kindIndex) => new Option(`${floor.name} · ${name}`, String(floorIndex * 3 + kindIndex)))));
    if ([...tileSelect.options].some(option => option.value === selected)) tileSelect.value = selected;
  }
  kind.addEventListener("change", refreshTileSheets);
  tileSelect.addEventListener("focus", refreshTileSheets);
  refreshTileSheets();
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const active = getActive();
    if (!active) { status.textContent = "Nejprve otevřete variantu."; return; }
    const button = form.querySelector("button[type=submit]"); button.disabled = true;
    status.textContent = "Připravuji jednotlivé listy PDF…";
    try {
      const data = new FormData(form), denominator = Number(data.get("scale"));
      if (!Number.isSafeInteger(denominator) || denominator < 1) throw new Error("Měřítko musí být kladné celé číslo.");
      const snapshot = active.editor.to_json();
      if (data.get("kind") === "tiles") {
        const selectedSheet = data.get("tileSheet");
        const sheetIndex = Number(selectedSheet);
        const floors = JSON.parse(snapshot).floors || [];
        if (selectedSheet === null || selectedSheet === "" || !Number.isSafeInteger(sheetIndex) ||
            sheetIndex < 0 || sheetIndex >= floors.length * 3)
          throw new Error("Vyberte jeden platný list k dělení.");
        const metadata = { name: JSON.parse(snapshot).name || "Projekt", site: String(data.get("site")).trim(), author: String(data.get("author")).trim(), version: String(data.get("version")).trim(), note: String(data.get("note")).trim(), date: new Date().toLocaleDateString("cs-CZ") };
        const tiled = JSON.parse(active.editor.pdf_tiled_sheet(JSON.stringify({ ...getOptions(), scaleDenominator: denominator }), sheetIndex));
        if (getActive()?.editor !== active.editor || active.editor.to_json() !== snapshot)
          throw new Error("Projekt se během exportu změnil.");
        const { renderTiledPdf } = await import("../tiling/tiling.js");
        const blob = await renderTiledPdf(tiled, metadata);
        if (getActive()?.editor !== active.editor || active.editor.to_json() !== snapshot)
          throw new Error("Projekt se během exportu změnil.");
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a"); link.href = url;
        link.download = `${metadata.name.replace(/[^\p{L}\p{N}._-]+/gu, "-")}-dily-${sheetIndex + 1}.pdf`;
        link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
        status.textContent = `PDF připraveno: ${tiled.pages.length} dílů A4 z jednoho listu. Tiskněte ve skutečné velikosti (100 %).`;
        return;
      }
      const section = data.get("kind") === "section" ? {
        ...getOptions(),
        axis: root.ownerDocument.querySelector("#section-axis").value,
        positionPercent: Number(root.ownerDocument.querySelector("#section-position").value),
      } : null;
      const pages = JSON.parse(active.editor.pdf_pages(JSON.stringify({ ...getOptions(), scaleDenominator: denominator, ...(section ? { section } : {}) })));
      if (active.editor.to_json() !== snapshot) throw new Error("Projekt se během exportu změnil.");
      const metadata = { name: JSON.parse(snapshot).name || "Projekt", site: String(data.get("site")).trim(), author: String(data.get("author")).trim(), version: String(data.get("version")).trim(), note: String(data.get("note")).trim(), date: new Date().toLocaleDateString("cs-CZ") };
      const images = [];
      for (const page of pages) {
        const canvas = draw(page, metadata);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .95));
        if (!blob) throw new Error("Obrázek listu se nepodařilo připravit.");
        images.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: page.widthMm, height: page.heightMm, imageWidth: canvas.width, imageHeight: canvas.height });
        canvas.width = canvas.height = 0;
      }
      if (active.editor.to_json() !== snapshot) throw new Error("Projekt se během exportu změnil.");
      const url = URL.createObjectURL(pdf(images));
      const link = document.createElement("a"); link.href = url;
      link.download = `${metadata.name.replace(/[^\p{L}\p{N}._-]+/gu, "-")}-${section ? "rez" : "listy"}.pdf`;
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = `PDF připraveno: ${pages.length} ${pages.length === 1 ? "list" : "listů"}. Tiskněte ve skutečné velikosti (100 %).`;
    } catch (error) { status.textContent = `PDF se nepodařilo připravit: ${error instanceof Error ? error.message : String(error)}`; }
    finally { button.disabled = false; }
  });
}
