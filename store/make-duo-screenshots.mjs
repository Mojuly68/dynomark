// iPhone Duo store pictures: the app's own screens from Apple's iPhone Duo simulator, in a drawn phone with a headline, 2853 x 2007 px.
// 1. Run the Codemagic workflow ios-duo-check (its test build carries the sample climber, scripts/duo-check-seed.mjs).
// 2. Unzip duo-screens.zip and put the eight 2N-store-*.png in store/screenshots-duo/simulator/.
// 3. node store/make-duo-screenshots.mjs (ONLY=log,find renders just those).
// Output: store/screenshots-duo/NN-name.png (with headline) and store/screenshots-duo/plain/NN-name.png (the screen alone).
// The phone and the fold are drawn here. No Apple artwork, and nothing from duo-simulator/ (its 3D model must stay private).
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const OUT = fileURLToPath(new URL('./screenshots-duo/', import.meta.url));
const ONLY = process.env.ONLY?.split(',');
// The open Duo held sideways: 951 x 669 pt at 3x. The simulator's PNGs are stored on their side with an orientation tag, which Chrome follows.
const W = 951, H = 669, SCALE = 3;
const BG = '#111214', INK = '#F2F1EC', LIME = '#C6F432';
const ROBOTO = readFileSync(fileURLToPath(new URL('../node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2', import.meta.url))).toString('base64');

const SHOTS = [
  { name: 'home', title: ['Unfold your', 'climbing'], sub: 'Two clear halves when your iPhone Duo is open' },
  { name: 'log', title: ['Log a climb', 'in seconds'], sub: 'Log on the left. Your session builds on the right' },
  { name: 'progress', title: ['Watch your', 'grades climb'], sub: 'Trend lines, volume, flash and send rates' },
  { name: 'projects', title: ['Chase every', 'project'], sub: 'High points by session and an honest outlook' },
  { name: 'training', title: ['Train fingers', 'with purpose'], sub: 'Routines, drawn exercises and a rest timer' },
  { name: 'find', title: ['Find someone', 'to climb with'], sub: 'Climbers 18+ near your gym, matched on grade and schedule' },
  { name: 'crew', title: ['Climb with', 'your crew'], sub: 'Friends only. Cheers, no comments' },
  { name: 'gyms', title: ['Your gym,', 'anywhere'], sub: '3,300+ gyms in 94 countries and territories' },
];

const fold = `<div style="position:absolute;left:50%;top:0;bottom:0;width:26px;margin-left:-13px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.035) 38%,rgba(0,0,0,.30) 50%,rgba(255,255,255,.035) 62%,rgba(255,255,255,0))"></div>`;
const head = `<!doctype html><style>@font-face{font-family:DMRoboto;src:url(data:font/woff2;base64,${ROBOTO}) format('woff2');font-weight:100 900}body{margin:0;width:${W}px;height:${H}px;position:relative;overflow:hidden;background:${BG};color:${INK};font-family:DMRoboto}</style>`;
const ridge = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><polygon points="0,100 0,70 14.29,60 28.57,65 42.86,48 57.14,55 71.43,36 85.71,47 100,40 100,100" fill="${LIME}" fill-opacity="0.14"/></svg>`;
const screen = (img) => `<img src="${img}" style="position:absolute;inset:0;width:${W}px;height:${H}px">`;
const plain = (img) => `${head}${screen(img)}`;
function framed(shot, img) {
  const k = 746 / W, sh = H * k, bz = 10;
  return `${head}${ridge}
<div style="position:absolute;left:0;right:0;top:20px;text-align:center;font-size:42px;font-weight:900;line-height:1.1;letter-spacing:-.02em">${shot.title[0]} <span style="color:${LIME}">${shot.title[1]}</span></div>
<div style="position:absolute;left:0;right:0;top:71px;text-align:center;font-size:17.5px;color:#B9BBC1">${shot.sub}</div>
<div style="position:absolute;left:${(W - 746) / 2 - bz - 3}px;top:108px;width:${746 + 2 * bz}px;height:${sh + 2 * bz}px;border-radius:54px;background:#050506;border:3px solid #74777f;border-top-color:#a3a6ad;border-bottom-color:#54575e;box-shadow:0 18px 50px rgba(0,0,0,.6)">
  <div style="position:absolute;left:${bz}px;top:${bz}px;width:746px;height:${sh}px;border-radius:44px;overflow:hidden"><div style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform:scale(${k});transform-origin:0 0">${screen(img)}${fold}</div></div>
</div>`;
}

mkdirSync(OUT + 'plain', { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 120000 });
async function shoot(shot, i) {
  const img = 'data:image/png;base64,' + readFileSync(`${OUT}simulator/2${i + 1}-store-${shot.name}.png`).toString('base64');
  const comp = await browser.newPage();
  await comp.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
  const file = `${String(i + 1).padStart(2, '0')}-${shot.name}.png`;
  for (const [dir, html] of [['plain/', plain(img)], ['', framed(shot, img)]]) {
    await comp.setContent(html, { waitUntil: 'load' }); await comp.evaluate(() => document.fonts.ready);
    await comp.screenshot({ path: OUT + dir + file });
  }
  await comp.close(); console.log(file);
}
try {
  for (const [i, shot] of SHOTS.entries()) if (!ONLY || ONLY.includes(shot.name)) await shoot(shot, i);
} finally { await browser.close(); }
