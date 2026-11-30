import { useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { useStore } from '../store/Store';
import { Sheet, cx } from './ui';
import { GymFinder } from './GymFinder';
import { AddGym } from './AddGym';
import { placeLine } from '../lib/gymdir';
import type { ID } from '../types';

/** Current-gym button; opens the worldwide gym finder. */
export function GymPicker({ value, onChange, label = 'Gym', compact }: { value: ID | null; onChange: (id: ID) => void; label?: string; compact?: boolean }) {
  const { gymById } = useStore();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const cur = gymById(value);
  const pick = (id: ID) => { onChange(id); setOpen(false); setAdding(null); };
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={cx('flex w-full min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 text-left', compact ? 'min-h-12' : 'min-h-14')}>
        <MapPin size={19} className="shrink-0 text-route" aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[11px] uppercase tracking-[0.08em] text-muted">{label}</span>
          <span className="truncate text-[15px] font-semibold">{cur ? cur.name + (cur.city ? ' · ' + (cur.near ? placeLine(cur, cur.country) : cur.city) : '') : 'Choose a gym'}</span>
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <Sheet open={open && adding == null} onClose={() => setOpen(false)} title="Choose gym">
        {open && <GymFinder value={value} onPick={pick} onAdd={(n) => setAdding(n)} />}
      </Sheet>
      <AddGym open={adding != null} name={adding ?? ''} onClose={() => setAdding(null)} onDone={pick} />
    </>
  );
}
