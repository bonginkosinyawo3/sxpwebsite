// Compares Class Plans on the live site (page-class-plans.php, drawn by the WordPress stand-in) with the mock's
// class-plans.html (port 8765), box by box and word by word, at five screen sizes: the list with every plan posted,
// with one lesson still without a plan, and with no lessons ahead; the form of a lesson that has a plan and of one
// that has none, the form with no topic, and with files chosen. Beside the mock too: a tutor's Home down to its
// Class Plans (tutor.html), and what a learner then reads, in Upcoming Live Lessons and in Class Details (live.html).
// Then what the mock cannot show: the form opened by its own address, files the page will not take, a plan saved with
// real files sent to the stand-in, a file taken off again, the button while it saves, and the page with JavaScript off.
// The pages are served by this script itself, on a port of its own, so the form reaches the plugin as it would on the site.
// Who may post what, and every refusal, is checked in plan-cases.js.
// Usage: node compare-plans.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockPlans, MATERIALS_AS_BUILT } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'plan-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's tutor (Lerato Khumalo, Life Sciences) and the mock's sample plans, at the mock's moment ----------
const WHO = 61;
// What is added to the mock's data, on the mock's page and for the site made from it. `kind`: all (every lesson has
// its plan), some (Saturday's lesson has none yet), none (the tutor has no lessons ahead).
const extra = kind => 'SXP.now=new Date(2027,1,9,14,10);' + MATERIALS_AS_BUILT
  + (kind === 'some' ? "SXP.timetable.filter(function(s){return s.subject==='Life Sciences'&&s.day===6;}).forEach(function(s){delete s.plan;});" : '')
  + (kind === 'none' ? 'SXP.team.tutor.subjects=[];' : '');
