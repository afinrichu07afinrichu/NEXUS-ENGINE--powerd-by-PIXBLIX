import { describe, expect, it } from "vitest";
import { createProject, createObject } from "../../scene";
import { createPlayerProjectDefinition } from "./PlayerProject";

describe("createPlayerProjectDefinition", () => {
  it("maps editor primitives to runtime bodies and selects the first non-plane player", () => {
    const project = createProject("Export test");
    const floor = createObject("plane", 1);
    const sphere = createObject("sphere", 2);
    project.scene.objects = [floor, sphere];
    const definition = createPlayerProjectDefinition(project);
    expect(definition.name).toBe("Export test");
    expect(definition.playerId).toBe(sphere.id);
    expect(definition.objects[0].isStatic).toBe(true);
    expect(definition.objects[1].kind).toBe("sphere");
    expect(definition.objects[1].isStatic).toBe(false);
    expect(definition.objects[1].halfExtents).toEqual([0.65, 0.65, 0.65]);
  });

  it("supports projects containing only static geometry", () => {
    const project = createProject();
    project.scene.objects = [createObject("plane", 1)];
    expect(createPlayerProjectDefinition(project).playerId).toBeNull();
  });
});
