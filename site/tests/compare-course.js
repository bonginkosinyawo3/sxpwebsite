// Compares the theme's course page (WordPress stand-in, port 8771) with the mock's course.html (port 8765) on three
// of the mock's own lessons: one of text ("Key words for body plans", the learner's current step), one with a
// recording, text and files ("Body plans", already done), and one that is one file ("Body plans class slides", shown
// on the page in the file viewer). Box by box and word by word, at five screen sizes.
// The theme's pages are drawn from the mock's sample course (render-dash.js).
// Both show the mock's moment (Tuesday 9 February 2027, 14:10), so the lesson with a recording has the mock's
// "Next Live Lesson" box under it (other moments are in compare-live.js). The mock is given no announcements,
// and its "Mock only" lines and bar-design picker are hidden. What is inside the recording's frame is not compared:
// the mock has a still picture there and the live page a real player.
// Then what the mock cannot show: the topic list, Previous and Next as links to each step's own address,
// "Mark As Complete" as a form, the menu drawer, Full Screen, the page with JavaScript off, and lessons that hold
// what the mock's do not (a long name, a table, a numbered list, a picture, an uploaded video, an embed code, nothing),
// and lessons that are files and nothing else: an Excel file to type in, a picture, two files, a file that has gone.
// Who gets the page and what "Mark As Complete" does are checked in dash-cases.js.
// Usage: node compare-course.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.menu-bg,.side,.tabbar';

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(350);   // the drawer and the chevrons move for a third of a second
}
// Every visible box under `roots`, with its place. A button and a link that look the same count as the same
// (the mock changes the step in place with buttons; the live page links to the step's own address).
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script') && !(e.closest('.player') && !e.matches('.player')))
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
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 6) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 6) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(errors, label, m, t, roots = ROOTS) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.opacity].join(' '); }), sel);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + NEWS_AS_BUILT }); });
    // the recording's player is not ours to load in a check
    await ctx.route(/youtube|vimeo|sharepoint|\.mp4/, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const phone = w <= 900;

    for (const [name, at, page] of [['text', 6, 'dash-lesson-text.html'], ['video', 5, 'dash-lesson-video.html'], ['file', 7, 'dash-lesson-file.html']]) {
      await m.goto(`${MOCK}course.html?subject=Life%20Sciences&l=${at}`); await t.goto(THEME + page);
      await m.addStyleTag({ content: '.mock-tools{display:none!important}' });
      if (name === 'file') for (const p of [m, t]) await p.waitForFunction(() => { const z = document.getElementById('fv-zoom'); return z && !z.hidden; }, null, { timeout: 30000 });
      await same(errors, `${w} ${name}`, m, t);
      await t.screenshot({ path: `${out}/course-${name}-${w}.png`, fullPage: true });
      for (const sel of ['.rail h1', '.rail .prog span', '.topic>button', '.topic>button .n', '.topic li a', '.lesson-head h2', '.where', '.prose p', '.prose h3', '.prose li', '.resources a', '.resources .ft', '.lesson-nav .btn', '.course-top h1', '.cbar-back', '.rail-head .sq', '.rail-btn', '.lesson-main .live', '.icon-btn', '.player']) {
        const a = await look(m, sel), c = await look(t, sel);
        if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${w} ${name} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
      }

      // the topic list (owner, 26 Dec): on a phone it is a drawer that the Topics button slides in from the right, and
      // the bottom bar steps aside; a topic opens and closes
      const drawn = () => t.evaluate(() => { const r = document.getElementById('topics'), b = r.getBoundingClientRect(); return [r.classList.contains('open'), document.getElementById('topics-btn').getAttribute('aria-expanded'), Math.round(innerWidth - b.right), b.left > 20 && b.width > 280, getComputedStyle(r).visibility]; });
      if (phone) {
        for (const pg of [m, t]) { const bar = await pg.evaluate(() => [getComputedStyle(document.querySelector('.tabbar')).display, getComputedStyle(document.querySelector('.course-top')).position, document.querySelector('.cbar-back').getClientRects().length]); if (JSON.stringify(bar) !== '["none","sticky",1]') errors.push(`${w} ${name} ${pg === m ? 'mock' : 'theme'}: the bar on top and the bottom bar: ${JSON.stringify(bar)}`); }
        if (JSON.stringify(await drawn()) !== JSON.stringify([false, 'false', await t.evaluate(() => -Math.round(document.getElementById('topics').getBoundingClientRect().width * 1.04)), true, 'hidden'])) errors.push(`${w} ${name} the closed drawer: ${JSON.stringify(await drawn())}`);
        await m.click('#topics-btn'); await t.click('#topics-btn'); await m.waitForTimeout(450); await t.waitForTimeout(450);
        await same(errors, `${w} ${name} topics open`, m, t);
        if (name === 'text' && w === 390) await t.screenshot({ path: `${out}/course-topics-${w}.png` });
        if (JSON.stringify(await drawn()) !== JSON.stringify([true, 'true', 0, true, 'visible']) || await t.evaluate(() => document.activeElement.id !== 'rail-x')) errors.push(`${w} ${name} the open drawer: ${JSON.stringify(await drawn())}`);
        // Escape and the dimmed page behind the drawer close it, on the live page
        await t.keyboard.press('Escape'); await t.waitForTimeout(400);
        if ((await drawn())[0] || await t.evaluate(() => document.activeElement.id !== 'topics-btn')) errors.push(`${w} ${name} Escape does not close the drawer and go back to its button`);
        await t.click('#topics-btn'); await t.waitForTimeout(400); await t.mouse.click(10, h - 60); await t.waitForTimeout(400);
        if ((await drawn())[0]) errors.push(`${w} ${name} a tap beside the drawer does not close it`);
        await t.click('#topics-btn'); await t.waitForTimeout(450);
      }
      await m.click('.topic:nth-of-type(5)>button'); await t.click('.topic:nth-of-type(5)>button');
      await same(errors, `${w} ${name} a second topic open`, m, t);
      await m.click('.topic.open>button'); await t.click('.topic.open>button');
      await same(errors, `${w} ${name} a topic closed`, m, t);
      if (phone) { await m.click('#rail-x'); await t.click('#rail-x'); await m.waitForTimeout(450); await t.waitForTimeout(450); if ((await drawn())[0] || (await drawn())[4] !== 'hidden') errors.push(`${w} ${name} the cross does not close the drawer: ${JSON.stringify(await drawn())}`); }
      for (const pg of [m, t]) await pg.evaluate(() => scrollTo(0, 0));

      // on a laptop the button in the list's top corner folds the topic list away and brings it back (owner, 26 Dec)
      if (!phone) {
        const folded = () => t.evaluate(() => [document.body.classList.contains('rail-off'), document.getElementById('rail-btn').getAttribute('aria-expanded'), document.getElementById('rail-btn').getAttribute('aria-label'), Math.round(document.getElementById('topics').getBoundingClientRect().width), document.querySelectorAll('.topic li a').length && [...document.querySelectorAll('.topic>button')].filter(e => e.getClientRects().length).length]);
        const before = await folded();
        await m.click('#rail-btn'); await t.click('#rail-btn'); await m.waitForTimeout(450); await t.waitForTimeout(450);
        await same(errors, `${w} ${name} topic list folded away`, m, t);
        if (name === 'video' && w === 1440) await t.screenshot({ path: `${out}/course-folded-${w}.png` });
        if (JSON.stringify(await folded()) !== JSON.stringify([true, 'false', 'Show the topic list', 66, 0])) errors.push(`${w} ${name} the folded list: ${JSON.stringify(await folded())}`);
        await m.click('#rail-btn'); await t.click('#rail-btn'); await m.waitForTimeout(450); await t.waitForTimeout(450);
        if (JSON.stringify(await folded()) !== JSON.stringify(before) || before[0] || before[3] !== 300) errors.push(`${w} ${name} the list brought back: ${JSON.stringify(await folded())}, before ${JSON.stringify(before)}`);
      }

      // the dashboard menu: a drawer on a laptop, the bar and More on a phone
      if (!phone) {
        if (await t.evaluate(() => !document.querySelector('.side').inert)) errors.push(`${w} ${name} the closed menu can still be reached with the keyboard`);
        await m.click('#menu-btn'); await t.click('#menu-btn');
        await same(errors, `${w} ${name} menu open`, m, t);
        if (name === 'text' && w === 1440) await t.screenshot({ path: `${out}/course-menu-${w}.png` });
        const open = await t.evaluate(() => [document.body.classList.contains('nav-open'), document.querySelector('.side').inert, document.activeElement.className, document.querySelector('.side nav a.active')?.dataset.key]);
        if (JSON.stringify(open) !== JSON.stringify([true, false, 'side-close', 'courses'])) errors.push(`${w} ${name} the open menu: ${JSON.stringify(open)}`);
        await t.keyboard.press('Escape'); await m.keyboard.press('Escape');
        if (await t.evaluate(() => document.body.classList.contains('nav-open') || !document.querySelector('.side').inert || document.activeElement.id !== 'menu-btn')) errors.push(`${w} ${name} Escape does not close the menu and go back to its button`);
        await t.click('#menu-btn'); await t.waitForTimeout(350); await t.mouse.click(w - 40, h - 40);
        if (await t.evaluate(() => document.body.classList.contains('nav-open'))) errors.push(`${w} ${name} a click beside the menu does not close it`);
        await t.click('#menu-btn'); await t.click('.side-close');
        if (await t.evaluate(() => document.body.classList.contains('nav-open'))) errors.push(`${w} ${name} the cross does not close the menu`);
      }

      // Full Screen: the topic list steps aside, the button says how to come back
      // (laptops only: on a phone the lesson already fills the screen, and the button is not shown)
      const fb = '.focus-btn.desk';
      if (phone) { if (await t.evaluate(() => [...document.querySelectorAll('.focus-btn')].some(e => e.getClientRects().length))) errors.push(`${w} ${name} Full Screen shows on a phone`); }
      else {
      await m.click(fb); await t.click(fb);
      await same(errors, `${w} ${name} full screen`, m, t);
      if (name === 'video' && (w === 1440 || w === 390)) await t.screenshot({ path: `${out}/course-full-${w}.png` });
      if (await t.evaluate(fb => !document.body.classList.contains('focus') || document.querySelector(fb).textContent.trim() !== 'Exit Full Screen', fb)) errors.push(`${w} ${name} Full Screen does not switch on`);
      await m.click(fb); await t.click(fb);
      if (await t.evaluate(() => document.body.classList.contains('focus'))) errors.push(`${w} ${name} Full Screen does not switch off`);
      }

      // what only the live page has: every step is a link to its own address, and Mark As Complete is Tutor LMS's form
      const live = await t.evaluate(() => ({
        steps: [...document.querySelectorAll('.topic li a')].map(a => a.getAttribute('href')),
        current: [...document.querySelectorAll('.topic li a[aria-current="page"]')].map(a => a.textContent.trim()),
        prev: document.getElementById('prev').getAttribute('href'), next: document.getElementById('nextl').getAttribute('href'),
        form: [...document.querySelectorAll('.done-form input')].map(i => `${i.name}=${i.name === '_tutor_nonce' ? 'x' : i.value}`).join('&'),
        done: document.querySelector('.done-btn').tagName + ' ' + document.querySelector('.done-btn').textContent.trim(),
        frame: document.querySelector('.player iframe')?.getAttribute('src') || '',
        files: [...document.querySelectorAll('.resources a')].map(a => `${a.querySelector('.ft').textContent} ${a.getAttribute('href')} ${a.target}`),
      }));
      const want = name === 'file'
        ? { current: ['Body plans class slides'], prev: '/courses/caps-11-life-sciences/step/322/', next: '/courses/caps-11-life-sciences/step/325/', form: '_tutor_nonce=x&tutor_action=tutor_complete_lesson&lesson_id=323', done: 'BUTTON Mark As Complete', frame: '', files: [] }
        : name === 'text'
        ? { current: ['Key words for body plans'], prev: '/courses/caps-11-life-sciences/step/318/', next: '/courses/caps-11-life-sciences/step/323/', form: '_tutor_nonce=x&tutor_action=tutor_complete_lesson&lesson_id=322', done: 'BUTTON Mark As Complete', frame: '', files: [] }
        : { current: ['Body plans'], prev: '/courses/caps-11-life-sciences/step/314/', next: '/courses/caps-11-life-sciences/step/322/', form: '', done: 'SPAN Completed', frame: 'https://www.youtube-nocookie.com/embed/SxpLesson01?rel=0',
            files: ['DOC /wp-content/uploads/2027/01/body-plans-lesson-notes.docx _blank', 'XLS /wp-content/uploads/2027/01/phyla-comparison-table.xlsx _blank', 'PDF /wp-content/uploads/2027/01/body-plans-practice-questions.pdf _blank'] };
      for (const k of Object.keys(want)) if (JSON.stringify(live[k]) !== JSON.stringify(want[k])) errors.push(`${w} ${name} ${k}: ${JSON.stringify(live[k])}, expected ${JSON.stringify(want[k])}`);
      if (live.steps.length !== 27 || live.steps.some(x => !/^\/courses\/caps-11-life-sciences\/step\/\d+\/$/.test(x)) || new Set(live.steps).size !== 27) errors.push(`${w} ${name} the topic list's links: ${live.steps.length}, ${live.steps.slice(0, 3)}`);
      const player = await t.evaluate(() => { const p = document.querySelector('.player'), f = p && p.firstElementChild; if (!f) return null; const a = p.getBoundingClientRect(), c = f.getBoundingClientRect(); return [Math.round(a.width), Math.round(a.height), Math.round(c.width), Math.round(c.height), Math.round(a.width / a.height * 100)]; });
      if (name === 'video' && (!player || player[0] !== player[2] || player[1] !== player[3] || Math.abs(player[4] - 178) > 1)) errors.push(`${w} ${name} the player does not fill its frame at 16 by 9: ${JSON.stringify(player)}`);
      if (name === 'file' && (w === 1440 || w === 390)) await t.screenshot({ path: `${out}/course-file-${w}.png` });
    }

    // a lesson that is one file: Expand opens the file over the page with the lesson's name, Back puts it back,
    // Download saves the file under its own name
    if (w === 1440 || w === 390) {
      await t.goto(THEME + 'dash-lesson-file.html'); await t.waitForFunction(() => { const z = document.getElementById('fv-zoom'); return z && !z.hidden; }, null, { timeout: 30000 });
      const inPage = () => t.evaluate(() => { const fv = document.getElementById('fv'); return [fv.classList.contains('in'), fv.parentElement.id, fv.getAttribute('role'), document.getElementById('fv-meta').textContent]; });
      if (JSON.stringify(await inPage()) !== JSON.stringify([true, 'doc', 'group', 'PowerPoint, 6 slides'])) errors.push(`${w} file: the file on the page: ${JSON.stringify(await inPage())}`);
      await t.click('#fv-full'); await t.waitForTimeout(250);
      const over = await t.evaluate(() => { const fv = document.getElementById('fv'), r = fv.getBoundingClientRect(); return [fv.classList.contains('in'), document.getElementById('fv-name').textContent, Math.round(r.width), Math.round(r.height)]; });
      if (JSON.stringify(over) !== JSON.stringify([false, 'Body plans class slides', w, h])) errors.push(`${w} file: Expand: ${JSON.stringify(over)}`);
      await t.click('#fv-back'); await t.waitForTimeout(250);
      if (!(await inPage())[0]) errors.push(`${w} file: Back did not put the file back on the page`);
      const [dl] = await Promise.all([t.waitForEvent('download'), t.click('#fv-dl')]);
      if (dl.suggestedFilename() !== 'body-plans-class-slides.pptx') errors.push(`${w} file: Download saved ${dl.suggestedFilename()}`);
      // an Excel file on its own can be typed in on the page; a picture and two files stay links; a file that has gone offers a new tab
      await t.goto(THEME + 'dash-lesson-sheet.html'); await t.waitForFunction(() => { const z = document.getElementById('fv-zoom'); return z && !z.hidden; }, null, { timeout: 30000 });
      if (!(await t.locator('#doc td[contenteditable="true"]').count())) errors.push(`${w} file: an Excel file on its own cannot be typed in`);
      for (const [page, n] of [['dash-lesson-picture.html', 1], ['dash-lesson-twofiles.html', 2]]) {
        await t.goto(THEME + page); await settle(t);
        const got = await t.evaluate(() => [!!document.getElementById('doc'), document.querySelectorAll('.resources a').length, document.getElementById('fv').hidden]);
        if (JSON.stringify(got) !== JSON.stringify([false, n, true])) errors.push(`${w} ${page}: ${JSON.stringify(got)}`);
      }
      if (w === 390) await t.screenshot({ path: `${out}/course-twofiles-${w}.png`, fullPage: true });
    }
    {
      const g = await ctx.newPage();
      await g.goto(THEME + 'dash-lesson-gone.html'); await g.waitForFunction(() => /could not/.test(document.getElementById('fv-body').textContent), null, { timeout: 30000 });
      const gone = await g.evaluate(() => { const a = document.querySelector('#doc .fv-msg a'); return [document.querySelector('#doc .fv-msg').textContent, a && a.getAttribute('href'), a && a.target]; });
      if (JSON.stringify(gone) !== JSON.stringify(['This file could not be opened here. Open it in a new tab.', '/wp-content/uploads/2027/01/gone.pdf', '_blank'])) errors.push(`${w} a lesson whose file has gone: ${JSON.stringify(gone)}`);
      if (w === 390) await g.screenshot({ path: `${out}/course-gone-${w}.png` });
      await g.close();
    }

    // the first and the last step: nothing before, nothing after
    for (const [page, id, gone] of [['dash-lesson-first.html', 'prev', 'Previous'], ['dash-lesson-last.html', 'nextl', 'Next']]) {
      await t.goto(THEME + page); await settle(t);
      const end = await t.evaluate(id => { const e = document.getElementById(id), s = getComputedStyle(e), o = document.getElementById(id === 'prev' ? 'nextl' : 'prev'); return [e.tagName, e.disabled, s.opacity, s.pointerEvents, o.tagName, !!o.getAttribute('href')]; }, id);
      if (JSON.stringify(end) !== JSON.stringify(['BUTTON', true, '0.6', 'none', 'A', true])) errors.push(`${w} ${page} ${gone} at the end of the course: ${JSON.stringify(end)}`);
    }

    // lessons that hold what the mock's do not: nothing sticks out, and the pictures are kept to look at
    for (const page of ['dash-lesson-rich.html', 'dash-lesson-embed.html', 'dash-lesson-empty.html']) {
      await t.goto(THEME + page); await settle(t);
      const label = `${w} ${page.replace('.html', '')}`;
      const wide = await t.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.lesson-main *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && !x.closest('table') && (r.left < -1 || r.right > innerWidth + 1); }).map(x => x.tagName + '.' + x.className).slice(0, 4)]);
      if (wide[0] > 0 || wide[1].length) errors.push(`${label} scrolls sideways by ${wide[0]}px; sticking out: ${wide[1]}`);
      if (/rich/.test(page)) {
        const got = await t.evaluate(() => ({
          video: (() => { const v = document.querySelector('.player video'); return v ? [v.getAttribute('src'), v.controls, v.hasAttribute('poster')] : null; })(),
          ol: getComputedStyle(document.querySelector('.prose ol')).listStyleType, olDot: getComputedStyle(document.querySelector('.prose ol li'), '::before').content,
          ulDot: getComputedStyle(document.querySelector('.prose ul li'), '::before').content,
          link: [getComputedStyle(document.querySelector('.prose a')).color, getComputedStyle(document.querySelector('.prose a')).textDecorationLine],
          h2: parseFloat(getComputedStyle(document.querySelector('.prose h2')).fontSize) < parseFloat(getComputedStyle(document.querySelector('.lesson-head h2')).fontSize),
          img: document.querySelector('.prose img').getBoundingClientRect().right <= document.querySelector('.prose').getBoundingClientRect().right + 1,
          words: [...document.querySelectorAll('.resources .ft')].map(x => x.textContent).join(),
          where: document.querySelector('.where').textContent,
        }));
        const want = { video: ['/wp-content/uploads/2027/01/lesson-recording.mp4', true, false], ol: 'decimal', olDot: 'none', ulDot: '""', link: ['rgb(42, 114, 178)', 'underline'], h2: true, img: true, words: 'PDF,XLS,IMG,ODT', where: 'Lesson 2 in Reproduction in vertebrates and the human reproductive system' };
        for (const k of Object.keys(want)) if (JSON.stringify(got[k]) !== JSON.stringify(want[k])) errors.push(`${label} ${k}: ${JSON.stringify(got[k])}, expected ${JSON.stringify(want[k])}`);
      }
      if (/embed/.test(page)) {
        const src = await t.evaluate(() => [...document.querySelectorAll('.player iframe')].map(f => [f.getAttribute('src'), f.getAttribute('width'), f.hasAttribute('allowfullscreen')]));
        if (JSON.stringify(src) !== JSON.stringify([['https://example.sharepoint.com/embed.aspx?UniqueId=abc&embed=%7B%22ust%22%3Atrue%7D', null, true]])) errors.push(`${label} the embedded recording: ${JSON.stringify(src)}`);
      }
      if (/empty/.test(page)) {
        const parts = await t.evaluate(() => [document.querySelectorAll('.player, .prose, .resources').length, document.querySelector('.lesson-head h2').textContent, !!document.querySelector('.done-form button')]);
        if (JSON.stringify(parts) !== JSON.stringify([0, 'A lesson with nothing in it yet', true])) errors.push(`${label} an empty lesson: ${JSON.stringify(parts)}`);
      }
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/${page.replace('.html', '').replace('dash-', 'course-')}-${w}.png`, fullPage: true });
    }
    if (quiet.length) errors.push(`${w} the theme's pages wrote to the console: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // With JavaScript off: the whole topic list shows, the steps are links, and the buttons that need JavaScript are left out
    const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const p = await plain.newPage();
    await p.goto(THEME + 'dash-lesson-text.html'); await p.waitForLoadState('networkidle');
    const off = await p.evaluate(() => {
      const shown = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length;
      return [shown('.topic li a'), shown('.focus-btn') + shown('#menu-btn') + shown('#topics-btn'), shown('.done-form button'), shown('#prev') + shown('#nextl'), getComputedStyle(document.querySelector('.side')).display, document.documentElement.scrollWidth - innerWidth];
    });
    if (JSON.stringify(off) !== JSON.stringify([27, 0, 1, 2, 'none', 0])) errors.push(`${w} with JavaScript off: ${JSON.stringify(off)}`);
    // a lesson that is one file is its link, as any lesson's files are
    await p.goto(THEME + 'dash-lesson-file.html'); await p.waitForLoadState('networkidle');
    const link = await p.evaluate(() => [...document.querySelectorAll('.resources a')].filter(a => a.getClientRects().length).map(a => [a.getAttribute('href'), a.target, a.textContent]));
    if (JSON.stringify(link) !== JSON.stringify([['/wp-content/uploads/2027/01/body-plans-class-slides.pptx', '_blank', 'PPTBody plans class slides']])) errors.push(`${w} a lesson that is one file, with JavaScript off: ${JSON.stringify(link)}`);
    if (w === 390) await p.screenshot({ path: `${out}/course-nojs-${w}.png`, fullPage: true });
    await plain.close();
  }
  await b.close();
  console.log('course page errors', JSON.stringify(errors, null, 1));
  process.exit(errors.length ? 1 : 0);
})();
