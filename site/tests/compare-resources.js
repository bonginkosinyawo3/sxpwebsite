// Compares the theme's Resources page (WordPress stand-in, port 8771) with the mock's resources.html (port 8765),
// box by box and word by word, at five screen sizes. Both have the mock's files (dash-data.js, addMockResources).
// Compared: the page as it opens, with every group opened by a tap, with ?subject=Mathematics, with one course cut
// to one group of one file, and with no files at all.
// Then what only the theme has: each file a link to the file in a new tab, a second tap closing a group, Enter on a
// group, a learner with no courses, names the mock's sample does not have, and the groups with JavaScript off.
// Which files a learner has, and in what order, is checked in resource-cases.js.
// Usage: node compare-resources.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { RES_SOME, RES_NONE } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar';
const HIDE = '.mock-tools{display:none!important}';

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript'))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    return [e.tagName.toLowerCase() + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript') && e.getClientRects().length) seen.push(t);
    }
  }
  return seen.join(' ');
}, roots);
function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 6) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 6) errors.push(`${label} ${n} boxes differ in all`);
}
async function sideways(errors, label, t) {
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
async function same(errors, label, m, t, roots = ROOTS) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  await sideways(errors, label, t);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.borderBottom, s.boxShadow, s.stroke, s.transform].join('|'); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
// a page whose mock has `extra` added to its data.js
async function pair(b, w, h, extra) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  ctx.setDefaultTimeout(6000);
  if (extra) await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + extra }); });
  return ctx;
}
const openGroups = p => p.evaluate(() => [...document.querySelectorAll('.fold')].map(f => f.open ? 'o' : 'c').join(''));
// taps each group's heading in turn, from the top, scrolled into view as a person would
async function tapAll(p) {
  const n = await p.evaluate(() => document.querySelectorAll('.fold summary').length);
  for (let i = 0; i < n; i++) { await p.locator('.fold summary').nth(i).click(); await p.waitForTimeout(30); }
  await p.evaluate(() => scrollTo(0, 0));
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const phone = w <= 900;
    const ctx = await pair(b, w, h, '');
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));

    // ----- as the page opens: every group closed -----
    await m.goto(MOCK + 'resources.html'); await t.goto(THEME + 'dash-res.html');
    await m.addStyleTag({ content: HIDE });
    await same(errors, `${w} resources`, m, t);
    await t.screenshot({ path: `${out}/res-${w}.png`, fullPage: true });
    await looks(errors, `${w}`, m, t, ['.topbar h1', '.res-head .ic', '.res-head h2', '.card.res-card', '.fold', '.fold summary', '.fold summary span', '.fold summary small', '.fold .chev', '.res-note', '.res-note a', phone ? '.tabbar a.active' : '.side nav a.active']);
    if (await openGroups(t) !== 'cccccc') errors.push(`${w} the groups as the page opens: ${await openGroups(t)}`);
    const marked = await t.evaluate(() => [[...document.querySelectorAll('.side a.active')].map(a => a.dataset.key).join(), [...document.querySelectorAll('.tabbar a.active')].map(a => a.hasAttribute('data-more') ? 'more' : a.dataset.key).join(), [...document.querySelectorAll('.side a[data-key="resources"]')].map(a => `${a.getAttribute('href')} ${a.hasAttribute('aria-disabled')}`).join(), document.querySelector('.res-note a').getAttribute('href')]);
    if (marked.join('; ') !== 'resources; more; /resources/ false; /my-courses/') errors.push(`${w} the menu marks "${marked.join('; ')}"`);

    // ----- every group opened by a tap: the files show, as the mock's do -----
    await tapAll(m); await tapAll(t);
    await same(errors, `${w} opened`, m, t);
    await looks(errors, `${w} opened`, m, t, ['.fold summary', '.fold .chev', '.resources a', '.resources .ft']);
    if (await openGroups(t) !== 'oooooo') errors.push(`${w} after a tap on each group: ${await openGroups(t)}`);
    if (w === 1440 || w === 390 || w === 360) await t.screenshot({ path: `${out}/res-open-${w}.png`, fullPage: true });
    // each file opens in a new tab, from where the site keeps it
    const links = await t.evaluate(() => [...document.querySelectorAll('.resources a')].filter(a => !/^\/wp-content\/uploads\/2027\/01\/[a-z0-9-]+\.(pdf|doc|docx|xlsx|pptx)$/.test(a.getAttribute('href')) || a.target !== '_blank' || a.rel !== 'noopener').map(a => a.outerHTML));
    if (links.length) errors.push(`${w} files that do not open in a new tab from the site: ${links.slice(0, 2).join(' ')}`);
    // a second tap closes a group
    await t.locator('.fold summary').first().click();
    if ((await openGroups(t))[0] !== 'c') errors.push(`${w} a second tap does not close a group`);
    // Enter on a group's heading opens it
    if (w === 1440) {
      await t.locator('.fold summary').first().focus(); await t.keyboard.press('Enter');
      const ring = await t.evaluate(() => { const s = getComputedStyle(document.activeElement); return [document.activeElement.tagName, s.outlineStyle, s.outlineWidth].join(); });
      if ((await openGroups(t))[0] !== 'o' || ring !== 'SUMMARY,solid,2px') errors.push(`${w} Enter on a group: ${await openGroups(t)}, the keyboard's place shows as ${ring}`);
    }
    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // ----- ?subject=Mathematics, one course cut to one file, no files at all: the mock's own pages -----
    for (const [name, extra, mockPage, file] of [['subject', '', 'resources.html?subject=Mathematics', 'dash-res-open.html'], ['one file', RES_SOME, 'resources.html', 'dash-res-some.html'], ['no files', RES_NONE, 'resources.html', 'dash-res-none.html']]) {
      const c = await pair(b, w, h, extra);
      const m0 = await c.newPage(), t0 = await c.newPage();
      await m0.goto(MOCK + mockPage); await t0.goto(THEME + file);
      await m0.addStyleTag({ content: HIDE });
      await same(errors, `${w} ${name}`, m0, t0);
      if (name === 'no files') await looks(errors, `${w} ${name}`, m0, t0, ['.card.ann-none']);
      if (name === 'one file') { await tapAll(m0); await tapAll(t0); await same(errors, `${w} ${name}, opened`, m0, t0); }
      if (w === 390) await t0.screenshot({ path: `${out}/res-${name.replace(/\W+/g, '-')}-${w}.png`, fullPage: true });
      await c.close();
    }

    // ----- what only the theme has: no courses, and names the mock's sample does not have -----
    const c = await pair(b, w, h, '');
    const t1 = await c.newPage();
    await t1.goto(THEME + 'dash-res-nocourse.html'); await settle(t1);
    await sideways(errors, `${w} no courses`, t1);
    const gap = await t1.evaluate(() => { const card = document.querySelector('.card.ann-none').getBoundingClientRect(), note = document.querySelector('.res-note').getBoundingClientRect(); return [document.querySelector('.card.ann-none').textContent, Math.round(note.top - card.bottom)]; });
    if (gap[0] !== 'No resources yet.' || gap[1] < 12) errors.push(`${w} no courses: "${gap[0]}", the note ${gap[1]}px under the line`);
    if (w === 390) await t1.screenshot({ path: `${out}/res-nocourse-${w}.png`, fullPage: true });
    await t1.goto(THEME + 'dash-res-odd.html'); await settle(t1);
    await sideways(errors, `${w} odd names`, t1);
    const odd = await t1.evaluate(() => [...document.querySelectorAll('.fold')].map(f => { const r = f.closest('.card').getBoundingClientRect(), inner = [...f.querySelectorAll('summary span, summary small, .resources a')].every(x => { const q = x.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; });
      return [inner, f.open, f.querySelector('summary span').textContent, f.querySelector('summary small').textContent, [...f.querySelectorAll('.resources a')].map(a => `${a.querySelector('.ft').textContent} ${a.textContent.slice(a.querySelector('.ft').textContent.length, 40)}`).join(', ')].join(' | '); }));
    const wantOdd = [
      'true | true | Past Papers | 2 files | PDF Physical Sciences November 2025 Paper, PDF Supercalifragilisticexpialidocious-an',
      'true | false | Worksheets | 1 file | ODT Momentum <b>& impulse</b> "practice"',
      'true | false | Notes And Guides | 1 file | FILE Data sheet',
    ];
    if (JSON.stringify(odd) !== JSON.stringify(wantOdd)) errors.push(`${w} odd names: ${JSON.stringify(odd)}`);
    if (w === 1440 || w === 390 || w === 360) await t1.screenshot({ path: `${out}/res-odd-${w}.png`, fullPage: true });
    await c.close();

    // ----- with JavaScript off: the groups are the browser's own, so they still open -----
    if (w === 1440 || w === 390) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const p = await plain.newPage();
      await p.goto(THEME + 'dash-res.html'); await p.waitForLoadState('networkidle');
      await p.locator('.fold summary').nth(1).click();
      const seen = [await openGroups(p), await p.evaluate(() => document.querySelectorAll('.fold')[1].querySelector('.resources a').getClientRects().length > 0)];
      if (seen.join() !== 'cocccc,true') errors.push(`${w} with JavaScript off a tap on a group gives ${seen.join()}`);
      await plain.close();
    }
  }
  await b.close();
  console.log(`resources: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
