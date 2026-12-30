import {useEffect,useMemo,useRef,useState} from "react";
import * as THREE from "three";
import {OrbitControls} from "three/examples/jsm/controls/OrbitControls.js";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {OBJLoader} from "three/examples/jsm/loaders/OBJLoader.js";
import {FBXLoader} from "three/examples/jsm/loaders/FBXLoader.js";
import {Box, CircleHelp, Code2, Copy, Download, FolderOpen, Gamepad2, Grid3X3, Layers3, Lightbulb, Pencil, Play, Plus, Save, Settings2, ShieldCheck, Sparkles, Square, StopCircle, Trash2, X} from "lucide-react";
import {createObject,createProject,validateProject,type NexusProject,type PrimitiveKind,type SceneObject} from "./scene";
import { ScriptEditor } from "./engine/scripting/ScriptEditor";
import { CloudProjectPanel } from "./engine/cloud/CloudProjectPanel";
import { ProjectLibrary, saveProjectToLibrary } from "./components/ProjectLibrary";
import { GameRuntime, createRuntimeBody, FixedStepClock } from "./engine/runtime/GameRuntime";
import { AssetManager } from "./engine/assets/AssetManager";
import { OnlineAssetStore } from "./engine/assets/OnlineAssetStore";
import { AssetStore } from "./engine/assets/AssetStore";
import { executeProjectScripts } from "./engine/scripting/ProjectScriptRunner";
import { AIChatPanel } from "./engine/ai/AIChatPanel";
import { applyAIProjectCommands } from "./engine/ai/AIProjectCommands";

