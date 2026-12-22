// Compares the live lesson parts of the theme's dashboard (WordPress stand-in, port 8771) with the mock's (port 8765),
// box by box and word by word, at five screen sizes and at three moments of the mock's Tuesday 9 February 2027:
// 14:10 (hours before the lesson), 17:50 (joining is open) and 18:30 (the lesson is on). At each: Upcoming Live
// Lessons with Class Details open, and from 17:50 also Home, My Courses and a lesson with a recording.
// The theme's pages are drawn from the mock's timetable (render-dash.js). The mock's clock is moved to each moment,
// and its sample class plans (topic, outline, materials) are taken out, since tutors cannot post them yet.
// Then what the mock cannot show: Join On Teams as a real link in a new tab, Class Details by keyboard, the words
// counting down, the page asked for again when something changes (and not while offline), Class Details open again
// afterwards, a lesson with no link saved, no lessons, and the pages with JavaScript off.
// What each page says at which minute, and who gets the link, is checked in live-cases.js.
// Usage: node compare-live.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar,.sheet,.sheet-bg';
const MOMENTS = [['', 14, 10], ['-open', 17, 50], ['-now', 18, 30]];

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,template') && !(e.closest('.player') && !e.matches('.player')))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'active' || !e.closest('.more-list')).join('.') : '';
    return [(e.matches('.btn') ? 'btn' : e.tagName.toLowerCase()) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript, template, .player') && e.getClientRects().length) seen.push(t);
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
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage.slice(0, 60), s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.opacity, s.pointerEvents].join(' '); }), sel);
async function sameLook(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
const TEAMS = /^https:\/\/teams\.microsoft\.com\/l\/meetup-join\//;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const phone = w <= 900;
    for (const [name, hour, minute] of MOMENTS) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      ctx.setDefaultTimeout(6000);
      // the mock at this moment, with no class plans and no announcements; Teams itself is not ours to load in a check
      await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + `\n;SXP.now=new Date(2027,1,9,${hour},${minute});SXP.timetable.forEach(function(s){delete s.plan;});${NEWS_AS_BUILT}` }); });
      await ctx.route(/teams\.microsoft\.com|youtube|vimeo|sharepoint|\.mp4/, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>elsewhere</title>' }));
      // The theme tells the site in the background when a learner presses Join (the plugin's inc/joined.php). The
      // pages here are plain files with no WordPress behind them, so the note is caught here and looked at.
      const noted = [];
      await ctx.route(/\/wp-admin\/admin-ajax\.php/, route => { noted.push(route.request().postData() || ''); return route.fulfill({ status: 200, contentType: 'text/plain', body: '1' }); });
      const m = await ctx.newPage(), t = await ctx.newPage();
      const quiet = [];
      t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
      t.on('pageerror', x => quiet.push(String(x)));
      const at = `${w} ${hour}:${minute}`;
      const HIDE = '.tour-link.full,.mock-tools,.sheet .posted{display:none!important}';

      // ----- Upcoming Live Lessons -----
      await m.goto(MOCK + 'live.html'); await t.goto(`${THEME}dash-live${name}.html`);
      await m.addStyleTag({ content: HIDE });
      await same(errors, `${at} live`, m, t);
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live${name}-${w}.png`, fullPage: true });
      await sameLook(errors, `${at} live`, m, t, ['.topbar h1', '.tour-link', '.sec-head h2', '.sec-head .date', '.lesson .when b', '.lesson .when span', '.lesson h3', '.lesson p', '.lesson .details', '.lesson .btn', phone ? '.tabbar a.active' : '.side nav a.active']);
      const marked = await t.evaluate(phone => [...document.querySelectorAll(phone ? '.tabbar a.active' : '.side nav a.active')].map(a => `${a.dataset.key} ${a.getAttribute('href')}`).join(), phone);
      if (marked !== 'live /live-lessons/') errors.push(`${at} the menu marks "${marked}"`);

      // Class Details of the first lesson: a tap on the row, the cross, a tap beside it, Escape
      await m.click('.lesson >> nth=0', { position: { x: 30, y: 20 } }); await t.click('.lesson >> nth=0', { position: { x: 30, y: 20 } });
      await same(errors, `${at} class details`, m, t);
      await sameLook(errors, `${at} class details`, m, t, ['.sheet', '.sheet-head h2', '.sheet-head .when', '.sheet-head .ic', '.sheet .topic', '.sheet-foot .status', '.sheet-foot .btn', '.sheet-close'].concat(name === '-now' ? ['.live-chip'] : []));
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live-class${name}-${w}.png` });
      const open = await t.evaluate(() => [document.getElementById('class-sheet').hidden, document.activeElement.id, document.body.style.overflow, document.getElementById('class-title').textContent, document.querySelectorAll('#class-title').length]);
      if (JSON.stringify(open) !== JSON.stringify([false, 'class-close', 'hidden', 'CAPS Grade 11 Life Sciences', 1])) errors.push(`${at} Class Details open: ${JSON.stringify(open)}`);
      await t.click('#class-close');
      const shut = await t.evaluate(() => [document.getElementById('class-sheet').hidden, document.getElementById('class-bg').hidden, document.body.style.overflow, document.activeElement.className, document.activeElement.dataset.i]);
      if (JSON.stringify(shut) !== JSON.stringify([true, true, '', 'lesson', '0'])) errors.push(`${at} after the cross: ${JSON.stringify(shut)}`);
      await t.keyboard.press('Enter');
      if (await t.evaluate(() => document.getElementById('class-sheet').hidden)) errors.push(`${at} Enter on a row does not open Class Details`);
      await t.keyboard.press('Escape');
      if (await t.evaluate(() => !document.getElementById('class-sheet').hidden)) errors.push(`${at} Escape does not close Class Details`);
      await t.focus('.lesson >> nth=1'); await t.keyboard.press('Space');
      const second = await t.evaluate(() => [document.getElementById('class-sheet').hidden, document.getElementById('class-title').textContent, scrollY]);
      if (second[0] || second[1] !== 'CAPS Grade 11 Mathematics' || second[2] !== 0) errors.push(`${at} Space on the second row: ${JSON.stringify(second)}`);
      await t.mouse.click(8, 8);
      if (await t.evaluate(() => !document.getElementById('class-sheet').hidden)) errors.push(`${at} a tap beside Class Details does not close it`);
      await m.keyboard.press('Escape');

      // the Join buttons: a real link to Teams in a new tab once joining is open, and not before
      const joins = await t.evaluate(() => [...document.querySelectorAll('.lesson .btn')].map(a => [a.textContent, a.getAttribute('href') || '', a.target, a.rel, a.getAttribute('aria-disabled') || '']));
      const live = joins.filter(j => j[1]);
      if (name === '') { if (live.length || joins.some(j => j[0] !== 'Join' || j[4] !== 'true')) errors.push(`${at} a Join button works before joining opens: ${JSON.stringify(joins.slice(0, 2))}`); if (noted.length) errors.push(`${at} the site was told of a Join before joining opens`); }
      else {
        if (live.length !== 1 || !TEAMS.test(joins[0][1]) || joins[0][0] !== 'Join On Teams' || joins[0][2] !== '_blank' || joins[0][3] !== 'noopener noreferrer' || joins[0][4]) errors.push(`${at} the Join buttons: ${JSON.stringify(joins.slice(0, 2))}`);
        const [tab] = await Promise.all([ctx.waitForEvent('page'), t.click('.lesson .btn.soon')]);
        await tab.waitForLoadState();
        if (!TEAMS.test(tab.url())) errors.push(`${at} Join On Teams opened ${tab.url()}`);
        await tab.close();
        if (await t.evaluate(() => !document.getElementById('class-sheet').hidden)) errors.push(`${at} Join On Teams also opened Class Details`);
        // and from Class Details
        await t.click('.lesson >> nth=0', { position: { x: 30, y: 20 } });
        const [tab2] = await Promise.all([ctx.waitForEvent('page'), t.click('.sheet-foot .btn')]);
        if (!TEAMS.test(tab2.url()) && !TEAMS.test(await tab2.evaluate(() => location.href).catch(() => ''))) { await tab2.waitForLoadState(); if (!TEAMS.test(tab2.url())) errors.push(`${at} Join On Teams in Class Details opened ${tab2.url()}`); }
        await tab2.close(); await t.keyboard.press('Escape');
        // each press told the site once: which lesson, with the page's code
        await t.waitForTimeout(200);
        if (noted.length !== 2 || !noted.every(b => /name="action"\s+sxp_joined/.test(b) && /name="lesson"\s+[a-z0-9-]+@\d+/.test(b) && /name="code"\s+\w+/.test(b))) errors.push(`${at} the notes of who pressed Join: ${noted.length}, ${JSON.stringify(noted.map(b => b.replace(/\s+/g, ' ').slice(0, 200)))}`);
      }

      // ----- Home, My Courses and a lesson with a recording at this moment (14:10 is in compare-dash.js and compare-course.js) -----
      if (name) {
        await m.goto(MOCK + 'dashboard.html?notour'); await t.goto(`${THEME}dash-home${name}.html`);
        await m.addStyleTag({ content: HIDE });
        await same(errors, `${at} home`, m, t);
        await sameLook(errors, `${at} home`, m, t, ['.next', '.next h2', '.next p', '.next .btn', '.lesson .when span', '.lesson p', '.lesson .btn']);
        if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live-home${name}-${w}.png`, fullPage: true });
        const box = await t.evaluate(() => { const a = document.querySelector('.next .btn'); return [a.getAttribute('href') || '', a.target, a.title, a.getAttribute('aria-disabled') || '']; });
        if (!TEAMS.test(box[0]) || box[1] !== '_blank' || box[2] !== 'Opens in Microsoft Teams' || box[3]) errors.push(`${at} the button in Home's box: ${JSON.stringify(box)}`);
        await m.click('.lesson >> nth=0', { position: { x: 30, y: 20 } }); await t.click('.lesson >> nth=0', { position: { x: 30, y: 20 } });
        await same(errors, `${at} home class details`, m, t);
        await t.keyboard.press('Escape'); await m.keyboard.press('Escape');

        await m.goto(MOCK + 'courses.html'); await t.goto(`${THEME}dash-courses${name}.html`);
        await m.addStyleTag({ content: HIDE });
        await same(errors, `${at} courses`, m, t);
        await sameLook(errors, `${at} courses`, m, t, ['.course .fact', '.course .fact b']);

        await m.goto(`${MOCK}course.html?subject=Life%20Sciences&l=5`); await t.goto(`${THEME}dash-lesson-video${name}.html`);
        await m.addStyleTag({ content: HIDE });
        await same(errors, `${at} lesson`, m, t, '.app,.menu-bg,.side,.tabbar');
        await sameLook(errors, `${at} lesson`, m, t, ['.lesson-main .live', '.lesson-main .live b', '.lesson-main .live span', '.lesson-main .live .btn']);
        if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live-lesson${name}-${w}.png` });
        const under = await t.evaluate(() => { const a = document.querySelector('.lesson-main .live .btn'); return [a.textContent, a.getAttribute('href') || '', a.target]; });
        if (under[0] !== 'Join On Teams' || !TEAMS.test(under[1]) || under[2] !== '_blank') errors.push(`${at} the button under the recording: ${JSON.stringify(under)}`);
      }
      if (quiet.length) errors.push(`${at} the theme's pages wrote to the console: ${quiet.slice(0, 3).join(' | ')}`);
      await ctx.close();
    }

    // ----- what the mock cannot show -----
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    await ctx.route(/teams\.microsoft\.com|youtube|vimeo|sharepoint|\.mp4/, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>elsewhere</title>' }));
    const t = await ctx.newPage();
    const quiet = [];
    t.on('pageerror', x => quiet.push(String(x)));
    await t.clock.install({ time: new Date('2027-02-09T12:10:00Z') });   // 14:10 in South Africa; the page counts by its own clock all the same
    const text = sel => t.evaluate(sel => [...document.querySelectorAll(sel)].map(e => e.textContent.replace(/\s+/g, ' ').trim()), sel);

    // the words count down: nothing changes at the first count (the server and the browser count alike), then a minute at a time
    await t.goto(THEME + 'dash-home.html'); await settle(t);
    const first = await text('.next p, .lesson p');
    await t.clock.runFor(5500);
    const again = await text('.next p, .lesson p');
    if (JSON.stringify(first) !== JSON.stringify(again)) errors.push(`${w} the first count changed the words: ${JSON.stringify(first.filter((x, i) => x !== again[i]))} to ${JSON.stringify(again.filter((x, i) => x !== first[i]))}`);
    await t.clock.runFor(60000);
    const later = await text('.next p, .lesson p');
    if (later[0] !== 'Your next live lesson is today, 18:00 to 19:30Start joining from 17:45, in 3 h 34 min' || later[1] !== '18:00 to 19:30, in 4 hours') errors.push(`${w} a minute later: ${JSON.stringify(later.slice(0, 2))}`);
    await t.clock.runFor(34 * 60000);
    const hour = await text('.next p, .lesson p');
    if (hour[0] !== 'Your next live lesson is today, 18:00 to 19:30Start joining from 17:45, in 3 h' || hour[1] !== '18:00 to 19:30, in 3 hours') errors.push(`${w} 35 minutes later: ${JSON.stringify(hour.slice(0, 2))}`);
    if (await t.evaluate(() => document.querySelector('.next p br') === null || document.querySelectorAll('.next p').length !== 1)) errors.push(`${w} counting broke the two lines of Home's box`);
    // in Class Details too
    await t.click('.lesson >> nth=0', { position: { x: 30, y: 20 } });
    const status = await text('.sheet-foot .status');
    if (status[0] !== 'Start joining from 17:45, in 3 h') errors.push(`${w} Class Details opened 35 minutes later says "${status[0]}"`);
    await t.clock.runFor(60000);
    if ((await text('.sheet-foot .status'))[0] !== 'Start joining from 17:45, in 2 h 59 min') errors.push(`${w} Class Details does not count down while open`);
    await t.keyboard.press('Escape');
    // the same on every page drawn at another moment: the first count leaves each word as the server wrote it
    for (const page of ['dash-home-open.html', 'dash-home-now.html', 'dash-live.html', 'dash-lesson-video.html', 'dash-home-soon.html', 'dash-home-nolink.html']) {
      await t.goto(THEME + page); await settle(t);
      const sel = '.next p, .lesson p, .lesson-main .live span';
      const before = await text(sel); await t.clock.runFor(5500); const after = await text(sel);
      if (!before.length || JSON.stringify(before) !== JSON.stringify(after)) errors.push(`${w} ${page} the first count changed the words: ${JSON.stringify(before.filter((x, i) => x !== after[i]))} to ${JSON.stringify(after.filter((x, i) => x !== before[i]))}`);
    }

    // the page is asked for again when joining opens (here in a minute), with Class Details open again afterwards
    await t.goto(THEME + 'dash-home-soon.html'); await settle(t);
    await t.click('.lesson >> nth=1', { position: { x: 30, y: 20 } });
    let loads = 0; t.on('load', () => loads++);
    await t.clock.runFor(50000);
    if (loads) errors.push(`${w} the page was asked for again before anything changed`);
    if ((await text('.next p'))[0] !== 'Your next live lesson is today, 18:00 to 19:30Start joining from 17:45, in 0 min') errors.push(`${w} ten seconds before joining opens: "${(await text('.next p'))[0]}"`);
    await Promise.all([t.waitForEvent('load'), t.clock.runFor(11000)]);
    await settle(t);
    const back = await t.evaluate(() => [document.getElementById('class-sheet').hidden, document.getElementById('class-title')?.textContent, document.activeElement.id]);
    if (JSON.stringify(back) !== JSON.stringify([false, 'CAPS Grade 11 Mathematics', 'class-close'])) errors.push(`${w} after the page was asked for again, Class Details: ${JSON.stringify(back)}`);
    await t.keyboard.press('Escape');
    // closed, it stays closed the next time
    await Promise.all([t.waitForEvent('load'), t.clock.runFor(61000)]);
    await settle(t);
    if (await t.evaluate(() => !document.getElementById('class-sheet').hidden)) errors.push(`${w} Class Details opened by itself after it was closed`);
    // not while the device is offline; as soon as it is back
    loads = 0;
    await ctx.setOffline(true);
    await t.clock.runFor(120000);
    if (loads || await t.evaluate(() => !document.querySelector('.next'))) errors.push(`${w} the page was asked for again while offline`);
    const fresh = t.waitForEvent('load');
    await ctx.setOffline(false);
    await t.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {});   // the browser may have said so already
    await fresh;
    await settle(t);

    // joining is open and no link is saved yet: a plain line, the buttons switched off, and the page asked for again each minute
    await t.goto(THEME + 'dash-home-nolink.html'); await settle(t);
    const wait = await t.evaluate(() => { const a = document.querySelector('.next .btn'), r = document.querySelector('.lesson .btn'); return [document.querySelector('.next p').innerText.replace(/\n/g, ' | '), a.getAttribute('aria-disabled'), a.hasAttribute('href'), getComputedStyle(a).pointerEvents, r.textContent, r.className, getComputedStyle(r).backgroundColor]; });
    if (JSON.stringify(wait) !== JSON.stringify(['Your next live lesson is today, 18:00 to 19:30 | The link to join is not ready yet. Please check again in a few minutes.', 'true', false, 'none', 'Join', 'btn later', 'rgb(230, 235, 244)'])) errors.push(`${w} with no link saved, Home: ${JSON.stringify(wait)}`);
    await sideways(errors, `${w} home with no link`, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live-home-nolink-${w}.png` });
    await t.click('.lesson >> nth=0', { position: { x: 30, y: 20 } });
    const sheet = await t.evaluate(() => { const a = document.querySelector('.sheet-foot .btn'), s = document.querySelector('.sheet').getBoundingClientRect(); return [document.querySelector('.sheet-foot .status').textContent, a.getAttribute('aria-disabled'), getComputedStyle(a).backgroundColor, Math.round(s.right) <= innerWidth && Math.round(s.bottom) <= innerHeight]; });
    if (JSON.stringify(sheet) !== JSON.stringify(['The link to join is not ready yet. Please check again in a few minutes.', 'true', 'rgb(230, 235, 244)', true])) errors.push(`${w} with no link saved, Class Details: ${JSON.stringify(sheet)}`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live-class-nolink-${w}.png` });
    await Promise.all([t.waitForEvent('load'), t.clock.runFor(61000)]);
    await settle(t);
    await t.goto(THEME + 'dash-lesson-video-nolink.html'); await settle(t);
    const under = await t.evaluate(() => { const a = document.querySelector('.lesson-main .live .btn'), bx = document.querySelector('.lesson-main .live').getBoundingClientRect(), bt = a.getBoundingClientRect(); return [document.querySelector('.lesson-main .live span').textContent, a.textContent, a.getAttribute('aria-disabled'), bt.right <= bx.right + 1 && bt.bottom <= bx.bottom + 1]; });
    if (JSON.stringify(under) !== JSON.stringify(['The link to join is not ready yet. Please check again in a few minutes.', 'Join', 'true', true])) errors.push(`${w} with no link saved, under the recording: ${JSON.stringify(under)}`);
    await sideways(errors, `${w} lesson with no link`, t);
    if (w === 390) await t.screenshot({ path: `${out}/live-lesson-nolink-${w}.png` });

    // nothing in the next two weeks
    await t.goto(THEME + 'dash-live-none.html'); await settle(t);
    const none = await t.evaluate(() => [document.querySelector('#days .card.empty')?.textContent, document.querySelectorAll('.lesson, #class-sheet, #live-clock').length, document.querySelector('.tour-link').getAttribute('href')]);
    if (JSON.stringify(none) !== JSON.stringify(['No Live Lessons In The Next Two Weeks', 0, '/timetable/'])) errors.push(`${w} with no lessons: ${JSON.stringify(none)}`);
    await sideways(errors, `${w} with no lessons`, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/live-none-${w}.png`, fullPage: true });
    if (quiet.length) errors.push(`${w} the theme's pages gave a script error: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // with JavaScript off: the lessons and the Join link are there; Class Details, which needs a script, is not offered
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const t = await ctx.newPage();
    for (const page of ['dash-live-open.html', 'dash-home-open.html']) {
      await t.goto(THEME + page);
      const rows = await t.locator('.lesson').count(), details = await t.locator('.lesson .details').first().isVisible(), join = await t.locator('.lesson .btn.soon').first().getAttribute('href'), sheet = await t.locator('#class-sheet').isVisible();
      if (rows < 6 || details || !TEAMS.test(join || '') || sheet) errors.push(`${w} ${page} with JavaScript off: ${rows} rows, Class Details offered ${details}, Join leads to ${join}, the sheet shown ${sheet}`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(`live lessons: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
