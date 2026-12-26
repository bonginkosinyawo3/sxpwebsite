// Compares the eye on the live course page (dash-course.php, drawn by the WordPress stand-in) with the mock's tutor view
// of course.html (port 8765), box by box and word by word, at five screen sizes: the course as its tutor sees it (an
// eye beside every step and in the corner of the step's page, "27 lessons. None hidden."), a step hidden from the
// topic list, the open step hidden from its corner ("Hidden From Learners") and shown again, and the topic list a
// learner then gets, with the hidden step gone and not counted.
// Then what the mock cannot show: the eye sent in the background (the page stays where it is, on a phone the topic
// list stays open, the eye keeps the focus), what is kept on the site, the eye when the background way fails, and
// with JavaScript off.
// The pages are served by this script itself, on a port of its own, so the eye's form reaches the plugin.
// Who may press the eye, and everything a hidden step is left out of, is checked in eye-cases.js.
// Usage: node compare-eye.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { siteFromMock } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'eye-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's course, with the mock's tutor (Lerato Khumalo) on Life Sciences ----------
const WHO = 61, SUBJECT = 'Life Sciences', EXTRA = 'SXP.now=new Date(2027,1,9,14,10);';
let steps = [];   // the course's steps in order: the mock names a step by its place in this list
function site() {
  const M = siteFromMock(EXTRA);
  M.site.users = { [WHO]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['tutor_instructor'], registered: '2027-01-10 09:30:00' } };
  M.site.usermeta[WHO] = { _tutor_instructor_course_id: [String(M.ids[SUBJECT])] };
  const P = M.site.posts, topics = Object.keys(P).filter(i => P[i].type === 'topics' && P[i].parent === M.ids[SUBJECT]).map(Number).sort((a, b) => P[a].order - P[b].order);
  steps = topics.flatMap(t => Object.keys(P).filter(i => P[i].parent === t && ['lesson', 'tutor_quiz', 'tutor_assignments'].includes(P[i].type)).map(Number).sort((a, b) => P[a].order - P[b].order));
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the course's pages answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, posts = [], who = `made${WHO}`, fail = 0;
const put = () => { fs.writeFileSync(db, JSON.stringify(site())); posts = []; };
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const hidden = () => steps.filter(i => (now().meta[i] || {})._sxp_hidden === '1').map(i => steps.indexOf(i));
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const step = /^\/courses\/[a-z0-9-]+\/step\/(\d+)\/$/.exec(url.pathname);
    const slug = step ? `step:${step[1]}` : { '/dashboard/': 'dashboard', '/my-courses/': 'my-courses' }[url.pathname];
    if (!slug) {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8', '.pdf': 'application/pdf' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }); return res.end(fs.readFileSync(file));
    }
    let sent = [];
    if (req.method === 'POST') {
      // a form as a browser sends it, in either of its two ways
      const body = Buffer.concat(chunks).toString('utf8'), m = /boundary=(.+)$/.exec(req.headers['content-type'] || '');
      if (m) for (const one of body.split('--' + m[1]).slice(1, -1)) { const name = (/name="([^"]*)"/.exec(one) || [])[1]; sent.push(`post=${name}:${one.split('\r\n\r\n')[1].replace(/\r\n$/, '')}`); }
      else for (const [k, v] of new URLSearchParams(body)) sent.push(`post=${k}:${v}`);
      posts.push(`${url.pathname} ${sent.filter(a => !a.startsWith('post=code:')).join(' ')}`);
      if (fail) { fail--; res.writeHead(500); return res.end('down'); }
    }
    const page = path.join(work, `page-${++visits}.html`);
    const run = spawnSync('php', [shim, theme, 'named', page, `slug=${slug}`, `db=${db}`, 'tutor', `user=${who}`, 'now=2027-02-09T14:10', ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
    if (run.status !== 0 || /Warning|Notice|Deprecated|Fatal/.test(run.stderr + run.stdout)) errors.push(`the stand-in gave a PHP notice or stopped on ${req.method} ${req.url}: ${(run.stderr + run.stdout).trim().slice(0, 240)}`);
    const body = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '';
    const to = /^REDIRECT (.*)$/m.exec(body);
    if (to) { res.writeHead(303, { location: to[1] }); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(body);
  });
});

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// A button and a link that look the same count as the same box: on the live site Edit Plan, Close and the cross are
// links, so that they work with JavaScript off too.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,template,style,form[hidden]') && !(e.closest('.player') && !e.matches('.player')))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    return [(e.matches('.btn,.sheet-close') ? 'press' : e.tagName.toLowerCase()) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript, template') && e.getClientRects().length) seen.push(t);
    }
    // what the boxes of a form hold is not text on the page: it is read here
    for (const box of root.querySelectorAll('input:not([type=hidden]):not([type=file]), textarea')) if (box.getClientRects().length) seen.push(`[${box.value.replace(/\s+/g, ' ').trim()}]`);
  }
  return seen.join(' ');
}, roots);
function diff(label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 6) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 6) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(label, m, t, roots, rootsTheme = roots) {
  await settle(m); await settle(t);
  // a sheet is measured from its top, wherever typing in it left it
  for (const p of [m, t]) await p.evaluate(() => document.querySelectorAll('.sheet').forEach(s => { s.scrollTop = 0; }));
  diff(`${label} mock|theme`, await boxes(m, roots), await boxes(t, rootsTheme));
  const tm = await words(m, roots), tt = await words(t, rootsTheme);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage.slice(0, 60), s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.opacity].join('|'); }), sel);
