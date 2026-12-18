import { useEffect, useState } from 'react';
import { ArrowLeft, Cloud, Download, FileUp, History, Upload } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from '../components/Toast';
import { Button, Card, H1, H2, IconButton, Sheet, Toggle } from '../components/ui';
import { buildBackup, listCopies, mergeWith, openBackup, openCopy, replaceWith, restoreFiles, saveBlob, snapshot, type Copy, type OpenBackup } from '../lib/backup';
import { cloudAvailable, cloudCopies, cloudError, cloudLast, cloudMediaOn, cloudOn, cloudSupported, cloudSync, openCloudCopy, pullCloudMedia, setCloudMedia, setCloudOn, type CloudFile } from '../lib/cloud';
import { listFiles } from '../lib/files';
import { allMedia } from '../lib/media';
import { fmtDayYear, fmtTime } from '../lib/dates';
import { isNative } from '../lib/native';
import { navigate, useRoute } from '../lib/router';

const mb = (n: number) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
const when = (iso: string) => fmtDayYear(iso) + ', ' + fmtTime(iso);
const plural = (n: number, w: string) => n.toLocaleString() + ' ' + w + (n === 1 ? '' : 's');
const readError = 'That isn’t a DYNOMARK backup. To bring in a spreadsheet, use Import climbs.';

