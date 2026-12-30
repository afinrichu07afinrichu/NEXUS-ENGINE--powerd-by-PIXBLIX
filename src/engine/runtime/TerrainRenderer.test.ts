import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { TerrainChunkRenderer } from "./TerrainRenderer";

describe("TerrainChunkRenderer", () => {
  it("builds terrain with three LOD levels and releases geometry", () => {
    const renderer = new TerrainChunkRenderer();
    const chunk = renderer.createChunk({ id: "0:0", origin: [0, 0, 0], size: 32, seed: 5 });
    expect(chunk).toBeInstanceOf(THREE.LOD);
    expect(chunk.levels).toHaveLength(3);
    expect(renderer.stats().chunks).toBe(1);
    const geometry = (chunk.levels[0].object as THREE.Mesh).geometry;
    const dispose = vi.spyOn(geometry, "dispose");
    expect(renderer.unload("0:0")).toBe(true);
    expect(dispose).toHaveBeenCalledOnce();
    expect(renderer.stats().chunks).toBe(0);
  });

  it("evicts least recently used chunks at capacity", () => {
    const renderer = new TerrainChunkRenderer({ maxChunks: 1 });
    renderer.createChunk({ id: "0:0", origin: [0, 0, 0] });
    renderer.createChunk({ id: "1:0", origin: [128, 0, 0] });
    expect(renderer.get("0:0")).toBeNull();
    expect(renderer.get("1:0")).not.toBeNull();
  });

  it("unloads chunks outside the configured streaming radius", () => {
    const renderer = new TerrainChunkRenderer({ loadRadius: 1, unloadRadius: 1 });
    renderer.createChunk({ id: "0:0", origin: [0, 0, 0] });
    renderer.createChunk({ id: "9:9", origin: [1152, 0, 1152] });
    const camera = new THREE.PerspectiveCamera();
    const result = renderer.update(camera, [0, 0, 0]);
    expect(result.unloaded).toContain("9:9");
    expect(renderer.get("0:0")).not.toBeNull();
  });

  it("requests missing chunks around the streaming center", () => {
    const renderer = new TerrainChunkRenderer({ loadRadius: 1, unloadRadius: 2 });
    const result = renderer.update(new THREE.PerspectiveCamera(), [0, 0, 0]);
    expect(result.requested).toHaveLength(9);
    expect(result.requested).toContain("0:0");
    expect(result.unloaded).toEqual([]);
  });

  it("rejects invalid limits and creation after disposal", () => {
    expect(() => new TerrainChunkRenderer({ lodDistances: [200, 100] })).toThrow();
    const renderer = new TerrainChunkRenderer();
    renderer.dispose();
    expect(() => renderer.createChunk({ id: "x", origin: [0, 0, 0] })).toThrow(/disposed/);
  });
  it("uploads authored GIN1 heightfields and creates decimated LODs", () => {
    const renderer = new TerrainChunkRenderer();
    const segments = 4;
    const side = segments + 1;
    const positions = new Float32Array(side * side * 3);
    const normals = new Float32Array(side * side * 3);
    const uvs = new Float32Array(side * side * 2);
    for (let z = 0; z <= segments; z += 1) {
      for (let x = 0; x <= segments; x += 1) {
        const vertex = z * side + x;
        positions.set([x, x + z, z], vertex * 3);
        normals.set([0, 1, 0], vertex * 3);
        uvs.set([x / segments, z / segments], vertex * 2);
      }
    }
    const indices: number[] = [];
    for (let z = 0; z < segments; z += 1) {
      for (let x = 0; x < segments; x += 1) {
        const a = z * side + x, b = a + 1, c = a + side, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const chunk = renderer.createHeightfieldChunk({
      id: "authored:0:0",
      origin: [128, 5, 256],
      size: 128,
      data: { segments, positions, normals, uvs, indices },
    });
    expect(chunk.levels).toHaveLength(3);
    expect(chunk.userData.source).toBe("gin1-authored-heightfield");
    expect((chunk.levels[0].object as THREE.Mesh).geometry.attributes.position.count).toBe(25);
    expect((chunk.levels[1].object as THREE.Mesh).geometry.attributes.position.count).toBe(9);
    expect((chunk.levels[2].object as THREE.Mesh).geometry.attributes.position.count).toBe(4);
    expect(chunk.position.y).toBe(5);
    expect(renderer.stats().chunks).toBe(1);
    renderer.unload("authored:0:0");
    expect(renderer.stats().chunks).toBe(0);
  });

  it("rejects malformed authored heightfield buffers", () => {
    const renderer = new TerrainChunkRenderer();
    expect(() => renderer.createHeightfieldChunk({
      id: "bad",
      origin: [0, 0, 0],
      size: 64,
      data: { segments: 3, positions: [], normals: [], uvs: [], indices: [] },
    })).toThrow(/segments/);
  });

});
