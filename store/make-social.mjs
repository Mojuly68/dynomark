// Short 9:16 hook videos for TikTok, Reels and Shorts (about 13 s each).
// Hook on a licensed gym photo (dynomark-site/social/photos/web, licensed for social, never committed or put on the site),
// then real DYNOMARK screens from the demo account (labelled sample data) panned and highlighted, then an end card.
// Usage: dev server on 5180, node store/capture-social-screens.mjs (once), then:
//   node store/make-social.mjs [improved|built|gyms|v3v6|projects ...]
//   PREVIEW=1.0,4.2 renders stills only. FOUNDER=0 drops the founder line (use after Tue 15 Dec 2026).
// Output: store/video/out/social/DYNOMARK-<id>-1080x1920.mp4
import { mkdirSync, readFileSync, rmSync, existsSync, writeFileSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const SCREENS = join(HERE, 'video', 'screens');
const PHOTOS = join(HERE, '../../dynomark-site/social/photos/web');
const OUT = join(HERE, 'video', 'out', 'social');
const WORK = join(tmpdir(), 'dynomark-social');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FOUNDER = process.env.FOUNDER !== '0';
const FPS = 30, W = 1080, H = 1920;
const url = (p) => pathToFileURL(p).href;
const FONT = url(join(HERE, '../node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2'));
const MONO = url(join(HERE, '../../dynomark-site/assets/fonts/roboto-mono-latin-wght-normal.woff2'));
const BADGE = url(join(HERE, '../../dynomark-site/assets/badges/app-store-white.svg'));

// Screen maps from capture-social-screens.mjs: where labels and cards are (CSS px, 393 wide).
const MAPS = {};
const map = (s) => (MAPS[s] ??= JSON.parse(readFileSync(join(SCREENS, s + '.json'), 'utf8')));
/** Rect of the n-th element whose text is `text` (or starts with it), padded. */
function at(s, text, { n = 0, pad = 8, x0, x1, y0, y1 } = {}) {
  const hits = map(s).filter((e) => (e.t === text || e.t.startsWith(text)) && (y0 == null || e.y >= y0) && (y1 == null || e.y <= y1));
  const e = hits[n];
  if (!e) throw new Error(`not found in ${s}: ${text}`);
  const x = x0 ?? e.x, r = x1 ?? e.x + e.w;
  return { x: x - pad, y: e.y - pad, w: r - x + 2 * pad, h: e.h + 2 * pad };
}
/** Rect spanning from element a to element b (rows of a list). */
const span = (s, a, b, o = {}) => { const A = at(s, a, o), B = at(s, b, o); return { x: Math.min(A.x, B.x), y: Math.min(A.y, B.y), w: Math.max(A.x + A.w, B.x + B.w) - Math.min(A.x, B.x), h: Math.max(A.y + A.h, B.y + B.h) - Math.min(A.y, B.y) }; };
const row = (s, label, o = {}) => at(s, label, { x0: 28, x1: 365, pad: 6, ...o });
const mid = (r) => r.y + r.h / 2;
/** A dated row (date label sits just above the text). */
const dated = (s, text, o = {}) => { const r = at(s, text, { pad: 10, x0: 52, x1: 340, ...o }); return { ...r, y: r.y - 19, h: r.h + 38 }; };

// ---------- the five videos ----------
// beat: { at, screen, cam: [[t, focusY, zoom], ...] (t from beat start), hi: [[t0, t1, rect]], cap: [[t, kicker, big]],
//         glow, frames: [[t, screen]] (switch image), taps: [[t, x, y]] }
const P = 'full-progress', C = 'full-compare', J = 'full-projects', HM = 'full-home';
const TL = (g) => { const r = at(P, 'First ' + g, { pad: 10, x0: 36, x1: 340, y0: 3196 }); return { ...r, y: r.y - 19, h: r.h + 19 }; };
const VIDEOS = {
  improved: {
    hook: ['How much have you', '<em>actually improved</em>', 'at climbing?'], photo: 'climber-slab.jpg', fx: 0.52, accent: 'lime',
    beats: [
      { at: 2.4, screen: P, glow: 'lime', cam: [[0, 420, 1.0], [2.6, 470, 1.06]],
        hi: [[0.5, 1.5, span(P, 'Hardest boulder', 'Avg sent V2.8', { pad: 12 })], [1.5, 2.8, span(P, 'Flash rate', 'Of new sends', { pad: 12 })]],
        cap: [[0, 'Your log knows', 'Hardest boulder: <em>V6</em>'], [1.5, 'Your log knows', 'Flash rate: <em>39%</em>']] },
      { at: 5.2, screen: P, glow: 'orange', cam: [[0, 470, 1.06], [0.55, 3480, 1.25], [3.2, 3420, 1.3]],
        hi: [[0.7, 1.3, TL('V3')], [1.3, 1.9, TL('V4')], [1.9, 2.5, TL('V5')], [2.5, 3.4, TL('V6')]],
        cap: [[0, 'Every milestone, dated', '<em>V3</em> · Jun 2024'], [1.3, 'Every milestone, dated', '<em>V4</em> · Dec 2024'], [1.9, 'Every milestone, dated', '<em>V5</em> · Oct 2025'], [2.5, 'Every milestone, dated', '<em>V6</em> · Nov 2026']] },
      { at: 8.6, screen: P, glow: 'lime', cam: [[0, 3420, 1.3], [0.5, 2990, 1.0], [2.2, 2990, 1.04]],
        hi: [[0.6, 2.2, at(P, 'card:Personal records', { pad: 4 })]],
        cap: [[0, 'Three grades in 2½ years', 'Proof, <em>not vibes.</em>']] },
    ],
  },
  built: {
    hook: ['I built an app to track', '<em>every V-grade</em>', 'I send.'], photo: 'chalk-hand.jpg', fx: 0.36, accent: 'lime',
    beats: [
      { at: 2.4, screen: 'tap-0', glow: 'lime', cam: [[0, 520, 1.0]], frames: [[0, 'tap-0'], [0.75, 'tap-1'], [1.3, 'tap-2'], [1.95, 'tap-3']],
        taps: [[0.5, 364.7, 449.4], [1.05, 106.5, 631.8], [1.65, 230.3, 726.8]],
        cap: [[0, 'Grade, style, done', 'Log a climb in <em>3 taps.</em>']] },
      { at: 5.0, screen: HM, glow: 'orange', cam: [[0, 1043, 0.98], [2.6, 1043, 1.02]],
        hi: [[0.4, 2.6, at(HM, 'card:Grade progression', { pad: 4 })]],
        cap: [[0, 'Every grade I send', 'Charted <em>automatically.</em>']] },
      { at: 7.6, screen: HM, glow: 'lime', cam: [[0, 1043, 1.02], [0.5, 640, 1.0], [2.8, 650, 1.04]],
        hi: [[0.6, 1.6, span(HM, 'Hardest send · Nov', 'Routes', { pad: 12 })], [1.6, 2.8, span(HM, 'Latest milestone', 'Orange cave', { pad: 14, x0: 28, x1: 365 })]],
        cap: [[0, 'Hardest send this month', '<em>V6.</em> Logged.'], [1.6, 'Latest milestone', 'First V6, <em>dated.</em>']] },
    ],
  },
  gyms: {
    hook: ['<em>Touchstone</em> vs.', '<em>Benchmark:</em>', 'where do I climb better?'], photo: 'colour-gym.jpg', fx: 0.5, accent: 'blue',
    note: 'Sample data · not affiliated with Touchstone or Benchmark',
    beats: [
      { at: 2.4, screen: C, glow: 'blue', cam: [[0, 300, 1.0], [2.2, 330, 1.04]],
        hi: [[0.4, 2.2, span(C, 'Pacific Pipe', 'Benchmark Berkeley', { pad: 10, y0: 390, y1: 400 })]],
        cap: [[0, 'Touchstone Pacific Pipe vs', 'Benchmark <em>Berkeley</em>']] },
      { at: 4.6, screen: C, glow: 'lime', cam: [[0, 330, 1.04], [0.45, 680, 1.06], [2.9, 720, 1.08]],
        hi: [[0.5, 1.6, row(C, 'V6', { y0: 570, y1: 580 })], [1.6, 2.9, row(C, '38%')]],
        cap: [[0, 'Harder sends at Pacific Pipe', '<em>V6</em> vs V5'], [1.6, 'More flashes at Benchmark', '<em>53%</em> vs 38%']] },
      { at: 7.5, screen: C, glow: 'orange', cam: [[0, 720, 1.08], [0.5, 1240, 0.98], [2.7, 1240, 1.02]],
        hi: [[0.6, 2.7, at(C, 'card:Grades', { pad: 4 })]],
        cap: [[0, 'Every gym grades differently', 'Compare <em>your own</em> sends.']] },
    ],
  },
  v3v6: {
    hook: ['Tracking my progress', 'from <em>V3 to V6.</em>'], photo: 'orange-diagonal.jpg', fx: 0.5, accent: 'orange',
    beats: [
      { at: 2.4, screen: P, glow: 'orange', cam: [[0, 3500, 1.25], [3.4, 3420, 1.32]],
        hi: [[0.3, 1.0, TL('V3')], [1.0, 1.7, TL('V4')], [1.7, 2.4, TL('V5')], [2.4, 3.6, TL('V6')]],
        cap: [[0, '16 Jun 2024', 'First <em>V3</em>'], [1.0, '14 Dec 2024', 'First <em>V4</em>'], [1.7, '28 Oct 2025', 'First <em>V5</em>'], [2.4, '24 Nov 2026', 'First <em>V6</em>']] },
      { at: 6.0, screen: P, glow: 'lime', cam: [[0, 3420, 1.32], [0.5, 1098, 0.9], [2.4, 1098, 0.94]],
        hi: [[0.6, 2.4, at(P, 'card:Grades', { pad: 4 })]],
        cap: [[0, 'Every send, every week', 'The climb, <em>charted.</em>']] },
      { at: 8.4, screen: J, glow: 'orange', cam: [[0, 540, 1.0], [2.2, 540, 1.05]],
        hi: [[0.3, 2.2, span(J, 'Purple roof', 'High point rising', { pad: 14, x0: 28, x1: 365 })]],
        cap: [[0, 'Next up: Purple roof', 'Chasing <em>the next one.</em>']] },
    ],
  },
  projects: {
    hook: ['Stop forgetting', 'which <em>projects</em>', "you've tried."], photo: 'hand-hold.jpg', fx: 0.62, accent: 'orange',
    beats: [
      { at: 2.4, screen: J, glow: 'orange', cam: [[0, 300, 1.0], [2.0, 330, 1.04]],
        hi: [[0.3, 1.1, span(J, 'Crimp ladder', 'V5', { pad: 12, x0: 28, x1: 365, y0: 170, y1: 240 })], [1.1, 2.1, span(J, 'Purple roof', 'Pacific Pipe · since 3 Nov', { pad: 12, x0: 28, x1: 365 })]],
        cap: [[0, 'Every project, every gym', 'Crimp ladder · <em>5 tries</em>'], [1.1, 'Every project, every gym', 'Purple roof · <em>14 tries</em>']] },
      { at: 4.5, screen: J, glow: 'lime', cam: [[0, 330, 1.04], [0.45, 900, 1.22], [2.6, 930, 1.25]],
        hi: [[0.5, 1.2, dated(J, 'First attempt')], [1.2, 1.8, dated(J, 'Session 2')], [1.8, 2.4, dated(J, 'Session 3')], [2.4, 3.1, dated(J, 'Session 4')]],
        cap: [[0, 'High point, session by session', '<em>30%</em>'], [1.2, 'High point, session by session', '<em>55%</em>'], [1.8, 'High point, session by session', '<em>70%</em>'], [2.4, 'High point, session by session', '<em>80%</em>']] },
      { at: 7.6, screen: J, glow: 'orange', cam: [[0, 930, 1.25], [0.45, 650, 1.08], [1.3, 650, 1.1], [1.75, 1150, 1.08], [2.6, 1160, 1.1]],
        hi: [[0.5, 1.4, span(J, 'Send outlook', 'High point rising', { pad: 12, x0: 40, x1: 355 })], [1.8, 2.6, at(J, 'Beta and notes', { pad: 6 })]],
        cap: [[0, 'Estimate from your own sessions', '<em>1–2 more</em> sessions.'], [1.4, 'Your beta, saved', 'Heel hook, <em>cut feet.</em>']] },
    ],
  },
};
for (const v of Object.values(VIDEOS)) { v.endAt = v.beats.at(-1).at + 2.6; v.dur = v.endAt + 2.8; }

// ---------- page ----------
function page(v, id) {
  const screens = [...new Set(v.beats.flatMap((b) => [b.screen, ...(b.frames ?? []).map((f) => f[1])]))];
  const sizes = Object.fromEntries(screens.map((s) => {
    const b = readFileSync(join(SCREENS, s + '.png'));
    return [s, { src: url(join(SCREENS, s + '.png')), w: b.readUInt32BE(16), h: b.readUInt32BE(20) }];
  }));
  return `<!doctype html><html><head><style>
@font-face{font-family:DM;src:url(${FONT}) format('woff2');font-weight:100 900}
@font-face{font-family:DMM;src:url(${MONO}) format('woff2');font-weight:100 700}
*{box-sizing:border-box}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#141518;font-family:DM,sans-serif;color:#F2F1EC}
.abs{position:absolute}
em{font-style:normal;color:var(--acc)}
.lime{--acc:#C6F432}.orange{--acc:#FF8A3D}.blue{--acc:#7FB2FF}
#bg{left:0;top:0;width:${W}px;height:${H}px;background:radial-gradient(circle,rgb(255 255 255/.07) 0 3px,transparent 4px) 0 0/56px 56px,linear-gradient(180deg,#1d1e22,#141518 60%,#18191c)}
.glow{left:-300px;top:300px;width:${W + 600}px;height:1500px;opacity:0}
.phone{position:absolute;overflow:hidden;border-radius:72px 72px 0 0;border:10px solid #2c2e33;border-bottom:none;background:#111214;box-shadow:0 60px 140px rgba(0,0,0,.65),0 0 0 2px rgba(255,255,255,.08)}
.scr{position:absolute;left:0;top:0;transform-origin:0 0}
.scr img{display:block;position:absolute;left:0;top:0}
.box{position:absolute;border:7px solid var(--acc);border-radius:24px;box-shadow:0 0 50px color-mix(in srgb,var(--acc) 60%,transparent),inset 0 0 30px color-mix(in srgb,var(--acc) 25%,transparent)}
.ring{position:absolute;border-radius:50%;border:9px solid #C6F432}
.kick{font-family:DMM;font-weight:700;font-size:34px;letter-spacing:.06em;text-transform:uppercase;color:var(--acc)}
.big{font-weight:900;line-height:.98;letter-spacing:-.03em}
.hook{font-weight:900;line-height:1.0;letter-spacing:-.035em}
.hook span,.big span{display:block;width:max-content;transform-origin:0 100%}
</style></head><body class="${v.accent}"><div id="root"></div>
<script>
const V=${JSON.stringify(v)}, SIZES=${JSON.stringify(sizes)}, W=${W}, H=${H}, FOUNDER=${FOUNDER};
const root=document.getElementById('root');
const el=(h,p)=>{const d=document.createElement('div');d.innerHTML=h.trim();const n=d.firstChild;(p||root).appendChild(n);return n};
const clamp=(x)=>Math.max(0,Math.min(1,x)), prog=(t,a,d)=>clamp((t-a)/d);
const outBack=(x)=>{const c=1.7;x=clamp(x)-1;return 1+(c+1)*x*x*x+c*x*x};
const outExpo=(x)=>{x=clamp(x);return x===1?1:1-Math.pow(2,-10*x)};
const io=(x)=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
const LEFT=72, RIGHT=150, TOP=230, MAXW=W-LEFT-RIGHT;
const ACC={lime:'#C6F432',orange:'#FF8A3D',blue:'#7FB2FF'};

// App scene background: charcoal, bolt holes, coloured glow.
el('<div id="bg" class="abs"></div>');
const glows=Object.fromEntries(Object.entries(ACC).map(([k,c])=>[k,el('<div class="abs glow" style="background:radial-gradient(closest-side,'+c+'38,transparent)"></div>')]));

// Phone.
const PW=820, PX=(W-PW)/2, PT=650, PH=H-PT+60, IN=PW-20, K=IN/393, VIEWY=460;
const phone=el('<div class="phone" style="left:'+PX+'px;top:'+PT+'px;width:'+PW+'px;height:'+PH+'px"></div>');
const layers=[0,1].map(()=>{const s=el('<div class="scr"></div>',phone);const im=el('<img>',s);return {s,im,key:null}});
function show(L,key,fy,z,dx){
  const S=SIZES[key];
  if(L.key!==key){L.im.src=S.src;L.key=key}
  const sc=K*z, cssH=S.h*393/S.w;
  L.im.style.width=(393*sc)+'px';
  let ox=IN/2-196.5*sc; ox=Math.min(0,Math.max(IN-393*sc,ox));
  let oy=VIEWY-fy*sc; oy=Math.min(0,Math.max(Math.min(0,PH-cssH*sc),oy));
  L.s.style.transform='translate('+(ox+dx)+'px,'+oy+'px)';L.s.style.display='block';
  return {ox:ox+dx,oy,sc};
}
// Boxes and tap rings sit above the phone, clipped to its screen.
const clip=el('<div class="abs" style="left:'+(PX+10)+'px;top:'+(PT+10)+'px;width:'+IN+'px;height:'+PH+'px;overflow:hidden;border-radius:62px 62px 0 0"></div>');
const box=el('<div class="box"></div>',clip), ring=el('<div class="ring"></div>',clip);
const note=el('<div class="abs" style="right:'+RIGHT+'px;top:596px;font-weight:600;font-size:26px;color:#A4A6AD">'+(V.note||'App screens show sample data')+'</div>');
const tinyLogo=el('<div class="abs" style="left:'+LEFT+'px;top:168px"><img src="${url(join(HERE, '../../dynomark-site/assets/dynomark-logo.svg'))}" style="height:40px;display:block"></div>');

// Captions above the phone.
const caps=[];
V.beats.forEach((b,bi)=>b.cap.forEach(([t,k,big],ci)=>{
  const n=el('<div class="abs" style="left:'+LEFT+'px;top:'+TOP+'px;width:'+MAXW+'px"><div class="kick">'+k+'</div><div class="big" style="font-size:112px;margin-top:14px"><span>'+big+'</span></div></div>');
  const bigEl=n.querySelector('.big'), sp=n.querySelector('.big span');
  let fs=112; while(fs>56&&sp.scrollWidth>MAXW){fs-=4;bigEl.style.fontSize=fs+'px'}
  if(sp.scrollWidth>MAXW){sp.style.whiteSpace='normal';sp.style.width=MAXW+'px'}
  n.classList.add(b.glow);
  const next=b.cap[ci+1]?b.at+b.cap[ci+1][0]:(V.beats[bi+1]?V.beats[bi+1].at:V.endAt);
  caps.push({n,a:b.at+t,b:next,k:n.querySelector('.kick'),sp});
}));

// Hook: licensed gym photo, slow push-in, headline.
const hook=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;overflow:hidden;background:#141518"></div>');
const photo=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;background:url(${url(join(PHOTOS, v.photo))}) '+(V.fx*100)+'% 50%/cover;transform-origin:'+(V.fx*100)+'% 40%"></div>',hook);
el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;background:linear-gradient(180deg,rgba(17,18,20,.55),rgba(17,18,20,.15) 28%,rgba(17,18,20,.55) 52%,rgba(17,18,20,.94) 78%)"></div>',hook);
const hl=el('<div class="abs hook" style="left:'+LEFT+'px;width:'+MAXW+'px;font-size:122px">'+V.hook.map((l)=>'<span>'+l+'</span>').join('')+'</div>',hook);
const hsp=[...hl.querySelectorAll('span')];
let hfs=122; while(hfs>60&&Math.max(...hsp.map((s)=>s.scrollWidth))>MAXW){hfs-=4;hl.style.fontSize=hfs+'px'}
hl.style.top=(H-480-hl.offsetHeight)+'px';
const hookLogo=el('<div class="abs" style="left:'+LEFT+'px;top:'+(H-480-hl.offsetHeight-90)+'px"><img src="${url(join(HERE, '../../dynomark-site/assets/dynomark-logo.svg'))}" style="height:48px;display:block"></div>',hook);
const HOOK_END=V.beats[0].at;

// End card.
const end=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;overflow:hidden"></div>');
el('<div class="abs" style="left:0;top:0;width:100%;height:100%;background:radial-gradient(circle,rgb(255 255 255/.07) 0 3px,transparent 4px) 0 0/56px 56px,radial-gradient(70% 45% at 50% 46%,'+ACC[V.accent]+'30,transparent),linear-gradient(180deg,#1d1e22,#141518)"></div>',end);
const eb=el('<div class="abs" style="left:'+LEFT+'px;width:'+(W-2*LEFT)+'px;display:flex;flex-direction:column;align-items:center;text-align:center"></div>',end);
eb.innerHTML='<img class="e1" src="${url(join(HERE, '../../dynomark-site/assets/dynomark-logo.svg'))}" style="width:760px;display:block">'
 +'<div class="e2 big" style="margin-top:56px;font-size:150px;text-transform:uppercase;transform:skewX(-9deg)"><span style="margin:0 auto">Log every</span><span style="margin:0 auto;color:'+ACC[V.accent]+'">send.</span></div>'
 +'<img class="e3" src="${BADGE}" style="margin-top:60px;height:132px;display:block">'
 +'<div class="e4" style="margin-top:34px;font-family:DMM;font-weight:700;font-size:38px;color:#D5D6DA">dynomark-app.com</div>'
 +(FOUNDER?'<div class="e5" style="margin-top:44px;font-weight:800;font-size:34px;color:#111214;background:#FF8A3D;padding:14px 28px;border-radius:14px">Pro free for life · download by Tue 15 Dec</div>':'')
 +'<div class="e6" style="margin-top:28px;font-weight:600;font-size:24px;color:#9A9CA3">iPhone · '+(V.note||'App screens show sample data')+(FOUNDER?' · founder offer for first downloads by 15 Dec 2026 (Pacific)':'')+'</div>';
eb.style.top=((230+(H-480))/2-eb.offsetHeight/2)+'px';
const E=[...eb.children];

function camAt(b,lt){
  const c=b.cam; if(lt<=c[0][0]) return c[0];
  for(let i=1;i<c.length;i++){ if(lt<=c[i][0]){const p=io((lt-c[i-1][0])/(c[i][0]-c[i-1][0]));return [lt,c[i-1][1]+(c[i][1]-c[i-1][1])*p,c[i-1][2]+(c[i][2]-c[i-1][2])*p]} }
  return c[c.length-1];
}
const frameOf=(b,lt)=>{let k=b.screen;for(const [t,s] of b.frames||[]) if(lt>=t) k=s;return k};

window.render=(t)=>{
  // Hook layer: on top until it slides away.
  const out=prog(t,HOOK_END-0.12,0.42);
  hook.style.display=out>=1?'none':'block';
  hook.style.transform='translateY('+(-io(out)*H)+'px)';
  photo.style.transform='scale('+(1.04+0.1*t/HOOK_END)+')';
  hsp.forEach((s,i)=>{const p=outBack(prog(t,-0.12+i*0.12,0.42));s.style.opacity=clamp(prog(t,-0.12+i*0.12,0.12));s.style.transform='translateY('+((1-p)*90)+'px) skewX(-6deg)'});
  hookLogo.style.opacity=clamp(prog(t,0.4,0.3));
  // Beats.
  const bi=V.beats.findLastIndex((b)=>t>=b.at), b=V.beats[Math.max(0,bi)], lt=t-b.at;
  const inApp=t<V.endAt+0.4;
  // Glows cross-fade.
  for(const k in glows){const g=glows[k];const on=k===b.glow;g.style.opacity=on?0.25+0.75*clamp(prog(lt,0,0.4)):0;}
  // Phone enters as the hook leaves; screens push sideways when the screen changes.
  const enter=outBack(prog(t,HOOK_END-0.1,0.5));
  phone.style.transform='translateY('+((1-enter)*H*0.55)+'px)';
  const [,fy,z]=camAt(b,lt), key=frameOf(b,lt);
  const prev=V.beats[bi-1], push=prev&&prev.screen!==b.screen&&!b.frames?io(prog(lt,0,0.35)):1;
  let g=show(layers[0],key,fy,z,(1-push)*IN);
  if(push<1){const pc=camAt(prev,t-prev.at);show(layers[1],frameOf(prev,t-prev.at),pc[1],pc[2],-push*IN)} else layers[1].s.style.display='none';
  // Highlight box.
  const h=(b.hi||[]).find(([a,e])=>lt>=a&&lt<e);
  box.className='box '+b.glow;
  if(h&&push>=1){const r=h[2],p=outBack(prog(lt,h[0],0.25));box.style.display='block';
    const x=g.ox+r.x*g.sc,y=g.oy+r.y*g.sc,w=r.w*g.sc,hh=r.h*g.sc,s=1.12-0.12*p;
    box.style.left=(x-(s-1)*w/2)+'px';box.style.top=(y-(s-1)*hh/2)+'px';box.style.width=(w*s)+'px';box.style.height=(hh*s)+'px';box.style.opacity=clamp(prog(lt,h[0],0.12));
  } else box.style.display='none';
  // Tap rings.
  const tp=(b.taps||[]).find(([a])=>lt>=a&&lt<a+0.45);
  if(tp){const p=prog(lt,tp[0],0.45),r=30+outExpo(p)*90;ring.style.display='block';ring.style.left=(g.ox+tp[1]*g.sc-r)+'px';ring.style.top=(g.oy+tp[2]*g.sc-r)+'px';ring.style.width=ring.style.height=2*r+'px';ring.style.opacity=(1-p);} else ring.style.display='none';
  // Captions.
  caps.forEach((c)=>{const on=t>=c.a&&t<c.b&&t>=HOOK_END;c.n.style.display=on?'block':'none';if(!on)return;
    const p=outBack(prog(t,c.a,0.38));c.k.style.opacity=clamp(prog(t,c.a,0.2));
    c.sp.style.opacity=clamp(prog(t,c.a+0.04,0.12));c.sp.style.transform='translateX('+((1-p)*-140)+'px) skewX(-6deg)';});
  note.style.display=t>=HOOK_END&&t<V.endAt?'block':'none';
  tinyLogo.style.display=t>=HOOK_END&&t<V.endAt?'block':'none';
  // End card wipes up from the bottom.
  const ep=io(prog(t,V.endAt-0.1,0.4));
  end.style.display=ep>0?'block':'none';end.style.transform='translateY('+((1-ep)*H)+'px)';
  const e=t-V.endAt;
  E.forEach((n,i)=>{const p=outBack(prog(e,0.15+i*0.13,0.4));n.style.opacity=clamp(prog(e,0.15+i*0.13,0.15));n.style.transform=(n.classList.contains('e2')?'skewX(-9deg) ':'')+'translateY('+((1-p)*60)+'px)'});
  if(e>1.5){const n=eb.querySelector('.e3');n.style.transform='scale('+(1+0.035*Math.sin((e-1.5)*Math.PI*2/0.9))+')'}
};
</script></body></html>`;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(cmd + ' failed: ' + r.status);
}

const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIDEOS);
mkdirSync(OUT, { recursive: true });
mkdirSync(WORK, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 600000, args: ['--allow-file-access-from-files'] });
try {
  for (const id of want) {
    const v = VIDEOS[id];
    if (!v) throw new Error('unknown video ' + id);
    const dir = join(WORK, id);
    if (existsSync(dir)) rmSync(dir, { recursive: true });
    mkdirSync(dir, { recursive: true });
    const html = join(WORK, id + '.html');
    writeFileSync(html, page(v, id));
    const pg = await browser.newPage();
    pg.on('pageerror', (e) => console.error('page error', id, e.message));
    await pg.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await pg.goto(url(html), { waitUntil: 'networkidle0' });
    await pg.evaluate(() => document.fonts.ready);
    await pg.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
    if (process.env.PREVIEW) {
      for (const t of process.env.PREVIEW.split(',').map(Number)) {
        await pg.evaluate((t) => window.render(t), t);
        await new Promise((r) => setTimeout(r, 120));
        await pg.screenshot({ path: join(OUT, `prev-${id}-${t}.jpg`), type: 'jpeg', quality: 85 });
      }
      await pg.close();
      console.log('preview', id);
      continue;
    }
    const frames = Math.round(FPS * v.dur);
    for (let i = 0; i < frames; i++) {
      await pg.evaluate((t) => window.render(t), i / FPS);
      await pg.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 });
    }
    await pg.close();
    const tmp = join(WORK, id + '.mp4');
    run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'),
      '-f', 'lavfi', '-t', String(v.dur), '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a', '-t', String(v.dur),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS),
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', tmp]);
    copyFileSync(tmp, join(OUT, `DYNOMARK-${id}-1080x1920.mp4`));
    console.log('done', id, v.dur.toFixed(1) + ' s');
  }
} finally {
  await browser.close();
}
