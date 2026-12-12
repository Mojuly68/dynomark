// Sessions: connection requests and invites to climb. The only "messages" are fixed replies.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPlus, MapPin } from 'lucide-react';
import { useCrew } from '../crew/CrewProvider';
import { CrewAvatar, DemoNote, timeAgo } from '../crew/ui';
import { Button, Empty, H1, cx, inputCls } from '../components/ui';
import { useToast } from '../components/Toast';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/Store';
import { saveBlob } from '../lib/backup';
import { usePartners } from '../partners/api';
import { DISCIPLINES, INTROS, INVITE_NOTES, REPLIES, inviteState, type Climber, type Invite } from '../partners/model';
import { ClimberCard, CrewTabs, SafetyNote, nameOf, partnersChanged } from '../partners/ui';

export function PartnerSessions() {
  const crew = useCrew();
  const api = usePartners();
  const toast = useToast();
  const { data } = useStore();
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [requests, setRequests] = useState<Climber[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const me = crew?.me?.id ?? 'd-me';

  const load = useCallback(async () => {
    if (!api) return;
    try {
      const [i, r] = await Promise.all([api.invites(), api.requests()]);
      setInvites(i); setRequests(r);
      await api.markRead(i.filter((x) => x.to.id === me && x.status === 'pending').map((x) => x.id));
      partnersChanged();
    } catch { toast("Couldn't load sessions."); setInvites([]); }
  }, [api, me, toast]);
  useEffect(() => { void load(); }, [load]);

  const groups = useMemo(() => {
    const now = Date.now();
    const all = (invites ?? []).slice().sort((a, b) => a.at.localeCompare(b.at));
    return {
      answer: all.filter((i) => i.to.id === me && i.status === 'pending' && Date.parse(i.at) > now),
      upcoming: all.filter((i) => i.status === 'accepted' && inviteState(i, now) !== 'completed'),
      waiting: all.filter((i) => i.from.id === me && i.status === 'pending' && Date.parse(i.at) > now),
      past: all.filter((i) => inviteState(i, now) === 'completed' || i.status === 'declined' || i.status === 'cancelled' || (i.status === 'pending' && Date.parse(i.at) <= now)).reverse().slice(0, 15),
    };
  }, [invites, me]);

  if (!crew || crew.status !== 'ready') return <Empty title="Join Crew first" action={<Button variant="primary" onClick={() => navigate('/crew')}>Open Crew</Button>} />;
  if (!api) return <div role="status" className="py-16 text-center text-sm text-muted">Loading…</div>;

  const run = async (id: string, f: () => Promise<void>, msg?: string) => {
    setBusy(id);
    try { await f(); await load(); if (msg) toast(msg); }
    catch (e) { toast(e instanceof Error ? e.message : 'That didn’t go through. Try again.'); }
    finally { setBusy(null); }
  };

  const card = (i: Invite) => (
    <InviteCard key={i.id} i={i} me={me} busy={busy === i.id}
      onAnswer={(s) => void run(i.id, () => api.answer(i.id, s), s === 'accepted' ? 'See you there' : s === 'declined' ? 'Declined' : 'Cancelled')}
      onReply={(code) => void run(i.id, () => api.reply(i.id, code))}
      onSuggest={(at) => void run(i.id, async () => {
        // A suggested time is a new invite the other way; the old one is closed.
        const to = i.from.id === me ? i.to.id : i.from.id;
        await api.invite(to, { gym: i.gym, at, durationMin: i.durationMin, discipline: i.discipline, note: i.note });
        await api.answer(i.id, i.to.id === me && i.status === 'pending' ? 'declined' : 'cancelled');
      }, 'New time sent')} />
  );

  return (
    <div className="flex flex-col gap-4">
      <H1>Sessions</H1>
      <CrewTabs at="sessions" />
      {crew.mode === 'demo' && <DemoNote />}
      {invites === null ? <div role="status" className="py-10 text-center text-sm text-muted">Loading…</div> : (
        <>
          {requests.length > 0 && (
            <Group title="Want to connect" n={requests.length}>
              {requests.map((c) => (
                <ClimberCard key={c.id} c={c} units={data.settings.units} foot={(
                  <>
                    {c.intro != null && INTROS[c.intro] && <p className="m-0 rounded-xl bg-bg px-3 py-2 text-sm">“{INTROS[c.intro]}”</p>}
                    <div className="flex gap-2">
                      <Button size="sm" variant="primary" className="flex-1" disabled={busy === c.id} onClick={() => void run(c.id, () => crew.api!.accept(c.id), nameOf(c) + ' is in your crew')}>Accept</Button>
                      <Button size="sm" disabled={busy === c.id} onClick={() => void run(c.id, async () => { await crew.api!.remove(c.id); await api.markRead(['req-' + c.id]); }, 'Declined')}>Decline</Button>
                    </div>
                  </>
                )} />
              ))}
              <p className="m-0 text-xs text-muted">Declining doesn’t tell them. Accepting adds them to your crew, so you see each other’s posted sessions.</p>
            </Group>
          )}
          {groups.answer.length > 0 && <Group title="Needs your answer" n={groups.answer.length}>{groups.answer.map(card)}</Group>}
          {groups.upcoming.length > 0 && <Group title="Upcoming">{groups.upcoming.map(card)}</Group>}
          {groups.waiting.length > 0 && <Group title="Waiting for an answer">{groups.waiting.map(card)}</Group>}
          {!requests.length && !groups.answer.length && !groups.upcoming.length && !groups.waiting.length && (
            <Empty title="No sessions planned" body="Invite someone from your crew to climb: open their profile in Find partners and tap Invite to climb." action={<Button variant="primary" onClick={() => navigate('/crew/find')}>Find partners</Button>} />
          )}
          {groups.past.length > 0 && <Group title="Past">{groups.past.map(card)}</Group>}
          <SafetyNote />
        </>
      )}
    </div>
  );
}

function Group({ title, n, children }: { title: string; n?: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="m-0 flex items-center gap-2 font-display text-lg font-black">{title}{n ? <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-orange px-1.5 text-xs font-black text-accent-ink">{n}</span> : null}</h2>
      {children}
    </section>
  );
}

const STATE_LABEL = { pending: 'Waiting', accepted: 'On', declined: 'Declined', cancelled: 'Cancelled', completed: 'Done' } as const;

function InviteCard({ i, me, busy, onAnswer, onReply, onSuggest }: { i: Invite; me: string; busy: boolean; onAnswer: (s: 'accepted' | 'declined' | 'cancelled') => void; onReply: (code: number) => void; onSuggest: (at: string) => void }) {
  const [suggest, setSuggest] = useState(false);
  const [day, setDay] = useState(() => localKey(new Date(Date.parse(i.at) + 864e5)));
  const [time, setTime] = useState(() => { const d = new Date(i.at); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); });
  const next = new Date(day + 'T' + time);
  const nextOk = !isNaN(next.getTime()) && next.getTime() > Date.now() && next.getTime() < Date.now() + 60 * 864e5;
  const mine = i.from.id === me;
  const other = mine ? i.to : i.from;
  const state = inviteState(i);
  const when = new Date(i.at);
  const past = Date.parse(i.at) <= Date.now();
  const open = (state === 'pending' || state === 'accepted') && !past;
  // Before the session: on my way / late / another day. After it: thanks.
  const replies = state === 'completed' ? [5] : state === 'accepted' ? [0, 1, 2, 3, 4] : [];
  const ics = () => {
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(when.getTime() + i.durationMin * 6e4);
    const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DYNOMARK//Crew//EN', 'BEGIN:VEVENT', 'UID:' + i.id + '@dynomark-app.com', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(when), 'DTEND:' + stamp(end),
      'SUMMARY:Climbing with ' + nameOf(other).replace(/[,;\\]/g, ' '), 'LOCATION:' + i.gym.name.replace(/[,;\\]/g, ' '), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    void saveBlob('climbing-' + localKey(when) + '.ics', new Blob([text], { type: 'text/calendar' }));
  };
  return (
    <article className={cx('flex flex-col gap-3 rounded-[20px] border p-4', state === 'accepted' && !past ? 'border-accent/50 bg-accent/5' : 'border-line bg-surface')}>
      <a href={href('/crew/p/' + other.id)} className="flex items-center gap-3 text-ink no-underline">
        <CrewAvatar p={other} size={48} />
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="truncate text-[15px]">{mine ? 'You invited ' + nameOf(other) : nameOf(other) + ' invited you'}</b>
          <span className="text-xs text-muted">{timeAgo(i.createdAt)}</span>
        </span>
        <span className={cx('shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold', state === 'accepted' ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>{STATE_LABEL[state]}</span>
      </a>
      <div className="flex flex-col gap-1 rounded-2xl bg-bg px-3.5 py-3">
        <b className="font-display text-xl font-black">{when.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} · {when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b>
        <span className="flex items-center gap-1.5 text-sm"><MapPin size={14} className="text-route" aria-hidden="true" />{i.gym.name}</span>
        <span className="text-[13px] text-muted">{[DISCIPLINES.find((d) => d.id === i.discipline)?.short, Math.round(i.durationMin / 30) / 2 + ' h', i.note != null ? INVITE_NOTES[i.note] : ''].filter(Boolean).join(' · ')}</span>
      </div>
      {i.replies.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {i.replies.slice(-4).map((r, k) => <li key={k} className={cx('max-w-[80%] rounded-2xl px-3 py-1.5 text-sm', r.by === me ? 'self-end bg-accent/15' : 'self-start bg-surface-2')}><b className="mr-1.5 text-xs">{r.by === me ? 'You' : nameOf(other)}</b>{REPLIES[r.code]}</li>)}
        </ul>
      )}
      {state === 'pending' && !mine && open && (
        <div className="flex gap-2">
          <Button size="sm" variant="primary" className="flex-1" disabled={busy} onClick={() => onAnswer('accepted')}>I’m in</Button>
          <Button size="sm" disabled={busy} onClick={() => onAnswer('declined')}>Can’t make it</Button>
        </div>
      )}
      {replies.length > 0 && (state === 'completed' || open) && (
        <div role="group" aria-label="Quick replies" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
          {replies.map((code) => <button key={code} type="button" disabled={busy} onClick={() => onReply(code)} className="flex h-9 shrink-0 items-center rounded-full border border-line bg-bg px-3 text-[13px] font-bold">{REPLIES[code]}</button>)}
        </div>
      )}
      {open && (state === 'accepted' || !mine) && !suggest && <Button size="sm" disabled={busy} onClick={() => setSuggest(true)}>Suggest a time</Button>}
      {open && suggest && (
        <div className="flex flex-col gap-2 rounded-2xl bg-bg p-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">Day<input type="date" className={inputCls} value={day} min={localKey(new Date())} onChange={(e) => setDay(e.target.value)} /></label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">Time<input type="time" className={inputCls} value={time} step={900} onChange={(e) => setTime(e.target.value)} /></label>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" className="flex-1" disabled={busy || !nextOk} onClick={() => onSuggest(next.toISOString())}>Send new time</Button>
            <Button size="sm" variant="ghost" onClick={() => setSuggest(false)}>Back</Button>
          </div>
        </div>
      )}
      {open && (
        <div className="flex gap-2">
          {state === 'accepted' && <Button size="sm" className="flex-1" onClick={ics}><CalendarPlus size={16} aria-hidden="true" />Add to calendar</Button>}
          {(mine || state === 'accepted') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => onAnswer('cancelled')}>{mine && state === 'pending' ? 'Cancel invite' : 'Cancel session'}</Button>}
        </div>
      )}
    </article>
  );
}

const localKey = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
