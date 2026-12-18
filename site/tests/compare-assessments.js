// Compares the theme's Assessments page (WordPress stand-in, port 8771) with the mock's assessments.html (port 8765),
// box by box and word by word, at five screen sizes. Both have the comparisons' extra quizzes and assignments
// (dash-data.js, ASSESS_MORE): one past its due date, one due today, and seven handed in, so that six show.
// Compared: the page as it opens, after Show Earlier Assessments, with the earlier ones asked for from the server,
// with none at all, with every one handed in and with none handed in.
// Then what only the theme has: the keyboard's place moved to the first earlier one, the page asked for again when it
// comes back from the browser's memory, titles the mock's sample does not have, and the button with JavaScript off.
// Which ones a learner has and the words under each are checked in assessment-cases.js.
// Usage: node compare-assessments.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { ASSESS_MORE, ASSESS_NONE, ASSESS_ALL_SENT, ASSESS_NONE_SENT } = require('./dash-data.js');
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
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.borderBottom, s.boxShadow, s.stroke, s.minWidth].join('|'); }), sel);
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
  await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + extra }); });
  return ctx;
}
// the rows of the theme's Submitted list: s showing, h hidden
const shown = p => p.evaluate(() => [...document.querySelectorAll('.as-rows.done .as-row')].map(e => e.getClientRects().length ? 's' : 'h').join(''));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const phone = w <= 900;
    const ctx = await pair(b, w, h, ASSESS_MORE);
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));

    // ----- as the page opens: four to do, six of seven handed in showing -----
    await m.goto(MOCK + 'assessments.html'); await t.goto(THEME + 'dash-assess-more.html');
    await m.addStyleTag({ content: HIDE });
    await same(errors, `${w} assessments`, m, t);
    await t.screenshot({ path: `${out}/assess-${w}.png`, fullPage: true });
    await looks(errors, `${w}`, m, t, ['.topbar h1', '.sec-head h2', '.card.as-rows', '.as-row', '.as-row .ic', '.as-row h3', '.as-row p', '.as-row .got', '.as-row .btn', '.as-rows.done .btn', '.ann-more .quiet', phone ? '.tabbar a.active' : '.side nav a.active']);
    if (await shown(t) !== 'ssssssh') errors.push(`${w} the Submitted list shows ${await shown(t)}`);
    const marked = await t.evaluate(() => [[...document.querySelectorAll('.side a.active')].map(a => a.dataset.key).join(), [...document.querySelectorAll('.tabbar a.active')].map(a => a.hasAttribute('data-more') ? 'more' : a.dataset.key).join(), [...document.querySelectorAll('.side a[data-key="assessments"]')].map(a => `${a.getAttribute('href')} ${a.hasAttribute('aria-disabled')}`).join()]);
    if (marked.join('; ') !== 'assessments; more; /assessments/ false') errors.push(`${w} the menu marks "${marked.join('; ')}"`);
    // the last row showing draws no line under it, as the mock's last row does
    const lines = await t.evaluate(() => [...document.querySelectorAll('.as-rows.done .as-row')].filter(e => e.getClientRects().length).map(e => getComputedStyle(e).borderBottomWidth).join());
    if (lines !== '1px,1px,1px,1px,1px,0px') errors.push(`${w} the lines under the rows: ${lines}`);

    // ----- Show Earlier Assessments: the seventh opens in place, and the keyboard's place moves to it -----
    await m.click('#as-more'); await t.click('#as-more');
    await same(errors, `${w} earlier`, m, t);
    const after = await t.evaluate(() => [location.search, document.activeElement && document.activeElement.id, document.querySelectorAll('.ann-more, #as-more').length]);
    if (JSON.stringify(after) !== JSON.stringify(['', 'earlier', 0]) || await shown(t) !== 'sssssss') errors.push(`${w} after Show Earlier Assessments: ${JSON.stringify(after)}, ${await shown(t)}`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/assess-earlier-${w}.png`, fullPage: true });
    // asked for with the earlier ones (the button with JavaScript off): the same page
    await t.goto(THEME + 'dash-assess-all.html');
    await m.evaluate(() => scrollTo(0, 0));
    await same(errors, `${w} earlier, drawn by the server`, m, t);
    if (await t.evaluate(() => document.querySelectorAll('.ann-more, #as-more, #as-earlier, .as-row[hidden]').length)) errors.push(`${w} with the earlier ones asked for, something is still hidden or the button is still there`);

    // ----- back from a quiz with the Back button: the page is asked for again, so a new result shows -----
    if (w === 1440) {
      await t.goto(THEME + 'dash-assess-more.html'); await settle(t);
      const again = t.waitForNavigation({ timeout: 4000 }).then(() => true, () => false);
      await t.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      if (!await again) errors.push(`${w} coming back from the browser's memory did not ask for the page again`);
    }

    // ----- titles the mock's sample does not have -----
    await t.goto(THEME + 'dash-assess-odd.html'); await settle(t);
    await sideways(errors, `${w} odd assessments`, t);
    const odd = await t.evaluate(() => [...document.querySelectorAll('.as-row')].map(e => { const r = e.closest('.card').getBoundingClientRect(), inner = [...e.querySelectorAll('h3, p, .got, .btn')].every(x => { const q = x.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; });
      return [inner, e.querySelector('h3').textContent.slice(0, 26), e.querySelector('p').textContent, (e.querySelector('.got') || {}).textContent || '', e.querySelector('.btn').textContent].join(' | '); }));
    const wantOdd = [
      "true | Momentum, impulse and Newt | Physical Sciences assignment. Due Tuesday 23 February at 23:59, in 14 days. |  | Open Assignment",
      "true | Supercalifragilisticexpial | Physical Sciences quiz. Submitted today at 09:15. | 9.5 out of 12 | View",
      "true | Projectile motion <b>& gra | Physical Sciences assignment. Marked today at 13:02. | 0 out of 50 | View",
    ];
    if (JSON.stringify(odd) !== JSON.stringify(wantOdd)) errors.push(`${w} odd assessments: ${JSON.stringify(odd)}`);
    if (w === 1440 || w === 390 || w === 360) await t.screenshot({ path: `${out}/assess-odd-${w}.png`, fullPage: true });

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // ----- none at all, every one handed in, none handed in: the mock's own lines -----
    for (const [name, extra, file] of [['none', ASSESS_NONE, 'dash-assess-none.html'], ['all handed in', ASSESS_ALL_SENT, 'dash-assess-all-sent.html'], ['none handed in', ASSESS_NONE_SENT, 'dash-assess-none-sent.html'], ['the mock\'s own', '', 'dash-assess.html']]) {
      const c = await pair(b, w, h, extra);
      const m0 = await c.newPage(), t0 = await c.newPage();
      await m0.goto(MOCK + 'assessments.html'); await t0.goto(THEME + file);
      await m0.addStyleTag({ content: HIDE });
      await same(errors, `${w} ${name}`, m0, t0);
      if (extra) await looks(errors, `${w} ${name}`, m0, t0, ['.card.ann-none']);
      if (w === 390) await t0.screenshot({ path: `${out}/assess-${name.replace(/\W+/g, '-')}-${w}.png`, fullPage: true });
      await c.close();
    }

    // ----- with JavaScript off: six show, and the button asks for the page again with the rest -----
    if (w === 1440 || w === 390) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const p = await plain.newPage();
      await p.goto(THEME + 'dash-assess-more.html'); await p.waitForLoadState('networkidle');
      const showing = await shown(p);
      const asked = [];
      p.on('request', r => { if (r.isNavigationRequest()) asked.push(r.url().replace(THEME, '/')); });
      await p.evaluate(() => window.scrollTo({ top: document.getElementById('as-more').getBoundingClientRect().top + scrollY - 200, behavior: 'instant' }));
      await p.click('#as-more'); await p.waitForLoadState('load').catch(() => {});
      if (showing !== 'ssssssh' || asked.length !== 1 || asked[0] !== '/assessments/?earlier=1' || !/#earlier$/.test(p.url())) errors.push(`${w} with JavaScript off: ${showing}, the button asked for ${JSON.stringify(asked)}, ending at ${p.url().replace(THEME, '/')}`);
      await plain.close();
    }
  }
  await b.close();
  console.log(`assessments: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
