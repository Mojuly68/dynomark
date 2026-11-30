import { useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';

// Drawings of the built-in exercises, made for DYNOMARK: a jointed figure posed with two-bone inverse kinematics,
// so limbs keep their length while it moves. Each exercise has a start and an end pose; the large drawing moves
// between them (with "reduce motion" on, both poses are shown still).

type P = [number, number];
interface Pose {
  /** Neck base (or shoulder centre) and hips. */
  sh: P; hp: P;
  hands: [P, P]; feet: [P, P];
  /** Which way elbows and knees bend: 1 or -1, left then right. */
  el?: [number, number]; kn?: [number, number];
  /** Half widths; 0 = seen from the side. */
  sw?: number; hw?: number;
  /** Head centre, if not straight above the neck. */
  head?: P;
}
type Scene = 'board' | 'bar' | 'lowbar' | 'floor' | 'wall' | 'campus';
interface Art { a: Pose; b: Pose; scene: Scene; weight?: 'hip' | 'hand' | 'barbell'; ms?: number; labels?: [string, string]; hold?: boolean }

const ARM = 25, LEG = 31, HEAD = 10.5;

/** Elbow or knee between two points. */
function joint(a: P, c: P, len: number, dir: number): P {
  const dx = c[0] - a[0], dy = c[1] - a[1];
  const d = Math.max(0.001, Math.min(Math.hypot(dx, dy), len * 2 - 0.01));
  const h = Math.sqrt(Math.max(0, len * len - (d / 2) * (d / 2)));
  const ux = dx / Math.hypot(dx, dy || 0.001), uy = dy / Math.hypot(dx || 0.001, dy);
  return [a[0] + ux * (d / 2) - uy * h * dir, a[1] + uy * (d / 2) + ux * h * dir];
}
/** Keep a hand or foot within reach, so limbs never stretch. */
function reach(a: P, c: P, len: number): P {
  const dx = c[0] - a[0], dy = c[1] - a[1], d = Math.hypot(dx, dy);
  if (d <= len * 2) return c;
  return [a[0] + (dx / d) * len * 2, a[1] + (dy / d) * len * 2];
}
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    sh: mix(a.sh, b.sh, t), hp: mix(a.hp, b.hp, t),
    hands: [mix(a.hands[0], b.hands[0], t), mix(a.hands[1], b.hands[1], t)],
    feet: [mix(a.feet[0], b.feet[0], t), mix(a.feet[1], b.feet[1], t)],
    el: t < 0.5 ? a.el : b.el ?? a.el, kn: t < 0.5 ? a.kn : b.kn ?? a.kn,
    sw: a.sw, hw: a.hw,
    head: a.head && b.head ? mix(a.head, b.head, t) : undefined,
  };
}

// Canvas 240 × 200, floor at 188. Front view unless noted.
const X = 120;
const hang = (o: Partial<Pose> & { y?: number; grip?: number; top?: number } = {}): Pose => {
  const y = o.y ?? 70, grip = o.grip ?? 22, top = o.top ?? 24;
  return { sh: [X, y], hp: [X, y + 44], hands: [[X - grip, top], [X + grip, top]], feet: [[X - 7, y + 106], [X + 7, y + 106]], el: [-1, 1], kn: [1, -1], sw: 15, hw: 7, ...o };
};

