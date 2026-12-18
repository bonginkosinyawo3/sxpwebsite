// Compares a parent's dashboard pages (WordPress stand-in, port 8771) with the mock's, with the mock set to its parent
// (port 8765): Home (parent.html), Courses, a course page, Timetable, Announcements, Assessments, Resources and Help,
// box by box and word by word, at five screen sizes. The theme's pages are drawn for the mock's sample parent, Nomsa
// Nkosi, linked to the mock's sample learner (render-dash.js), at the mock's moment (Tuesday 9 February 2027, 14:10).
// Taken off the mock, as a parent never gets them on the live site: the Join buttons and the line about when joining
// opens, on Upcoming Live Lessons and in a course page's live box (the mock's own parent Home has neither).
// Hidden on the mock, as this sample family has no package on the stand-in's site: the Subscription part of Home and
// the payment notice above it. Home with a package, and the Subscription page itself, are compared in compare-sub.js.
// What the live site does differently on purpose (Proposed, in site/README.md, To settle):
//   - a parent never gets a Join button or the Teams link, on Home, in Class Details or on a course page;
//   - an Assessments row's button for a parent is switched off (the mock opens the quiz or assignment to look at).
// Then what the mock cannot show: Home as joining opens and during a lesson, and a parent with no learner linked yet.
// Who gets which page, and what each holds, is checked in parent-cases.js.
// Usage: node compare-parent.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar';
// the mock's own tools; the payment notice and Home's Subscription part (see above); and class plans, not built yet
const HIDE = '.mock-tools,#pay-notice,.sec:has(#sub-sum),.sheet .posted{display:none!important}';
// what a parent never gets (see above), taken off the mock's page
const NO_JOIN = () => document.querySelectorAll('.live > div > span, .live > .btn, .lesson .btn').forEach(e => e.remove());
const TEAMS = /teams\.microsoft\.com/;

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// Every visible box under `roots`, with its place. A button is a button whether it is a link or not (the mock's
// Previous and Next on a course page are buttons, the live site's are links), and a recording's player is one box.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script') && !(e.closest('.player') && !e.matches('.player')))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'active' || !e.closest('.more-list')).join('.') : '';
    return [(e.matches('.btn') ? 'btn' : e.tagName.toLowerCase()) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
// the words a visitor can see under `roots`, in page order
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, .player') && e.getClientRects().length) seen.push(t);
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
async function same(errors, label, m, t, roots = ROOTS) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius].join(' '); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (JSON.stringify(a) !== JSON.stringify(c)) errors.push(`${label} the look of ${sel} differs: mock ${JSON.stringify(a[0])} | theme ${JSON.stringify(c[0])} (${a.length} against ${c.length})`);
  }
}
// the menu as a visitor finds it: the keys of the side menu's links, or the tab bar's, and which are switched off
const menu = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(a => a.getClientRects().length).map(a => a.textContent.trim() + (a.getAttribute('aria-disabled') === 'true' ? ' off' : '')).join(', '), sel);

