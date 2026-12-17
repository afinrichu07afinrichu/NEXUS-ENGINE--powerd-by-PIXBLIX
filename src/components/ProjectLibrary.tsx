import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createPortal } from "react-dom";
import { validateProject, type NexusProject } from "../scene";

const LIBRARY_KEY = "nexus-engine-project-library-v1";
type ProjectRecord = { id: string; project: NexusProject; savedAt: string };
function readLibrary(): ProjectRecord[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is ProjectRecord => !!item && typeof item === "object" &&
      typeof (item as ProjectRecord).id === "string" && validateProject((item as ProjectRecord).project) &&
      typeof (item as ProjectRecord).savedAt === "string");
  } catch { return []; }
}
export function saveProjectToLibrary(project: NexusProject): void {
  if (!validateProject(project)) throw new Error("Invalid project cannot be added to the library.");
  const records = readLibrary();
  records.unshift({ id: crypto.randomUUID(), project: structuredClone(project), savedAt: new Date().toISOString() });
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(records.slice(0, 100)));
}
export function ProjectLibrary({ project, onLoad, onClose }: { project: NexusProject; onLoad: (project: NexusProject) => void; onClose: () => void }) {
  const [records, setRecords] = useState<ProjectRecord[]>(() => readLibrary());
  const [message, setMessage] = useState("Choose a saved project to open.");
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  const saveCurrent = () => { try { saveProjectToLibrary(project); setRecords(readLibrary()); setMessage("Current project saved to the library."); } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save project."); } };
  const remove = (id: string) => {
    if (!window.confirm("Delete this saved library copy? This does not affect a project already open in the editor.")) return;
    const next = records.filter(record => record.id !== id);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next)); setRecords(next); setMessage("Library copy deleted.");
  };
  return createPortal(<div className="settings-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="settings-dialog" role="dialog" aria-modal="true" aria-label="Project library" data-testid="project-library-dialog">
      <header><div><strong>PROJECT LIBRARY</strong><small>Projects saved in this browser</small></div><button className="tiny" onClick={onClose} aria-label="Close project library">×</button></header>
      <div className="settings-content" style={{ display: "grid", gap: 9 }}><button type="button" onClick={saveCurrent}>Save current project to library</button>
        {records.length === 0 ? <p>No library projects yet. Use “Save to Library” to keep a named copy here.</p> :
          records.map(record => <div key={record.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button style={{ flex: 1, textAlign: "left", whiteSpace: "normal" }} onClick={() => {
              if (!validateProject(record.project)) { setMessage("This saved project failed validation."); return; }
              onLoad(structuredClone(record.project)); onClose();
            }}><strong>{record.project.name}</strong><small style={{ display: "block", opacity: .7 }}>{record.project.scene.objects.length} objects · Saved {new Date(record.savedAt).toLocaleString()}</small></button>
            <button onClick={() => remove(record.id)} aria-label={`Delete ${record.project.name} library copy`}>Delete</button>
          </div>)}
      </div>
      <footer><span role="status">{message}</span><button className="settings-done" onClick={onClose}>Done</button></footer>
    </section>
  </div>, document.body);
}