const ART: Record<string, Art> = {
  'ex-maxhang': { scene: 'board', weight: 'hip', hold: true, a: hang({ top: 28, y: 73 }), b: hang({ top: 28, y: 74.5 }), labels: ['Hang 10 s', 'Hang 10 s'] },
  'ex-repeaters': { scene: 'board', a: hang({ top: 28, y: 73 }), b: hang({ top: 28, y: 82, hands: [[X - 34, 122], [X + 34, 122]], feet: [[X - 9, 186], [X + 9, 186]], el: [1, -1] }), ms: 2000, labels: ['7 s hang', '3 s rest'] },
  'ex-fingerboard': { scene: 'board', a: hang({ top: 28, y: 73, grip: 17 }), b: hang({ top: 28, y: 71, grip: 46 }), ms: 1900, labels: ['Close', 'Wide'] },
  'ex-deadhang': { scene: 'bar', hold: true, a: hang({ y: 73, grip: 26 }), b: hang({ y: 71, grip: 26 }), labels: ['Hang', 'Hang'] },
  'ex-pullup': { scene: 'bar', a: hang({ y: 72, grip: 30 }), b: hang({ y: 34, grip: 32, feet: [[X - 7, 138], [X + 7, 138]] }), labels: ['Start', 'Pull'] },
  'ex-wpullup': { scene: 'bar', weight: 'hip', a: hang({ y: 72, grip: 30 }), b: hang({ y: 34, grip: 32, feet: [[X - 7, 138], [X + 7, 138]] }), labels: ['Start', 'Pull'] },
  'ex-campus': { scene: 'campus', a: hang({ y: 117, hands: [[X - 24, 70], [X + 24, 70]], feet: [[X - 4, 186], [X + 12, 184]], kn: [1, 1] }), b: hang({ y: 56, hands: [[X - 20, 10], [X + 24, 40]], feet: [[X - 10, 154], [X + 6, 150]], kn: [1, 1] }), labels: ['Start on 1', 'Reach 3, then 5'] },
  // Side view: facing right.
  'ex-row': { scene: 'lowbar', a: { sh: [84, 138], hp: [125, 154], hands: [[88, 89], [88, 89]], feet: [[184, 183], [184, 183]], el: [1, 1], kn: [-1, -1], head: [69, 131] }, b: { sh: [76, 106], hp: [116, 127], hands: [[88, 89], [88, 89]], feet: [[171, 183], [171, 183]], el: [1, 1], kn: [-1, -1], head: [62, 98] }, labels: ['Start', 'Row'] },
  'ex-fl': { scene: 'bar', a: { sh: [120, 73], hp: [120, 117], hands: [[120, 24], [120, 24]], feet: [[128, 176], [118, 176]], el: [-1, -1], kn: [-1, -1], head: [124, 60] }, b: { sh: [92, 64], hp: [136, 66], hands: [[120, 24], [120, 24]], feet: [[144, 66], [140, 70]], el: [-1, -1], kn: [1, 1], head: [78, 60] }, labels: ['Hang', 'Tuck, back level'] },
  'ex-legs': { scene: 'bar', a: { sh: [108, 73], hp: [108, 117], hands: [[108, 24], [108, 24]], feet: [[112, 178], [106, 178]], el: [-1, -1], kn: [-1, -1], head: [113, 61] }, b: { sh: [105, 73], hp: [108, 116], hands: [[108, 24], [108, 24]], feet: [[169, 108], [169, 113]], el: [-1, -1], kn: [-1, -1], head: [111, 61] }, labels: ['Hang', 'Lift legs'] },
  'ex-pushup': { scene: 'floor', a: { sh: [164, 138], hp: [122, 152], hands: [[164, 186], [164, 186]], feet: [[62, 184], [62, 184]], el: [1, 1], kn: [1, 1], head: [180, 132] }, b: { sh: [164, 168], hp: [121, 173], hands: [[162, 186], [162, 186]], feet: [[60, 184], [60, 184]], el: [1, 1], kn: [1, 1], head: [180, 166] }, labels: ['Top', 'Chest low'] },
  'ex-grip': { scene: 'floor', weight: 'hand', a: { sh: [118, 106], hp: [96, 142], hands: [[138, 152], [126, 140]], feet: [[112, 186], [106, 186]], el: [-1, -1], kn: [-1, -1], head: [130, 96] }, b: { sh: [116, 82], hp: [108, 125], hands: [[138, 126], [124, 130]], feet: [[112, 186], [106, 186]], el: [-1, -1], kn: [-1, -1], head: [120, 68] }, labels: ['Pinch', 'Lift'] },
  // Front view.
  'ex-press': { scene: 'floor', weight: 'barbell', a: hang({ y: 82, hands: [[X - 28, 76], [X + 28, 76]], feet: [[X - 18, 186], [X + 18, 186]] }), b: hang({ y: 82, hands: [[X - 28, 36], [X + 28, 36]], feet: [[X - 18, 186], [X + 18, 186]] }), labels: ['Shoulders', 'Overhead'] },
  'ex-mobility': { scene: 'floor', ms: 2200, a: hang({ sh: [88, 108], hp: [84, 150], hands: [[74, 134], [102, 134]], feet: [[66, 186], [138, 186]], el: [1, -1], kn: [1, -1] }), b: hang({ sh: [152, 108], hp: [156, 150], hands: [[138, 134], [166, 134]], feet: [[102, 186], [174, 186]], el: [1, -1], kn: [1, -1] }), labels: ['One side', 'Other side'] },
  'ex-arc': { scene: 'wall', ms: 1500, a: hang({ sh: [96, 92], hp: [98, 136], hands: [[70, 62], [122, 56]], feet: [[76, 176], [124, 170]], el: [-1, 1], kn: [1, -1] }), b: hang({ sh: [144, 92], hp: [142, 136], hands: [[118, 56], [170, 62]], feet: [[116, 170], [166, 176]], el: [-1, 1], kn: [1, -1] }), labels: ['Keep moving', 'No stepping off'] },
  'ex-4x4': { scene: 'wall', ms: 1200, a: hang({ sh: [X, 118], hp: [X, 154], hands: [[96, 82], [146, 96]], feet: [[94, 186], [146, 184]], el: [-1, 1], kn: [1, -1] }), b: hang({ sh: [X, 74], hp: [X, 114], hands: [[100, 42], [146, 34]], feet: [[96, 152], [146, 160]], el: [-1, 1], kn: [1, -1] }), labels: ['4 problems', '× 4 rounds'] },
};

