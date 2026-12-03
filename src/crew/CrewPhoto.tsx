import { useState, type ReactNode } from 'react';
import { Camera } from 'lucide-react';
import { useCrew } from './CrewProvider';
import { CrewAvatar } from './ui';
import { Button, Sheet } from '../components/ui';
import { useToast } from '../components/Toast';
import { useStore } from '../store/Store';
import { shrinkPhoto, squarePhoto } from '../lib/image';

/**
 * Adds, changes or removes the Crew photo, and keeps it the same as the profile photo.
 * A profile photo is only shared once the climber has chosen a Crew photo (or taps "Use in Crew too"); after that, changing
 * one changes both.
 */
export function useCrewPhoto() {
  const crew = useCrew();
  const toast = useToast();
  const { data, update } = useStore();
  const [busy, setBusy] = useState(false);
  const id = crew?.me?.id;
  const photo = id ? crew?.photos?.[id] : undefined;
  const put = async (make: () => Promise<string | null>, said?: string) => {
    if (!crew?.api) return false;
    setBusy(true);
    try {
      const p = await make();
      await crew.api.setPhoto(p);
      await crew.loadPhotos();
      toast(said ?? (p ? 'Your crew can see your photo' : 'Photo removed'));
      return true;
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      toast(m === 'decode' || m === 'not-an-image' ? 'Couldn’t read that image. Try a JPEG or PNG.' : 'Couldn’t update the photo' + (m ? ': ' + m : '. Try again.'));
      return false;
    } finally { setBusy(false); }
  };
  return {
    /** False while unknown, or when the server doesn't offer photos. */
    offered: !!crew?.photos && !!crew?.me, photo, busy, profilePhoto: data.user.photo,
    useProfile: () => put(() => shrinkPhoto(data.user.photo!)),
    // A photo picked here becomes the profile photo too.
    useFile: (f: File) => put(async () => { const sq = await squarePhoto(f); update((d) => ({ ...d, user: { ...d.user, photo: sq } })); return shrinkPhoto(sq); }),
    remove: () => put(async () => null),
    /** After the profile photo changed in Profile. */
    profileChanged: (sq: string | null) => {
      const ready = !!crew?.photos && !!crew?.me;
      if (!ready) { toast(sq ? 'Photo updated' : 'Photo removed'); return; }
      if (photo) {
        if (sq) void put(() => shrinkPhoto(sq), 'Photo updated here and in Crew');
        else toast('Photo removed', { label: 'Remove from Crew too', onClick: () => void put(async () => null) });
        return;
      }
      if (sq) toast('Photo updated', { label: 'Use in Crew too', onClick: () => void put(() => shrinkPhoto(sq)) });
      else toast('Photo removed');
    },
  };
}

export function CrewPhotoButtons({ onDone }: { onDone?: () => void }) {
  const cp = useCrewPhoto();
  const run = async (p: Promise<boolean>) => { if (await p) onDone?.(); };
  return (
    <div className="flex flex-col gap-2">
      {cp.profilePhoto && !cp.photo && <Button variant="primary" disabled={cp.busy} onClick={() => void run(cp.useProfile())}>{cp.busy ? 'Saving…' : 'Use my profile photo'}</Button>}
      <label className="relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 px-4 text-[15px] font-semibold"><Camera size={18} aria-hidden="true" />{cp.photo ? 'Change photo' : 'Choose a photo'}<input type="file" accept="image/*" className="sr-only-input" disabled={cp.busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void run(cp.useFile(f)); }} /></label>
      {cp.photo && <Button variant="danger" disabled={cp.busy} onClick={() => void run(cp.remove())}>Remove photo</Button>}
      <p className="m-0 text-xs leading-snug text-muted">Only your accepted friends see it. Without one they see your initials. Choosing one here also sets your profile photo, and a new profile photo then updates this one.</p>
    </div>
  );
}

/** "You" at the start of the friends row: tap to add or change the photo friends see. */
export function MyCrewPhoto({ label = 'You' }: { label?: ReactNode }) {
  const crew = useCrew();
  const cp = useCrewPhoto();
  const [open, setOpen] = useState(false);
  if (!crew?.me) return null;
  const face = (
    <>
      <span className="relative">
        <CrewAvatar p={crew.me} size={72} me />
        {cp.offered && <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-bg bg-ink text-bg"><Camera size={14} /></span>}
      </span>
      <span className="w-full truncate text-center text-[13px] font-semibold">{cp.offered && !cp.photo ? 'Add photo' : label}</span>
    </>
  );
  if (!cp.offered) return <span className="flex w-[76px] shrink-0 flex-col items-center gap-1.5">{face}</span>;
  return (
    <>
      <button type="button" aria-label={cp.photo ? 'Change your crew photo' : 'Add your crew photo'} onClick={() => setOpen(true)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5">{face}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your crew photo">
        <div className="flex justify-center py-1"><CrewAvatar p={crew.me} size={120} me /></div>
        <CrewPhotoButtons onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
