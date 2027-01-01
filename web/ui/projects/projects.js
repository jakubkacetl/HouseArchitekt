import { conflictState, createDraftStorage, variantDraft } from "../../storage/drafts.js";
import { downloadVariant, listRecoveries, saveVariantFile, watchRecoveries } from "../../storage/recovery.js";
import { startWalls } from "../walls/walls.js";
import { startOpenings } from "../openings/openings.js";
import { startLevels } from "../levels/levels.js";
import { startRooms } from "../rooms/rooms.js";
import { startStairs } from "../stairs/stairs.js";
import { startStructure } from "../structure/structure.js";
import { startCoupling } from "../lintels/coupling.js";
import { startExterior } from "../exterior/exterior.js";
import { startRoutes } from "../routes/routes.js";
import { startDrywall } from "../drywall/drywall.js";
import { startLayers } from "../layers/layers.js";
import { startElectrical } from "../electrical/electrical.js";
import { startPlumbing } from "../plumbing/plumbing.js";
import { startGas } from "../gas/gas.js";
import { startRadiators } from "../heating/radiators/radiators.js";
import { startUnderlay } from "../underlay/underlay.js";
import { startRouteRecords } from "../route_records/route_records.js";
import { startMaterialReport } from "../../downloads/csv/download.js";
import { startNetworkOverview } from "../network_overview/network_overview.js";
import { startBuilding3d } from "../../webgl/building/building.js";
import { startSection } from "../printing/section/section.js";
import { startPdfExport } from "../printing/export/export.js";

function projectName(json) {
  try {
    const name = JSON.parse(json)?.name;
    if (typeof name === "string") return name;
  } catch {
    // Vadný záznam zůstane v seznamu, aby jej bylo možné rozpoznat při otevření.
  }
  return "Nečitelná varianta";
}

