// Files that are too big for the log itself: photos, videos, and automatic copies of the log.
// In the app they live in the app's own Library folder; in a browser they live in IndexedDB. Nothing here is sent anywhere.
import { Capacitor } from '@capacitor/core';
import { isNative } from './native';

const ROOT = 'dynomark/';
/** A multiple of 3 bytes, so base64 chunks join without padding in the middle. */
const CHUNK = 3 * 512 * 1024;

function base64(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

const fs = async () => {
  const m = await import('@capacitor/filesystem');
  return { Filesystem: m.Filesystem, Directory: m.Directory };
};

/** Write a blob in pieces, so a long video never sits in memory as one huge string. */
export async function writeNative(path: string, blob: Blob, where: 'library' | 'cache') {
  const { Filesystem, Directory } = await fs();
  const directory = where === 'cache' ? Directory.Cache : Directory.Library;
  await Filesystem.writeFile({ path, directory, recursive: true, data: await base64(blob.slice(0, CHUNK)) });
  for (let at = CHUNK; at < blob.size; at += CHUNK) {
    await Filesystem.appendFile({ path, directory, data: await base64(blob.slice(at, at + CHUNK)) });
  }
  return (await Filesystem.getUri({ path, directory })).uri;
}

let dbp: Promise<IDBDatabase> | null = null;
const db = () => (dbp ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('dynomark-files', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('f'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { dbp = null; no(r.error); };
}));
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((ok, no) => {
    const tx = d.transaction('f', mode);
    const r = fn(tx.objectStore('f'));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = () => no(tx.error);
    tx.onabort = () => no(tx.error ?? new Error('aborted'));
  });
}

export async function putFile(path: string, blob: Blob): Promise<void> {
  if (isNative()) { await writeNative(ROOT + path, blob, 'library'); return; }
  await idb('readwrite', (s) => s.put(blob, path) as IDBRequest<IDBValidKey>);
}

/** file:// address for native plugins; null in a browser or when the file isn't there. */
export async function nativeUri(path: string): Promise<string | null> {
  if (!isNative()) return null;
  const { Filesystem, Directory } = await fs();
  try {
    await Filesystem.stat({ path: ROOT + path, directory: Directory.Library });
    return (await Filesystem.getUri({ path: ROOT + path, directory: Directory.Library })).uri;
  } catch { return null; }
}

export async function getFile(path: string): Promise<Blob | null> {
  if (isNative()) {
    const uri = await nativeUri(path);
    if (!uri) return null;
    try { const r = await fetch(Capacitor.convertFileSrc(uri)); return r.ok ? await r.blob() : null; } catch { return null; }
  }
  return ((await idb<Blob | undefined>('readonly', (s) => s.get(path) as IDBRequest<Blob | undefined>)) ?? null);
}

export async function deleteFile(path: string): Promise<void> {
  if (isNative()) {
    const { Filesystem, Directory } = await fs();
    await Filesystem.deleteFile({ path: ROOT + path, directory: Directory.Library }).catch(() => undefined);
    return;
  }
  await idb('readwrite', (s) => s.delete(path) as IDBRequest<undefined>);
}

/** File names in a folder ("media", "copies"). */
export async function listFiles(folder: string): Promise<{ name: string; size: number }[]> {
  if (isNative()) {
    const { Filesystem, Directory } = await fs();
    try {
      const r = await Filesystem.readdir({ path: ROOT + folder, directory: Directory.Library });
      return r.files.filter((f) => f.type === 'file').map((f) => ({ name: f.name, size: f.size ?? 0 }));
    } catch { return []; }
  }
  const d = await db();
  return new Promise((ok, no) => {
    const out: { name: string; size: number }[] = [];
    const r = d.transaction('f', 'readonly').objectStore('f').openCursor(IDBKeyRange.bound(folder + '/', folder + '/￿'));
    r.onsuccess = () => {
      const c = r.result;
      if (!c) { ok(out); return; }
      out.push({ name: String(c.key).slice(folder.length + 1), size: (c.value as Blob).size });
      c.continue();
    };
    r.onerror = () => no(r.error);
  });
}

const urls = new Map<string, Promise<string | null>>();
/** An address an <img> or <video> can show. Kept for the life of the page. */
export function fileUrl(path: string): Promise<string | null> {
  let u = urls.get(path);
  if (!u) {
    u = (async () => {
      if (isNative()) { const uri = await nativeUri(path); return uri ? Capacitor.convertFileSrc(uri) : null; }
      const b = await getFile(path);
      return b ? URL.createObjectURL(b) : null;
    })().catch(() => null);
    urls.set(path, u);
    void u.then((x) => { if (!x) urls.delete(path); });
  }
  return u;
}
export function forgetUrl(path: string) {
  const u = urls.get(path);
  urls.delete(path);
  if (u && !isNative()) void u.then((x) => { if (x) URL.revokeObjectURL(x); });
}
