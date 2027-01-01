// Nový PDF import používá přesně tu sadu PDF.js, která patří původnímu webu.
const base = new URL("../../vendor/pdf/", import.meta.url);

export async function importRaster(file, pageNumber = 1) {
  if (!file || file.size > 35_000_000) throw new Error("Vyber soubor do 35 MB.");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false });
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const pdfjs = await import(new URL("pdf.min.mjs", base).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", base).href;
    const source = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false,
      wasmUrl: new URL("wasm/", base).href, cMapUrl: new URL("cmaps/", base).href,
      cMapPacked: true, standardFontDataUrl: new URL("standard_fonts/", base).href,
    });
    try {
      const pdf = await source.promise;
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.numPages) {
        throw new Error(`PDF má ${pdf.numPages} stran.`);
      }
      const page = await pdf.getPage(pageNumber);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1800 / Math.max(size.width, size.height) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
    } finally { await source.destroy(); }
  } else {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Nepodporovaný obrázek.");
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally { bitmap.close(); }
  }
  for (const quality of [0.76, 0.58, 0.4, 0.25]) {
    const image = canvas.toDataURL("image/jpeg", quality);
    if (image.length <= 2_000_000) return { image, width: canvas.width, height: canvas.height };
  }
  throw new Error("Obrázek je příliš velký.");
}
