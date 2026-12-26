import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type StoreAsset = {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  storage_path: string;
  content_type: string;
  file_size: number;
  license: string;
  visibility: "private" | "public";
  created_at: string;
};

const MAX_ASSET_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["glb", "gltf", "obj", "fbx", "png", "jpg", "jpeg", "webp", "ktx2", "mp3", "wav", "ogg", "m4a"]);
const LICENSES = ["CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0", "All-Rights-Reserved"] as const;

export function OnlineAssetStore() {
  const [assets, setAssets] = useState<StoreAsset[]>([]);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [license, setLicense] = useState<(typeof LICENSES)[number]>("CC0-1.0");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Sign in to browse or publish shared assets.");

  const refresh = async (term = search) => {
    if (!supabase) return;
    const { data: auth } = await supabase.auth.getUser();
    setSessionUserId(auth.user?.id ?? null);
    if (!auth.user) { setAssets([]); return; }
    let query = supabase.from("nexus_store_assets")
      .select("id,owner_id,name,description,storage_path,content_type,file_size,license,visibility,created_at")
      .order("created_at", { ascending: false }).limit(50);
    if (term.trim()) query = query.or(`name.ilike.%${term.trim().replace(/[,%()]/g, "")}%,description.ilike.%${term.trim().replace(/[,%()]/g, "")}%`);
    const { data, error } = await query;
    if (error) throw error;
    setAssets((data ?? []) as StoreAsset[]);
  };

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setSessionUserId(data.user?.id ?? null);
      if (data.user) void refresh().catch(error => setMessage(error instanceof Error ? error.message : "Asset catalogue unavailable"));
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUserId(session?.user.id ?? null);
      if (session?.user) void refresh().catch(error => setMessage(error instanceof Error ? error.message : "Asset catalogue unavailable"));
      else setAssets([]);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  const upload = async () => {
    if (!supabase || !sessionUserId || !file) return;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTENSIONS.has(extension)) { setMessage("Unsupported asset type."); return; }
    if (file.size < 1 || file.size > MAX_ASSET_BYTES) { setMessage("Asset size must be between 1 byte and 50 MB."); return; }
    const displayName = (name.trim() || file.name).slice(0, 160);
    setBusy(true);
    let storagePath = "";
    try {
      storagePath = `${sessionUserId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100)}`;
      const { error: uploadError } = await supabase.storage.from("nexus-assets").upload(storagePath, file, {
        contentType: file.type || "application/octet-stream", upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: insertError } = await supabase.from("nexus_store_assets").insert({
        owner_id: sessionUserId, name: displayName, description: description.trim().slice(0, 1000),
        storage_path: storagePath, content_type: file.type || "application/octet-stream",
        file_size: file.size, license, visibility,
      });
      if (insertError) {
        await supabase.storage.from("nexus-assets").remove([storagePath]);
        throw insertError;
      }
      setFile(null); setName(""); setDescription("");
      await refresh();
      setMessage(visibility === "public" ? "Asset published to the public catalogue." : "Asset stored privately in your library.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Asset upload failed");
    } finally { setBusy(false); }
  };

  const download = async (asset: StoreAsset) => {
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.storage.from("nexus-assets").createSignedUrl(asset.storage_path, 60);
      if (error) throw error;
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      setMessage(`Secure download link created for ${asset.name}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Asset download failed");
    } finally { setBusy(false); }
  };

  const remove = async (asset: StoreAsset) => {
    if (!supabase || asset.owner_id !== sessionUserId) return;
    if (!window.confirm(`Delete '${asset.name}' from the online store?`)) return;
    setBusy(true);
    try {
      const { error: storageError } = await supabase.storage.from("nexus-assets").remove([asset.storage_path]);
      if (storageError) throw storageError;
      const { error } = await supabase.from("nexus_store_assets").delete().eq("id", asset.id).eq("owner_id", sessionUserId);
      if (error) throw error;
      await refresh();
      setMessage("Asset removed from the online store.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Asset deletion failed");
    } finally { setBusy(false); }
  };

  if (!supabase) return <section className="inspector-section"><h3>ONLINE ASSET STORE</h3><p>Configure Supabase to enable the online asset catalogue.</p></section>;

  return <section className="inspector-section" style={{ display: "grid", gap: 8 }}>
    <h3>ONLINE ASSET STORE</h3>
    {!sessionUserId ? <p style={{ margin: 0, fontSize: 12, color: "#9db4d4" }}>Sign in under Cloud Projects to browse and upload assets.</p> : <>
      <input aria-label="Search shared assets" placeholder="Search public and private assets" value={search} onChange={event => setSearch(event.target.value)} />
      <button disabled={busy} onClick={() => void refresh().catch(error => setMessage(error instanceof Error ? error.message : "Search failed"))}>Search catalogue</button>
      <label style={{ display: "grid", gap: 4, fontSize: 11 }}>Asset file
        <input type="file" accept=".glb,.gltf,.obj,.fbx,.png,.jpg,.jpeg,.webp,.ktx2,.mp3,.wav,.ogg,.m4a" onChange={event => setFile(event.target.files?.[0] ?? null)} />
      </label>
      <input aria-label="Asset display name" placeholder="Asset name" maxLength={160} value={name} onChange={event => setName(event.target.value)} />
      <textarea aria-label="Asset description" placeholder="Description" maxLength={1000} value={description} onChange={event => setDescription(event.target.value)} rows={2} />
      <select aria-label="Asset license" value={license} onChange={event => setLicense(event.target.value as (typeof LICENSES)[number])}>
        {LICENSES.map(item => <option key={item} value={item}>{item}</option>)}
      </select>
      <select aria-label="Asset visibility" value={visibility} onChange={event => setVisibility(event.target.value as "private" | "public")}>
        <option value="private">Private library</option><option value="public">Publish publicly</option>
      </select>
      <button disabled={busy || !file} onClick={() => void upload()}>{busy ? "Working…" : "Upload asset"}</button>
      <div style={{ display: "grid", gap: 6 }}>
        {assets.map(asset => <div key={asset.id} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11, padding: 7, background: "#0b1728", borderRadius: 6 }}>
          <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
            <strong>{asset.name}</strong>
            <small style={{ display: "block", opacity: .7 }}>{asset.visibility} · {asset.license} · {(asset.file_size / 1024 / 1024).toFixed(2)} MB</small>
            {asset.description && <small style={{ display: "block", opacity: .7 }}>{asset.description}</small>}
          </span>
          <button disabled={busy} onClick={() => void download(asset)}>Download</button>
          {asset.owner_id === sessionUserId && <button disabled={busy} onClick={() => void remove(asset)}>Delete</button>}
        </div>)}
        {!assets.length && <p style={{ margin: 0, fontSize: 12, color: "#91a9c8" }}>No matching assets found.</p>}
      </div>
    </>}
    <p role="status" style={{ margin: 0, fontSize: 11, color: "#9db4d4" }}>{message}</p>
  </section>;
}
