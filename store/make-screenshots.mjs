// Store screenshots from the real app (demo account) with a headline above each screen.
// Usage: start the dev server (npm run dev, port 5180), then: node store/make-screenshots.mjs
// Pro screens without the lock: APP_URL of a build made with VITE_PRO_PREVIEW=false and no purchase keys.
// Output: store/screenshots/<set>/NN-name.png, plus store/play-icon-512.png and store/play-feature-1024x500.png.
// 1.6.3 refresh: OUTDIR=screenshots-1.6.3 APP_URL=http://localhost:5185/ SKIP_PLAY_ASSETS=1 (5185 = `--mode capture`, Pro unlocked). SETS=ios-6.9 renders one set.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const BASE = process.env.APP_URL || 'http://localhost:5180/';
const OUTDIR = process.env.OUTDIR || 'screenshots';
const OUT = fileURLToPath(new URL('./', import.meta.url));
const BG = '#111214', INK = '#F2F1EC', LIME = '#C6F432', HOLD = '#FF8A3D';
const FONT = "DMRoboto, -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
// Headline font: the app's own Roboto, embedded so the composer page doesn't depend on installed fonts.
const ROBOTO = readFileSync(fileURLToPath(new URL('../node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2', import.meta.url))).toString('base64');
const FONTFACE = `<style>@font-face{font-family:DMRoboto;src:url(data:font/woff2;base64,${ROBOTO}) format('woff2');font-weight:100 900}</style>`;

// 1.6.3 list (10 max for Apple, 8 for Play): the old set predates Find partners, Home shortcuts, Crew nearby and worldwide gyms.
const SHOTS_163 = [
  { name: 'home', route: '#/', title: ['Your climbing', 'at a glance'], sub: 'Shortcuts, this week, streaks and records' },
  { name: 'log', route: '#/log', title: ['Log a climb', 'in seconds'], sub: 'With a warm-up plan built from your own sends' },
  { name: 'find', route: '#/crew/find', title: ['Find someone', 'to climb with'], sub: 'Climbers 18+ near your gym, matched on grade and schedule', prep: 'find' },
  { name: 'match', route: '#/crew/p/d-priya', title: ['Every match', 'shows why'], sub: 'No chat with strangers: a request, then fixed replies', prep: 'find' },
  { name: 'progress', route: '#/progress', title: ['Watch your', 'grades climb'], sub: 'Trend lines, volume, flash and send rates' },
  { name: 'projects', route: '#/projects', title: ['Chase every', 'project'], sub: 'High points by session and an honest outlook' },
  { name: 'crew', route: '#/crew', title: ['Climb with', 'your crew'], sub: 'Friends only. Cheers, no comments. Crew nearby', prep: 'crew' },
  { name: 'gyms', route: '#/gyms', title: ['Your gym,', 'anywhere'], sub: '3,300+ gyms in 94 countries and territories', prep: 'map' },
  // 1.6.4: Progress opens on the chart, so the old chart shot would repeat it. This one shows goals suggested from the log.
  { name: 'goals', route: '#/progress', title: ['Goals from', 'your own log'], sub: 'Your next grade, your usual week, your closest project', prep: 'goals', playSkip: true },
  { name: 'exercises', route: '#/training', title: ['Every exercise,', 'drawn for you'], sub: '16 exercises with simple steps and a tip', prep: 'exercises', playSkip: true },
];
const SHOTS = process.env.OUTDIR ? SHOTS_163 : [
  { name: 'log', route: '#/log', title: ['Log a climb', 'in seconds'], sub: 'With a warm-up plan built from your own sends' },
  { name: 'home', route: '#/', title: ['Your climbing', 'at a glance'], sub: 'Current gym, this week, streaks and records' },
  { name: 'progress', route: '#/progress', title: ['Watch your', 'grades climb'], sub: 'Trend lines, volume, flash and send rates' },
  { name: 'projects', route: '#/projects', title: ['Chase every', 'project'], sub: 'High points by session and an honest outlook' },
  { name: 'report', route: '#/report', title: ['Your month', 'in climbing'], sub: 'Monthly reports and your year in review' },
  { name: 'training', route: '#/training', title: ['Train fingers', 'with purpose'], sub: 'Hangboard load as % of body weight, rest timer' },
  // 1.3: Crew (demo crew in the dev build, labelled on screen). 1.5: gyms worldwide, on the map.
  { name: 'crew', route: '#/crew', title: ['Climb with', 'your crew'], sub: 'Friends only. Cheers, no comments', prep: 'crew' },
  { name: 'gyms', route: '#/gyms', title: ['Your gym,', 'anywhere'], sub: '3,300+ gyms in 94 countries and territories', prep: 'map' },
  // 1.5.1: the grade chart and the exercise drawings. 10 is the most Apple takes.
  { name: 'trends', route: '#/progress', title: ['Your season', 'in one chart'], sub: 'Streaks, climbing days, 3-month trends with Pro', prep: 'trends' },
  { name: 'exercises', route: '#/training', title: ['Every exercise,', 'drawn for you'], sub: '16 exercises with simple steps and a tip', prep: 'exercises' },
];
// ONLY=crew,gyms renders just those shots (numbered as in the full set).
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

