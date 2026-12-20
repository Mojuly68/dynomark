// iPhone Duo store pictures: the real app (demo account) on the Duo's open screen held sideways, 2853 x 2007 px.
// Usage: start the `send-app-capture` preview (port 5185, Pro unlocked), then: node store/make-duo-screenshots.mjs
// ONLY=log,find renders just those. Output: store/screenshots-duo/NN-name.png (with headline) and store/screenshots-duo/plain/NN-name.png.
// The phone, clock and fold are drawn here. No Apple artwork, and nothing from duo-simulator/ (its 3D model must stay private).
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const BASE = process.env.APP_URL || 'http://localhost:5185/';
const OUT = fileURLToPath(new URL('./screenshots-duo/', import.meta.url));
const ONLY = process.env.ONLY?.split(',');
// Apple's simulator: the open Duo gives an app 951 x 669 pt at 3x, with 84 pt on the right for the clock and 34 pt at the bottom.
const W = 951, H = 669, SCALE = 3, INSETS = { top: 0, left: 0, bottom: 34, right: 84 };
const BG = '#111214', INK = '#F2F1EC', LIME = '#C6F432';
const ROBOTO = readFileSync(fileURLToPath(new URL('../node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2', import.meta.url))).toString('base64');

const SHOTS = [
  { name: 'home', route: '/', title: ['Unfold your', 'climbing'], sub: 'Two clear halves on iPhone Duo, with nothing on the fold' },
  { name: 'log', route: '/log', title: ['Log a climb', 'in seconds'], sub: 'Log on the left. Your session builds on the right', prep: 'session' },
  { name: 'progress', route: '/progress', title: ['Watch your', 'grades climb'], sub: 'Trend lines, volume, flash and send rates' },
  { name: 'projects', route: '/projects', title: ['Chase every', 'project'], sub: 'High points by session and an honest outlook' },
  { name: 'training', route: '/training', title: ['Train fingers', 'with purpose'], sub: 'Routines, drawn exercises and a rest timer' },
  { name: 'find', route: '/crew/find', title: ['Find someone', 'to climb with'], sub: 'Climbers 18+ near your gym, matched on grade and schedule' },
  { name: 'crew', route: '/crew', title: ['Climb with', 'your crew'], sub: 'Friends only. Cheers, no comments' },
  { name: 'gyms', route: '/gyms', title: ['Your gym,', 'anywhere'], sub: '3,300+ gyms in 94 countries and territories', prep: 'map' },
];

// The climber listed in the demo, so Find shows ranked matches.
const MINE = { v: 1, listed: true, adult: true, done: [0, 1, 2, 3, 4, 5], about: { bio: 'Boulders after work, slowly learning to lead. Happy to share beta.', city: 'Oakland', area: 'Jack London', languages: ['English'], pronouns: 'they/them' },
  route: { comfy: 6, lo: 5, hi: 8 }, boulder: { comfy: 4, lo: 3, hi: 6 }, belay: { 'tr-belay': 'self' }, gyms: { primary: { id: 'ts-pacific-pipe', name: 'Pacific Pipe', city: 'Oakland', lat: 37.816, lng: -122.2887 }, secondary: [] }, near: { lat: 37.8, lng: -122.3 },
  availability: { days: ['tue', 'thu', 'sat'], times: ['evening', 'morning'], weekend: ['morning'] }, me: {}, want: { genders: [], ages: [] }, style: { approach: ['project', 'social'] },
  show: { photo: 'everyone', about: 'everyone', grades: 'everyone', belay: 'everyone', gyms: 'everyone', availability: 'everyone', style: 'everyone', log: 'crew' }, log: { share: {}, values: {} } };

// The clock column: time, Wi-Fi and battery, in points from the screen's top right corner.
const status = `<div style="position:absolute;right:0;top:0;width:84px;height:120px;color:${INK};display:flex;flex-direction:column;align-items:center;padding-top:26px;box-sizing:border-box;gap:9px;font:700 18px DMRoboto">9:41
<svg width="20" height="15" viewBox="0 0 20 15" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"><path d="M1.5 5.2a12.2 12.2 0 0 1 17 0M5 8.9a7.2 7.2 0 0 1 10 0"/><circle cx="10" cy="12.8" r="1.6" fill="${INK}" stroke="none"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".6" y=".6" width="22.8" height="11.8" rx="3.6" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="1.2"/><rect x="2.2" y="2.2" width="19.6" height="8.6" rx="2.2" fill="${INK}"/><path d="M25 4.4v4.2a2.3 2.3 0 0 0 0-4.2z" fill="${INK}" fill-opacity=".5"/></svg></div>`;
const fold = `<div style="position:absolute;left:50%;top:0;bottom:0;width:26px;margin-left:-13px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.035) 38%,rgba(0,0,0,.30) 50%,rgba(255,255,255,.035) 62%,rgba(255,255,255,0))"></div>`;
const head = `<!doctype html><style>@font-face{font-family:DMRoboto;src:url(data:font/woff2;base64,${ROBOTO}) format('woff2');font-weight:100 900}body{margin:0;width:${W}px;height:${H}px;position:relative;overflow:hidden;background:${BG};color:${INK};font-family:DMRoboto}</style>`;
const ridge = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><polygon points="0,100 0,70 14.29,60 28.57,65 42.86,48 57.14,55 71.43,36 85.71,47 100,40 100,100" fill="${LIME}" fill-opacity="0.14"/></svg>`;
const plain = (img) => `${head}<img src="${img}" style="position:absolute;inset:0;width:${W}px;height:${H}px">${status}`;
function framed(shot, img) {
  const k = 746 / W, sh = H * k, bz = 10;
  return `${head}${ridge}
