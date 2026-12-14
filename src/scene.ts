export type PrimitiveKind = "box" | "sphere" | "plane";
export interface SceneObject { id:string; name:string; kind:PrimitiveKind; position:[number,number,number]; rotation:[number,number,number]; scale:[number,number,number]; color:string; }
export interface NexusProject { formatVersion:1; name:string; createdAt:string; updatedAt:string; scene:{objects:SceneObject[]}; }
export function createObject(kind:PrimitiveKind,index:number):SceneObject {
 return {id:crypto.randomUUID(),name:kind==="box"?`Cube ${index}`:kind==="sphere"?`Sphere ${index}`:`Plane ${index}`,kind,position:[index*1.4,kind==="plane"?-0.8:0,0],rotation:[0,0,0],scale:kind==="plane"?[5,1,5]:[1,1,1],color:kind==="plane"?"#26354d":"#6b8cff"};
}
export function createProject(name="Untitled Project"):NexusProject { const now=new Date().toISOString(); return {formatVersion:1,name,createdAt:now,updatedAt:now,scene:{objects:[createObject("box",1)]}}; }
export function validateProject(value:unknown):value is NexusProject {
 if(!value||typeof value!=="object") return false;
 const p=value as Partial<NexusProject>;
 return p.formatVersion===1&&typeof p.name==="string"&&!!p.scene&&Array.isArray(p.scene.objects)&&p.scene.objects.every(o=>!!o&&typeof o.id==="string"&&typeof o.name==="string"&&["box","sphere","plane"].includes(o.kind)&&Array.isArray(o.position)&&o.position.length===3&&o.position.every(Number.isFinite)&&Array.isArray(o.rotation)&&o.rotation.length===3&&o.rotation.every(Number.isFinite)&&Array.isArray(o.scale)&&o.scale.length===3&&o.scale.every(Number.isFinite)&&typeof o.color==="string");
}