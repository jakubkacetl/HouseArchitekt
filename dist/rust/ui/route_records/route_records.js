import { importRaster } from "../underlay/import.js";

export function startRouteRecords(root, { getActive, onCommit }) {
  const form = root.querySelector("form");
  const select = form.elements.route;
  const preview = root.querySelector("img");
  const status = root.querySelector("[role=status]");
  function current() {
    const active = getActive();
    if (!active) return null;
    const project = JSON.parse(active.json);
    const floor = project.floors.find(item => item.id === project.active) ?? project.floors[0];
    return { active, floor, routes: floor?.installations?.filter(item => Array.isArray(item.points)) ?? [] };
  }
  function render() {
    const value = current();
    root.hidden = !value;
    if (!value) return;
    const selected = select.value;
    select.replaceChildren(new Option("Vyber trasu", ""), ...value.routes.map(route => new Option(`${route.name} · ${route.id}`, route.id)));
    select.value = value.routes.some(route => route.id === selected) ? selected : "";
    renderRecord();
  }
  function renderRecord() {
    const route = current()?.routes.find(item => item.id === select.value);
    const record = route?.record;
    form.elements.note.value = record?.note ?? "";
    form.elements.cornerDistance.value = record?.cornerDistance ?? "";
    form.elements.floorHeight.value = record?.floorHeight ?? "";
    form.elements.photo.value = "";
    form.elements.removePhoto.checked = false;
    preview.hidden = !record?.photo;
    preview.src = record?.photo ?? "";
    form.elements.removePhoto.disabled = !record?.photo;
    form.querySelector("button[type=submit]").disabled = !route;
  }
  select.addEventListener("change", renderRecord);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const value = current(), route = value?.routes.find(item => item.id === select.value);
    if (!route) return;
    status.textContent = "";
    try {
      const optional = key => form.elements[key].value.trim() === "" ? null : Number(form.elements[key].value);
      const cornerDistance = optional("cornerDistance"), floorHeight = optional("floorHeight");
      if ((cornerDistance !== null && (!Number.isFinite(cornerDistance) || cornerDistance < 0 || cornerDistance > 2000)) ||
          (floorHeight !== null && (!Number.isFinite(floorHeight) || floorHeight < -500 || floorHeight > 500))) throw new Error("Zkontroluj skutečné kóty.");
      let photo = form.elements.removePhoto.checked ? null : route.record?.photo ?? null;
      const file = form.elements.photo.files[0];
      if (file) photo = (await importRaster(file)).image;
      if (current()?.active !== value.active || current()?.floor.id !== value.floor.id || select.value !== route.id) return;
      const record = { ...(route.record ?? {}), note: form.elements.note.value.trim(), photo, cornerDistance, floorHeight };
      value.active.editor.set_route_record(value.floor.id, route.id, JSON.stringify(record));
      onCommit();
      status.textContent = "Skutečné provedení uloženo.";
    } catch (error) { status.textContent = error.message ?? String(error); }
  });
  return { render };
}
