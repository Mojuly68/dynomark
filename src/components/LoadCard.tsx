import { useMemo } from 'react';
import { useStore } from '../store/Store';
import { Card, H2, cx } from './ui';
import { weekLoad } from '../lib/weekload';

/** Last 7 days against the climber's usual week. */
export function LoadCard() {
  const { data } = useStore();
  const w = useMemo(() => weekLoad(data), [data]);
  const max = Math.max(1, w.usual ?? 0, ...w.weeks.map((x) => x.load));
  if (!data.climbs.length && !data.training.length) return null;
  return (
    <Card className="flex flex-col gap-3">
      <H2 right={<span className="text-xs text-muted">Last 7 days</span>}>Training load</H2>
      <div className="flex flex-col gap-0.5"><span className="font-display text-[22px] font-black leading-tight">{w.word}</span><span className="text-[13px] text-muted">{w.note}</span></div>
      <div className="relative flex h-24 items-end gap-1.5" role="img" aria-label={'Load per week, oldest first: ' + w.weeks.map((x) => x.load).join(', ') + (w.usual ? '. Usual week ' + w.usual : '')}>
        {w.usual != null && <span aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-muted" style={{ bottom: (w.usual / max) * 100 + '%' }} />}
        {w.weeks.map((x, i) => <span key={i} className={cx('anim-grow relative min-h-[3px] flex-1 rounded-t-md', x.current ? 'bg-route' : 'bg-surface-2')} style={{ height: (x.load / max) * 100 + '%' }} />)}
      </div>
      <div className="flex justify-between font-mono text-[11px] text-muted"><span>8 weeks ago</span>{w.usual != null && <span>dashed: your usual</span>}<span className="text-route">now</span></div>
      <p className="m-0 text-xs text-muted">Counts your tries and training sets, with harder climbs counting more. It describes your log. It isn’t medical or injury advice.</p>
    </Card>
  );
}