// mockPage, themePage, what to hide on top, the extra looks to compare
const PAGES = [
  ['home', 'parent.html', 'parent-home.html', ['.topbar .sub', '.next', '.next .btn', '.card.post', '.course .btn']],
  ['courses', 'courses.html', 'parent-courses.html', ['.course h3', '.course .btn']],
  ['lesson', 'course.html?subject=Life%20Sciences&l=6', 'parent-lesson-text.html', ['.crumbs a', '.lesson-nav .btn']],
  ['lesson-video', 'course.html?subject=Life%20Sciences&l=5', 'parent-lesson-video.html', ['.live', '.live b']],
  ['live', 'live.html', 'parent-live.html', ['.lesson', '.lesson h3']],
  ['timetable', 'timetable.html', 'parent-timetable.html', ['.tt-note', '.tt-day b']],
  ['assessments', 'assessments.html', 'parent-assess.html', ['.as-row h3', '.as-row p']],
  ['resources', 'resources.html', 'parent-res.html', ['.res-note']],
  ['help', 'help.html', 'parent-help.html', ['.fold summary']],
  // last: opening the mock's Announcements marks its announcements read, which takes the number off the menu
  ['news', 'announcements.html', 'parent-news.html', ['.card.post', '.post h3']],
];
// The questions on the mock's Help page for a parent, in its order. The live site leaves out the three about the
// Subscription page while the family has no package on the website, as here (with one: billing-cases.js).
const asked = p => p.evaluate(() => [...document.querySelectorAll('#faq .fold summary span')].filter(e => e.getClientRects().length).map(e => e.textContent));
const HELP_BUILT = ["How do I see how Thabo is doing?", 'How do I change my details or my password?'];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const phone = w <= 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    // the mock as its parent, with no class plans (not built yet) and its announcements as the live site can post them
    await ctx.addInitScript(() => { try { localStorage.setItem('sxp-role', 'parent'); } catch (e) {} });
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.timetable.forEach(function(s){delete s.plan;});' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));

    // first, while the mock's announcements are still new: Class Details on Home: the same sheet, with no Join and no link; Escape closes it
    await m.goto(MOCK + 'parent.html'); await t.goto(THEME + 'parent-home.html');
    await m.addStyleTag({ content: HIDE }); await settle(m); await settle(t);
    await m.click('.next .btn'); await t.click('.next .btn');
    await same(errors, `${w} class details`, m, t, '.sheet,.sheet-bg');
    await looks(errors, `${w} class details`, m, t, ['.sheet', '.sheet-head h2', '.sheet-head .when', '.sheet .topic', '.sheet-close']);
    if (await t.evaluate(() => document.querySelectorAll('#class-sheet .sheet-foot, #class-sheet .btn').length)) errors.push(`${w} Class Details holds a button for a parent`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/parent-class-details-${w}.png` });
    await t.keyboard.press('Escape'); await m.keyboard.press('Escape');
    if (await t.evaluate(() => !document.getElementById('class-sheet').hidden)) errors.push(`${w} Escape does not close Class Details`);

    // the account menu, and on a phone More: the mock's, item for item
    await m.click('.avatar'); await t.click('.avatar');
    await same(errors, `${w} account menu`, m, t, '.acct-menu');
    await t.keyboard.press('Escape'); await m.keyboard.press('Escape');
    const side = await menu(t, phone ? '.tabbar a' : '.side nav a, .side-foot a');
    const SIDE = phone ? 'Home, Courses, Timetable, Subscription, More' : 'Home, Courses, Timetable, Announcements2, Assessments, Resources, Subscription, Help, Log Out';
    if (side !== SIDE) errors.push(`${w} the menu: ${side}`);
    if (phone) {
      await m.click('.tabbar [data-more]'); await t.click('.tabbar [data-more]');
      await same(errors, `${w} more`, m, t, '.more-sheet');
      const more = await menu(t, '.more-sheet a');
      if (more !== 'Announcements2, Assessments, Resources, Help, Log Out') errors.push(`${w} More holds ${more}`);
      await t.keyboard.press('Escape');
    }

    for (const [name, mockPage, themePage, sels] of PAGES) {
      await m.goto(MOCK + mockPage); await t.goto(THEME + themePage);
      await m.addStyleTag({ content: HIDE });
      if (name === 'help') {
        await settle(m); await settle(t);
        const mine = await asked(t), all = await asked(m);
        if (mine.join('|') !== HELP_BUILT.join('|')) errors.push(`${w} help the questions shown: ${JSON.stringify(mine)}`);
        if (all.filter(q => mine.includes(q)).join('|') !== mine.join('|')) errors.push(`${w} help the questions are not the mock's, in its order: ${JSON.stringify(mine)} of ${JSON.stringify(all)}`);
        await m.evaluate(keep => document.querySelectorAll('#faq .fold').forEach(f => { if (!keep.includes(f.querySelector('summary span').textContent)) f.remove(); }), mine);
      }
      await settle(m); await m.evaluate(NO_JOIN);
      await same(errors, `${w} ${name}`, m, t);
      await looks(errors, `${w} ${name}`, m, t, ['.topbar h1', '.sec-head h2', phone ? '.tabbar a.active' : '.side nav a.active'].concat(sels));
      await t.screenshot({ path: `${out}/parent-${name}-${w}.png`, fullPage: true });
      const role = await t.evaluate(() => document.body.dataset.role);
      if (role !== 'parent') errors.push(`${w} ${name} the page's role is ${role}`);
    }
    // Assessments: a parent's View opens our own page for the quiz or assignment, to look at (17 Dec)
    await t.goto(THEME + 'parent-assess.html'); await settle(t);
    const views = await t.evaluate(() => [...document.querySelectorAll('.as-row .btn')].filter(e => e.getClientRects().length).map(e => [e.textContent.trim(), e.getAttribute('aria-disabled'), /^\/assessment\/\?id=\d+&from=assessments$/.test(e.getAttribute('href') || ''), getComputedStyle(e).pointerEvents]));
    if (!views.length || views.some(v => JSON.stringify(v) !== JSON.stringify(['View', null, true, 'auto']))) errors.push(`${w} Assessments' buttons for a parent: ${JSON.stringify(views)}`);

    // what the mock cannot show: Home as joining opens and during a lesson (no Join, no Teams link, Class Details with
    // no button), Upcoming Live Lessons as joining opens, and a parent whose account is not linked to a learner yet
    for (const [page, line] of [['parent-home-open.html', "Thabo's next live lesson is today, 18:00 to 19:30"], ['parent-home-now.html', "Thabo's live lesson is on now, until 19:30"], ['parent-live-open.html', ''], ['parent-home-none.html', '']]) {
      await t.goto(THEME + page); await settle(t);
      const label = `${w} ${page.replace('.html', '')}`;
      const got = await t.evaluate(() => [document.documentElement.outerHTML, document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.content *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length,
        [...document.querySelectorAll('.content .btn')].filter(e => e.getClientRects().length).map(e => e.textContent.trim()), (document.querySelector('.next p') || {}).textContent || '', (document.querySelector('.courses .card.empty') || {}).textContent || '']);
      if (TEAMS.test(got[0])) errors.push(`${label} holds the Teams link`);
      if (got[1] > 0 || got[2]) errors.push(`${label} scrolls sideways by ${got[1]}px, ${got[2]} boxes stick out`);
      if (got[3].some(x => x !== 'Class Details' && x !== 'View Course')) errors.push(`${label} the buttons: ${got[3]}`);
      if (line && got[4].trim() !== line) errors.push(`${label} the next lesson's line: ${got[4]}`);
      if (page === 'parent-home-none.html' && (got[5].trim() !== "Your child's courses will show here once we have linked your account to theirs." || got[3].length)) errors.push(`${label}: ${JSON.stringify([got[5], got[3]])}`);
      if (page !== 'parent-live-open.html' && line) {
        await t.click('.next .btn');
        if (await t.evaluate(() => document.getElementById('class-sheet').hidden || document.querySelectorAll('#class-sheet .btn, #class-sheet a').length)) errors.push(`${label} Class Details does not open, or holds a button or link`);
        await t.keyboard.press('Escape');
      }
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/${page.replace('.html', '')}-${w}.png`, fullPage: true });
    }
    if (quiet.length) errors.push(`${w} the theme's pages wrote to the console: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  console.log('parent errors', JSON.stringify(errors, null, 1));
  process.exit(errors.length ? 1 : 0);
})();