function site(kind) {
  const M = siteFromMock(extra(kind));
  M.site.users = { [WHO]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['tutor_instructor'], registered: '2027-01-10 09:30:00' } };
  M.site.usermeta[WHO] = { _tutor_instructor_course_id: kind === 'none' ? [] : [String(M.ids['Life Sciences'])] };
  addMockPlans(M, { by: WHO });
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the dashboard's pages answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, posts = [], who = `made${WHO}`, kind = 'all', slow = 0;
const put = k => { kind = k; fs.writeFileSync(db, JSON.stringify(site(k))); posts = []; };
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
function parts(body, type) {
  // a form as a browser sends it: text boxes as post=, each file as a real file the stand-in reads
  const args = [];
  const m = /boundary=(.+)$/.exec(type || '');
  if (!m) { for (const [k, v] of new URLSearchParams(body.toString('utf8'))) args.push(`post=${k}:${v}`); return args; }
  const mark = Buffer.from('--' + m[1]);
  let at = body.indexOf(mark);
  while (at >= 0) {
    const next = body.indexOf(mark, at + mark.length);
    if (next < 0) break;
    const one = body.subarray(at + mark.length + 2, next - 2), cut = one.indexOf('\r\n\r\n');
    const head = one.subarray(0, cut).toString('utf8'), value = one.subarray(cut + 4);
    const name = (/name="([^"]*)"/.exec(head) || [])[1], sent = /filename="([^"]*)"/.exec(head);
    if (sent) { if (sent[1]) { const f = path.join(work, `sent-${++visits}.bin`); fs.writeFileSync(f, value); args.push(`photo=${name}:${sent[1]}:${f}`); } }
    else args.push(`post=${name}:${value.toString('utf8')}`);
    at = next;
  }
  return args;
}
const PAGES = { '/class-plans/': 'class-plans', '/dashboard/': 'dashboard', '/live-lessons/': 'live-lessons' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    if (!PAGES[url.pathname]) {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8', '.pdf': 'application/pdf' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }); return res.end(fs.readFileSync(file));
    }
    const sent = req.method === 'POST' ? parts(Buffer.concat(chunks), req.headers['content-type']) : [];
    if (req.method === 'POST') posts.push(sent.map(a => a.replace(/^photo=([\w\[\]]+):([^:]*):.*$/, 'file=$1:$2')).join(' '));
    const page = path.join(work, `page-${++visits}.html`);
    const run = spawnSync('php', [shim, theme, 'named', page, `slug=${PAGES[url.pathname]}`, `db=${db}`, 'tutor', `user=${who}`, 'now=2027-02-09T14:10', ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
    if (run.status !== 0 || /Warning|Notice|Deprecated|Fatal/.test(run.stderr + run.stdout)) errors.push(`the stand-in gave a PHP notice or stopped on ${req.method} ${req.url}: ${(run.stderr + run.stdout).trim().slice(0, 240)}`);
    const body = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '';
    const to = /^REDIRECT (.*)$/m.exec(body);
    const answer = () => {
      if (to) { res.writeHead(303, { location: to[1] }); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(body);
    };
    slow && req.method === 'POST' ? setTimeout(answer, slow) : answer();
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
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,template,style,#days,#home'))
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
  // the hover colour it leaves fades out over a moment: read the looks once nothing is still changing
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
  const file = (name, bytes) => { const f = path.join(work, name); fs.writeFileSync(f, bytes); return f; };
  const PDF = Buffer.from('%PDF-1.4 a sample'), ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4, 0x14, 0, 6, 0]), Buffer.from('a sample')]);
  const SAT = 'caps-11-life-sciences-20270213-1645', TUE = 'caps-11-life-sciences-20270209-1800';
  const plans = () => Object.entries(now().posts).filter(([, p]) => p.type === 'sxp_class_plan');
  const planOf = name => { const s = now(), id = Object.keys(s.posts).find(i => s.posts[i].type === 'sxp_class_plan' && (s.meta[i] || {})._sxp_plan_key === name); return id ? { id: +id, post: s.posts[id], kept: s.meta[id]._sxp_plan, files: s.meta[id]._sxp_plan.files.map(f => s.posts[f] ? `${s.posts[f].title}|${s.posts[f].url}|${s.posts[f].parent}` : 'gone') } : null; };

  for (const [w, h] of sizes) {
    const phone = w <= 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(8000);
    // the mock at the same moment and with the same plans as the site
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + extra(kind) }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    // the mock's page as the tutor whose dashboard is open, with nothing saved in this browser, and without its "Mock only" lines
    const mockAt = async (page, saved = {}) => {
      await m.goto(MOCK + 'index.html');
      await m.evaluate(saved => { localStorage.clear(); localStorage.setItem('sxp-team-v1', JSON.stringify({ apps: { 101: { unlocked: true } }, ...saved })); }, saved);
      await m.goto(MOCK + page); await settle(m);
      await m.addStyleTag({ content: '.mock-tools,.tour-link.full{display:none!important}' });
    };
    const at = `${w}`;
    const LIST = ['.topbar h1', '.topbar .sub', '.sec-head h2', '.sec-head .date', '.lesson .when b', '.lesson .when span', '.lesson h3', '.lesson p', '.lesson .btn'];
    const FORM = ['.team-sheet', '.team-sheet h2', '.team-sheet .when', '.team-sheet .ic', '.team-sheet label', '.team-sheet #p-topic', '.team-sheet textarea', '.team-sheet .f-hint', '.team-sheet .sheet-foot .btn', '.team-sheet #p-add'];
    const ROWS = ['.as-files li', '.as-files span', '.as-files b', '.as-files .quiet'];

    // ----- every lesson has its plan: the list, then the form of the first -----
    who = `made${WHO}`; put('all');
    await mockAt('class-plans.html');
    await t.goto(THEME + 'class-plans/');
    await same(`${at} the list`, m, t, '.content');
    await looks(`${at} the list`, m, t, LIST);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/plans-${w}.png`, fullPage: true });
    expect(`${at} the menu marks`, await t.evaluate(phone => [...document.querySelectorAll(phone ? '.tabbar a.active' : '.side nav a.active')].map(a => `${a.dataset.key} ${a.getAttribute('href')}`).join(), phone), 'plans /class-plans/');
    expect(`${at} the rows' buttons`, await t.evaluate(() => [...document.querySelectorAll('.cplan .btn')].map(a => `${a.textContent} ${a.getAttribute('href')}`)), [`Edit Plan /class-plans/?plan=${TUE}`, `Edit Plan /class-plans/?plan=${SAT}`, 'Edit Plan /class-plans/?plan=caps-11-life-sciences-20270215-1950']);

    await m.click('[data-i="0"]');
    await Promise.all([t.waitForURL(/plan=/), t.click('.cplan .btn >> nth=0')]);
    await same(`${at} the form`, m, t, '#team-sheet', '#plan-sheet');
    await looks(`${at} the form`, m, t, FORM.concat(ROWS));
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/plans-form-${w}.png` });
    expect(`${at} the form open`, await t.evaluate(() => [document.activeElement.className, document.body.style.overflow, document.querySelectorAll('.cplan').length, document.querySelector('#p-pick').hidden, document.querySelectorAll('#p-files input[name="keep[]"]').length]), ['sheet-close', 'hidden', 3, true, 4]);
    // no topic: said on the page, nothing sent
    await m.fill('#p-topic', ''); await t.fill('#p-topic', '   ');
    await m.click('#team-sheet button[type=submit]'); await t.click('#p-save');
    await t.fill('#p-topic', ''); await t.click('#p-save');
    await same(`${at} the form with no topic`, m, t, '#team-sheet', '#plan-sheet');
    await looks(`${at} the form with no topic`, m, t, ['.team-sheet .field.bad input', '.team-sheet .f-err']);
    if (posts.length) errors.push(`${at} a form with no topic was sent: ${posts.join(' / ')}`);
    // Escape goes back to the list
    await Promise.all([t.waitForURL(u => !/plan=/.test(String(u))), t.keyboard.press('Escape')]);
    expect(`${at} after Escape`, await t.evaluate(() => [location.pathname + location.search, !!document.getElementById('plan-sheet'), document.body.style.overflow]), ['/class-plans/', false, '']);

    // ----- a tutor's Home down to its Class Plans -----
    await mockAt('tutor.html');
    await t.goto(THEME + 'dashboard/');
    // (what waits, above Class Plans since 22 Dec, depends on each side's task logs: team-cases.js checks it)
    const top = p => p.evaluate(() => [...document.querySelectorAll('#home section.sec')].filter(s => s.querySelector('h2').firstChild.textContent.trim() !== 'Class Plans').forEach(s => s.remove()));
    await top(m); await top(t);
    await same(`${at} the tutor's Home`, m, t, '#home');
    await looks(`${at} the tutor's Home`, m, t, ['#home .sec-head h2', '#home .sec-head a', '.next', '.next h2', '.next p', '.next .btn', '.lesson .when b', '.lesson .when span', '.lesson h3', '.lesson p', '.lesson .btn']);
    if (w === 1440 || w === 390) { await t.goto(THEME + 'dashboard/'); await settle(t); await t.screenshot({ path: `${out}/plans-home-${w}.png`, fullPage: true }); }

    // ----- what a learner reads: the topic in the list, and the plan in Class Details -----
    who = 'learner';
    await m.goto(MOCK + 'index.html'); await m.evaluate(() => localStorage.clear());
    await m.goto(MOCK + 'live.html'); await settle(m);
    await m.addStyleTag({ content: '.mock-tools,.tour-link.full{display:none!important}' });
    await t.goto(THEME + 'live-lessons/');
    await t.addStyleTag({ content: '.tour-link.full{display:none!important}' });
    await same(`${at} the learner's list`, m, t, '.content');
    await m.click('.lesson >> nth=0', { position: { x: 30, y: 20 } }); await t.click('.lesson >> nth=0', { position: { x: 30, y: 20 } });
    await same(`${at} the learner's Class Details`, m, t, '.sheet,.sheet-bg');
    await looks(`${at} the learner's Class Details`, m, t, ['.sheet .topic', '.sheet .posted', '.sheet .about', '.sheet h4', '.sheet .outline li', '.sheet .resources a', '.sheet .resources .ft', '.sheet-foot .status', '.sheet-foot .btn']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/plans-class-${w}.png` });
    expect(`${at} the materials' links`, await t.evaluate(() => [...document.querySelectorAll('#class-sheet .resources a')].map(a => `${a.textContent}|${a.getAttribute('href')}|${a.dataset.file || ''}`)),
      ['PPTClass slides|/wp-content/uploads/2027/01/body-plans-class-slides.pptx|/wp-content/uploads/2027/01/body-plans-class-slides.pptx', 'DOCLesson notes|/wp-content/uploads/2027/01/body-plans-lesson-notes.docx|/wp-content/uploads/2027/01/body-plans-lesson-notes.docx',
        'XLSPhyla comparison table|/wp-content/uploads/2027/01/phyla-comparison-table.xlsx|/wp-content/uploads/2027/01/phyla-comparison-table.xlsx', 'PDFPractice questions|/wp-content/uploads/2027/01/body-plans-practice-questions.pdf|/wp-content/uploads/2027/01/body-plans-practice-questions.pdf']);
    await m.keyboard.press('Escape'); await t.keyboard.press('Escape');

    // ----- one lesson without a plan: the list, its empty form, files chosen, the plan saved -----
    who = `made${WHO}`; put('some');
    await mockAt('class-plans.html');
    await t.goto(THEME + 'class-plans/');
    await same(`${at} the list with a plan missing`, m, t, '.content');
    await looks(`${at} the list with a plan missing`, m, t, LIST);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/plans-some-${w}.png`, fullPage: true });
    await m.click('[data-i="1"]');
    await Promise.all([t.waitForURL(/plan=/), t.click('.cplan .btn >> nth=1')]);
    await same(`${at} the empty form`, m, t, '#team-sheet', '#plan-sheet');
    expect(`${at} the empty form's address`, await t.evaluate(() => [location.search, document.getElementById('plan-form').getAttribute('action'), document.getElementById('p-files').hidden]), [`?plan=${SAT}`, `/class-plans/?plan=${SAT}`, true]);
    // files the page will not take: another kind, one over the limit, more than a plan takes
    const said = () => t.evaluate(() => { const e = document.querySelector('[data-f="files"] .f-err'); return [e.hidden ? '' : e.textContent, document.querySelectorAll('#p-files li').length, document.getElementById('p-pick').files.length]; });
    await t.setInputFiles('#p-pick', file('notes.txt', Buffer.from('plain words')));
    expect(`${at} a text file chosen`, await said(), ['Add PDF, Word, PowerPoint or Excel files, or JPG or PNG pictures.', 0, 0]);
    await t.evaluate(() => { document.getElementById('plan-sheet').dataset.max = '10'; });
    await t.setInputFiles('#p-pick', file('heavy.pdf', PDF));
    expect(`${at} a file over the limit`, await said(), ['A file is too big. The limit is 20 MB for each file.', 0, 0]);
    await t.evaluate(() => { document.getElementById('plan-sheet').dataset.max = '20971520'; });
    await t.setInputFiles('#p-pick', [1, 2, 3, 4, 5, 6, 7].map(n => file(`sheet-${n}.pdf`, PDF)));
    expect(`${at} seven files chosen`, await said(), ['A class plan takes up to 6 files.', 6, 6]);
    for (let n = 0; n < 6; n++) await t.click('#p-files [data-drop] >> nth=0');
    expect(`${at} the six taken off again`, await said(), ['', 0, 0]);
    // the plan typed and two files chosen, one after the other, on both pages
    const typed = { '#p-topic': `Porifera and Cnidaria ${w}`, '#p-about': 'A closer look at the first two phyla.', '#p-outline': 'Porifera\n\n  Cnidaria  \nLabelled diagrams', '#p-prep': 'Print the diagram sheet.' };
    for (const p of [m, t]) {
      for (const [box, v] of Object.entries(typed)) await p.fill(box, v);
      await p.setInputFiles('#p-pick', file('Diagram sheet.pdf', PDF));
      await p.setInputFiles('#p-pick', [file('Old notes.docx', ZIP), file('Phyla table.xlsx', ZIP)]);
    }
    await same(`${at} the form with files`, m, t, '#team-sheet', '#plan-sheet');
    await looks(`${at} the form with files`, m, t, ROWS);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/plans-files-${w}.png` });
    await m.click('#p-files [data-drop] >> nth=1'); await t.click('#p-files [data-drop] >> nth=1');
    await same(`${at} the form with one file taken off`, m, t, '#team-sheet', '#plan-sheet');
    // saved: the button waits, then the list with the line, and the plan on the site with its two files
    slow = 600;
    await m.click('#team-sheet button[type=submit]');
    await t.click('#p-save', { noWaitAfter: true });
    expect(`${at} while it saves`, await t.evaluate(() => [document.getElementById('p-save').textContent, document.getElementById('p-save').disabled]), ['Saving', true]);
    await t.waitForURL(u => !/plan=/.test(String(u)));
    slow = 0;
    await settle(t);
    expect(`${at} after the save`, await t.evaluate(() => [location.pathname + location.search, (document.querySelector('.toast.show') || {}).textContent || '', !!document.getElementById('plan-sheet')]), ['/class-plans/', 'Class plan saved.', false]);
    await same(`${at} the list after the save`, m, t, '.content');
    expect(`${at} what was sent`, posts, [`post=sxp_plan:save post=code:${(posts[0].match(/post=code:(\S+)/) || [])[1]} post=topic:${typed['#p-topic']} post=about:${typed['#p-about']} post=outline:Porifera\r\n\r\n  Cnidaria  \r\nLabelled diagrams post=prep:${typed['#p-prep']} file=materials[]:Diagram sheet.pdf file=materials[]:Phyla table.xlsx`]);
    let plan = planOf(SAT);
    expect(`${at} the plan kept`, plan && [plan.post.title, plan.post.author, plan.post.status, plan.kept.about, plan.kept.outline, plan.kept.prep, plan.files], [typed['#p-topic'], WHO, 'publish', typed['#p-about'], ['Porifera', 'Cnidaria', 'Labelled diagrams'], typed['#p-prep'], plan ? [`Diagram sheet|/wp-content/uploads/2027/02/Diagram-sheet.pdf|${plan.id}`, `Phyla table|/wp-content/uploads/2027/02/Phyla-table.xlsx|${plan.id}`] : []]);
    expect(`${at} one plan for each lesson`, plans().filter(([i]) => now().meta[i]._sxp_plan_key.startsWith('caps-11-life-sciences-2027021')).length, 3);
    // opened again: the two files are listed; one is taken off, another added, and the plan saved again
    posts = [];
    await Promise.all([t.waitForURL(/plan=/), t.click('.cplan .btn >> nth=1')]);
    await settle(t);
    expect(`${at} the saved plan in its form`, await t.evaluate(() => [...document.querySelectorAll('#plan-form input:not([type=hidden]):not([type=file]), #plan-form textarea')].map(e => e.value).concat([...document.querySelectorAll('#p-files li')].map(li => li.querySelector('span').textContent + ' ' + li.querySelector('b').textContent))),
      [typed['#p-topic'], typed['#p-about'], 'Porifera\nCnidaria\nLabelled diagrams', typed['#p-prep'], 'PDF Diagram sheet', 'XLS Phyla table']);
    const first = plan ? plan.kept.files[0] : 0;
    await t.click('#p-files [data-drop] >> nth=0');
    await t.setInputFiles('#p-pick', file('Cnidaria picture.png', Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('a sample')])));
    expect(`${at} the files before the second save`, await t.evaluate(() => [...document.querySelectorAll('#p-files li')].map(li => li.querySelector('span').textContent + ' ' + li.querySelector('b').textContent)), ['XLS Phyla table', 'PNG Cnidaria picture']);
    await Promise.all([t.waitForURL(u => !/plan=/.test(String(u))), t.click('#p-save')]);
    plan = planOf(SAT);
    expect(`${at} the plan after the second save`, plan && [plan.files, !!now().posts[first]], [plan ? [`Phyla table|/wp-content/uploads/2027/02/Phyla-table.xlsx|${plan.id}`, `Cnidaria picture|/wp-content/uploads/2027/02/Cnidaria-picture.png|${plan.id}`] : [], false]);
    expect(`${at} the second save did not make a second plan`, plans().length, plans().filter(([i]) => now().meta[i]._sxp_plan_key).length);

    // ----- no lessons ahead -----
    put('none');
    await mockAt('class-plans.html');
    await t.goto(THEME + 'class-plans/');
    await same(`${at} no lessons`, m, t, '.content');
    await looks(`${at} no lessons`, m, t, ['.card.empty']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/plans-none-${w}.png`, fullPage: true });

    if (quiet.length) errors.push(`${at} the browser reported: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();
  }

  // ----- JavaScript off: the form opens by its link, the file box shows, and the plan saves -----
  {
    who = `made${WHO}`; put('some');
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    ctx.setDefaultTimeout(8000);
    const t = await ctx.newPage();
    await t.goto(THEME + 'class-plans/');
    await Promise.all([t.waitForURL(/plan=/), t.click('.cplan .btn >> nth=1')]);
    const seen = await t.locator('#plan-sheet').evaluate(s => [getComputedStyle(s).display !== 'none', getComputedStyle(document.getElementById('p-pick')).display, getComputedStyle(document.getElementById('p-add')).display]);
    expect('JavaScript off, the form', seen, [true, 'block', 'none']);
    await t.fill('#p-topic', 'Typed with JavaScript off');
    await t.setInputFiles('#p-pick', path.join(work, 'Diagram sheet.pdf'));
    await Promise.all([t.waitForURL(/did=saved/), t.click('#p-save')]);
    expect('JavaScript off, after the save', [await t.locator('noscript .toast').innerText(), await t.locator('.cplan >> nth=1').locator('p').innerText(), await t.locator('.cplan >> nth=1').locator('.btn').innerText()], ['Class plan saved.', 'Typed with JavaScript off', 'Edit Plan']);
    await t.screenshot({ path: `${out}/plans-no-js-390.png`, fullPage: true });
    await Promise.all([t.waitForURL(/plan=/), t.click('.cplan .btn >> nth=1')]);
    await Promise.all([t.waitForURL(u => !/plan=/.test(String(u))), t.click('#plan-sheet .sheet-foot a')]);
    await ctx.close();
  }

  await b.close();
  server.close();
  console.log('class plans compared with the mock: errors', JSON.stringify(errors, null, 1));
})().catch(e => { console.log('class plans compared with the mock: errors', JSON.stringify(errors.concat(String(e.stack || e).slice(0, 600)), null, 1)); server.close(); process.exit(1); });
