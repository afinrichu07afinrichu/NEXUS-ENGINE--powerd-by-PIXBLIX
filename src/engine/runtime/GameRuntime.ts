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
  return {
    id,
    position: [...position],
    velocity: [0, 0, 0],
    halfExtents: [...halfExtents],
    mass: isStatic ? Infinity : 1,
    isStatic,
    grounded: false,
  };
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

  reset(): void {
    this.accumulator = 0;
  }
}

function overlapsAxis(a: RuntimeBody, b: RuntimeBody, axis: 0 | 1 | 2): boolean {
  return Math.abs(a.position[axis] - b.position[axis]) <
    a.halfExtents[axis] + b.halfExtents[axis];
}

function overlapsOtherAxes(
  a: RuntimeBody,
  b: RuntimeBody,
  axis: 0 | 1 | 2,
): boolean {
  const otherAxes = ([0, 1, 2] as const).filter(value => value !== axis);
  return otherAxes.every(value => overlapsAxis(a, b, value));
}

/** Swept horizontal AABB check prevents fast actors passing through thin walls. */
function resolveSweptHorizontal(
  body: RuntimeBody,
  obstacle: RuntimeBody,
  axis: 0 | 2,
  previous: number,
): boolean {
  if (!overlapsOtherAxes(body, obstacle, axis)) return false;
  const half = body.halfExtents[axis];
  const obstacleMin = obstacle.position[axis] - obstacle.halfExtents[axis];
  const obstacleMax = obstacle.position[axis] + obstacle.halfExtents[axis];
  const current = body.position[axis];
  const movingPositive = current > previous;
  const movingNegative = current < previous;

  if (movingPositive && previous + half <= obstacleMin && current + half >= obstacleMin) {
    body.position[axis] = obstacleMin - half;
    return true;
  }
  if (movingNegative && previous - half >= obstacleMax && current - half <= obstacleMax) {
    body.position[axis] = obstacleMax + half;
    return true;
  }
  return false;
}

/**
 * Deterministic AABB character-physics foundation.
 * Resolves static obstacles independently on X, Z and Y to support walls,
 * floors/platforms and ceilings. This is not a general rigid-body solver.
 */
export class GameRuntime {
  private readonly bodies = new Map<string, RuntimeBody>();
  readonly config: RuntimeConfig;

  constructor(config: Partial<RuntimeConfig> = {}) {
    this.config = { ...DEFAULT_RUNTIME_CONFIG, ...config };
    if (!Number.isFinite(this.config.gravity) || this.config.gravity < 0 ||
        !Number.isFinite(this.config.fixedDelta) || this.config.fixedDelta <= 0 ||
        !Number.isInteger(this.config.maxSubSteps) || this.config.maxSubSteps < 1 ||
        !Number.isFinite(this.config.groundY)) {
      throw new Error("Invalid runtime configuration");
    }
  }

  addBody(body: RuntimeBody): void {
    if (this.bodies.has(body.id)) throw new Error(`Runtime body already exists: ${body.id}`);
    this.bodies.set(body.id, body);
  }

  removeBody(id: string): void {
    this.bodies.delete(id);
  }

  getBody(id: string): RuntimeBody | undefined {
    return this.bodies.get(id);
  }

  listBodies(): RuntimeBody[] {
    return [...this.bodies.values()];
  }

  step(delta: number, input: RuntimeInput = {}): void {
    if (!Number.isFinite(delta) || delta <= 0 || delta > 0.1) {
      throw new Error("Physics delta must be between 0 and 0.1 seconds");
    }

    const rawMoveX = input.moveX ?? 0;
    const rawMoveZ = input.moveZ ?? 0;
    const moveX = Number.isFinite(rawMoveX) ? Math.max(-1, Math.min(1, rawMoveX)) : 0;
    const moveZ = Number.isFinite(rawMoveZ) ? Math.max(-1, Math.min(1, rawMoveZ)) : 0;
    const magnitude = Math.hypot(moveX, moveZ) || 1;
    const obstacles = [...this.bodies.values()].filter(body => body.isStatic);

    for (const body of this.bodies.values()) {
      if (body.isStatic) continue;

      body.velocity[0] = (moveX / magnitude) * 4.5;
      body.velocity[2] = (moveZ / magnitude) * 4.5;
      if (input.jump && body.grounded) {
        body.velocity[1] = 7;
        body.grounded = false;
      }

      // Resolve horizontal movement against static walls before vertical motion.
      const previousX = body.position[0];
      body.position[0] += body.velocity[0] * delta;
      if (body.velocity[0] !== 0) {
        for (const obstacle of obstacles) {
          if (resolveSweptHorizontal(body, obstacle, 0, previousX)) {
            body.velocity[0] = 0;
            break;
          }
        }
      }

      const previousZ = body.position[2];
      body.position[2] += body.velocity[2] * delta;
      if (body.velocity[2] !== 0) {
        for (const obstacle of obstacles) {
          if (resolveSweptHorizontal(body, obstacle, 2, previousZ)) {
            body.velocity[2] = 0;
            break;
          }
        }
      }

      const previousY = body.position[1];
      body.velocity[1] -= this.config.gravity * delta;
      body.position[1] += body.velocity[1] * delta;
      body.grounded = false;

      const groundTop = this.config.groundY;
      if (body.velocity[1] <= 0 && previousY - body.halfExtents[1] >= groundTop - 1e-6 &&
          body.position[1] - body.halfExtents[1] <= groundTop) {
        body.position[1] = groundTop + body.halfExtents[1];
        body.velocity[1] = 0;
        body.grounded = true;
      } else if (body.position[1] - body.halfExtents[1] < groundTop) {
        body.position[1] = groundTop + body.halfExtents[1];
        body.velocity[1] = 0;
        body.grounded = true;
      }

      for (const obstacle of obstacles) {
        if (!overlapsOtherAxes(body, obstacle, 1)) continue;
        const obstacleBottom = obstacle.position[1] - obstacle.halfExtents[1];
        const obstacleTop = obstacle.position[1] + obstacle.halfExtents[1];
        const bodyBottomBefore = previousY - body.halfExtents[1];
        const bodyTopBefore = previousY + body.halfExtents[1];
        const bodyBottomNow = body.position[1] - body.halfExtents[1];
        const bodyTopNow = body.position[1] + body.halfExtents[1];

        if (body.velocity[1] <= 0 && bodyBottomBefore >= obstacleTop - 1e-6 &&
            bodyBottomNow <= obstacleTop) {
          body.position[1] = obstacleTop + body.halfExtents[1];
          body.velocity[1] = 0;
          body.grounded = true;
        } else if (body.velocity[1] > 0 && bodyTopBefore <= obstacleBottom + 1e-6 &&
            bodyTopNow >= obstacleBottom) {
          body.position[1] = obstacleBottom - body.halfExtents[1];
          body.velocity[1] = 0;
        }
      }

    }
  }
}
