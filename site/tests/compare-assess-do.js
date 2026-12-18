// Compares the theme's own page for one quiz or one assignment (WordPress stand-in, port 8771) with the mock's
// assessment.html (port 8765), and the course step that leads to it with the mock's course.html, box by box and
// word by word, at five screen sizes. The theme's pages are drawn from the mock's sample (render-dash.js).
// For the mock's learner: a quiz to take (also opened from the Assessments page), Submit Quiz with nothing answered
// and with one question left open, a quiz just handed in, one taken before; an assignment to hand in, with files
// chosen and removed, just handed in, handed in before and marked with feedback; and the step for each of them.
// For the mock's parent: the same pages, with nothing to hand in.
// Then what the mock cannot show: what the browser sends for a quiz, the files a learner cannot choose, a photo made
// smaller before it is sent, the line while files are sent and after each way sending can end, a quiz and an
// assignment that hold what the mock's sample does not, and both pages with JavaScript off.
// One thing differs on purpose and is left out of the box count: on the theme a handed-in file's name is a link
// that opens the file (the mock keeps no files).
// Who gets the page, what is saved and who may open a handed-in file are checked in assess-do-cases.js.
// Usage: node compare-assess-do.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.menu-bg,.side,.tabbar';
const HIDE = '.mock-tools{display:none!important}';

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(350);
}
// Every visible box under `roots`, with its place. A button and a link that look the same count as the same.
// Left out: the short line after handing in (the mock adds it outside the page) and the link around a handed-in file's name.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script, noscript, .toast, .as-files b a') && !(e.closest('.player') && !e.matches('.player')))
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
      if (t && e && !e.closest('script, style, noscript, .player, .toast') && e.getClientRects().length) seen.push(t);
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
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.padding, s.opacity].join(' '); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
// back to the top of the page, and still there: a page that was moving to a question is waited for
async function top(p) {
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await p.waitForFunction(() => new Promise(done => { const y = scrollY; setTimeout(() => done(y === 0 && scrollY === 0), 120); }));
}
// opens a pair of pages; the mock's "Mock only" lines are hidden
async function open(m, t, mock, theme) {
  await m.goto(MOCK + mock); await t.goto(THEME + theme);
  await m.addStyleTag({ content: HIDE });
}
// answers question `q` (from 0) with its answer `k` (from 0)
const answer = (p, q, k) => p.locator('#as-box .as-q').nth(q).locator('label').nth(k).click();
// which menu item is marked, on a laptop's side menu and a phone's bar
const marked = p => p.evaluate(() => [...document.querySelectorAll('.side nav a.active, .tabbar a.active')].filter(a => a.getClientRects().length).map(a => a.textContent.replace(/\d+/g, '').trim()).join());
const say = p => p.evaluate(() => (document.getElementById('as-say') || {}).textContent || '');
const files = p => p.evaluate(() => [...document.querySelectorAll('.as-files li')].map(li => li.querySelector('span').textContent + ' ' + li.querySelector('b').textContent).join(' | '));
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('JFIF stand-in for a photo')]);
const PDF = Buffer.from('%PDF-1.4\nstand-in');
const F = (name, type, buffer = type === 'application/pdf' ? PDF : JPG) => ({ name, mimeType: type, buffer });

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const phone = w <= 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error' && !/Failed to load resource/.test(x.text())) quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));

    // ----- a quiz to take -----
    await open(m, t, 'assessment.html?id=ls-q1', 'dash-as-quiz.html');
    await same(errors, `${w} quiz`, m, t);
    await t.screenshot({ path: `${out}/as-quiz-${w}.png`, fullPage: true });
    await looks(errors, `${w} quiz`, m, t, ['.back-link', '.topbar h1', '.topbar .sub', '.card.as-card', '.as-card .prose p', '.as-card>.m', '.q-t', '.q-n', '.as-ans label', '.as-foot .btn']);
    if (await marked(m) !== await marked(t)) errors.push(`${w} quiz: the menu marks "${await marked(t)}", the mock "${await marked(m)}"`);
    // Submit Quiz with nothing answered: the first question is marked, with the mock's line
    await m.click('#as-submit'); await t.click('#as-submit');
    await m.waitForTimeout(500);
    for (const p of [m, t]) await top(p);
    await same(errors, `${w} quiz, nothing answered`, m, t);
    await looks(errors, `${w} quiz, nothing answered`, m, t, ['.as-q.miss', '#as-say']);
    if (await say(t) !== 'Please answer question 1 first.') errors.push(`${w} quiz, nothing answered: the line is "${await say(t)}"`);
    if (w === 390) await t.screenshot({ path: `${out}/as-quiz-open-${w}.png`, fullPage: true });
    // an answer takes the mark and the line away
    await answer(m, 0, 0); await answer(t, 0, 0);
    await same(errors, `${w} quiz, one answered`, m, t);
    if (await say(t) !== '' || await t.evaluate(() => document.querySelectorAll('.as-q.miss').length)) errors.push(`${w} quiz: an answer does not clear the line and the mark`);
    // all but question 3 answered, sent: the mock in the browser, the theme as the server sends the page back
    for (const [q, k] of [[1, 1], [3, 3], [4, 1]]) await answer(m, q, k);
    await m.click('#as-submit'); await m.waitForTimeout(500);
    await t.goto(THEME + 'dash-as-quiz-open.html'); await settle(t);
    for (const p of [m, t]) await top(p);
    await same(errors, `${w} quiz, question 3 open`, m, t);
    const back = await t.evaluate(() => [[...document.querySelectorAll('.as-q')].map(c => [...c.querySelectorAll('input')].findIndex(i => i.checked)).join(), (document.getElementById('as-say') || {}).textContent, document.querySelector('.as-q.miss') && document.querySelector('.as-q.miss').id]);
    if (JSON.stringify(back) !== JSON.stringify(['0,1,-1,3,1', 'Please answer question 3 first.', 'q2'])) errors.push(`${w} quiz sent back with question 3 open: ${JSON.stringify(back)}`);

    // ----- the quiz handed in: 4 out of 5, each question with the answer picked and the correct one -----
    await answer(m, 2, 0); await m.click('#as-submit');
    await t.goto(THEME + 'dash-as-quiz-now.html?id=1&did=quiz');
    await m.waitForTimeout(100);
    await looks(errors, `${w} the line after a quiz`, m, t, ['.toast.show']);
    const told = await t.evaluate(() => [(document.querySelector('.toast.show') || {}).textContent || '', location.search]);
    if (told.join(' ') !== 'Your quiz was submitted. ?id=1') errors.push(`${w} after a quiz: the line and the address are ${JSON.stringify(told)}`);
    for (const p of [m, t]) await top(p);
    await same(errors, `${w} quiz handed in`, m, t);
    await looks(errors, `${w} quiz handed in`, m, t, ['.as-result', '.as-result h2', '.as-result .m', '.as-result .btn', '.as-ans .row', '.row.right', '.row.wrong', '.row small', '.row .mark', '.why']);
    await t.screenshot({ path: `${out}/as-quiz-done-${w}.png`, fullPage: true });
    if (await t.evaluate(() => document.querySelectorAll('form, input, #as-submit').length)) errors.push(`${w} quiz handed in: the page still holds something to send`);
    // the short line goes by itself, as the mock's does
    await t.waitForTimeout(3600);
    if (await t.evaluate(() => document.querySelectorAll('.toast.show').length)) errors.push(`${w} the line after a quiz stays`);

    // the mock keeps what was handed in in the browser: cleared, so that its quiz is to take again
    await m.evaluate(() => DASH.assess.clear('ls-q1'));

    // ----- a quiz taken before, and a quiz opened from the Assessments page -----
    await open(m, t, 'assessment.html?id=m-q1', 'dash-as-quiz-sent.html');
    await same(errors, `${w} quiz taken before`, m, t);
    await open(m, t, 'assessment.html?id=ls-q1&from=assessments', 'dash-as-quiz-list.html');
    await same(errors, `${w} quiz from the list`, m, t);
    const from = await t.evaluate(() => [document.getElementById('as-back').getAttribute('href'), document.getElementById('as-form').getAttribute('action')]);
    if (from[0] !== '/assessments/' || !/[?&]from=assessments/.test(from[1])) errors.push(`${w} quiz from the list: Back and the form go to ${JSON.stringify(from)}`);
    if (await marked(m) !== await marked(t)) errors.push(`${w} quiz from the list: the menu marks "${await marked(t)}", the mock "${await marked(m)}"`);

    // ----- what the browser sends for a quiz, and where the answer takes it -----
    if (w === 1440 || w === 390) {
      await t.goto(THEME + 'dash-as-quiz.html'); await settle(t);
      const sent = [];
      await t.route(/\/assessment\/\?id=\d+$/, route => { const r = route.request(); sent.push([r.method(), decodeURIComponent(r.postData() || '')]); route.fulfill({ status: 303, headers: { location: THEME + 'dash-as-quiz-now.html?id=1&did=quiz' } }); });
      for (const [q, k] of [[0, 0], [1, 1], [2, 0], [3, 3], [4, 1]]) await answer(t, q, k);
      await Promise.all([t.waitForURL(/dash-as-quiz-now/), t.click('#as-submit')]);
      const picks = ((sent[0] || [])[1] || '').match(/sxp_q\[\d+\]=\d+/g) || [];
      if (sent.length !== 1 || sent[0][0] !== 'POST' || picks.length !== 5 || !/sxp_assess_nonce=[a-f0-9]{32}/.test(sent[0][1]) || !picks.every((p, i) => new RegExp(`^sxp_q\\[\\d+0${i + 1}\\]=\\d+0${i + 1}${[1, 2, 1, 4, 2][i]}$`).test(p))) errors.push(`${w} the quiz form sent ${JSON.stringify(sent)}`);
      await t.unroute(/\/assessment\/\?id=\d+$/);
    }

    // ----- an assignment to hand in -----
    await open(m, t, 'assessment.html?id=ls-a1', 'dash-as-work.html');
    await same(errors, `${w} assignment`, m, t);
    await t.screenshot({ path: `${out}/as-work-${w}.png`, fullPage: true });
    await looks(errors, `${w} assignment`, m, t, ['.as-card h2', '.as-card>.m', '.resources a', '.resources .ft', '#as-add', '#as-submit']);
    if (!await t.evaluate(() => document.getElementById('as-submit').disabled)) errors.push(`${w} assignment: Submit Assignment is not switched off before a file is chosen`);
    // files chosen: the list, Add More Files, and Submit Assignment switched on
    const two = [F('Body plans page 1.jpg', 'image/jpeg'), F('Body plans.pdf', 'application/pdf')];
    await m.setInputFiles('#as-pick', two); await t.setInputFiles('#as-pick', two);
    await t.waitForFunction(() => document.querySelectorAll('.as-files li').length === 2);
    await same(errors, `${w} assignment, files chosen`, m, t);
    await looks(errors, `${w} assignment, files chosen`, m, t, ['.as-files li', '.as-files li span', '.as-files li b', '.as-files .quiet', '#as-add', '#as-submit']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/as-work-chosen-${w}.png`, fullPage: true });
    await m.click('[data-drop="0"]'); await t.click('[data-drop="0"]');
    await same(errors, `${w} assignment, one removed`, m, t);
    await m.click('[data-drop="0"]'); await t.click('[data-drop="0"]');
    await same(errors, `${w} assignment, all removed`, m, t);

    // ----- the files a learner cannot choose, each with its line -----
    const tries = [
      [[F('notes.txt', 'text/plain', Buffer.from('words'))], '"notes.txt" could not be used. Add photos (JPG or PNG), a PDF or a Word document.', ''],
      [[F('IMG_0042.heic', 'image/heic', Buffer.from('not a picture this browser can open'))], '"IMG_0042.heic" could not be used. Add photos (JPG or PNG), a PDF or a Word document.', ''],
      [[F('Old essay.doc', 'application/msword', Buffer.from('old'))], '"Old essay.doc" could not be used. Add photos (JPG or PNG), a PDF or a Word document.', ''],
      [[F('Scan.pdf', 'application/pdf', Buffer.alloc(8 * 1024 * 1024 + 1))], '"Scan.pdf" is too big. The limit is 8 MB for each file.', ''],
      [[F('Essay.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.from('PK stand-in')), F('Page 1.png', 'image/png', Buffer.from('png stand-in'))], '', 'DOC Essay.docx | IMG Page 1.png'],
      [[F('Essay.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.from('PK stand-in'))], '', 'DOC Essay.docx | IMG Page 1.png'],   // the same file again is not listed twice
    ];
    if (w === 1440 || w === 390) {
      for (const [list, line, listed] of tries) {
        await t.setInputFiles('#as-pick', list);
        await t.waitForTimeout(250);
        if (await say(t) !== line || await files(t) !== listed) errors.push(`${w} choosing ${list.map(f => f.name).join(', ')}: the line is "${await say(t)}", the list "${await files(t)}"`);
        await sideways(errors, `${w} choosing ${list[0].name}`, t);
      }
      // ten files at most
      await t.setInputFiles('#as-pick', Array.from({ length: 10 }, (_, i) => F(`Page ${i + 2}.jpg`, 'image/jpeg', Buffer.concat([JPG, Buffer.from(String(i))]))));
      await t.waitForFunction(() => document.querySelectorAll('.as-files li').length === 10);
      await t.waitForTimeout(250);
      if (await say(t) !== 'You can hand in up to 10 files. Please put your pages into one PDF, or send fewer photos.') errors.push(`${w} an eleventh and twelfth file: the line is "${await say(t)}"`);
      if (w === 390) await t.screenshot({ path: `${out}/as-work-ten-${w}.png`, fullPage: true });
    }

    // ----- sending: the line while it goes, and each way it can end -----
    if (w === 1440 || w === 390) {
      await t.goto(THEME + 'dash-as-work.html'); await settle(t);
      // a big photo, made in the page: 3000 by 2000 of coloured blocks, saved as a JPEG at full quality
      const big = await t.evaluate(() => new Promise(done => {
        const c = document.createElement('canvas'); c.width = 3000; c.height = 2000;
        const g = c.getContext('2d');
        for (let x = 0; x < 3000; x += 10) for (let y = 0; y < 2000; y += 10) { g.fillStyle = `rgb(${(x * 7 + y * 3) % 256},${(x * 5 + y * 11) % 256},${(x * 13 + y) % 256})`; g.fillRect(x, y, 10, 10); }
        c.toBlob(blob => {
          const file = new File([blob], 'Photo of page 1.JPG', { type: 'image/jpeg' }), dt = new DataTransfer();
          dt.items.add(file);
          const pick = document.getElementById('as-pick'); pick.files = dt.files; pick.dispatchEvent(new Event('change', { bubbles: true }));
          done(blob.size);
        }, 'image/jpeg', 1);
      }));
      await t.waitForFunction(() => document.querySelectorAll('.as-files li').length === 1, null, { timeout: 20000 });
      await t.setInputFiles('#as-pick', [F('Body plans.pdf', 'application/pdf')]);
      await t.waitForFunction(() => document.querySelectorAll('.as-files li').length === 2);
      if (await files(t) !== 'IMG Photo of page 1.jpg | PDF Body plans.pdf') errors.push(`${w} a big photo and a PDF chosen: the list is "${await files(t)}"`);
      // 1. the server sends the page back with a reason: the line shows, the files stay
      const posts = [], refused = await (await t.request.get(THEME + 'dash-as-work-bad.html')).text();
      let hold;
      const held = new Promise(go => { hold = go; });
      await t.route(/\/assessment\/\?id=\d+$/, async route => {
        const r = route.request(); posts.push([r.method(), r.postDataBuffer()]);
        if (posts.length === 1) { await held; return route.fulfill({ status: 200, contentType: 'text/html', body: refused }); }
        if (posts.length === 2) return route.abort();
        return route.fulfill({ status: 303, headers: { location: THEME + 'dash-as-work-now.html?id=1&did=assignment' } });
      });
      await t.click('#as-submit');
      await t.waitForFunction(() => /^Sending your files/.test(document.getElementById('as-say').textContent));
      const during = await t.evaluate(() => [document.getElementById('as-submit').disabled, document.getElementById('as-add').disabled, [...document.querySelectorAll('[data-drop]')].every(x => x.disabled)]);
      if (during.join() !== 'true,true,true') errors.push(`${w} while the files are sent, the buttons are ${during.join()}`);
      if (w === 390) await t.screenshot({ path: `${out}/as-work-sending-${w}.png`, fullPage: true });
      hold();
      await t.waitForFunction(() => /could not be used/.test(document.getElementById('as-say').textContent));
      const afterNo = await t.evaluate(() => [document.getElementById('as-say').textContent, document.querySelectorAll('.as-files li').length, document.getElementById('as-submit').disabled, document.getElementById('as-add').disabled]);
      if (JSON.stringify(afterNo) !== JSON.stringify(['"notes.txt" could not be used. Add photos (JPG or PNG), a PDF or a Word document.', 2, false, false])) errors.push(`${w} after the server said no: ${JSON.stringify(afterNo)}`);
      await sideways(errors, `${w} after the server said no`, t);
      // what was sent: the one-time code and both files, the photo smaller than it was and named .jpg
      const body = posts[0] ? posts[0][1] : Buffer.alloc(0), text = body.toString('latin1');
      const names = (text.match(/name="sxp_work\[\]"; filename="[^"]*"/g) || []).join(' ');
      if (posts[0][0] !== 'POST' || !/name="sxp_assess_nonce"\r\n\r\n[a-f0-9]{32}/.test(text) || names !== 'name="sxp_work[]"; filename="Photo of page 1.jpg" name="sxp_work[]"; filename="Body plans.pdf"') errors.push(`${w} the assignment form sent: ${names}`);
      if (!(body.length < big * 0.8)) errors.push(`${w} the photo was not made smaller: ${big} bytes chosen, ${body.length} sent in all`);
      // 2. no answer at all
      await t.click('#as-submit');
      await t.waitForFunction(() => /did not send/.test(document.getElementById('as-say').textContent));
      if (await say(t) !== 'The files did not send. Please check your connection and try again.' || await t.evaluate(() => document.getElementById('as-submit').disabled)) errors.push(`${w} after no answer: "${await say(t)}"`);
      // 3. taken: the page it is sent on to, with the short line
      await Promise.all([t.waitForURL(/dash-as-work-now/), t.click('#as-submit')]);
      await settle(t);
      const done = await t.evaluate(() => [(document.querySelector('.toast.show') || {}).textContent || '', location.search]);
      if (done.join(' ') !== 'Your assignment was submitted. ?id=1' || posts.length !== 3) errors.push(`${w} after the files were taken: ${JSON.stringify(done)}, ${posts.length} sends`);
      await t.unroute(/\/assessment\/\?id=\d+$/);
    }

    // ----- the assignment just handed in, handed in before, and marked -----
    await m.goto(MOCK + 'assessment.html?id=ls-a1'); await m.addStyleTag({ content: HIDE });
    await m.setInputFiles('#as-pick', [F('Body plans page 1.jpg', 'image/jpeg'), F('Body plans page 2.jpg', 'image/jpeg')]);
    await m.click('#as-submit');
    await t.goto(THEME + 'dash-as-work-now.html?id=1&did=assignment');
    await m.waitForTimeout(100);
    await looks(errors, `${w} the line after an assignment`, m, t, ['.toast.show']);
    await same(errors, `${w} assignment handed in`, m, t);
    await looks(errors, `${w} assignment handed in`, m, t, ['.as-files li', '.as-files li span', '.as-files li b']);
    await t.screenshot({ path: `${out}/as-work-done-${w}.png`, fullPage: true });
    const links = await t.evaluate(() => [...document.querySelectorAll('.as-files b a')].map(a => a.getAttribute('href')).join(' '));
    if (!/^\/assessment\/\?id=\d+&learner=21&file=1 \/assessment\/\?id=\d+&learner=21&file=2$/.test(links)) errors.push(`${w} assignment handed in: the files' links are ${links}`);
    if (await t.evaluate(() => document.querySelectorAll('form, input, #as-submit, #as-add').length)) errors.push(`${w} assignment handed in: the page still holds something to send`);
    await open(m, t, 'assessment.html?id=m-a2', 'dash-as-work-sent.html');
    await same(errors, `${w} assignment handed in before`, m, t);
    await open(m, t, 'assessment.html?id=m-a1', 'dash-as-work-marked.html');
    await same(errors, `${w} assignment marked`, m, t);
    await looks(errors, `${w} assignment marked`, m, t, ['.as-result h2', '.prose.fb p', '.as-card h2']);
    await t.screenshot({ path: `${out}/as-work-marked-${w}.png`, fullPage: true });

    await m.evaluate(() => DASH.assess.clear('ls-a1'));

    // ----- the course step that leads to each -----
    for (const [name, at, page, link, ghost] of [['quiz', 'Life%20Sciences&l=9', 'dash-step-quiz.html', 'Start Quiz', false], ['quiz taken', 'Mathematics&l=4', 'dash-step-quiz-sent.html', 'View Your Answers', true],
      ['assignment', 'Life%20Sciences&l=10', 'dash-step-work.html', 'Open Assignment', false], ['assignment handed in', 'Mathematics&l=13', 'dash-step-work-sent.html', 'View Your Work', true], ['assignment marked', 'Mathematics&l=10', 'dash-step-work-marked.html', 'View Feedback', true]]) {
      await open(m, t, `course.html?subject=${at}`, page);
      await same(errors, `${w} step, ${name}`, m, t);
      await looks(errors, `${w} step, ${name}`, m, t, ['.lesson-head h2', '.where', '.live.assess', '.live.assess b', '.live.assess span', '.live.assess .btn']);
      const btn = await t.evaluate(() => { const a = document.querySelector('.live.assess a.btn'); return [a.textContent, a.classList.contains('btn-ghost'), a.getAttribute('href'), document.querySelectorAll('[data-done], .done-btn').length]; });
      if (btn[0] !== link || btn[1] !== ghost || !/^\/assessment\/\?id=\d+$/.test(btn[2]) || btn[3]) errors.push(`${w} step, ${name}: the button is ${JSON.stringify(btn)}`);
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/as-step-${name.replace(/\W+/g, '-')}-${w}.png`, fullPage: true });
    }

    // ----- what the mock's sample does not have -----
    for (const [page, want] of [
      ['dash-as-odd-quiz.html', ['You Got 2.5 Out Of 4.5', 'Read the whole question first. A point under the question.', 'It has a size and a direction.', 'Which unit measures impulse? Bold & why']],
      ['dash-as-odd-work.html', ['You Got 0 Out Of 50', 'Feedback From Your Tutor', 'Question 2: the units are missing.', 'my work for the write-up.docx']],
      ['dash-as-odd-bare.html', ['Your Work', 'Add clear photos of each page, or one PDF or Word document.']],
      ['dash-as-work-bad.html', ['"notes.txt" could not be used. Add photos (JPG or PNG), a PDF or a Word document.']],
    ]) {
      await t.goto(THEME + page); await settle(t);
      await sideways(errors, `${w} ${page}`, t);
      const seen = await words(t, '.content');
      for (const line of want) if (!seen.includes(line)) errors.push(`${w} ${page} does not show "${line}"`);
      // every box stays inside its card (a handed-in file's long name is cut short by its own box, as in the mock)
      const outside = await t.evaluate(() => [...document.querySelectorAll('.as-card')].flatMap(card => { const r = card.getBoundingClientRect(); return [...card.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && !e.closest('.as-files b') && (q.left < r.left - 1 || q.right > r.right + 1); }).map(e => e.tagName + '.' + e.className); }));
      if (outside.length) errors.push(`${w} ${page}: outside its card: ${outside.slice(0, 4).join(', ')}`);
      if (w === 1440 || w === 390 || w === 360) await t.screenshot({ path: `${out}/${page.replace('.html', '').replace('dash-', '')}-${w}.png`, fullPage: true });
    }
    if (await t.evaluate(() => document.querySelectorAll('.as-card').length) !== 2) errors.push(`${w} an assignment with nothing set draws an empty card`);

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // ----- the mock's parent: the same pages, to read -----
    const pc = await b.newContext({ viewport: { width: w, height: h } });
    pc.setDefaultTimeout(6000);
    await pc.addInitScript(() => { try { localStorage.setItem('sxp-role', 'parent'); } catch (e) {} });
    await pc.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.timetable.forEach(function(s){delete s.plan;});' + NEWS_AS_BUILT }); });
    const pm = await pc.newPage(), pt = await pc.newPage();
    for (const [name, mock, page] of [['quiz', 'assessment.html?id=ls-q1', 'parent-as-quiz.html'], ['quiz taken', 'assessment.html?id=m-q1', 'parent-as-quiz-sent.html'], ['assignment', 'assessment.html?id=ls-a1', 'parent-as-work.html'],
      ['assignment handed in', 'assessment.html?id=m-a2', 'parent-as-work-sent.html'], ['assignment marked', 'assessment.html?id=m-a1&from=assessments', 'parent-as-work-marked.html'],
      ['step, quiz', 'course.html?subject=Life%20Sciences&l=9', 'parent-step-quiz.html'], ['step, quiz taken', 'course.html?subject=Mathematics&l=4', 'parent-step-quiz-sent.html'], ['step, assignment', 'course.html?subject=Life%20Sciences&l=10', 'parent-step-work.html'],
      ['step, assignment handed in', 'course.html?subject=Mathematics&l=13', 'parent-step-work-sent.html'], ['step, assignment marked', 'course.html?subject=Mathematics&l=10', 'parent-step-work-marked.html']]) {
      await open(pm, pt, mock, page);
      await same(errors, `${w} parent, ${name}`, pm, pt);
      if (await pt.evaluate(() => document.querySelectorAll('form#as-form, #as-box input, #as-submit, #as-add, [data-done]').length)) errors.push(`${w} parent, ${name}: the page holds something to hand in`);
      if (/^step/.test(name)) { const btn = await pt.evaluate(() => { const a = document.querySelector('.live.assess a.btn'); return a ? a.textContent + ' ' + a.classList.contains('btn-ghost') : ''; }); if (btn !== 'View true') errors.push(`${w} parent, ${name}: the button is "${btn}"`); }
      if ((w === 1440 || w === 390) && /marked|^quiz$/.test(name)) await pt.screenshot({ path: `${out}/as-parent-${name.replace(/\W+/g, '-')}-${w}.png`, fullPage: true });
    }
    await pc.close();

    // ----- with JavaScript off: the quiz is a form, and the assignment shows the browser's own file box -----
    if (w === 1440 || w === 390) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const p = await plain.newPage();
      const sent = [];
      await p.route(/\/assessment\/\?id=\d+$/, route => { const r = route.request(); sent.push([r.method(), decodeURIComponent(r.postData() || '')]); route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>sent</title>' }); });
      await p.goto(THEME + 'dash-as-quiz.html'); await p.waitForLoadState('networkidle');
      await answer(p, 0, 0); await answer(p, 4, 1);
      await p.click('#as-submit'); await p.waitForLoadState('load').catch(() => {});
      if (sent.length !== 1 || sent[0][0] !== 'POST' || (sent[0][1].match(/sxp_q\[\d+\]=\d+/g) || []).length !== 2 || !/sxp_assess_nonce=/.test(sent[0][1])) errors.push(`${w} with JavaScript off, the quiz sent ${JSON.stringify(sent)}`);
      await p.goto(THEME + 'dash-as-work.html'); await p.waitForLoadState('networkidle');
      const boxShown = await p.evaluate(() => { const v = e => !!(e && e.getClientRects().length); return [v(document.getElementById('as-pick')), v(document.getElementById('as-add')), document.getElementById('as-submit').disabled, document.documentElement.scrollWidth - innerWidth > 0]; });
      if (boxShown.join() !== 'true,false,false,false') errors.push(`${w} with JavaScript off, the assignment's file box, Add Files, Submit switched off, sideways: ${boxShown.join()}`);
      if (w === 390) await p.screenshot({ path: `${out}/as-work-plain-${w}.png`, fullPage: true });
      await plain.close();
    }
  }
  await b.close();
  console.log(`quiz and assignment page: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
