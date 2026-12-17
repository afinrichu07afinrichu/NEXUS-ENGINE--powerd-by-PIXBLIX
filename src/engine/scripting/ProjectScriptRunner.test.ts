import { describe, expect, it } from "vitest";
import { createProject } from "../../scene";
import { createRuntimeBody, GameRuntime } from "../runtime/GameRuntime";
import { executeProjectScripts } from "./ProjectScriptRunner";

describe("executeProjectScripts", () => {
  it("runs enabled scripts against the matching runtime body", () => {
    const project = createProject();
    const objectId = project.scene.objects[0].id;
    project.scripts = [{ objectId, source: 'move(1, 2, 3);\nsetVelocity(0, 4, 0);', enabled: true }];
    const runtime = new GameRuntime();
    const body = createRuntimeBody(objectId, [0, 0, 0]);
    runtime.addBody(body);
    const results = executeProjectScripts(project, runtime);
    expect(results[0].ok).toBe(true);
    expect(body.position).toEqual([1, 2, 3]);
    expect(body.velocity).toEqual([0, 4, 0]);
  });

  it("skips disabled scripts and reports missing targets safely", () => {
    const project = createProject();
    project.scripts = [
      { objectId: project.scene.objects[0].id, source: 'move(5, 0, 0);', enabled: false },
      { objectId: "missing", source: 'log("not found");', enabled: true }
    ];
    const runtime = new GameRuntime();
    const body = createRuntimeBody(project.scene.objects[0].id, [0, 0, 0]);
    runtime.addBody(body);
    const results = executeProjectScripts(project, runtime);
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(false);
    expect(body.position).toEqual([0, 0, 0]);
  });

  it("does not apply mutations from a script that fails", () => {
    const project = createProject();
    const objectId = project.scene.objects[0].id;
    project.scripts = [{ objectId, source: 'move(3, 0, 0);\nunknown();', enabled: true }];
    const runtime = new GameRuntime();
    const body = createRuntimeBody(objectId, [0, 0, 0]);
    runtime.addBody(body);
    const result = executeProjectScripts(project, runtime)[0];
    expect(result.ok).toBe(false);
    expect(body.position).toEqual([0, 0, 0]);
  });
});
