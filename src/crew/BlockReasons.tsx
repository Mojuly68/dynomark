import { useState } from 'react';
import { Button } from '../components/ui';
import { useCrew } from './CrewProvider';
import type { CrewProfile } from './types';

const REASONS = ['Offensive username', 'Offensive photo', 'Harassment or bullying', 'Spam or fake account', 'Something else'];

/** Block someone, with or without a report. `onDone` gets the message to show. */
export function BlockReasons({ person, intro, onDone }: { person: CrewProfile; intro: string; onDone: (msg: string) => void }) {
  const api = useCrew()?.api;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!api) return null;
  const block = async (reason?: string) => {
    setBusy(true); setFailed(false);
    try {
      await api.block(person.id);
      if (reason) await api.report(person.id, reason).catch(() => undefined);
      onDone('@' + person.username + (reason ? ' is blocked and reported' : ' is blocked'));
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  return (
    <>
      <p className="m-0 text-sm text-muted">{intro}</p>
      {REASONS.map((r) => <Button key={r} variant="ghost" className="justify-start" disabled={busy} onClick={() => void block(r)}>{r}</Button>)}
      <Button variant="danger" disabled={busy} onClick={() => void block()}>Block without reporting</Button>
      {failed && <p role="alert" className="m-0 text-sm text-[#FFB199]">Couldn't block right now. Try again.</p>}
    </>
  );
}