export const hasArt = (id: string) => id in ART;

const INK = 'var(--c-ink)', LIME = 'var(--c-accent, #C6F432)', MUTED = 'var(--c-muted)', LINE = 'var(--c-line)';
const path = (pts: P[]) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');

function Holds() {
  const holds: [number, number, string][] = [[70, 60, '#FF8A3D'], [122, 54, '#C6F432'], [170, 60, '#FF8A3D'], [98, 40, '#8CC8FF'], [146, 33, '#C6F432'], [96, 82, '#C6F432'], [146, 96, '#FF8A3D'], [76, 180, '#8CC8FF'], [124, 174, '#FF8A3D'], [166, 180, '#C6F432'], [96, 154, '#8CC8FF'], [146, 162, '#8CC8FF'], [50, 110, '#FF8A3D'], [192, 118, '#8CC8FF']];
  return <g>{holds.map(([x, y, c], i) => <ellipse key={i} cx={x} cy={y} rx="8" ry="5.5" fill={c} opacity="0.75" />)}</g>;
}

function SceneBack({ scene }: { scene: Scene }) {
  return (
    <g>
      {scene === 'wall' && <><rect x="28" y="8" width="184" height="180" rx="8" fill={LINE} opacity="0.45" /><Holds /></>}
      {scene !== 'wall' && <path d="M24 189H216" stroke={LINE} strokeWidth="4" strokeLinecap="round" />}
      {scene === 'board' && <><rect x="50" y="4" width="140" height="22" rx="5" fill="#B98A55" /><path d="M54 25H186" stroke="#8A623A" strokeWidth="4" strokeLinecap="round" /><path d="M66 14H92M108 14H132M148 14H174" stroke="#8A623A" strokeWidth="5" strokeLinecap="round" /></>}
      {scene === 'bar' && <path d="M58 22H182" stroke={MUTED} strokeWidth="6" strokeLinecap="round" />}
      {scene === 'lowbar' && <><path d="M88 88V188" stroke={LINE} strokeWidth="6" strokeLinecap="round" /><circle cx="88" cy="88" r="6" fill={MUTED} /></>}
      {scene === 'campus' && [0, 1, 2, 3, 4].map((i) => <g key={i}><path d={'M64 ' + (70 - i * 15) + 'H176'} stroke="#B98A55" strokeWidth="6" strokeLinecap="round" /><text x="192" y={74 - i * 15} fontSize="11" fontWeight="700" fill={MUTED} textAnchor="middle">{i + 1}</text></g>)}
    </g>
  );
}

