import {describe,expect,it} from "vitest";
import {createObject,createProject,validateProject} from "./scene";
describe("NEXUS project model",()=>{
 it("creates a valid starter project",()=>{const p=createProject("Test World");expect(p.name).toBe("Test World");expect(validateProject(p)).toBe(true);expect(p.scene.objects).toHaveLength(1);});
 it("creates supported primitives",()=>{expect(createObject("sphere",2).kind).toBe("sphere");expect(createObject("plane",3).scale).toEqual([5,1,5]);});
 it("rejects unsupported formats",()=>{expect(validateProject({formatVersion:99,name:"Bad",scene:{objects:[]}})).toBe(false);});
 it("rejects malformed scene objects",()=>{expect(validateProject({formatVersion:1,name:"Bad",scene:{objects:[{id:"x",name:"bad",kind:"dragon"}]}})).toBe(false);});
});