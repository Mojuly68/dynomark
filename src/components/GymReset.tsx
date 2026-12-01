import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from './Toast';
import { Button, GradeBadge, Sheet, cx, inputCls } from './ui';
import { noteReset } from '../store/actions';
import { fmtDayYear } from '../lib/dates';

/** "They reset the wall": notes the date and shelves the projects that are gone. */
export function GymReset({ gymId }: { gymId: string }) {
  const { data, update, replace, override } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [wall, setWall] = useState('');
  const [gone, setGone] = useState<string[]>([]);
  const projects = data.projects.filter((p) => p.gymId === gymId && p.status === 'active');
  const last = override(gymId).resets?.at(-1);
  const save = () => {
    const before = data;
    update((d) => noteReset(d, gymId, wall.trim() || undefined, gone));
    setOpen(false);
    toast('Reset noted' + (gone.length ? '. ' + gone.length + (gone.length === 1 ? ' project' : ' projects') + ' shelved' : ''), { label: 'Undo', onClick: () => replace(before) });
  };
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <span className="text-sm font-semibold">Resets</span>
      <div className="flex flex-wrap items-center gap-3"><span className="flex-1 text-xs text-muted">{last ? 'Last one noted ' + fmtDayYear(last.at) + (last.wall ? ': ' + last.wall : '') : 'Note when the setters strip a wall, and shelve the projects that went with it.'}</span><Button size="sm" variant="ghost" onClick={() => { setWall(''); setGone([]); setOpen(true); }}><RefreshCw size={15} aria-hidden="true" />A wall was reset</Button></div>
      <Sheet open={open} onClose={() => setOpen(false)} title="A wall was reset" footer={<Button variant="primary" className="w-full" onClick={save}>Save{gone.length ? ' and shelve ' + gone.length : ''}</Button>}>
        <label className="flex flex-col gap-1.5 text-[13px] text-muted">Which wall (optional)<input className={inputCls} value={wall} maxLength={60} placeholder="e.g. Cave" onChange={(e) => setWall(e.target.value)} /></label>
        {projects.length > 0 ? (
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0"><legend className="mb-2 p-0 text-[13px] text-muted">Projects that are gone</legend>
            {projects.map((p) => {
              const on = gone.includes(p.id);
              return <label key={p.id} className={cx('flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border px-3', on ? 'border-ink' : 'border-line')}><input type="checkbox" checked={on} onChange={() => setGone(on ? gone.filter((x) => x !== p.id) : [...gone, p.id])} className="h-5 w-5 accent-[#C6F432]" /><GradeBadge type={p.type} grade={p.grade} /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span></label>;
            })}
          </fieldset>
        ) : <p className="m-0 text-sm text-muted">You have no active projects at this gym.</p>}
        <p className="m-0 text-xs text-muted">Shelved projects keep their history, under Projects, Shelved.</p>
      </Sheet>
    </div>
  );
}
