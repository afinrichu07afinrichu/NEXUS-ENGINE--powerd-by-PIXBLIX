import { useEffect, useRef, useState } from "react";
import { AssetStore, classifyAsset, type AssetRecord } from "./AssetStore";

export function AssetManager({ onAttach, selectedObjectId, attachedAssetIds = [] }: { onAttach?: (assetId: string) => void; selectedObjectId?: string | null; attachedAssetIds?: string[] }) {
  const store = useRef(new AssetStore());
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [message, setMessage] = useState("Assets are stored locally on this device.");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    try { setAssets(await store.current.list()); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not read assets"); }
  };
  useEffect(() => { void refresh(); }, []);

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) await store.current.save(file);
      await refresh();
      for (const file of Array.from(files)) {
        if (classifyAsset(file) === "model") {
          window.dispatchEvent(new CustomEvent("nexus:asset-imported", { detail: { file } }));
        }
      }
      setMessage(files.length + " asset file(s) imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Asset import failed");
    } finally { setBusy(false); }
  };

  const downloadAsset = async (asset: AssetRecord) => {
    const blob = await store.current.get(asset.id);
    if (!blob) { setMessage("Asset data was not found."); return; }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = asset.name;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const removeAsset = async (asset: AssetRecord) => {
    if (!window.confirm(`Delete asset '${asset.name}' from this device?`)) return;
    try { await store.current.remove(asset.id); await refresh(); setMessage("Asset deleted."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Asset delete failed"); }
  };

  return <section className="inspector-section" style={{ display: "grid", gap: 9 }}>
    <h3>ASSET MANAGER</h3>
    <label style={{ display: "block", background: "#1d3554", padding: 10, borderRadius: 7, cursor: "pointer", textAlign: "center" }}>
      {busy ? "Importing…" : "Import 3D / Texture / Audio"}
      <input aria-label="Import game assets" type="file" multiple accept=".glb,.gltf,.obj,.fbx,.png,.jpg,.jpeg,.webp,.ktx2,.mp3,.wav,.ogg,.m4a" disabled={busy} onChange={event => { void importFiles(event.target.files); event.currentTarget.value = ""; }} style={{ display: "none" }} />
    </label>
    <div style={{ display: "grid", gap: 6 }}>
      {assets.map(asset => <div key={asset.id} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11, padding: 7, background: "#0b1728", borderRadius: 6 }}>
        <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}><strong>{asset.name}</strong><small style={{ display: "block", opacity: .7 }}>{asset.kind} · {(asset.size / 1024 / 1024).toFixed(2)} MB</small></span>
        {asset.kind === "model" && onAttach && <button onClick={() => onAttach(asset.id)} disabled={!selectedObjectId || attachedAssetIds.includes(asset.id)} aria-label={`Attach ${asset.name} to selected object`}>{attachedAssetIds.includes(asset.id) ? "Attached" : "Attach"}</button>}
        <button onClick={() => void downloadAsset(asset)} aria-label={`Export ${asset.name}`}>Export</button>
        <button onClick={() => void removeAsset(asset)} aria-label={`Delete ${asset.name}`}>Delete</button>
      </div>)}
      {!assets.length && <p style={{ margin: 0, fontSize: 12, color: "#91a9c8" }}>No imported assets yet.</p>}
    </div>
    <p role="status" style={{ margin: 0, fontSize: 11, color: "#9db4d4" }}>{message}</p>
  </section>;
}
