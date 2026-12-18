// Compares a tutor applicant's Home (dash-applicant.php, drawn by the WordPress stand-in) with the mock's tutor.html
// (port 8765), box by box and word by word, at five screen sizes: shortlisted, video submitted, reviewed, approved,
// not approved and a new video asked for, then the two sheets (Upload Your Demo Video, Tutor Agreement).
// Then what the mock cannot show: a real video chosen and sent in pieces by the page's own script to the stand-in,
// the files the page will not take, the line while it uploads, the agreement signed (one name refused in the
// browser, two names sent), the page with JavaScript off, and the two states only the live site has (approved with
// no agreement saved yet, and signed while the tutor's dashboard is not open yet).
// The page is served by this script itself, on a port of its own: it answers /dashboard/ with the stand-in, so the
// page's forms reach the plugin as they would on the site.
// Usage: node compare-applicant.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { empty, sast } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'applicant-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site at each stage, at the mock's own moments (Tuesday 9 February 2027, 14:10) ----------
const APP = 101, WHO = 61, T = new Date(2027, 1, 9, 14, 10);
const ago = ms => sast(new Date(T.getTime() - ms));
const HOUR = 3600000, DAY = 86400000;
function site(stage) {
  const s = empty();
  s.options.sxp_settings = { notify_email: 'admin@example.com', agreement: '900' };
  s.posts[900] = { type: 'attachment', status: 'inherit', title: 'Tutor agreement 2027', url: '/wp-content/uploads/2027/01/tutor-agreement-2027.pdf', at: sast(new Date(2027, 0, 5, 9, 0)) };
  s.posts[APP] = { type: 'sxp_application', status: 'private', title: 'Lerato Khumalo', at: sast(new Date(2027, 0, 25, 9, 15)) };
  s.users = { [WHO]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['sxp_applicant'], registered: '2027-02-03 09:30:00' } };
  const f = { job: 'caps-11-life-sciences', job_title: 'Gr. 11 CAPS Life Sciences Tutor', full_name: 'Lerato Khumalo', personal_email: 'lerato@example.com', year: '2027', status: 'shortlisted', user: String(WHO), shortlisted_at: sast(new Date(2027, 1, 3, 11, 30)) };
  const video = at => Object.assign(f, { video: JSON.stringify({ dir: 'a'.repeat(32), pieces: 1, piece: 1024, size: 900, ext: 'mp4', type: 'video/mp4', name: 'demo-lesson-life-sciences.mp4' }), video_at: at });
  const review = () => Object.assign(f, { review: JSON.stringify({ ratings: [4, 4, 5, 4, 4], notes: ['a', 'b', 'c', 'd', 'e'], rec: 0, comment: 'Good.', by: 51, name: 'Palesa Khumalo', at: ago(DAY) }) });
  const outcome = what => Object.assign(f, { outcome: what, outcome_at: ago(HOUR), outcome_by: 1 });
  if (stage === 'video') video(ago(HOUR));
  if (['reviewed', 'approved', 'no', 'again', 'nofile', 'signed'].includes(stage)) { video(ago(3 * DAY)); review(); }
  if (['approved', 'nofile', 'signed'].includes(stage)) outcome('approved');
  if (stage === 'no') outcome('not_approved');
  if (stage === 'again') outcome('resubmit');
  if (stage === 'nofile') s.options.sxp_settings.agreement = '';
  if (stage === 'signed') Object.assign(f, { signed_at: ago(0), signed_name: 'Lerato Khumalo', signed_file: '900 tutor-agreement-2027.pdf' });
  s.meta[APP] = Object.fromEntries(Object.entries(f).map(([k, v]) => ['_sxp_' + k, String(v)]));
  return s;
}

