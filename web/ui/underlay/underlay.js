import { importRaster } from "./import.js";

export function startUnderlay(root, { getActive, onCommit }) {
  const form = root.querySelector("form");
  const file = form.elements.image;
  const status = root.querySelector("[role=status]");
  const preview = root.querySelector("img");
  let loaded = null;

  function current() {
    const active = getActive();
    if (!active) return null;
    const project = JSON.parse(active.json);
    const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
    return { active, floor, underlay: floor?.underlay ?? null };
  }
  function render() {
    const value = current();
    root.hidden = !value;
    if (!value) return;
    const u = value.underlay;
    form.elements.originX.value = u?.origin?.x ?? 0;
    form.elements.originY.value = u?.origin?.y ?? 0;
    form.elements.ratio.value = u?.ratio ?? 0.025;
    form.elements.opacity.value = u ? Math.round(u.opacity * 100) : 45;
    form.elements.visible.checked = u?.visible ?? true;
    form.elements.locked.checked = u?.locked ?? false;
    preview.hidden = !u;
    preview.src = u?.image ?? ""; // Obnova uloženého rastru nikdy nevolá import PDF.
    root.querySelector("#underlay-remove").disabled = !u;
  }
  function save(u) {
    const value = current();
    if (!value) return;
    value.active.editor.set_underlay(value.floor.id, JSON.stringify(u));
    onCommit();
    status.textContent = "Podklad uložen.";
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const source = current();
    if (!source) return;
    status.textContent = "";
    try {
      let image = source.underlay?.image;
      if (file.files[0]) {
        const result = await importRaster(file.files[0], Number(form.elements.page.value));
        if (current()?.active !== source.active || current()?.floor.id !== source.floor.id) return;
        image = result.image;
        loaded = result;
      }
      if (!image) throw new Error("Vyber obrázek nebo PDF.");
      const number = name => Number(form.elements[name].value);
      const origin = { x: number("originX"), y: number("originY") };
      const ratio = number("ratio"), opacity = number("opacity") / 100;
      if (![origin.x, origin.y, ratio, opacity].every(Number.isFinite) || ratio < 0.000001 || ratio > 100 || opacity < 0.05 || opacity > 1) {
        throw new Error("Zkontroluj polohu, měřítko a krytí.");
      }
      save({ ...(source.underlay ?? {}), image, origin, ratio, opacity,
        visible: form.elements.visible.checked, locked: form.elements.locked.checked });
      file.value = "";
    } catch (error) { status.textContent = error.message ?? String(error); }
  });
  root.querySelector("#underlay-remove").addEventListener("click", () => {
    try { save(null); } catch (error) { status.textContent = error.message ?? String(error); }
  });
  root.querySelector("#underlay-calibrate").addEventListener("click", () => {
    try {
      const source = current();
      if (!source?.underlay || source.underlay.locked) throw new Error("Podklad odemkni.");
      const number = name => Number(form.elements[name].value);
      const a = { x: number("pointAx"), y: number("pointAy") };
      const b = { x: number("pointBx"), y: number("pointBy") };
      const span = Math.hypot(b.x - a.x, b.y - a.y);
      const real = number("realDistance");
      if (!Number.isFinite(span) || span < 0.001 || !Number.isFinite(real) || real < 0.001 || real > 2000) throw new Error("Zadej dva různé body a skutečnou vzdálenost v metrech.");
      const factor = real / span;
      const u = source.underlay;
      save({ ...u, ratio: u.ratio * factor,
        origin: { ...u.origin, x: a.x + (u.origin.x - a.x) * factor, y: a.y + (u.origin.y - a.y) * factor } });
      render();
    } catch (error) { status.textContent = error.message ?? String(error); }
  });
  return { render };
}
