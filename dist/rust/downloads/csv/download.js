// T29: read-only výkaz a CSV ze stejného výsledku jediné potvrzené varianty.
import { renderMaterialReport } from "../../ui/reports/material.js";

function saveCsv(csv, name) {
  const fileName = `${name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")} - materiál.csv`;
  const file = new File([csv], fileName, { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function startMaterialReport(root, { getActive, getPhase, getName, getSystems }) {
  const show = root.querySelector("#material-show");
  const download = root.querySelector("#material-download");
  const content = root.querySelector("#material-content");
  const status = root.querySelector("#material-status");
  let visible = false;

  function read() {
    const active = getActive();
    if (!active) throw new Error("Není otevřena varianta.");
    const result = JSON.parse(active.editor.network_overview(getPhase(), JSON.stringify(getSystems())));
    renderMaterialReport(content, result);
    status.textContent = "";
    return { result, name: getName(active.json) };
  }
  function refresh() {
    try { return read(); }
    catch (error) {
      content.replaceChildren();
      status.textContent = `Výkaz nelze načíst. ${error.message ?? error}`;
      return null;
    }
  }
  show.addEventListener("click", () => { visible = true; refresh(); });
  download.addEventListener("click", () => {
    visible = true;
    const current = refresh();
    if (!current) return;
    try { saveCsv(current.result.csv, current.name); }
    catch (error) { status.textContent = `CSV nelze stáhnout. ${error.message ?? error}`; }
  });
  return {
    render() {
      const active = getActive();
      show.disabled = download.disabled = !active;
      if (visible && active) refresh();
      else if (!active) content.replaceChildren();
    },
    reset() { visible = false; content.replaceChildren(); status.textContent = ""; },
  };
}
