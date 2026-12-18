// Compares the theme's Help page (WordPress stand-in, port 8771) with the mock's help.html (port 8765), box by box
// and word by word, at five screen sizes, with the questions closed and then open.
// The theme shows a question once the pages its answer leads to are built: the mock's other questions are taken
// off the mock's page before the two are compared, so every question the theme does show is held to the mock's own words.
// The Dashboard Tour card is the mock's, and leads to Home with ?tour=1 (the tour itself is in compare-tour.js).
// Then: the rows open and close by tap and by keyboard, the two buttons lead where they say, the menu marks Help
// (in More on a phone), a learner with no courses gets the same page, and the page works with JavaScript off.
// Who gets the page is checked in dash-cases.js.
// Usage: node compare-help.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar';
// the questions whose pages are built so far (page-help.php). The one about who changes the package shows only
// for a learner whose parent pays for a package on the website (billing-cases.js); the sample learner here has none.
const BUILT = ['How do I join a live lesson?', 'Where do I find the recording of a lesson?', 'How do I hand in an assignment?', 'Where are the past papers and worksheets?', 'How do I change my details or my password?'];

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
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.stroke, s.transform].join('|'); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
const asked = p => p.evaluate(() => [...document.querySelectorAll('#faq .fold summary span')].map(e => e.textContent));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    // the mock with its announcements as the live site can post them (dash-data.js); its bar-design picker is hidden below
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const phone = w <= 900;

    await m.goto(MOCK + 'help.html'); await t.goto(THEME + 'dash-help.html');
    await settle(m); await settle(t);

    // which questions show: the ones whose pages are built, in the mock's order, and each is one of the mock's
    const mine = await asked(t), all = await asked(m);
    if (mine.join('|') !== BUILT.join('|')) errors.push(`${w} the questions shown: ${JSON.stringify(mine)}`);
    if (all.length !== 6 || all.filter(q => mine.includes(q)).join('|') !== mine.join('|')) errors.push(`${w} the questions are not the mock's, in its order: ${JSON.stringify(mine)} of ${JSON.stringify(all)}`);
    // the mock's page without what is not built yet
    await m.evaluate(keep => {
      document.querySelectorAll('#faq .fold').forEach(f => { if (!keep.includes(f.querySelector('summary span').textContent)) f.remove(); });
    }, mine);

    await same(errors, `${w} help`, m, t);
    await t.screenshot({ path: `${out}/help-${w}.png`, fullPage: true });
    await looks(errors, `${w}`, m, t, ['.topbar h1', '.sec-head h2', '.card.res-card', '.fold', '.fold summary', '.fold .chev', '.card.info', '.info-list>div', '.info-list dt', '.info-list dd', '.help-acts .btn', '.card.help-tour', '.help-tour p', '.help-tour .btn', '.avatar'].concat(phone ? ['.tabbar a', '.tabbar a.active'] : ['.side-foot a', '.side-foot a.active']));
    // the menu marks Help; on a phone Help is under More, so More is the tab that is marked
    const marked = await t.evaluate(() => [[...document.querySelectorAll('.side a.active')].map(a => `${a.dataset.key} ${a.getAttribute('href')}`).join(), [...document.querySelectorAll('.tabbar a.active')].map(a => a.hasAttribute('data-more') ? 'more' : a.dataset.key).join()]);
    if (marked.join('; ') !== 'help /help/; more') errors.push(`${w} the menu marks "${marked.join('; ')}"`);

    // every row starts closed and opens with a tap: then the page is the mock's again, answers included
    if (await t.evaluate(() => [...document.querySelectorAll('.fold')].some(f => f.open))) errors.push(`${w} a question starts open`);
    for (const p of [m, t]) for (const s of await p.$$('#faq .fold summary')) await s.click();
    await m.waitForTimeout(260); await t.waitForTimeout(260);   // the arrow turns
    if (await t.evaluate(() => [...document.querySelectorAll('.fold')].some(f => !f.open || !f.querySelector('.ans').getClientRects().length))) errors.push(`${w} a tap does not open a question`);
    await same(errors, `${w} help open`, m, t);
    await looks(errors, `${w} open`, m, t, ['.fold summary', '.fold .chev', '.fold .ans', '.fold .ans p']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/help-open-${w}.png`, fullPage: true });
    // a second tap closes it; the keyboard opens and closes it too
    await t.click('#faq .fold summary');
    if (await t.evaluate(() => document.querySelector('.fold').open)) errors.push(`${w} a second tap does not close a question`);
    await t.focus('#faq .fold summary'); await t.keyboard.press('Enter');
    const byKey = [await t.evaluate(() => document.querySelector('.fold').open)];
    await t.keyboard.press('Space');
    byKey.push(await t.evaluate(() => document.querySelector('.fold').open));
    if (byKey.join() !== 'true,false') errors.push(`${w} Enter and Space on a question: ${byKey}`);
    // the keyboard's place on a question shows
    await t.keyboard.press('Tab'); await t.keyboard.press('Shift+Tab');
    const ring = await t.evaluate(() => { const s = getComputedStyle(document.activeElement); return [document.activeElement.tagName, s.outlineStyle, s.outlineWidth]; });
    if (ring.join() !== 'SUMMARY,solid,2px') errors.push(`${w} the keyboard's place on a question does not show: ${ring}`);

    // Talk To Us: the site's own details, and two buttons that lead where they say
    const talk = await t.evaluate(() => [[...document.querySelectorAll('.info-list>div')].map(d => `${d.querySelector('dt').textContent} ${d.querySelector('dd').textContent}`).join('; '), ...[...document.querySelectorAll('.help-acts a')].map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel].join(' '))]);
    const told = await m.evaluate(() => [[...document.querySelectorAll('.info-list>div')].map(d => `${d.querySelector('dt').textContent} ${d.querySelector('dd').textContent}`).join('; '), ...[...document.querySelectorAll('.help-acts a')].map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel].join(' '))]);
    if (JSON.stringify(talk) !== JSON.stringify(told) || talk.length !== 3 || !/^WhatsApp Us https:\/\/wa\.me\/27\d{9} _blank noopener$/.test(talk[1]) || !/^Email Us mailto:\S+@\S+ {2}$/.test(talk[2])) errors.push(`${w} Talk To Us: ${JSON.stringify(talk)} | the mock's ${JSON.stringify(told)}`);

    // Dashboard Tour: the mock's card, and its button leads to Home with the tour asked for
    const tour = await t.evaluate(() => [...document.querySelectorAll('.help-tour')].map(c => [c.closest('section').querySelector('h2').textContent, c.querySelector('p').textContent, c.querySelector('a').textContent, c.querySelector('a').getAttribute('href')].join(' | ')));
    if (tour.join() !== 'Dashboard Tour | A short tour that points out each part of your dashboard. | Show Me Around | /dashboard/?tour=1') errors.push(`${w} the Dashboard Tour card: ${JSON.stringify(tour)}`);

    if (phone) {
      // More holds Help, marked as the open page (both pages from the top: the taps above scrolled them differently)
      await m.evaluate(() => scrollTo(0, 0)); await t.evaluate(() => scrollTo(0, 0));
      await m.click('.tabbar [data-more]'); await t.click('.tabbar [data-more]');
      await same(errors, `${w} help more`, m, t, '.more-sheet');
      const more = await t.evaluate(() => [...document.querySelectorAll('.more-sheet a')].map(a => a.dataset.key + (a.getAttribute('aria-disabled') ? ' off' : '') + (a.classList.contains('active') ? ' open' : '')));
      if (more.join() !== 'announcements,assessments,resources,help open,logout') errors.push(`${w} More holds ${more}`);
      await looks(errors, `${w} more`, m, t, ['.more-sheet a.active']);
      if (w === 390) await t.screenshot({ path: `${out}/help-more-${w}.png` });
      await t.keyboard.press('Escape'); await m.keyboard.press('Escape');
    }

    // a learner with no courses yet gets the same page
    await t.goto(THEME + 'dash-help-none.html'); await settle(t);
    const none = await asked(t);
    if (none.join('|') !== BUILT.join('|') || await t.evaluate(() => document.querySelectorAll('.help-acts a').length) !== 2 || await t.evaluate(() => document.querySelectorAll('.help-tour a').length) !== 1) errors.push(`${w} with no courses: ${JSON.stringify(none)}`);
    await sideways(errors, `${w} with no courses`, t);

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // with JavaScript off the questions still open, and nothing is missing but the tour, which cannot run
    if (w === 1440 || w === 390) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const p = await plain.newPage();
      await p.goto(THEME + 'dash-help.html'); await p.waitForLoadState('networkidle');
      await p.click('#faq .fold summary');
      await p.waitForTimeout(100);
      const shown = await p.locator('#faq .fold .ans p').first().isVisible();
      const parts = await p.locator('.sec-head h2:visible').allTextContents();
      if (!shown || parts.join() !== 'Common Questions,Talk To Us' || await p.locator('.help-tour').isVisible()) errors.push(`${w} with JavaScript off: answer shown ${shown}, parts ${parts}`);
      await p.screenshot({ path: `${out}/help-plain-${w}.png`, fullPage: true });
      await plain.close();
    }
  }
  await b.close();
  console.log(`help: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