export function Backup() {
  const { data, replace } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [media, setMedia] = useState(true);
  const [copies, setCopies] = useState<Copy[] | null>(null);
  const [found, setFound] = useState<{ b: OpenBackup; cloud: boolean } | null>(null);
  const [cloud, setCloud] = useState<{ ok: boolean; on: boolean; media: boolean; files: CloudFile[] } | null>(null);
  const asked = useRoute().query.get('copy');
  const clips = allMedia(data);
  const bytes = clips.reduce((s, m) => s + m.size, 0);

  useEffect(() => {
    let on = true;
    void listCopies().then((c) => { if (on) setCopies(c); }).catch(() => { if (on) setCopies([]); });
    if (cloudSupported()) void Promise.all([cloudAvailable(), cloudCopies()]).then(([ok, files]) => { if (on) setCloud({ ok, files, on: cloudOn(), media: cloudMediaOn() }); });
    return () => { on = false; };
  }, []);

  // Home's "Restore my log" comes here with the copy to open.
  useEffect(() => {
    if (!asked) return;
    window.history.replaceState(null, '', '#/backup');
    void openCopy(asked).then((b) => setFound({ b, cloud: false })).catch(() => toast('Couldn’t open that copy.'));
  }, [asked, toast]);

  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); try { await fn(); } finally { setBusy(''); } };

  const save = () => run('save', async () => {
    try {
      const b = await buildBackup(data, media && clips.length > 0);
      const r = await saveBlob(b.name, b.blob);
      if (r !== 'cancelled') toast((r === 'saved' ? 'Saved ' + b.name : 'Backup ready') + (b.missing ? '. ' + plural(b.missing, 'file') + ' not on this device left out.' : ''));
    } catch (e) { toast((e as Error)?.message === 'too-big' ? 'Too big for one file (over 4 GB). Turn off photos and videos.' : 'Couldn’t make the backup. Your device may be out of space.'); }
  });

  const pick = (file: File) => run('open', async () => {
    try { setFound({ b: await openBackup(file), cloud: false }); } catch { toast(readError); }
  });

  const restore = (mode: 'replace' | 'merge') => run('restore', async () => {
    if (!found) return;
    try {
      await snapshot(data, 'safety').catch(() => undefined);
      let n = await restoreFiles(found.b);
      const next = found.b.info.data;
      replace(mode === 'replace' ? replaceWith(data, next) : mergeWith(data, next));
      setFound(null);
      toast((mode === 'replace' ? 'Restored ' : 'Added what was missing from ') + plural(next.climbs.length, 'climb') + (n ? ' and ' + plural(n, 'file') : ''));
      if (found.cloud) {
        const have = new Set((await listFiles('media')).map((f) => 'media/' + f.name));
        n = await pullCloudMedia(next, have).catch(() => 0);
        if (n) toast(plural(n, 'photo or video') + ' copied from iCloud');
      }
      setCopies(await listCopies());
    } catch { toast('Couldn’t restore that backup. Your log hasn’t changed.'); }
  });

  const toggleCloud = (v: boolean) => {
    setCloudOn(v);
    setCloud((c) => c && { ...c, on: v });
    if (v) void run('cloud', async () => { const ok = await cloudSync(data); toast(ok ? 'Copied to your iCloud Drive' : data.climbs.length ? 'Couldn’t reach iCloud. It tries again later.' : 'On. Your log copies after your first climb.'); const files = await cloudCopies(); setCloud((c) => c && { ...c, files }); });
  };
  const toggleCloudMedia = (v: boolean) => { setCloudMedia(v); setCloud((c) => c && { ...c, media: v }); if (v) void cloudSync(data); };

  const empty = !data.climbs.length && !data.training.length && !data.projects.length;
  const f = found?.b.info;
  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <IconButton label="Back" onClick={() => navigate('/profile')}><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        <H1>Backup and restore</H1>
      </header>

      <Card className="flex flex-col gap-3">
        <H2>Save a backup</H2>
        <p className="m-0 text-sm text-muted">One file with your whole log: climbs, projects, workouts, gyms and settings. Keep it in Files, email it to yourself, or move it to a new phone.</p>
        {clips.length > 0 && (
          <div className="flex min-h-11 items-center justify-between gap-3"><span className="flex flex-col"><span>Photos and videos</span><span className="text-xs text-muted">{plural(clips.length, 'file')} · {mb(bytes)}</span></span><Toggle label="Include photos and videos" checked={media} onChange={setMedia} /></div>
        )}
        <div><Button variant="primary" disabled={!!busy || empty} onClick={() => void save()}><Download size={18} aria-hidden="true" />{busy === 'save' ? 'Preparing…' : 'Save backup'}</Button></div>
        {empty && <p className="m-0 text-xs text-muted">Nothing to back up yet.</p>}
      </Card>

      {cloud && (
        <Card className="flex flex-col gap-3">
          <H2 right={<Cloud size={18} className="text-muted" aria-hidden="true" />}>iCloud Drive</H2>
          {cloud.ok ? (
            <>
              <div className="flex min-h-11 items-center justify-between gap-3"><span className="flex flex-col"><span>Automatic copy</span><span className="text-xs text-muted">Your log goes to the DYNOMARK folder in your own iCloud Drive. We can’t see it.</span></span><Toggle label="Automatic copy in iCloud Drive" checked={cloud.on} onChange={toggleCloud} /></div>
              {cloud.on && <div className="flex min-h-11 items-center justify-between gap-3"><span className="flex flex-col"><span>Photos and videos too</span><span className="text-xs text-muted">Uses your iCloud storage{clips.length ? ': about ' + mb(bytes) : ''}.</span></span><Toggle label="Copy photos and videos to iCloud Drive" checked={cloud.media} onChange={toggleCloudMedia} /></div>}
              {cloud.on && <p className="m-0 text-xs text-muted">{cloudError() ? 'The last copy didn’t go through. It tries again when you next use the app.' : cloudLast() ? 'Last copy ' + when(cloudLast()!) : 'No copy yet'}</p>}
              {cloud.files.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {cloud.files.map((x) => (
                    <li key={x.name} className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-2"><span className="flex flex-col text-sm">{when(x.modified)}<span className="text-xs text-muted">{mb(x.size)}</span></span>
                      <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void run('open', async () => { try { setFound({ b: await openCloudCopy(x.name), cloud: true }); } catch { toast('Couldn’t open that copy. Check your connection and try again.'); } })}>Restore</Button></li>
                  ))}
                </ul>
              )}
            </>
          ) : <p className="m-0 text-sm text-muted">iCloud Drive is off on this iPhone. Turn it on in Settings, under your name, then iCloud.</p>}
        </Card>
      )}

      <Card className="flex flex-col gap-3">
        <H2>Restore from a file</H2>
        <p className="m-0 text-sm text-muted">Pick a DYNOMARK backup. You’ll see what’s in it before anything changes.</p>
        <div className="flex flex-wrap gap-2">
          <label className="relative inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-line bg-surface-2 px-4 text-[15px] font-semibold"><Upload size={18} aria-hidden="true" />{busy === 'open' ? 'Opening…' : 'Choose backup file'}<input type="file" accept=".zip,.json,application/zip,application/json" className="sr-only-input" disabled={!!busy} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) void pick(x); }} /></label>
          <Button variant="ghost" onClick={() => navigate('/import')}><FileUp size={18} aria-hidden="true" />Import climbs (CSV)</Button>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <H2 right={<History size={18} className="text-muted" aria-hidden="true" />}>Copies on this {isNative() ? 'phone' : 'device'}</H2>
        <p className="m-0 text-sm text-muted">DYNOMARK keeps the last 7 days it was used, plus a copy from just before each restore. They go away if you delete the app, so save a backup too.</p>
        {copies == null ? <p className="m-0 text-sm text-muted">Loading…</p> : copies.length === 0 ? <p className="m-0 text-sm text-muted">No copies yet. The first is made after you log a climb.</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {copies.map((c) => (
              <li key={c.name} className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-2"><span className="flex flex-col text-sm">{when(c.savedAt)}<span className="text-xs text-muted">{plural(c.climbs, 'climb')} · {plural(c.sessions, 'session')}{c.safety ? ' · before a restore' : ''}</span></span>
                <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void run('open', async () => { try { setFound({ b: await openCopy(c.name), cloud: false }); } catch { toast('Couldn’t open that copy.'); } })}>Restore</Button></li>
            ))}
          </ul>
        )}
      </Card>

      <Sheet open={!!found} onClose={() => { if (busy !== 'restore') setFound(null); }} title="Restore this backup?" footer={
        <div className="flex flex-col gap-2">
          {!empty && <Button variant="primary" disabled={!!busy} onClick={() => void restore('merge')}>{busy === 'restore' ? 'Restoring…' : 'Add what’s missing'}</Button>}
          <Button variant={empty ? 'primary' : 'danger'} disabled={!!busy} onClick={() => void restore('replace')}>{busy === 'restore' ? 'Restoring…' : empty ? 'Restore' : 'Replace everything on this device'}</Button>
        </div>}>
        {f && (
          <>
            <p className="m-0 text-sm">Saved {when(f.savedAt)}{f.data.user.name ? ' by ' + f.data.user.name : ''}{f.data.user.isDemo ? '. This is sample data.' : ''}</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[[f.data.climbs.length, 'climbs'], [f.data.sessions.length, 'sessions'], [f.data.projects.length, 'projects'], [f.data.training.length, 'workouts'], [allMedia(f.data).length, 'photos, videos'], [f.data.settings.favorites.length, 'gyms']].map(([v, l]) => <span key={l} className="flex flex-col rounded-[14px] bg-surface-2 px-1 py-2.5"><b className="font-display text-xl">{Number(v).toLocaleString()}</b><span className="text-[11px] text-muted">{l}</span></span>)}
            </div>
            {!empty && <p className="m-0 text-sm text-muted"><b className="text-ink">Add what’s missing</b> keeps everything on this device and adds the rest. <b className="text-ink">Replace</b> swaps your {plural(data.climbs.length, 'climb')} for this backup; a copy of them is kept below, under Copies.</p>}
          </>
        )}
      </Sheet>
    </div>
  );
}
