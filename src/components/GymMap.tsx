import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { useToast } from './Toast';
import { currentPlace, locationMessage, type Place } from '../lib/location';
import type { DirGym } from '../lib/gymdir';

// A private map: country and state outlines (Natural Earth, public domain) drawn on the device with gym pins.
// No map service, no tiles, nothing sent. Streets are one tap away in Apple or Google Maps (gym page, Directions).

type Outline = Float32Array; // x, y pairs in Mercator units 0..1
const mx = (lng: number) => (lng + 180) / 360;
const my = (lat: number) => { const s = Math.sin((Math.max(-84, Math.min(84, lat)) * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
let shapes: Promise<{ land: Outline[]; inner: Outline[] }> | null = null;
function loadShapes() {
  const decode = (rings: number[][]) => rings.map((r) => {
    const out = new Float32Array(r.length);
    let x = 0, y = 0;
    for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out[i] = mx(x / 100); out[i + 1] = my(y / 100); }
    return out;
  });
  shapes ??= fetch(import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'gyms/world.json').then((r) => r.json()).then((j: { land: number[][]; inner: number[][] }) => ({ land: decode(j.land), inner: decode(j.inner) })).catch(() => { shapes = null; return { land: [], inner: [] }; });
  return shapes;
}

interface View { x: number; y: number; s: number } // centre (0..1) and pixels per world width
interface Pin { x: number; y: number; items: DirGym[] }

export function GymMap({ gyms, start, mine, onPick }: { gyms: DirGym[]; start?: Place | null; mine: Set<string>; onPick: (list: DirGym[]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const toast = useToast();
  const [view, setView] = useState<View>(() => (start ? { x: mx(start.lng), y: my(start.lat), s: 42000 } : { x: 0.5, y: 0.38, s: 520 }));
  const [me, setMe] = useState<Place | null>(null);
  const [geo, setGeo] = useState<{ land: Outline[]; inner: Outline[] } | null>(null);
  const [size, setSize] = useState({ w: 340, h: 420 });
  const pins = useRef<Pin[]>([]);
  useEffect(() => { let alive = true; void loadShapes().then((g) => { if (alive) setGeo(g); }); return () => { alive = false; }; }, []);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = useMemo(() => gyms.filter((g) => g.lat != null && g.lng != null).map((g) => ({ g, x: mx(g.lng as number), y: my(g.lat as number) })), [gyms]);

  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = size.w * dpr; c.height = size.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement), col = (n: string) => css.getPropertyValue(n).trim();
    ctx.fillStyle = col('--c-bg'); ctx.fillRect(0, 0, size.w, size.h);
    const X = (x: number) => (x - view.x) * view.s + size.w / 2, Y = (y: number) => (y - view.y) * view.s + size.h / 2;
    const draw = (rings: Outline[], fill: boolean) => {
      ctx.beginPath();
      for (const r of rings) {
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (let i = 0; i < r.length; i += 2) { if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i]; if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1]; }
        if (X(x1) < -20 || X(x0) > size.w + 20 || Y(y1) < -20 || Y(y0) > size.h + 20) continue;
        for (let i = 0; i < r.length; i += 2) { if (i) ctx.lineTo(X(r[i]), Y(r[i + 1])); else ctx.moveTo(X(r[i]), Y(r[i + 1])); }
        ctx.closePath();
      }
      if (fill) ctx.fill();
      ctx.stroke();
    };
    if (geo) {
      ctx.lineJoin = 'round';
      ctx.fillStyle = col('--c-surface-2'); ctx.strokeStyle = col('--c-muted'); ctx.lineWidth = 0.7; draw(geo.land, true);
      if (view.s > 1600) { ctx.strokeStyle = col('--c-muted'); ctx.globalAlpha = 0.45; ctx.lineWidth = 0.8; draw(geo.inner, false); ctx.globalAlpha = 1; }
    }
    // Pins, grouped when they would touch.
    const cell = 34, groups = new Map<string, Pin>();
    for (const p of pts) {
      const x = X(p.x), y = Y(p.y);
      if (x < -20 || x > size.w + 20 || y < -20 || y > size.h + 20) continue;
      const k = Math.round((p.x * view.s) / cell) + ':' + Math.round((p.y * view.s) / cell);
      const g = groups.get(k);
      if (g) { g.x = (g.x * g.items.length + x) / (g.items.length + 1); g.y = (g.y * g.items.length + y) / (g.items.length + 1); g.items.push(p.g); } else groups.set(k, { x, y, items: [p.g] });
    }
    // Then merge the groups that still overlap, biggest first.
    const radius = (n: number) => (n === 1 ? 8 : Math.min(19, 11 + Math.log2(n) * 1.5));
    const merged: Pin[] = [];
    for (const g of [...groups.values()].sort((a, b) => b.items.length - a.items.length)) {
      const near = merged.find((m) => Math.hypot(m.x - g.x, m.y - g.y) < radius(m.items.length) + radius(g.items.length) - 3);
      if (near) near.items.push(...g.items); else merged.push({ ...g, items: g.items.slice() });
    }
    pins.current = merged;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const boxes: [number, number, number][] = []; // town names already drawn: x, y, half width
    for (const p of pins.current) {
      const n = p.items.length, own = p.items.some((g) => mine.has(g.id));
      const r = radius(n);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7);
      ctx.fillStyle = own ? '#FFC94A' : n === 1 && !p.items[0].verified ? '#8CC8FF' : '#C6F432';
      ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#111214'; ctx.stroke();
      if (n > 1) { ctx.fillStyle = '#111214'; ctx.font = '800 ' + (n > 99 ? 10 : 12) + 'px Roboto, system-ui, sans-serif'; ctx.fillText(String(n), p.x, p.y + 0.5); }
      if (n > 1 && view.s > 9000 && view.s < 400000) {
        const by = new Map<string, number>();
        p.items.forEach((g) => { if (g.city) by.set(g.city, (by.get(g.city) ?? 0) + 1); });
        const town = [...by.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        if (town) {
          ctx.font = '600 11px Roboto, system-ui, sans-serif'; ctx.fillStyle = col('--c-ink');
          const t = town.slice(0, 18), y = p.y + r + 9, hw = ctx.measureText(t).width / 2 + 3;
          const clash = boxes.some((b) => Math.abs(b[0] - p.x) < b[2] + hw && Math.abs(b[1] - y) < 14) || merged.some((m) => m !== p && Math.abs(m.x - p.x) < hw + radius(m.items.length) && Math.abs(m.y - y) < radius(m.items.length) + 6);
          if (!clash) { boxes.push([p.x, y, hw]); ctx.fillText(t, p.x, y); }
        }
      }
      if (n === 1 && view.s > 90000) { ctx.font = '600 12px Roboto, system-ui, sans-serif'; ctx.fillStyle = col('--c-ink'); ctx.fillText(p.items[0].name.slice(0, 26), p.x, p.y + 18); }
    }
    if (me) { ctx.beginPath(); ctx.arc(X(mx(me.lng)), Y(my(me.lat)), 7, 0, 7); ctx.fillStyle = '#2F6FD6'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
  }, [view, geo, size, pts, mine, me]);

  const clamp = (v: View): View => ({ s: Math.max(300, Math.min(4_000_000, v.s)), x: Math.max(0, Math.min(1, v.x)), y: Math.max(0.05, Math.min(0.95, v.y)) });
  const zoom = useCallback((f: number, px?: number, py?: number) => setView((v) => {
    const s = Math.max(300, Math.min(4_000_000, v.s * f));
    const dx = (px ?? size.w / 2) - size.w / 2, dy = (py ?? size.h / 2) - size.h / 2;
    return clamp({ s, x: v.x + dx / v.s - dx / s, y: v.y + dy / v.s - dy / s });
  }), [size]);

  // One finger moves, two fingers zoom, wheel zooms.
  const touch = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const at = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: React.PointerEvent) => { ref.current!.setPointerCapture(e.pointerId); touch.current.set(e.pointerId, at(e)); if (touch.current.size === 1) moved.current = 0; };
  const move = (e: React.PointerEvent) => {
    const prev = touch.current.get(e.pointerId);
    if (!prev) return;
    const p = at(e);
    if (touch.current.size === 1) {
      moved.current += Math.hypot(p.x - prev.x, p.y - prev.y);
      setView((v) => clamp({ ...v, x: v.x - (p.x - prev.x) / v.s, y: v.y - (p.y - prev.y) / v.s }));
    } else {
      moved.current += 20;
      const other = [...touch.current.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y);
      if (d0 > 4) zoom(d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2);
    }
    touch.current.set(e.pointerId, p);
  };
  const up = (e: React.PointerEvent) => {
    const p = at(e), tap = touch.current.size === 1 && moved.current < 8;
    touch.current.delete(e.pointerId);
    if (!tap) return;
    const hit = pins.current.map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter((h) => h.d < 24).sort((a, b) => a.d - b.d)[0];
    if (!hit) return;
    if (hit.q.items.length === 1 || view.s > 1_500_000 || hit.q.items.length <= 3 && view.s > 60_000) onPick(hit.q.items);
    else zoom(3.2, hit.q.x, hit.q.y);
  };
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, [zoom]);
  const locate = async () => { try { const p = await currentPlace(); setMe(p); setView({ x: mx(p.lng), y: my(p.lat), s: 60000 }); } catch (e) { toast(locationMessage(e)); } };

  const btn = 'flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-ink';
  return (
    <div className="relative h-[46dvh] min-h-[320px] shrink-0 duo-up:[[role=dialog]_&]:h-[220px] duo-up:[[role=dialog]_&]:min-h-0 overflow-hidden rounded-[20px] border border-line">
      <canvas ref={ref} role="img" aria-label={'Map of ' + pts.length + ' gyms. Use Browse or Nearby for a list.'} className="h-full w-full touch-none" style={{ width: size.w, height: size.h }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => touch.current.delete(e.pointerId)} />
      <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
        <button type="button" aria-label="Zoom in" className={btn} onClick={() => zoom(2)}><Plus size={20} aria-hidden="true" /></button>
        <button type="button" aria-label="Zoom out" className={btn} onClick={() => zoom(0.5)}><Minus size={20} aria-hidden="true" /></button>
        <button type="button" aria-label="Show where I am" className={btn} onClick={() => void locate()}><LocateFixed size={19} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
