export type Vec3 = [number, number, number];

export interface RuntimeBody {
  id: string;
  position: Vec3;
  velocity: Vec3;
  halfExtents: Vec3;
  mass: number;
  isStatic: boolean;
  grounded: boolean;
}

export interface RuntimeInput {
  moveX?: number;
  moveZ?: number;
  jump?: boolean;
}

export interface RuntimeConfig {
  gravity: number;
  fixedDelta: number;
  maxSubSteps: number;
  groundY: number;
}

export const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  gravity: 18,
  fixedDelta: 1 / 60,
  maxSubSteps: 5,
  groundY: 0,
};

export function createRuntimeBody(
  id: string,
  position: Vec3,
  halfExtents: Vec3 = [0.5, 0.5, 0.5],
  isStatic = false,
): RuntimeBody {
  if (!id.trim() || [...position, ...halfExtents].some(value => !Number.isFinite(value)) ||
      halfExtents.some(value => value <= 0)) {
    throw new Error("Invalid runtime body definition");
  }
  return { id, position: [...position], velocity: [0, 0, 0], halfExtents: [...halfExtents], mass: isStatic ? Infinity : 1, isStatic, grounded: false };
}

/** Fixed-step accumulator prevents physics from changing with display refresh rate. */
export class FixedStepClock {
  private accumulator = 0;
  constructor(readonly delta = 1 / 60, readonly maxSubSteps = 5) {
    if (!Number.isFinite(delta) || delta <= 0 || !Number.isInteger(maxSubSteps) || maxSubSteps < 1) {
      throw new Error("Invalid fixed-step clock configuration");
    }
  }
  advance(frameDelta: number, step: (delta: number) => void): number {
    if (!Number.isFinite(frameDelta) || frameDelta < 0) return 0;
    this.accumulator += Math.min(frameDelta, this.delta * this.maxSubSteps);
    let steps = 0;
    while (this.accumulator >= this.delta && steps < this.maxSubSteps) {
      step(this.delta);
      this.accumulator -= this.delta;
      steps += 1;
    }
    return steps;
  }
  reset(): void { this.accumulator = 0; }
}

function overlaps(a: RuntimeBody, b: RuntimeBody): boolean {
  return Math.abs(a.position[0] - b.position[0]) < a.halfExtents[0] + b.halfExtents[0] &&
    Math.abs(a.position[1] - b.position[1]) < a.halfExtents[1] + b.halfExtents[1] &&
    Math.abs(a.position[2] - b.position[2]) < a.halfExtents[2] + b.halfExtents[2];
}

/** Small deterministic AABB physics world for prototype gameplay and editor Play mode. */
export class GameRuntime {
  private readonly bodies = new Map<string, RuntimeBody>();
  readonly config: RuntimeConfig;
  constructor(config: Partial<RuntimeConfig> = {}) {
    this.config = { ...DEFAULT_RUNTIME_CONFIG, ...config };
    if (this.config.gravity < 0 || this.config.fixedDelta <= 0 || this.config.maxSubSteps < 1) {
      throw new Error("Invalid runtime configuration");
    }
  }
  addBody(body: RuntimeBody): void {
    if (this.bodies.has(body.id)) throw new Error(`Runtime body already exists: ${body.id}`);
    this.bodies.set(body.id, body);
  }
  removeBody(id: string): void { this.bodies.delete(id); }
  getBody(id: string): RuntimeBody | undefined { return this.bodies.get(id); }
  listBodies(): RuntimeBody[] { return [...this.bodies.values()]; }

  step(delta: number, input: RuntimeInput = {}): void {
    if (!Number.isFinite(delta) || delta <= 0 || delta > 0.1) throw new Error("Physics delta must be between 0 and 0.1 seconds");
    const actors = [...this.bodies.values()].filter(body => !body.isStatic);
    for (const body of actors) {
      const moveX = Math.max(-1, Math.min(1, input.moveX ?? 0));
      const moveZ = Math.max(-1, Math.min(1, input.moveZ ?? 0));
      const magnitude = Math.hypot(moveX, moveZ) || 1;
      body.velocity[0] = (moveX / magnitude) * 4.5;
      body.velocity[2] = (moveZ / magnitude) * 4.5;
      if (input.jump && body.grounded) {
        body.velocity[1] = 7;
        body.grounded = false;
      }
      body.velocity[1] -= this.config.gravity * delta;
      body.position[0] += body.velocity[0] * delta;
      body.position[1] += body.velocity[1] * delta;
      body.position[2] += body.velocity[2] * delta;
      body.grounded = false;
      const floor = this.config.groundY + body.halfExtents[1];
      if (body.position[1] <= floor) {
        body.position[1] = floor;
        body.velocity[1] = 0;
        body.grounded = true;
      }
      for (const obstacle of this.bodies.values()) {
        if (obstacle === body || !obstacle.isStatic || !overlaps(body, obstacle)) continue;
        const penetration = body.halfExtents[1] + obstacle.halfExtents[1] - Math.abs(body.position[1] - obstacle.position[1]);
        if (penetration > 0 && body.velocity[1] <= 0 && body.position[1] >= obstacle.position[1]) {
          body.position[1] += penetration;
          body.velocity[1] = 0;
          body.grounded = true;
        }
      }
    }
  }
}
