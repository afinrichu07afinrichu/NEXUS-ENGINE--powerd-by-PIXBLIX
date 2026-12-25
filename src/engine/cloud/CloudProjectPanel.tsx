import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { validateProject, type NexusProject } from "../../scene";
import { supabase } from "../../lib/supabase";

type CloudRow = { id: string; name: string; project_data: unknown; updated_at: string };
type CloudVersion = { id: string; project_id: string; project_data: unknown; created_at: string };

export function CloudProjectPanel({ project, onLoad }: { project: NexusProject; onLoad: (project: NexusProject) => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rows, setRows] = useState<CloudRow[]>([]);
  const [cloudId, setCloudId] = useState<string | null>(null);
  const [cloudCreatedAt, setCloudCreatedAt] = useState<string | null>(null);
  const [versions, setVersions] = useState<CloudVersion[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Sign in to sync projects securely.");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setSession(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const run = async (action: () => Promise<void>) => {
    if (!supabase) return;
    setBusy(true);
    try { await action(); } catch (error) { setMessage(error instanceof Error ? error.message : "Request failed"); }
    finally { setBusy(false); }
  };

  const refreshProjects = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("nexus_projects").select("id,name,project_data,updated_at").order("updated_at", { ascending: false }).limit(20);
    if (error) throw error;
    setRows((data ?? []) as CloudRow[]);
  };

  const refreshVersions = async (id: string) => {
    if (!supabase) return;
    const { data, error } = await supabase.from("nexus_project_versions")
      .select("id,project_id,project_data,created_at").eq("project_id", id)
      .order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    setVersions((data ?? []) as CloudVersion[]);
  };

  useEffect(() => {
    if (session?.user) void run(refreshProjects);
  }, [session?.user.id]);

  const signIn = () => run(async () => {
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    setPassword("");
    setMessage("Signed in. Your cloud projects are private to your account.");
    await refreshProjects();
  });

  const signUp = () => run(async () => {
    const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password });
    if (error) throw error;
    setPassword("");
    setMessage(data.session ? "Account created and signed in." : "Check your email to confirm your account, then sign in.");
    if (data.session) await refreshProjects();
  });

  const saveCloud = () => run(async () => {
    if (!session?.user) throw new Error("Sign in first.");
    if (!validateProject(project)) throw new Error("The current project is invalid and cannot be saved.");
    // A different createdAt means this is a different local project; never overwrite the previously selected cloud project.
    const sameProject = cloudId !== null && cloudCreatedAt === project.createdAt;
    const id = sameProject ? cloudId : crypto.randomUUID();
    const { error } = await supabase!.from("nexus_projects").upsert({
      id, owner_id: session.user.id, name: project.name.slice(0, 120),
      project_data: project as unknown as never,
    }, { onConflict: "id" });
    if (error) throw error;
    setCloudId(id);
    setCloudCreatedAt(project.createdAt);
    setMessage("Project securely saved. Previous cloud versions are retained automatically.");
    await Promise.all([refreshProjects(), refreshVersions(id)]);
  });

  const loadCloud = (row: CloudRow) => run(async () => {
    if (!validateProject(row.project_data)) throw new Error("This cloud project is invalid or uses an unsupported format.");
    onLoad(row.project_data);
    setCloudId(row.id);
    setCloudCreatedAt(row.project_data.createdAt);
    await refreshVersions(row.id);
    setMessage(`Loaded: ${row.name}`);
  });

  const restoreVersion = (version: CloudVersion) => run(async () => {
    if (!session?.user || !cloudId || cloudCreatedAt !== project.createdAt) throw new Error("Load the matching cloud project before restoring a version.");
    if (!validateProject(version.project_data)) throw new Error("This saved version failed project validation.");
    const { error } = await supabase!.from("nexus_projects").update({
      name: version.project_data.name.slice(0, 120),
      project_data: version.project_data as unknown as never,
    }).eq("id", cloudId).eq("owner_id", session.user.id);
    if (error) throw error;
    onLoad(version.project_data);
    setCloudCreatedAt(version.project_data.createdAt);
    await Promise.all([refreshProjects(), refreshVersions(cloudId)]);
    setMessage("Version restored. The project state before restoration was also backed up.");
  });

  if (!supabase) return <div className="inspector-section"><h3>CLOUD PROJECTS</h3><p>Supabase is not configured. Add the VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY environment variables.</p></div>;

  const showingHistory = cloudId !== null && cloudCreatedAt === project.createdAt;

  return <section className="inspector-section" style={{ display: "grid", gap: 9 }}>
    <h3>CLOUD PROJECTS</h3>
    {session ? <>
      <p style={{ margin: 0, fontSize: 12, color: "#9db4d4", overflowWrap: "anywhere" }}>Signed in as {session.user.email}</p>
      <button disabled={busy} onClick={saveCloud}>{busy ? "Working…" : "Save current project to cloud"}</button>
      <button disabled={busy} onClick={() => run(refreshProjects)}>Refresh cloud projects</button>
      <div style={{ display: "grid", gap: 6 }}>
        {rows.map(row => <button key={row.id} disabled={busy} onClick={() => loadCloud(row)} style={{ textAlign: "left", whiteSpace: "normal" }}>
          {row.name}<small style={{ display: "block", opacity: .7 }}>{new Date(row.updated_at).toLocaleString()}</small>
        </button>)}
      </div>
      {showingHistory && <>
        <h3>CLOUD VERSION HISTORY</h3>
        <button disabled={busy} onClick={() => run(() => refreshVersions(cloudId))}>Refresh version history</button>
        {versions.length === 0 ? <p style={{ fontSize: 12 }}>No previous cloud versions yet. The first snapshot is created when this project is updated again.</p> :
          versions.map(version => <div key={version.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ flex: 1, fontSize: 11 }}>{new Date(version.created_at).toLocaleString()}</span>
            <button disabled={busy || !validateProject(version.project_data)} onClick={() => restoreVersion(version)}>Restore</button>
          </div>)}
        <p style={{ margin: 0, fontSize: 11, opacity: .75 }}>Up to 50 previous versions are retained per project. Restoring first preserves the current cloud state.</p>
      </>}
      <button disabled={busy} onClick={() => run(async () => {
        const { error } = await supabase!.auth.signOut();
        if (error) throw error;
        setRows([]); setVersions([]); setCloudId(null); setCloudCreatedAt(null); setMessage("Signed out.");
      })}>Sign out</button>
    </> : <>
      <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={event => setEmail(event.target.value)} aria-label="Account email" />
      <input type="password" autoComplete="current-password" placeholder="Password (at least 6 characters)" value={password} onChange={event => setPassword(event.target.value)} aria-label="Account password" />
      <button disabled={busy || !email.trim() || password.length < 6} onClick={signIn}>Sign in</button>
      <button disabled={busy || !email.trim() || password.length < 6} onClick={signUp}>Create account</button>
    </>}
    <p role="status" style={{ margin: 0, fontSize: 12, color: "#9db4d4" }}>{message}</p>
  </section>;
}
