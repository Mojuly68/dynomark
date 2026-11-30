// Photos and videos on climbs and projects. The log keeps a short reference; the file itself stays on this device (lib/files.ts).
import { useEffect, useState } from 'react';
import type { AppData, Media } from '../types';
import { deleteFile, fileUrl, forgetUrl, listFiles, putFile } from './files';
import { uid } from '../store/actions';

export const MAX_VIDEO_MB = 300;
export const mediaPath = (m: Media) => 'media/' + m.id + '.' + m.ext;
export const thumbPath = (m: Media) => 'media/' + m.id + '.thumb.jpg';

const toJpeg = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('decode'))), 'image/jpeg', q));
function draw(src: CanvasImageSource, w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h, 1));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d');
  if (!g) throw new Error('no-canvas');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

async function photo(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('decode')); img.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight;
    return { full: await toJpeg(draw(img, w, h, 1800), 0.82), thumb: await toJpeg(draw(img, w, h, 360), 0.75) };
  } finally { URL.revokeObjectURL(url); }
}

/** First frame and length of a video. Some formats can't be drawn here; the video is still kept. */
async function videoInfo(file: Blob): Promise<{ thumb: Blob | null; seconds?: number }> {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  const wait = (ev: string, ms: number) => new Promise<void>((ok, no) => {
    const t = setTimeout(() => no(new Error('timeout')), ms);
    v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
    v.addEventListener('error', () => { clearTimeout(t); no(new Error('decode')); }, { once: true });
  });
  let seconds: number | undefined;
  try {
    const ready = wait('loadeddata', 8000);
    v.src = url; v.load();
    await ready;
    seconds = Number.isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : undefined;
    const seeked = wait('seeked', 4000);
    v.currentTime = Number.isFinite(v.duration) ? Math.min(0.6, v.duration / 3) : 0.1;
    await seeked;
    return { seconds, thumb: await toJpeg(draw(v, v.videoWidth, v.videoHeight, 360), 0.75) };
  } catch { return { seconds, thumb: null }; }
  finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}

export async function saveMedia(file: File, at = new Date()): Promise<Media> {
  const isVideo = file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm|3gp)$/i.test(file.name);
  if (!isVideo && !file.type.startsWith('image/') && !/\.(jpe?g|png|heic|heif|webp|gif)$/i.test(file.name)) throw new Error('type');
  const id = uid('m');
  if (!isVideo) {
    const p = await photo(file);
    const m: Media = { id, kind: 'photo', ext: 'jpg', at: at.toISOString(), size: p.full.size };
    await putFile(mediaPath(m), p.full);
    await putFile(thumbPath(m), p.thumb);
    return m;
  }
  if (file.size > MAX_VIDEO_MB * 1e6) throw new Error('too-big');
  const ext = (/\.([a-z0-9]{2,4})$/i.exec(file.name)?.[1] ?? (file.type.includes('quicktime') ? 'mov' : 'mp4')).toLowerCase();
  const info = await videoInfo(file);
  const m: Media = { id, kind: 'video', ext, at: at.toISOString(), size: file.size, seconds: info.seconds };
  await putFile(mediaPath(m), file);
  if (info.thumb) await putFile(thumbPath(m), info.thumb);
  return m;
}

export const mediaError = (e: unknown) => {
  const m = e instanceof Error ? e.message : '';
  return m === 'too-big' ? `That video is over ${MAX_VIDEO_MB} MB. Trim it and try again.`
    : m === 'type' || m === 'decode' ? 'Couldn’t read that file. Try a photo or a video.'
    : 'Couldn’t save it. Your device may be out of space.';
};

/** Address of a stored file, or null while loading or when it isn't on this device. */
export function useFileUrl(path: string | null): { url: string | null; ready: boolean } {
  const [s, set] = useState<{ path: string | null; url: string | null; ready: boolean }>({ path: null, url: null, ready: false });
  useEffect(() => {
    let on = true;
    if (path) void fileUrl(path).then((url) => { if (on) set({ path, url, ready: true }); });
    return () => { on = false; };
  }, [path]);
  return s.path === path ? { url: s.url, ready: s.ready } : { url: null, ready: false };
}

export const allMedia = (d: AppData): Media[] => [...d.climbs.flatMap((c) => c.clips ?? []), ...d.projects.flatMap((p) => p.clips ?? [])];

/**
 * Files nothing points to any more are deleted 30 days after they were first missed, so Undo, Restore and
 * "Load the demo" never lose a video.
 */
export async function sweepMedia(d: AppData, now = Date.now()) {
  const KEY = 'dynomark.media.orphans';
  let seen: Record<string, number> = {};
  try { seen = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { /* start again */ }
  const used = new Set(allMedia(d).map((m) => m.id));
  const next: Record<string, number> = {};
  for (const f of await listFiles('media')) {
    const id = f.name.split('.')[0];
    if (used.has(id)) continue;
    const since = seen[id] ?? now;
    if (now - since > 30 * 86400000) { forgetUrl('media/' + f.name); await deleteFile('media/' + f.name); } else next[id] = since;
  }
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not important */ }
}
