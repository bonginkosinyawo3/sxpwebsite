// Compares Demo Reviews on the live site (page-demo-reviews.php, drawn by the WordPress stand-in) with the mock's
// reviews.html and review.html (port 8765), box by box and word by word, at five screen sizes, as a Subject Advisor,
// an administrator and a director: the lists; the review form, empty, with a part missing, with a draft saved and
// read again, and submitted; the finished review as each of them reads it; a video still with the Subject Advisor;
// a decided application and one whose video was asked for again; the director's outcome, not chosen and recorded;
// and the rows on each one's Home that lead here (team.html).
// Then what the mock cannot show: the draft saved in the background and when that fails, and the whole way with
// JavaScript off. The pages are served by this script itself, on a port of its own, so the forms reach the plugin
// as they would on the site. Who may do what, and every refusal, is checked in review-cases.js.
// Usage: node compare-reviews.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockApplications } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'review-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's applications, and the mock's Subject Advisor, administrator and director, at the mock's moment ----------
const SA = 71, ADMIN = 72, DIRECTOR = 73;
const extra = 'SXP.now=new Date(2027,1,9,14,10);';
function site() {
  const M = siteFromMock(extra);
  const person = (login, name, roles) => ({ user_login: `${login}@example.com`, user_email: `${login}@example.com`, display_name: name, first_name: name.split(' ')[0], last_name: name.split(' ')[1], roles, registered: '2026-12-01 08:00:00' });
  M.site.users = { [SA]: person('palesa', 'Palesa Mokoena', ['sxp_subject_advisor']), [ADMIN]: person('zanele', 'Zanele Dube', ['sxp_va']), [DIRECTOR]: person('sizwe', 'Sizwe Ndlovu', ['administrator']) };
  M.site.usermeta[SA] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[DIRECTOR] = { sxp_director: '1' };
  addMockApplications(M, { advisor: SA, director: DIRECTOR });
  // a tutor agreement is uploaded, as it will be (see put): without one the director's card says so (review-cases.js)
  M.site.options.sxp_settings = { notify_email: 'admin@example.com' };
  // a Proof of Payment to check, so that a VA's Home has a row under Awaiting Your Action to hold against the mock's
  M.site.posts[901] = { type: 'sxp_registration', status: 'private', title: 'A registration' };
  M.site.meta[901] = { _sxp_status: 'proof_uploaded', _sxp_year: '2027', _sxp_email: 'family@example.com' };
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the dashboard's pages answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, posts = [], who = `made${SA}`, failNext = false;
// The agreement is uploaded under Registrations, Settings, as a director does it: a made-up sample (agreement-kit.js).
const kit = require('./agreement-kit.js');
let sample = null;
const put = () => {
  fs.writeFileSync(db, JSON.stringify(site()));
  sample = sample || kit.files(work);
  const run = spawnSync('php', [shim, theme, 'named', path.join(work, 'upload.html'), 'slug=x', `db=${db}`, 'tutor', 'now=2027-02-09T09:00', ...kit.uploadArgs(sample)], { encoding: 'utf8' });
  if (run.status !== 0) errors.push(`the agreement could not be uploaded: ${run.stderr.trim().slice(0, 240)}`);
  posts = [];
};
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const kept = (id, name) => { const v = (now().meta[id] || {})['_sxp_' + name]; try { return typeof v === 'string' && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch (e) { return v; } };
const PAGES = { '/demo-reviews/': 'demo-reviews', '/dashboard/': 'dashboard' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    // the video's own address: answered with nothing to play
    if (url.pathname === '/wp-admin/admin-post.php') { res.writeHead(200, { 'content-type': 'video/mp4' }); return res.end(); }
    if (!PAGES[url.pathname]) {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }); return res.end(fs.readFileSync(file));
    }
    const sent = [];
    if (req.method === 'POST') {
      // a form as a browser sends it, with or without files: each box as post=
      const body = Buffer.concat(chunks), m = /boundary=(.+)$/.exec(req.headers['content-type'] || '');
      if (!m) { for (const [k, v] of new URLSearchParams(body.toString('utf8'))) sent.push(`post=${k}:${v}`); }
      else {
        for (const one of body.toString('utf8').split('--' + m[1]).slice(1, -1)) {
          const cut = one.indexOf('\r\n\r\n'), name = (/name="([^"]*)"/.exec(one.slice(0, cut)) || [])[1];
          if (name) sent.push(`post=${name}:${one.slice(cut + 4).replace(/\r\n$/, '')}`);
        }
      }
      posts.push(sent.filter(a => !/^post=code:/.test(a)).join(' '));
      if (failNext) { failNext = false; res.writeHead(500); return res.end('down'); }
    }
    const page = path.join(work, `page-${++visits}.html`);
    const run = spawnSync('php', [shim, theme, 'named', page, `slug=${PAGES[url.pathname]}`, `db=${db}`, 'tutor', `user=${who}`, 'now=2027-02-09T14:10', ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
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
// What is left out on both pages: the picture in the mock's player and the video in the live one (the box itself is
// compared) and the mock's "Mock only" lines. The Tutor Agreement card is on both pages since
// 23 Dec, and is compared with the rest; what the live one holds is also read by itself (agreement()).
// A form counts as the box it stands for: on the live site the review and the outcome are forms, so they work with
// JavaScript off; a button and a link that look the same count as the same too.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,template,style,#home,.player *,#rv-tools,#rv-tools *,.mock-tools'))
  .map(e => {
    const r = e.getBoundingClientRect(), tag = e.tagName.toLowerCase();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    return [(e.matches('.btn') ? 'press' : tag === 'form' ? 'div' : tag) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript, template, .player, #rv-tools, .mock-tools') && e.getClientRects().length) seen.push(t);
    }
    // what a form holds is not text on the page: what is typed, and which answers are picked, by their place
    for (const box of root.querySelectorAll('textarea')) if (box.getClientRects().length) seen.push(`[${box.value.replace(/\s+/g, ' ').trim()}]`);
    const picks = [...root.querySelectorAll('input[type=radio]')].map((r, i) => r.checked ? i : -1).filter(i => i >= 0);
    if (root.querySelector('input[type=radio]')) seen.push(`{${picks.join()}}`);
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
async function same(label, m, t, roots = '.content') {
  await settle(m); await settle(t);
  // the video stays at the top of a phone's screen as the page moves, so both pages are measured from the very top
  for (const p of [m, t]) { await p.evaluate(() => scrollTo({ top: 0, left: 0, behavior: 'instant' })); await p.waitForFunction(() => scrollY === 0); }
  diff(`${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage.slice(0, 60), s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.opacity].join('|'); }), sel);
async function looks(label, m, t, sels) {
  // the pointer rests where the last click left it, and what is under it would show its hover colour on one page only
  await m.mouse.move(1, 1); await t.mouse.move(1, 1);
  for (const p of [m, t]) { await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})))); }
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
const expect = (label, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${label}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
// the line a page says after something was done (it fades after a few seconds, so it is read as soon as it shows)
const toast = async p => { try { await p.waitForFunction(() => { const x = document.querySelector('.toast.show'); return x && x.textContent.trim(); }, null, { timeout: 4000 }); } catch (e) { return ''; } return p.evaluate(() => document.querySelector('.toast.show').textContent.trim()); };
// the live page's Tutor Agreement card: what it holds
const agreement = p => p.evaluate(() => { const a = document.getElementById('agree'); if (!a) return null; const got = [a.tagName, a.querySelector('h2').textContent, a.querySelector('.m').textContent, !!a.querySelector('button')]; return got; });
const said = (p, id) => p.evaluate(id => document.getElementById(id).textContent, id);

const LIST = ['.topbar h1', '.sec-head h2', '.as-rows', '.as-row', '.as-row h3', '.as-row p', '.as-row .ic', '.as-row .btn'];
const HEAD = ['.back-link', '.topbar h1', '.topbar .sub', '.tour-link', '.rv-video', '.player'];
const FORM = ['.as-card', '.as-card h2', '.as-card .m', '.as-ans label', '.as-ans .lv', '.field label', '.field textarea', '.f-hint', '.rv-foot .btn', '.rv-foot .say'];
const RESULT = ['.as-result', '.as-result h2', '.as-result .m', '.as-card h2', '.as-card .m', '.as-ans .row', '.as-ans .row small', '.as-ans .tick', '.as-q .why', '.as-card > .why'];
const NOTES = ['Laptop with a writing pad. Neat handwriting.', 'Clear and calm.', 'Accurate throughout.', 'Checked in with the learner often.', 'Ready to teach.'];
const RATES = [4, 5, 4, 3, 5];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const THEME = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();

  for (const [w, h] of sizes) {
    const phone = w <= 900, at = `${w}`;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(8000);
    // the mock at the same moment as the site
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + extra }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error' && !/500/.test(x.text())) quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    put();
    await m.goto(MOCK + 'index.html'); await m.evaluate(() => localStorage.clear());
    // the mock's page without its "Mock only" lines; what was done in this browser is kept from page to page
    const mock = async page => { await m.goto(MOCK + page); await settle(m); await m.addStyleTag({ content: '.mock-tools{display:none!important}' }); };
    const live = async page => { await t.goto(THEME + page); await settle(t); };
    const marks = () => t.evaluate(phone => [...document.querySelectorAll(phone ? '.tabbar a.active' : '.side nav a.active')].map(a => a.dataset.key || 'more').join(), phone);
    // Home down to what waits here: the rows that lead to a review. The other lists (My Courses, Shortcuts, what
    // waits for the VAs, the set-up, the month) are compared elsewhere, and so are the rows with a count (an ATP
    // change to answer, a refund to approve, the office's rows): the mock shows samples and the site its own, so
    // their words are checked by team-cases.js and va-cases.js. Here the first row with a count is held against the
    // mock's for its look, and then those rows are left out of the word for word comparison.
    const top = p => p.evaluate(() => [...document.querySelectorAll('#home section.sec')].filter(s => !/^(Awaiting Your Action|Reviews Running Late)$/.test(s.querySelector('h2').firstChild.textContent.trim())).forEach(s => s.remove()));
    // the count beside a list's heading (the team's look, 25 Dec): the first one's look and where it sits by its heading. The number
    // itself is the mock's samples against the site's own rows, so the counts are then taken out with the counted rows
    const count = p => p.evaluate(() => { const n = document.querySelector('#home .sec-head h2 .tk-n'); if (!n) return null; const s = getComputedStyle(n), h = n.parentElement.getBoundingClientRect(), r = n.getBoundingClientRect(), before = n.previousSibling.textContent; return [s.color, s.backgroundColor, s.fontSize, s.fontWeight, s.borderRadius, s.paddingLeft, s.paddingRight, s.marginLeft, Math.round(r.height), Math.round(r.top - h.top), / $/.test(before), n.parentElement.firstChild.textContent.trim()]; });
    const office = async (label, setup) => {
      await looks(`${label}, the office's rows`, m, t, ['#home .as-row:first-child .ic.n', '#home .as-row:first-child .ic.n + div h3', '#home .as-row:first-child .ic.n + div p'].concat(setup ? ['#home .as-row.no-ic:first-child h3', '#home .as-row.no-ic:first-child p', '#home .as-row.no-ic:first-child .btn'] : []));
      // the first row of each list sits as the mock's does: the square, the words and the button, each where the mock has it.
      // For a VA it is the row both have, so that the button holds the same words and is as wide (on a phone it sits under them)
      const box = p => p.evaluate(name => ['.ic.n', '.no-ic'].map(k => { const row = [...document.querySelectorAll('#home .as-row')].find(r => k === '.no-ic' ? r.matches(k) : r.querySelector(k) && (!name || r.querySelector('h3').textContent === name)); if (!row) return null; const r = row.getBoundingClientRect(), q = s => { const e = row.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left - r.left), Math.round(b.width), Math.round(b.height)]; }; const rs = getComputedStyle(row), bs = getComputedStyle(row.querySelector('.btn')); return [Math.round(r.width), q('.ic'), q('h3') && q('h3')[0], q('.btn') && [Math.round(r.right - row.querySelector('.btn').getBoundingClientRect().right), q('.btn')[2]], rs.padding, rs.gap, rs.gridTemplateColumns.split(' ').length, bs.margin, Math.round(row.querySelector('h3').parentElement.getBoundingClientRect().top - r.top)]; }), setup ? '' : 'Registered With No Package');
      const bm = await box(m), bt = await box(t);
      if (JSON.stringify(bm) !== JSON.stringify(bt)) errors.push(`${label}, the office's rows sit differently: mock ${JSON.stringify(bm)} | theme ${JSON.stringify(bt)}`);
      if (w === 1440 || w === 390) { await t.screenshot({ path: `${out}/home-office-${w}.png`, fullPage: true }); }
    };
    const counted = p => p.evaluate(() => { document.querySelectorAll('#home .as-row').forEach(r => r.querySelector('.ic.n') && r.remove()); document.querySelectorAll('#home section.sec').forEach(s => { const l = s.querySelector('ul.as-rows'); if (l && !l.children.length) s.remove(); }); document.querySelectorAll('#home .tk-n').forEach(n => n.remove()); });
    const home = async (label, as) => { await mock(`team.html?as=${as}`); await live('dashboard/'); if (as !== 'sa') await office(label, as === 'director'); await top(m); await top(t); { const cm = await count(m), ct = await count(t); if (!cm || JSON.stringify(cm) !== JSON.stringify(ct)) errors.push(`${label}, the count beside a heading: mock ${JSON.stringify(cm)} | theme ${JSON.stringify(ct)}`); } await counted(m); await counted(t); await same(label, m, t, '#home'); await looks(label, m, t, ['#home .sec-head h2', '#home .sec-head a', '#home .as-row h3', '#home .as-row p']); };

    // ================= a Subject Advisor =================
    who = `made${SA}`;
    await home(`${at} a Subject Advisor's Home`, 'sa');
    expect(`${at} the Home's links`, await t.evaluate(() => [...document.querySelectorAll('#home .sec-head a, #home .as-row .btn')].map(a => `${a.textContent} ${a.getAttribute('href')}`)), ['View All /demo-reviews/', 'Start Review /demo-reviews/?id=97', 'Start Review /demo-reviews/?id=104']);
    await mock('reviews.html?as=sa'); await live('demo-reviews/');
    await same(`${at} a Subject Advisor's lists`, m, t);
    await looks(`${at} a Subject Advisor's lists`, m, t, LIST);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/reviews-sa-${w}.png`, fullPage: true });
    expect(`${at} the menu marks`, await marks(), 'reviews');
    expect(`${at} the rows' buttons`, await t.evaluate(() => [...document.querySelectorAll('.as-row .btn')].map(a => `${a.textContent} [${a.className}] ${a.getAttribute('href')}`)),
      ['Start Review [btn] /demo-reviews/?id=97', 'Start Review [btn] /demo-reviews/?id=104', 'View [btn btn-ghost] /demo-reviews/?id=98', 'View [btn btn-ghost] /demo-reviews/?id=92']);

    // ----- the review form -----
    await mock('review.html?id=104&as=sa'); await live('demo-reviews/?id=104');
    await same(`${at} the form`, m, t);
    await looks(`${at} the form`, m, t, HEAD.concat(FORM));
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/review-form-${w}.png` });
    expect(`${at} the form's page`, await t.evaluate(() => [document.querySelector('.back-link').getAttribute('href'), /admin-post\.php\?action=sxp_demo_video&id=104&_wpnonce=/.test(document.querySelector('.player video').getAttribute('src')), /action=sxp_demo_video&id=104&download=1&_wpnonce=/.test(document.querySelector('.tour-link').getAttribute('href')), document.querySelector('.player video').controls, document.getElementById('rv-form').getAttribute('action'), document.querySelectorAll('#rv-form input[type=radio]').length]),
      ['/demo-reviews/', true, true, true, '/demo-reviews/?id=104', 28]);
    expect(`${at} the menu marks on a review`, await marks(), 'reviews');
    // nothing filled in: said on the page, the first part marked, nothing sent
    await m.click('#rv-send'); await t.click('#rv-send');
    await same(`${at} nothing filled in`, m, t);
    await looks(`${at} nothing filled in`, m, t, ['.as-q.miss', '.rv-foot .say']);
    expect(`${at} nothing filled in says`, [await said(m, 'rv-say'), await said(t, 'rv-say'), posts.length], ['Please rate Teaching Methodology first.', 'Please rate Teaching Methodology first.', 0]);
    // a rating without its observations
    await m.check('input[name="r0"][value="4"]'); await t.check('input[name="rating_0"][value="4"]');
    expect(`${at} the line goes when something is picked`, [await said(m, 'rv-say'), await said(t, 'rv-say')], ['', '']);
    await m.click('#rv-send'); await t.click('#rv-send');
    expect(`${at} no observations says`, [await said(m, 'rv-say'), await said(t, 'rv-say'), posts.length], ['Please add your observations for Teaching Methodology.', 'Please add your observations for Teaching Methodology.', 0]);
    // two parts done, and a draft saved: the page stays where it is
    for (const [p, r] of [[m, 'r'], [t, 'rating_']]) { await p.fill('#n0', NOTES[0]); await p.check(`input[name="${r}1"][value="5"]`); await p.fill('#n1', NOTES[1]); }
    await t.evaluate(() => { window.__same = true; });
    await m.click('#rv-draft'); await t.click('#rv-draft');
    expect(`${at} a draft saved says`, [await toast(m), await toast(t)], ['Draft saved.', 'Draft saved.']);
    await same(`${at} a draft saved`, m, t);
    expect(`${at} a draft saved`, [await t.evaluate(() => [window.__same === true, location.pathname + location.search]), posts.length, /post=sxp_review:draft/.test(posts[0] || ''), (kept(104, 'review_draft') || {}).ratings, (kept(104, 'review_draft') || {}).notes.slice(0, 2), kept(104, 'review') || ''],
      [[true, '/demo-reviews/?id=104'], 1, true, [4, 5, 0, 0, 0], NOTES.slice(0, 2), '']);
    // the lists say so, and the draft is there again
    await mock('reviews.html?as=sa'); await live('demo-reviews/');
    await same(`${at} the lists with a draft`, m, t);
    expect(`${at} the draft's row`, await t.evaluate(() => { const r = document.querySelectorAll('.as-row')[1]; return [r.querySelector('p').textContent, r.querySelector('.btn').textContent]; }), ['Gr. 10 CAPS Life Sciences Tutor. Draft saved. Due Friday 12 February, in 3 days.', 'Continue Review']);
    await mock('review.html?id=104&as=sa'); await live('demo-reviews/?id=104');
    await same(`${at} the draft read again`, m, t);
    // the rest filled in, and submitted
    for (const [p, r] of [[m, 'r'], [t, 'rating_']]) {
      for (let i = 0; i < 5; i++) { await p.check(`input[name="${r}${i}"][value="${RATES[i]}"]`); await p.fill(`#n${i}`, NOTES[i]); }
      await p.check('input[name="rec"][value="0"]');
    }
    await m.click('#rv-send'); await t.click('#rv-send');
    expect(`${at} no comment says`, [await said(m, 'rv-say'), await said(t, 'rv-say'), posts.length], ['Please add your final comment.', 'Please add your final comment.', 1]);
    await m.fill('#n5', 'A good candidate.'); await t.fill('#n5', 'A good candidate.');
    await m.click('#rv-send'); await Promise.all([t.waitForSelector('.as-result'), t.click('#rv-send')]);
    expect(`${at} a review submitted says`, [await toast(m), await toast(t)], ['Your review was submitted.', 'Your review was submitted.']);
    await same(`${at} the review submitted`, m, t);
    await looks(`${at} the review submitted`, m, t, HEAD.concat(RESULT));
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/review-sent-${w}.png`, fullPage: true });
    const sent = kept(104, 'review') || {};
    expect(`${at} the review kept`, [await t.evaluate(() => [location.pathname + location.search, !!document.getElementById('rv-form'), !!document.getElementById('out')]), sent.ratings, sent.notes, sent.rec, sent.comment, sent.by, sent.name, kept(104, 'review_draft') || '', now().mail.length],
      [['/demo-reviews/?id=104', false, false], RATES, NOTES, 0, 'A good candidate.', SA, 'Palesa Mokoena', '', 1]);
    await mock('reviews.html?as=sa'); await live('demo-reviews/');
    await same(`${at} the lists after the review`, m, t);

    // ================= a VA (the office, not a director) =================
    who = `made${ADMIN}`;
    await home(`${at} a VA's Home`, 'va');
    await mock('reviews.html?as=va'); await live('demo-reviews/');
    await same(`${at} a VA's lists`, m, t);
    await looks(`${at} a VA's lists`, m, t, LIST);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/reviews-admin-${w}.png`, fullPage: true });
    // a VA's phone bar holds Demo Reviews (23 Dec), so it is marked there too
    expect(`${at} the menu marks for a VA`, await marks(), 'reviews');
    await mock('review.html?id=98&as=va'); await live('demo-reviews/?id=98');
    await same(`${at} a review as a VA reads it`, m, t);
    await looks(`${at} a review as a VA reads it`, m, t, HEAD.concat(RESULT));
    expect(`${at} a VA has no outcome to record`, await t.evaluate(() => [!!document.getElementById('out'), !!document.getElementById('rv-form')]), [false, false]);
    await mock('review.html?id=97&as=va'); await live('demo-reviews/?id=97');
    await same(`${at} a video still with the Subject Advisor`, m, t);
    await mock('review.html?id=92&as=va'); await live('demo-reviews/?id=92');
    expect(`${at} the agreement's card`, await agreement(t), ['DIV', 'Tutor Agreement', 'Waiting for Nandi Mthembu to sign.', false]);
    await same(`${at} an approved application`, m, t);
    await mock('review.html?id=99&as=va'); await live('demo-reviews/?id=99');
    await same(`${at} a video asked for again`, m, t);

    // ================= a director =================
    who = `made${DIRECTOR}`;
    await home(`${at} a director's Home`, 'director');
    await mock('reviews.html?as=director'); await live('demo-reviews/');
    await same(`${at} a director's lists`, m, t);
    await looks(`${at} a director's lists`, m, t, LIST);
    await mock('review.html?id=98&as=director'); await live('demo-reviews/?id=98');
    await same(`${at} the outcome to record`, m, t);
    await looks(`${at} the outcome to record`, m, t, ['.rv-out label', '.as-foot .btn', '.as-foot .say', '.as-card .m']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/review-outcome-${w}.png`, fullPage: true });
    const before = posts.length;
    await m.click('#out-send'); await t.click('#out-send');
    await same(`${at} no outcome chosen`, m, t);
    expect(`${at} no outcome chosen says`, [await said(m, 'out-say'), await said(t, 'out-say'), posts.length - before], ['Please choose the outcome first.', 'Please choose the outcome first.', 0]);
    await m.check('input[name="out"][value="0"]'); await t.check('input[name="outcome"][value="approved"]');
    await m.click('#out-send'); await Promise.all([t.waitForFunction(() => !document.getElementById('out') && document.querySelector('.as-result')), t.click('#out-send')]);
    expect(`${at} an outcome recorded says`, [await toast(m), await toast(t)], ['The outcome was recorded.', 'The outcome was recorded.']);
    expect(`${at} the agreement's card after Approved`, await agreement(t), ['DIV', 'Tutor Agreement', 'Waiting for Anele Zulu to sign.', false]);
    await same(`${at} the outcome recorded`, m, t);
    expect(`${at} the outcome kept`, [kept(98, 'outcome'), kept(98, 'outcome_by'), now().mail.length, await t.evaluate(() => location.pathname + location.search)], ['approved', String(DIRECTOR), 2, '/demo-reviews/?id=98']);
    await mock('reviews.html?as=director'); await live('demo-reviews/');
    await same(`${at} the lists after the outcome`, m, t);

    // ================= what the mock cannot show =================
    // the draft's background way fails: the form is sent the plain way, and the page says so when it is back
    who = `made${SA}`;
    await live('demo-reviews/?id=97');
    await t.check('input[name="rating_2"][value="2"]');
    const had = posts.length;
    failNext = true;
    await Promise.all([t.waitForNavigation(), t.click('#rv-draft')]);
    expect(`${at} a draft when the background way fails`, [await toast(t), posts.length - had, (kept(97, 'review_draft') || {}).ratings, await t.evaluate(() => [location.pathname + location.search, document.querySelector('input[name="rating_2"]:checked').value])], ['Draft saved.', 2, [0, 0, 2, 0, 0], ['/demo-reviews/?id=97', '2']]);
    if (quiet.length) errors.push(`${at} the page logged: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();

    // ----- JavaScript off: the same forms, checked by the site -----
    if (w === 1440 || w === 390) {
      const off = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      off.setDefaultTimeout(8000);
      const n = await off.newPage();
      // each page scrolls at once here: a smooth scroll keeps a box moving while it is being brought into view
      const still = () => n.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
      const open = async page => { await n.goto(THEME + page); await still(); };
      const press = async sel => { await Promise.all([n.waitForNavigation(), n.click(sel)]); await still(); };
      const line = () => n.evaluate(() => { const x = document.querySelector('noscript .toast:not([hidden]), .toast.show:not([hidden])'); return x ? x.textContent.trim() : ''; });
      put(); who = `made${SA}`;
      await open('demo-reviews/?id=104');
      await n.check('input[name="rating_0"][value="3"]');
      await press('#rv-send');
      expect(`${at} JavaScript off, a part missing`, await n.evaluate(() => [document.getElementById('rv-say').textContent, document.getElementById('c0').classList.contains('miss'), document.querySelector('input[name="rating_0"]:checked').value, location.search]), ['Please add your observations for Teaching Methodology.', true, '3', '?id=104&did=missing']);
      await n.fill('#n0', 'Typed with JavaScript off.');
      await press('#rv-draft');
      expect(`${at} JavaScript off, a draft`, [await line(), await n.inputValue('#n0'), await n.evaluate(() => document.getElementById('rv-say').textContent)], ['Draft saved.', 'Typed with JavaScript off.', '']);
      for (let i = 0; i < 5; i++) { await n.check(`input[name="rating_${i}"][value="${RATES[i]}"]`); await n.fill(`#n${i}`, NOTES[i]); }
      await n.check('input[name="rec"][value="1"]'); await n.fill('#n5', 'Good, with a writing pad.');
      await press('#rv-send');
      expect(`${at} JavaScript off, submitted`, [await line(), await n.textContent('.as-result h2'), await n.textContent('.as-result .m'), (kept(104, 'review') || {}).rec], ['Your review was submitted.', '21 Out Of 25', 'Recommend with support or conditions. Reviewed by Palesa Mokoena today at 14:10.', 1]);
      if (await n.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0) errors.push(`${at} JavaScript off scrolls sideways`);
      await n.screenshot({ path: `${out}/review-off-${w}.png` });
      who = `made${DIRECTOR}`;
      await open('demo-reviews/?id=104');
      await press('#out-send');
      expect(`${at} JavaScript off, no outcome chosen`, [await n.textContent('#out-say'), kept(104, 'outcome') || ''], ['Please choose the outcome first.', '']);
      await n.check('input[name="outcome"][value="resubmit"]');
      await press('#out-send');
      expect(`${at} JavaScript off, an outcome`, [await line(), kept(104, 'outcome'), await n.evaluate(() => [...document.querySelectorAll('.as-card h2')].pop().parentElement.querySelector('.m').textContent), await n.evaluate(() => !!document.getElementById('out'))], ['The outcome was recorded.', 'resubmit', 'New video asked for today at 14:10, by Sizwe Ndlovu.', false]);
      await off.close();
    }
  }
  await b.close();
  server.close();
  console.log('demo reviews compared with the mock: errors', JSON.stringify(errors, null, 1));
})().catch(e => { console.log('demo reviews compared with the mock: errors', JSON.stringify([String(e && e.stack || e)].concat(errors), null, 1)); process.exit(1); });
