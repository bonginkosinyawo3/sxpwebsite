// Compares Marking on the live site (page-marking.php, drawn by the WordPress stand-in) with the mock's marking.html,
// box by box and word by word, at five screen sizes: as the tutor (the lists, one assignment's scripts, Mark Script
// with no mark and with a mark above the total, a mark saved and held, one script returned, Edit Mark with a marked
// script kept, Return All Marked, and a returned mark's form), as the Subject Advisor (the lists) and as a director
// (every course's assignments, and one with every script returned). The live site is given the mock's own made-up
// scripts (mock/data.js, SXP.marking); the mock is given the stand-in's people, so the two must say the same. Then
// what the mock cannot show: a mark refused, saved, returned and Return All Marked with JavaScript off. Who may do
// what, each refusal, the emails and the files are checked in mark-cases.js. The pages are served by this script
// itself, on a port of its own.
// Usage: node compare-marking.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { siteFromMock, sast } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = process.env.SXP_MOCK || 'http://localhost:8765/';   // another address for the mock, when 8765 is taken
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'marking-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's scripts, with the stand-in's team, at the mock's moment ----------
const STAFF = 1, LEARNER = 21, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51;
// The mock's people are named as the stand-in names them: its tutor, its Subject Advisor and its director.
const FOR_MOCK = `;Object.assign(SXP.team.tutor,{first:'Sipho',name:'Sipho Mokoena'});Object.assign(SXP.team.sa,{first:'Palesa',name:'Palesa Khumalo'});Object.assign(SXP.team.director,{first:'Site',name:'Site Owner'});`;
const crypto = require('crypto');
const kept = (seed, name) => { const ext = name.split('.').pop().toLowerCase(); return { file: crypto.createHash('md5').update(seed).digest('hex') + '.bin', type: ext === 'pdf' ? 'application/pdf' : 'image/jpeg', ext, name }; };
const NOTE = {};   // a script's number on the live site (its note's), by its number in the mock
let WORK = 0, QUADS = 0;
function site() {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  const idOf = title => +Object.keys(M.site.posts).find(id => M.site.posts[id].title === title && M.site.posts[id].type === 'tutor_assignments');
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'admin@example.com' };
  M.site.users = {};
  const people = { 'Thabo Nkosi': LEARNER };
  const gmt = ms => new Date(sast(new Date(ms)) * 1000).toISOString().slice(0, 19).replace('T', ' ');
  const local = ms => new Date((sast(new Date(ms)) + 7200) * 1000).toISOString().slice(0, 19).replace('T', ' ');
  WORK = idOf(M.SXP.assessments['ls-a1'].title); QUADS = idOf(M.SXP.assessments['m-a1'].title);
  for (const x of M.SXP.marking) {
    const a = idOf(M.SXP.assessments[x.assess].title);
    // the mock's own learner's Mathematics assignments are on the site already (dash-data.js)
    const there = M.site.submissions.find(n => n.comment_post_ID === a && n.user_id === LEARNER && x.learner === 'Thabo Nkosi');
    if (there) { NOTE[x.id] = there.comment_ID; continue; }
    if (!people[x.learner]) { const id = 70 + Object.keys(people).length; people[x.learner] = id; const [first, last] = x.learner.split(' '); M.site.users[id] = { user_login: first.toLowerCase(), user_email: `${first.toLowerCase()}@example.com`, display_name: x.learner, first_name: first, last_name: last, roles: ['subscriber'] }; }
    const id = Math.max(0, ...M.site.submissions.map(n => n.comment_ID)) + 1, meta = { sxp_work_files: x.files.map((f, i) => kept(`w${id}-${i}`, f)) }, files = (x.marked || []).map((f, i) => kept(`m${id}-${i}`, f));
    if (x.returned) Object.assign(meta, { assignment_mark: String(x.mark), instructor_note: x.comment || '', evaluate_time: local(x.returned), sxp_marked_files: files, sxp_mark_returned: sast(new Date(x.returned)), sxp_mark_by: TUTOR });
    else if (x.mark != null) meta.sxp_mark_held = { mark: String(x.mark), comment: x.comment || '', files, at: sast(new Date(x.markedAt)), by: TUTOR };
    M.site.submissions.push({ comment_ID: id, comment_post_ID: a, user_id: people[x.learner], comment_type: 'tutor_assignment', comment_approved: 'submitted', comment_date_gmt: gmt(x.at), meta });
    NOTE[x.id] = id;
  }
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, who = 'staff';
const put = () => fs.writeFileSync(db, JSON.stringify(site()));
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const PAGES = { '/marking/': 'marking', '/dashboard/': 'dashboard' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    if (process.env.SXP_TRACE) console.error(req.method, req.url, req.headers['content-type'] || '', Buffer.concat(chunks).length);
    // a proof's own address: answered with nothing to show
    if (url.pathname === '/wp-admin/admin-post.php') { res.writeHead(200, { 'content-type': 'application/pdf' }); return res.end(); }
    if (!PAGES[url.pathname]) {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }); return res.end(fs.readFileSync(file));
    }
    const sent = [];
    // a form that can carry files is sent in parts: each field as it is, and a file by its box and its name (the
    // stand-in makes a file of that name)
    const edge = /boundary=(.+)$/.exec(req.headers['content-type'] || '');
    if (req.method === 'POST' && edge) {
      for (const piece of Buffer.concat(chunks).toString('utf8').split('--' + edge[1]).slice(1, -1)) {
        const at = piece.indexOf('\r\n\r\n'), top = piece.slice(0, at), value = piece.slice(at + 4).replace(/\r\n$/, '');
        const name = (/name="([^"]*)"/.exec(top) || [])[1], file = /filename="([^"]*)"/.exec(top);
        if (file) { if (file[1]) sent.push(`file=${name}:${file[1]}`); } else if (name) sent.push(`post=${name}:${value}`);
      }
    } else if (req.method === 'POST') for (const [k, v] of new URLSearchParams(Buffer.concat(chunks).toString('utf8'))) sent.push(`post=${k}:${v}`);
    const page = path.join(work, `page-${++visits}.html`);
    const run = spawnSync('php', [shim, theme, 'named', page, `slug=${PAGES[url.pathname]}`, `db=${db}`, 'tutor', 'vas=on', `user=${who}`, 'now=2027-02-09T14:10', ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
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
// What is left out on both pages: the mock's "Mock only" lines. A form counts as the box it stands for (on the live
// site Find A Learner and each sheet are forms, so they work with JavaScript off), and a button and a link that
// look the same count as the same too. The live sheet's cross is a link and the mock's a button.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,template,style,option,.mock-tools,.mock-tools *'))
  .map(e => {
    const r = e.getBoundingClientRect(), tag = e.tagName.toLowerCase();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'bad').join('.') : '';
    return [(e.matches('.btn, .sheet-close') ? 'press' : tag === 'form' ? 'div' : tag) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript, template, .mock-tools') && e.getClientRects().length) seen.push(t);
    }
    // what a form holds is not text on the page: what is typed and what is chosen
    for (const box of root.querySelectorAll('textarea, input:not([type=hidden]):not([type=checkbox]), select')) if (box.getClientRects().length) seen.push(`[${(box.tagName === 'SELECT' ? (box.selectedOptions[0] || {}).textContent || '' : box.value).replace(/\s+/g, ' ').trim()}]`);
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
  // the mock's own "Mock only" lines take no room, and a form that moved to the box that was not right is back at its top
  for (const p of [m, t]) { await p.evaluate(() => { for (const e of document.querySelectorAll('.mock-tools')) e.style.display = 'none'; const s = document.querySelector('.team-sheet'); if (s) s.scrollTop = 0; scrollTo({ top: 0, left: 0, behavior: 'instant' }); }); await p.waitForFunction(() => scrollY === 0); }
  diff(`${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const LIVE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  for (const [w, h] of sizes) {
    const tag = `${w}x${h}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const m = await ctx.newPage(), t = await ctx.newPage();
    for (const p of [m, t]) p.on('pageerror', e => errors.push(`${tag} a script stopped: ${e.message}`));
    // the mock's data.js with the stand-in's people
    await m.route('**/data.js*', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + FOR_MOCK }); });
    const fresh = async as => { put(); who = { tutor: 'tutor', sa: 'advisor', director: 'staff' }[as]; await m.goto(`${MOCK}marking.html?as=${as}`); await m.evaluate(() => { localStorage.removeItem('sxp-team-v1'); }); await m.goto(`${MOCK}marking.html?as=${as}`); };
    const shot = async (name, whole = true) => { if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `marking-${name}-${w}.png`), fullPage: whole }); };
    const one = `${LIVE}/marking/?id=`;
    // the live page after a form was sent: it comes back whole, with its line said once
    const sent = async press => { await Promise.all([t.waitForNavigation(), press()]); };

    // ----- the tutor: the lists, one assignment, and a script marked, held, returned -----
    await fresh('tutor'); await t.goto(`${LIVE}/marking/`);
    await same(`${tag} the tutor's lists`, m, t); await shot('tutor');
    await m.click('.as-row .btn'); await t.click('.as-row .btn');
    await same(`${tag} one assignment's scripts`, m, t); await shot('one');
    await m.click('[data-mark="1"]'); await t.goto(`${one}${WORK}&script=${NOTE[1]}`);
    await same(`${tag} mark script`, m, t, '.team-sheet'); await shot('sheet', false);
    await m.click('[data-how="keep"]'); await t.click('#mk-form button[value="keep"]');
    await same(`${tag} mark script with no mark`, m, t, '.team-sheet');
    await m.fill('#mk-mark', '31'); await t.fill('#mk-mark', '31');
    await m.click('[data-how="keep"]'); await t.click('#mk-form button[value="keep"]');
    await same(`${tag} a mark above the total`, m, t, '.team-sheet');
    for (const p of [m, t]) { await p.fill('#mk-mark', '22,5'); await p.fill('#mk-note', 'Good comparisons. See question 4.'); }
    await m.click('[data-how="keep"]'); await sent(() => t.click('#mk-form button[value="keep"]'));
    await same(`${tag} a mark saved and held`, m, t); await shot('held');
    await m.click('[data-return="1"]'); await sent(() => t.click(`button[form="mk-back-${NOTE[1]}"]`));
    await same(`${tag} one script returned`, m, t);
    await m.click('[data-mark="4"]'); await t.goto(`${one}${WORK}&script=${NOTE[4]}`);
    await same(`${tag} edit a held mark`, m, t, '.team-sheet'); await shot('edit', false);
    await m.click('.team-sheet [data-close]'); await t.goto(`${one}${WORK}`);
    await m.click('[data-mark="2"]'); await t.goto(`${one}${WORK}&script=${NOTE[2]}`);
    for (const p of [m, t]) await p.fill('#mk-mark', '18');
    await m.click('[data-how="return"]'); await sent(() => t.click('#mk-form button[value="give"]'));
    await same(`${tag} saved and returned in one go`, m, t);
    await m.click('#mk-all'); await sent(() => t.click('#mk-all'));
    await same(`${tag} return all marked`, m, t); await shot('all');
    await m.click('[data-mark="5"]'); await t.goto(`${one}${WORK}&script=${NOTE[5]}`);
    await same(`${tag} a returned mark's form`, m, t, '.team-sheet');

    // ----- the Subject Advisor: the same lists -----
    await fresh('sa'); await t.goto(`${LIVE}/marking/`);
    await same(`${tag} the Subject Advisor's lists`, m, t);

    // ----- a director: every course's assignments, and one with every script returned -----
    await fresh('director'); await t.goto(`${LIVE}/marking/`);
    await same(`${tag} a director's lists`, m, t); await shot('director');
    await m.click('a[href^="marking.html?id=m-a1"]'); await t.goto(`${one}${QUADS}`);
    await same(`${tag} an assignment with every script returned`, m, t);
    await ctx.close();
  }

  // ----- with JavaScript off: a mark refused, saved, returned, then Return All Marked -----
  {
    put(); who = 'tutor';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    const says = async () => ((await p.textContent('noscript .toast, .toast').catch(() => '')) || '').trim();
    await p.goto(`${LIVE}/marking/`);
    await Promise.all([p.waitForNavigation(), p.click('.as-row .btn')]);
    await Promise.all([p.waitForNavigation(), p.click('.as-row a.btn')]);
    const title = (await p.textContent('#team-title').catch(() => '')) || '';
    if (title !== 'Mark Script') errors.push(`with JavaScript off, the form did not open: ${title}`);
    await Promise.all([p.waitForNavigation(), p.click('#mk-form button[value="keep"]')]);
    const asks = (await p.textContent('#mk-form .f-err[role=alert]').catch(() => '')) || '';
    if (asks !== 'Add the mark first.') errors.push(`with JavaScript off, no mark: ${asks}`);
    await p.fill('#mk-mark', '21');
    await Promise.all([p.waitForNavigation(), p.click('#mk-form button[value="keep"]')]);
    if (await says() !== 'Mark saved. It is not returned yet.') errors.push(`with JavaScript off, a mark saved: ${await says()}`);
    await Promise.all([p.waitForNavigation(), p.click('.mk-two button.btn')]);
    if (await says() !== 'The marked script was returned. The learner was emailed.') errors.push(`with JavaScript off, a script returned: ${await says()}`);
    await Promise.all([p.waitForNavigation(), p.click('#mk-all')]);
    const line = (await p.textContent('.atp-said')) || '';
    if (await says() !== 'The marked script was returned. The learner was emailed.' || line !== '2 to mark. 4 returned.') errors.push(`with JavaScript off, Return All Marked: ${await says()} / ${line}`);
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(JSON.stringify({ sizes: sizes.length, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