export async function startProjects(root, VariantProject, openStorage, WallGesture, RouteDraft) {
  const controls = root.querySelector("#variant-controls");
  const saved = root.querySelector("#saved-variant");
  const openButton = root.querySelector("#open-variant");
  const createForm = root.querySelector("#create-variant");
  const newName = root.querySelector("#new-variant-name");
  const importFile = root.querySelector("#import-variant");
  const recoveryList = root.querySelector("#recovery-list");
  const recoverySelect = root.querySelector("#saved-recovery");
  const recoveryButton = root.querySelector("#open-recovery");
  const recoveryStatus = root.querySelector("#variant-recovery-status");
  const activePanel = root.querySelector("#active-variant");
  const renameForm = root.querySelector("#rename-variant");
  const nameInput = root.querySelector("#variant-name");
  const floors = root.querySelector("#variant-floor");
  const duplicateButton = root.querySelector("#duplicate-variant");
  const removeButton = root.querySelector("#remove-variant");
  const downloadButton = root.querySelector("#download-variant");
  const fallbackDownload = root.querySelector("#download-variant-fallback");
  const exportStatus = root.querySelector("#variant-export-status");
  const jsonPreview = root.querySelector("#variant-json-preview");
  const jsonText = root.querySelector("#variant-json-text");
  const status = root.querySelector("#variant-status");
  const saveStatus = root.querySelector("#variant-save-status");
  const retryButton = root.querySelector("#retry-variant");

  const drafts = new Map();
  let recoveries = new Map();
  let active = null;
  let editorDraft = null;
  let activeEditor = null;
  let switching = false;
  const { withStorage, persist, backUp } = createDraftStorage(openStorage, (draft) => {
    if (active === draft) renderSaveState();
  }, renderRecoveries);

  function withProject(json, action) {
    const project = VariantProject.open(json);
    try {
      action(project);
      return project.to_json();
    } finally {
      project.free();
    }
  }

  function validateJson(json) {
    if (typeof json !== "string") throw new Error("Záznam neobsahuje JSON projektu.");
    VariantProject.open(json).free();
  }

  function validateRecord(record) {
    if (!record) throw new Error("Záznam nebyl nalezen.");
    if (!Number.isSafeInteger(record.revision) || record.revision < 1) {
      throw new Error("Záznam má neplatnou revizi.");
    }
    validateJson(record.json);
  }

  function renderSaveState() {
    saveStatus.textContent = active?.saveState ?? "";
    retryButton.hidden = !active?.retry;
    removeButton.disabled = !active?.base;
  }

  function renderFloors(json) {
    const project = JSON.parse(json);
    floors.replaceChildren(...project.floors.map((floor) => new Option(floor.name, floor.id)));
    floors.value = project.active ?? project.floors[0]?.id ?? "";
  }

  function renderTools() {
    openings.render();
    walls.render();
    levels.render();
    rooms.render();
    stairs.render();
    structure.render();
    coupling.render();
    exterior.render();
    routes.render();
    drywall.render();
    layers.render();
    electrical.render();
    plumbing.render();
    gas.render();
    heating.render();
    underlay.render();
    routeRecords.render();
    materialReport.render();
    networkOverview.render();
    building3d.render();
    section.render();
  }

  function renderActive() {
    if (editorDraft !== active) {
      activeEditor?.free();
      activeEditor = active ? VariantProject.open(active.json) : null;
      editorDraft = active;
    }
    saved.replaceChildren(new Option("Vyberte variantu", ""));
    for (const draft of drafts.values()) {
      saved.add(new Option(projectName(draft.json), draft.id));
    }
    saved.value = active?.id ?? "";
    openButton.disabled = !saved.value || saved.value === active?.id;
    activePanel.hidden = !active;
    exportStatus.textContent = "";
    fallbackDownload.hidden = true;
    jsonPreview.open = false;
    jsonText.value = "";
    if (active) {
      nameInput.value = projectName(active.json);
      renderFloors(active.json);
    }
    renderSaveState();
    materialReport.reset();
    renderTools();
  }

  function renderRecoveries() {
    const selected = recoverySelect.value;
    try {
      recoveries = new Map(listRecoveries().map((entry) => [entry.key, entry]));
      recoveryStatus.textContent = "";
    } catch (error) {
      recoveries = new Map();
      recoveryStatus.textContent = `Lokální zálohy nelze načíst. ${error.message ?? error}`;
    }
    recoverySelect.replaceChildren(new Option("Vyberte lokální zálohu", ""));
    for (const { key, json } of recoveries.values()) {
      recoverySelect.add(new Option(projectName(json), key));
    }
    recoverySelect.value = recoveries.has(selected) ? selected : "";
    recoveryButton.disabled = !recoverySelect.value;
    recoveryList.hidden = !recoveries.size;
  }

  async function changeVariant(action) {
    walls.cancelAll();
    openings.cancelAll();
    levels.cancelAll();
    rooms.cancelAll();
    stairs.cancelAll();
    structure.cancelAll();
    coupling.cancelAll();
    exterior.cancelAll();
    drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); plumbing.cancelAll(); gas.cancelAll(); heating.cancelAll();
    switching = true;
    controls.disabled = activePanel.disabled = true;
    status.textContent = "";
    try {
      await action();
      switching = false;
      renderActive();
    } catch (error) {
      status.textContent = `Změna varianty se nepodařila. ${error.message ?? error}`;
    } finally {
      switching = false;
      controls.disabled = activePanel.disabled = false;
    }
  }

  async function open(id) {
    const previous = drafts.get(id);
    await previous.pending;
    if (previous.conflict || previous.base?.json !== previous.json) {
      active = previous;
      return;
    }
    let record;
    try {
      record = await withStorage((storage) => storage.read(id));
    } catch (error) {
      validateRecord(previous.base);
      active = previous;
      status.textContent = `Databázi nelze načíst. Otevřela se poslední známá verze. ${error.message ?? error}`;
      return;
    }
    validateRecord(record);
    const result = await withStorage((storage) => storage.activate(record));
    if (result.status === "conflict") throw new Error(conflictState);
    active = variantDraft(id, record.json, record);
    drafts.set(id, active);
  }

  async function create(json) {
    validateJson(json);
    active = variantDraft(crypto.randomUUID(), json);
    drafts.set(active.id, active);
    await persist(active);
  }

  function editActive(action) {
    status.textContent = "";
    try {
      action(activeEditor);
      const json = activeEditor.to_json();
      if (json !== active.json) {
        active.json = json;
        if (jsonPreview.open) jsonText.value = json;
        const option = Array.from(saved.options).find((option) => option.value === active.id);
        option.textContent = projectName(json);
        void persist(active);
      }
      nameInput.value = projectName(active.json);
      renderTools();
    } catch (error) {
      renderFloors(active.json);
      status.textContent = `Úpravu nelze provést. ${error.message ?? error}`;
    }
  }

  const editorContext = {
    getActive: () => !switching && active && activeEditor ? { json: active.json, editor: activeEditor } : null,
    getLayersScene: (preview = false) => layers.scene(preview),
    WallGesture,
    RouteDraft,
    onCommit: () => {
      const json = activeEditor.to_json();
      if (json !== active.json) {
        active.json = json;
        if (jsonPreview.open) jsonText.value = json;
        const option = Array.from(saved.options).find((item) => item.value === active.id);
        if (option) option.textContent = projectName(json);
        void persist(active);
      }
      nameInput.value = projectName(active.json);
      renderFloors(active.json);
      renderTools();
    },
  };
  const openings = startOpenings(root.querySelector("#openings"), editorContext);
  const walls = startWalls(root.querySelector("#walls"), editorContext);
  const levels = startLevels(root.querySelector("#levels"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const rooms = startRooms(root.querySelector("#rooms"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const stairs = startStairs(root.querySelector("#stairs"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const structure = startStructure(root.querySelector("#structure"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const coupling = startCoupling(root.querySelector("#coupling"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const exterior = startExterior(root.querySelector("#exterior"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const routes = startRoutes(root.querySelector("#routes"), {
    ...editorContext,
    getRouteView: () => ({ phase: layers.phase(), visible: layers.routeVisible(), systems: new Set(layers.visibleNetworkSystems()) }),
    onPreviewChange: () => layers.render(),
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); electrical.cancelAll(); gas.cancelAll(); },
  });
  const drywall = startDrywall(root.querySelector("#drywall"), {
    ...editorContext,
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const layers = startLayers(root.querySelector("#layers"), {
    ...editorContext,
    onVisibilityChange: () => {
      rooms.refreshVisibility(); structure.refreshVisibility();
      exterior.refreshVisibility(); drywall.refreshVisibility(); routes.refreshLegend(); networkOverview.render(); materialReport.render(); building3d.render(); section.render();
    },
  });
  const building3d = startBuilding3d(root.querySelector("#building-3d"), {
    getActive: editorContext.getActive,
    getOptions: () => ({ ...layers.request(), networkSystems: [...layers.networkSystems()] }),
  });
  const section = startSection(root.querySelector("#section-drawing"), {
    getActive: editorContext.getActive,
    getOptions: () => layers.request(),
  });
  startPdfExport(root.querySelector("#pdf-export"), {
    getActive: editorContext.getActive,
    getOptions: () => layers.request(),
  });
  const electrical = startElectrical(root.querySelector("#electrical"), {
    ...editorContext,
    getPhase: () => layers.phase(),
    getPlan: () => layers.plan,
    electricalVisible: () => layers.electricalVisible(),
    panBy: (dx, dy) => layers.panBy(dx, dy),
    onPreviewChange: preview => { layers.render(); routes.refreshLegend(preview); },
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); },
  });
  const plumbingRoot = root.querySelector("#plumbing");
  const plumbing = startPlumbing(plumbingRoot, {
    ...editorContext,
    getPhase: () => layers.phase(),
    onPreviewChange: preview => { layers.render(); routes.refreshLegend(preview); },
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); },
  });
  const gasRoot = root.querySelector("#gas");
  const gas = startGas(gasRoot, {
    ...editorContext,
    getPhase: () => layers.phase(),
    onPreviewChange: preview => { layers.render(); routes.refreshLegend(preview); },
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); plumbing.cancelAll(); },
  });
  const heatingRoot = root.querySelector("#heating");
  const heating = startRadiators(heatingRoot, {
    ...editorContext,
    getPhase: () => layers.phase(),
    getPlan: () => layers.plan,
    radiatorsVisible: () => layers.radiatorsVisible(),
    panBy: (dx, dy) => layers.panBy(dx, dy),
    onPreviewChange: preview => { layers.render(); routes.refreshLegend(preview); },
    cancelOthers: () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); plumbing.cancelAll(); gas.cancelAll(); },
  });
  const underlay = startUnderlay(root.querySelector("#underlay"), editorContext);
  const routeRecords = startRouteRecords(root.querySelector("#route-records"), editorContext);
  const networkOverview = startNetworkOverview(root.querySelector("#network-overview"), {
    getActive: editorContext.getActive, getPhase: () => layers.phase(),
    getLayerVisible: () => layers.routeVisible(), getVisibleSystems: () => layers.visibleNetworkSystems(),
    onFilterChange: () => {
      layers.setNetworkSystems(networkOverview.systems());
      routes.refreshLegend(); materialReport.render(); building3d.render();
    },
  });
  const materialReport = startMaterialReport(root.querySelector("#material-report"), {
    getActive: editorContext.getActive, getPhase: () => layers.phase(), getName: projectName,
    getSystems: () => layers.visibleNetworkSystems(),
  });
  for (const event of ["pointerdown", "focusin"]) {
    root.addEventListener(event, target => {
      if (!heatingRoot.contains(target.target)
        && !(heating.gestureActive() && layers.plan.contains(target.target))) heating.deactivate();
    }, true);
    heatingRoot.addEventListener(event, () => {
      walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll();
      structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll();
      routes.cancelAll(); electrical.cancelAll(); plumbing.cancelAll(); gas.cancelAll();
    }, true);
  }
  for (const event of ["pointerdown", "focusin"]) {
    root.addEventListener(event, target => {
      if (!gasRoot.contains(target.target)) gas.cancelAll();
    }, true);
    gasRoot.addEventListener(event, () => {
      walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll();
      structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll();
      routes.cancelAll(); electrical.cancelAll(); plumbing.cancelAll();
    }, true);
  }
  for (const event of ["pointerdown", "focusin"]) {
    root.addEventListener(event, target => {
      if (!plumbingRoot.contains(target.target)) plumbing.cancelAll();
    }, true);
    plumbingRoot.addEventListener(event, () => {
      walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll();
      structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll();
      routes.cancelAll(); electrical.cancelAll();
    }, true);
  }
  const openingsRoot = root.querySelector("#openings");
  for (const event of ["pointerdown", "focusin"]) {
    openingsRoot.addEventListener(event, () => { walls.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#walls").addEventListener(event, () => { openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#levels").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#rooms").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#stairs").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#structure").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#coupling").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#exterior").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#routes").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#drywall").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); routes.cancelAll(); electrical.cancelAll(); }, true);
    root.querySelector("#electrical").addEventListener(event, () => { walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); }, true);
  }

  try {
    const initial = await withStorage((storage) => storage.load());
    for (const record of initial.variants) {
      if (typeof record.id === "string" && record.id) {
        drafts.set(record.id, variantDraft(record.id, record.json, record));
      }
    }
    status.textContent = "";
    if (initial.activeId !== null) {
      try {
        const draft = drafts.get(initial.activeId);
        validateRecord(draft?.base);
        active = draft;
      } catch (error) {
        status.textContent = `Poslední variantu nelze otevřít. ${error.message ?? error}`;
      }
    }
    if (initial.damaged?.length) {
      const ids = initial.damaged.map(({ id }) => String(id)).join(", ");
      status.textContent += `${status.textContent ? " " : ""}Poškozené varianty (${ids}) zůstaly v databázi. Ostatní varianty lze otevřít. Pro obnovu použijte lokální zálohu nebo import JSON.`;
    }
  } catch (error) {
    status.textContent = `Databázi zkušebních variant nelze otevřít. ${error.message ?? error}`;
  }

  renderActive();
  renderRecoveries();
  watchRecoveries(renderRecoveries);
  controls.disabled = false;
  saved.addEventListener("change", () => {
    openButton.disabled = !saved.value || saved.value === active?.id;
  });
  openButton.addEventListener("click", () => void changeVariant(() => open(saved.value)));
  createForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void changeVariant(async () => {
      const project = VariantProject.from_reference();
      try {
        project.rename(newName.value);
        await create(project.to_json());
        createForm.reset();
      } finally {
        project.free();
      }
    });
  });
  importFile.addEventListener("change", () => {
    const file = importFile.files[0];
    importFile.value = "";
    if (file) void changeVariant(async () => create(await file.text()));
  });
  recoverySelect.addEventListener("change", () => {
    recoveryButton.disabled = !recoverySelect.value;
  });
  recoveryButton.addEventListener("click", () => {
    const recovery = recoveries.get(recoverySelect.value);
    if (!recovery) return;
    void changeVariant(() => create(recovery.json));
  });
  renameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    editActive((project) => project.rename(nameInput.value));
  });
  floors.addEventListener("change", () => {
    walls.cancelAll(); openings.cancelAll(); levels.cancelAll(); rooms.cancelAll(); stairs.cancelAll(); structure.cancelAll(); coupling.cancelAll(); exterior.cancelAll(); drywall.cancelAll(); routes.cancelAll(); electrical.cancelAll(); plumbing.cancelAll(); gas.cancelAll(); heating.cancelAll();
    editActive((project) => project.select_floor(floors.value));
  });
  duplicateButton.addEventListener("click", () => {
    void changeVariant(() => create(withProject(active.json, (project) => {
      project.rename(`${projectName(active.json)} (kopie)`);
    })));
  });
  removeButton.addEventListener("click", () => {
    const draft = active;
    if (!window.confirm(`Odstranit variantu „${projectName(draft.json)}“?`)) return;
    void changeVariant(async () => {
      await draft.pending;
      const result = await withStorage((storage) => storage.remove(draft.base));
      if (result.status === "conflict") {
        draft.conflict = true;
        backUp(draft, conflictState);
        return;
      }
      drafts.delete(draft.id);
      active = null;
    });
  });
  jsonPreview.addEventListener("toggle", () => {
    jsonText.value = jsonPreview.open ? active?.json ?? "" : "";
  });
  downloadButton.addEventListener("click", async () => {
    const draft = active;
    exportStatus.textContent = "";
    try {
      await saveVariantFile(draft.json, projectName(draft.json));
    } catch (error) {
      if (active !== draft) return;
      exportStatus.textContent = `Soubor nelze uložit. ${error.message ?? error} JSON můžete zkopírovat.`;
      fallbackDownload.hidden = false;
      jsonPreview.open = true;
    }
  });
  fallbackDownload.addEventListener("click", () => downloadVariant(active.json, projectName(active.json)));
  retryButton.addEventListener("click", () => void persist(active));
}
