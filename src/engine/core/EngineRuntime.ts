import { Scene } from "./Scene";
import { PhysicsWorld } from "../physics/PhysicsWorld";

/** Deterministic runtime entry point; platform hosts provide frame scheduling and rendering. */
export class EngineRuntime {
  private scenes = new Map<string, Scene>();
  private currentScene: Scene | null = null;
  private running = false;
  private elapsedSeconds = 0;
  readonly physics = new PhysicsWorld();

  get isRunning(): boolean { return this.running; }
  get activeScene(): Scene | null { return this.currentScene; }
  get elapsedTime(): number { return this.elapsedSeconds; }

  addScene(scene: Scene): Scene {
    if (this.scenes.has(scene.name)) {
      throw new Error(`Scene already registered: ${scene.name}`);
    }
    this.scenes.set(scene.name, scene);
    if (!this.currentScene) this.currentScene = scene;
    return scene;
  }

  loadScene(name: string): Scene {
    const scene = this.scenes.get(name);
    if (!scene) throw new Error(`Unknown scene: ${name}`);
    this.currentScene = scene;
    this.elapsedSeconds = 0;
    return scene;
  }

  start(): void { this.running = true; }
  stop(): void { this.running = false; }

  /** Called by a browser, desktop or native platform frame scheduler. */
  update(deltaSeconds: number): void {
    if (!this.running || !this.currentScene) return;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("deltaSeconds must be a finite, non-negative number");
    }
    const safeDelta = Math.min(deltaSeconds, 0.1);
    this.elapsedSeconds += safeDelta;
    this.currentScene.update(safeDelta);
    this.physics.step(this.currentScene, safeDelta);
  }
}
