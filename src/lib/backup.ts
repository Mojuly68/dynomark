// Backups: the whole log in one file, with or without photos and videos, plus automatic copies on this device.
import type { AppData, Climb, Media, Project, Session } from '../types';
import { createEmptyData } from '../data/demo';
import { isNative } from './native';
import { deleteFile, getFile, listFiles, putFile, writeNative } from './files';
import { allMedia, mediaPath, thumbPath } from './media';
import { makeZip, readZip } from './zip';

export interface BackupInfo { app: 'DYNOMARK'; format: 1; savedAt: string; device?: string; data: AppData }

/** Pro is never part of a backup: the store decides it on each phone. */
export function toBackup(d: AppData, device?: string): BackupInfo {
  const { pro: _pro, ...settings } = d.settings;
  void _pro;
  return { app: 'DYNOMARK', format: 1, savedAt: new Date().toISOString(), device, data: { ...d, settings } };
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const date = (x: unknown): x is string => str(x) && !Number.isNaN(Date.parse(x));
const rows = (x: unknown) => (Array.isArray(x) ? x.filter(isObj) : []);
const OUTCOMES = ['onsight', 'flash', 'redpoint', 'project', 'repeat', 'sent'];

const cleanMedia = (x: unknown): Media[] | undefined => {
  const l = rows(x).filter((m) => str(m.id) && /^[\w-]+$/.test(m.id as string) && (m.kind === 'photo' || m.kind === 'video') && str(m.ext) && /^[a-z0-9]{2,4}$/i.test(m.ext as string)) as unknown as Media[];
  return l.length ? l : undefined;
};

/** Only well-formed records get in, so a damaged or edited file can't break the app. Throws when it isn't a log at all. */
export function parseBackup(raw: unknown): BackupInfo {
  const top = isObj(raw) ? raw : {};
  const src = isObj(top.data) ? top.data : top;
  if (src.version !== 1 || !Array.isArray(src.climbs) || !Array.isArray(src.sessions)) throw new Error('not-backup');
  const base = createEmptyData('');
  const sessions = rows(src.sessions).filter((s) => str(s.id) && str(s.gymId) && date(s.startedAt))
    .map((s) => ({ ...s, endedAt: date(s.endedAt) ? s.endedAt : s.startedAt }) as unknown as Session);
  const ids = new Set(sessions.map((s) => s.id));
  const climbs = rows(src.climbs).filter((c) => str(c.id) && str(c.sessionId) && ids.has(c.sessionId as string) && str(c.gymId) && (c.type === 'route' || c.type === 'boulder') && str(c.grade) && OUTCOMES.includes(c.outcome as string) && date(c.at))
    .map((c) => ({ ...c, attempts: Number(c.attempts) >= 1 ? Math.floor(Number(c.attempts)) : 1, gradeIdx: typeof c.gradeIdx === 'number' ? c.gradeIdx : null, styles: Array.isArray(c.styles) ? c.styles.filter(str) : [], clips: cleanMedia(c.clips) }) as unknown as Climb);
  const projects = rows(src.projects).filter((p) => str(p.id) && str(p.name) && str(p.gymId) && (p.type === 'route' || p.type === 'boulder') && str(p.grade) && date(p.startedAt))
    .map((p) => ({ ...p, status: p.status === 'sent' || p.status === 'abandoned' ? p.status : 'active', gradeIdx: typeof p.gradeIdx === 'number' ? p.gradeIdx : null, videos: Array.isArray(p.videos) ? p.videos.filter(str) : [], clips: cleanMedia(p.clips), attempts: rows(p.attempts).filter((a) => str(a.id) && date(a.date)).map((a) => ({ ...a, tries: Math.max(1, Number(a.tries) || 1), highPoint: Math.max(0, Math.min(100, Number(a.highPoint) || 0)) })) }) as unknown as Project);
  const training = rows(src.training).filter((t) => str(t.id) && date(t.startedAt) && Array.isArray(t.entries))
    .map((t) => ({ ...t, name: str(t.name) ? t.name : 'Workout', endedAt: date(t.endedAt) ? t.endedAt : t.startedAt, entries: rows(t.entries).filter((e) => str(e.exerciseId)).map((e) => ({ ...e, sets: rows(e.sets) })) }));
  const exercises = rows(src.exercises).filter((e) => str(e.id) && str(e.name) && str(e.kind));
  const known = new Set(exercises.map((e) => e.id));
  const settings = isObj(src.settings) ? src.settings : {};
  const { pro: _pro, ...rest } = settings;
  void _pro;
  const user = isObj(src.user) ? src.user : {};
  const data = {
    ...base, ...src, version: 1,
    user: { ...base.user, ...user, isDemo: user.isDemo === true },
    customGyms: rows(src.customGyms).filter((g) => str(g.id) && str(g.name)),
    savedGyms: rows(src.savedGyms).filter((g) => str(g.id) && str(g.name)),
    gymOverrides: isObj(src.gymOverrides) ? src.gymOverrides : {},
    sessions, climbs, projects, training,
    goals: rows(src.goals).filter((g) => str(g.id) && date(g.createdAt) && ['grade', 'project', 'sends', 'weekly'].includes(g.kind as string)),
    exercises: [...exercises, ...base.exercises.filter((e) => !known.has(e.id))],
    routines: rows(src.routines).filter((r) => str(r.id) && str(r.name) && Array.isArray(r.exerciseIds)),
    settings: { ...base.settings, ...rest, favorites: Array.isArray(settings.favorites) ? settings.favorites.filter(str) : [], theme: settings.theme === 'light' || settings.theme === 'system' ? settings.theme : 'dark', units: settings.units === 'kg' ? 'kg' : 'lb' },
    activeSessionId: null, activeTrainingId: null,
  } as unknown as AppData;
  return { app: 'DYNOMARK', format: 1, savedAt: date(top.savedAt) ? top.savedAt : new Date().toISOString(), device: str(top.device) ? top.device : undefined, data };
}

/** Replace: the backup becomes the log. Pro stays whatever this phone has. */
export const replaceWith = (now: AppData, b: AppData): AppData => ({ ...b, settings: { ...b.settings, pro: now.settings.pro } });

/** Merge: everything on this phone stays as it is; whatever is only in the backup is added. */
export function mergeWith(now: AppData, b: AppData): AppData {
  const add = <T extends { id: string }>(a: T[], x: T[]) => { const have = new Set(a.map((r) => r.id)); return [...a, ...x.filter((r) => !have.has(r.id))]; };
  const byTime = <T,>(l: T[], at: (r: T) => string) => l.slice().sort((p, q) => at(p).localeCompare(at(q)));
  return {
    ...now,
    user: { ...b.user, ...Object.fromEntries(Object.entries(now.user).filter(([, v]) => v != null && v !== '')) } as AppData['user'],
    customGyms: add(now.customGyms, b.customGyms),
    savedGyms: add(now.savedGyms ?? [], b.savedGyms ?? []),
    gymOverrides: { ...b.gymOverrides, ...now.gymOverrides },
    sessions: byTime(add(now.sessions, b.sessions), (s) => s.startedAt),
    climbs: byTime(add(now.climbs, b.climbs), (c) => c.at),
    projects: add(now.projects, b.projects),
    exercises: add(now.exercises, b.exercises),
    goals: add(now.goals ?? [], b.goals ?? []),
    routines: add(now.routines, b.routines),
    training: byTime(add(now.training, b.training), (t) => t.startedAt),
    settings: { ...now.settings, favorites: [...new Set([...now.settings.favorites, ...b.settings.favorites])] },
  };
}

// --- one file to keep ----------------------------------------------------------------------------------------
export async function buildBackup(d: AppData, withMedia: boolean): Promise<{ name: string; blob: Blob; missing: number }> {
  const day = new Date().toISOString().slice(0, 10);
  const json = new Blob([JSON.stringify(toBackup(d))], { type: 'application/json' });
  if (!withMedia) return { name: `DYNOMARK-log-${day}.json`, blob: json, missing: 0 };
  const entries = [{ name: 'dynomark.json', blob: json }];
  let missing = 0;
  const seen = new Set<string>();
  for (const m of allMedia(d)) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    const f = await getFile(mediaPath(m));
    if (!f) { missing++; continue; }
    entries.push({ name: mediaPath(m), blob: f });
    const t = await getFile(thumbPath(m));
    if (t) entries.push({ name: thumbPath(m), blob: t });
  }
  return { name: `DYNOMARK-backup-${day}.zip`, blob: await makeZip(entries), missing };
}

