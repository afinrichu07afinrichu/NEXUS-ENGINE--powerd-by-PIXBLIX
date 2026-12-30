import { describe, expect, it } from "vitest";
import {
  formatPlayerHud,
  getProceduralAnimationOffset,
  getThirdPersonCameraOffset,
  resolvePlayerAnimationState,
} from "./PlayerPresentation";

describe("PlayerPresentation", () => {
  it("resolves idle, run, jump and fall states", () => {
    expect(resolvePlayerAnimationState({ horizontalSpeed: 0, verticalVelocity: 0, grounded: true })).toBe("idle");
    expect(resolvePlayerAnimationState({ horizontalSpeed: 2, verticalVelocity: 0, grounded: true })).toBe("run");
    expect(resolvePlayerAnimationState({ horizontalSpeed: 0, verticalVelocity: 2, grounded: false })).toBe("jump");
    expect(resolvePlayerAnimationState({ horizontalSpeed: 0, verticalVelocity: -2, grounded: false })).toBe("fall");
  });

  it("returns bounded procedural motion offsets", () => {
    expect(getProceduralAnimationOffset("run", 0.2)).toBeGreaterThanOrEqual(0);
    expect(getProceduralAnimationOffset("run", 0.2)).toBeLessThanOrEqual(0.07);
    expect(getProceduralAnimationOffset("idle", 1)).toBeLessThanOrEqual(0.018);
  });

  it("places third-person camera behind the player heading", () => {
    expect(getThirdPersonCameraOffset(0)).toEqual([0, 4, -7]);
    expect(getThirdPersonCameraOffset(Math.PI / 2)[0]).toBeCloseTo(-7);
  });

  it("formats a live HUD line", () => {
    expect(formatPlayerHud("GIN1", [1, 2, 3], "run", 59.6)).toBe("GIN1 · RUN · XYZ 1.0, 2.0, 3.0 · 60 FPS");
  });

  it("formats renderer and terrain streaming diagnostics", () => {
    expect(formatPlayerHud("GIN1", [0, 0, 0], "idle", 60, {
      drawCalls: 12, triangles: 4096, geometries: 8, textures: 2,
      activeChunks: 25, estimatedTerrainGpuBytes: 2 * 1024 * 1024,
    })).toContain("Terrain chunks 25 · estimated terrain buffers 2.0 MiB");
  });

  it("rejects invalid diagnostics", () => {
    expect(() => formatPlayerHud("GIN1", [0, 0, 0], "idle", 60, { activeChunks: -1 })).toThrow();
  });

  it("rejects invalid camera and motion values", () => {
    expect(() => resolvePlayerAnimationState({ horizontalSpeed: NaN, verticalVelocity: 0, grounded: true })).toThrow();
    expect(() => getThirdPersonCameraOffset(0, 0, 3)).toThrow();
    expect(() => formatPlayerHud("GIN1", [0, Infinity, 0], "idle", 60)).toThrow();
  });
});
