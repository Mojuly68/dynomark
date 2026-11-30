// Optional copy in the climber's own iCloud Drive (iPhone only). Off until turned on. Each device writes its own file,
// so two phones never overwrite each other. Nothing goes to our servers. Swift side: ios/App/App/CloudBackup.swift.
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppData } from '../types';
import { deleteFile, getFile, nativeUri, putFile } from './files';
import { allMedia, mediaPath, thumbPath } from './media';
import { openBackup, toBackup, type OpenBackup } from './backup';

export interface CloudFile { name: string; size: number; modified: string }
interface CloudBackupPlugin {
  available(): Promise<{ available: boolean }>;
  list(o: { folder: string }): Promise<{ files: CloudFile[] }>;
  /** Copies a file on this phone into iCloud Drive. */
  put(o: { name: string; uri: string }): Promise<void>;
  /** Downloads a file if needed and copies it to `uri`. */
  get(o: { name: string; uri: string }): Promise<void>;
  remove(o: { name: string }): Promise<void>;
}
const Cloud = registerPlugin<CloudBackupPlugin>('CloudBackup');

const K = { on: 'dynomark.cloud.on', media: 'dynomark.cloud.media', device: 'dynomark.cloud.device', last: 'dynomark.cloud.last', err: 'dynomark.cloud.error' };
const ls = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lset = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* full */ } };

export const cloudSupported = () => Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('CloudBackup');
export async function cloudAvailable(): Promise<boolean> {
  if (!cloudSupported()) return false;
  try { return (await Cloud.available()).available; } catch { return false; }
}
export const cloudOn = () => ls(K.on) === '1';
export const cloudMediaOn = () => ls(K.media) === '1';
export const cloudLast = () => ls(K.last);
export const cloudError = () => ls(K.err);
export const setCloudOn = (v: boolean) => { lset(K.on, v ? '1' : null); if (!v) lset(K.err, null); };
export const setCloudMedia = (v: boolean) => lset(K.media, v ? '1' : null);
function deviceId() {
  let id = ls(K.device);
  if (!id) { id = Math.random().toString(36).slice(2, 8); lset(K.device, id); }
  return id;
}

let running = false;
export async function cloudSync(d: AppData): Promise<boolean> {
  if (!cloudOn() || !cloudSupported() || running) return false;
  // Never let an empty or sample log replace a real one.
  if (d.user.isDemo || (!d.climbs.length && !d.training.length && !d.projects.length)) return false;
  running = true;
  try {
    const tmp = 'copies-tmp/cloud.json';
    await putFile(tmp, new Blob([JSON.stringify(toBackup(d, deviceId()))], { type: 'application/json' }));
    const uri = await nativeUri(tmp);
    if (!uri) throw new Error('write');
    await Cloud.put({ name: 'log-' + deviceId() + '.json', uri });
    await deleteFile(tmp);
    if (cloudMediaOn()) {
      const there = new Set((await Cloud.list({ folder: 'media' })).files.map((f) => 'media/' + f.name));
      for (const m of allMedia(d)) for (const p of [mediaPath(m), thumbPath(m)]) {
        if (there.has(p)) continue;
        const u = await nativeUri(p);
        if (u) { await Cloud.put({ name: p, uri: u }); there.add(p); }
      }
    }
    lset(K.last, new Date().toISOString());
    lset(K.err, null);
    return true;
  } catch (e) {
    lset(K.err, e instanceof Error ? e.message.slice(0, 120) : 'error');
    return false;
  } finally { running = false; }
}

export async function cloudCopies(): Promise<CloudFile[]> {
  if (!(await cloudAvailable())) return [];
  try { return (await Cloud.list({ folder: '' })).files.filter((f) => /^log-\w+\.json$/.test(f.name)).sort((a, b) => b.modified.localeCompare(a.modified)); } catch { return []; }
}
async function pull(name: string, path: string) {
  await putFile(path, new Blob(['x']));
  const uri = await nativeUri(path);
  if (!uri) throw new Error('write');
  try { await Cloud.get({ name, uri }); } catch (e) { await deleteFile(path); throw e; }
}
export async function openCloudCopy(name: string): Promise<OpenBackup> {
  const tmp = 'copies-tmp/open.json';
  await pull(name, tmp);
  const f = await getFile(tmp);
  await deleteFile(tmp);
  if (!f) throw new Error('not-backup');
  return openBackup(f);
}
/** Photos and videos that are in iCloud but not on this phone yet. */
export async function pullCloudMedia(d: AppData, have: Set<string>): Promise<number> {
  const there = new Set((await Cloud.list({ folder: 'media' })).files.map((f) => 'media/' + f.name));
  let n = 0;
  for (const m of allMedia(d)) for (const p of [mediaPath(m), thumbPath(m)]) {
    if (!there.has(p) || have.has(p)) continue;
    try { await pull(p, p); if (p === mediaPath(m)) n++; } catch { /* the rest still comes over */ }
  }
  return n;
}