// ---------- this script's own server: the theme's files as they are, and /dashboard/ answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, posts = [];
const put = stage => { fs.writeFileSync(db, JSON.stringify(site(stage))); posts = []; };
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
function parts(body, type) {
  // a form as a browser sends it: text boxes as post=, the one file as a real file the stand-in reads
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
    const name = (/name="([^"]*)"/.exec(head) || [])[1];
    if (/filename="/.test(head)) { const f = path.join(work, `sent-${++visits}.bin`); fs.writeFileSync(f, value); args.push(`photo=${name}:piece:${f}`); }
    else args.push(`post=${name}:${value.toString('utf8')}`);
    at = next;
  }
  return args;
}
let slow = 0, small = false; // small: the stand-in's limit for a video is 6000 bytes, so "too big" can be tried
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    if (url.pathname !== '/dashboard/') {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const kind = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8', '.pdf': 'application/pdf' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': kind }); return res.end(fs.readFileSync(file));
    }
    const sent = req.method === 'POST' ? parts(Buffer.concat(chunks), req.headers['content-type']) : [];
    if (req.method === 'POST') posts.push(sent.map(a => a.replace(/^photo=(\w+):piece:.*$/, 'file=$1')).join(' '));
    const page = path.join(work, `page-${++visits}.html`);
    const run = spawnSync('php', [shim, theme, 'named', page, 'slug=dashboard', `db=${db}`, 'tutor', `user=made${WHO}`, 'now=2027-02-09T14:10', 'piece=1024', ...(small ? ['videomax=6000'] : []), ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
    if (run.status !== 0) errors.push(`the stand-in gave a PHP notice or stopped on ${req.method} ${req.url}: ${run.stderr.trim().slice(0, 240)}`);
    const body = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '';
    const json = /^JSON (.*)$/m.exec(body), to = /^REDIRECT (.*)$/m.exec(body);
    const answer = () => {
      if (json) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(json[1]); }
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
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,#home')) // #home: the box the mock's script draws into
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    return [e.tagName.toLowerCase() + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript') && e.getClientRects().length) seen.push(t);
    }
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
  // Open Agreement and the agreement's two ways to close are links on the live site, so that they work with JavaScript off too
  diff(`${label} mock|theme`, await boxes(m, roots), (await boxes(t, rootsTheme)).map(x => ['a.btn', 'a.sheet-close', 'a.btn.btn-ghost'].includes(x[0]) ? ['button' + x[0].slice(1), ...x.slice(1)] : x));
  const tm = await words(m, roots), tt = await words(t, rootsTheme);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.stroke].join('|'); }), sel);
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

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const THEME = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();
  // the mock's page at a stage, by its own "Mock only" buttons, then without them
  const mockAt = async (m, stage) => {
    await m.goto(MOCK + 'index.html'); await m.evaluate(() => localStorage.clear());
    await m.goto(MOCK + 'tutor.html'); await settle(m);
    await m.click(`button[data-stage="${{ shortlisted: 'shortlisted', video: 'video', reviewed: 'reviewed', approved: 'approved', no: 'no', again: 'again' }[stage]}"]`);
    await m.evaluate(() => { document.querySelectorAll('.mock-tools').forEach(e => e.remove()); scrollTo({ top: 0, behavior: 'instant' }); });
  };
  const SHEET_M = '#team-sheet', PAGE = '.app,.tabbar';
  // a made-up MP4 of 2500 bytes: three pieces of 1024 for the stand-in
  const VIDEO = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypmp42'), crypto.randomBytes(2488)]);
  const file = (name, bytes) => { const f = path.join(work, name); fs.writeFileSync(f, bytes); return f; };

  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(8000);
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));

    // ----- each stage beside the mock -----
    for (const stage of ['shortlisted', 'video', 'reviewed', 'approved', 'no', 'again']) {
      put(stage);
      await mockAt(m, stage);
      await t.goto(THEME + 'dashboard/');
      await same(`${w} ${stage}`, m, t, PAGE);
      if (stage === 'shortlisted' || stage === 'approved' || stage === 'no') await t.screenshot({ path: `${out}/applicant-${stage}-${w}.png`, fullPage: true });
      if (stage === 'approved') await looks(`${w} ${stage}`, m, t, ['.topbar h1', '.topbar .sub', '.apply .card', '.apply h2', '.apply .m', '.stages b', '.stages div>span', '.stages .dot', '.stages .dot svg', '.act-row', '.act-row h3', '.act-row p', '.act-row .btn'].concat(w > 900 ? ['.side a.active'] : []));
    }

    // ----- Upload Your Demo Video: the sheet beside the mock's, then a real video sent in pieces -----
    put('shortlisted');
    await mockAt(m, 'shortlisted');
    await t.goto(THEME + 'dashboard/');
    await m.click('[data-do="video"]'); await t.click('[data-do="video"]');
    await m.evaluate(() => document.querySelectorAll('.mock-tools').forEach(e => e.remove()));
    await same(`${w} the video sheet`, m, t, SHEET_M, '#video-sheet');
    await looks(`${w} the video sheet`, m, t, ['.sheet h2', '.sheet .when', '.sheet .about', '.sheet .f-hint', '.sheet-foot .btn', '.sheet #v-add']);
    await t.screenshot({ path: `${out}/applicant-video-sheet-${w}.png` });
    small = true;
    await t.goto(THEME + 'dashboard/'); await t.click('[data-do="video"]');
    // a file that is not a video, and one over the limit, are refused before anything is sent
    await t.setInputFiles('#v-pick', file('notes.pdf', Buffer.from('%PDF-1.4 notes')));
    let said = await t.evaluate(() => [document.getElementById('v-err').hidden ? '' : document.getElementById('v-err').textContent, document.getElementById('v-send').disabled, document.getElementById('v-list').hidden].join('|'));
    if (said !== 'Upload an MP4, MOV or WebM video.|true|true') errors.push(`${w} a PDF chosen as the video: ${said}`);
    await t.setInputFiles('#v-pick', file('long.mp4', Buffer.concat([VIDEO, VIDEO, VIDEO])));
    said = await t.evaluate(() => [document.getElementById('v-err').hidden ? '' : document.getElementById('v-err').textContent, document.getElementById('v-send').disabled].join('|'));
    if (!/^The video is too big\. The limit is \d+ MB\.\|true$/.test(said)) errors.push(`${w} a video over the limit: ${said}`);
    if (posts.length) errors.push(`${w} something was sent before a video was chosen: ${posts.join(' / ')}`);
    // the real one: its name shows as the mock shows it, then it goes up while the sheet stays shut to everything else
    const real = file(`Demo lesson ${w}.mp4`, VIDEO);
    await t.setInputFiles('#v-pick', real);
    await m.setInputFiles('#v-pick', real);
    said = await t.evaluate(() => [document.getElementById('v-err').hidden, document.getElementById('v-list').textContent, document.getElementById('v-add').textContent, document.getElementById('v-send').disabled].join('|'));
    if (said !== `true|VIDDemo lesson ${w}.mp4|Choose Another Video|false`) errors.push(`${w} a video chosen: ${said}`);
    diff(`${w} a chosen video's row mock|theme`, (await boxes(m, '#v-list')).map(x => [x[0], 0, 0, x[3], x[4]]), (await boxes(t, '#v-list')).map(x => [x[0], 0, 0, x[3], x[4]]));
    slow = 250;
    await t.click('#v-send');
    await t.waitForFunction(() => /^Uploading your video: \d+%\. Keep this page open\.$/.test(document.getElementById('v-hint').textContent));
    said = await t.evaluate(() => [document.getElementById('v-add').disabled, document.getElementById('v-send').disabled, [...document.querySelectorAll('#video-sheet [data-close]')].every(x => x.disabled)].join('|'));
    if (said !== 'true|true|true') errors.push(`${w} while the video uploads the sheet's buttons are ${said}`);
    await t.keyboard.press('Escape');
    if (await t.evaluate(() => document.getElementById('video-sheet').hidden)) errors.push(`${w} Escape closed the sheet while the video was uploading`);
    await t.waitForFunction(() => !document.getElementById('video-sheet'), null, { timeout: 30000 }).catch(() => errors.push(`${w} the upload did not end on the page it should: ${t.url()}`));
    slow = 0; small = false;
    await settle(t);
    if (posts.join(' / ') !== [`post=code:* post=sxp_applicant:start post=name:Demo lesson ${w}.mp4 post=size:2500`, 'post=code:* post=sxp_applicant:piece post=at:0 file=piece', 'post=code:* post=sxp_applicant:piece post=at:1 file=piece', 'post=code:* post=sxp_applicant:piece post=at:2 file=piece', 'post=code:* post=sxp_applicant:finish'].join(' / ').replace(/\*/g, crypto.createHash('md5').update('shim-nonce' + 'sxp_applicant_' + WHO).digest('hex'))) errors.push(`${w} what the page sent: ${posts.join(' / ')}`);
    const kept = JSON.parse(now().meta[APP]._sxp_video || 'null');
    if (!kept || kept.size !== 2500 || kept.pieces !== 3 || kept.ext !== 'mp4') errors.push(`${w} the video as kept: ${JSON.stringify(kept)}`);
    said = await t.evaluate(() => [(document.querySelector('.toast') || {}).textContent || '', location.search, document.querySelectorAll('.stages .st-done').length, document.querySelector('.stages .st-now b').textContent, !!document.getElementById('video-sheet')].join('|'));
    if (said !== 'Your demo video was submitted.||3|Demo Video Reviewed|false') errors.push(`${w} after the upload the page says: ${said}`);
    await t.screenshot({ path: `${out}/applicant-uploaded-${w}.png`, fullPage: true });

    // ----- Tutor Agreement: the sheet beside the mock's, one name refused, two names signed -----
    put('approved');
    await mockAt(m, 'approved');
    await t.goto(THEME + 'dashboard/');
    await m.click('[data-do="sign"]'); await t.click('[data-do="sign"]');
    await m.evaluate(() => document.querySelectorAll('.mock-tools').forEach(e => e.remove()));
    await same(`${w} the agreement sheet`, m, t, SHEET_M, '#sign-sheet');
    await looks(`${w} the agreement sheet`, m, t, ['.sheet h2', '.sheet .when', '.sheet .about', '.sheet .resources a', '.sheet .resources .ft', '.sheet .field label', '.sheet .field input', '.sheet-foot .btn']);
    if (!/[?&]sheet=sign/.test(t.url()) === false) errors.push(`${w} opening the agreement with JavaScript left the page for ${t.url()}`);
    await m.fill('#s-name', 'Lerato'); await t.fill('#s-name', 'Lerato');
    await m.click('.sheet-foot .btn-blue'); await t.click('#sign-sheet .sheet-foot .btn-blue');
    await same(`${w} the agreement sheet with one name`, m, t, SHEET_M, '#sign-sheet');
    if (posts.length) errors.push(`${w} one name was sent to the server: ${posts.join(' / ')}`);
    await t.screenshot({ path: `${out}/applicant-sign-sheet-${w}.png` });
    await t.keyboard.press('Escape');
    if (!(await t.evaluate(() => document.getElementById('sign-sheet').hidden && document.getElementById('team-bg').hidden && document.body.style.overflow === ''))) errors.push(`${w} Escape did not close the agreement`);
    await t.click('[data-do="sign"]');
    await t.fill('#s-name', 'Lerato Khumalo');
    await t.click('#sign-sheet .sheet-foot .btn-blue');
    await t.waitForURL(/\/dashboard\/$/);
    await settle(t);
    if (!/post=sxp_applicant:sign post=code:[a-f0-9]{32} post=full_name:Lerato Khumalo$/.test(posts.join(' / '))) errors.push(`${w} what signing sent: ${posts.join(' / ')}`);
    said = await t.evaluate(() => [(document.querySelector('.toast') || {}).textContent || '', document.querySelectorAll('.stages .st-done').length, document.querySelector('.stages .st-now b').textContent, document.querySelector('.stages .st-now div span').textContent, document.querySelector('.act-card').textContent.replace(/\s+/g, ' ').trim()].join('|'));
    if (said !== 'Your tutor agreement is signed.|6|Dashboard Unlocked|We are setting up your tutor dashboard and will email you when it is open.|Awaiting Your Action You are all caught up.') errors.push(`${w} after signing the page says: ${said}`);
    if (now().meta[APP]._sxp_signed_name !== 'Lerato Khumalo') errors.push(`${w} the signature as kept: ${now().meta[APP]._sxp_signed_name}`);
    await t.screenshot({ path: `${out}/applicant-signed-${w}.png`, fullPage: true });
    let wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) errors.push(`${w} the signed page scrolls sideways by ${wide}px`);

    // ----- approved, with no agreement saved yet: the task is there and its button is off -----
    put('nofile');
    await t.goto(THEME + 'dashboard/'); await settle(t);
    said = await t.evaluate(() => { const x = document.querySelector('.act-row .btn'), s = getComputedStyle(x); return [x.tagName, x.disabled, s.cursor, s.pointerEvents, +s.opacity < 1 || s.backgroundColor].join('|'); });
    if (!/^BUTTON\|true\|/.test(said)) errors.push(`${w} with no agreement saved, Open Agreement is ${said}`);
    const off = await t.evaluate(() => { const x = document.querySelector('.act-row .btn'), s = getComputedStyle(x); return s.backgroundColor + ' ' + s.opacity; });
    put('approved'); await t.goto(THEME + 'dashboard/'); await settle(t);
    const on = await t.evaluate(() => { const x = document.querySelector('.act-row .btn'), s = getComputedStyle(x); return s.backgroundColor + ' ' + s.opacity; });
    if (off === on) errors.push(`${w} Open Agreement looks the same switched off as on (${off})`);
    put('nofile'); await t.goto(THEME + 'dashboard/'); await settle(t);
    await t.screenshot({ path: `${out}/applicant-no-agreement-${w}.png`, fullPage: true });
    wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) errors.push(`${w} the page with no agreement scrolls sideways by ${wide}px`);

    // ----- the menu, the account menu, and the links -----
    said = await t.evaluate(() => [[...document.querySelectorAll('.side nav a, .side .side-foot a')].filter(a => a.getClientRects().length).map(a => a.textContent.trim()).join(','), [...document.querySelectorAll('.tabbar a')].filter(a => a.getClientRects().length).map(a => a.textContent.trim()).join(','), [...document.querySelectorAll('.acct-menu a, .acct-menu button')].map(a => a.textContent.trim()).join(',')].join('|'));
    // on a phone an applicant has no bar at the bottom, as in the mock: the one page is Home, and Log Out is in the account menu
    if (said !== (w > 900 ? 'Home,Log Out||Log Out' : '||Log Out')) errors.push(`${w} the menus hold: ${said}`);
    if (quiet.length) errors.push(`${w} the browser reported: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();

    // ----- with JavaScript off: the page reads the same, the agreement opens from its link and signs -----
    const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const p = await plain.newPage();
    put('shortlisted');
    await p.goto(THEME + 'dashboard/');
    said = await p.evaluate(() => [document.querySelector('.act-card noscript') ? 'line' : '', document.querySelectorAll('.stages li').length, document.getElementById('video-sheet').hidden].join('|'));
    if (said !== 'line|7|true') errors.push(`${w} with JavaScript off the shortlisted page: ${said}`);
    put('approved');
    await p.goto(THEME + 'dashboard/');
    await p.click('[data-do="sign"]');
    await p.waitForURL(/\?sheet=sign$/);
    if (await p.evaluate(() => document.getElementById('sign-sheet').hidden || document.getElementById('team-bg').hidden)) errors.push(`${w} with JavaScript off the agreement does not open from its link`);
    await p.fill('#s-name', 'Lerato');
    await p.click('#sign-sheet .sheet-foot .btn-blue');
    said = await p.evaluate(() => [document.getElementById('sign-sheet').hidden, (document.querySelector('#sign-sheet .field.bad .f-err') || {}).textContent, document.getElementById('s-name').value].join('|'));
    if (said !== 'false|Type your first name and surname.|Lerato') errors.push(`${w} with JavaScript off, one name: ${said}`);
    await p.screenshot({ path: `${out}/applicant-sign-plain-${w}.png` });
    await p.fill('#s-name', 'Lerato Khumalo');
    await p.click('#sign-sheet .sheet-foot .btn-blue');
    await p.waitForURL(/\?did=signed$/);
    if (now().meta[APP]._sxp_signed_name !== 'Lerato Khumalo') errors.push(`${w} with JavaScript off the agreement was not signed`);
    await plain.close();
  }
  await b.close();
  server.close();
  console.log(`applicant errors ${JSON.stringify(errors, null, 1)}`);
})().catch(e => { console.log(`applicant errors ${JSON.stringify(errors.concat('the check stopped: ' + String(e.stack || e).split('\n').filter(l => !/node_modules/.test(l)).slice(0, 6).join(' / ')), null, 1)}`); process.exit(0); });
