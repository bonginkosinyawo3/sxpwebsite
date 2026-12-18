// Compares the theme's Announcements page (WordPress stand-in, port 8771) with the mock's announcements.html
// (port 8765), box by box and word by word, at five screen sizes: as it opens (six showing), after Show Earlier
// Announcements, and with nothing posted. The mock's announcements are changed to what the live site can post
// today (dash-data.js, NEWS_AS_BUILT): each from the ScienceXperts team. Their files are compared too.
// Then what only the theme has: the earlier ones opened in place with the keyboard's place moved to the first of
// them, a link straight to one announcement, the button with JavaScript off, announcements the mock's sample
// does not have (a long title, a word too long for its line, a button to another website), and one announcement
// alone on Home. Home's own Announcements part is compared in compare-dash.js; who reads what in news-cases.js.
// Usage: node compare-news.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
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
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.stroke].join('|'); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
// the announcements of the theme's page: [number, showing]
const listed = p => p.evaluate(() => [...document.querySelectorAll('#ann-box .post')].map(e => [e.id, !e.hidden && e.getClientRects().length > 0]));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const phone = w <= 900;
    const HIDE = '.mock-tools{display:none!important}';

    // ----- as the page opens: six showing -----
    await m.goto(MOCK + 'announcements.html'); await t.goto(THEME + 'dash-news.html');
    await m.addStyleTag({ content: HIDE });
    await same(errors, `${w} announcements`, m, t);
    await t.screenshot({ path: `${out}/news-${w}.png`, fullPage: true });
    await looks(errors, `${w}`, m, t, ['.topbar h1', '.card.post', '.post .ic', '.post .ic.team', '.post h3', '.post .m', '.ann-imp', '.post-text p', '.post .resources a', '.post .resources .ft', '.post-foot .btn', '.quiet', phone ? '.tabbar a.active' : '.side nav a.active']);
    let list = await listed(t);
    if (list.length !== 8 || list.map(x => x[1] ? 's' : 'h').join('') !== 'sssssshh') errors.push(`${w} showing and hidden: ${list.map(x => x[1] ? 's' : 'h').join('')}`);
    // the menu marks Announcements (More on a phone), and this page carries no number
    const marked = await t.evaluate(() => [[...document.querySelectorAll('.side a.active')].map(a => a.dataset.key).join(), [...document.querySelectorAll('.tabbar a.active')].map(a => a.hasAttribute('data-more') ? 'more' : a.dataset.key).join(), document.querySelectorAll('.count').length]);
    if (marked.join('; ') !== 'announcements; more; 0' || await m.evaluate(() => [...document.querySelectorAll('.count')].filter(e => !e.hidden).length) !== 0) errors.push(`${w} the menu marks "${marked.join('; ')}"`);

    // ----- Show Earlier Announcements: the rest open in place, and the keyboard's place moves to the first of them -----
    await m.click('#ann-more'); await t.click('#ann-more');
    await same(errors, `${w} earlier`, m, t);
    const after = await t.evaluate(() => [location.search, document.activeElement && document.activeElement.id, document.querySelectorAll('.ann-more, #ann-more').length, [...document.querySelectorAll('#ann-box .post')].filter(e => e.getClientRects().length).length]);
    if (JSON.stringify(after) !== JSON.stringify(['', list[6][0], 0, 8])) errors.push(`${w} after Show Earlier Announcements: ${JSON.stringify(after)}, the seventh is ${list[6][0]}`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/news-earlier-${w}.png`, fullPage: true });
    // asked for with the earlier ones (the button with JavaScript off): the same page
    await t.goto(THEME + 'dash-news-all.html');
    await m.evaluate(() => scrollTo(0, 0));
    await same(errors, `${w} earlier, drawn by the server`, m, t);
    if (await t.evaluate(() => document.querySelectorAll('.ann-more, #ann-more, #ann-earlier, .post[hidden]').length)) errors.push(`${w} with the earlier ones asked for, something is still hidden or the button is still there`);

    // ----- a link straight to one announcement -----
    await t.goto('about:blank'); await t.goto(THEME + 'dash-news.html#' + list[7][0]); await settle(t);
    let at = await t.evaluate(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [!e.hidden, Math.round(r.top) >= 0 && r.top < innerHeight, document.querySelectorAll('.post[hidden]').length]; }, list[7][0]);
    if (JSON.stringify(at) !== '[true,true,0]') errors.push(`${w} a link to the last announcement: showing ${at[0]}, on the screen ${at[1]}, ${at[2]} still hidden`);
    await t.goto('about:blank'); await t.goto(THEME + 'dash-news.html#' + list[2][0]); await settle(t);
    at = await t.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.top >= -1 && r.top < innerHeight, document.querySelectorAll('.post[hidden]').length, !!document.getElementById('ann-more')]; }, list[2][0]);
    if (JSON.stringify(at) !== '[true,2,true]') errors.push(`${w} a link to the third announcement: on the screen ${at[0]}, ${at[1]} hidden, button ${at[2]}`);
    // a link to something that is not an announcement changes nothing; following a link while on the page works too
    await t.goto('about:blank'); await t.goto(THEME + 'dash-news.html#ann-box'); await settle(t);
    if (await t.evaluate(() => document.querySelectorAll('.post[hidden]').length) !== 2) errors.push(`${w} a link to something else opened the earlier ones`);
    await t.evaluate(id => { location.hash = id; }, list[6][0]);
    await t.waitForFunction(() => !document.querySelectorAll('.post[hidden]').length);

    // ----- announcements the mock's sample does not have -----
    await t.goto(THEME + 'dash-news-odd.html'); await settle(t);
    await sideways(errors, `${w} odd announcements`, t);
    const odd = await t.evaluate(() => [...document.querySelectorAll('.post')].map(e => { const r = e.getBoundingClientRect(), a = e.querySelector('.post-foot a'), inner = [...e.querySelectorAll('h3, .post-text p, .post-foot a, .ann-imp, .m')].every(x => { const q = x.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; });
      return [e.querySelector('h3').textContent.slice(0, 22), inner, !!e.querySelector('.post-text'), a ? [a.textContent, a.getAttribute('href'), a.target, a.rel].join(' ') : '', e.querySelector('.ic').classList.contains('team') ? 'team' : e.querySelector('.ic').textContent].join(' | '); }));
    const wantOdd = ['Term 1 test dates, the | true | true | Open The Timetable /timetable/   | team', 'A word that is too lon | true | true | Open Course /courses/caps-11-life-sciences/step/', 'A button to another we | true | true | Open The Department Website https://example.org/forms _blank noopener noreferrer | team', 'A title alone | true | false |  | team'];
    odd.forEach((x, i) => { if (!x.startsWith(wantOdd[i])) errors.push(`${w} odd announcement ${i + 1}: ${x}`); });
    if (odd.length !== 4 || !/ \| L$/.test(odd[1])) errors.push(`${w} odd announcements: ${odd.length}, the course one ends "${odd[1] && odd[1].slice(-12)}"`);
    if (w === 1440 || w === 390 || w === 360) await t.screenshot({ path: `${out}/news-odd-${w}.png`, fullPage: true });
    await t.goto(THEME + 'dash-home-news-odd.html'); await settle(t);
    await sideways(errors, `${w} odd announcements on Home`, t);
    if (w === 1440 || w === 360) await t.screenshot({ path: `${out}/news-home-odd-${w}.png`, fullPage: true });
    // one announcement alone on Home takes the whole row
    await t.goto(THEME + 'dash-home-news-one.html'); await settle(t);
    const alone = await t.evaluate(() => { const p = document.querySelectorAll('#news .post'), r = p[0].getBoundingClientRect(), c = document.getElementById('news-list').getBoundingClientRect(); return [p.length, Math.round(r.width) === Math.round(c.width)]; });
    if (alone.join() !== '1,true') errors.push(`${w} one announcement on Home: ${alone}`);
    await sideways(errors, `${w} one announcement on Home`, t);

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // ----- nothing posted: the mock's own line -----
    const bare = await b.newContext({ viewport: { width: w, height: h } });
    bare.setDefaultTimeout(6000);
    await bare.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.announcements=[];' }); });
    const m0 = await bare.newPage(), t0 = await bare.newPage();
    await m0.goto(MOCK + 'announcements.html'); await t0.goto(THEME + 'dash-news-none.html');
    await m0.addStyleTag({ content: HIDE });
    await same(errors, `${w} no announcements`, m0, t0);
    await looks(errors, `${w} none`, m0, t0, ['.card.ann-none']);
    if (w === 390) await t0.screenshot({ path: `${out}/news-none-${w}.png`, fullPage: true });
    await bare.close();

    // ----- with JavaScript off: six show, and the button asks for the page again with the rest -----
    if (w === 1440 || w === 390) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const p = await plain.newPage();
      await p.goto(THEME + 'dash-news.html'); await p.waitForLoadState('networkidle');
      const shown = await p.locator('#ann-box .post:visible').count();
      const asked = [];
      p.on('request', r => { if (r.isNavigationRequest()) asked.push(r.url().replace(THEME, '/')); });
      await p.click('#ann-more'); await p.waitForLoadState('load').catch(() => {});
      if (shown !== 6 || asked.length !== 1 || !/^\/announcements\/\?earlier=1$/.test(asked[0]) || !new RegExp(`#${list[6][0]}$`).test(p.url())) errors.push(`${w} with JavaScript off: ${shown} showing, the button asked for ${JSON.stringify(asked)}, ending at ${p.url().replace(THEME, '/')}`);
      await plain.close();
    }
  }
  await b.close();
  console.log(`announcements: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