<div style="position:absolute;left:0;right:0;top:20px;text-align:center;font-size:42px;font-weight:900;line-height:1.1;letter-spacing:-.02em">${shot.title[0]} <span style="color:${LIME}">${shot.title[1]}</span></div>
<div style="position:absolute;left:0;right:0;top:71px;text-align:center;font-size:17.5px;color:#B9BBC1">${shot.sub}</div>
<div style="position:absolute;left:${(W - 746) / 2 - bz - 3}px;top:108px;width:${746 + 2 * bz}px;height:${sh + 2 * bz}px;border-radius:54px;background:#050506;border:3px solid #74777f;border-top-color:#a3a6ad;border-bottom-color:#54575e;box-shadow:0 18px 50px rgba(0,0,0,.6)">
  <div style="position:absolute;left:${bz}px;top:${bz}px;width:746px;height:${sh}px;border-radius:44px;overflow:hidden"><div style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform:scale(${k});transform-origin:0 0"><img src="${img}" style="position:absolute;inset:0;width:${W}px;height:${H}px">${status}${fold}</div></div>
</div>`;
}

mkdirSync(OUT + 'plain', { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 120000 });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function shoot(shot, i) {
  const ctx = await browser.createBrowserContext();
  const app = await ctx.newPage();
  await app.setViewport({ width: W, height: H, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true });
  await (await app.createCDPSession()).send('Emulation.setSafeAreaInsetsOverride', { insets: INSETS });
  const click = (t) => app.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim().split('\n')[0].trim() === t); b?.click(); return !!b; }, t);
  const open = async (route) => { await app.evaluate((r) => { location.hash = r; }, route); await app.reload({ waitUntil: 'networkidle0' }); await app.waitForFunction(() => !document.getElementById('launch')); await pause(900); };
  await app.goto(BASE, { waitUntil: 'networkidle0' });
  await app.evaluate(async (live) => {
    const d = (await import('/src/data/demo.ts')).createDemoData();
    if (live) {
      // A session in progress: six of the demo climber's own boulders, moved to the last 50 minutes.
      const t0 = Date.now() - 52 * 60000, last = d.sessions.filter((s) => s.endedAt).at(-1);
      const s = { ...last, id: 'live', startedAt: new Date(t0).toISOString() }; delete s.endedAt; delete s.plan;
      const seen = new Set(), climbs = d.climbs.filter((c) => c.type === 'boulder' && !c.projectId && !c.warmup).slice(-40).filter((c) => { const k = c.grade + c.outcome; return !seen.has(k) && seen.add(k); }).slice(-6);
      d.climbs.push(...climbs.map((c, n) => ({ ...c, id: 'live' + n, sessionId: 'live', gymId: s.gymId, at: new Date(t0 + (n + 1) * 7 * 60000).toISOString() })));
      d.sessions.push(s); d.activeSessionId = 'live';
    }
    localStorage.setItem('dynomark.tour', 'done'); localStorage.setItem('send.data.v1', JSON.stringify(d));
  }, shot.prep === 'session');
  if (shot.route.startsWith('/crew')) {
    await open('/crew');
    await click('Try the demo crew'); await pause(800);
    if (await app.$('#crew-user')) { await app.type('#crew-user', 'alex_climbs'); await app.type('#crew-first', 'Alex'); await click('Continue'); await pause(800); await click('Open my Crew'); await pause(800); }
    await app.evaluate((m) => { const k = 'dynomark.partners.demo'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), mine: m })); }, MINE);
  }
  await open(shot.route);
  if (shot.prep === 'map') { await click('Map'); await pause(2500); }
  await app.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await pause(700);
  const img = 'data:image/png;base64,' + await app.screenshot({ encoding: 'base64' });
  const comp = await ctx.newPage();
  await comp.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
  const file = `${String(i + 1).padStart(2, '0')}-${shot.name}.png`;
  for (const [dir, html] of [['plain/', plain(img)], ['', framed(shot, img)]]) {
    await comp.setContent(html, { waitUntil: 'load' }); await comp.evaluate(() => document.fonts.ready);
    await comp.screenshot({ path: OUT + dir + file });
  }
  await ctx.close(); console.log(file);
}
try {
  const jobs = SHOTS.map((s, i) => [s, i]).filter(([s]) => !ONLY || ONLY.includes(s.name));
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => shoot(...j)));
} finally { await browser.close(); }
