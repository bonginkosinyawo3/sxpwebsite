// Compares the theme's dashboard pages (WordPress stand-in, port 8771) with the mock's dashboard.html and
// courses.html (port 8765): the side menu, the top bar, the course cards and the phone's tab bar, box by box
// and word by word, at five screen sizes. The theme's pages are drawn for the mock's own sample learner
// (render-dash.js), so the same courses and progress show on both.
// Both show the mock's moment (Tuesday 9 February 2027, 14:10), with the next live lesson and the week's list
// from the mock's timetable (other moments, and Class Details, are in compare-live.js). The mock is given no
// class plans for this, since they are not built yet. The tour that "Show Me Around" starts is in compare-tour.js.
// Then what the mock cannot show: links to pages that are not built yet are switched off, the account menu
// and "More" open and close, a learner with no courses (and so no live lessons), and courses in every state.
// What each kind of visitor gets is checked in dash-cases.js.
// Usage: node compare-dash.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const OFF = [];

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// Every visible box under `roots`, with its place.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script'))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'active' || !e.closest('.more-list')).join('.') : '';
    return [e.tagName.toLowerCase() + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
// the words a visitor can see under `roots`, in page order (the mock keeps a parent's menu in the page, hidden)
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style') && e.getClientRects().length) seen.push(t);
    }
  }
  return seen.join(' ');
}, roots);
function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 5) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 5) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(errors, label, m, t, roots) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
// how a few things look, to compare between the two: colours, type and the course square
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius].join(' '); }), sel);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    // the mock with no class plans (not built yet) and its announcements as the live site can post them (dash-data.js); its bar-design picker is hidden below
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.timetable.forEach(function(s){delete s.plan;});' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const phone = w <= 900;

    for (const [name, mockPage, themePage] of [['home', 'dashboard.html?notour', 'dash-home.html'], ['courses', 'courses.html', 'dash-courses.html'], ['topics', 'topics.html?subject=Mathematics', 'dash-topics.html']]) {
      await m.goto(MOCK + mockPage); await t.goto(THEME + themePage);
      await same(errors, `${w} ${name}`, m, t, '.app,.tabbar');
      await t.screenshot({ path: `${out}/dash-${name}-${w}.png`, fullPage: true });
      // the same type and colours where it matters: headings, the cards, the bar, the buttons, the open menu link
      for (const sel of ['.topbar h1', '.sec-head h2', '.course h3', '.course h3 a', '.course .cv', '.course .cv img', '.course .ic', '.course .bar i', '.course .foot span', '.course .fact', '.course .btn', '.topics-top p', '.tl-back', '.side nav a.active', '.tabbar a.active', '.side nav a .count', '.avatar'].concat(name === 'home' ? ['.tour-link', '.tour-link span', '#news .sec-head a', '.card.post', '.post .ic', '.post h3', '.post .m', '.post-text p', '.post .resources a', '.post .resources .ft', '.next', '.next h2', '.next p', '.next .btn', '.lesson .when b', '.lesson h3', '.lesson p', '.lesson .details', '.lesson .btn'] : ['.course .fact b'])) {
        const a = await look(m, sel), c = await look(t, sel);
        if (JSON.stringify(a) !== JSON.stringify(c)) errors.push(`${w} ${name} the look of ${sel} differs: mock ${JSON.stringify(a[0])} | theme ${JSON.stringify(c[0])}`);
      }
      // links to pages that are not built yet: switched off, greyed, and not to be followed
      const off = await t.evaluate(() => [...document.querySelectorAll('[aria-disabled="true"]:not(.next .btn):not(.lesson .btn)')].filter(e => e.getClientRects().length).map(e => [e.dataset.key || e.textContent.trim(), e.hasAttribute('href'), getComputedStyle(e).pointerEvents, getComputedStyle(e).color]));
      const offKeys = off.map(x => x[0]).filter(k => OFF.includes(k));
      const expected = phone ? [] : OFF;
      if (offKeys.join() !== expected.join()) errors.push(`${w} ${name} switched off in the menu: ${offKeys}, expected ${expected}`);
      if (off.some(x => x[1] || x[2] !== 'none' || x[3] !== 'rgb(154, 163, 184)')) errors.push(`${w} ${name} a switched-off link can be followed or does not look switched off: ${JSON.stringify(off.filter(x => x[1] || x[2] !== 'none' || x[3] !== 'rgb(154, 163, 184)'))}`);

      // the account menu under the profile circle
      await m.click('.avatar'); await t.click('.avatar');
      await same(errors, `${w} ${name} account menu`, m, t, '.acct-menu');
      const menu = await t.evaluate(() => [...document.querySelectorAll('.acct-menu a')].map(a => [a.textContent.trim(), a.getAttribute('href') || '', a.getAttribute('aria-disabled') || '']));
      if (JSON.stringify(menu) !== JSON.stringify([['Account Settings', '/account-settings/', ''], ['Subscription', '/account-settings/?tab=subscription', ''], ['Log Out', '/wp-login.php?action=logout&redirect_to=%2F&_wpnonce=shim', '']])) errors.push(`${w} ${name} the account menu holds ${JSON.stringify(menu)}`);
      if (name === 'home' && (w === 1440 || w === 390)) await t.screenshot({ path: `${out}/dash-account-${w}.png` });
      await t.keyboard.press('Escape'); await m.keyboard.press('Escape');
      if (await t.evaluate(() => !document.querySelector('.acct-menu').hidden || document.querySelector('.avatar').getAttribute('aria-expanded') !== 'false')) errors.push(`${w} ${name} Escape does not close the account menu`);
      await t.click('.avatar'); await t.mouse.click(5, h - 200);
      if (await t.evaluate(() => !document.querySelector('.acct-menu').hidden)) errors.push(`${w} ${name} a click beside the account menu does not close it`);

      // the side menu on a laptop, the tab bar and "More" on a phone
      const shown = await t.evaluate(() => [getComputedStyle(document.querySelector('.side')).display !== 'none', getComputedStyle(document.querySelector('.tabbar')).display !== 'none']);
      if (shown.join() !== (phone ? 'false,true' : 'true,false')) errors.push(`${w} ${name} side menu shown ${shown[0]}, tab bar shown ${shown[1]}`);
      if (phone) {
        await m.click('.tabbar [data-more]'); await t.click('.tabbar [data-more]');
        await same(errors, `${w} ${name} more`, m, t, '.more-sheet');
        // the number of new announcements shows in More as well, as in the mock
        const badge = [await look(m, '.more-list a .count'), await look(t, '.more-list a .count'), await t.evaluate(() => [...document.querySelectorAll('.more-list a .count')].map(e => e.textContent + ' ' + e.getAttribute('aria-label')).join())];
        if (badge[0].length !== 1 || JSON.stringify(badge[0]) !== JSON.stringify(badge[1]) || badge[2] !== '3 3 new') errors.push(`${w} ${name} the number in More: ${JSON.stringify(badge)}`);
        const more = await t.evaluate(() => [...document.querySelectorAll('.more-sheet a')].map(a => a.dataset.key + (a.getAttribute('aria-disabled') ? ' off' : '')));
        if (more.join() !== 'announcements,assessments,resources,help,logout') errors.push(`${w} ${name} More holds ${more}`);
        if (name === 'home' && w === 390) await t.screenshot({ path: `${out}/dash-more-${w}.png` });
        await t.keyboard.press('Escape'); await m.keyboard.press('Escape');
        if (await t.evaluate(() => !document.querySelector('.more-sheet').hidden || document.body.style.overflow === 'hidden')) errors.push(`${w} ${name} Escape does not close More`);
        await t.click('.tabbar [data-more]'); await t.click('.more-sheet .sheet-close');
        if (await t.evaluate(() => !document.querySelector('.more-sheet').hidden)) errors.push(`${w} ${name} the cross does not close More`);
      }
    }

    // a learner with no courses yet, and courses in every state: nothing sticks out, and the pictures are kept to look at
    for (const page of ['dash-home-none.html', 'dash-courses-none.html', 'dash-home-odd.html', 'dash-courses-odd.html']) {
      await t.goto(THEME + page); await settle(t);
      const label = `${w} ${page.replace('.html', '')}`;
      const wide = await t.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.content *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length]);
      if (wide[0] > 0 || wide[1]) errors.push(`${label} scrolls sideways by ${wide[0]}px, ${wide[1]} boxes stick out`);
      if (/none/.test(page)) {
        const line = await t.evaluate(() => { const e = document.querySelector('.courses .card.empty'); return e ? [e.textContent.trim(), Math.round(e.getBoundingClientRect().width), Math.round(e.parentElement.getBoundingClientRect().width)] : null; });
        if (!line || line[0] !== 'Your courses will show here once your package is active.') errors.push(`${label} the line for no courses: ${JSON.stringify(line)}`);
      } else {
        const cards = await t.evaluate(() => [...document.querySelectorAll('.course')].map(c => { const b = c.querySelector('.btn'), s = getComputedStyle(b); return [c.querySelector('h3').textContent, c.querySelector('.foot span').textContent, b.getAttribute('aria-disabled') || '', s.pointerEvents, c.querySelectorAll('.bar').length, Math.round(c.querySelector('.cv img').getBoundingClientRect().height), (i => { const r = i.getBoundingClientRect(), st = getComputedStyle(i); return [i.naturalWidth, st.filter, st.mixBlendMode, Math.abs(r.width / r.height - 16 / 9) < 0.02].join(' '); })(c.querySelector('.cv img'))]; }));
        // a card has its picture and no progress (owner, 26 Dec); a course with no steps says so and its button is off.
        // The picture is the course's own banner (owner, 26 Dec): loaded, shown whole at 16 to 9, and not washed.
        if (cards.length !== 4 || cards[1][1] !== 'No lessons yet' || cards[1][2] !== 'true' || cards[1][3] !== 'none' || cards.some(c => c[4] !== 0 || c[5] < 100 || c[6] !== '1200 none normal true') || cards[0][1] !== '1 topic') errors.push(`${label} the cards: ${JSON.stringify(cards)}`);
      }
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/${page.replace('.html', '')}-${w}.png`, fullPage: true });
    }
    if (quiet.length) errors.push(`${w} the theme's pages wrote to the console: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  console.log('dashboard errors', JSON.stringify(errors, null, 1));
  process.exit(errors.length ? 1 : 0);
})();
