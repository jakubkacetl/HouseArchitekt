function entryFor(record) {
  let name = "Nečitelná varianta";
  try {
    const project = JSON.parse(record.json);
    if (typeof project.name === "string") name = project.name;
  } catch {
    // Záznam zůstane v seznamu a při otevření se zobrazí chyba dekodéru.
  }
  return { record, name, saveState: "Uloženo v prohlížeči." };
}

export async function startProjects(root, VariantProject, openStorage) {
  const controls = root.querySelector("#variant-controls");
  const saved = root.querySelector("#saved-variant");
  const openButton = root.querySelector("#open-variant");
  const createForm = root.querySelector("#create-variant");
  const newName = root.querySelector("#new-variant-name");
  const activePanel = root.querySelector("#active-variant");
  const renameForm = root.querySelector("#rename-variant");
  const nameInput = root.querySelector("#variant-name");
  const floors = root.querySelector("#variant-floor");
  const duplicateButton = root.querySelector("#duplicate-variant");
  const removeButton = root.querySelector("#remove-variant");
  const status = root.querySelector("#variant-status");
  const saveStatus = root.querySelector("#variant-save-status");
  const retryButton = root.querySelector("#retry-variant");

  let storage;
  let entries = new Map();
  let activeId = null;

  function withProject(json, action) {
    const project = json === undefined ? VariantProject.from_reference() : VariantProject.open(json);
    try {
      action?.(project);
      return project.to_json();
    } finally {
      project.free();
    }
  }

  function renderSaveState() {
    const entry = entries.get(activeId);
    saveStatus.textContent = entry?.saveState ?? "";
    retryButton.hidden = !entry?.failed;
  }

  function renderActive() {
    const entry = entries.get(activeId);
    saved.replaceChildren(new Option("Vyberte variantu", ""));
    for (const { record, name } of entries.values()) {
      saved.add(new Option(name, record.id));
    }
    saved.value = activeId ?? "";
    openButton.disabled = !saved.value || saved.value === activeId;
    activePanel.hidden = !entry;
    if (entry) {
      const project = JSON.parse(entry.record.json);
      nameInput.value = project.name;
      floors.replaceChildren(...project.floors.map((floor) => new Option(floor.name, floor.id)));
      floors.value = project.active ?? project.floors[0]?.id ?? "";
    }
    renderSaveState();
  }

  function validateOpening(entry) {
    if (!Number.isSafeInteger(entry.record.revision) || entry.record.revision < 1) {
      throw new Error("Záznam má neplatnou revizi.");
    }
    withProject(entry.record.json);
  }

  async function changeVariant(action) {
    controls.disabled = activePanel.disabled = true;
    status.textContent = "";
    try {
      await action();
      renderActive();
    } catch (error) {
      status.textContent = `Změna varianty se nepodařila. ${error.message ?? error}`;
    } finally {
      controls.disabled = activePanel.disabled = false;
    }
  }

  async function create(name, template) {
    const json = withProject(template, (project) => project.rename(name));
    const entry = entryFor({ id: crypto.randomUUID(), revision: 1, json });
    await storage.create(entry.record);
    entries.set(entry.record.id, entry);
    activeId = entry.record.id;
  }

  async function persist(entry) {
    const { record } = entry;
    entry.saveState = "Ukládám variantu…";
    entry.failed = false;
    renderSaveState();
    try {
      if (!await storage.save(record)) throw new Error("Revizi nelze zapsat.");
      entry.saveState = "Uloženo v prohlížeči.";
    } catch (error) {
      entry.saveState = `Uložení selhalo. ${error.message ?? error}`;
      entry.failed = true;
    }
    if (activeId === record.id && entries.get(record.id)?.record.revision === record.revision) {
      renderSaveState();
    }
  }

  function editActive(action) {
    const current = entries.get(activeId);
    status.textContent = "";
    try {
      const json = withProject(current.record.json, action);
      if (json !== current.record.json) {
        const revision = current.record.revision + 1;
        if (!Number.isSafeInteger(revision)) throw new Error("Byl dosažen limit revizí varianty.");
        const entry = entryFor({ id: activeId, revision, json });
        entries.set(activeId, entry);
        const option = Array.from(saved.options).find((option) => option.value === activeId);
        option.textContent = entry.name;
        void persist(entry);
      }
      return true;
    } catch (error) {
      const project = JSON.parse(current.record.json);
      floors.value = project.active ?? project.floors[0]?.id ?? "";
      status.textContent = `Úpravu nelze provést. ${error.message ?? error}`;
      return false;
    }
  }

  try {
    storage = await openStorage();
    const initial = await storage.load();
    entries = new Map(initial.variants.map((record) => [record.id, entryFor(record)]));
    status.textContent = "";
    if (initial.activeId !== null) {
      try {
        const entry = entries.get(initial.activeId);
        if (!entry) throw new Error("Záznam nebyl nalezen.");
        validateOpening(entry);
        activeId = initial.activeId;
      } catch (error) {
        status.textContent = `Poslední variantu nelze otevřít. ${error.message ?? error}`;
      }
    }
  } catch (error) {
    status.textContent = `Úložiště zkušebních variant nelze otevřít. ${error.message ?? error}`;
    return;
  }

  renderActive();
  controls.disabled = false;
  saved.addEventListener("change", () => {
    openButton.disabled = !saved.value || saved.value === activeId;
  });
  openButton.addEventListener("click", () => {
    const id = saved.value;
    void changeVariant(async () => {
      validateOpening(entries.get(id));
      if (!await storage.activate(id)) throw new Error("Záznam nebyl nalezen.");
      activeId = id;
    });
  });
  createForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void changeVariant(async () => {
      await create(newName.value);
      createForm.reset();
    });
  });
  renameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (editActive((project) => project.rename(nameInput.value))) {
      nameInput.value = entries.get(activeId).name;
    }
  });
  floors.addEventListener("change", () => {
    editActive((project) => project.select_floor(floors.value));
  });
  duplicateButton.addEventListener("click", () => {
    const entry = entries.get(activeId);
    void changeVariant(() => create(`${entry.name} (kopie)`, entry.record.json));
  });
  removeButton.addEventListener("click", () => {
    const id = activeId;
    if (!window.confirm(`Odstranit variantu „${entries.get(id).name}“?`)) return;
    void changeVariant(async () => {
      await storage.remove(id);
      entries.delete(id);
      activeId = null;
    });
  });
  retryButton.addEventListener("click", () => void persist(entries.get(activeId)));
}
