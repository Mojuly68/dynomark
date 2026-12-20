// Test builds only (Codemagic workflow ios-duo-check). Puts two things into a built index.html:
// the sample climber, so the screens have content, and a hidden "duo-probe" label with the size the page really gets.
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

const probe = `
localStorage.setItem('dynomark.tour', 'done');
if (!localStorage.getItem('send.data.v1')) localStorage.setItem('send.data.v1', JSON.stringify(DuoDemo.createDemoData()));
addEventListener('DOMContentLoaded', () => {
  const ruler = document.createElement('div');
  ruler.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;left:8px;top:50%;z-index:200;font-size:4px;opacity:.02;pointer-events:none';
  document.body.append(ruler, label);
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
writeFileSync(join(dir, 'duo-check.js'), output[0].code + probe);
writeFileSync(page, html.replace('<head>', '<head>\n    <script src="./duo-check.js"></script><!-- DuoDemo: test build only -->'));
console.log('Seeded', page);
