const MAX_PROJECT_NAME_LENGTH = 120;
const MAX_OBJECTS = 10000;
const MAX_SCRIPTS = 1000;
const MAX_SCRIPT_SOURCE_LENGTH = 100000;
const MAX_VECTOR_COMPONENT = 1000000;
const COLOR = /^#[0-9a-fA-F]{6}$/;

function vector3(value) {
  return Array.isArray(value) && value.length === 3 &&
    value.every(component => typeof component === "number" &&
      Number.isFinite(component) && Math.abs(component) <= MAX_VECTOR_COMPONENT);
}

/** Strict, dependency-free validation for untrusted exported project JSON. */
export function validateNexusExportProject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (value.formatVersion !== 1 || typeof value.name !== "string" ||
      value.name.trim().length === 0 || value.name.length > MAX_PROJECT_NAME_LENGTH ||
      typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      typeof value.updatedAt !== "string" || !Number.isFinite(Date.parse(value.updatedAt)) ||
      !value.scene || typeof value.scene !== "object" ||
      !Array.isArray(value.scene.objects) || value.scene.objects.length > MAX_OBJECTS) return false;

  const ids = new Set();
  for (const object of value.scene.objects) {
    if (!object || typeof object !== "object" || Array.isArray(object) ||
        typeof object.id !== "string" || !object.id.trim() || ids.has(object.id) ||
        typeof object.name !== "string" || !object.name.trim() || object.name.length > 120 ||
        !["box", "sphere", "plane"].includes(object.kind) ||
        !vector3(object.position) || !vector3(object.rotation) || !vector3(object.scale) ||
        object.scale.some(component => component <= 0) ||
        typeof object.color !== "string" || !COLOR.test(object.color)) return false;
    ids.add(object.id);
  }

  if (value.scripts === undefined) return true;
  if (!Array.isArray(value.scripts) || value.scripts.length > MAX_SCRIPTS) return false;
  const scripted = new Set();
  for (const script of value.scripts) {
    if (!script || typeof script !== "object" || Array.isArray(script) ||
        typeof script.objectId !== "string" || !ids.has(script.objectId) ||
        scripted.has(script.objectId) || typeof script.source !== "string" ||
        script.source.length > MAX_SCRIPT_SOURCE_LENGTH || typeof script.enabled !== "boolean") return false;
    scripted.add(script.objectId);
  }
  return true;
}
