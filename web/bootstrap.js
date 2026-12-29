import { startLintelsPilot } from "./pilot/lintels.js";
import { openVariantStorage } from "./storage/variants.js";
import { startProjects } from "./ui/projects/projects.js";

const startupStatus = document.querySelector("#startup-status");
const editorFallback = document.querySelector("#editor-fallback");

try {
  const wasm = await import("./wasm/browser.js");
  await wasm.default();
  startLintelsPilot(document.querySelector("#lintels-pilot"), wasm);
  startupStatus.hidden = true;
  const projects = document.querySelector("#projects");
  projects.hidden = false;
  void startProjects(projects, wasm.VariantProject, openVariantStorage, wasm.WallGesture, wasm.RouteDraft);
} catch (error) {
  console.error("Náhled překladů se nepodařilo spustit.", error);
  startupStatus.textContent = "Výpočet WebAssembly se nepodařilo načíst.";
  editorFallback.hidden = false;
}