function Figure({ p, art, ghost }: { p: Pose; art: Art; ghost?: boolean }) {
  const sw = p.sw ?? 0, hw = p.hw ?? 0;
  const front = sw > 0;
  const sL: P = [p.sh[0] - sw, p.sh[1]], sR: P = [p.sh[0] + sw, p.sh[1]];
  const hL: P = [p.hp[0] - hw, p.hp[1]], hR: P = [p.hp[0] + hw, p.hp[1]];
  const el = p.el ?? [1, -1], kn = p.kn ?? [1, -1];
  const haL = reach(sL, p.hands[0], ARM), haR = reach(sR, p.hands[1], ARM);
  const foL = reach(hL, p.feet[0], LEG), foR = reach(hR, p.feet[1], LEG);
  const eL = joint(sL, haL, ARM, el[0]), eR = joint(sR, haR, ARM, el[1]);
  const kL = joint(hL, foL, LEG, kn[0]), kR = joint(hR, foR, LEG, kn[1]);
  const head: P = p.head ?? [p.sh[0], p.sh[1] - 17];
  const back = ghost ? MUTED : front ? INK : MUTED;
  const main = ghost ? MUTED : INK;
  return (
    <g opacity={ghost ? 0.3 : 1} strokeLinecap="round" strokeLinejoin="round" fill="none">
      {/* Far side first */}
      <path d={path([sR, eR, haR])} stroke={back} strokeWidth="9" />
      <path d={path([hR, kR, foR])} stroke={back} strokeWidth="11" />
      {art.weight === 'hip' && !ghost && <><path d={path([p.hp, [p.hp[0], p.hp[1] + 34]])} stroke={MUTED} strokeWidth="2.5" /><circle cx={p.hp[0]} cy={p.hp[1] + 42} r="13" fill="#FF8A3D" stroke="none" /><circle cx={p.hp[0]} cy={p.hp[1] + 42} r="4" fill="#111214" stroke="none" /></>}
      {front
        ? <path d={path([sL, sR, hR, hL]) + 'Z'} stroke={ghost ? MUTED : LIME} fill={ghost ? MUTED : LIME} strokeWidth="11" />
        : <path d={path([p.sh, p.hp])} stroke={ghost ? MUTED : LIME} strokeWidth="19" />}
      <path d={path([hL, kL, foL])} stroke={main} strokeWidth="11" />
      <circle cx={head[0]} cy={head[1]} r={HEAD} fill={main} stroke="none" />
      <path d={path([sL, eL, haL])} stroke={main} strokeWidth="9" />
      {art.weight === 'barbell' && !ghost && <><path d={path([[haL[0] - 44, haL[1] - 3], [haR[0] + 44, haR[1] - 3]])} stroke={MUTED} strokeWidth="4" /><rect x={haL[0] - 46} y={haL[1] - 21} width="9" height="36" rx="3" fill="#FF8A3D" stroke="none" /><rect x={haR[0] + 37} y={haR[1] - 21} width="9" height="36" rx="3" fill="#FF8A3D" stroke="none" /></>}
      {art.weight === 'hand' && !ghost && <><rect x={haL[0] - 8} y={haL[1]} width="16" height="11" rx="2" fill="#B98A55" stroke="none" /><path d={path([[haL[0], haL[1] + 11], [haL[0], haL[1] + 18]])} stroke={MUTED} strokeWidth="2.5" /><rect x={haL[0] - 15} y={haL[1] + 18} width="30" height="16" rx="4" fill="#FF8A3D" stroke="none" /></>}
    </g>
  );
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Small still drawing for lists. Custom exercises get an icon. */
export function ExerciseThumb({ id, size = 56 }: { id: string; size?: number }) {
  const art = ART[id];
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-bg" style={{ width: size, height: size }} aria-hidden="true">
      {art ? <svg viewBox="20 0 200 200" width={size} height={size}><SceneBack scene={art.scene} /><Figure p={art.b} art={art} /></svg> : <Dumbbell size={Math.round(size * 0.42)} className="text-muted" />}
    </span>
  );
}

/** Large drawing that moves between the start and end of the exercise. */
export function ExerciseMotion({ id, name }: { id: string; name: string }) {
  const art = ART[id];
  const [still] = useState(reduced);
  const [t, setT] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (!art || still) return;
    const ms = art.ms ?? 1300, pause = art.hold ? 0 : 450, half = ms + pause;
    let t0 = 0;
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const x = (now - t0) % (half * 2);
      const back = x >= half;
      const k = Math.min(1, (back ? x - half : x) / ms);
      setT(back ? 1 - ease(k) : ease(k));
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [art, still]);
  if (!art) return null;
  const label = art.labels?.[t < 0.5 ? 0 : 1];
  return (
    <div className="relative flex shrink-0 justify-center overflow-hidden rounded-[20px] border border-line bg-bg py-3">
      {still ? (
        <div className="flex">
          {[art.a, art.b].map((p, i) => (
            <span key={i} className="flex flex-col items-center gap-1"><svg viewBox="20 0 200 200" width="160" height="160" role="img" aria-label={name + ', ' + (art.labels?.[i] ?? (i ? 'end' : 'start'))}><SceneBack scene={art.scene} /><Figure p={p} art={art} /></svg><span className="text-xs text-muted">{art.labels?.[i]}</span></span>
          ))}
        </div>
      ) : (
        <>
          <svg viewBox="0 0 240 200" className="h-[230px] w-full" role="img" aria-label={'Drawing of ' + name}>
            <SceneBack scene={art.scene} />
            {!art.hold && <Figure p={t < 0.5 ? art.b : art.a} art={art} ghost />}
            <Figure p={blend(art.a, art.b, t)} art={art} />
          </svg>
          {label && <span className="absolute bottom-3 right-3 rounded-full bg-accent px-2.5 py-1 text-xs font-extrabold text-accent-ink">{label}</span>}
        </>
      )}
    </div>
  );
}
