import { describe, expect, it } from "vitest";
import { createProject } from "../../scene";
import { applyAIProjectCommands, parseAIProjectActions } from "./AIProjectCommands";

describe("AI project commands", () => {
  it("creates objects and safely updates transform and material", () => {
    const project = createProject("AI Test");
    const id = "ai-created-object";
    const result = applyAIProjectCommands(project, [
      { type: "create_object", kind: "sphere", name: "AI Sphere", position: [1, 2, 3] },
      { type: "set_transform", objectId: id, scale: [2, 2, 2] },
      { type: "set_material", objectId: id, color: "#AABBCC" }
    ], () => id);
    const object = result.project.scene.objects.find(item => item.id === id);
    expect(result.applied).toBe(3);
    expect(object?.position).toEqual([1, 2, 3]);
    expect(object?.scale).toEqual([2, 2, 2]);
    expect(object?.color).toBe("#aabbcc");
  });
  it("stores scripts as project data without executing them", () => {
    const project = createProject();
    const id = project.scene.objects[0].id;
    const result = applyAIProjectCommands(project, [{ type: "set_script", objectId: id, source: 'log("hello");' }]);
    expect(result.project.scripts?.[0]).toEqual({ objectId: id, source: 'log("hello");', enabled: true });
    expect(project.scripts).toBeUndefined();
  });
  it("removes scripts when their object is deleted", () => {
    const project = createProject();
    const id = project.scene.objects[0].id;
    const result = applyAIProjectCommands(project, [
      { type: "set_script", objectId: id, source: "" }, { type: "delete_object", objectId: id }
    ]);
    expect(result.project.scene.objects).toHaveLength(0);
    expect(result.project.scripts).toHaveLength(0);
  });
  it("rejects malformed or unsafe commands without mutating the source project", () => {
    const project = createProject();
    const id = project.scene.objects[0].id;
    expect(() => applyAIProjectCommands(project, [{ type: "set_transform", objectId: id, scale: [0, 1, 1] }])).toThrow("Invalid scale");
    expect(() => applyAIProjectCommands(project, [{ type: "run_javascript", source: "alert(1)" }])).toThrow("Unsupported AI command");
    expect(project.scene.objects[0].scale).toEqual([1, 1, 1]);
  });
  it("parses only an explicitly tagged JSON action block", () => {
    const fence = String.fromCharCode(96).repeat(3);
    const valid = "Done.\n" + fence + "nexus-actions\n" + JSON.stringify({ actions: [{ type: "create_object", kind: "box" }] }) + "\n" + fence;
    expect(parseAIProjectActions(valid)).toEqual([{ type: "create_object", kind: "box" }]);
    expect(parseAIProjectActions("ordinary assistant prose")).toBeNull();
    expect(parseAIProjectActions(fence + "nexus-actions\n" + JSON.stringify({ actions: [] }) + "\n" + fence)).toBeNull();
    expect(parseAIProjectActions(fence + "nexus-actions\n{invalid json}\n" + fence)).toBeNull();
    const oversized = { actions: Array.from({ length: 101 }, () => ({ type: "create_object", kind: "box" })) };
    expect(parseAIProjectActions(fence + "nexus-actions\n" + JSON.stringify(oversized) + "\n" + fence)).toBeNull();
  });
});
