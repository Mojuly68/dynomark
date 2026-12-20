import { useState } from 'react';
import { BarChart3, House, MapPin, Plus } from 'lucide-react';
import { useStore } from '../store/Store';
import { useToast } from '../components/Toast';
import { Button, Card, Chip, H1, H2 } from '../components/ui';
import { GymFinder } from '../components/GymFinder';
import { AddGym } from '../components/AddGym';
import { setCurrentGym } from '../store/actions';
import { placeLine, useDirectory } from '../lib/gymdir';
import { href, navigate } from '../lib/router';

export function Gyms() {
  const { data, update, gymById } = useStore();
  const toast = useToast();
  const dir = useDirectory();
  const [adding, setAdding] = useState<{ name: string; outdoor: boolean } | null>(null);
  const cur = gymById(data.settings.currentGymId);
  const mine = data.settings.favorites.map((id) => gymById(id)).filter((g) => !!g);
  const def = data.settings.defaultGymId;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <H1 sub={dir ? dir.gyms.length.toLocaleString() + ' gyms in ' + dir.countries.length + ' countries' : 'Worldwide gym list'}>Gyms</H1>
        <Button variant="secondary" onClick={() => setAdding({ name: '', outdoor: false })}><Plus size={18} aria-hidden="true" />Add gym</Button>
      </header>

      <div className="contents duo:grid duo:grid-cols-(--duo-split) duo:items-start duo:gap-x-[41px]">
      <div className="contents duo:flex duo:min-w-0 duo:flex-col duo:gap-4">
      {cur && (
        <a href={href('/gyms/' + cur.id)} className="flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-3.5 py-3 text-ink no-underline">
          <MapPin size={20} className="shrink-0 text-route" aria-hidden="true" />
          <span className="flex min-w-0 flex-1 flex-col"><span className="text-[11px] uppercase tracking-[0.08em] text-route">Climbing at</span><b className="truncate">{cur.name}</b></span>
          <span className="shrink-0 text-xs text-muted">{placeLine(cur, cur.country ?? 'US')}</span>
        </a>
      )}
      {mine.length > 1 && (
        <Card className="flex flex-col gap-2.5">
          <H2 right={<span className="text-xs text-muted">tap to switch</span>}>My Gyms</H2>
          <div className="flex flex-wrap gap-2">
            {mine.map((g) => <Chip key={g!.id} selected={g!.id === cur?.id} onClick={() => { update((d) => setCurrentGym(d, g!.id)); toast('Climbing at ' + g!.name); }}>{g!.id === def && <House size={14} aria-label="Default gym" />}{g!.name}</Chip>)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="ghost" onClick={() => navigate('/gyms/stats')}><BarChart3 size={16} aria-hidden="true" />Gym stats</Button>
            <Button size="sm" variant="ghost" onClick={() => navigate('/compare')}>Compare</Button>
          </div>
        </Card>
      )}
      </div>
      <div className="contents duo:block duo:min-w-0">
      <GymFinder value={cur?.id} onPick={(id) => navigate('/gyms/' + id)} onAdd={(n, o) => setAdding({ name: n, outdoor: !!o })} />
      </div>
      </div>
      <AddGym open={adding != null} name={adding?.name ?? ''} outdoor={adding?.outdoor} onClose={() => setAdding(null)} onDone={(id) => { setAdding(null); navigate('/gyms/' + id); }} />
    </div>
  );
}
