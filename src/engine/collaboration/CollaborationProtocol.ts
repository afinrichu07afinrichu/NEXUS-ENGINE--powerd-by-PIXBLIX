import { validateProject, type NexusProject } from "../../scene";

export const COLLABORATION_MAX_PAYLOAD_BYTES = 256 * 1024;

export interface ProjectUpdateMessage {
  projectId: string;
  senderId: string;
  revision: number;
  updatedAt: string;
  project: NexusProject;
}

export function collaborationTopic(projectId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    throw new Error("Invalid collaboration project id");
  }
  return `nexus-project:${projectId.toLowerCase()}`;
}

export function createProjectUpdateMessage(
  projectId: string,
  senderId: string,
  revision: number,
  project: NexusProject,
): ProjectUpdateMessage {
  if (!projectId || !senderId || !Number.isSafeInteger(revision) || revision < 1 || !validateProject(project)) {
    throw new Error("Invalid collaboration update");
  }
  const message: ProjectUpdateMessage = {
    projectId,
    senderId,
    revision,
    updatedAt: new Date().toISOString(),
    project,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(message)).byteLength;
  if (bytes > COLLABORATION_MAX_PAYLOAD_BYTES) {
    throw new Error("Collaboration update exceeds the 256 KB limit");
  }
  return message;
}

export function parseProjectUpdateMessage(
  value: unknown,
  expectedProjectId: string,
  currentRevision: number,
  ownUserId: string,
): ProjectUpdateMessage | null {
  if (!value || typeof value !== "object") return null;
  const message = value as Partial<ProjectUpdateMessage>;
  if (message.projectId !== expectedProjectId || message.senderId === ownUserId ||
      !message.senderId || typeof message.senderId !== "string" ||
      !Number.isSafeInteger(message.revision) || (message.revision ?? 0) <= currentRevision ||
      typeof message.updatedAt !== "string" || !Number.isFinite(Date.parse(message.updatedAt)) ||
      !validateProject(message.project)) return null;
  const bytes = new TextEncoder().encode(JSON.stringify(message)).byteLength;
  if (bytes > COLLABORATION_MAX_PAYLOAD_BYTES) return null;
  return message as ProjectUpdateMessage;
}
