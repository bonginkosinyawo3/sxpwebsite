// Compares the theme's Home page (rendered with the WordPress stand-in, port 8771) with the mock's (port 8765).
// Same boxes in the same places at every size, all pictures loaded, menus working, no page errors.
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/index.html';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];

async function settle(p) {
  // walk down the page so lazy pictures load, then back to the top
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(60); }
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(250);
}
const boxes = p => p.evaluate(() => [...document.querySelectorAll('body>header, body>header *, main, main *, body>footer, body>footer *')]
  .filter(e => !e.closest('svg') || e.tagName === 'svg')
  .map(e => { const r = e.getBoundingClientRect(); return [e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)]; }));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const m = await ctx.newPage(), t = await ctx.newPage();
    ctx.setDefaultTimeout(6000);
    t.on('pageerror', e => errors.push(`${w} theme pageerror ${e.message}`));
    t.on('console', x => x.type() === 'error' && errors.push(`${w} theme console ${x.text()}`));
    t.on('response', r => r.status() >= 400 && errors.push(`${w} theme ${r.status()} ${r.url()}`));
    await m.goto(MOCK); await settle(m);
    await t.goto(THEME + 'index.html'); await settle(t);

    const A = await boxes(m), B = await boxes(t);
    if (A.length !== B.length) errors.push(`${w} box count mock ${A.length} theme ${B.length}`);
    let diffs = 0;
    for (let i = 0; i < Math.min(A.length, B.length); i++) {
      const a = A[i], c = B[i];
      if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (diffs++ < 6) errors.push(`${w} differs: mock ${a.join(' ')} | theme ${c.join(' ')}`); }
    }
    if (diffs > 6) errors.push(`${w} ${diffs} boxes differ in all`);

    const bad = await t.evaluate(() => [...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.src));
    if (bad.length) errors.push(`${w} pictures not loaded: ${bad.join(', ')}`);
    if (await t.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} theme overflows sideways`);

    // text is the same, apart from nothing
    const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
    const tm = await txt(m), tt = await txt(t);
    if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${w} text differs at ${i}: mock "${tm.slice(i - 30, i + 50)}" | theme "${tt.slice(i - 30, i + 50)}"`); }

    // menus and the curriculum switch
    await t.click('.hamburger');
    if (!(await t.evaluate(() => document.getElementById('drawer').classList.contains('open')))) errors.push(`${w} menu did not open`);
    if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/menu-${w}.png` });
    if (await t.isVisible('#drawerLogin')) { // the drawer's own Log In button is for phones
      await t.click('#drawerLogin');
      if (await t.evaluate(() => document.getElementById('loginChoices').hidden)) errors.push(`${w} log in choices did not show`);
    }
    await t.click('.drawer .close');
    if (await t.evaluate(() => document.getElementById('drawer').classList.contains('open'))) errors.push(`${w} menu did not close`);
    if (await t.isVisible('#signin button')) { // the header's Log In menu is for wider screens
      await t.click('#signin button');
      if (!(await t.evaluate(() => document.getElementById('signin').classList.contains('open')))) errors.push(`${w} log in menu did not open`);
      await t.mouse.click(5, h - 5);
    }
    await t.click('.toggle button[data-curric="ieb"]');
    const sw = await t.evaluate(() => [document.querySelector('.grades[data-curric="ieb"]').hidden, document.querySelector('.grades[data-curric="caps"]').hidden]);
    if (sw[0] !== false || sw[1] !== true) errors.push(`${w} IEB switch ${sw}`);
    await t.click('.toggle button[data-curric="caps"]');

    if (w === 1440) {
      const links = await t.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))]);
      const html = links.filter(l => /\.html/.test(l));
      if (html.length) errors.push(`links still point at mock files: ${html.join(', ')}`);
      console.log('links', links.join('  '));
    }
    await t.evaluate(() => window.scrollTo(0, 0));
    if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/home-${w}.png`, fullPage: true });

    // signed in: WordPress's toolbar sits on top
    const bar = await ctx.newPage();
    await bar.goto(THEME + 'index-bar.html'); await bar.waitForLoadState('networkidle');
    const top0 = await bar.evaluate(() => Math.round(document.querySelector('body>header').getBoundingClientRect().top));
    const want0 = w > 782 ? 32 : 46;
    if (top0 !== want0) errors.push(`${w} with toolbar: header starts at ${top0}, expected ${want0}`);
    await bar.mouse.wheel(0, 900); await bar.waitForTimeout(500);
    await bar.mouse.wheel(0, -200); await bar.waitForTimeout(700);
    const top1 = await bar.evaluate(() => { const hd = document.querySelector('body>header'); return [Math.round(hd.getBoundingClientRect().top), hd.classList.contains('hide')]; });
    const want1 = w > 782 ? 32 : (w > 600 ? 46 : 0);
    if (top1[0] !== want1 || top1[1]) errors.push(`${w} with toolbar after scrolling: header at ${top1}, expected ${want1}`);
    await bar.click('.hamburger'); await bar.waitForTimeout(300);
    const closeTop = await bar.evaluate(() => Math.round(document.querySelector('.drawer .close').getBoundingClientRect().top));
    const barBottom = await bar.evaluate(() => { const r = document.getElementById('wpadminbar').getBoundingClientRect(); return Math.round(r.bottom); });
    if (w > 600 && closeTop < barBottom) errors.push(`${w} with toolbar: Close button (${closeTop}) is under the toolbar (${barBottom})`);
    if (w === 1440 || w === 390) await bar.screenshot({ path: `${out}/bar-menu-${w}.png` });

    // the plain page and "not found"
    for (const name of ['404', 'page']) {
      const q = await ctx.newPage();
      q.on('pageerror', e => errors.push(`${w} ${name} pageerror ${e.message}`));
      await q.goto(THEME + name + '.html'); await q.waitForLoadState('networkidle');
      if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} ${name} overflows sideways`);
      const c = await q.evaluate(() => getComputedStyle(document.querySelector('.plain h1')).color);
      if (c !== 'rgb(25, 87, 143)') errors.push(`${w} ${name} heading colour ${c}`);
      if (w === 390 || w === 1440) await q.screenshot({ path: `${out}/${name}-${w}.png` });
      await q.close();
    }
    await ctx.close();
  }
  await b.close();
  console.log('errors', JSON.stringify(errors, null, 1));
})();
