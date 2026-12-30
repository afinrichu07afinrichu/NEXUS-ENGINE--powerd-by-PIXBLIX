import * as THREE from "three";

export interface TerrainChunkOptions {
  id: string;
  origin: [number, number, number];
  size?: number;
  seed?: number;
  amplitude?: number;
  material?: THREE.Material;
}

/** Regular-grid heightfield buffers supplied by GIN1 or an external world importer. */
export interface TerrainHeightfieldData {
  segments: number;
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
  /** Optional linear RGB triplets, one per vertex, for biome/material tinting. */
  colors?: ArrayLike<number>;
}

export interface TerrainHeightfieldChunkOptions {
  id: string;
  origin: [number, number, number];
  size: number;
  data: TerrainHeightfieldData;
  material?: THREE.Material;
}

export interface TerrainRendererOptions {
  maxChunks?: number;
  loadRadius?: number;
  unloadRadius?: number;
  lodDistances?: [number, number];
}

interface ChunkEntry {
  lod: THREE.LOD;
  lastUsed: number;
  estimatedBytes: number;
}

function hash(x: number, z: number, seed: number): number {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295 * 2 - 1;
}

function smooth(value: number): number { return value * value * (3 - 2 * value); }

function noise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const tx = smooth(x - x0), tz = smooth(z - z0);
  const a = hash(x0, z0, seed), b = hash(x0 + 1, z0, seed);
  const c = hash(x0, z0 + 1, seed), d = hash(x0 + 1, z0 + 1, seed);
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

function terrainHeight(x: number, z: number, seed: number, amplitude: number): number {
  let value = 0, weight = 1, total = 0;
  for (let octave = 0; octave < 4; octave += 1) {
    value += noise(x * 0.018 * (2 ** octave), z * 0.018 * (2 ** octave), seed + octave * 997) * weight;
    total += weight;
    weight *= 0.5;
  }
  return value / total * amplitude;
}

