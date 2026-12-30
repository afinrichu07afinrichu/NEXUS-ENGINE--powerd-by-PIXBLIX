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

  it("requests missing chunks around the streaming center", () => {\n    const renderer = new TerrainChunkRenderer({ loadRadius: 1, unloadRadius: 2 });\n    const result = renderer.update(new THREE.PerspectiveCamera(), [0, 0, 0]);\n    expect(result.requested).toHaveLength(9);\n    expect(result.requested).toContain("0:0");\n    expect(result.unloaded).toEqual([]);\n  });\n\n  it("rejects invalid limits and creation after disposal", () => {
    expect(() => new TerrainChunkRenderer({ lodDistances: [200, 100] })).toThrow();
    const renderer = new TerrainChunkRenderer();
    renderer.dispose();
    expect(() => renderer.createChunk({ id: "x", origin: [0, 0, 0] })).toThrow(/disposed/);
  });
});
