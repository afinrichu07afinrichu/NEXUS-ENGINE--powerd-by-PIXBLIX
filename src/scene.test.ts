import {describe,expect,it} from "vitest";
import {createObject,createProject,validateProject} from "./scene";

describe("NEXUS project model",()=>{
 it("creates a valid starter project",()=>{
  const project=createProject("Test World");
  expect(project.name).toBe("Test World");
  expect(validateProject(project)).toBe(true);
  expect(project.scene.objects).toHaveLength(1);
 });
 it("creates supported primitives",()=>{
  expect(createObject("sphere",2).kind).toBe("sphere");
  expect(createObject("plane",3).scale).toEqual([5,1,5]);
 });
 it("rejects unsupported formats",()=>{
  expect(validateProject({formatVersion:99,name:"Bad",scene:{objects:[]}})).toBe(false);
 });
 it("rejects malformed scene objects",()=>{
  expect(validateProject({formatVersion:1,name:"Bad",scene:{objects:[{id:"x",name:"bad",kind:"dragon"}]}})).toBe(false);
 });
 it("accepts stable asset references and rejects malformed or duplicate references",()=>{\n  const project=createProject();\n  project.scene.objects[0].assetIds=["asset-model-1","asset-texture-1"];\n  expect(validateProject(project)).toBe(true);\n  project.scene.objects[0].assetIds=["asset-model-1","asset-model-1"];\n  expect(validateProject(project)).toBe(false);\n  project.scene.objects[0].assetIds=[""];\n  expect(validateProject(project)).toBe(false);\n  project.scene.objects[0].assetIds=Array.from({length:1_001},(_,index)=>`asset-${index}`);\n  expect(validateProject(project)).toBe(false);\n });\n it("rejects duplicate object identifiers",()=>{
  const project=createProject();
  project.scene.objects.push({...project.scene.objects[0]});
  expect(validateProject(project)).toBe(false);
 });
 it("rejects non-finite or excessively large transforms",()=>{
  const project=createProject();
  project.scene.objects[0].position[0]=Number.POSITIVE_INFINITY;
  expect(validateProject(project)).toBe(false);
  project.scene.objects[0].position[0]=1_000_001;
  expect(validateProject(project)).toBe(false);
 });
 it("rejects zero or negative scale and invalid colors",()=>{
  const project=createProject();
  project.scene.objects[0].scale[1]=0;
  expect(validateProject(project)).toBe(false);
  project.scene.objects[0].scale=[1,1,1];
  project.scene.objects[0].color="url(javascript:alert(1))";
  expect(validateProject(project)).toBe(false);
 });
 it("rejects oversized or blank project names",()=>{
  const project=createProject(" ");
  expect(validateProject(project)).toBe(false);
  project.name="x".repeat(121);
  expect(validateProject(project)).toBe(false);
 });
 it("rejects invalid timestamps and excessive object counts",()=>{
  const project=createProject();
  project.updatedAt="not-a-date";
  expect(validateProject(project)).toBe(false);
  project.updatedAt=new Date().toISOString();
  project.scene.objects=Array.from({length:10_001},(_,index)=>createObject("box",index));
  expect(validateProject(project)).toBe(false);
 });
 it("accepts valid project scripts attached to scene objects",()=>{
  const project=createProject();
  project.scripts=[{objectId:project.scene.objects[0].id,source:'log("ready");',enabled:true}];
  expect(validateProject(project)).toBe(true);
 });
 it("rejects scripts for missing objects, duplicate bindings and oversized source",()=>{
  const project=createProject();
  const id=project.scene.objects[0].id;
  project.scripts=[{objectId:"missing",source:"",enabled:true}];
  expect(validateProject(project)).toBe(false);
  project.scripts=[{objectId:id,source:"",enabled:true},{objectId:id,source:"",enabled:false}];
  expect(validateProject(project)).toBe(false);
  project.scripts=[{objectId:id,source:"x".repeat(100_001),enabled:true}];
  expect(validateProject(project)).toBe(false);
 });
});
