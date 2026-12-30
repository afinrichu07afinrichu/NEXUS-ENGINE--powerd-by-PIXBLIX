import { describe, expect, it } from "vitest";
import { classifyAsset, validateAssetFile, validateAssetRecord, type AssetRecord } from "./AssetStore";

describe("AssetStore helpers", () => {
  it("classifies common game asset formats", () => {
    expect(classifyAsset({ name: "world.glb", type: "", size: 12 })).toBe("model");
    expect(classifyAsset({ name: "albedo.png", type: "image/png", size: 12 })).toBe("texture");
    expect(classifyAsset({ name: "theme.ogg", type: "audio/ogg", size: 12 })).toBe("audio");
  });

  it("rejects empty and oversized files", () => {
    expect(() => validateAssetFile({ name: " ", size: 1 })).toThrow();
    expect(() => validateAssetFile({ name: "huge.glb", size: 101 * 1024 * 1024 })).toThrow();
  });

  it("accepts valid restored metadata while preserving its stable ID", () => {
    const record: AssetRecord = {
      id: "asset-stable-123",
      name: "world.glb",
      kind: "model",
      mimeType: "model/gltf-binary",
      size: 4,
      createdAt: "2026-12-30T00:00:00.000Z",
    };
    expect(() => validateAssetRecord(record, new Blob(["1234"], { type: record.mimeType }))).not.toThrow();
    expect(record.id).toBe("asset-stable-123");
  });

  it("rejects mismatched size, invalid IDs and incorrect asset kinds", () => {
    const record: AssetRecord = {
      id: "asset-stable-123",
      name: "world.glb",
      kind: "model",
      mimeType: "model/gltf-binary",
      size: 5,
      createdAt: "2026-12-30T00:00:00.000Z",
    };
    const blob = new Blob(["1234"], { type: record.mimeType });
    expect(() => validateAssetRecord(record, blob)).toThrow(/does not match/);
    expect(() => validateAssetRecord({ ...record, id: " " }, blob)).toThrow(/metadata is invalid/);
    expect(() => validateAssetRecord({ ...record, size: 4, kind: "texture" }, blob)).toThrow(/type does not match/);
  });
});
