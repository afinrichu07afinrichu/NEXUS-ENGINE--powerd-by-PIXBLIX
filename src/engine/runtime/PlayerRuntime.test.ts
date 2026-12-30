import { describe, expect, it } from "vitest";
import { createProject, createObject } from "../../scene";
import { createPlayerWorld } from "./PlayerRuntime";

describe("createPlayerWorld", () => {
  it("creates a player body and static floor from an editor project", () => {
    const project = createProject("Runtime test");
    const floor = createObject("plane", 1);
    const player = createObject("box", 2);
    player.position = [0, 1, 0];
    project.scene.objects = [floor, player];

    const world = createPlayerWorld(project);
    expect(world.playerId).toBe(player.id);
    expect(world.meshes.size).toBe(2);
    expect(world.bodies.get(floor.id)?.isStatic).toBe(true);
    expect(world.bodies.get(player.id)?.isStatic).toBe(false);
    expect(world.physics.getBody(player.id)).toBe(world.bodies.get(player.id));
    world.meshes.forEach(mesh => { mesh.geometry.dispose(); (mesh.material as import("three").Material).dispose(); });
  });

  it("rejects projects without a controllable player object", () => {
    const project = createProject("Floor only");
    project.scene.objects = [createObject("plane", 1)];
    expect(() => createPlayerWorld(project)).toThrow(/at least one Cube or Sphere/);
  });
});
