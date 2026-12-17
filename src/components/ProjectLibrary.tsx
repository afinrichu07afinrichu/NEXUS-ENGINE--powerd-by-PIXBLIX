import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { validateProject, type NexusProject } from "../scene";
import { exportProjectBundle, importProjectBundle } from "../engine/export/ProjectBundle";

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
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, busy]);
  const saveCurrent = () => { try { saveProjectToLibrary(project); setRecords(readLibrary()); setMessage("Current project saved to the library."); } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save project."); } };
  const exportBundle = async () => {
    setBusy(true);
    try {
      const blob = await exportProjectBundle(project);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${project.name.replace(/[^a-z0-9-_]/gi, "-")}.nexus.bundle.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setMessage("Portable project bundle exported with all locally stored assets.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Project bundle export failed.");
    } finally { setBusy(false); }
  };
  const importBundle = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".nexus.bundle.json,application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setBusy(true);
      try {
        const restored = await importProjectBundle(file);
        onLoad(restored);
        setMessage("Project and bundled assets imported successfully.");
        onClose();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Project bundle import failed.");
      } finally { setBusy(false); }
    };
    input.click();
  };
  const remove = (id: string) => {
    if (!window.confirm("Delete this saved library copy? This does not affect a project already open in the editor.")) return;
    const next = records.filter(record => record.id !== id);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next)); setRecords(next); setMessage("Library copy deleted.");
  };
  return createPortal(<div className="settings-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="settings-dialog" role="dialog" aria-modal="true" aria-label="Project library" data-testid="project-library-dialog">
      <header><div><strong>PROJECT LIBRARY</strong><small>Projects saved in this browser</small></div><button className="tiny" onClick={onClose} disabled={busy} aria-label="Close project library">×</button></header>
      <div className="settings-content" style={{ display: "grid", gap: 9 }}>
        <button type="button" onClick={saveCurrent} disabled={busy}>Save current project to library</button>
        <button type="button" onClick={() => void exportBundle()} disabled={busy}>{busy ? "Preparing bundle…" : "Export portable project + assets"}</button>
        <button type="button" onClick={importBundle} disabled={busy}>Import portable project bundle</button>
        {records.length === 0 ? <p>No library projects yet. Use “Save to Library” to keep a named copy here.</p> :
          records.map(record => <div key={record.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button style={{ flex: 1, textAlign: "left", whiteSpace: "normal" }} onClick={() => {
              if (!validateProject(record.project)) { setMessage("This saved project failed validation."); return; }
              onLoad(structuredClone(record.project)); onClose();
            }} disabled={busy}><strong>{record.project.name}</strong><small style={{ display: "block", opacity: .7 }}>{record.project.scene.objects.length} objects · Saved {new Date(record.savedAt).toLocaleString()}</small></button>
            <button onClick={() => remove(record.id)} disabled={busy} aria-label={`Delete ${record.project.name} library copy`}>Delete</button>
          </div>)}
      </div>
      <footer><span role="status">{message}</span><button className="settings-done" onClick={onClose} disabled={busy}>Done</button></footer>
    </section>
  </div>, document.body);
}
