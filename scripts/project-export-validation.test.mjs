import { describe, expect, it } from "vitest";
import { validateNexusExportProject } from "./project-export-validation.mjs";

const valid = {
  formatVersion: 1,
  name: "Quickstart",
  createdAt: "2026-12-30T00:00:00.000Z",
  updatedAt: "2026-12-30T00:00:00.000Z",
  scene: { objects: [{ id: "player", name: "Player", kind: "box", position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: "#6b8cff" }] },
  scripts: [{ objectId: "player", source: "return true;", enabled: true }]
};

describe("validateNexusExportProject", () => {
  it("accepts a valid version-one scene and attached script", () => {
    expect(validateNexusExportProject(valid)).toBe(true);
  });
  it("rejects duplicate object ids and script references", () => {
    const duplicate = structuredClone(valid);
    duplicate.scene.objects.push({ ...duplicate.scene.objects[0] });
    expect(validateNexusExportProject(duplicate)).toBe(false);
  });
  it("rejects malformed vectors, unsafe scales and invalid colors", () => {
    for (const change of [
      object => { object.position = [0, NaN, 0]; },
      object => { object.scale = [1, 0, 1]; },
      object => { object.color = "red"; }
    ]) {
      const project = structuredClone(valid);
      change(project.scene.objects[0]);
      expect(validateNexusExportProject(project)).toBe(false);
    }
  });
  it("rejects scripts that reference missing objects", () => {
    const project = structuredClone(valid);
    project.scripts[0].objectId = "missing";
    expect(validateNexusExportProject(project)).toBe(false);
  });
  it("rejects malformed project metadata", () => {
    const project = structuredClone(valid);
    project.updatedAt = "not-a-date";
    expect(validateNexusExportProject(project)).toBe(false);
  });
});
