import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { validateProject, type NexusProject } from "../../scene";
import { supabase } from "../../lib/supabase";

type CloudRow = { id: string; name: string; project_data: unknown; updated_at: string };

export function CloudProjectPanel({ project, onLoad }: { project: NexusProject; onLoad: (project: NexusProject) => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rows, setRows] = useState<CloudRow[]>([]);
  const [cloudId, setCloudId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Sign in to sync projects securely.");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const run = async (action: () => Promise<void>) => {
    if (!supabase) return;
    setBusy(true);
    try { await action(); } catch (error) { setMessage(error instanceof Error ? error.message : "Request failed"); }
    finally { setBusy(false); }
  };

  const signIn = () => run(async () => {
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    setPassword(""); setMessage("Signed in. Your cloud projects are private to your account.");
    await refreshProjects();
  });

  const signUp = () => run(async () => {
    const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password });
    if (error) throw error;
    setPassword("");
    setMessage(data.session ? "Account created and signed in." : "Check your email to confirm your account, then sign in.");
    if (data.session) await refreshProjects();
  });

  const refreshProjects = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("nexus_projects").select("id,name,project_data,updated_at").order("updated_at", { ascending: false }).limit(20);
    if (error) throw error;
    setRows((data ?? []) as CloudRow[]);
  };

  useEffect(() => {
    if (session?.user) void run(refreshProjects);
  }, [session?.user.id]);

  const saveCloud = () => run(async () => {
    if (!session?.user) throw new Error("Sign in first.");
    if (!validateProject(project)) throw new Error("The current project is invalid and cannot be saved.");
    const id = cloudId ?? crypto.randomUUID();
    const { error } = await supabase!.from("nexus_projects").upsert({
      id, owner_id: session.user.id, name: project.name.slice(0, 120),
      project_data: project as unknown as never,
    }, { onConflict: "id" });
    if (error) throw error;
    setCloudId(id); setMessage("Project securely saved to your cloud account."); await refreshProjects();
  });

  const loadCloud = (row: CloudRow) => run(async () => {
    if (!validateProject(row.project_data)) throw new Error("This cloud project is invalid or uses an unsupported format.");
    onLoad(row.project_data);
    setCloudId(row.id);
    setMessage(`Loaded: ${row.name}`);
  });

  if (!supabase) return <div className="inspector-section"><h3>CLOUD PROJECTS</h3><p>Supabase is not configured. Add the VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY environment variables.</p></div>;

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
      <button disabled={busy} onClick={() => run(async () => { const { error } = await supabase!.auth.signOut(); if (error) throw error; setRows([]); setCloudId(null); setMessage("Signed out."); })}>Sign out</button>
    </> : <>
      <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={event => setEmail(event.target.value)} aria-label="Account email" />
      <input type="password" autoComplete="current-password" placeholder="Password (at least 6 characters)" value={password} onChange={event => setPassword(event.target.value)} aria-label="Account password" />
      <button disabled={busy || !email.trim() || password.length < 6} onClick={signIn}>Sign in</button>
      <button disabled={busy || !email.trim() || password.length < 6} onClick={signUp}>Create account</button>
    </>}
    <p role="status" style={{ margin: 0, fontSize: 12, color: "#9db4d4" }}>{message}</p>
  </section>;
}
