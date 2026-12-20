import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Columns2, Pause, Play, Share2, Trash2, Video as VideoIcon, X } from 'lucide-react';
import type { Media } from '../types';
import { mediaError, mediaPath, saveMedia, thumbPath, useFileUrl } from '../lib/media';
import { getFile, nativeUri } from '../lib/files';
import { isNative } from '../lib/native';
import { saveBlob } from '../lib/backup';
import { fmtDayYear } from '../lib/dates';
import { useToast } from './Toast';
import { Button, IconButton, cx } from './ui';

const fmtSec = (s?: number) => (s == null ? '' : Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0'));

export function MediaThumb({ m, size = 72, onClick, selected, label }: { m: Media; size?: number; onClick?: () => void; selected?: boolean; label?: string }) {
  const t = useFileUrl(thumbPath(m));
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} aria-label={label ?? (m.kind === 'video' ? 'Play video' : 'Open photo') + ' from ' + fmtDayYear(m.at)} style={{ width: size, height: size }} className={cx('relative shrink-0 overflow-hidden rounded-[14px] border-2 bg-surface-2', selected ? 'border-ink' : 'border-transparent')}>
      {t.url ? <img src={t.url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-muted">{m.kind === 'video' ? <VideoIcon size={22} aria-hidden="true" /> : <Camera size={22} aria-hidden="true" />}</span>}
      {m.kind === 'video' && <span className="absolute bottom-1 right-1 flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white"><Play size={9} fill="currentColor" aria-hidden="true" />{fmtSec(m.seconds)}</span>}
    </button>
  );
}

/** Thumbnails with add, open and delete. `onAdd` gets the saved reference; the file is already on this device. */
export function MediaStrip({ items, onAdd, onRemove, accept = 'image/*,video/*', addLabel = 'Add photo or video', legacy = [], compare, onBusy }: { items: Media[]; onAdd?: (m: Media) => void; onRemove?: (m: Media) => void; accept?: string; addLabel?: string; legacy?: string[]; compare?: boolean; onBusy?: (busy: boolean) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [cmp, setCmp] = useState(false);
  const shown = items.find((m) => m.id === open);
  const videos = items.filter((m) => m.kind === 'video');
  const add = async (files: File[]) => {
    setBusy((n) => n + files.length);
    onBusy?.(true);
    for (const f of files) {
      try { onAdd?.(await saveMedia(f)); } catch (e) { toast(mediaError(e)); }
      setBusy((n) => n - 1);
    }
    onBusy?.(false);
  };
  return (
    <div className="flex flex-col gap-2">
      {(items.length > 0 || busy > 0) && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {items.map((m) => <MediaThumb key={m.id} m={m} onClick={() => setOpen(m.id)} />)}
          {busy > 0 && <span role="status" className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[14px] bg-surface-2"><span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-route" aria-hidden="true" /><span className="sr-only">Saving</span></span>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {onAdd && (
          <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[14px] border border-line bg-surface px-3.5 text-sm font-semibold">
            <Camera size={18} className="text-route" aria-hidden="true" />{busy ? 'Saving…' : addLabel}
            <input type="file" accept={accept} multiple className="sr-only-input" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ''; if (l.length) void add(l); }} />
          </label>
        )}
        {compare && videos.length > 1 && <Button size="sm" className="min-h-11" variant="ghost" onClick={() => setCmp(true)}><Columns2 size={17} aria-hidden="true" />Compare two attempts</Button>}
      </div>
      {legacy.length > 0 && <p className="m-0 text-xs text-muted">Saved by name only in an older version: {legacy.join(', ')}. Add the file again to keep it here.</p>}
      {shown && <MediaViewer m={shown} onClose={() => setOpen(null)} onRemove={onRemove && (() => { onRemove(shown); setOpen(null); })} />}
      {cmp && <CompareVideos videos={videos} onClose={() => setCmp(false)} />}
    </div>
  );
}

function FullScreen({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current(); } };
    document.addEventListener('keydown', key, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    return () => { document.removeEventListener('keydown', key, true); document.body.style.overflow = overflow; prev?.focus?.({ preventScroll: true }); };
  }, []);
  // On the body: inside a card it would sit under the tab bar.
  return createPortal(<div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} data-theme="dark" className="anim-fade fixed inset-0 z-[70] flex flex-col bg-black pr-[var(--sa-right)] text-white outline-none">{children}</div>, document.body);
}

const barCls = 'flex items-center gap-2 px-4 pb-2 pt-[max(var(--sa-top),14px)]';
const ibtn = 'bg-white/15 text-white';

