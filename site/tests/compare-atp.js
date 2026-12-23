// Compares the ATPs on the live site (page-atp.php, drawn by the WordPress stand-in) with the mock's atp.html (port
// 8765), box by box and word by word, at five screen sizes: as the course's tutor (the plan, Your Requests, and Ask
// For A Change with and without words), as the Subject Advisor (Changes Asked For, the answer's form with nothing
// chosen, a week's form, Remove Week asked once more, and Add A Week), as a VA (reading only) and as a director (the
// course chosen under Course, a draft with Share With Tutors, and a course with no plan). The live site is given the
// mock's own made-up plans and requests (mock/data.js, SXP.atps); the mock is given the stand-in's people, so the
// two must say the same. Then what the mock cannot show: the course chosen with JavaScript off. Who may do what,
// each refusal and each email are checked in atp-cases.js. The pages are served by this script itself, on a port of
// its own.
// Usage: node compare-atp.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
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
const work = path.join(root, '..', 'atp-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's plans and requests, with the stand-in's team, at the mock's moment ----------
const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51;
const KEY = s => 'caps-11-' + s.toLowerCase().replace(/ /g, '-');
// The mock's people are named as the stand-in names them: its tutor, its Subject Advisor and its director.
const FOR_MOCK = `;Object.assign(SXP.team.tutor,{first:'Sipho',name:'Sipho Mokoena'});Object.assign(SXP.team.sa,{first:'Palesa',name:'Palesa Khumalo'});Object.assign(SXP.team.director,{first:'Site',name:'Site Owner'});
SXP.atps.asks.forEach(a=>{a.by='Sipho Mokoena';if(a.reply)a.reply.by='Palesa Khumalo';});SXP.atps.plans.forEach(p=>{p.by='Palesa Khumalo';});`;
const ASK = id => 9100 + id;   // a request's number on the live site, from its number in the mock
function site() {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'admin@example.com' };
  const secs = ms => String(sast(new Date(ms)));
  M.SXP.atps.plans.forEach((p, i) => {
    M.site.posts[9001 + i] = { type: 'sxp_atp', status: 'private', title: 'ATP ' + p.subject };
    M.site.meta[9001 + i] = { _sxp_course: KEY(p.subject), _sxp_weeks: JSON.stringify(p.weeks), _sxp_shared: p.shared ? secs(p.shared) : '', _sxp_changed: secs(p.changed), _sxp_by: String(ADVISOR) };
  });
  for (const a of M.SXP.atps.asks) {
    M.site.posts[ASK(a.id)] = { type: 'sxp_atp_ask', status: 'private', title: 'ATP request' };
    M.site.meta[ASK(a.id)] = { _sxp_course: KEY(a.subject), _sxp_week: String(a.week), _sxp_by: String(TUTOR), _sxp_at: secs(a.at), _sxp_text: a.text, _sxp_state: a.state,
      _sxp_reply: a.reply ? a.reply.text : '', _sxp_reply_by: a.reply ? String(ADVISOR) : '', _sxp_reply_at: a.reply ? secs(a.reply.at) : '' };
  }
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, who = 'staff';
const put = () => fs.writeFileSync(db, JSON.stringify(site()));
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const PAGES = { '/atp/': 'atp', '/dashboard/': 'dashboard' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    // a proof's own address: answered with nothing to show
    if (url.pathname === '/wp-admin/admin-post.php') { res.writeHead(200, { 'content-type': 'application/pdf' }); return res.end(); }
    if (!PAGES[url.pathname]) {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }); return res.end(fs.readFileSync(file));
    }
    const sent = [];
    if (req.method === 'POST') for (const [k, v] of new URLSearchParams(Buffer.concat(chunks).toString('utf8'))) sent.push(`post=${k}:${v}`);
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
  const LS = KEY('Life Sciences');
  const browser = await chromium.launch();
  for (const [w, h] of sizes) {
    const tag = `${w}x${h}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const m = await ctx.newPage(), t = await ctx.newPage();
    for (const p of [m, t]) p.on('pageerror', e => errors.push(`${tag} a script stopped: ${e.message}`));
    // the mock's data.js with the stand-in's people
    await m.route('**/data.js*', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + FOR_MOCK }); });
    const fresh = async as => { put(); who = { tutor: 'tutor', sa: 'advisor', va: 'va', director: 'staff' }[as]; await m.goto(`${MOCK}atp.html?as=${as}`); await m.evaluate(() => { localStorage.removeItem('sxp-team-v1'); }); await m.goto(`${MOCK}atp.html?as=${as}`); };
    const shot = async name => { if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `atp-${name}-${w}.png`), fullPage: true }); };

    // ----- the course's tutor -----
    await fresh('tutor'); await t.goto(`${LIVE}/atp/`);
    await same(`${tag} the tutor's plan`, m, t); await shot('tutor');
    await m.click('[data-change="5"]'); await t.goto(`${LIVE}/atp/?course=${LS}&change=5`);
    await same(`${tag} ask for a change`, m, t, '.team-sheet');
    await m.click('.team-sheet [type=submit]'); await Promise.all([t.waitForNavigation(), t.click('#atp-save')]);
    await same(`${tag} a request with no words`, m, t, '.team-sheet');

    // ----- the Subject Advisor: on the live site the subject's course of every grade is theirs, so there is a Course
    // box the mock's one course does not need; it is left out of the measuring here and compared as a director -----
    await fresh('sa'); await t.goto(`${LIVE}/atp/?course=${LS}`);
    const noPick = () => t.addStyleTag({ content: '#atp-pick{display:none}' });
    await noPick(); await same(`${tag} the Subject Advisor's plan`, m, t); await shot('advisor');
    await m.click('[data-ask="1"]'); await t.goto(`${LIVE}/atp/?course=${LS}&ask=${ASK(1)}`);
    await same(`${tag} answer the request`, m, t, '.team-sheet'); if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `atp-answer-${w}.png`) });
    await m.click('.team-sheet [type=submit]'); await Promise.all([t.waitForNavigation(), t.click('#atp-save')]);
    await same(`${tag} an answer with nothing chosen`, m, t, '.team-sheet');
    await m.click('.team-sheet [data-close]'); await m.click('[data-week="4"]'); await t.goto(`${LIVE}/atp/?course=${LS}&week=4`);
    await same(`${tag} edit a week`, m, t, '.team-sheet');
    await m.click('#w-drop'); await Promise.all([t.waitForNavigation(), t.click('#w-drop')]);
    await same(`${tag} remove a week, asked once more`, m, t, '.team-sheet');
    await m.click('.team-sheet [data-close]'); await m.click('[data-week="new"]'); await t.goto(`${LIVE}/atp/?course=${LS}&week=new`);
    await same(`${tag} add a week`, m, t, '.team-sheet');

    // ----- a VA reads the shared plans -----
    await fresh('va'); await t.goto(`${LIVE}/atp/`);
    await same(`${tag} a VA's reading`, m, t); await shot('va');

    // ----- a director: every course under Course, a draft, and a course with no plan -----
    await fresh('director'); await t.goto(`${LIVE}/atp/`);
    await same(`${tag} a director's first course`, m, t);
    await m.selectOption('#atp-course', 'Physical Sciences');
    await Promise.all([t.waitForNavigation(), t.selectOption('#atp-course', KEY('Physical Sciences'))]);
    await same(`${tag} a draft`, m, t); await shot('draft');
    await m.selectOption('#atp-course', 'Geography');
    await Promise.all([t.waitForNavigation(), t.selectOption('#atp-course', KEY('Geography'))]);
    await same(`${tag} a course with no plan`, m, t);
    await ctx.close();
  }

  // ----- with JavaScript off: Course has its own button, and a week is saved -----
  {
    put(); who = 'staff';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(`${LIVE}/atp/`);
    await p.selectOption('#atp-course', KEY('Life Sciences'));
    await Promise.all([p.waitForNavigation(), p.click('#atp-pick button[type=submit]')]);
    const title = await p.textContent('.atp-tools h2');
    if (title !== 'CAPS Grade 11 Life Sciences') errors.push(`with JavaScript off, Course: ${title}`);
    await Promise.all([p.waitForNavigation(), p.click('.atp-tools .btn-blue')]);
    await p.fill('#w-topic', 'Excretion');
    await Promise.all([p.waitForNavigation(), p.click('#atp-save')]);
    const rows = await p.$$eval('#atp .as-row h3', r => r.map(x => x.textContent.trim()));
    const says = await p.textContent('noscript .toast, .toast').catch(() => '');
    if (rows[rows.length - 1] !== 'Excretion' || !/Week added\./.test(says || '')) errors.push(`with JavaScript off, a week added: ${JSON.stringify(rows.slice(-2))} ${says}`);
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(JSON.stringify({ sizes: sizes.length, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
