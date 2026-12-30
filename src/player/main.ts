import { PlayerRuntime } from "../engine/runtime/PlayerRuntime";
import { validateProject, type NexusProject } from "../scene";

const host = document.querySelector<HTMLElement>("#game");
const status = document.querySelector<HTMLElement>("#status");

async function boot(): Promise<void> {
  if (!host || !status) throw new Error("Game player page is missing its host elements.");
  const response = await fetch("./player-project.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Game project file could not be loaded.");
  const project: unknown = await response.json();
  if (!validateProject(project)) throw new Error("This exported project file is invalid or unsupported.");
  status.textContent = (project as NexusProject).name;
  new PlayerRuntime(host, project as NexusProject, {
    onError: message => { status.textContent = message; },
  });
  window.setTimeout(() => status.remove(), 3500);
}

void boot().catch(error => {
  if (status) status.textContent = error instanceof Error ? error.message : "Game failed to start.";
  console.error("NEXUS exported game startup failed:", error);
});
