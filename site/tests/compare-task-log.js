// Compares the Task Log on the live site (page-task-log.php, drawn by the WordPress stand-in) with the mock's
// task-log.html (port 8765), box by box and word by word, at five screen sizes, as a tutor, a Subject Advisor and an
// administrator: a month not submitted yet and a submitted one; the form for a line as it opens, as the category
// changes, refused, saved, changed and removed, before and after the month is submitted, each with its mark; the
// invoice details; submitting; a Subject Advisor's month and form; the administrators' list and their view of one
// person, with and without invoice details. The PDF the site makes is read against the mock's, word for word.
// Then what the mock cannot show: the whole way with JavaScript off. The pages are served by this script itself, on
// a port of its own, so the forms reach the plugin as they would on the site. Who may do what, and every refusal,
// is checked in task-log-cases.js.
// Usage: node compare-task-log.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { siteFromMock, addCourse, sast } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'task-log-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's four people and their months, at the mock's moment ----------
// The stand-in's own tutor, second tutor, Subject Advisor and administrator take the mock's names, so the numbers
// on the invoices are the mock's too.
const ADMIN = 62, NOW = '2027-02-09T14:10', FEB = '2027-02', JAN = '2027-01';
const USER = { 31: 'tutor', 32: 'tutor2', 51: 'advisor', 33: 'made33', [ADMIN]: 'pva' };
const EARLY = '2027-01-04T09:00';   // when the invoice details were saved: before any month was submitted
const extra = 'SXP.now=new Date(2027,1,9,14,10);';
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const db = path.join(work, 'site.json');
function build() {
  const M = siteFromMock(extra), s = M.site, T = M.SXP.taskLogs;
  const course = {
    31: M.ids['Life Sciences'],
    32: addCourse(s, M.next, { curric: 'CAPS', grade: 12, subject: 'Mathematics', topics: [], enrolled: false }),
    33: addCourse(s, M.next, { curric: 'IEB', grade: 12, subject: 'Physical Sciences', topics: [], enrolled: false }),
  };
  s.users = {};
  for (const p of T.people) {
    const [first, last] = p.name.split(' ');
    // each account was made in February, so January is the first month it reaches, as in the mock
    s.users[p.id] = { user_login: p.email, user_email: p.email, display_name: p.name, first_name: first, last_name: last, roles: [p.kind === 'sa' ? 'sxp_subject_advisor' : 'tutor_instructor'], registered: '2027-02-01 09:00:00' };
    s.usermeta[p.id] = p.kind === 'sa' ? { sxp_advisor_subjects: [p.subject] } : { _tutor_instructor_course_id: [String(course[p.id])] };
  }
  fs.writeFileSync(db, JSON.stringify(s));
  // the invoice details go in as each person saves them, so they are kept locked as on the site
  for (const p of T.people.filter(p => p.details)) {
    const page = path.join(work, 'seed.html');
    spawnSync('php', [shim, theme, 'named', page, 'slug=task-log', `db=${db}`, 'tutor', `user=${USER[p.id]}`, `now=${EARLY}`, `get=month:${JAN}`, 'post=sxp_log:details', `post=code:${md5(`sxp_log_${p.id}_${JAN}`)}`,
      ...Object.entries(p.details).map(([k, v]) => `post=d_${k}:${v}`)], { encoding: 'utf8' });
    if (!/^REDIRECT .*did=details/m.test(fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '')) errors.push(`the invoice details of ${p.name} were not saved`);
  }
  // the months, as the plugin keeps them
  const kept = JSON.parse(fs.readFileSync(db, 'utf8')), at = ms => ms ? sast(new Date(ms)) : 0;
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let id = 900, fileNo = 0;
  // a file the mock names: kept as the plugin keeps one (its words are all the page needs; nothing lies on the disk)
  const KINDS = { PDF: ['pdf', 'application/pdf'], JPG: ['jpg', 'image/jpeg'], PNG: ['png', 'image/png'], DOCX: ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], XLSX: ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] };
  const fileOf = f => ({ file: crypto.createHash('md5').update('file' + (++fileNo)).digest('hex') + '.bin', ext: KINDS[f.t][0], type: KINDS[f.t][1], name: f.n });
  for (const [key, sh] of Object.entries(T.sheets)) {
    const [who, month] = key.split('|'), p = T.people.find(x => x.id === +who);
    // The mock's Subject Advisor And Tutor joins its list of people only while a page is viewed as her (mock/README.md):
    // her months are not part of what the office sees here.
    if (!p) continue;
    kept.posts[++id] = { type: 'sxp_task_log', status: 'publish', title: `${p.name}, ${names[+month.slice(5) - 1]} ${month.slice(0, 4)}`, author: +who };
    kept.meta[id] = { _sxp_log_key: `${who}-${month}`, _sxp_log_month: month, _sxp_log: {
      kind: p.kind, next: sh.lines.reduce((n, l) => Math.max(n, l.id), 0) + 1, submitted: at(sh.submitted), changed: at(sh.changed), rates: null, signed: sh.submitted ? (p.details || p).name : '', again: !!sh.again, refs: sh.lines.filter(l => l.auto).map(l => 'review-104-' + at(l.at)),
      decisions: (sh.decisions || []).map(d => ({ what: d.what, at: at(d.at), by: ADMIN, name: d.name, comment: d.comment || '', files: (d.files || []).map(fileOf) })),
      lines: sh.lines.map(l => ({ id: l.id, date: l.date, cat: l.cat, desc: l.desc, qty: l.qty === undefined ? null : l.qty, rate: l.rate === undefined ? null : l.rate, link: l.link || '', notes: l.notes || '', at: at(l.at), edited: at(l.edited), late: !!l.late, removed: at(l.removed), files: (l.files || []).map(fileOf), auto: l.auto ? 'review-104-' + at(l.at) : '' })),
    } };
  }
  kept.options.sxp_log_first = T.first;
  return JSON.stringify(kept);
}
const START = build();

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
let visits = 0, who = 'tutor';
const put = () => fs.writeFileSync(db, START);
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const logOf = (user, month) => { const s = now(), id = Object.keys(s.posts).find(i => s.posts[i].type === 'sxp_task_log' && (s.meta[i] || {})._sxp_log_key === `${user}-${month}`); return id ? s.meta[id]._sxp_log : null; };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    if (url.pathname !== '/task-log/') {
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }); return res.end(fs.readFileSync(file));
    }
    const sent = [], body0 = Buffer.concat(chunks), kind = String(req.headers['content-type'] || ''), edge = /boundary=(?:"([^"]+)"|([^;]+))/.exec(kind);
    if (req.method === 'POST' && edge) {
      // a form with a file box: each part is a box (post=) or a file, handed to the stand-in as a real file (photo=)
      const sep = Buffer.from('--' + (edge[1] || edge[2]));
      for (let a = body0.indexOf(sep); a >= 0;) {
        const z = body0.indexOf(sep, a + sep.length); if (z < 0) break;
        const piece = body0.slice(a + sep.length + 2, z - 2), cut = piece.indexOf('\r\n\r\n');
        if (cut >= 0) {
          const head = piece.slice(0, cut).toString('utf8'), inside = piece.slice(cut + 4), name = (/name="([^"]*)"/.exec(head) || [])[1], file = /filename="([^"]*)"/.exec(head);
          if (!file) sent.push(`post=${name}:${inside.toString('utf8')}`);
          else if (file[1] && inside.length) { const kept = path.join(work, `up-${++visits}`); fs.writeFileSync(kept, inside); sent.push(`photo=${name}:${file[1]}:${kept}`); }
        }
        a = z;
      }
    } else if (req.method === 'POST') for (const [k, v] of new URLSearchParams(body0.toString('utf8'))) sent.push(`post=${k}:${v}`);
    const page = path.join(work, `page-${++visits}.html`);
    const run = spawnSync('php', [shim, theme, 'named', page, 'slug=task-log', `db=${db}`, 'tutor', 'vas=on', `user=${who}`, `now=${NOW}`, ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
    if (run.status !== 0 || /Warning|Notice|Deprecated|Fatal/.test(run.stderr + run.stdout)) errors.push(`the stand-in gave a PHP notice or stopped on ${req.method} ${req.url}: ${(run.stderr + run.stdout).trim().slice(0, 240)}`);
    const body = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '';
    const to = /^REDIRECT (.*)$/m.exec(body), json = /^JSON (.*)$/m.exec(body);
    if (to) { res.writeHead(303, { location: to[1] }); return res.end(); }
    // the words of the PDF, as the page asks for them
    if (json) { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); return res.end(json[1]); }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(body);
  });
});

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// What is left out on both pages: the mock's "Mock only" lines and the live form's own way to remove a line (a form
// with nothing to see). A form counts as the box it stands for; a button, a link and a switched-off arrow that look
// the same count as the same, since on the live site the buttons are links, so they work with JavaScript off.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,noscript *,template,style,option,.mock-tools,.mock-tools *,#tl-remove'))
  .map(e => {
    const r = e.getBoundingClientRect(), tag = e.tagName.toLowerCase();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'bad').join('.') : '';
    return [(e.matches('.btn, .sheet-close') ? 'press' : tag === 'form' ? 'div' : tag) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + (roots === '.team-sheet' ? 0 : scrollY)), Math.round(r.width), Math.round(r.height)];
  }), roots);
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript, template, option, .mock-tools') && e.getClientRects().length) seen.push(t);
    }
    // what a form holds is not text on the page: what is typed, what is picked, and what can be picked
    for (const box of root.querySelectorAll('input:not([type=hidden]), textarea, select')) if (box.getClientRects().length) seen.push(box.type === 'checkbox' ? `{${box.checked}}` : `[${box.value.replace(/\s+/g, ' ').trim()}]`);
    for (const sel of root.querySelectorAll('select')) seen.push(`<${[...sel.options].map(o => o.textContent.trim()).join('|')}>`);
    for (const bad of root.querySelectorAll('.field.bad')) seen.push(`!${bad.dataset.f}`);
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
const PAGE = '.content', SHEET = '.team-sheet';
async function same(label, m, t, roots = PAGE) {
  await settle(m); await settle(t);
  if (roots === PAGE) for (const p of [m, t]) { await p.evaluate(() => scrollTo({ top: 0, left: 0, behavior: 'instant' })); await p.waitForFunction(() => scrollY === 0); }
  else for (const p of [m, t]) await p.evaluate(() => { document.querySelector('.team-sheet').scrollTop = 0; });
  diff(`${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage.slice(0, 60), s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.opacity, s.textDecorationLine].join('|'); }), sel);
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
// a PDF's pages and words
const pdf = file => [(/Pages:\s+(\d+)/.exec(spawnSync('pdfinfo', [file], { encoding: 'utf8' }).stdout) || [])[1] || '0', spawnSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }).stdout.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()];

const MONTH = ['.topbar h1', '.tl-month b', '.tl-month .btn', '#tl-pdf', '.tl-status', '.sec-head h2', '.sec-head .btn', '.sec-head a:not(.btn)', '.tl-line', '.tl-line h3', '.tl-line p', '.tl-line .when b', '.tl-line .when span', '.tl-line .btn', '.tl-table th', '.tl-table td', '.tl-who p'];
const SHEET_LOOK = ['.team-sheet', '.sheet-head h2', '.sheet-head .when', '.field label', '.field input', '.field select', '.sheet-foot .btn'];
const FORM = SHEET_LOOK.concat(['.field textarea', '.f-hint']);
const LIST = ['.topbar h1', '.sec-head h2', '.as-rows', '.as-row', '.as-row h3', '.as-row p', '.as-row .ic', '.as-row .got', '.as-row .btn'];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const THEME = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();

  for (const [w, h] of sizes) {
    const at = `${w}`, shot = w === 1440 || w === 390;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
    ctx.setDefaultTimeout(8000);
    // the mock at the same moment as the site
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + extra }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    // the mock's clock runs on from its moment while the page is open; here it stands still, as the stand-in's does
    await m.addInitScript(() => { const t0 = Date.now(); Date.now = () => t0; });
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    await m.goto(MOCK + 'index.html'); await m.evaluate(() => localStorage.clear());
    const mock = async page => { await m.goto(MOCK + page); await settle(m); await m.addStyleTag({ content: '.mock-tools{display:none!important}' }); };
    const live = async page => { await t.goto(THEME + page); await settle(t); };
    // a press that draws the mock's page again and is a link, or sends a form, on the site
    const go = async sel => { await m.click(sel); await Promise.all([t.waitForNavigation(), t.click(sel)]); await settle(t); };
    // a press that stays on the page on both
    const press = async sel => { await m.click(sel); await t.click(sel); };
    const type = async boxes => { for (const [sel, v] of Object.entries(boxes)) for (const p of [m, t]) { if (sel === '#tl-cat' || sel === '#tl-type') await p.selectOption(sel, v); else await p.fill(sel, v); } };
    const said = async (label, want) => expect(label, [await toast(m), await toast(t)], [want, want]);
    const marks = () => t.evaluate(() => [...document.querySelectorAll('.side nav a.active')].map(a => a.dataset.key).join());
    const ADD = '.sec-head .btn', SAVE = '.sheet-foot .btn-blue', PREV = '.tl-month [aria-label="Previous month"]', NEXT = '.tl-month [aria-label="Next month"]';
    const edit = n => `.tl-line:nth-child(${n}) .btn`;
    const download = async (p, file) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }).catch(() => null), p.click('#tl-pdf')]); if (!dl) return ''; await dl.saveAs(file); return dl.suggestedFilename(); };
    const pdfs = async label => {
      const fm = `${work}/${label.replace(/\W+/g, '-')}-mock.pdf`, ft = `${out}/task-log-${label.replace(/\W+/g, '-')}.pdf`;
      const names = [await download(m, fm), await download(t, ft)];
      if (!names[0] || !names[1]) return errors.push(`${label}: no PDF came (${names.join(' | ')})`);
      expect(`${label}: the file's name`, names[1], names[0]);
      const [pm, wm] = pdf(fm), [pt, wt] = pdf(ft);
      expect(`${label}: the PDF's pages`, pt, pm);
      if (wm !== wt) { let i = 0; while (i < wm.length && wm[i] === wt[i]) i++; errors.push(`${label}: the PDF's words differ at ${i}: mock "${wm.slice(Math.max(0, i - 40), i + 80)}" | theme "${wt.slice(Math.max(0, i - 40), i + 80)}"`); }
      if (wt.length < 600) errors.push(`${label}: the PDF holds too little (${wt.length} letters)`);
    };

    // ================= a tutor =================
    who = 'tutor'; put();
    await mock('task-log.html?as=tutor'); await live('task-log/');
    await same(`${at} a tutor's month`, m, t);
    await looks(`${at} a tutor's month`, m, t, MONTH.concat(['.tl-send p', '.tl-send .btn']));
    if (shot) await t.screenshot({ path: `${out}/task-log-tutor-${w}.png`, fullPage: true });
    if (w > 900) expect(`${at} the menu marks`, await marks(), 'tasklog');
    expect(`${at} the month's arrows`, await t.evaluate(() => [...document.querySelectorAll('.tl-month .btn')].map(a => `${a.tagName} ${a.getAttribute('href') || 'off'}`)), ['A /task-log/?month=2027-01', 'SPAN off']);
    if (w === 1440) await pdfs('a tutor, pro forma');

    // ----- the form for a line -----
    await go(ADD);
    await same(`${at} Add Line`, m, t, SHEET);
    await looks(`${at} Add Line`, m, t, FORM);
    if (shot) await t.screenshot({ path: `${out}/task-log-line-${w}.png` });
    for (const cat of ['Marking', 'Other approved task', 'Test paper set', 'Live lesson']) { await type({ '#tl-cat': cat }); await same(`${at} Add Line, ${cat}`, m, t, SHEET); }
    await press(SAVE);
    await same(`${at} Add Line with nothing said`, m, t, SHEET);
    // refused by the mock at once and by the site after it is sent: the same line under the same box, what was typed kept
    await type({ '#tl-desc': 'Gr 11 Life Sciences, Respiration', '#tl-qty': 'two' });
    await go(SAVE);
    await same(`${at} Add Line with hours that are not a number`, m, t, SHEET);
    await type({ '#tl-qty': '1,5', '#tl-notes': 'Two learners were absent.' });
    await go(SAVE);
    await said(`${at} a line saved`, 'Line saved.');
    await same(`${at} a line added`, m, t);
    expect(`${at} the address after the line was said`, await t.evaluate(() => location.search), `?month=${FEB}`);
    // changed: it says when
    await go(edit(4));
    await same(`${at} Edit Line`, m, t, SHEET);
    await type({ '#tl-qty': '2' });
    await go(SAVE);
    await same(`${at} a line changed`, m, t);
    // removed before the month is submitted: gone
    await go(edit(4));
    await go('.sheet-foot .quiet.warn');
    await said(`${at} a line removed`, 'Line removed.');
    await same(`${at} a line removed`, m, t);

    // ----- the invoice details -----
    await go('.sec-head a:not(.btn)');
    await same(`${at} Invoice Details`, m, t, SHEET);
    await looks(`${at} Invoice Details`, m, t, SHEET_LOOK.concat(['.tl-sub', '.secure']));
    if (shot) await t.screenshot({ path: `${out}/task-log-details-${w}.png` });
    await type({ '#tl-branch': '4700' });
    await go(SAVE);
    await same(`${at} Invoice Details with a short branch code`, m, t, SHEET);
    await type({ '#tl-branch': '470010', '#tl-phone': '076 555 0199', '#tl-type': 'Cheque' });
    await go(SAVE);
    await said(`${at} the details saved`, 'Details saved.');
    await same(`${at} the details changed`, m, t);

    // ----- submitting -----
    await go('.tl-send .btn');
    await same(`${at} Submit Task Log`, m, t, SHEET);
    await looks(`${at} Submit Task Log`, m, t, ['.sheet-head h2', '.sheet-head .when', '.tl-dec', '.tl-tick', '.tl-tick span', '.sheet-foot .btn']);
    if (shot) await t.screenshot({ path: `${out}/task-log-submit-${w}.png` });
    await press(SAVE);
    await same(`${at} Submit Task Log without the tick`, m, t, SHEET);
    for (const p of [m, t]) await p.check('#tl-agree');
    await go(SAVE);
    await said(`${at} the month submitted`, 'Task log submitted.');
    await same(`${at} a month just submitted`, m, t);
    await looks(`${at} a month just submitted`, m, t, ['.tl-status', '.tl-status .state']);
    // after that: a line added is marked, a line removed stays, struck through
    await go(ADD);
    await type({ '#tl-desc': 'Gr 11 Life Sciences, catch-up lesson', '#tl-qty': '1' });
    await go(SAVE);
    await go(edit(1));
    await go('.sheet-foot .quiet.warn');
    await same(`${at} a submitted month changed`, m, t);
    await looks(`${at} a submitted month changed`, m, t, ['.tl-line', '.tl-line h3', '.tl-line p', '.tl-line .state']);
    if (shot) await t.screenshot({ path: `${out}/task-log-changed-${w}.png`, fullPage: true });
    const feb = logOf(31, FEB) || { lines: [] };
    expect(`${at} February as kept`, [feb.lines.length, !!feb.submitted, feb.changed >= feb.submitted, feb.lines.filter(l => l.removed).length, feb.lines.filter(l => l.late).length, feb.signed], [4, true, true, 1, 1, 'Lerato Khumalo']);

    // ----- January: submitted, and changed since -----
    await go(PREV);
    await same(`${at} a tutor's January`, m, t);
    await looks(`${at} a tutor's January`, m, t, MONTH.concat(['.tl-status .state', '.tl-line .state', '.tl-decs', '.tl-dec-row p', '.tl-dec-row b', '.tl-files li', '.tl-files a', '.tl-files span', '.tl-send p', '.tl-send .btn']));
    if (shot) await t.screenshot({ path: `${out}/task-log-january-${w}.png`, fullPage: true });
    if (w === 1440) await pdfs('a tutor, submitted');
    await go(edit(8));
    await same(`${at} Edit Line, an approved task`, m, t, SHEET);
    await go('.sheet-close');
    // proof as files: the line's own file is listed, one more is added
    await go(edit(6));
    await same(`${at} Edit Line, with a file`, m, t, SHEET);
    await looks(`${at} Edit Line, with a file`, m, t, FORM.concat(['.as-files', '.as-files li', '.as-files li span', '.as-files li b', '.as-files .quiet']));
    for (const p of [m, t]) await p.setInputFiles('#tl-pick', [{ name: 'Seating plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nstand-in for a seating plan') }]);
    await same(`${at} Edit Line, a file added`, m, t, SHEET);
    if (shot) await t.screenshot({ path: `${out}/task-log-proof-${w}.png` });
    for (const p of [m, t]) await p.setInputFiles('#tl-pick', [{ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\na') }, { name: 'b.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nb') }]);
    expect(`${at} a fourth file is refused before it is sent`, await t.evaluate(() => [document.querySelectorAll('#tl-files li').length, document.querySelector('[data-f="files"] .f-err').textContent]), [3, 'Add up to 3 files.']);
    await t.click('#tl-files li:last-child [data-drop]'); await m.click('#tl-files li:last-child [data-drop]');
    await go(SAVE);
    await said(`${at} a line saved with its files`, 'Line saved.');
    await same(`${at} a line with two files`, m, t);
    expect(`${at} the line's files as kept`, ((logOf(31, '2027-01') || { lines: [] }).lines.find(l => l.id === 6) || { files: [] }).files.map(f => `${f.name}.${f.ext}`), ['Invigilation register.jpg', 'Seating plan.pdf']);
    // rejected: the changes are made, and it is submitted again
    await go('.tl-send .btn');
    await same(`${at} Submit Again`, m, t, SHEET);
    for (const p of [m, t]) await p.check('#tl-agree');
    await go(SAVE);
    await said(`${at} the month submitted again`, 'Task log submitted again.');
    await same(`${at} a month submitted again`, m, t);
    await looks(`${at} a month submitted again`, m, t, ['.tl-status', '.tl-status .state']);
    if (shot) await t.screenshot({ path: `${out}/task-log-again-${w}.png`, fullPage: true });
    await go(NEXT);

    // ================= a Subject Advisor =================
    who = 'advisor'; put(); await m.evaluate(() => localStorage.clear());
    await mock('task-log.html?as=sa'); await live('task-log/');
    await same(`${at} a Subject Advisor's month`, m, t);
    await looks(`${at} a Subject Advisor's month`, m, t, MONTH);
    if (shot) await t.screenshot({ path: `${out}/task-log-sa-${w}.png`, fullPage: true });
    await go(ADD);
    await same(`${at} a Subject Advisor's Add Line`, m, t, SHEET);
    for (const cat of ['Recruitment (demo review)', 'Pre-approved additional work', 'Session observation']) { await type({ '#tl-cat': cat }); await same(`${at} a Subject Advisor's Add Line, ${cat}`, m, t, SHEET); }
    await type({ '#tl-desc': 'Observed the Gr 10 Life Sciences live lesson' });
    await go(SAVE);
    await same(`${at} a Subject Advisor's line added`, m, t);
    await go(PREV);
    await same(`${at} a Subject Advisor's January`, m, t);
    if (w === 1440) await pdfs('a Subject Advisor, submitted');

    // ================= an administrator =================
    // the office's view is a Payments VA's and a director's (owner, 23 Dec); here the Payments VA
    who = 'pva'; put(); await m.evaluate(() => localStorage.clear());
    await mock('task-log.html?as=pva'); await live('task-log/');
    await same(`${at} everyone's month`, m, t);
    await looks(`${at} everyone's month`, m, t, LIST.concat(['.tl-month b', '.tl-month .btn']));
    if (shot) await t.screenshot({ path: `${out}/task-logs-${w}.png`, fullPage: true });
    if (w > 900) expect(`${at} an administrator's menu marks`, await marks(), 'tasklog');
    await go(PREV);
    await same(`${at} everyone's January`, m, t);
    await looks(`${at} everyone's January`, m, t, LIST);
    const row = name => `.as-row:has(h3:text-is("${name}")) .btn`;
    await go(row('Lerato Khumalo'));
    await same(`${at} a tutor's January as an administrator sees it`, m, t);
    await looks(`${at} a tutor's January as an administrator sees it`, m, t, MONTH.filter(s => !/\.btn\)?$/.test(s) || /tl-month/.test(s)).concat(['.tl-back', '.topbar .sub', '.tl-status .state']));
    if (shot) await t.screenshot({ path: `${out}/task-logs-one-${w}.png`, fullPage: true });
    expect(`${at} nothing to change for an administrator`, await t.evaluate(() => [...document.querySelectorAll('#log a, #log button')].map(a => a.textContent.trim() || a.getAttribute('aria-label'))), ['All Task Logs', 'Next month', 'Download PDF', 'Test 1 attendance register', 'Evidence', 'Invigilation register', 'Evidence', 'Approve']);
    if (w === 1440) await pdfs('an administrator');
    await go('.tl-back');
    await same(`${at} back at everyone's January`, m, t);
    // ----- approving and rejecting: a month that waits -----
    await go(row('Thandiwe Sibiya'));
    await same(`${at} a month to approve`, m, t);
    await looks(`${at} a month to approve`, m, t, ['.tl-status', '.tl-status .state', '.tl-send p', '.tl-send .btn']);
    await go('.tl-send .btn-ghost');
    await same(`${at} Reject Task Log`, m, t, SHEET);
    await looks(`${at} Reject Task Log`, m, t, ['.team-sheet', '.sheet-head h2', '.sheet-head .when', '.field label', '.field textarea', '.f-hint', '.sheet-foot .btn']);
    await press(SAVE);
    await same(`${at} Reject Task Log without a comment`, m, t, SHEET);
    for (const p of [m, t]) { await p.fill('#tl-comment', 'The lesson on 20 January ran for 1.5 hours, not 2.'); await p.setInputFiles('#tl-pick', [{ name: 'Teams attendance 20 Jan.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK\x03\x04\x14\x00\x06\x00stand-in for a spreadsheet', 'latin1') }]); }
    await same(`${at} Reject Task Log filled in`, m, t, SHEET);
    if (shot) await t.screenshot({ path: `${out}/task-log-reject-${w}.png` });
    await go(SAVE);
    await said(`${at} the month rejected`, 'Task log rejected.');
    await same(`${at} a month just rejected`, m, t);
    await looks(`${at} a month just rejected`, m, t, ['.tl-status', '.tl-status .state', '.tl-decs', '.tl-dec-row p', '.tl-dec-row b', '.tl-dec-row .say', '.tl-files a', '.tl-files span', '.tl-send p', '.tl-send .btn']);
    if (shot) await t.screenshot({ path: `${out}/task-log-rejected-${w}.png`, fullPage: true });
    await go('.tl-send .btn-blue');
    await same(`${at} Approve Task Log`, m, t, SHEET);
    await go(SAVE);
    await said(`${at} the month approved`, 'Task log approved.');
    await same(`${at} a month just approved`, m, t);
    await looks(`${at} a month just approved`, m, t, ['.tl-status', '.tl-status .state', '.tl-send p', '.tl-send .btn']);
    const jan = logOf(32, '2027-01') || { decisions: [] };
    expect(`${at} the decisions as kept`, jan.decisions.map(d => [d.what, d.name, d.comment, d.files.map(f => `${f.name}.${f.ext}`).join()]), [['rejected', 'Busisiwe Radebe', 'The lesson on 20 January ran for 1.5 hours, not 2.', 'Teams attendance 20 Jan.xlsx'], ['approved', 'Busisiwe Radebe', '', '']]);
    // marked as paid (22 Dec): the mock's button, and the site's form of one button
    await go('.tl-send .btn-blue');
    await said(`${at} the month marked as paid`, 'Task log marked as paid.');
    await same(`${at} a month marked as paid`, m, t);
    await looks(`${at} a month marked as paid`, m, t, ['.tl-status', '.tl-status .state', '.tl-send p', '.tl-send .btn']);
    expect(`${at} the mark as kept`, [!!(logOf(32, '2027-01') || {}).paid, ((logOf(32, '2027-01') || {}).paid || {}).name], [true, 'Busisiwe Radebe']);
    if (shot) await t.screenshot({ path: `${out}/task-log-paid-${w}.png`, fullPage: true });
    await go('.tl-back');
    await same(`${at} everyone's January after the decisions`, m, t);
    await looks(`${at} everyone's January after the decisions`, m, t, LIST);
    await go(NEXT);
    await go(row('Ayanda Mkhize'));
    await same(`${at} a month with nothing logged and no invoice details`, m, t);

    if (quiet.length) errors.push(`${at} the page logged: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();

    // ----- JavaScript off: the same forms, checked by the site -----
    if (shot) {
      const off = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      off.setDefaultTimeout(8000);
      const n = await off.newPage();
      const still = () => n.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
      const tap = async sel => { await Promise.all([n.waitForNavigation(), n.click(sel)]); await still(); };
      const line = () => n.evaluate(() => { const x = document.querySelector('noscript .toast:not([hidden]), .toast.show:not([hidden])'); return x ? x.textContent.trim() : ''; });
      const wrong = () => n.evaluate(() => [...document.querySelectorAll('.field.bad')].map(f => `${f.dataset.f}: ${f.querySelector('.f-err').textContent}`));
      who = 'tutor'; put();
      await n.goto(THEME + 'task-log/'); await still();
      expect(`${at} JavaScript off, Download PDF`, await n.evaluate(() => getComputedStyle(document.getElementById('tl-pdf')).display), 'none');
      await tap('.sec-head .btn');
      expect(`${at} JavaScript off, the form's boxes`, await n.evaluate(() => [...document.querySelectorAll('#tl-form .field')].filter(f => f.getClientRects().length).map(f => f.dataset.f)), ['date', 'cat', 'desc', 'qty', 'rate', 'link', 'files', 'notes']);
      await tap('.sheet-foot .btn-blue');
      expect(`${at} JavaScript off, nothing typed`, await wrong(), ['desc: Say what was done.', 'qty: Enter the hours, for example 1.5.']);
      await n.fill('#tl-desc', 'Typed with JavaScript off.'); await n.fill('#tl-qty', '1.5');
      if (await n.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0) errors.push(`${at} JavaScript off, the form scrolls sideways`);
      await n.screenshot({ path: `${out}/task-log-off-${w}.png` });
      await tap('.sheet-foot .btn-blue');
      expect(`${at} JavaScript off, a line saved`, [await line(), await n.evaluate(() => [...document.querySelectorAll('.tl-line p')].some(p => p.textContent === 'Typed with JavaScript off.'))], ['Line saved.', true]);
      await tap('.sec-head a:not(.btn)');
      await n.fill('#tl-phone', '076 555 0111');
      await tap('.sheet-foot .btn-blue');
      expect(`${at} JavaScript off, the details saved`, [await line(), /076 555 0111/.test(await n.textContent('.tl-who'))], ['Details saved.', true]);
      await tap('.tl-send .btn');
      await tap('.sheet-foot .btn-blue');
      expect(`${at} JavaScript off, no tick`, await wrong(), ['agree: Tick the box to confirm.']);
      await n.check('#tl-agree');
      await tap('.sheet-foot .btn-blue');
      expect(`${at} JavaScript off, submitted`, [await line(), await n.evaluate(() => document.querySelector('.tl-status .state').textContent.trim()), !!(logOf(31, FEB) || {}).submitted], ['Task log submitted.', 'Submitted', true]);
      if (await n.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0) errors.push(`${at} JavaScript off scrolls sideways`);
      await off.close();
    }
  }
  await b.close();
  server.close();
  console.log('task log compared with the mock: errors', JSON.stringify(errors, null, 1));
})().catch(e => { console.log('task log compared with the mock: errors', JSON.stringify([String(e && e.stack || e)].concat(errors), null, 1)); process.exit(1); });
