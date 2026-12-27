import { useEffect, useState } from 'react';
import { ChartColumn, Flag, Plus, UserSearch } from 'lucide-react';
import { Button } from './ui';
import { navigate } from '../lib/router';
import { PARTNERS_ON } from '../partners/api';

const KEY = 'dynomark.tour';
const OPEN = 'dynomark:walkthrough';

/** Open the walkthrough again (the "How DYNOMARK works" link in Profile). */
export const showWalkthrough = () => { window.dispatchEvent(new Event(OPEN)); };

const STEPS = [
  { Icon: Plus, title: 'Log a climb in seconds', text: 'Tap the + button, pick the grade and how it went. Finish the session when you’re done.' },
  { Icon: ChartColumn, title: 'Watch your grades climb', text: 'Progress shows your hardest sends, your volume and how your grades change over time.' },
  PARTNERS_ON
    ? { Icon: UserSearch, title: 'Find a climbing partner', text: 'Open Find partners to meet climbers 18 and older at your gym. Listing and searching are part of Pro.' }
    : { Icon: Flag, title: 'Chase your projects', text: 'Save the climbs you’re working on and track every attempt until you send.' },
];

const pending = () => { try { return localStorage.getItem(KEY) === 'pending'; } catch { return false; } };

/** Three skippable screens, shown once on a new install. */
export function Walkthrough() {
  const [step, setStep] = useState<number | null>(() => (pending() ? 0 : null));
  useEffect(() => {
    const open = () => setStep(0);
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);
  if (step == null) return null;
  const { Icon, title, text } = STEPS[step];
  const last = step === STEPS.length - 1;
  const close = () => { try { localStorage.setItem(KEY, 'done'); } catch { /* shows again next launch */ } setStep(null); };
  return (
    <div role="dialog" aria-modal="true" aria-label="How DYNOMARK works" className="anim-fade fixed inset-0 z-[80] flex flex-col bg-bg px-6 pr-[calc(24px+var(--sa-right))] duo:grid duo:grid-cols-(--duo-split) duo:grid-rows-[auto_minmax(0,1fr)] duo:gap-x-[41px] duo:pl-5 duo:pr-[calc(20px+var(--sa-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-ink">
      <div className="flex justify-end duo:col-span-2"><button type="button" onClick={close} className="min-h-11 px-2 text-[15px] font-semibold text-muted">Skip</button></div>
      <div aria-live="polite" className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-5 text-center">
        <span className="flex h-24 w-24 items-center justify-center rounded-[28px] bg-accent text-accent-ink"><Icon size={46} strokeWidth={2.4} aria-hidden="true" /></span>
        <h2 className="m-0 font-display text-[28px] font-black leading-tight">{title}</h2>
        <p className="m-0 text-base leading-relaxed text-muted">{text}</p>
      </div>
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-4 duo:justify-center">
        <div className="flex gap-2" aria-label={`Step ${step + 1} of ${STEPS.length}`} role="img">
          {STEPS.map((s, i) => <span key={s.title} className={'h-2 rounded-full ' + (i === step ? 'w-6 bg-accent' : 'w-2 bg-line')} />)}
        </div>
        <Button variant="primary" size="lg" className="w-full" onClick={() => (last ? close() : setStep(step + 1))}>{last ? 'Start climbing' : 'Next'}</Button>
        {last && <button type="button" onClick={() => { close(); navigate('/import'); }} className="min-h-11 px-2 text-[15px] font-semibold text-route underline">Bring climbs from another app</button>}
      </div>
    </div>
  );
}
