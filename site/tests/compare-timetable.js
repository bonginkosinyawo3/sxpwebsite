// Compares the theme's Timetable page (WordPress stand-in, port 8771) with the mock's timetable.html (port 8765),
// box by box and word by word, at five screen sizes, at the mock's own moment (Tuesday 9 February 2027, 14:10).
// The theme's page is drawn from the mock's timetable (render-dash.js). Then the PDF: "Download PDF" is pressed on
// both and the two files are compared, drawing instruction by drawing instruction.
// Then what the mock cannot show: a learner with no courses, a week that starts on its Thursday, subjects in two
// grades (two tables, a PDF of two pages), the PDF library failing to load, and the page with JavaScript off.
// What the timetable holds for whom, and at which moment, is checked in timetable-cases.js.
// Usage: node compare-timetable.js <folder for the screenshots>
const { chromium } = require('playwright');
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const zlib = require('zlib');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar';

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
async function same(errors, label, m, t, roots = ROOTS) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  await sideways(errors, label, t);
}
async function sideways(errors, label, t) {
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.opacity, s.textAlign].join(' '); }), sel);

// What a PDF holds: each of its streams, unpacked. The page's drawing instructions are one stream, the logo another.
function streams(file) {
  const buf = fs.readFileSync(file), list = [];
  for (let at = 0; ;) {
    const a = buf.indexOf('stream\n', at); if (a < 0) break;
    const b = buf.indexOf('\nendstream', a); if (b < 0) break;
    const raw = buf.subarray(a + 7, b);
    let body; try { body = zlib.inflateSync(raw); } catch (e) { body = raw; }
    list.push(body); at = b + 10;
  }
  return list;
}
// the words a PDF shows, in the order they are drawn
const shown = list => list.map(s => s.toString('latin1')).filter(s => / Tj/.test(s)).map(s => [...s.matchAll(/\(((?:[^()\\]|\\.)*)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1')));
async function download(p, file) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#tt-pdf')]);
  await d.saveAs(file);
  return d.suggestedFilename();
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
    ctx.setDefaultTimeout(6000);
    // the mock with its announcements as the live site can post them (dash-data.js); its bar-design picker is hidden below
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const phone = w <= 900;

    await m.goto(MOCK + 'timetable.html'); await t.goto(THEME + 'dash-timetable.html');
    await m.addStyleTag({ content: '#barpick{display:none!important}' });
    await same(errors, `${w} timetable`, m, t);
    await t.screenshot({ path: `${out}/timetable-${w}.png`, fullPage: true });
    for (const sel of ['.topbar h1', '.chip', '.tt-tools p', '.tt-tools .btn', '.tt caption', '.tt thead th', '.tt .d', '.tt .d b', '.tt .d span', '.tt td.t', '.tt td.s b', '.tt td.s i', '.tt-note', phone ? '.tabbar a.active' : '.side nav a.active']) {
      const a = await look(m, sel), c = await look(t, sel);
      if (!a.length) errors.push(`${w} nothing on the mock matches ${sel}`);
      if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${w} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
    }
    // the menu marks this page, and the link to it works from the other pages
    const marked = await t.evaluate(phone => [...document.querySelectorAll(phone ? '.tabbar a.active' : '.side nav a.active')].map(a => `${a.dataset.key} ${a.getAttribute('href')}`).join(), phone);
    if (marked !== 'timetable /timetable/') errors.push(`${w} the menu marks "${marked}"`);
    // nothing in the table can be tapped or reached with the keyboard
    const reach = await t.evaluate(() => document.querySelectorAll('.tt a, .tt button, .tt [tabindex], .tt [onclick]').length);
    if (reach) errors.push(`${w} ${reach} things in the table can be tapped`);

    // Download PDF: the same document as the mock's
    const fm = `${out}/timetable-mock-${w}.pdf`, ft = `${out}/timetable-theme-${w}.pdf`;
    const nm = await download(m, fm), nt = await download(t, ft);
    if (nm !== nt || nt !== 'ScienceXperts-CAPS-Grade-11-Timetable.pdf') errors.push(`${w} the PDF is named "${nt}", the mock's "${nm}"`);
    const sm = streams(fm), st = streams(ft);
    if (sm.length !== st.length || sm.length < 2) errors.push(`${w} the PDF holds ${st.length} parts, the mock's ${sm.length}`);
    sm.forEach((s, i) => { if (st[i] && !s.equals(st[i])) { const A = s.toString('latin1'), B = st[i].toString('latin1'); let k = 0; while (k < A.length && A[k] === B[k]) k++; errors.push(`${w} part ${i + 1} of the PDF differs at ${k}: mock "${A.slice(Math.max(0, k - 40), k + 60).replace(/\n/g, ' ')}" | theme "${B.slice(Math.max(0, k - 40), k + 60).replace(/\n/g, ' ')}"`); } });
    const told = shown(st)[0] || [];
    if (told[0] !== 'ScienceXperts | Group Sessions Timetable' || told[1] !== 'CAPS Grade 11 Timetable' || told.slice(-3)[0] !== "Thabo Nkosi's subjects are in bold: Mathematics and Life Sciences." || told.slice(-1)[0] !== 'Downloaded on 9 February 2027. The latest timetable is always on your dashboard.' || told.length !== 2 + 3 + 7 + 14 * 2 + 3) errors.push(`${w} the PDF shows ${told.length} pieces of text: ${told.slice(0, 3).join(' / ')} … ${told.slice(-3).join(' / ')}`);
    if (!fs.readFileSync(ft).subarray(0, 5).equals(Buffer.from('%PDF-'))) errors.push(`${w} the download is not a PDF`);
    const after = await t.evaluate(() => [document.getElementById('tt-pdf').disabled, document.querySelector('#tt-pdf span').textContent, document.querySelector('.toast.show')?.textContent || '', getComputedStyle(document.querySelector('.toast')).opacity]);
    if (JSON.stringify(after.slice(0, 3)) !== JSON.stringify([false, 'Download PDF', 'Your timetable is downloading.'])) errors.push(`${w} after the download: ${JSON.stringify(after)}`);
    if (w === 1440 || w === 390) { await t.waitForTimeout(300); await t.screenshot({ path: `${out}/timetable-toast-${w}.png` }); }
    if (w !== 1440) { fs.rmSync(fm); fs.rmSync(ft); }

    // ----- what the mock does not show -----
    // a learner with no courses yet: one plain line, no table and no button
    await t.goto(THEME + 'dash-timetable-none.html'); await settle(t);
    const none = await t.evaluate(() => [document.querySelectorAll('table, #tt-pdf, .tt-note, .tt-tools').length, document.querySelector('.card.empty')?.textContent.trim(), document.querySelector('.chip')?.textContent, Math.round(document.querySelector('.card.empty').getBoundingClientRect().width), Math.round(document.querySelector('.content').clientWidth)]);
    if (none[0] || none[1] !== 'Your timetable will show here once your package is active.' || none[2] !== 'Week of 8 Feb to 14 Feb 2027' || none[3] > 980 || none[3] > none[4]) errors.push(`${w} with no courses: ${JSON.stringify(none)}`);
    await sideways(errors, `${w} with no courses`, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/timetable-none-${w}.png`, fullPage: true });

    // a week that starts on its Thursday: the days before say "No lessons", in the mock's own look for an empty day
    await t.goto(THEME + 'dash-timetable-early.html'); await settle(t);
    const early = await t.evaluate(() => [...document.querySelectorAll('.tt tbody tr')].slice(0, 4).map(r => [r.className, r.cells[0].querySelector('b')?.textContent || '', r.querySelector('td.none')?.textContent || '', r.cells.length].join(' ')));
    if (JSON.stringify(early) !== JSON.stringify(['first Monday No lessons 2', 'first Tuesday No lessons 2', 'first Wednesday No lessons 2', 'first other Thursday  3'])) errors.push(`${w} a week that starts on its Thursday: ${JSON.stringify(early)}`);
    const noneLook = await look(t, '.tt td.none');
    if (noneLook.length !== 3 || new Set(noneLook).size !== 1) errors.push(`${w} the empty days do not look alike: ${JSON.stringify(noneLook)}`);
    await sideways(errors, `${w} a week that starts on its Thursday`, t);
    if (w === 390) await t.screenshot({ path: `${out}/timetable-early-${w}.png`, fullPage: true });

    // subjects in two grades: one table for each, a gap between them, one PDF of two pages
    await t.goto(THEME + 'dash-timetable-two.html'); await settle(t);
    const two = await t.evaluate(() => { const c = [...document.querySelectorAll('.card.tt-card')].map(e => e.getBoundingClientRect()); return [[...document.querySelectorAll('.tt caption')].map(e => e.textContent).join(), c.length, c.length > 1 ? Math.round(c[1].top - c[0].bottom) : 0, c.length > 1 && Math.round(c[0].width) === Math.round(c[1].width), [...document.querySelectorAll('.tt tr.mine .s b')].map(e => e.textContent).join()]; });
    if (JSON.stringify(two) !== JSON.stringify(['CAPS Grade 12 Timetable,IEB Grade 11 Timetable', 2, 24, true, 'Mathematics,Economics,Economics,Mathematics,Physical Sciences,Physical Sciences'])) errors.push(`${w} two grades: ${JSON.stringify(two)}`);
    await sideways(errors, `${w} two grades`, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/timetable-two-${w}.png`, fullPage: true });
    if (w === 1440 || w === 390) {
      const f2 = `${out}/timetable-two-${w}.pdf`;
      const n2 = await download(t, f2), pages = shown(streams(f2));
      if (n2 !== 'ScienceXperts-Timetable.pdf' || pages.length !== 2 || pages[0][1] !== 'CAPS Grade 12 Timetable' || pages[1][1] !== 'IEB Grade 11 Timetable' || pages[1].slice(-3)[0] !== "Thabo Nkosi's subjects are in bold: Mathematics, Economics and Physical Sciences." || !pages[1].includes('No lessons')) errors.push(`${w} the PDF for two grades: "${n2}", ${pages.length} pages, ${JSON.stringify(pages.map(p => [p[1], p.slice(-3)[0]]))}`);
      if (w !== 1440) fs.rmSync(f2);
    }

    // the PDF library does not arrive: a plain message, and the button works again
    await ctx.route(/vendor\/jspdf/, route => route.abort());
    await t.goto(THEME + 'dash-timetable.html'); await settle(t);
    quiet.length = 0;
    await t.click('#tt-pdf');
    await t.waitForFunction(() => document.querySelector('.toast.show'));
    const failed = await t.evaluate(() => [document.querySelector('.toast.show').textContent, document.getElementById('tt-pdf').disabled, document.querySelector('#tt-pdf span').textContent]);
    if (JSON.stringify(failed) !== JSON.stringify(['The PDF could not be made. Please try again.', false, 'Download PDF'])) errors.push(`${w} when the PDF library does not arrive: ${JSON.stringify(failed)}`);
    await ctx.unroute(/vendor\/jspdf/);
    const again = `${out}/timetable-again-${w}.pdf`;
    await download(t, again);   // pressing again fetches it afresh
    if (shown(streams(again)).length !== 1) errors.push(`${w} after a failed try the PDF cannot be made`);
    fs.rmSync(again);
    quiet.length = 0;           // the refused request is the test's own doing

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // with JavaScript off the timetable is all there; the button that needs it is not shown
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const t = await ctx.newPage();
    await t.goto(THEME + 'dash-timetable.html');
    const rows = await t.locator('.tt tbody tr').count(), btn = await t.locator('#tt-pdf').isVisible(), cap = await t.locator('.tt caption').isVisible();
    if (rows !== 14 || btn || !cap) errors.push(`${w} with JavaScript off: ${rows} rows, the PDF button shown ${btn}, the title shown ${cap}`);
    await ctx.close();
  }
  await b.close();
  console.log(`timetable: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
