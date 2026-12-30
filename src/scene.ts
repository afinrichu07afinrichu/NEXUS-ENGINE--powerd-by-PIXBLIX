export type PrimitiveKind = "box" | "sphere" | "plane";
export interface SceneObject { id:string; name:string; kind:PrimitiveKind; position:[number,number,number]; rotation:[number,number,number]; scale:[number,number,number]; color:string; assetIds?: string[]; }
export interface ProjectScript { objectId: string; source: string; enabled: boolean; }
export interface NexusProject { formatVersion:1; name:string; createdAt:string; updatedAt:string; scene:{objects:SceneObject[]}; scripts?: ProjectScript[]; }

const MAX_PROJECT_NAME_LENGTH = 120;
const MAX_OBJECTS = 10_000;
const MAX_SCRIPTS = 1_000;
const MAX_SCRIPT_SOURCE_LENGTH = 100_000;
const MAX_VECTOR_COMPONENT = 1_000_000;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function isVector3(value: unknown): value is [number, number, number] {
 return Array.isArray(value) &&
  value.length === 3 &&
  value.every(component => typeof component === "number" && Number.isFinite(component) && Math.abs(component) <= MAX_VECTOR_COMPONENT);
}

function isTimestamp(value: unknown): value is string {
 return typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));
}

export function createObject(kind:PrimitiveKind,index:number):SceneObject {
 return {id:crypto.randomUUID(),name:kind==="box"?`Cube ${index}`:kind==="sphere"?`Sphere ${index}`:`Plane ${index}`,kind,position:[index*1.4,kind==="plane"?-0.8:0,0],rotation:[0,0,0],scale:kind==="plane"?[5,1,5]:[1,1,1],color:kind==="plane"?"#26354d":"#6b8cff"};
}
export function createProject(name="Untitled Project"):NexusProject { const now=new Date().toISOString(); return {formatVersion:1,name,createdAt:now,updatedAt:now,scene:{objects:[createObject("box",1)]}}; }

/**
 * Validate imported, locally saved and cloud-loaded project data before it
 * enters editor state. Treat all external project JSON as untrusted input.
 */
export function validateProject(value:unknown):value is NexusProject {
 if (!value || typeof value !== "object" || Array.isArray(value)) return false;
 const project = value as Partial<NexusProject>;
 if (project.formatVersion !== 1 ||
     typeof project.name !== "string" ||
     project.name.trim().length === 0 ||
     project.name.length > MAX_PROJECT_NAME_LENGTH ||
     !isTimestamp(project.createdAt) ||
     !isTimestamp(project.updatedAt) ||
     !project.scene || typeof project.scene !== "object" ||
     !Array.isArray(project.scene.objects) ||
     project.scene.objects.length > MAX_OBJECTS) return false;

 const ids = new Set<string>();
 const validObjects = project.scene.objects.every((item: unknown) => {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const object = item as Partial<SceneObject>;
  if (typeof object.id !== "string" || object.id.trim().length === 0 || ids.has(object.id) ||
      typeof object.name !== "string" || object.name.trim().length === 0 || object.name.length > 120 ||
      (object.kind !== "box" && object.kind !== "sphere" && object.kind !== "plane") ||
      !isVector3(object.position) || !isVector3(object.rotation) || !isVector3(object.scale) ||
      object.scale.some(component => component <= 0) ||
      typeof object.color !== "string" || !COLOR_PATTERN.test(object.color) ||
      (object.assetIds !== undefined && (!Array.isArray(object.assetIds) || object.assetIds.length > 1_000 ||
       object.assetIds.some((assetId, index) => typeof assetId !== "string" || !assetId.trim() || assetId.length > 128 || object.assetIds!.indexOf(assetId) !== index)))) return false;
  ids.add(object.id);
  return true;
 });
 if (!validObjects) return false;
 if (project.scripts === undefined) return true;
 if (!Array.isArray(project.scripts) || project.scripts.length > MAX_SCRIPTS) return false;
 const scriptedObjects = new Set<string>();
 return project.scripts.every((item: unknown) => {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const script = item as Partial<ProjectScript>;
  if (typeof script.objectId !== "string" || !ids.has(script.objectId) ||
      scriptedObjects.has(script.objectId) || typeof script.source !== "string" ||
      script.source.length > MAX_SCRIPT_SOURCE_LENGTH || typeof script.enabled !== "boolean") return false;
  scriptedObjects.add(script.objectId);
  return true;
 });
}
