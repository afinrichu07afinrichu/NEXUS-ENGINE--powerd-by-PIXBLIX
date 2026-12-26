import { describe, expect, it } from "vitest";
import { createProject } from "../../scene";
import {
  collaborationTopic,
  createProjectUpdateMessage,
  parseProjectUpdateMessage,
} from "./CollaborationProtocol";

describe("project collaboration protocol", () => {
  const projectId = "123e4567-e89b-42d3-a456-426614174000";

  it("creates a scoped private channel topic", () => {
    expect(collaborationTopic(projectId)).toBe(`nexus-project:${projectId}`);
    expect(() => collaborationTopic("not-a-uuid")).toThrow();
  });

  it("accepts only newer valid updates from another collaborator", () => {
    const project = createProject();
    const message = createProjectUpdateMessage(projectId, "user-2", 4, project);
    expect(parseProjectUpdateMessage(message, projectId, 3, "user-1")).toEqual(message);
    expect(parseProjectUpdateMessage(message, projectId, 4, "user-1")).toBeNull();
    expect(parseProjectUpdateMessage(message, projectId, 0, "user-2")).toBeNull();
    expect(parseProjectUpdateMessage(message, "different-project", 0, "user-1")).toBeNull();
  });

  it("rejects malformed or oversized updates", () => {
    const project = createProject();
    expect(() => createProjectUpdateMessage(projectId, "user-2", 0, project)).toThrow();
    expect(parseProjectUpdateMessage({ ...project, revision: 1 }, projectId, 0, "user-1")).toBeNull();
    const huge = { ...project, name: "x".repeat(300_000) };
    expect(() => createProjectUpdateMessage(projectId, "user-2", 1, huge)).toThrow();
  });
});
