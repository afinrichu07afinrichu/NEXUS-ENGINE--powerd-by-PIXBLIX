import { PlayerRuntime } from "../engine/runtime/PlayerRuntime";
import { validateProject } from "../scene";

const host = document.querySelector<HTMLElement>("#game");
const hud = document.querySelector<HTMLElement>("#hud");

function bindTouchControls(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach(button => {
    const key = button.dataset.key ?? "";
    const press = (event: PointerEvent) => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    };
    const release = (event: PointerEvent) => {
      event.preventDefault();
      window.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
}

async function start(): Promise<void> {
  if (!host) throw new Error("Player host element is missing.");
  const response = await fetch("./game/project.nexus.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Game project is missing. Export a .nexus.json project with the NEXUS Android export command.");
  const project: unknown = await response.json();
  if (!validateProject(project)) throw new Error("The exported game project is invalid or uses an unsupported format.");
  document.title = `${project.name} — Powered by Lumonexa`;
  if (hud) hud.textContent = `${project.name} · WASD / arrows move · Space jump · Esc exit`;
  bindTouchControls();
  const runtime = new PlayerRuntime(host, project, { onExit: () => runtime.dispose() });
  window.addEventListener("pagehide", () => runtime.dispose(), { once: true });
}

void start().catch(error => {
  if (hud) hud.textContent = error instanceof Error ? error.message : "Unable to start game.";
  console.error("NEXUS player startup failed:", error);
});
