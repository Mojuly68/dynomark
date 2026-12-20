// Test builds only (Codemagic workflow ios-duo-check). Puts two things into a built index.html:
// the sample climber (log, Crew and Find partners, with the clock at 9:41), and a hidden "duo-probe" label with the size the page really gets.
// Usage: node scripts/duo-check-seed.mjs ios/App/App/public
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const dir = process.argv[2];
if (!dir) throw new Error('Give the folder that holds the built index.html');
const demo = await rolldown({ input: fileURLToPath(new URL('../src/data/demo.ts', import.meta.url)), logLevel: 'silent' });
const { output } = await demo.generate({ format: 'iife', name: 'DuoDemo', minify: true });
await demo.close();

// The sample climber as a listed partner, so Find partners shows ranked matches.
const MINE = { v: 1, listed: true, adult: true, done: [0, 1, 2, 3, 4, 5], about: { bio: 'Boulders after work, slowly learning to lead. Happy to share beta.', city: 'Oakland', area: 'Jack London', languages: ['English'], pronouns: 'they/them' },
  route: { comfy: 6, lo: 5, hi: 8 }, boulder: { comfy: 4, lo: 3, hi: 6 }, belay: { 'tr-belay': 'self' }, gyms: { primary: { id: 'ts-pacific-pipe', name: 'Pacific Pipe', city: 'Oakland', lat: 37.816, lng: -122.2887 }, secondary: [] }, near: { lat: 37.8, lng: -122.3 },
  availability: { days: ['tue', 'thu', 'sat'], times: ['evening', 'morning'], weekend: ['morning'] }, me: {}, want: { genders: [], ages: [] }, style: { approach: ['project', 'social'] },
  show: { photo: 'everyone', about: 'everyone', grades: 'everyone', belay: 'everyone', gyms: 'everyone', availability: 'everyone', style: 'everyone', log: 'crew' }, log: { share: {}, values: {} } };

const probe = `
// The clock on the simulator is set to 9:41, so the app's clock starts there too.
const RealDate = Date, gap = new RealDate(2026, 11, 19, 9, 41).getTime() - RealDate.now();
window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + gap); } static now() { return RealDate.now() + gap; } };

// With a session: six of the sample climber's own boulders, moved to the last 50 minutes.
const climber = (session) => {
  const d = DuoDemo.createDemoData();
  if (!session) return d;
  const t0 = Date.now() - 52 * 60000, last = d.sessions.filter((s) => s.endedAt).at(-1), live = { ...last, id: 'live', startedAt: new Date(t0).toISOString() }, seen = new Set();
  delete live.endedAt; delete live.plan;
  const six = d.climbs.filter((c) => c.type === 'boulder' && !c.projectId && !c.warmup).slice(-40).filter((c) => { const k = c.grade + c.outcome; return !seen.has(k) && seen.add(k); }).slice(-6);
  d.climbs.push(...six.map((c, n) => ({ ...c, id: 'live' + n, sessionId: 'live', gymId: live.gymId, at: new Date(t0 + (n + 1) * 420000).toISOString() })));
  d.sessions.push(live); d.activeSessionId = 'live';
  return d;
};
const put = (key, value) => localStorage.setItem(key, JSON.stringify(value));
localStorage.setItem('dynomark.tour', 'done');
if (!localStorage.getItem('send.data.v1')) put('send.data.v1', climber(false));
if (!localStorage.getItem('dynomark.crew.demo')) {
  put('dynomark.crew.demo', { signedIn: true, me: { id: 'me', username: 'alex_climbs', firstName: 'Alex', homeGym: 'Pacific Pipe' } });
  put('dynomark.crew', { onboarded: true });
  put('dynomark.partners.demo', { mine: ${JSON.stringify(MINE)} });
}

// The store screens, each opened by an invisible button in the strip under the tab bar ("duo-go home"...).
const SCREENS = { home: ['/'], log: ['/log', true], progress: ['/progress'], projects: ['/projects'], training: ['/training'], find: ['/crew/find'], crew: ['/crew'], gyms: ['/gyms', false, 'Map'] };
addEventListener('DOMContentLoaded', () => {
  const ruler = document.createElement('div');
  ruler.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;left:8px;top:50%;z-index:200;font-size:4px;color:transparent;pointer-events:none';
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:8px;bottom:14px;z-index:200;display:flex;gap:4px';
  for (const [name, [route, session]] of Object.entries(SCREENS)) {
    const go = document.createElement('button');
    go.setAttribute('aria-label', 'duo-go ' + name);
    go.style.cssText = 'width:36px;height:20px;background:none;border:0';
    go.onclick = () => { put('send.data.v1', climber(session)); sessionStorage.setItem('duo-go', name); location.hash = route; location.reload(); };
    bar.append(go);
  }
  document.body.append(ruler, label, bar);
  const then = SCREENS[sessionStorage.getItem('duo-go')]?.[2];
  if (then) { const t = setInterval(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === then); if (b) { clearInterval(t); b.click(); } }, 200); }
  const measure = () => {
    const c = getComputedStyle(ruler), n = (v) => Math.round(parseFloat(v));
    const pose = matchMedia('(min-width: 850px) and (max-width: 970px) and (min-height: 500px) and (max-height: 720px)').matches ? 'sideways'
      : matchMedia('(min-width: 640px) and (max-width: 700px) and (min-height: 850px) and (max-height: 970px)').matches ? 'upright' : 'phone';
    const text = 'duo-probe ' + innerWidth + 'x' + innerHeight + ' t' + n(c.paddingTop) + ' r' + n(c.paddingRight) + ' b' + n(c.paddingBottom) + ' l' + n(c.paddingLeft) + ' ' + pose;
    if (label.textContent !== text) label.textContent = text;
  };
  measure(); setInterval(measure, 500);
});`;
const page = join(dir, 'index.html');
const html = readFileSync(page, 'utf8');
if (html.includes('DuoDemo')) throw new Error(page + ' is already seeded');
writeFileSync(join(dir, 'duo-check.js'), output[0].code + '\n{' + probe + '\n}');
writeFileSync(page, html.replace('<head>', '<head>\n    <script src="./duo-check.js"></script><!-- DuoDemo: test build only -->'));
console.log('Seeded', page);