// set: final canvas (CSS px × scale), and the app viewport photographed inside it.
const SETS = [
  { dir: 'ios-6.9', canvas: [440, 956, 3], app: [393, 852, 3], mobile: true },
  { dir: 'ios-6.3', canvas: [402, 874, 3], app: [393, 852, 3], mobile: true }, // 1206×2622
  { dir: 'ios-ipad-13', canvas: [1032, 1376, 2], app: [1024, 1180, 2], mobile: false },
  { dir: 'play-phone', canvas: [360, 640, 3], app: [393, 852, 3], mobile: true },
  { dir: 'play-tablet-10', canvas: [800, 1280, 2], app: [800, 1080, 2], mobile: false },
];

const ridge = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><polygon points="0,100 0,91 14.29,85 28.57,88 42.86,77.5 57.14,82 71.43,71 85.71,78 100,74 100,100" fill="${LIME}" fill-opacity="0.14"/></svg>`;

function frame(set, shot, img) {
  const [cw, ch] = set.canvas;
  const titleSize = Math.round(cw * (set.mobile ? 0.105 : 0.07));
  const subSize = Math.round(titleSize * 0.36);
  const captionH = Math.round(ch * (set.mobile ? 0.22 : 0.17));
  const maxW = cw * (set.mobile ? 0.8 : 0.86);
  const maxH = ch - captionH - ch * 0.04;
  const ratio = set.app[0] / set.app[1];
  const w = Math.min(maxW, maxH * ratio), h = w / ratio;
  return `<!doctype html><html><head>${FONTFACE}</head><body style="margin:0;width:${cw}px;height:${ch}px;background:${BG};position:relative;overflow:hidden;font-family:${FONT};color:${INK}">
${ridge}
<div style="position:absolute;left:0;right:0;top:${Math.round(ch * 0.045)}px;height:${captionH}px;text-align:center;padding:0 ${Math.round(cw * 0.06)}px;box-sizing:border-box">
  <div style="font-size:${titleSize}px;font-weight:900;line-height:1.02;letter-spacing:-0.02em">${shot.title[0]}<br><span style="color:${LIME}">${shot.title[1]}</span></div>
  <div style="margin-top:${Math.round(subSize * 0.7)}px;font-size:${subSize}px;color:#B9BBC1;line-height:1.3">${shot.sub}</div>