function buildGeometry(size: number, segments: number, origin: [number, number, number], seed: number, amplitude: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position as THREE.BufferAttribute;
  const world = new THREE.Vector3();
  for (let index = 0; index < positions.count; index += 1) {
    world.set(positions.getX(index) + origin[0], 0, positions.getZ(index) + origin[2]);
    positions.setY(index, terrainHeight(world.x, world.z, seed, amplitude));
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.estimatedGpuBytes =
    positions.count * (3 + 3 + 2) * Float32Array.BYTES_PER_ELEMENT +
    (geometry.index?.count ?? 0) * Uint32Array.BYTES_PER_ELEMENT;
  return geometry;
}

/**
 * Creates renderable Three.js terrain chunks with distance-based LOD.
 * Three.js uploads buffers lazily on render; dispose() releases GPU allocations.
 * The owning PlayerRuntime/scene must add returned LODs to its scene and call
 * update()/dispose() as the camera moves or the runtime shuts down.
 */
export class TerrainChunkRenderer {
  private readonly chunks = new Map<string, ChunkEntry>();
  private readonly maxChunks: number;
  private readonly loadRadius: number;
  private readonly unloadRadius: number;
  private readonly lodDistances: [number, number];
  private clock = 0;
  private disposed = false;

  constructor(options: TerrainRendererOptions = {}) {
    this.maxChunks = options.maxChunks ?? 49;
    this.loadRadius = options.loadRadius ?? 2;
    this.unloadRadius = options.unloadRadius ?? 3;
    this.lodDistances = options.lodDistances ?? [160, 320];
    if (!Number.isInteger(this.maxChunks) || this.maxChunks < 1 || this.maxChunks > 256 ||
        !Number.isInteger(this.loadRadius) || this.loadRadius < 0 ||
        !Number.isInteger(this.unloadRadius) || this.unloadRadius < this.loadRadius ||
        this.lodDistances.some(value => !Number.isFinite(value) || value <= 0) ||
        this.lodDistances[0] >= this.lodDistances[1]) {
      throw new RangeError("Invalid terrain renderer limits.");
    }
  }

  createChunk(options: TerrainChunkOptions): THREE.LOD {
    this.assertLive();
    if (!options.id || this.chunks.has(options.id)) throw new Error("Terrain chunk id must be unique.");
    const origin = options.origin;
    if (!Array.isArray(origin) || origin.length !== 3 || !origin.every(Number.isFinite)) throw new TypeError("origin must be finite.");
    const size = options.size ?? 128, seed = options.seed ?? 1, amplitude = options.amplitude ?? 18;
    if (!Number.isFinite(size) || size <= 0 || !Number.isInteger(seed) || !Number.isFinite(amplitude) || amplitude < 0) {
      throw new RangeError("Invalid terrain chunk dimensions or noise settings.");
    }
    const material = options.material ?? new THREE.MeshStandardMaterial({ color: "#66845a", roughness: 1 });
    const ownsMaterial = options.material === undefined;
    const lod = new THREE.LOD();
    const segments = [64, 32, 12];
    const distances = [0, this.lodDistances[0], this.lodDistances[1]];
    let estimatedBytes = 0;
    for (let index = 0; index < segments.length; index += 1) {
      const geometry = buildGeometry(size, segments[index], origin, seed, amplitude);
      estimatedBytes += geometry.userData.estimatedGpuBytes as number;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(origin[0], 0, origin[2]);
      mesh.name = `${options.id}:lod${index}`;
      mesh.frustumCulled = true;
      lod.addLevel(mesh, distances[index]);
    }
    lod.name = options.id;
    lod.position.set(0, origin[1], 0);
    lod.userData.ownsMaterial = ownsMaterial;
    this.chunks.set(options.id, { lod, lastUsed: ++this.clock, estimatedBytes });
    this.evictOverflow(options.id);
    return lod;
  }

  /**
   * Uploads a regular-grid heightfield authored by GIN1. Three LOD levels are
   * generated by deterministic grid decimation; source elevations, normals
   * and UVs are preserved at sampled vertices rather than regenerated noise.
   */
  createHeightfieldChunk(options: TerrainHeightfieldChunkOptions): THREE.LOD {
    this.assertLive();
    if (!options.id || this.chunks.has(options.id)) throw new Error("Terrain chunk id must be unique.");
    if (!Array.isArray(options.origin) || options.origin.length !== 3 || !options.origin.every(Number.isFinite)) {
      throw new TypeError("origin must be finite.");
    }
    if (!Number.isFinite(options.size) || options.size <= 0) throw new RangeError("heightfield size must be positive.");
    const { segments, positions, normals, uvs, indices } = options.data;
    if (!Number.isInteger(segments) || segments < 4 || segments > 256 || segments % 4 !== 0) {
      throw new RangeError("heightfield segments must be divisible by 4 and between 4 and 256.");
    }
    const side = segments + 1;
    const vertexCount = side * side;
    if (positions.length !== vertexCount * 3 || normals.length !== vertexCount * 3 ||
        uvs.length !== vertexCount * 2 || indices.length !== segments * segments * 6 ||
        (options.data.colors !== undefined && options.data.colors.length !== vertexCount * 3)) {
      throw new TypeError("heightfield buffer lengths do not match its regular grid.");
    }
    for (const [label, values] of [["positions", positions], ["normals", normals], ["uvs", uvs]] as const) {
      for (let index = 0; index < values.length; index += 1) {
        if (!Number.isFinite(values[index])) throw new TypeError(`heightfield ${label} contains a non-finite value.`);
      }
    }
    if (options.data.colors) {
      for (let index = 0; index < options.data.colors.length; index += 1) {
        if (!Number.isFinite(options.data.colors[index]) || options.data.colors[index] < 0 || options.data.colors[index] > 1) {
          throw new TypeError("heightfield colors must contain finite linear RGB values from 0 to 1.");
        }
      }
    }
    for (let index = 0; index < indices.length; index += 1) {
      if (!Number.isInteger(indices[index]) || indices[index] < 0 || indices[index] >= vertexCount) {
        throw new TypeError("heightfield indices contain an invalid vertex.");
      }
    }

    const material = options.material ?? new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, vertexColors: options.data.colors !== undefined });
    const ownsMaterial = options.material === undefined;
    const lod = new THREE.LOD();
    const strides = [1, 2, 4];
    const distances = [0, this.lodDistances[0], this.lodDistances[1]];
    let estimatedBytes = 0;
    for (let level = 0; level < strides.length; level += 1) {
      const stride = strides[level];
      const levelSegments = segments / stride;
      const levelSide = levelSegments + 1;
      const levelPositions = new Float32Array(levelSide * levelSide * 3);
      const levelNormals = new Float32Array(levelSide * levelSide * 3);
      const levelUvs = new Float32Array(levelSide * levelSide * 2);
      const levelColors = options.data.colors ? new Float32Array(levelSide * levelSide * 3) : null;
      let vertex = 0;
      for (let z = 0; z <= segments; z += stride) {
        for (let x = 0; x <= segments; x += stride) {
          const source = (z * side + x);
          for (let axis = 0; axis < 3; axis += 1) {
            levelPositions[vertex * 3 + axis] = positions[source * 3 + axis];
            levelNormals[vertex * 3 + axis] = normals[source * 3 + axis];
          }
          levelUvs[vertex * 2] = uvs[source * 2];
          levelUvs[vertex * 2 + 1] = uvs[source * 2 + 1];
          if (levelColors) {
            for (let channel = 0; channel < 3; channel += 1) levelColors[vertex * 3 + channel] = options.data.colors![source * 3 + channel];
          }
          vertex += 1;
        }
      }
      const levelIndices: number[] = [];
      for (let z = 0; z < levelSegments; z += 1) {
        for (let x = 0; x < levelSegments; x += 1) {
          const a = z * levelSide + x, b = a + 1, c = a + levelSide, d = c + 1;
          levelIndices.push(a, c, b, b, c, d);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(levelPositions, 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(levelNormals, 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(levelUvs, 2));
      if (levelColors) geometry.setAttribute("color", new THREE.BufferAttribute(levelColors, 3));
      geometry.setIndex(levelIndices);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const indexBytes = (geometry.index?.array.BYTES_PER_ELEMENT ?? 4) * (geometry.index?.count ?? 0);
      estimatedBytes += levelPositions.byteLength + levelNormals.byteLength + levelUvs.byteLength + (levelColors?.byteLength ?? 0) + indexBytes;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(options.origin[0], 0, options.origin[2]);
      mesh.name = `${options.id}:authored-lod${level}`;
      mesh.frustumCulled = true;
      lod.addLevel(mesh, distances[level]);
    }
    lod.name = options.id;
    lod.position.set(0, options.origin[1], 0);
    lod.userData.ownsMaterial = ownsMaterial;
    lod.userData.source = "gin1-authored-heightfield";
    this.chunks.set(options.id, { lod, lastUsed: ++this.clock, estimatedBytes });
    this.evictOverflow(options.id);
    return lod;
  }

  get(id: string): THREE.LOD | null {
    const entry = this.chunks.get(id);
    if (!entry) return null;
    entry.lastUsed = ++this.clock;
    return entry.lod;
  }

  update(camera: THREE.Camera, center: [number, number, number], chunkSize = 128): { requested: string[]; unloaded: string[] } {
    this.assertLive();
    if (!center.every(Number.isFinite) || !Number.isFinite(chunkSize) || chunkSize <= 0) throw new TypeError("Invalid streaming center.");
    const cx = Math.floor(center[0] / chunkSize), cz = Math.floor(center[2] / chunkSize);
    const keep = new Set<string>();
    const requested: string[] = [];
    for (let dz = -this.loadRadius; dz <= this.loadRadius; dz += 1) {
      for (let dx = -this.loadRadius; dx <= this.loadRadius; dx += 1) {
        const id = `${cx + dx}:${cz + dz}`;
        if (!this.chunks.has(id)) requested.push(id);
      }
    }
    for (const [id, entry] of this.chunks) {
      const [x, z] = id.split(":").map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      const dx = Math.abs(x - cx), dz = Math.abs(z - cz);
      if (dx <= this.unloadRadius && dz <= this.unloadRadius) {
        keep.add(id);
        entry.lod.update(camera);
        entry.lastUsed = ++this.clock;
      }
    }
    const unloaded: string[] = [];
    for (const id of [...this.chunks.keys()]) {
      if (!keep.has(id)) { this.unload(id); unloaded.push(id); }
    }
    requested.sort();
    return { requested, unloaded };
  }

  unload(id: string): boolean {
    const entry = this.chunks.get(id);
    if (!entry) return false;
    this.disposeLod(entry.lod);
    this.chunks.delete(id);
    return true;
  }

  stats(): { chunks: number; estimatedGpuBytes: number } {
    return {
      chunks: this.chunks.size,
      estimatedGpuBytes: [...this.chunks.values()].reduce((sum, entry) => sum + entry.estimatedBytes, 0),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    for (const id of [...this.chunks.keys()]) this.unload(id);
    this.disposed = true;
  }

  private evictOverflow(exceptId: string): void {
    while (this.chunks.size > this.maxChunks) {
      const candidate = [...this.chunks.entries()]
        .filter(([id]) => id !== exceptId)
        .sort((a, b) => a[1].lastUsed - b[1].lastUsed || a[0].localeCompare(b[0]))[0];
      if (!candidate) break;
      this.unload(candidate[0]);
    }
  }

  private disposeLod(lod: THREE.LOD): void {
    for (const level of lod.levels) {
      const mesh = level.object as THREE.Mesh;
      mesh.geometry.dispose();
      if (lod.userData.ownsMaterial) (mesh.material as THREE.Material).dispose();
    }
    lod.clear();
  }

  private assertLive(): void {
    if (this.disposed) throw new Error("TerrainChunkRenderer has been disposed.");
  }
}
