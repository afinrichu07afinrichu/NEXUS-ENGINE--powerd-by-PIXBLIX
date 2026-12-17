export type AssetKind = "model" | "texture" | "audio" | "other";
export interface AssetRecord {
  id: string;
  name: string;
  kind: AssetKind;
  mimeType: string;
  size: number;
  createdAt: string;
}

const DB_NAME = "nexus-engine-assets";
const STORE_NAME = "assets";
const MAX_ASSET_BYTES = 100 * 1024 * 1024;

export function classifyAsset(file: Pick<File, "name" | "type" | "size">): AssetKind {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (["glb", "gltf", "obj", "fbx"].includes(extension) || file.type.includes("model")) return "model";
  if (["png", "jpg", "jpeg", "webp", "ktx2"].includes(extension) || file.type.startsWith("image/")) return "texture";
  if (["mp3", "wav", "ogg", "m4a"].includes(extension) || file.type.startsWith("audio/")) return "audio";
  return "other";
}

export function validateAssetFile(file: Pick<File, "name" | "size">): void {
  if (!file.name.trim() || file.name.length > 255) throw new Error("Asset name is invalid");
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_ASSET_BYTES) {
    throw new Error("Asset must be between 1 byte and 100 MB");
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB is unavailable in this browser"));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open asset database"));
  });
}

/** IndexedDB-backed binary asset storage; assets remain on this device. */
export class AssetStore {
  async save(file: File): Promise<AssetRecord> {
    validateAssetFile(file);
    const db = await openDatabase();
    const record: AssetRecord = {
      id: crypto.randomUUID(), name: file.name, kind: classifyAsset(file),
      mimeType: file.type || "application/octet-stream", size: file.size,
      createdAt: new Date().toISOString(),
    };
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({ ...record, blob: file });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Asset save failed"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Asset save aborted"));
    });
    db.close();
    return record;
  }

  async list(): Promise<AssetRecord[]> {
    const db = await openDatabase();
    const records = await new Promise<AssetRecord[]>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as Array<AssetRecord & { blob: Blob }>).map(({ blob: _blob, ...record }) => record));
      request.onerror = () => reject(request.error ?? new Error("Asset list failed"));
    });
    db.close();
    return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string): Promise<Blob | null> {
    const db = await openDatabase();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve((request.result as { blob?: Blob } | undefined)?.blob ?? null);
      request.onerror = () => reject(request.error ?? new Error("Asset read failed"));
    });
    db.close();
    return blob;
  }

  async remove(id: string): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Asset delete failed"));
    });
    db.close();
  }
}
