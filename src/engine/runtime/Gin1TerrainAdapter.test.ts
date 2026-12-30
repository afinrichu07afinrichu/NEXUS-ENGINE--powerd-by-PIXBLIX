import { describe, expect, it } from "vitest";
import { createGin1TerrainChunk, resolveGin1TerrainPlacement, sampleGin1TerrainHeight, type Gin1TerrainMesh } from "./Gin1TerrainAdapter";
import { TerrainChunkRenderer } from "./TerrainRenderer";

function flatMesh(): Gin1TerrainMesh {
  const segments = 4;
  const side = segments + 1;
  const positions = new Float32Array(side * side * 3);
  const normals = new Float32Array(side * side * 3);
  const uvs = new Float32Array(side * side * 2);
  const indices = new Uint32Array(segments * segments * 6);
  for (let z = 0; z <= segments; z += 1) {
    for (let x = 0; x <= segments; x += 1) {
      const i = z * side + x;
      positions[i * 3] = x * 10 - 20;
      positions[i * 3 + 1] = 5;
      positions[i * 3 + 2] = z * 10 - 20;
      normals[i * 3 + 1] = 1;
      uvs[i * 2] = x / segments;
      uvs[i * 2 + 1] = z / segments;
    }
  }
  let cursor = 0;
  for (let z = 0; z < segments; z += 1) for (let x = 0; x < segments; x += 1) {
    const a = z * side + x, b = a + 1, c = a + side, d = c + 1;
    indices.set([a, c, b, b, c, d], cursor);
    cursor += 6;
  }
  return {
    format: "gin1-terrain-mesh", version: 1, seed: 1, segments,
    vertexCount: side * side, triangleCount: segments * segments * 2,
    bounds: { width: 40, depth: 40, minHeight: 5, maxHeight: 5 },
    positions, normals, uvs, indices, biomeIds: new Uint8Array(side * side),
  };
}

describe("GIN1 terrain adapter", () => {
  it("samples authored terrain heights in world coordinates", () => {
    const mesh = flatMesh();
    expect(sampleGin1TerrainHeight(mesh, [100, 2, 200], 100, 200)).toBe(7);
    expect(sampleGin1TerrainHeight(mesh, [100, 2, 200], 80, 180)).toBe(7);
    expect(sampleGin1TerrainHeight(mesh, [100, 2, 200], 130, 200)).toBeNull();
  });

  it("places NPCs and vehicles on the authored terrain surface", () => {
    const mesh = flatMesh();
    expect(resolveGin1TerrainPlacement(mesh, [100, 2, 200], 100, 200, 0.75)).toEqual([100, 7.75, 200]);
    expect(resolveGin1TerrainPlacement(mesh, [100, 2, 200], 999, 999)).toBeNull();
    expect(() => resolveGin1TerrainPlacement(mesh, [0, 0, 0], 0, 0, -1)).toThrow(/clearance/);
  });

  it("creates an authored NEXUS LOD chunk from the GIN1 mesh shape", () => {
    const renderer = new TerrainChunkRenderer();
    const lod = createGin1TerrainChunk(renderer, { id: "0:0", origin: [0, 0, 0], mesh: flatMesh() });
    expect(lod.userData.source).toBe("gin1-authored-heightfield");
    expect(lod.levels).toHaveLength(3);
    expect((lod.levels[0].object as import("three").Mesh).geometry.getAttribute("color").count).toBe(25);
    expect(renderer.stats().chunks).toBe(1);
    renderer.dispose();
  });

  it("rejects unknown biome ids", () => {
    const renderer = new TerrainChunkRenderer();
    const mesh = flatMesh();
    mesh.biomeIds = new Uint8Array((mesh.segments + 1) ** 2).fill(9);
    expect(() => createGin1TerrainChunk(renderer, { id: "bad-biome", origin: [0, 0, 0], mesh })).toThrow(/biome id/);
    renderer.dispose();
  });

  it("rejects malformed GIN1 grid metadata", () => {
    const mesh = flatMesh();
    mesh.vertexCount += 1;
    expect(() => sampleGin1TerrainHeight(mesh, [0, 0, 0], 0, 0)).toThrow(/buffers/);
  });
});
