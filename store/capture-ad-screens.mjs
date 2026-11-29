// Captures real DYNOMARK screens (demo account, labelled sample data) for the app-first video ads.
// Usage: dev server on port 5180 (npm run dev), then: node store/capture-ad-screens.mjs
// Output: store/video/screens/*.png at 393×852 (×3). store/video/ is git-ignored.
import { mkdirSync } from 'node:fs';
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
  await wait(700);
};
/** Click the first button whose text (or aria-label) matches, optionally inside a group with this aria-label. */
const click = async (text, group, keepScroll) => {
  const ok = await page.evaluate((text, group, keepScroll) => {
    const scope = group ? document.querySelector(`[role=group][aria-label="${group}"]`) : document;
    const b = [...(scope ?? document).querySelectorAll('button')].find((x) => x.innerText.trim().split(/\n/)[0].trim() === text || x.getAttribute('aria-label') === text);
    if (!b) return false;
    if (!keepScroll) b.scrollIntoView({ block: 'center' });
    b.click();
    return true;
  }, text, group, keepScroll);
  if (!ok) throw new Error('button not found: ' + text);
  await wait(450);
};
const shot = async (name, scrollTo) => {
  if (scrollTo !== undefined) await page.evaluate((y) => window.scrollTo(0, y), scrollTo);
  await wait(400);
  await page.screenshot({ path: join(OUT, name + '.png') });
  console.log('saved', name);
};

// Fresh demo account.
await go('#/');
await page.evaluate(() => { localStorage.clear(); });
await go('#/profile');
await click('Load the demo account');
await click('Replace');
await wait(800);

// Home.
await go('#/');
await shot('home', 0);

// Log: boulder, V5, Flash, then save.
await go('#/log');
await click('Bouldering', 'Climbing type');
await shot('log-0', 0);
await click('V5', 'Grade');
await shot('log-1');
await click('Flash', 'Outcome');
await shot('log-2');
// The 3-tap sequence, all at the same scroll position (Climbing type at the top): V3 + Sent, then V5, Flash, Log.
await page.evaluate(() => { const g = document.querySelector('[role=group][aria-label="Climbing type"]'); window.scrollTo(0, g.getBoundingClientRect().top + window.scrollY - 40); });
await wait(300);
await click('V3', 'Grade', true);
await click('Sent', 'Outcome', true);
await shot('tap-0');
await click('V5', 'Grade', true);
await shot('tap-1');
await click('Flash', 'Outcome', true);
await shot('tap-2');
// Warm-up ladder (on the log screen).
await page.evaluate(() => document.querySelector('[aria-label="Warm-up plan"]')?.scrollIntoView({ block: 'center' }));
await shot('warmup');

// Progress.
await go('#/progress');
await shot('progress', 0);

// Projects.
await go('#/projects');
await shot('projects', 0);

// Training: hangboard calculator with +10 lb.
await go('#/training');
await page.evaluate(() => {
  const h = [...document.querySelectorAll('h2')].find((x) => x.innerText.trim() === 'Hangboard load');
  h?.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -70);
});
await wait(400);
await page.screenshot({ path: join(OUT, 'hangboard.png') });
console.log('saved hangboard');

// Last: log the climb (V5 Flash) so the toast shows, without leaving a session on the other screens.
await go('#/log');
await click('Bouldering', 'Climbing type');
await page.evaluate(() => { const g = document.querySelector('[role=group][aria-label="Climbing type"]'); window.scrollTo(0, g.getBoundingClientRect().top + window.scrollY - 40); });
await wait(300);
await click('V5', 'Grade', true);
await click('Flash', 'Outcome', true);
await page.evaluate(() => document.querySelector('form button[type=submit]')?.click());
await wait(900);
await shot('tap-3');

await browser.close();