const STORAGE_KEY="nexus-engine-project-v1";
async function addImportedModel(scene:THREE.Scene,file:File,assetId?:string,sceneObjectId?:string):Promise<void>{
 if(assetId){let alreadyLoaded=false;scene.traverse(child=>{if(child.userData.assetId===assetId)alreadyLoaded=true;});if(alreadyLoaded)return;}
 const extension=file.name.split(".").pop()?.toLowerCase();
 let object:THREE.Object3D;
 if(extension==="glb"||extension==="gltf"){
  const buffer=await file.arrayBuffer();
  const result=await new GLTFLoader().parseAsync(buffer,"");
  object=result.scene;
 }else if(extension==="obj"){
  object=new OBJLoader().parse(await file.text());
 }else if(extension==="fbx"){
  object=new FBXLoader().parse(await file.arrayBuffer(),"");
 }else{return;}
 object.name=file.name;
 if(assetId)object.userData.assetId=assetId;
 object.traverse(child=>{if(child instanceof THREE.Mesh){child.castShadow=true;child.receiveShadow=true;}});
 const bounds=new THREE.Box3().setFromObject(object);
 if(!bounds.isEmpty()){
  const size=bounds.getSize(new THREE.Vector3());
  const largest=Math.max(size.x,size.y,size.z);
  if(Number.isFinite(largest)&&largest>0)object.scale.multiplyScalar(2/largest);
  const center=bounds.getCenter(new THREE.Vector3());
  object.position.sub(center);
 }
 const parent=sceneObjectId?scene.children.find(child=>child.userData.sceneObjectId===sceneObjectId):undefined;
 (parent??scene).add(object);
}
type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };
export default function App(){
 const [project,setProject]=useState<NexusProject>(()=>{try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const parsed=JSON.parse(raw);if(validateProject(parsed))return parsed;}}catch{}return createProject();});
 const [selectedId,setSelectedId]=useState<string|null>(project.scene.objects[0]?.id??null);
 const [playing,setPlaying]=useState(false);
 const [scriptEditorOpen,setScriptEditorOpen]=useState(false);
 const [saved,setSaved]=useState(true);
 const [notice,setNotice]=useState("Editor ready");
 const [installPrompt,setInstallPrompt]=useState<BeforeInstallPromptEvent|null>(null);
 const [isInstalled,setIsInstalled]=useState(false);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [libraryOpen,setLibraryOpen]=useState(false);
 const [aiPanelOpen,setAiPanelOpen]=useState(false);

 const [gridVisible,setGridVisible]=useState(()=>localStorage.getItem("nexus-grid-visible")!=="false");
 const [viewportColor,setViewportColor]=useState(()=>localStorage.getItem("nexus-viewport-color")||"#0b1220");
 const [autoSave,setAutoSave]=useState(()=>localStorage.getItem("nexus-auto-save")==="true");
 const mountRef=useRef<HTMLDivElement>(null);
 const sceneRef=useRef<THREE.Scene|null>(null);
 const previousProjectRef=useRef<NexusProject|null>(null);
 const undoStackRef=useRef<NexusProject[]>([]);
 const redoStackRef=useRef<NexusProject[]>([]);
 const skipHistoryRef=useRef(false);
 const [canUndo,setCanUndo]=useState(false);
 const [canRedo,setCanRedo]=useState(false);
 useEffect(()=>{const beforeInstall=(event:Event)=>{event.preventDefault();setInstallPrompt(event as BeforeInstallPromptEvent);};const installed=()=>{setIsInstalled(true);setInstallPrompt(null);setNotice("NEXUS ENGINE installed");};window.addEventListener("beforeinstallprompt",beforeInstall);window.addEventListener("appinstalled",installed);const standalone=window.matchMedia("(display-mode: standalone)").matches||(navigator as Navigator & {standalone?:boolean}).standalone===true;setIsInstalled(standalone);return()=>{window.removeEventListener("beforeinstallprompt",beforeInstall);window.removeEventListener("appinstalled",installed);};},[]);
 const installApp=async()=>{if(!installPrompt){setNotice("Install from your browser menu: Install app or Add to Home screen.");return;}await installPrompt.prompt();const choice=await installPrompt.userChoice;setInstallPrompt(null);setNotice(choice.outcome==="accepted"?"Installation accepted":"Installation dismissed");};
 const selected=useMemo(()=>project.scene.objects.find(o=>o.id===selectedId)??null,[project.scene.objects,selectedId]);
 useEffect(()=>{const previous=previousProjectRef.current;if(!previous){previousProjectRef.current=project;return;}if(skipHistoryRef.current){skipHistoryRef.current=false;previousProjectRef.current=project;setCanUndo(undoStackRef.current.length>0);setCanRedo(redoStackRef.current.length>0);return;}if(previous!==project){undoStackRef.current=[...undoStackRef.current.slice(-99),previous];redoStackRef.current=[];previousProjectRef.current=project;setCanUndo(true);setCanRedo(false);}},[project]);
 useEffect(()=>{
  const host=mountRef.current;if(!host)return;
  const scene=new THREE.Scene();sceneRef.current=scene;scene.background=new THREE.Color(viewportColor);
  const camera=new THREE.PerspectiveCamera(55,host.clientWidth/Math.max(host.clientHeight,1),0.1,1000);camera.position.set(6,5,8);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;host.replaceChildren(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
  scene.add(new THREE.HemisphereLight(0xb9d3ff,0x263044,2));
  const key=new THREE.DirectionalLight(0xffffff,2.4);key.position.set(5,9,5);key.castShadow=true;scene.add(key);
  const grid=new THREE.GridHelper(30,30,"#3d5274","#1b2b43");if(gridVisible)scene.add(grid);
  const meshes=new Map<string,THREE.Mesh>();
  project.scene.objects.forEach(o=>{const geometry=o.kind==="sphere"?new THREE.SphereGeometry(.65,32,24):o.kind==="plane"?new THREE.BoxGeometry(1,.08,1):new THREE.BoxGeometry(1,1,1);const material=new THREE.MeshStandardMaterial({color:o.color,roughness:.55,metalness:.12});const mesh=new THREE.Mesh(geometry,material);mesh.userData.sceneObjectId=o.id;mesh.visible=!(o.assetIds?.length);mesh.position.set(...o.position);mesh.rotation.set(...o.rotation);mesh.scale.set(...o.scale);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);meshes.set(o.id,mesh);});
  const selectedMesh=selectedId?meshes.get(selectedId):undefined;
  if(selectedMesh){const edges=new THREE.EdgesGeometry(selectedMesh.geometry);const line=new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:"#f5c96a"}));line.scale.copy(selectedMesh.scale);line.position.copy(selectedMesh.position);line.rotation.copy(selectedMesh.rotation);scene.add(line);}
  const player=selectedMesh&&!project.scene.objects.find(o=>o.id===selectedId)?.kind.includes("plane")?selectedMesh:[...meshes.values()].find((_,index)=>project.scene.objects[index]?.kind!=="plane");
  const planes=project.scene.objects.filter(o=>o.kind==="plane");const floorTop=planes.length?Math.max(...planes.map(o=>o.position[1]+.04*Math.abs(o.scale[1]))):0;
  const physics=new GameRuntime({groundY:floorTop});const physicsClock=new FixedStepClock();let jumpQueued=false;const held=new Set<string>();
  let playerBody:ReturnType<typeof createRuntimeBody>|null=null;
  project.scene.objects.forEach(object=>{const mesh=meshes.get(object.id);if(!mesh)return;const isPlayer=mesh===player;const halfExtents:[number,number,number]=object.kind==="plane"?[Math.max(.05,Math.abs(mesh.scale.x)/2),Math.max(.02,.04*Math.abs(mesh.scale.y)),Math.max(.05,Math.abs(mesh.scale.z)/2)]:[(object.kind==="sphere"?.65:.5)*Math.abs(mesh.scale.x),(object.kind==="sphere"?.65:.5)*Math.abs(mesh.scale.y),(object.kind==="sphere"?.65:.5)*Math.abs(mesh.scale.z)];const body=createRuntimeBody(object.id,[mesh.position.x,mesh.position.y,mesh.position.z],halfExtents,!isPlayer);physics.addBody(body);if(isPlayer)playerBody=body;});
  if(playing&&project.scripts?.length){const results=executeProjectScripts(project,physics);const failures=results.filter(result=>!result.ok);if(failures.length)console.warn("NEXUS project script errors:",failures);}
  const onKeyDown=(event:KeyboardEvent)=>{const keyName=event.key.toLowerCase();if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"," "].includes(keyName))event.preventDefault();if(keyName===" "&&!held.has(" "))jumpQueued=true;held.add(keyName);if(keyName==="escape"&&playing)setPlaying(false);};
  const onKeyUp=(event:KeyboardEvent)=>held.delete(event.key.toLowerCase());
  if(playing){window.addEventListener("keydown",onKeyDown);window.addEventListener("keyup",onKeyUp);}
  let frame=0;let previousTime=0;const render=(time:number)=>{if(playing&&player&&playerBody&&previousTime){const frameDelta=Math.min(time-previousTime,100)/1000;let moveX=(held.has("d")||held.has("arrowright")?1:0)-(held.has("a")||held.has("arrowleft")?1:0);let moveZ=(held.has("s")||held.has("arrowdown")?1:0)-(held.has("w")||held.has("arrowup")?1:0);physicsClock.advance(frameDelta,delta=>{physics.step(delta,{moveX,moveZ,jump:jumpQueued});jumpQueued=false;});player.position.set(...playerBody.position);controls.target.lerp(player.position,.08);}previousTime=time;controls.update();renderer.render(scene,camera);frame=requestAnimationFrame(render);};frame=requestAnimationFrame(render);
  const resize=()=>{if(!host.isConnected)return;camera.aspect=host.clientWidth/Math.max(host.clientHeight,1);camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);};const observer=new ResizeObserver(resize);observer.observe(host);
  return()=>{if(sceneRef.current===scene)sceneRef.current=null;cancelAnimationFrame(frame);window.removeEventListener("keydown",onKeyDown);window.removeEventListener("keyup",onKeyUp);observer.disconnect();controls.dispose();renderer.dispose();meshes.forEach(m=>{m.geometry.dispose();(m.material as THREE.Material).dispose();});host.replaceChildren();};
 },[project.scene.objects,selectedId,playing,gridVisible,viewportColor]);
 useEffect(()=>{
  let active=true;
  const store=new AssetStore();
  void (async()=>{
   try{
    const attachedObjects=project.scene.objects.filter(object=>object.assetIds?.length);
    if(!attachedObjects.length||!sceneRef.current)return;
    const records=await store.list();
    const recordsById=new Map(records.filter(item=>item.kind==="model").map(item=>[item.id,item]));
    for(const object of attachedObjects){
     for(const assetId of object.assetIds??[]){
      const record=recordsById.get(assetId);
      if(!record)continue;
      const blob=await store.get(record.id);
      if(!active||!blob||!sceneRef.current)continue;
      const file=new File([blob],record.name,{type:record.mimeType});
      await addImportedModel(sceneRef.current,file,record.id,object.id);
     }
    }
   }catch(error){console.error("NEXUS attached model loading failed:",error);}
  })();
  return()=>{active=false;};
 },[project.scene.objects,selectedId,playing,gridVisible,viewportColor]);
 const update=(patch:Partial<SceneObject>)=>{if(!selected)return;setProject(p=>({...p,updatedAt:new Date().toISOString(),scene:{objects:p.scene.objects.map(o=>o.id===selected.id?{...o,...patch}:o)}}));setSaved(false);};
 const add=(kind:PrimitiveKind)=>{const item=createObject(kind,project.scene.objects.length+1);setProject(p=>({...p,updatedAt:new Date().toISOString(),scene:{objects:[...p.scene.objects,item]}}));setSelectedId(item.id);setSaved(false);setNotice(`${item.name} added`);};
 const undo=()=>{const previous=undoStackRef.current.pop();if(!previous){setNotice("Nothing to undo");return;}redoStackRef.current.push(project);setCanRedo(true);setCanUndo(undoStackRef.current.length>0);skipHistoryRef.current=true;previousProjectRef.current=previous;setProject(previous);setSelectedId(previous.scene.objects.some(o=>o.id===selectedId)?selectedId:previous.scene.objects[0]?.id??null);setSaved(false);setNotice("Undo completed");};
 const redo=()=>{const next=redoStackRef.current.pop();if(!next){setNotice("Nothing to redo");return;}undoStackRef.current.push(project);setCanUndo(true);setCanRedo(redoStackRef.current.length>0);skipHistoryRef.current=true;previousProjectRef.current=next;setProject(next);setSelectedId(next.scene.objects.some(o=>o.id===selectedId)?selectedId:next.scene.objects[0]?.id??null);setSaved(false);setNotice("Redo completed");};
 const save=()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(project));setSaved(true);setNotice("Project saved on this device");}catch{setNotice("Save failed: browser storage is unavailable");}};
 const newProject=()=>{if(!window.confirm("Create a new project? The current project will first be saved to the local project library."))return;try{saveProjectToLibrary(project);}catch(error){setNotice(error instanceof Error?error.message:"Could not back up the current project.");return;}const next=createProject();setProject(next);setSelectedId(next.scene.objects[0]?.id??null);setSaved(false);setNotice("New project created. Previous project backed up to the library.");};
 const renameSelected=()=>{if(!selected)return;const name=window.prompt("Rename object",selected.name);if(name===null)return;const clean=name.trim();if(!clean){setNotice("Name cannot be empty");return;}update({name:clean});setNotice("Object renamed");};
 const duplicateSelected=()=>{if(!selected)return;const copy={...selected,id:crypto.randomUUID(),name:selected.name+" Copy",position:[selected.position[0]+1,selected.position[1],selected.position[2]] as [number,number,number]};setProject(p=>({...p,updatedAt:new Date().toISOString(),scene:{objects:[...p.scene.objects,copy]}}));setSelectedId(copy.id);setSaved(false);setNotice("Object duplicated");};
 const remove=()=>{if(!selected)return;if(!window.confirm(`Delete ${selected.name}? This cannot be undone.`))return;const next=project.scene.objects.filter(o=>o.id!==selected.id);setProject(p=>({...p,updatedAt:new Date().toISOString(),scene:{objects:next}}));setSelectedId(next[0]?.id??null);setSaved(false);setNotice("Object deleted");};
 useEffect(()=>{if(autoSave&&!saved){const id=window.setTimeout(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(project));setSaved(true);setNotice("Auto-saved on this device");}catch{setNotice("Auto-save failed: browser storage unavailable");}},700);return()=>window.clearTimeout(id);}},[autoSave,project,saved]);
 const updateSettings=(key:string,value:string)=>{localStorage.setItem(key,value);};
 const download=()=>{const blob=new Blob([JSON.stringify(project,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${project.name.replace(/[^a-z0-9-_]/gi,"-")}.nexus.json`;a.click();URL.revokeObjectURL(url);setNotice("Project JSON exported");};
 const importFile=()=>{const input=document.createElement("input");input.type="file";input.accept=".json,.nexus.json,application/json";input.onchange=async()=>{const file=input.files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(!validateProject(parsed))throw new Error("Unsupported or invalid project file");setProject(parsed);setSelectedId(parsed.scene.objects[0]?.id??null);setSaved(false);setNotice("Project imported");}catch(e){setNotice(e instanceof Error?e.message:"Import failed");}};input.click();};

 const vectorField=(label:string,key:"position"|"rotation"|"scale")=><div className="field"><label>{label}</label><div className="vector">{selected?.[key].map((v,i)=><input key={i} aria-label={`${label} ${"XYZ"[i]}`} type="number" step="0.1" value={Number(v.toFixed(2))} onChange={e=>{const arr=[...selected[key]] as [number,number,number];arr[i]=Number(e.target.value);update({[key]:arr});}}/>)}</div></div>;
 return <div className="app-shell">
  <header className="topbar"><div className="brand"><div className="brand-mark"><img src="/icon-source.webp" alt="NEXUS ENGINE logo" /></div><div><strong>NEXUS ENGINE</strong><small>POWERED BY LUMONEXA</small></div></div><div className="project-title"><span className="live-dot"/><input aria-label="Project name" value={project.name} onChange={e=>{setProject(p=>({...p,name:e.target.value}));setSaved(false);}}/></div><div className="top-actions"><button onClick={undo} title="Undo last project change" disabled={!canUndo}>Undo</button><button onClick={redo} title="Redo project change" disabled={!canRedo}>Redo</button><button onClick={newProject} title="New project"><Plus size={16}/> New</button><button onClick={()=>setSettingsOpen(true)} title="Editor settings"><Settings2 size={16}/> Settings</button><button className="icon-btn" onClick={()=>setAiPanelOpen(true)} title="Open AI Bridge" aria-label="Open AI Bridge"><Sparkles size={17}/></button>{!isInstalled&&<button onClick={installApp} title="Install NEXUS ENGINE"><Download size={16}/> Install</button>}<button type="button" aria-label="Open project library" aria-haspopup="dialog" onClick={()=>{setNotice("Opening project library…");setLibraryOpen(true);}}><FolderOpen size={16}/> Projects</button><button onClick={importFile} title="Import a .nexus.json file">Import</button><button onClick={save}><Save size={16}/> Save</button><button onClick={download} className="icon-btn" aria-label="Export project"><Download size={17}/></button></div></header>
  <div className="workspace">
   <aside className="left-panel"><div className="panel-heading"><Layers3 size={15}/> SCENE HIERARCHY <button className="tiny" onClick={()=>add("box")} aria-label="Add object"><Plus size={15}/></button></div><div className="scene-list">{project.scene.objects.map(o=><button key={o.id} className={selectedId===o.id?"scene-item active":"scene-item"} onClick={()=>setSelectedId(o.id)}><Box size={15}/><span>{o.name}</span></button>)}</div><div className="hierarchy-actions"><button onClick={renameSelected} disabled={!selectedId}><Pencil size={13}/> Rename</button><button onClick={duplicateSelected} disabled={!selectedId}><Copy size={13}/> Duplicate</button><button onClick={remove} disabled={!selectedId}><Trash2 size={13}/> Delete</button></div><div className="panel-heading assets-heading"><Grid3X3 size={15}/> CREATE OBJECTS</div><div className="create-grid"><button onClick={()=>add("box")}><Box/>Cube</button><button onClick={()=>add("sphere")}><CircleHelp/>Sphere</button><button onClick={()=>add("plane")}><Square/>Plane</button></div><div className="left-note"><ShieldCheck size={15}/> Local project data stays in this browser until exported.</div></aside>
   <main className="viewport-area"><div className="viewport-toolbar"><span><Grid3X3 size={14}/> 3D VIEWPORT</span><div><button onClick={()=>setGridVisible(v=>{const next=!v;updateSettings("nexus-grid-visible",String(next));return next;})} title="Toggle grid">{gridVisible?"Grid on":"Grid off"}</button><button onClick={()=>setSettingsOpen(true)} title="Viewport settings"><Settings2 size={15}/></button><button onClick={()=>setNotice("Renderer: Three.js WebGL") }><Lightbulb size={15}/></button></div></div><div className="viewport" ref={mountRef}><div className="viewport-hint">Drag to orbit · Scroll to zoom · Right-drag to pan</div>{playing&&<div className="play-banner">PLAY TEST · WASD / ARROWS MOVE · SPACE JUMP · ESC STOP</div>}</div><div className="bottom-bar"><span><span className="status-dot"/>{notice}</span><span>{project.scene.objects.length} objects · {saved?"Saved":"Unsaved changes"}</span></div></main>
   <aside className="right-panel"><div className="panel-heading"><Settings2 size={15}/> INSPECTOR</div>{selected?<><div className="object-name"><span className="object-icon"><Box size={18}/></span><div><strong>{selected.name}</strong><small>{selected.kind.toUpperCase()}</small></div><button className="tiny" onClick={renameSelected} aria-label="Rename selected object"><Pencil size={15}/></button><button className="tiny" onClick={duplicateSelected} aria-label="Duplicate selected object"><Copy size={15}/></button><button className="tiny danger" onClick={remove} aria-label="Delete selected object"><Trash2 size={15}/></button></div><div className="inspector-section"><h3>TRANSFORM</h3>{vectorField("Position","position")}{vectorField("Rotation","rotation")}{vectorField("Scale","scale")}</div><div className="inspector-section"><h3>APPEARANCE</h3><div className="field"><label htmlFor="object-color">Base color</label><input id="object-color" type="color" value={selected.color} onChange={e=>update({color:e.target.value})}/></div></div></>:<div className="empty-inspector">Select an object to inspect its properties.</div>}<div className="inspector-section ai-card"><div className="ai-heading"><Sparkles size={16}/> AI BRIDGE</div><p>Connect an OpenAI-compatible provider to chat about your game project and development workflow.</p><button className="ai-open-button" onClick={()=>setAiPanelOpen(true)}>Open AI Bridge</button></div><AssetManager selectedObjectId={selectedId} attachedAssetIds={selected?.assetIds??[]} onAttach={assetId=>{if(!selected)return;update({assetIds:[...new Set([...(selected.assetIds??[]),assetId])]});setNotice("Model asset attached to "+selected.name);}}/><OnlineAssetStore/><CloudProjectPanel project={project} onLoad={loaded=>{if(!validateProject(loaded)){setNotice("Invalid cloud project format");return;}setProject(loaded);setSelectedId(loaded.scene.objects[0]?.id??null);setSaved(false);setNotice("Cloud project loaded");}}/></aside>
  </div>
  <footer className="footer"><span><Code2 size={13}/> NEXUS ENGINE · GAME ENGINE PREVIEW 0.1.1</span><span><button className="run-button" onClick={()=>setScriptEditorOpen(true)}><Code2 size={15}/> Script Editor</button> {playing?<button className="run-button stop" onClick={()=>setPlaying(false)}><StopCircle size={15}/> Stop Preview</button>:<button className="run-button" onClick={()=>setPlaying(true)}><Play size={15}/> Play Test</button>}</span><span><Gamepad2 size={14}/> Web editor foundation</span></footer>
  {settingsOpen&&<div className="settings-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSettingsOpen(false);}}><section className="settings-dialog" role="dialog" aria-modal="true" aria-label="Editor settings"><header><div><strong>EDITOR SETTINGS</strong><small>NEXUS ENGINE preferences</small></div><button className="tiny" onClick={()=>setSettingsOpen(false)} aria-label="Close settings"><X size={18}/></button></header><div className="settings-content"><label className="setting-row"><span><strong>Auto-save project</strong><small>Save local changes automatically on this device</small></span><input type="checkbox" checked={autoSave} onChange={e=>{setAutoSave(e.target.checked);updateSettings("nexus-auto-save",String(e.target.checked));setNotice(e.target.checked?"Auto-save enabled":"Auto-save disabled");}}/></label><label className="setting-row"><span><strong>Show viewport grid</strong><small>Toggle the 3D reference grid</small></span><input type="checkbox" checked={gridVisible} onChange={e=>{setGridVisible(e.target.checked);updateSettings("nexus-grid-visible",String(e.target.checked));}}/></label><label className="setting-row"><span><strong>Viewport background</strong><small>Choose the 3D workspace background</small></span><input type="color" value={viewportColor} onChange={e=>{setViewportColor(e.target.value);updateSettings("nexus-viewport-color",e.target.value);}}/></label><div className="settings-info">Project files are stored locally in this browser. Export a .nexus.json backup regularly. These settings are saved on this device.</div></div><footer><button onClick={()=>{setGridVisible(true);setViewportColor("#0b1220");setAutoSave(false);updateSettings("nexus-grid-visible","true");updateSettings("nexus-viewport-color","#0b1220");updateSettings("nexus-auto-save","false");setNotice("Settings reset to defaults");}}>Reset defaults</button><button className="settings-done" onClick={()=>setSettingsOpen(false)}>Done</button></footer></section></div>}
  {libraryOpen&&<ProjectLibrary project={project} onLoad={loaded=>{if(!validateProject(loaded)){setNotice("Invalid project format");return;}setProject(loaded);setSelectedId(loaded.scene.objects[0]?.id??null);setSaved(false);setNotice("Project opened from local library");}} onClose={()=>setLibraryOpen(false)}/>}
  <AIChatPanel open={aiPanelOpen} projectContext={JSON.stringify({name:project.name,objects:project.scene.objects,scripts:project.scripts??[]})} onClose={()=>setAiPanelOpen(false)} onApplyActions={actions=>{const result=applyAIProjectCommands(project,actions);setProject(result.project);const created=result.project.scene.objects[result.project.scene.objects.length-1];if(created)setSelectedId(created.id);setSaved(false);setNotice(`${result.applied} AI project action(s) applied`);}}/>

  {scriptEditorOpen&&<ScriptEditor key={selected?.id??"no-selection"} initialPosition={selected?.position??[0,0,0]} initialSource={project.scripts?.find(script=>script.objectId===selected?.id)?.source} onApply={(position,source)=>{if(selected){update({position});setProject(p=>({...p,updatedAt:new Date().toISOString(),scripts:[...(p.scripts??[]).filter(script=>script.objectId!==selected.id),{objectId:selected.id,source,enabled:true}]}));}setNotice("Script executed and saved with this project");}} onClose={()=>setScriptEditorOpen(false)}/>}
 </div>;
}