export function MediaViewer({ m, onClose, onRemove }: { m: Media; onClose: () => void; onRemove?: () => void }) {
  const f = useFileUrl(mediaPath(m));
  const toast = useToast();
  const [sure, setSure] = useState(false);
  const share = async () => {
    try {
      const uri = await nativeUri(mediaPath(m));
      if (isNative() && uri) { const { Share } = await import('@capacitor/share'); await Share.share({ files: [uri] }).catch(() => undefined); return; }
      const b = await getFile(mediaPath(m));
      if (b) await saveBlob('dynomark-' + m.at.slice(0, 10) + '.' + m.ext, b);
    } catch { toast('Couldn’t share that file.'); }
  };
  return (
    <FullScreen label={m.kind === 'video' ? 'Video' : 'Photo'} onClose={onClose}>
      <div className={barCls}>
        <span className="flex-1 text-sm">{fmtDayYear(m.at)}</span>
        {f.url && <IconButton label={isNative() ? 'Share' : 'Download'} className={ibtn} onClick={() => void share()}><Share2 size={18} aria-hidden="true" /></IconButton>}
        {onRemove && <IconButton label="Delete" className={ibtn} onClick={() => setSure(true)}><Trash2 size={18} aria-hidden="true" /></IconButton>}
        <IconButton label="Close" className={ibtn} onClick={onClose}><X size={20} aria-hidden="true" /></IconButton>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center pb-[max(var(--sa-bottom),12px)]">
        {f.url ? (m.kind === 'video' ? <video src={f.url} controls playsInline autoPlay className="max-h-full max-w-full" /> : <img src={f.url} alt={'Photo from ' + fmtDayYear(m.at)} className="max-h-full max-w-full object-contain" />)
          : <p className="m-0 max-w-xs px-6 text-center text-sm text-white/75">{f.ready ? 'This file isn’t on this device. It may be on the phone it was added with, or in a backup that includes photos and videos.' : 'Loading…'}</p>}
      </div>
      {sure && (
        <div role="alertdialog" aria-label="Delete this file?" className="flex flex-col gap-3 border-t border-white/20 px-5 pt-4 pb-[max(var(--sa-bottom),16px)]">
          <p className="m-0 text-sm">Delete this {m.kind} from DYNOMARK? Anything in your Photos app stays there.</p>
          <div className="flex gap-2 duo:grid duo:grid-cols-(--duo-split) duo:gap-x-[41px]"><Button variant="ghost" className="flex-1 border-white/30 text-white" onClick={() => setSure(false)}>Keep</Button><Button className="flex-1 border-0 bg-white text-black!" onClick={onRemove}>Delete</Button></div>
        </div>
      )}
    </FullScreen>
  );
}

/** Two attempts side by side. Each can be moved to its own starting point, then they play together. */
function CompareVideos({ videos, onClose }: { videos: Media[]; onClose: () => void }) {
  const [a, setA] = useState(videos[0].id);
  const [b, setB] = useState(videos[videos.length - 1].id);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const va = useRef<HTMLVideoElement>(null), vb = useRef<HTMLVideoElement>(null);
  const both = () => [va.current, vb.current].filter((v): v is HTMLVideoElement => !!v);
  const toggle = async () => {
    if (playing) { both().forEach((v) => v.pause()); setPlaying(false); return; }
    both().forEach((v) => { v.playbackRate = speed; });
    try { await Promise.all(both().map((v) => v.play())); setPlaying(true); } catch { setPlaying(false); }
  };
  const nextSpeed = () => { const s = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1; setSpeed(s); both().forEach((v) => { v.playbackRate = s; }); };
  const ended = () => { if (both().every((v) => v.ended || v.paused)) setPlaying(false); };
  return (
    <FullScreen label="Compare two attempts" onClose={onClose}>
      <div className={barCls}><span className="flex-1 text-sm">Compare two attempts</span><IconButton label="Close" className={ibtn} onClick={onClose}><X size={20} aria-hidden="true" /></IconButton></div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-1 px-1 duo:grid-cols-[451px_minmax(0,1fr)] duo:gap-x-[41px]">
        {([[a, setA, va, 'Left'], [b, setB, vb, 'Right']] as const).map(([id, set, ref, side]) => (
          <Side key={side} side={side} id={id} set={(x) => { setPlaying(false); both().forEach((v) => v.pause()); set(x); }} videos={videos} vref={ref} onEnded={ended} />
        ))}
      </div>
      <div className="flex items-center justify-center gap-3 px-4 pt-3 pb-[max(var(--sa-bottom),16px)] duo:justify-start duo:pl-[496px]">
        <Button variant="ghost" className="min-w-20 border-white/30 font-mono text-white" onClick={nextSpeed} aria-label={'Speed ' + speed + ' times. Change'}>{speed}×</Button>
        <Button variant="primary" className="min-w-40" onClick={() => void toggle()}>{playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}{playing ? 'Pause both' : 'Play both'}</Button>
      </div>
    </FullScreen>
  );
}

function Side({ side, id, set, videos, vref, onEnded }: { side: string; id: string; set: (id: string) => void; videos: Media[]; vref: React.RefObject<HTMLVideoElement | null>; onEnded: () => void }) {
  const m = videos.find((v) => v.id === id) ?? videos[0];
  const f = useFileUrl(mediaPath(m));
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(m.seconds ?? 0);
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex min-h-0 flex-1 items-center justify-center bg-neutral-900">
        {f.url ? <video key={m.id} ref={vref} src={f.url} playsInline muted preload="auto" onEnded={onEnded} onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} className="h-full w-full object-contain" /> : <span className="px-3 text-center text-xs text-white/70">{f.ready ? 'Not on this device' : 'Loading…'}</span>}
      </div>
      <input type="range" aria-label={side + ' video position'} min={0} max={Math.max(0.1, dur)} step={0.03} value={Math.min(t, dur || t)} onChange={(e) => { const v = Number(e.target.value); setT(v); if (vref.current) vref.current.currentTime = v; }} className="mx-2 accent-[#C6F432]" />
      <select aria-label={side + ' attempt'} value={m.id} onChange={(e) => set(e.target.value)} className="mx-1 min-h-11 rounded-xl border border-white/25 bg-black px-2 text-[13px] text-white">
        {videos.map((v, i) => <option key={v.id} value={v.id}>{i + 1}. {fmtDayYear(v.at)}</option>)}
      </select>
    </div>
  );
}
