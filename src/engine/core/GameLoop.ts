import { EngineRuntime } from "./EngineRuntime";

export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

const browserScheduler: FrameScheduler = {
  request: callback => requestAnimationFrame(callback),
  cancel: handle => cancelAnimationFrame(handle),
};

export interface GameLoopOptions {
  fixedDeltaSeconds?: number;
  maxFrameDeltaSeconds?: number;
  maxSubSteps?: number;
  scheduler?: FrameScheduler;
  onFrame?: (interpolationAlpha: number, elapsedSeconds: number) => void;
  onError?: (error: unknown) => void;
}

/** Fixed-step host loop for browser, desktop and native shells. */
export class GameLoop {
  private readonly fixedDelta: number;
  private readonly maxFrameDelta: number;
  private readonly maxSubSteps: number;
  private readonly scheduler: FrameScheduler;
  private readonly onFrame?: GameLoopOptions["onFrame"];
  private readonly onError?: GameLoopOptions["onError"];
  private frameHandle: number | null = null;
  private previousTime: number | null = null;
  private accumulator = 0;
  private active = false;
  private elapsed = 0;

  constructor(private readonly runtime: EngineRuntime, options: GameLoopOptions = {}) {
    this.fixedDelta = options.fixedDeltaSeconds ?? 1 / 60;
    this.maxFrameDelta = options.maxFrameDeltaSeconds ?? 0.25;
    this.maxSubSteps = options.maxSubSteps ?? 5;
    this.scheduler = options.scheduler ?? browserScheduler;
    this.onFrame = options.onFrame;
    this.onError = options.onError;
    if (!Number.isFinite(this.fixedDelta) || this.fixedDelta <= 0 ||
        !Number.isFinite(this.maxFrameDelta) || this.maxFrameDelta <= 0 ||
        !Number.isInteger(this.maxSubSteps) || this.maxSubSteps < 1) {
      throw new RangeError("Invalid GameLoop timing configuration");
    }
  }

  get isRunning(): boolean { return this.active; }
  get elapsedSeconds(): number { return this.elapsed; }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.previousTime = null;
    this.accumulator = 0;
    this.runtime.start();
    this.frameHandle = this.scheduler.request(this.tick);
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    if (this.frameHandle !== null) this.scheduler.cancel(this.frameHandle);
    this.frameHandle = null;
    this.previousTime = null;
    this.accumulator = 0;
    this.runtime.stop();
  }

  private tick = (timeMs: number): void => {
    if (!this.active) return;
    try {
      if (!Number.isFinite(timeMs)) throw new RangeError("Frame timestamp must be finite");
      if (this.previousTime === null) this.previousTime = timeMs;
      const frameDelta = Math.max(0, Math.min((timeMs - this.previousTime) / 1000, this.maxFrameDelta));
      this.previousTime = timeMs;
      this.accumulator += frameDelta;
      let steps = 0;
      while (this.accumulator + 1e-10 >= this.fixedDelta && steps < this.maxSubSteps) {
        this.runtime.update(this.fixedDelta);
        this.accumulator = Math.max(0, this.accumulator - this.fixedDelta);
        this.elapsed += this.fixedDelta;
        steps += 1;
      }
      if (steps === this.maxSubSteps && this.accumulator >= this.fixedDelta) this.accumulator %= this.fixedDelta;
      this.onFrame?.(this.accumulator / this.fixedDelta, this.elapsed);
    } catch (error) {
      this.stop();
      this.onError?.(error);
      return;
    }
    this.frameHandle = this.scheduler.request(this.tick);
  };
}
