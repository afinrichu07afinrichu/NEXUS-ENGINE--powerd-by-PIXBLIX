import { validateProject, type NexusProject } from "../../scene";
import { AssetStore, type AssetRecord } from "../assets/AssetStore";

const MAX_BUNDLE_BYTES = 360 * 1024 * 1024;
const MAX_TOTAL_ASSET_BYTES = 250 * 1024 * 1024;

export interface BundledAsset extends AssetRecord {
  data: string;
}

export interface NexusProjectBundle {
  bundleFormat: "nexus-project-bundle";
  bundleVersion: 1;
  exportedAt: string;
  project: NexusProject;
  assets: BundledAsset[];
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function validateProjectBundle(value: unknown): value is NexusProjectBundle {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const bundle = value as Partial<NexusProjectBundle>;
  if (bundle.bundleFormat !== "nexus-project-bundle" || bundle.bundleVersion !== 1 ||
      typeof bundle.exportedAt !== "string" || !Number.isFinite(Date.parse(bundle.exportedAt)) ||
      !validateProject(bundle.project) || !Array.isArray(bundle.assets) || bundle.assets.length > 10_000) return false;

  let totalBytes = 0;
  const ids = new Set<string>();
  const validAssets = bundle.assets.every((asset: unknown) => {
    if (!asset || typeof asset !== "object" || Array.isArray(asset)) return false;
    const item = asset as Partial<BundledAsset>;
    if (typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 255 ||
        !["model", "texture", "audio", "other"].includes(item.kind ?? "") ||
        typeof item.mimeType !== "string" || item.mimeType.length > 255 ||
        typeof item.size !== "number" || !Number.isSafeInteger(item.size) || item.size < 1 || item.size > 100 * 1024 * 1024 ||
        typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt)) ||
        typeof item.data !== "string" || item.data.length % 4 !== 0 ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(item.data)) return false;
    const decodedLength = item.data.length * 3 / 4 - (item.data.endsWith("==") ? 2 : item.data.endsWith("=") ? 1 : 0);
    if (decodedLength !== item.size) return false;
    totalBytes += item.size;
    if (totalBytes > MAX_TOTAL_ASSET_BYTES) return false;
    ids.add(item.id);
    return true;
  });
  if (!validAssets) return false;
  // Every scene asset reference must resolve inside the portable bundle.
  return bundle.project.scene.objects.every(object =>
    (object.assetIds ?? []).every(assetId => ids.has(assetId)),
  );
}

export async function exportProjectBundle(project: NexusProject): Promise<Blob> {
  if (!validateProject(project)) throw new Error("The current project is invalid and cannot be exported.");
  const store = new AssetStore();
  const records = await store.list();
  let totalBytes = 0;
  const assets: BundledAsset[] = [];
  for (const record of records) {
    const blob = await store.get(record.id);
    if (!blob) throw new Error(`Asset data is missing: ${record.name}`);
    totalBytes += blob.size;
    if (totalBytes > MAX_TOTAL_ASSET_BYTES) throw new Error("Project assets exceed the 250 MB portable bundle limit.");
    assets.push({ ...record, data: bytesToBase64(new Uint8Array(await blob.arrayBuffer())) });
  }
  const bundle: NexusProjectBundle = {
    bundleFormat: "nexus-project-bundle",
    bundleVersion: 1,
    exportedAt: new Date().toISOString(),
    project: structuredClone(project),
    assets,
  };
  const output = new Blob([JSON.stringify(bundle)], { type: "application/vnd.nexus.project-bundle+json" });
  if (output.size > MAX_BUNDLE_BYTES) throw new Error("The portable project bundle exceeds the 360 MB file limit.");
  return output;
}

export async function importProjectBundle(file: File): Promise<NexusProject> {
  if (file.size < 2 || file.size > MAX_BUNDLE_BYTES) throw new Error("Bundle file must be between 2 bytes and 360 MB.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("The selected file is not valid project bundle JSON.");
  }
  if (!validateProjectBundle(parsed)) throw new Error("The bundle is invalid, damaged, or uses an unsupported format.");
  const store = new AssetStore();
  const importedIds: string[] = [];
  try {
    for (const asset of parsed.assets) {
      const bytes = base64ToBytes(asset.data);
      const blob = new Blob([bytes], { type: asset.mimeType });
      // Keep the exported ID: scene references and other project metadata depend on it.
      await store.restore(asset, blob);
      importedIds.push(asset.id);
    }
  } catch (error) {
    await Promise.all(importedIds.map(id => store.remove(id).catch(() => undefined)));
    throw new Error(error instanceof Error ? `Asset restore failed; imported assets were rolled back: ${error.message}` : "Asset restore failed; imported assets were rolled back.");
  }
  return structuredClone(parsed.project);
}
