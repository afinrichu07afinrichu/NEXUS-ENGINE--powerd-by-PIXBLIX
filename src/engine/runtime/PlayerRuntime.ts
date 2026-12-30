import * as THREE from "three";
import type { NexusProject } from "../../scene";
import { FixedStepClock, GameRuntime, createRuntimeBody } from "./GameRuntime";
import { createPlayerProjectDefinition } from "./PlayerProject";
import { executeProjectScripts } from "../scripting/ProjectScriptRunner";
import { TerrainChunkRenderer } from "./TerrainRenderer";
import { createGin1TerrainChunk, sampleGin1TerrainHeight, type Gin1TerrainMesh } from "./Gin1TerrainAdapter";
import {
  formatPlayerHud,
  getProceduralAnimationOffset,
  getThirdPersonCameraOffset,
  resolvePlayerAnimationState,
  type PlayerAnimationState,
} from "./PlayerPresentation";

export interface PlayerRuntimeOptions {
  onExit?: () => void;
  pixelRatioLimit?: number;
  hudElement?: HTMLElement | null;
  cameraDistance?: number;
  cameraHeight?: number;
  terrainChunkSize?: number;
  terrainLoadRadius?: number;
  terrainUnloadRadius?: number;
  terrainMaxChunks?: number;
  /** Supplies authored GIN1 terrain-mesh.mjs output for each requested world chunk. */
  terrainMeshProvider?: (chunkX: number, chunkZ: number, chunkSize: number) => Gin1TerrainMesh | null;
}

const DEFAULT_TERRAIN_CHUNK_SIZE = 128;

function terrainSeed(chunkX: number, chunkZ: number): number {
  let value = Math.imul(chunkX, 73856093) ^ Math.imul(chunkZ, 19349663) ^ 0x51f15e;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return (value ^ (value >>> 16)) >>> 0;
}

/** Standalone Three.js player used by exported game builds (not the editor viewport). */
export class PlayerRuntime {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly physics: GameRuntime;
  private readonly clock = new FixedStepClock();
  private readonly controls = new Set<string>();
  private readonly meshes = new Map<string, THREE.Mesh>();
  private readonly terrain: TerrainChunkRenderer;
  private readonly terrainNodes = new Map<string, THREE.LOD>();
  private readonly authoredTerrain = new Map<string, { mesh: Gin1TerrainMesh; origin: [number, number, number] }>();
  private readonly terrainMeshProvider?: PlayerRuntimeOptions["terrainMeshProvider"];
  private readonly terrainChunkSize: number;
  private readonly playerId: string | null;
  private readonly onExit?: () => void;
  private readonly hud: HTMLElement | null;
  private readonly projectName: string;
  private readonly cameraDistance: number;
  private readonly cameraHeight: number;
  private frame = 0;
  private previousTime = 0;
  private lastHudUpdate = 0;
  private smoothedFps = 0;
  private headingRadians = 0;
  private animationState: PlayerAnimationState = "idle";
  private jumpQueued = false;
  private disposed = false;

