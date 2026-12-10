// Compares the theme's 2027 Packages page (WordPress stand-in, port 8771) with the mock's plans.html (port 8765),
// for CAPS and for IEB: the same visible boxes in the same places, the same text, the switch working,
// the address following the switch, and the right cards shown even with JavaScript off.
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/plans.html';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(350); // the switch's highlight slides
}
// every visible box in the page body, with its place
const boxes = p => p.evaluate(() => [...document.querySelectorAll('main, main *')]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg'))
  .map(e => { const r = e.getBoundingClientRect(); return [e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)]; }));
const text = p => p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ').trim());

function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 5) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 5) errors.push(`${label} ${n} boxes differ in all`);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    for (const [curric, mockUrl, themeUrl] of [['CAPS', MOCK, THEME + 'packages.html'], ['IEB', MOCK + '?curric=IEB', THEME + 'packages-ieb.html']]) {
      const m = await ctx.newPage(), t = await ctx.newPage();
      t.on('pageerror', e => errors.push(`${w} ${curric} pageerror ${e.message}`));
      t.on('console', x => x.type() === 'error' && errors.push(`${w} ${curric} console ${x.text()}`));
      t.on('response', r => r.status() >= 400 && errors.push(`${w} ${curric} ${r.status()} ${r.url()}`));
      await m.goto(mockUrl); await settle(m);
      await t.goto(themeUrl); await settle(t);
      diff(errors, `${w} ${curric} mock|theme`, await boxes(m), await boxes(t));
      const tm = await text(m), tt = await text(t);
      if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${w} ${curric} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
      if (await t.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} ${curric} overflows sideways`);
      const heads = await t.evaluate(() => Promise.all([...document.querySelectorAll('.plans-grid:not([hidden]) .plan-head')].map(e => new Promise(res => { const u = getComputedStyle(e).backgroundImage.slice(5, -2); const i = new Image(); i.onload = () => res(''); i.onerror = () => res(u); i.src = u; }))));
      if (heads.some(Boolean)) errors.push(`${w} ${curric} card picture missing: ${heads.filter(Boolean).join(', ')}`);
      const active = await t.evaluate(() => document.querySelector('.plans-page .toggle').dataset.active);
      if (active !== curric.toLowerCase()) errors.push(`${w} ${curric} highlight is on "${active}"`);
      if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/packages-${curric.toLowerCase()}-${w}.png`, fullPage: true });
      if (curric === 'CAPS') {
        // the switch on the page gives the same picture as opening the IEB address, and the address follows
        const ieb = await ctx.newPage(); await ieb.goto(THEME + 'packages-ieb.html'); await settle(ieb);
        await t.click('.plans-page .toggle button[data-curric="ieb"]'); await settle(t);
        diff(errors, `${w} switched|opened IEB`, await boxes(t), await boxes(ieb));
        if (!/[?&]curric=IEB$/.test(t.url())) errors.push(`${w} address after switching: ${t.url()}`);
        await t.click('.plans-page .toggle button[data-curric="caps"]'); await settle(t);
        const back = await t.evaluate(() => [document.querySelector('.plans-grid[data-curric="caps"]').hidden, document.querySelector('.plans-grid[data-curric="ieb"]').hidden]);
        if (back[0] !== false || back[1] !== true) errors.push(`${w} switching back: ${back}`);
        if (!/[?&]curric=CAPS$/.test(t.url())) errors.push(`${w} address after switching back: ${t.url()}`);
        await ieb.close();
        if (w === 1440) {
          const links = await t.evaluate(() => [...document.querySelectorAll('main a[href]')].map(a => a.getAttribute('href')));
          if (links.some(l => /\.html/.test(l))) errors.push(`links still point at mock files: ${links.join(' ')}`);
          console.log('packages links', [...new Set(links)].join('  '));
        }
      }
      await m.close(); await t.close();
    }
    // an unknown curriculum in the address falls back to the first one
    const bad = await ctx.newPage(); await bad.goto(THEME + 'packages-bad.html'); await settle(bad);
    const shown = await bad.evaluate(() => [...document.querySelectorAll('.plans-grid:not([hidden])')].map(g => g.dataset.curric).join(','));
    if (shown !== 'caps') errors.push(`${w} unknown curriculum shows "${shown}"`);
    await ctx.close();
  }
  // JavaScript off: the address alone decides which cards show
  const plain = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const q = await plain.newPage(); await q.goto(THEME + 'packages-ieb.html');
  const vis = await q.locator('.plans-grid[data-curric="ieb"] .plan').first().isVisible();
  const hid = await q.locator('.plans-grid[data-curric="caps"] .plan').first().isVisible();
  if (!vis || hid) errors.push(`without JavaScript: IEB visible ${vis}, CAPS visible ${hid}`);
  await plain.close();
  await b.close();
  console.log('packages errors', JSON.stringify(errors, null, 1));
})();
