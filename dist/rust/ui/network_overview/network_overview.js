// T30: jediný čtecí filtr pro legendu všech pater a T29 výkaz/CSV.
const professions = [
  ["electricity", "E · Elektro"], ["water", "V · Voda"],
  ["drain", "K · Kanalizace"], ["gas", "P · Plyn"],
  ["radiator", "T · Radiátory"], ["underfloor", "T · Podlahové topení"],
];
const node = (tag, text) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
};
export function startNetworkOverview(root, { getActive, getPhase, getLayerVisible, getVisibleSystems, onFilterChange = () => {} }) {
  const filters = root.querySelector("#network-overview-filters");
  const content = root.querySelector("#network-overview-content");
  const status = root.querySelector("#network-overview-status");
  const selected = new Set(professions.map(([system]) => system));
  for (const [system, title] of professions) {
    const label = node("label");
    const input = node("input"); input.type = "checkbox"; input.checked = true;
    input.addEventListener("change", () => {
      if (input.checked) selected.add(system); else selected.delete(system);
      render(); onFilterChange();
    });
    label.append(input, ` ${title}`); filters.append(label);
  }
  const systems = () => professions.map(([system]) => system).filter(system => selected.has(system));
  function render() {
    content.replaceChildren(); status.textContent = "";
    const active = getActive();
    if (!active) return;
    try {
      const result = JSON.parse(active.editor.network_overview(getPhase(), JSON.stringify(getVisibleSystems())));
      const { legend, summary } = result;
      if (!getLayerVisible()) {
        status.textContent = "Vrstva tras je skrytá; data varianty zůstávají uložená.";
        return;
      }
      const circuitSection = node("section");
      circuitSection.append(node("h3", "Elektroinstalační okruhy"));
      const circuitList = node("ul");
      for (const circuit of getVisibleSystems().includes("electricity") ? legend.circuits : []) {
        const item = node("li", `${circuit.name} · ${circuit.routeCount} tras · ${circuit.deviceCount} zařízení · ${circuit.floors.join(", ")}`);
        if (circuit.color) {
          const swatch = node("span"); swatch.className = "network-overview-swatch";
          swatch.style.backgroundColor = circuit.color; item.prepend(swatch);
        }
        circuitList.append(item);
      }
      if (!circuitList.childElementCount) circuitList.append(node("li", "Žádný viditelný okruh."));
      circuitSection.append(circuitList); content.append(circuitSection);
      for (const floor of legend.floors) {
        const section = node("section"); section.dataset.active = String(floor.active);
        section.append(node("h3", `${floor.name}${floor.active ? " · aktuální podlaží" : ""}`));
        const list = node("ul");
        for (const route of floor.routes) {
          const item = node("li"); item.dataset.routeKey = `${route.floorId}:${route.id}`;
          const badge = node("strong", route.code);
          if (route.color) badge.style.color = route.color;
          item.append(badge, ` · ${route.name || route.kind}${route.circuit ? ` · okruh ${route.circuit}` : ""}`);
          const detail = node("small", ` ${route.localMm == null ? "Místní délka neurčena" : `Místní ${Math.round(route.localMm)} mm`}${route.connectedMm == null ? " · celek neúplný" : ` · celek ${Math.round(route.connectedMm)} mm`}`);
          item.append(detail);
          for (const issue of route.issues) {
            const warning = node("small", ` · ${issue}`); warning.className = "network-overview-issue"; item.append(warning);
          }
          list.append(item);
        }
        if (!list.childElementCount) list.append(node("li", "Žádné trasy ve filtru."));
        section.append(list); content.append(section);
      }
      status.textContent = summary.complete ? "Výkaz vybraných profesí je úplný." : "Výkaz vybraných profesí je neúplný; důvody jsou ve výkazu.";
    } catch (error) { status.textContent = `Přehled nelze načíst. ${error.message ?? error}`; }
  }
  return { render, systems };
}
