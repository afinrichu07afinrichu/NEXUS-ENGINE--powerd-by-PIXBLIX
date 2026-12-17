import { describe, expect, it } from "vitest";
import { classifyAsset, validateAssetFile } from "./AssetStore";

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
});