/** Share sheet in the app (Files, AirDrop, Mail); a download in a browser. */
export async function saveBlob(name: string, blob: Blob): Promise<'shared' | 'cancelled' | 'saved'> {
  if (isNative()) {
    const uri = await writeNative(name, blob, 'cache');
    const { Share } = await import('@capacitor/share');
    try { await Share.share({ title: 'DYNOMARK backup', files: [uri] }); return 'shared'; } catch { return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'saved';
}

export interface OpenBackup { info: BackupInfo; files: Map<string, Blob> }

export async function openBackup(file: Blob): Promise<OpenBackup> {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const files = await readZip(file);
    // A computer may have put everything inside a folder.
    const key = [...files.keys()].find((k) => k === 'dynomark.json' || k.endsWith('/dynomark.json'));
    if (!key) throw new Error('not-backup');
    const prefix = key.slice(0, -'dynomark.json'.length);
    return { info: parseBackup(JSON.parse(await files.get(key)!.text())), files: new Map([...files].filter(([k]) => k.startsWith(prefix + 'media/')).map(([k, v]) => [k.slice(prefix.length), v])) };
  }
  let raw: unknown;
  try { raw = JSON.parse(await file.text()); } catch { throw new Error('not-backup'); }
  return { info: parseBackup(raw), files: new Map() };
}

/** Put the backup's photos and videos on this device (only those the log refers to and that aren't here yet). */
export async function restoreFiles(b: OpenBackup): Promise<number> {
  const have = new Set((await listFiles('media')).map((f) => 'media/' + f.name));
  let n = 0;
  for (const m of allMedia(b.info.data)) {
    for (const p of [mediaPath(m), thumbPath(m)]) {
      const f = b.files.get(p);
      if (!f || have.has(p)) continue;
      await putFile(p, f);
      have.add(p);
      if (p === mediaPath(m)) n++;
    }
  }
  return n;
}

// --- automatic copies on this device ----------------------------------------------------------------------
const KEEP_DAYS = 7, KEEP_SAFETY = 3;
const worth = (d: AppData) => !d.user.isDemo && (d.climbs.length > 0 || d.training.length > 0 || d.projects.length > 0);

/** True when today's copy holds a log that is gone from this phone: fewer climbs now, and not one of the old ones among them. */
export function logWentMissing(copy: Pick<AppData, 'climbs'>, now: Pick<AppData, 'climbs'>) {
  const ids = new Set(now.climbs.map((c) => c.id));
  return copy.climbs.length > now.climbs.length && !copy.climbs.some((c) => ids.has(c.id));
}

const safetyName = (iso: string) => `before-${iso.replace(/[:.]/g, '-')}.json`;

export async function snapshot(d: AppData, kind: 'daily' | 'safety' = 'daily') {
  if (!worth(d)) return;
  const t = new Date();
  const name = kind === 'daily' ? `day-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}.json` : safetyName(t.toISOString());
  if (kind === 'daily') {
    // Never write a new, shorter log over the only copy of one that went missing: keep that one aside first.
    const prev = await getFile('copies/' + name);
    try {
      const b = prev && parseBackup(JSON.parse(await prev.text()));
      if (prev && b && logWentMissing(b.data, d)) await putFile('copies/' + safetyName(b.savedAt), prev);
    } catch { /* unreadable copy: nothing to keep */ }
  }
  await putFile('copies/' + name, new Blob([JSON.stringify(toBackup(d))], { type: 'application/json' }));
  const all = (await listFiles('copies')).map((f) => f.name).sort().reverse();
  const old = [...all.filter((n) => n.startsWith('day-')).slice(KEEP_DAYS), ...all.filter((n) => n.startsWith('before-')).slice(KEEP_SAFETY)];
  for (const n of old) await deleteFile('copies/' + n);
}

export interface Copy { name: string; savedAt: string; climbs: number; sessions: number; safety: boolean }
export async function listCopies(): Promise<Copy[]> {
  const out: Copy[] = [];
  for (const f of await listFiles('copies')) {
    try {
      const b = parseBackup(JSON.parse(await (await getFile('copies/' + f.name))!.text()));
      out.push({ name: f.name, savedAt: b.savedAt, climbs: b.data.climbs.length, sessions: b.data.sessions.length, safety: f.name.startsWith('before-') });
    } catch { /* unreadable copy: not offered */ }
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
/** The copy to offer when the log on this phone is empty: the fullest one, the newest of equals. */
export const bestCopy = (l: Copy[]): Copy | null => l.reduce<Copy | null>((m, c) => (!m || c.climbs > m.climbs || (c.climbs === m.climbs && c.savedAt > m.savedAt) ? c : m), null);
export async function openCopy(name: string): Promise<OpenBackup> {
  const f = await getFile('copies/' + name);
  if (!f) throw new Error('not-backup');
  return openBackup(f);
}
