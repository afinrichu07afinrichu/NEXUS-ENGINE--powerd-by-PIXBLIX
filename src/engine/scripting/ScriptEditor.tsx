import { useState } from "react";
import * as THREE from "three";
import { ScriptRuntime } from "./ScriptRuntime";

interface ScriptEditorProps {
  initialPosition: [number, number, number];
  initialSource?: string;
  onApply: (position: [number, number, number], source: string) => void;
  onClose: () => void;
}

const starter = `// NEXUS Script — safe gameplay commands
log("Level started");
move(0, 1, 0);
setVelocity(0, 0, 0);`;

export function ScriptEditor({ initialPosition, initialSource, onApply, onClose }: ScriptEditorProps) {
  const [source, setSource] = useState(initialSource ?? starter);
  const [output, setOutput] = useState<string[]>(["Ready. Commands: log, move, setPosition, setVelocity."]);
  const [error, setError] = useState("");
  const run = () => {
    const position = new THREE.Vector3(...initialPosition);
    const velocity = new THREE.Vector3();
    const result = new ScriptRuntime().execute(source, { position, velocity });
    setOutput(result.logs.length ? result.logs : [result.ok ? "Script completed." : "Script failed."]);
    setError(result.error ?? "");
    if (result.ok) onApply(position.toArray() as [number, number, number], source);
  };
  return <div role="dialog" aria-modal="true" aria-label="NEXUS Script Editor" style={{position:"fixed",inset:0,zIndex:50,background:"rgba(2,6,16,.82)",display:"grid",placeItems:"center",padding:16}}>
    <section style={{width:"min(860px,100%)",background:"#101a2b",border:"1px solid #29415f",borderRadius:14,overflow:"hidden",color:"#e8f0ff",boxShadow:"0 20px 70px #0009"}}>
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 18px",borderBottom:"1px solid #263a55"}}>
        <div><strong> NEXUS SCRIPT EDITOR</strong><div style={{fontSize:12,color:"#8da5c4"}}>Gameplay command runtime · sandboxed allow-list</div></div>
        <button onClick={onClose} aria-label="Close script editor" style={{background:"#22334c",color:"white",border:0,borderRadius:8,padding:"8px 12px"}}>Close</button>
      </header>
      <div style={{padding:16,display:"grid",gap:12}}>
        <label htmlFor="nexus-script-source" style={{fontSize:12,color:"#9db4d4"}}>SCRIPT SOURCE</label>
        <textarea id="nexus-script-source" spellCheck={false} value={source} onChange={event=>setSource(event.target.value)} style={{width:"100%",minHeight:230,resize:"vertical",boxSizing:"border-box",background:"#07101e",color:"#d5e8ff",border:"1px solid #304a6b",borderRadius:9,padding:14,fontFamily:"ui-monospace,monospace",fontSize:13,lineHeight:1.6}}/>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button onClick={run} style={{background:"#1768d2",color:"white",border:0,borderRadius:8,padding:"10px 16px",fontWeight:700}}>Run Script</button>
          <button onClick={()=>setSource(starter)} style={{background:"#253851",color:"white",border:0,borderRadius:8,padding:"10px 16px"}}>Reset Example</button>
        </div>
        <div style={{background:"#07101e",border:"1px solid #263a55",borderRadius:8,padding:12}}>
          <strong style={{fontSize:12}}>CONSOLE OUTPUT</strong>
          {output.map((line,index)=><div key={index} style={{fontFamily:"monospace",fontSize:12,paddingTop:6,color:"#b9d5f6"}}>{line}</div>)}
          {error&&<div role="alert" style={{color:"#ff8d8d",fontSize:12,paddingTop:8}}>{error}</div>}
        </div>
        <div style={{fontSize:12,color:"#9db4d4"}}>AI Bridge: provider interface is available in the engine core; no AI provider is connected in this build. Never paste API secrets into scripts.</div>
      </div>
    </section>
  </div>;
}
