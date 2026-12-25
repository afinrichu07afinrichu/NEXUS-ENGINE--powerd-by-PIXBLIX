import { createObject, validateProject, type NexusProject, type PrimitiveKind, type SceneObject } from "../../scene";

export type AIProjectCommand =
  | { type: "create_object"; kind: PrimitiveKind; name?: string; position?: [number, number, number] }
  | { type: "rename_object"; objectId: string; name: string }
  | { type: "set_transform"; objectId: string; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] }
  | { type: "set_material"; objectId: string; color: string }
  | { type: "set_script"; objectId: string; source: string; enabled?: boolean }
  | { type: "delete_object"; objectId: string };

export interface AICommandResult { project: NexusProject; applied: number; }

const MAX_COMMANDS = 100;
const MAX_NAME_LENGTH = 120;
const MAX_SCRIPT_LENGTH = 100_000;
const COLOR = /^#[0-9a-fA-F]{6}$/;

function vector(value: unknown, positive = false): value is [number, number, number] {
  return Array.isArray(value) && value.length === 3 &&
    value.every(part => typeof part === "number" && Number.isFinite(part) &&
      Math.abs(part) <= 1_000_000 && (!positive || part > 0));
}
function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function requireObject(objects: SceneObject[], id: unknown): SceneObject {
  if (typeof id !== "string") throw new Error("AI action requires an objectId.");
  const found = objects.find(item => item.id === id);
  if (!found) throw new Error("AI action references an unknown object.");
  return found;
}

/** Applies validated AI-generated editor commands to a copy of the current project. */
export function applyAIProjectCommands(
  current: NexusProject,
  input: unknown,
  createId: () => string = () => crypto.randomUUID()
): AICommandResult {
  if (!validateProject(current)) throw new Error("Current project is invalid.");
  const commands = Array.isArray(input) ? input : record(input) && Array.isArray(input.actions) ? input.actions : null;
  if (!commands || commands.length === 0 || commands.length > MAX_COMMANDS) {
    throw new Error("AI actions must contain between 1 and 100 commands.");
  }
  const next = JSON.parse(JSON.stringify(current)) as NexusProject;
  next.scripts ??= [];

  for (const raw of commands) {
    if (!record(raw) || typeof raw.type !== "string") throw new Error("Malformed AI command.");
    switch (raw.type) {
      case "create_object": {
        if (raw.kind !== "box" && raw.kind !== "sphere" && raw.kind !== "plane") throw new Error("Unsupported object kind.");
        const item = createObject(raw.kind, next.scene.objects.length + 1);
        item.id = createId();
        if (raw.name !== undefined) {
          if (typeof raw.name !== "string" || !raw.name.trim() || raw.name.length > MAX_NAME_LENGTH) throw new Error("Invalid object name.");
          item.name = raw.name.trim();
        }
        if (raw.position !== undefined) {
          if (!vector(raw.position)) throw new Error("Invalid object position.");
          item.position = [...raw.position];
        }
        next.scene.objects.push(item);
        break;
      }
      case "rename_object": {
        const object = requireObject(next.scene.objects, raw.objectId);
        if (typeof raw.name !== "string" || !raw.name.trim() || raw.name.length > MAX_NAME_LENGTH) throw new Error("Invalid object name.");
        object.name = raw.name.trim();
        break;
      }
      case "set_transform": {
        const object = requireObject(next.scene.objects, raw.objectId);
        for (const key of ["position", "rotation", "scale"] as const) {
          const value = raw[key];
          if (value === undefined) continue;
          if (!vector(value, key === "scale")) throw new Error("Invalid " + key + " for object " + object.name + ".");
          object[key] = [...value];
        }
        break;
      }
      case "set_material": {
        const object = requireObject(next.scene.objects, raw.objectId);
        if (typeof raw.color !== "string" || !COLOR.test(raw.color)) throw new Error("Material color must be a six-digit hex color.");
        object.color = raw.color.toLowerCase();
        break;
      }
      case "set_script": {
        const object = requireObject(next.scene.objects, raw.objectId);
        if (typeof raw.source !== "string" || raw.source.length > MAX_SCRIPT_LENGTH ||
            (raw.enabled !== undefined && typeof raw.enabled !== "boolean")) throw new Error("Invalid script payload.");
        next.scripts = next.scripts.filter(script => script.objectId !== object.id);
        next.scripts.push({ objectId: object.id, source: raw.source, enabled: raw.enabled ?? true });
        break;
      }
      case "delete_object": {
        const object = requireObject(next.scene.objects, raw.objectId);
        next.scene.objects = next.scene.objects.filter(item => item.id !== object.id);
        next.scripts = next.scripts.filter(script => script.objectId !== object.id);
        break;
      }
      default: throw new Error("Unsupported AI command: " + raw.type);
    }
  }
  next.updatedAt = new Date().toISOString();
  if (!validateProject(next)) throw new Error("AI actions produced an invalid project; no changes were applied.");
  return { project: next, applied: commands.length };
}

/** Extracts only an explicitly tagged action block; ordinary AI prose is never executed. */
export function parseAIProjectActions(content: string): unknown | null {
  const pattern = new RegExp("\\x60{3}nexus-actions\\s*\\n([\\s\\S]*?)\\n\\x60{3}", "i");
  const match = pattern.exec(content);
  if (!match) return null;
  try {
    const parsed: unknown = JSON.parse(match[1]);
    return record(parsed) && Array.isArray(parsed.actions) && parsed.actions.length > 0 && parsed.actions.length <= MAX_COMMANDS
      ? parsed.actions
      : null;
  } catch { return null; }
}