  constructor(private readonly host: HTMLElement, project: NexusProject, options: PlayerRuntimeOptions = {}) {
    const definition = createPlayerProjectDefinition(project);
    this.playerId = definition.playerId;
    this.onExit = options.onExit;
    this.hud = options.hudElement === undefined ? document.querySelector<HTMLElement>("#hud") : options.hudElement;
    this.projectName = definition.name;
    this.cameraDistance = options.cameraDistance ?? 7;
    this.cameraHeight = options.cameraHeight ?? 4;
    this.terrainChunkSize = options.terrainChunkSize ?? DEFAULT_TERRAIN_CHUNK_SIZE;
    this.terrainMeshProvider = options.terrainMeshProvider;
    this.terrain = new TerrainChunkRenderer({
      maxChunks: options.terrainMaxChunks ?? 49,
      loadRadius: options.terrainLoadRadius ?? 2,
      unloadRadius: options.terrainUnloadRadius ?? 3,
      lodDistances: [160, 320],
    });
    this.scene.background = new THREE.Color("#101827");
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    this.camera.position.set(0, this.cameraHeight, -this.cameraDistance);
    this.camera.lookAt(0, 0, 0);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.pixelRatioLimit ?? 1.5));
    this.host.replaceChildren(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight(0xd9e8ff, 0x344055, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(8, 14, 7);
    this.scene.add(sun);

    const groundY = Math.max(0, ...definition.objects.filter(item => item.kind === "plane").map(item => item.position[1] + item.halfExtents[1]));
    this.physics = new GameRuntime({
      groundY,
      groundHeightAt: (x, z) => this.sampleAuthoredTerrainHeight(x, z, groundY),
    });
    for (const item of definition.objects) {
      const geometry = item.kind === "sphere"
        ? new THREE.SphereGeometry(0.65, 24, 16)
        : item.kind === "plane"
          ? new THREE.BoxGeometry(1, 0.08, 1)
          : new THREE.BoxGeometry(1, 1, 1);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.7 }));
      mesh.position.set(...item.position);
      const source = project.scene.objects.find(object => object.id === item.id)!;
      mesh.rotation.set(...source.rotation);
      mesh.scale.set(...source.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.meshes.set(item.id, mesh);
      this.physics.addBody(createRuntimeBody(item.id, [...item.position], [...item.halfExtents], item.id !== this.playerId));
    }
    executeProjectScripts(project, this.physics);
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    this.frame = requestAnimationFrame(this.render);
  }

  private resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private keyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === " " && !this.controls.has(key)) this.jumpQueued = true;
    if (key === "escape") this.onExit?.();
    this.controls.add(key);
  };

  private keyUp = (event: KeyboardEvent): void => { this.controls.delete(event.key.toLowerCase()); };

  /** Returns authored GIN1 ground height for physics and placement; falls back outside loaded authored chunks. */
  private sampleAuthoredTerrainHeight(x: number, z: number, fallback: number): number {
    for (const { mesh, origin } of this.authoredTerrain.values()) {
      const height = sampleGin1TerrainHeight(mesh, origin, x, z);
      if (height !== null) return height;
    }
    return fallback;
  }

  /** Connects world streaming to authored GIN1 chunks when a provider is supplied. */
  private updateTerrain(center: [number, number, number]): void {
    const result = this.terrain.update(this.camera, center, this.terrainChunkSize);
    for (const id of result.unloaded) {
      const node = this.terrainNodes.get(id);
      if (node) this.scene.remove(node);
      this.terrainNodes.delete(id);
      this.authoredTerrain.delete(id);
    }
    for (const id of result.requested) {
      const [chunkX, chunkZ] = id.split(":").map(Number);
      if (!Number.isInteger(chunkX) || !Number.isInteger(chunkZ)) continue;
      const origin: [number, number, number] = [chunkX * this.terrainChunkSize, 0, chunkZ * this.terrainChunkSize];
      const authoredMesh = this.terrainMeshProvider?.(chunkX, chunkZ, this.terrainChunkSize) ?? null;
      const node = authoredMesh
        ? createGin1TerrainChunk(this.terrain, { id, origin, mesh: authoredMesh })
        : this.terrain.createChunk({ id, origin, size: this.terrainChunkSize, seed: terrainSeed(chunkX, chunkZ), amplitude: 18 });
      if (authoredMesh) this.authoredTerrain.set(id, { mesh: authoredMesh, origin });
      this.terrainNodes.set(id, node);
      this.scene.add(node);
    }
  }

  private render = (time: number): void => {
    if (this.disposed) return;
    if (this.previousTime) {
      const elapsedMs = Math.max(0.1, time - this.previousTime);
      const delta = Math.min(100, elapsedMs) / 1000;
      const instantFps = 1000 / elapsedMs;
      this.smoothedFps = this.smoothedFps === 0 ? instantFps : this.smoothedFps * 0.9 + instantFps * 0.1;

      if (this.playerId) {
        const moveX = Number(this.controls.has("d") || this.controls.has("arrowright")) - Number(this.controls.has("a") || this.controls.has("arrowleft"));
        const moveZ = Number(this.controls.has("s") || this.controls.has("arrowdown")) - Number(this.controls.has("w") || this.controls.has("arrowup"));
        this.clock.advance(delta, step => {
          this.physics.step(step, { moveX, moveZ, jump: this.jumpQueued });
          this.jumpQueued = false;
        });
        const body = this.physics.getBody(this.playerId);
        const mesh = this.meshes.get(this.playerId);
        if (body && mesh) {
          const horizontalSpeed = Math.hypot(body.velocity[0], body.velocity[2]);
          if (horizontalSpeed > 0.08) this.headingRadians = Math.atan2(body.velocity[0], body.velocity[2]);
          this.animationState = resolvePlayerAnimationState({
            horizontalSpeed,
            verticalVelocity: body.velocity[1],
            grounded: body.grounded,
          });
          mesh.position.set(
            body.position[0],
            body.position[1] + getProceduralAnimationOffset(this.animationState, time / 1000),
            body.position[2],
          );
          mesh.rotation.y = this.headingRadians;
          const offset = getThirdPersonCameraOffset(this.headingRadians, this.cameraDistance, this.cameraHeight);
          this.camera.position.lerp(
            new THREE.Vector3(body.position[0] + offset[0], body.position[1] + offset[1], body.position[2] + offset[2]),
            0.12,
          );
          this.camera.lookAt(body.position[0], body.position[1] + 0.65, body.position[2]);
          this.updateTerrain(body.position);
          if (this.hud && time - this.lastHudUpdate >= 250) {
            const terrainStats = this.terrain.stats();
            const renderInfo = this.renderer.info;
            this.hud.textContent = formatPlayerHud(this.projectName, body.position, this.animationState, this.smoothedFps, {
              drawCalls: renderInfo.render.calls,
              triangles: renderInfo.render.triangles,
              geometries: renderInfo.memory.geometries,
              textures: renderInfo.memory.textures,
              activeChunks: terrainStats.chunks,
              estimatedTerrainGpuBytes: terrainStats.estimatedGpuBytes,
            });
            this.lastHudUpdate = time;
          }
        }
      } else {
        this.updateTerrain([0, 0, 0]);
        if (this.hud && time - this.lastHudUpdate >= 500) {
          this.hud.textContent = `${this.projectName} · NO PLAYER OBJECT · Add a non-plane player object to the scene`;
          this.lastHudUpdate = time;
        }
      }
    }
    this.previousTime = time;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    this.terrain.dispose();
    for (const node of this.terrainNodes.values()) this.scene.remove(node);
    this.terrainNodes.clear();
    this.authoredTerrain.clear();
    this.scene.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
    this.renderer.dispose();
    this.host.replaceChildren();
  }
}
