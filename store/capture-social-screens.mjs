// Captures full-length DYNOMARK screens (demo account, labelled sample data) for the social hook videos.
// Usage: dev server on port 5180 (npm run dev), then: node store/capture-social-screens.mjs
// Output: store/video/screens/full-*.png (393 wide ×3, full page height). store/video/ is git-ignored.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.APP_URL || 'http://localhost:5180/';
const OUT = join(fileURLToPath(new URL('./', import.meta.url)), 'video', 'screens');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

const go = async (hash) => {
  await page.goto(BASE + hash, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => !document.getElementById('launch'), { timeout: 15000 }).catch(() => {});
  await wait(900);
};
const click = async (text) => {
  const ok = await page.evaluate((text) => {
    const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim().split(/\n/)[0].trim() === text || x.getAttribute('aria-label') === text);
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    b.click();
    return true;
  }, text);
  if (!ok) throw new Error('button not found: ' + text);
  await wait(500);
};
/** Full page, without the fixed tab bar and status strip, so the video can pan down it. */
const full = async (name) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.addStyleTag({ content: 'nav[aria-label], .fixed { position: absolute !important; } nav[aria-label="Main"], nav[aria-label="Primary"] { display: none !important; }' }).catch(() => {});
  await wait(500);
  await page.screenshot({ path: join(OUT, 'full-' + name + '.png'), fullPage: true });
  // Where things are (CSS px, page coordinates): short text labels and cards, for the video camera and highlights.
  const map = await page.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('body *')) {
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
      const card = e.tagName === 'SECTION' && /rounded-\[20px\]/.test(e.className);
      if (!own && !card) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      out.push({ t: card ? 'card:' + e.innerText.trim().split(/\n/)[0].slice(0, 60) : own.slice(0, 80), x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) });
    }
    return out;
  });
  writeFileSync(join(OUT, 'full-' + name + '.json'), JSON.stringify(map));
  console.log('saved full-' + name);
};

// Fresh demo account, Pro preview on (gym compare and long-range progress are Pro).
await go('#/');
await page.evaluate(() => localStorage.clear());
await go('#/profile');
await click('Load the demo account');
await click('Replace');
await wait(800);
await go('#/profile');
await click('Preview Pro (testing)');

await go('#/progress');
// Longest range available, so the grade line covers the whole demo history.
await click('All time');
await full('progress');

await go('#/compare?a=ts-pacific-pipe&b=bm-berkeley');
await full('compare');

await go('#/projects');
await full('projects');

await go('#/');
await full('home');

await go('#/gyms');
await full('gyms');

await browser.close();
