export type PlayerAnimationState = "idle" | "run" | "jump" | "fall";

export interface PlayerMotionSample {
  horizontalSpeed: number;
  verticalVelocity: number;
  grounded: boolean;
}

export function resolvePlayerAnimationState(sample: PlayerMotionSample): PlayerAnimationState {
  if (![sample.horizontalSpeed, sample.verticalVelocity].every(Number.isFinite)) {
    throw new TypeError("Player motion values must be finite");
  }
  if (!sample.grounded) return sample.verticalVelocity > 0.15 ? "jump" : "fall";
  return sample.horizontalSpeed > 0.12 ? "run" : "idle";
}

export function getProceduralAnimationOffset(state: PlayerAnimationState, timeSeconds: number): number {
  if (!Number.isFinite(timeSeconds)) throw new TypeError("timeSeconds must be finite");
  if (state === "run") return Math.abs(Math.sin(timeSeconds * 11)) * 0.07;
  if (state === "idle") return Math.sin(timeSeconds * 2.2) * 0.018;
  if (state === "jump") return 0.035;
  return -0.025;
}

export function getThirdPersonCameraOffset(
  headingRadians: number,
  distance = 7,
  height = 4,
): [number, number, number] {
  if (![headingRadians, distance, height].every(Number.isFinite) || distance <= 0 || height < 0) {
    throw new RangeError("Invalid third-person camera parameters");
  }
  const offsetX = -Math.sin(headingRadians) * distance;
  const offsetZ = -Math.cos(headingRadians) * distance;
  return [
    Math.abs(offsetX) < Number.EPSILON ? 0 : offsetX,
    height,
    Math.abs(offsetZ) < Number.EPSILON ? 0 : offsetZ,
  ];
}

export function formatPlayerHud(
  projectName: string,
  position: [number, number, number],
  state: PlayerAnimationState,
  fps: number,
  diagnostics?: { drawCalls?: number; triangles?: number; geometries?: number; textures?: number; activeChunks?: number; estimatedTerrainGpuBytes?: number },
): string {
  if (!position.every(Number.isFinite) || !Number.isFinite(fps)) {
    throw new TypeError("HUD values must be finite");
  }
  const coordinates = position.map(value => value.toFixed(1)).join(", ");
  const main = `${projectName} · ${state.toUpperCase()} · XYZ ${coordinates} · ${Math.max(0, Math.round(fps))} FPS`;
  if (!diagnostics) return main;
  const values = Object.values(diagnostics);
  if (values.some(value => value !== undefined && (!Number.isSafeInteger(value) || value < 0))) {
    throw new TypeError("HUD diagnostics must be non-negative safe integers");
  }
  const mib = (diagnostics.estimatedTerrainGpuBytes ?? 0) / (1024 * 1024);
  return `${main}\\nGPU calls ${diagnostics.drawCalls ?? 0} · tris ${diagnostics.triangles ?? 0} · geometries ${diagnostics.geometries ?? 0} · textures ${diagnostics.textures ?? 0}\\nTerrain chunks ${diagnostics.activeChunks ?? 0} · estimated terrain buffers ${mib.toFixed(1)} MiB`;
}
