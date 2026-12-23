// Compares Observations on the live site (page-observations.php, drawn by the WordPress stand-in) with the mock's
// observations.html and observation.html, box by box and word by word, at five screen sizes: as the tutor (the list
// with what is new, and one report), as the Subject Advisor (the lists, a draft's form, the form sent with a part
// missing, the submitted reports a director has and has not read, Observe A Lesson and what it says with no day) and
// as a director (the reports to read, one opened for the first time, Share With The Tutor asked once more and done,
// and Observe A Lesson with every tutor). The live site is given the mock's own made-up observations (mock/data.js,
// SXP.observations); the mock is given the stand-in's people, so the two must say the same. Then what the mock
// cannot show: an observation started, sent with a part missing and submitted with JavaScript off. Who may do what,
// each refusal, the emails and the Task Log line are checked in observe-cases.js. The pages are served by this
// script itself, on a port of its own.
// Usage: node compare-observations.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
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
const work = path.join(root, '..', 'observe-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's observations, with the stand-in's team, at the mock's moment ----------
const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51;
const KEY = s => 'caps-11-' + s.toLowerCase().replace(/ /g, '-');
// One more report, which no director has opened yet. On both sides.
const MORE = `;SXP.observations.push({ id:5, subject:'Life Sciences', tutor:'Lerato Khumalo', by:'Palesa Mokoena', lesson:'2027-02-01', at:new Date(2027,1,1,19,0).getTime(), topic:'Biodiversity of plants: mosses and ferns', number:4, hours:2, time:'17:00', ticks:[[1,1,1,1,1,1,1,1,1],[1,1,1,1,1,1,1]], comments:'An excellent lesson. Nothing to add.' });`;
// The mock's people are named as the stand-in names them: its tutor, its Subject Advisor and its director. On the
// live site Mathematics has no Subject Advisor, so its report is the director's own, which is the directors' already.
const FOR_MOCK = MORE + `;Object.assign(SXP.team.tutor,{first:'Sipho',name:'Sipho Mokoena'});Object.assign(SXP.team.sa,{first:'Palesa',name:'Palesa Khumalo'});Object.assign(SXP.team.director,{first:'Site',name:'Site Owner'});
SXP.observations.forEach(o=>{ if(o.tutor==='Lerato Khumalo')o.tutor='Sipho Mokoena'; o.by=o.subject==='Mathematics'?'Site Owner':'Palesa Khumalo'; if(o.subject==='Mathematics'&&o.at)o.seen=o.at; if(o.seen)o.seenBy='Site Owner'; });SXP.observeTutors.forEach(t=>{ if(t.tutor==='Lerato Khumalo')t.tutor='Sipho Mokoena'; });`;
const ID = id => 9200 + id;   // an observation's number on the live site, from its number in the mock
function site() {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);' + MORE);
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'admin@example.com' };
  const secs = ms => String(sast(new Date(ms)));
  for (const o of M.SXP.observations) {
    const f = o.at ? o : (o.draft || {}), own = o.subject === 'Mathematics', seen = own && o.at ? o.at : o.seen;
    M.site.posts[ID(o.id)] = { type: 'sxp_observe', status: 'private', title: 'Observation' };
    M.site.meta[ID(o.id)] = { _sxp_course: KEY(o.subject), _sxp_tutor: String(own ? TUTOR2 : TUTOR), _sxp_by: String(own ? STAFF : ADVISOR), _sxp_lesson: o.lesson,
      _sxp_state: o.at ? 'sent' : 'draft', _sxp_at: o.at ? secs(o.at) : '', _sxp_read: o.read ? secs(o.read) : '',
      _sxp_seen: seen ? secs(seen) : '', _sxp_seen_by: seen ? String(STAFF) : '', _sxp_shared: o.shared ? secs(o.shared) : '', _sxp_shared_by: o.shared ? String(STAFF) : '',
      _sxp_form: JSON.stringify({ topic: f.topic || '', number: f.number || 0, hours: f.hours || 0, time: f.time || '', ticks: f.ticks || [], comments: f.comments || '' }) };
  }
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, who = 'staff';
const put = () => fs.writeFileSync(db, JSON.stringify(site()));
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const PAGES = { '/observations/': 'observations', '/dashboard/': 'dashboard' };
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
  const browser = await chromium.launch();
  for (const [w, h] of sizes) {
    const tag = `${w}x${h}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const m = await ctx.newPage(), t = await ctx.newPage();
    for (const p of [m, t]) p.on('pageerror', e => errors.push(`${tag} a script stopped: ${e.message}`));
    // the mock's data.js with the stand-in's people
    await m.route('**/data.js*', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + FOR_MOCK }); });
    const fresh = async as => { put(); who = { tutor: 'tutor', sa: 'advisor', director: 'staff' }[as]; await m.goto(`${MOCK}observations.html?as=${as}`); await m.evaluate(() => { localStorage.removeItem('sxp-team-v1'); }); await m.goto(`${MOCK}observations.html?as=${as}`); };
    const shot = async (name, whole = true) => { if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `observe-${name}-${w}.png`), fullPage: whole }); };
    const open = async id => { await m.click(`a[href^="observation.html?id=${id}"]`); await t.goto(`${LIVE}/observations/?id=${ID(id)}`); };

    // ----- the tutor: the list with what is new, then one report -----
    await fresh('tutor'); await t.goto(`${LIVE}/observations/`);
    await same(`${tag} the tutor's list`, m, t); await shot('tutor');
    await open(2);
    await same(`${tag} the tutor's report`, m, t); await shot('tutor-one');

    // ----- the Subject Advisor: the lists, a draft, a part missing, what was submitted, and Observe A Lesson -----
    await fresh('sa'); await t.goto(`${LIVE}/observations/`);
    await same(`${tag} the Subject Advisor's lists`, m, t); await shot('advisor');
    await open(3);
    await same(`${tag} a draft's form`, m, t); await shot('form');
    await m.click('#ob-send'); await t.click('#ob-send');
    await same(`${tag} the form with a part missing`, m, t);
    await m.click('#ob-drop'); await t.click('#ob-drop');
    await same(`${tag} remove a draft, asked once more`, m, t);
    await m.goto(`${MOCK}observations.html?as=sa`); await open(2);
    await same(`${tag} a report shared with the tutor, unread`, m, t); await shot('report');
    await m.goto(`${MOCK}observations.html?as=sa`); await open(1);
    await same(`${tag} a report the tutor has read`, m, t);
    await m.goto(`${MOCK}observations.html?as=sa`); await open(5);
    await same(`${tag} a report no director has read`, m, t);
    await m.goto(`${MOCK}observations.html?as=sa`); await m.click('#ob-new'); await t.goto(`${LIVE}/observations/?new=1`);
    await same(`${tag} observe a lesson`, m, t, '.team-sheet'); await shot('new', false);
    await m.fill('#o-lesson', ''); await t.fill('#o-lesson', '');
    await m.click('.team-sheet [type=submit]'); await Promise.all([t.waitForNavigation(), t.click('#ob-go')]);
    await same(`${tag} observe a lesson with no day`, m, t, '.team-sheet');

    // ----- a director: the reports to read, one read for the first time and shared, and every tutor under Observe A Lesson -----
    await fresh('director'); await t.goto(`${LIVE}/observations/`);
    await same(`${tag} a director's lists`, m, t); await shot('director');
    await open(5);
    await same(`${tag} a director reads a report for the first time`, m, t); await shot('director-one');
    await m.click('#ob-share'); await t.click('#ob-share');
    await same(`${tag} share with the tutor, asked once more`, m, t);
    await m.click('#ob-share'); await Promise.all([t.waitForNavigation(), t.click('#ob-share')]);
    await same(`${tag} a report once it is shared`, m, t);
    await m.goto(`${MOCK}observations.html?as=director`); await t.goto(`${LIVE}/observations/`);
    await same(`${tag} a director's lists once it is read`, m, t);
    await open(4);
    await same(`${tag} a director's own report`, m, t);
    await m.goto(`${MOCK}observations.html?as=director`); await m.click('#ob-new'); await t.goto(`${LIVE}/observations/?new=1`);
    await same(`${tag} a director observes a lesson`, m, t, '.team-sheet');
    await ctx.close();
  }

  // ----- with JavaScript off: an observation started, sent with a part missing, then submitted -----
  {
    put(); who = 'advisor';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(`${LIVE}/observations/`);
    await Promise.all([p.waitForNavigation(), p.click('#ob-new')]);
    await p.fill('#o-lesson', '2027-02-05');
    await Promise.all([p.waitForNavigation(), p.click('#ob-go')]);
    const name = await p.textContent('h1');
    if (name.trim() !== 'Sipho Mokoena') errors.push(`with JavaScript off, the form did not open: ${name}`);
    await Promise.all([p.waitForNavigation(), p.click('#ob-send')]);
    const asks = await p.textContent('#ob-say');
    if (asks !== 'Please add the topic of the lesson.') errors.push(`with JavaScript off, a part missing: ${asks}`);
    // a box is brought to the middle of the screen first, clear of the bar at the foot of a phone
    const tick = async sel => { await p.locator(sel).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.check(sel); };
    await p.fill('input[name=topic]', 'Body plans'); await p.fill('input[name=number]', '6'); await p.fill('input[name=time]', '17:00'); await tick('input[name=hours][value="1"]');
    await tick('input[name=tick_0_0]'); await tick('input[name=tick_1_6]');
    await Promise.all([p.waitForNavigation(), p.click('#ob-draft')]);
    const kept = await p.inputValue('input[name=topic]');
    if (kept !== 'Body plans' || !(await p.isChecked('input[name=tick_1_6]')) || !/Draft saved\./.test(await p.textContent('noscript .toast, .toast').catch(() => '') || '')) errors.push(`with JavaScript off, a draft: ${kept}`);
    await Promise.all([p.waitForNavigation(), p.click('#ob-send')]);
    const still = await p.textContent('#ob-say');
    if (still !== 'Please add your comments.') errors.push(`with JavaScript off, the comments missing: ${still}`);
    await p.fill('textarea[name=comments]', 'Clear and calm.');
    await Promise.all([p.waitForNavigation(), p.click('#ob-send')]);
    const total = await p.textContent('.as-result h2').catch(() => '');
    const says = await p.textContent('noscript .toast, .toast').catch(() => '');
    if (total !== '2 Of 16 Ticked' || !/Your report was sent to the directors\./.test(says || '')) errors.push(`with JavaScript off, submitted: ${total} ${says}`);
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(JSON.stringify({ sizes: sizes.length, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
