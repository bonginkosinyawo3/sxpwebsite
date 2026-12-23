// Compares Overview on the live site (page-overview.php, drawn by the WordPress stand-in) with the mock's
// overview.html (port 8765), box by box and word by word, at five screen sizes, as a director: The Year, Team, and
// Activity with everything and with one kind of work chosen under Show. The live site is given the mock's own
// made-up office (dash-data.js, addMockOffice()) and the lines of the mock's Activity; the mock is given the
// numbers that office adds up to, counted by hand below, and the stand-in's people, so the two must say the same.
// Then what the mock cannot show: Show with JavaScript off. Who gets the page, each number and each line kept are
// checked in over-cases.js. The pages are served by this script itself, on a port of its own.
// Usage: node compare-overview.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockOffice, sast } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'overview-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's office and what it did, with the stand-in's team, at the mock's moment ----------
const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, VA = 61, PVA = 62;
const NOW = new Date(2027, 1, 9, 14, 10);
const at = (d, h, mi, mo = 1) => new Date(2027, mo, d, h, mi).getTime();
// when each of the team last logged in, in the order Overview lists them
const TEAM = [
  { id: STAFF, mock: 2, name: 'Site Owner', is: 'Director', can: 'Everything', last: at(9, 13, 55) },
  { id: PVA, mock: 3, name: 'Busisiwe Radebe', is: 'Payments Virtual Assistant', can: 'The office and payments', last: at(9, 8, 30) },
  { id: VA, mock: 1, name: 'Zanele Dube', is: 'Virtual Assistant', can: 'The office', last: at(9, 8, 2) },
  { id: ADVISOR, mock: 51, name: 'Palesa Khumalo', is: 'Subject Advisor', can: 'Life Sciences', last: at(8, 17, 45) },
  { id: TUTOR2, mock: 32, name: 'Kagiso Molefe', is: 'Tutor', can: 'CAPS Grade 11 Mathematics', last: 0 },
  { id: TUTOR, mock: 31, name: 'Sipho Mokoena', is: 'Tutor', can: 'CAPS Grade 11 Life Sciences', last: at(29, 9, 40, 0) },
];
// What the mock's office adds up to, counted by hand: three registrations for 2027 (two proofs to check and one fee
// paid by card, in January, and paid back in January); seven packages, two of them behind; six package payments in
// February (R700, R850, R500, R1 250 and R300 twice); one learner in each of the two classes; no task log yet.
const YEAR = { name: 2027, registered: 3, paidFee: 1, packages: 7, behind: 2, ended: 0,
  months: [{ m: 'January 2027', in: 125, n: 1, back: 125 }, { m: 'February 2027', in: 3900, n: 6, back: 0 }],
  classes: [['CAPS Grade 11 Mathematics', 1], ['CAPS Grade 11 Life Sciences', 1]],
  tutorPay: { month: 'January 2027', approved: 0, paid: 0 } };
const FOR_MOCK = `;SXP.office.year=${JSON.stringify(YEAR)};SXP.office.people=${JSON.stringify(TEAM.map(p => ({ id: p.mock, name: p.name, is: p.is, can: p.can, last: p.last })))};`;
function site() {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  const by = { 1: VA, 2: STAFF, 3: PVA, 4: STAFF };
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  for (const p of TEAM) if (p.last) M.site.usermeta[p.id] = { ...(M.site.usermeta[p.id] || {}), sxp_last_login: String(sast(new Date(p.last))) };
  M.site.options.sxp_settings = { notify_email: 'admin@example.com' };
  addMockOffice(M, { by, now: NOW.getTime() });
  // what the mock's office did, as the live site keeps each line
  let id = 5000;
  for (const d of M.SXP.office.did.slice().reverse()) {
    M.site.posts[id] = { type: 'sxp_did', status: 'private', title: d.kind };
    M.site.meta[id++] = { _sxp_kind: d.kind, _sxp_what: d.what, _sxp_by: String(by[d.by]), _sxp_at: String(sast(new Date(d.at))) };
  }
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, who = 'staff';
const put = () => fs.writeFileSync(db, JSON.stringify(site()));
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const PAGES = { '/overview/': 'overview', '/payments/': 'payments', '/dashboard/': 'dashboard' };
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
    // the mock's data.js with this script's numbers and people added
    await m.route('**/data.js*', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + FOR_MOCK }); });
    put();
    for (const [tab, what] of [['year', 'the year'], ['team', 'the team'], ['activity', 'activity']]) {
      await m.goto(`${MOCK}overview.html?as=director&tab=${tab}`); await t.goto(`${LIVE}/overview/?tab=${tab}`);
      await same(`${tag} ${what}`, m, t);
      if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `overview-${tab}-${w}.png`), fullPage: true });
    }
    // one kind of work chosen under Show: the mock redraws, the live page asks again
    await m.selectOption('#ov-kind', 'Payments');
    await Promise.all([t.waitForNavigation(), t.selectOption('#ov-kind', 'Payments')]);
    await same(`${tag} activity, payments only`, m, t);
    if (!/tab=activity&kind=Payments/.test(t.url())) errors.push(`${tag} after choosing under Show: ${t.url()}`);
    await ctx.close();
  }

  // ----- with JavaScript off: Show has its own button -----
  {
    put();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(`${LIVE}/overview/?tab=activity`);
    await p.selectOption('#ov-kind', 'Team');
    await Promise.all([p.waitForNavigation(), p.click('#ov-show button[type=submit]')]);
    const rows = await p.$$eval('#over .as-row', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    if (rows.length !== 1 || !/^Site Owner\s*Ticked Payments for Busisiwe Radebe\./.test(rows[0])) errors.push(`with JavaScript off, Show: ${JSON.stringify(rows)}`);
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(JSON.stringify({ sizes: sizes.length, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