</div>
<img src="${img}" style="position:absolute;left:${(cw - w) / 2}px;top:${captionH + ch * 0.04}px;width:${w}px;height:${h}px;border-radius:${Math.round(w * 0.075)}px;border:1px solid #2E3035;box-shadow:0 20px 60px rgba(0,0,0,.55);object-fit:cover;object-position:top">
</body></html>`;
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  protocolTimeout: 120000,
});
try {
  for (const set of SETS) {
    if (process.env.SETS && !process.env.SETS.split(',').includes(set.dir)) continue;
    mkdirSync(OUT + OUTDIR + '/' + set.dir, { recursive: true });
    const app = await browser.newPage();
    // The first-run walkthrough (1.6.3) opens over every screen of a fresh demo account: mark it done.
    await app.evaluateOnNewDocument(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { return s.call(this, k, k === 'dynomark.tour' ? 'done' : v); }; localStorage.setItem('dynomark.tour', 'done'); });
    if (set.mobile) await app.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
    await app.setViewport({ width: set.app[0], height: set.app[1], deviceScaleFactor: set.app[2], isMobile: set.mobile, hasTouch: set.mobile });
    const comp = await browser.newPage();
    await comp.setViewport({ width: set.canvas[0], height: set.canvas[1], deviceScaleFactor: set.canvas[2] });
    // New installs start empty (1.2+): load the demo account first.
    await app.goto(BASE + '#/profile', { waitUntil: 'networkidle0' });
    await app.waitForFunction(() => !document.getElementById('launch'), { timeout: 10000 });
    const clickText = (t) => app.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim().split('\u000a')[0].trim() === t); if (b) b.click(); return !!b; }, t);
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    if (await clickText('Load the demo account')) { await pause(400); await clickText('Replace'); await pause(800); await pause(4500); /* let the "Demo account loaded" toast leave */ }
    // The sizes share one browser profile: a goal added for the goals shot must not show up in the next size.
    const clearGoals = async () => {
      const had = await app.evaluate(() => { const k = 'send.data.v1', d = JSON.parse(localStorage.getItem(k) || 'null'); if (!d?.goals?.length) return false; d.goals = []; localStorage.setItem(k, JSON.stringify(d)); return true; });
      if (had) { await app.reload({ waitUntil: 'networkidle0' }); await pause(600); }
    };
    await clearGoals();
    for (const [i, shot] of SHOTS.entries()) {
      if (ONLY && !ONLY.includes(shot.name)) continue;
      if (shot.playSkip && set.dir.startsWith('play-')) continue;
      if (shot.prep === 'crew') {
        await app.goto(BASE + '#/crew', { waitUntil: 'networkidle0' });
        await pause(700);
        await clickText('Try the demo crew'); await pause(900);
        const typed = await app.$('#crew-user');
        if (typed) { await typed.type('alex_climbs'); await app.type('#crew-first', 'Alex'); await clickText('Continue'); await pause(900); }
        await clickText('Open my Crew'); await pause(900);
      }
      if (shot.prep === 'find') {
        // List the demo climber (Alex) so Find shows ranked matches instead of the "create your profile" screen.
        await app.goto(BASE + '#/crew', { waitUntil: 'networkidle0' }); await pause(500);
        await clickText('Try the demo crew'); await pause(900); const typed = await app.$('#crew-user'); if (typed) { await app.type('#crew-user', 'alex_climbs'); await app.type('#crew-first', 'Alex'); await clickText('Continue'); await pause(900); await clickText('Open my Crew'); await pause(900); }
        await app.evaluate(() => {
          const g = { id: 'ts-pacific-pipe', name: 'Pacific Pipe', city: 'Oakland', lat: 37.816, lng: -122.2887 };
          const mine = { v: 1, listed: true, adult: true, done: [0, 1, 2, 3, 4, 5], about: { bio: 'Boulders after work, slowly learning to lead. Happy to share beta.', city: 'Oakland', area: 'Jack London', languages: ['English'], pronouns: 'they/them' },
            route: { comfy: 6, lo: 5, hi: 8 }, boulder: { comfy: 4, lo: 3, hi: 6 }, belay: { 'tr-belay': 'self' }, gyms: { primary: g, secondary: [] }, near: { lat: 37.8, lng: -122.3 },
            availability: { days: ['tue', 'thu', 'sat'], times: ['evening', 'morning'], weekend: ['morning'] }, me: {}, want: { genders: [], ages: [] }, style: { approach: ['project', 'social'] },
            show: { photo: 'everyone', about: 'everyone', grades: 'everyone', belay: 'everyone', gyms: 'everyone', availability: 'everyone', style: 'everyone', log: 'crew' }, log: { share: {}, values: {} } };
          const cur = JSON.parse(localStorage.getItem('dynomark.partners.demo') || '{}'); localStorage.setItem('dynomark.partners.demo', JSON.stringify({ ...cur, mine }));
        });
        await app.reload({ waitUntil: 'networkidle0' }); await pause(600); // the demo keeps its state in memory: reload so it reads the seeded profile
      }
      await app.goto(BASE + shot.route, { waitUntil: 'networkidle0' });
      await app.waitForFunction(() => !document.getElementById('launch'), { timeout: 10000 });
      await new Promise((r) => setTimeout(r, 900));
      if (shot.prep === 'map') { await clickText('Map'); await pause(2500); if (set.mobile) { await app.evaluate(() => { const c = document.querySelector('main input'); window.scrollBy(0, c.getBoundingClientRect().top - 34); }); await pause(600); } }
      if (shot.prep === 'trends') {
        await clickText('3M');
        // The newest month with a full calendar.
        if (!set.mobile) await app.evaluate(() => document.querySelector('[aria-label="Previous month"]')?.click());
        await pause(900);
        await app.evaluate((top) => { const e = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Top send'); const card = e.closest('section, .card') ?? e.parentElement.parentElement; window.scrollBy(0, card.getBoundingClientRect().top - top); }, set.mobile ? 16 : 24);
        await pause(1200);
      }
      if (shot.prep === 'goals') {
        // Add the first idea (the next grade), so the card shows a goal in progress above the other ideas.
        await app.evaluate(() => document.querySelector('button[aria-label^="Add goal: Send "]')?.click());
        await pause(5600); // the "Goal added" message leaves after 5 s
        await app.evaluate((top) => { const h = [...document.querySelectorAll('h2')].find((x) => x.innerText.trim() === 'Goals'); window.scrollBy(0, h.closest('section').getBoundingClientRect().top - top); }, set.mobile ? 16 : 24);
        await pause(900);
      }
      if (shot.prep === 'exercises') { await clickText('Empty workout'); await pause(900); await clickText('Add exercise'); await pause(1200); await app.evaluate(() => document.activeElement?.blur()); await pause(300); }
      await app.bringToFront();
      const raw = await app.screenshot({ encoding: 'base64' });
      await comp.bringToFront();
      await comp.setContent(frame(set, shot, 'data:image/png;base64,' + raw), { waitUntil: 'load' });
      await comp.evaluate(() => document.fonts.ready);
      const file = `${OUT}${OUTDIR}/${set.dir}/${String(i + 1).padStart(2, '0')}-${shot.name}.png`;
      await comp.screenshot({ path: file });
      if (shot.prep === 'goals') await clearGoals();
      // Leave no workout running for the next size.
      if (shot.prep === 'exercises') {
        await app.evaluate(() => document.querySelector('[aria-label="Close"]')?.click()); await pause(700);
        await clickText('Discard'); await pause(700);
        await app.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.innerText.trim() === 'Discard').pop(); b?.click(); }); await pause(700);
      }
      console.log(set.dir, shot.name);
    }
    await app.close(); await comp.close();
  }

  // Play listing icon and feature graphic.
  if (process.env.SKIP_PLAY_ASSETS) { console.log('skipped play assets'); await browser.close(); process.exit(0); }
  copyFileSync(fileURLToPath(new URL('../public/dynomark-icon-512.png', import.meta.url)), OUT + 'play-icon-512.png');
  const LETTERS = 'M0,0H58L82,24V76L58,100H0ZM26,26V74H50L56,68V32L50,26Z M94,0H122L136,26L150,0H178L149,54V100H123V54Z M190,100V0H218L246,48V0H272V100H244L216,52V100Z M308,0H342L366,24V76L342,100H308L284,76V24ZM316,26H334L340,32V68L334,74H316L310,68V32Z M378,100V0H408L430,40L452,0H482V100H456V46L436,82H424L404,46V100Z M494,100V24L518,0H554L578,24V100H552V68H520V100ZM520,44H552V32L546,26H526L520,32Z M590,0H650L674,24V46L660,60L676,100H647L635,68H616V100H590ZM616,26V44H642L648,38V32L642,26Z M686,0H712V38L742,0H772L734,48L772,100H741L712,60V100H686Z';
  const fg = await browser.newPage();
  await fg.setViewport({ width: 1024, height: 500, deviceScaleFactor: 1 });
  await fg.setContent(`<!doctype html><html><head>${FONTFACE}</head><body style="margin:0;width:1024px;height:500px;background:${BG};position:relative;overflow:hidden;font-family:${FONT};color:${INK}">${ridge}
<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding-bottom:40px">
<svg width="640" height="91" viewBox="-38 -14 832 118"><g transform="skewX(-14)" fill="${INK}" fill-rule="evenodd"><path d="${LETTERS}"/></g><line x1="-34" y1="98" x2="760" y2="10" stroke="${BG}" stroke-width="7"/><circle cx="778" cy="-2" r="10" fill="${HOLD}"/></svg>
<div style="font-size:30px;font-weight:700;color:#C9CBD0;letter-spacing:0.01em">The fast logbook for indoor climbers</div></div></body></html>`);
  const feature = OUT + 'play-feature-1024x500.png';
  await fg.screenshot({ path: feature });
  spawnSync('python', ['-c', 'import sys; from PIL import Image; p = sys.argv[1]; Image.open(p).convert("RGB").save(p, optimize=True)', feature], { stdio: 'inherit' });
  console.log('play icon + feature graphic');
} finally {
  await browser.close();
}
