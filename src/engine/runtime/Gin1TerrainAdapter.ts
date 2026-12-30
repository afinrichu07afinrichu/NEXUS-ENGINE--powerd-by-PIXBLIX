import * as THREE from "three";
import {
  TerrainChunkRenderer,
  type TerrainHeightfieldData,
} from "./TerrainRenderer";

/** Structural shape returned by GIN1 gameplay/terrain-mesh.mjs. */
export interface Gin1TerrainMesh {
  format: "gin1-terrain-mesh";
  version: 1;
  seed: number;
  segments: number;
  vertexCount: number;
  triangleCount: number;
  bounds: { width: number; depth: number; minHeight: number; maxHeight: number };
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
  /** Optional per-vertex GIN1 biome id: 0 grass, 1 sand, 2 rock, 3 snow. */
  biomeIds?: ArrayLike<number>;
}

export interface Gin1TerrainChunk {
  id: string;
  origin: [number, number, number];
  mesh: Gin1TerrainMesh;
  material?: THREE.Material;
}

function validateMesh(mesh: Gin1TerrainMesh): void {
  if (!mesh || mesh.format !== "gin1-terrain-mesh" || mesh.version !== 1) {
    throw new TypeError("Unsupported GIN1 terrain mesh format.");
  }
  if (!Number.isInteger(mesh.segments) || mesh.segments < 4 || mesh.segments > 256 || mesh.segments % 4 !== 0) {
    throw new RangeError("GIN1 terrain segments must be divisible by 4 and between 4 and 256.");
  }
  const side = mesh.segments + 1;
  const vertices = side * side;
  if (mesh.vertexCount !== vertices || mesh.positions.length !== vertices * 3 ||
      mesh.normals.length !== vertices * 3 || mesh.uvs.length !== vertices * 2 ||
      mesh.indices.length !== mesh.segments * mesh.segments * 6) {
    throw new TypeError("GIN1 terrain mesh buffers do not match the declared grid.");
  }
  if (![mesh.bounds.width, mesh.bounds.depth, mesh.bounds.minHeight, mesh.bounds.maxHeight].every(Number.isFinite) ||
      mesh.bounds.width <= 0 || mesh.bounds.depth <= 0 || mesh.bounds.maxHeight < mesh.bounds.minHeight) {
    throw new TypeError("GIN1 terrain bounds are invalid.");
  }
}

/** Samples the authored heightfield using bilinear interpolation in world X/Z coordinates. */
export function sampleGin1TerrainHeight(mesh: Gin1TerrainMesh, origin: [number, number, number], worldX: number, worldZ: number): number | null {
  validateMesh(mesh);
  if (!origin.every(Number.isFinite) || !Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
    throw new TypeError("Terrain origin and sample coordinates must be finite.");
  }
  const localX = worldX - origin[0] + mesh.bounds.width / 2;
  const localZ = worldZ - origin[2] + mesh.bounds.depth / 2;
  if (localX < 0 || localZ < 0 || localX > mesh.bounds.width || localZ > mesh.bounds.depth) return null;
  const gx = localX / mesh.bounds.width * mesh.segments;
  const gz = localZ / mesh.bounds.depth * mesh.segments;
  const x0 = Math.min(mesh.segments - 1, Math.floor(gx));
  const z0 = Math.min(mesh.segments - 1, Math.floor(gz));
  const tx = gx - x0, tz = gz - z0;
  const side = mesh.segments + 1;
  const h = (x: number, z: number) => mesh.positions[(z * side + x) * 3 + 1];
  const top = h(x0, z0) * (1 - tx) + h(x0 + 1, z0) * tx;
  const bottom = h(x0, z0 + 1) * (1 - tx) + h(x0 + 1, z0 + 1) * tx;
  return origin[1] + top * (1 - tz) + bottom * tz;
}

/** Imports an actual GIN1 terrain-mesh.mjs result into NEXUS authored-heightfield LOD. */
export function createGin1TerrainChunk(renderer: TerrainChunkRenderer, chunk: Gin1TerrainChunk): THREE.LOD {
  validateMesh(chunk.mesh);
  if (!chunk.id || !Array.isArray(chunk.origin) || chunk.origin.length !== 3 || !chunk.origin.every(Number.isFinite)) {
    throw new TypeError("GIN1 terrain chunk requires an id and finite world origin.");
  }
  let colors: Float32Array | undefined;
  if (chunk.mesh.biomeIds !== undefined) {
    const count = (chunk.mesh.segments + 1) ** 2;
    if (chunk.mesh.biomeIds.length !== count) throw new TypeError("GIN1 biome ids must contain one value per terrain vertex.");
    const palette = ["#668f4c", "#c5ad70", "#777d82", "#e7edf2"];
    colors = new Float32Array(count * 3);
    for (let vertex = 0; vertex < count; vertex += 1) {
      const biome = chunk.mesh.biomeIds[vertex];
      if (!Number.isInteger(biome) || biome < 0 || biome >= palette.length) throw new TypeError("GIN1 terrain contains an unknown biome id.");
      const color = new THREE.Color(palette[biome]);
      colors.set([color.r, color.g, color.b], vertex * 3);
    }
  }
  const data: TerrainHeightfieldData = {
    segments: chunk.mesh.segments,
    positions: chunk.mesh.positions,
    normals: chunk.mesh.normals,
    uvs: chunk.mesh.uvs,
    indices: chunk.mesh.indices,
    colors,
  };
  return renderer.createHeightfieldChunk({
    id: chunk.id,
    origin: chunk.origin,
    size: Math.max(chunk.mesh.bounds.width, chunk.mesh.bounds.depth),
    data,
    material: chunk.material,
  });
}


/** Resolve an NPC, vehicle or prop's world position against an authored GIN1 surface. */
export function resolveGin1TerrainPlacement(
  mesh: Gin1TerrainMesh,
  origin: [number, number, number],
  worldX: number,
  worldZ: number,
  clearance = 0,
): [number, number, number] | null {
  if (!Number.isFinite(clearance) || clearance < 0) throw new RangeError("Terrain placement clearance must be finite and non-negative.");
  const height = sampleGin1TerrainHeight(mesh, origin, worldX, worldZ);
  return height === null ? null : [worldX, height + clearance, worldZ];
}
