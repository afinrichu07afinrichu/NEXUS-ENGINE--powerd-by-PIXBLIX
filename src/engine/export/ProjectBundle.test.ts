import { describe, expect, it } from "vitest";
import { createProject } from "../../scene";
import { validateProjectBundle } from "./ProjectBundle";

const validBundle = () => ({
  bundleFormat: "nexus-project-bundle",
  bundleVersion: 1,
  exportedAt: "2026-12-17T00:00:00.000Z",
  project: createProject("Bundle test"),
  assets: [{
    id: "asset-1",
    name: "sample.glb",
    kind: "model",
    mimeType: "model/gltf-binary",
    size: 1,
    createdAt: "2026-12-17T00:00:00.000Z",
    data: "AQ==",
  }],
});

describe("validateProjectBundle", () => {
  it("accepts a valid project bundle with an asset payload", () => {
    expect(validateProjectBundle(validBundle())).toBe(true);
  });

  it("rejects unsupported bundle versions and invalid projects", () => {
    const unsupported = validBundle();
    unsupported.bundleVersion = 2;
    expect(validateProjectBundle(unsupported)).toBe(false);
    expect(validateProjectBundle({ ...validBundle(), project: null })).toBe(false);
  });

  it("requires every scene asset reference to exist in the exported bundle", () => {\n    const referenced = validBundle();\n    referenced.project.scene.objects[0].assetIds = ["asset-1"];\n    expect(validateProjectBundle(referenced)).toBe(true);\n    referenced.project.scene.objects[0].assetIds = ["missing-asset"];\n    expect(validateProjectBundle(referenced)).toBe(false);\n  });\n\n  it("rejects duplicate asset identifiers and malformed base64", () => {
    const duplicate = validBundle();
    duplicate.assets.push({ ...duplicate.assets[0] });
    expect(validateProjectBundle(duplicate)).toBe(false);
    const malformed = validBundle();
    malformed.assets[0].data = "not-base64";
    expect(validateProjectBundle(malformed)).toBe(false);
  });

  it("rejects payload lengths that do not match declared asset sizes", () => {
    const mismatched = validBundle();
    mismatched.assets[0].size = 2;
    expect(validateProjectBundle(mismatched)).toBe(false);
  });

  it("rejects an asset above the per-file import limit", () => {
    const oversized = validBundle();
    oversized.assets[0].size = 100 * 1024 * 1024 + 1;
    expect(validateProjectBundle(oversized)).toBe(false);
  });
});