async function looks(label, m, t, sels) {
  // the pointer rests where the last click left it, and a link under it would show its hover colour on one page only
  await m.mouse.move(1, 1); await t.mouse.move(1, 1);
  // ... and the hover colour it leaves fades out over a moment: read the looks once nothing is still changing
  for (const p of [m, t]) await p.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))));
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
const expect = (label, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${label}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const THEME = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();
  put();
  const AT = 6;                                          // the mock's "Key words for body plans": the step the sample learner is at
  const link = i => `courses/caps-11-life-sciences/step/${steps[i]}/`;
  const mockLink = (i, tutor) => `${MOCK}course.html?subject=${encodeURIComponent(SUBJECT)}&l=${i}${tutor ? '&as=tutor' : ''}`;
  const ROOTS = '.rail,.content';
  const HIDE = '.mock-tools,.tour-link.full{display:none!important}';

  for (const [w, h] of sizes) {
    const phone = w <= 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(8000);
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + EXTRA }); });
    await ctx.route(/youtube|vimeo|sharepoint|\.mp4/, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>elsewhere</title>' }));
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const at = `${w}`;
    who = `made${WHO}`; put();
    const both = async f => { await f(m); await f(t); };
    const topics = async on => { if (phone) await both(async p => { if ((await p.evaluate(() => document.getElementById('topics').classList.contains('open'))) !== on) { await p.click(on ? '#topics-btn' : '#rail-x'); await p.waitForTimeout(450); } }); };   // the drawer (owner, 26 Dec): the Topics button opens it, its cross closes it
    const toast = p => p.evaluate(() => { const x = document.querySelector('.toast.show'); return x ? x.textContent : ''; });

    // ----- the course as its tutor sees it -----
    await m.goto(MOCK + 'index.html'); await m.evaluate(() => localStorage.clear());
    await m.goto(mockLink(AT, true)); await settle(m); await m.addStyleTag({ content: HIDE });
    await t.goto(THEME + link(AT));
    await same(`${at} the tutor's view`, m, t, ROOTS);
    await topics(true);
    await same(`${at} the tutor's topic list`, m, t, ROOTS);
    await looks(`${at} the tutor's view`, m, t, ['.prog.team span', '.prog.team a', '.topic li .eye', '.icon-btn.eye-btn', '.topic li a']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/eye-${w}.png` });
    expect(`${at} the eyes`, await t.evaluate(() => [document.querySelectorAll('.topic li .eye').length, document.querySelectorAll('.eye-btn').length, document.querySelector('.eye-btn').value, document.querySelector('.eye-btn').getAttribute('aria-label'), document.querySelector('.eye-btn').title, document.querySelector('.prog.team span').textContent]), [steps.length, 1, `hide:${steps[AT]}`, 'Hide Key words for body plans from learners', 'Hide from learners', `${steps.length} lessons. None hidden.`]);

    // ----- a step hidden from the topic list: the one after the open step -----
    const place = await t.evaluate(id => [...document.querySelectorAll('.topic.open li .eye')].findIndex(b => b.value.endsWith(':' + id)), steps[AT + 1]);
    await m.click(`.topic.open li .eye >> nth=${place}`); await t.click(`.topic.open li .eye >> nth=${place}`);
    await t.waitForFunction(() => document.querySelectorAll('.topic li.off').length === 1);
    await same(`${at} one step hidden`, m, t, ROOTS);
    await looks(`${at} one step hidden`, m, t, ['.prog.team span', '.topic li.off a', '.topic li.off .eye', '.topic li.off .kind']);
    expect(`${at} after the eye in the list`, [await toast(m), await toast(t), hidden(), await t.evaluate(() => [location.pathname + location.search, document.activeElement.value || '', document.activeElement.className, document.activeElement.getAttribute('aria-pressed'), document.activeElement.title, document.getElementById('topics').classList.contains('open')]), posts],
      ['This step is hidden from learners.', 'This step is hidden from learners.', [AT + 1], ['/' + link(AT), `show:${steps[AT + 1]}`, 'eye', 'true', 'Hidden from learners. Show it again.', phone], [`/${link(AT)} post=sxp_eye:hide:${steps[AT + 1]}`]]);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/eye-hidden-${w}.png` });
    await topics(false);

    // ----- the open step hidden from its corner, then shown again -----
    await m.click('.eye-btn'); await t.click('.eye-btn');
    await t.waitForFunction(() => !!document.querySelector('.lesson-head .hid'));
    await same(`${at} the open step hidden`, m, t, ROOTS);
    await looks(`${at} the open step hidden`, m, t, ['.icon-btn.eye-btn', '.state.off', '.lesson-head h2', '.lesson-head .where']);
    expect(`${at} after the eye in the corner`, [await toast(t), hidden(), await t.evaluate(() => [document.activeElement.className, document.activeElement.value, document.querySelector('.hid').textContent, document.querySelector('.prog.team span').textContent])], ['This step is hidden from learners.', [AT, AT + 1], ['icon-btn eye-btn', `show:${steps[AT]}`, 'Hidden From Learners', `${steps.length} lessons. 2 hidden from learners.`]]);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/eye-open-hidden-${w}.png` });
    await m.click('.eye-btn'); await t.click('.eye-btn');
    await t.waitForFunction(() => !document.querySelector('.lesson-head .hid'));
    await same(`${at} the open step shown again`, m, t, ROOTS);
    expect(`${at} after it is shown again`, [await toast(m), await toast(t), hidden()], ['Learners can see this step again.', 'Learners can see this step again.', [AT + 1]]);
    // a topic opened by hand stays open when an eye is pressed, and still opens and closes afterwards
    await topics(true);
    await t.click('.topic:not(.open) > button >> nth=0');
    const opened = await t.evaluate(() => document.querySelectorAll('.topic.open').length);
    await t.click(`.topic.open li .eye >> nth=0`);
    await t.waitForFunction(() => document.querySelectorAll('.topic li.off').length === 2);
    await t.click('.topic.open > button >> nth=0');
    expect(`${at} the topics around an eye`, [opened, await t.evaluate(() => [document.querySelectorAll('.topic.open').length, document.querySelector('.topic > button').getAttribute('aria-expanded')])], [2, [1, 'false']]);
    await t.click('.topic:not(.open) > button >> nth=0');
    await t.click(`.topic.open li .eye >> nth=0`);
    await t.waitForFunction(() => document.querySelectorAll('.topic li.off').length === 1);
    await topics(false);

    // ----- the learner: the hidden step is gone from the list, not counted, and passed over -----
    who = 'learner';
    await m.goto(mockLink(AT, false)); await settle(m); await m.addStyleTag({ content: HIDE });
    await t.goto(THEME + link(AT));
    await topics(true);
    await same(`${at} the learner's topic list`, m, t, '.rail');
    expect(`${at} the learner's page`, await t.evaluate(() => [document.querySelector('.prog span').textContent, document.querySelectorAll('.eye, .eye-btn, .off, #eye-form').length, document.getElementById('nextl').getAttribute('href')]), [`6 of ${steps.length - 1} lessons done`, 0, '/' + link(AT + 2)]);
    const gone = await t.goto(THEME + link(AT + 1));
    expect(`${at} the learner asks for the hidden step`, new URL(t.url()).pathname, '/' + link(AT));
    await m.evaluate(() => localStorage.removeItem('sxp-hidden-v1'));

    // ----- the background way fails: the form goes the plain way, and the page comes back with the line -----
    who = `made${WHO}`; put();
    await t.goto(THEME + link(AT)); await settle(t);
    fail = 1;
    await Promise.all([t.waitForURL(/did=hidden|step\/\d+\/$/), t.click('.eye-btn')]);
    await t.waitForFunction(() => !!document.querySelector('.lesson-head .hid'));
    await settle(t);
    expect(`${at} when the background way fails`, [hidden(), await toast(t), await t.evaluate(() => location.search), posts.length], [[AT], 'This step is hidden from learners.', '', 2]);

    if (quiet.filter(x => !/500/.test(x)).length) errors.push(`${at} the browser reported: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();
  }

  // ----- JavaScript off: the eye is a button of a form, and the line shows when the page comes back -----
  {
    who = `made${WHO}`; put();
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
    ctx.setDefaultTimeout(8000);
    const t = await ctx.newPage();
    await t.goto(THEME + link(AT));
    await Promise.all([t.waitForURL(/did=hidden/), t.click('.eye-btn')]);
    expect('JavaScript off, the open step hidden', [hidden(), await t.locator('noscript .toast').innerText(), await t.locator('.hid').innerText(), await t.locator('.eye-btn').getAttribute('value')], [[AT], 'This step is hidden from learners.', 'Hidden From Learners', `show:${steps[AT]}`]);
    await Promise.all([t.waitForURL(/did=shown/), t.click('.topic li.off .eye')]);
    expect('JavaScript off, shown again', [hidden(), await t.locator('noscript .toast').innerText(), await t.locator('.hid').count()], [[], 'Learners can see this step again.', 0]);
    await ctx.close();
  }

  await b.close();
  server.close();
  console.log('the eye compared with the mock: errors', JSON.stringify(errors, null, 1));
})().catch(e => { console.log('the eye compared with the mock: errors', JSON.stringify(errors.concat(String(e.stack || e).slice(0, 600)), null, 1)); server.close(); process.exit(1); });
