// Compares the Year Planner on the live site (page-planner.php, drawn by the WordPress stand-in) with the mock's
// planner.html (port 8765), box by box and word by word, at five screen sizes, as an administrator, a tutor, a
// Subject Advisor and a director: a month, 3 months, the year and any months from and to; the arrows and Today; a
// kind switched off; an event's sheet and a day's; a task ticked on the page and in the sheet; the form as it
// opens, refused and filled in, with a link, a file, a task and a repeat; an event added, changed and removed.
// And the five parts added on 20 Dec: the reminder and the email tick in the form; a whole repeat changed and then
// removed at once; an event's name dragged to another day, on the wide screens; and the year's PDF, downloaded from
// both and read word for word. Then what the mock cannot show: an event added with JavaScript off. The pages are served by this script itself,
// on a port of its own, so the forms reach the plugin as they would on the site. Who may do what, every refusal,
// the emails and the locked files are checked in planner-cases.js.
// Usage: node compare-planner.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { siteFromMock, sast } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]].filter(x => !process.env.ONLY || process.env.ONLY.split(',').includes(String(x[0])));   // ONLY=1440,390 for a quick look
const work = path.join(root, '..', 'planner-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's six people, its events and its breaks, at the mock's moment ----------
// The stand-in's own people take the mock's names and numbers, so every list of people reads the same.
const NOW = '2027-02-09T14:10';
const USER = { 1: 'staff', 2: 'made2', 31: 'tutor', 32: 'tutor2', 33: 'made33', 51: 'advisor' };
const extra = 'SXP.now=new Date(2027,1,9,14,10);';
const db = path.join(work, 'site.json');
function build() {
  const M = siteFromMock(extra), s = M.site, P = M.SXP.planner;
  s.users = {};
  for (const p of P.people) {
    const [first, last] = p.name.split(' ');
    const mail = `${first.toLowerCase()}.${last.toLowerCase()}@example.com`;
    s.users[p.id] = { user_login: mail, user_email: mail, display_name: p.name, first_name: first, last_name: last, roles: [p.role === 'sa' ? 'sxp_subject_advisor' : p.role === 'tutor' ? 'tutor_instructor' : 'administrator'], registered: '2026-12-01 09:00:00' };
    s.usermeta[p.id] = Object.assign(s.usermeta[p.id] || {}, p.role === 'sa' ? { sxp_advisor_subjects: ['Life Sciences'] } : p.role === 'director' ? { sxp_director: '1' } : {});
  }
  s.usermeta[31] = Object.assign(s.usermeta[31] || {}, { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] });
  s.options.sxp_timetable.breaks = P.breaks.map(b => ({ from: b.from, to: b.to }));
  // the events, as the plugin keeps them (a file's words are all the page needs; nothing lies on the disk)
  const KINDS = { PDF: ['pdf', 'application/pdf'], PPTX: ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'] };
  let fileNo = 0;
  const fileOf = f => ({ file: crypto.createHash('md5').update('planner file' + (++fileNo)).digest('hex') + '.bin', ext: KINDS[f.t][0], type: KINDS[f.t][1], name: f.n });
  for (const e of P.events) {
    const id = 900 + e.id, tasks = (e.tasks || []).map(t => ({ id: t.id, what: t.what, who: t.who, due: t.due || '', done: t.done ? sast(new Date(t.done)) : 0 }));
    s.posts[id] = { type: 'sxp_event', status: 'publish', title: e.title, author: e.by };
    s.meta[id] = { _sxp_event_month: e.date.slice(0, 7), _sxp_event: {
      title: e.title, kind: e.kind, date: e.date, end: e.end || '', allday: !!e.allday, start: e.allday ? '' : e.start, finish: e.allday ? '' : (e.finish || ''), place: e.place || '', link: e.link || '', desc: e.desc || '',
      for: e.for, by: e.by, lead: e.lead || 0, links: (e.links || []).map(l => ({ name: l.name || '', url: l.url })), files: (e.files || []).map(fileOf), tasks, next: tasks.reduce((n, t) => Math.max(n, t.id), 0) + 1,
      // the reminder is left out where the mock leaves it out (it then counts as the day before); a repeat's events share a series
      ...(e.remind === undefined ? {} : { remind: String(e.remind) }), series: e.series || '', repeat: e.repeat || '' } };
    if (e.series) s.meta[id]._sxp_event_series = e.series;
    if (e.end) s.meta[id]._sxp_event_long = '1';
    if (tasks.some(t => !t.done)) s.meta[id]._sxp_event_open = '1';
  }
  return JSON.stringify(s);
}
const START = build();

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
let visits = 0, who = 'staff';
const put = () => fs.writeFileSync(db, START);
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const eventsNow = () => { const s = now(); return Object.keys(s.posts).filter(i => s.posts[i].type === 'sxp_event').map(i => Object.assign({ id: +i }, s.meta[i]._sxp_event)); };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    if (url.pathname !== '/planner/') {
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
    const run = spawnSync('php', [shim, theme, 'named', page, 'slug=planner', `db=${db}`, 'tutor', `user=${who}`, `now=${NOW}`, ...[...url.searchParams].map(([k, v]) => `get=${k}:${v}`), ...sent], { encoding: 'utf8' });
    if (run.status !== 0 || /Warning|Notice|Deprecated|Fatal/.test(run.stderr + run.stdout)) errors.push(`the stand-in gave a PHP notice or stopped on ${req.method} ${req.url}: ${(run.stderr + run.stdout).trim().slice(0, 240)}`);
    const body = fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : '';
    const to = /^REDIRECT (.*)$/m.exec(body), json = /^JSON (.*)$/m.exec(body);
    if (to) { res.writeHead(303, { location: to[1] }); return res.end(); }
    // the words of the year's PDF, as the page asks for them
    if (json) { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); return res.end(json[1]); }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(body);
  });
});

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// What is left out on both pages: the mock's "Mock only" lines and the live form's own way to remove an event (a
// form with nothing to see). A form counts as the box it stands for; a button and a link that look the same count
// as the same, since on the live site the buttons are links, so they work with JavaScript off.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,noscript *,template,style,option,.mock-tools,.mock-tools *,#pl-remove'))
  .map(e => {
    const r = e.getBoundingClientRect(), tag = e.tagName.toLowerCase();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'bad').join('.') : '';
    return [(e.matches('.btn, .sheet-close, .pl-cell, .pl-key, .pl-seg a') ? 'press' : tag === 'form' ? 'div' : tag) + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + (roots === '.team-sheet' ? 0 : scrollY)), Math.round(r.width), Math.round(r.height)];
  }), roots);
// The live form keeps spare rows for links and tasks out of sight, so only what shows is read: the words, what each
// box holds, and what each list offers.
const words = (p, roots) => p.evaluate(roots => {
  const seen = [];
  for (const root of document.querySelectorAll(roots)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement, t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t && e && !e.closest('script, style, noscript, template, option, .mock-tools') && e.getClientRects().length) seen.push(t);
    }
    for (const box of root.querySelectorAll('input:not([type=hidden]):not([type=file]), textarea, select')) {
      if (!box.getClientRects().length) continue;
      seen.push(box.type === 'checkbox' ? `{${box.checked}}` : `[${box.value.replace(/\s+/g, ' ').trim()}]`);
      if (box.tagName === 'SELECT') seen.push(`<${[...box.options].map(o => o.textContent.trim()).join('|')}>`);
    }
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
  if (!tt.length) errors.push(`${label} nothing to read`);
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage.slice(0, 60), s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.opacity, s.textDecorationLine].join('|'); }), sel);
// phone: what is not shown at phone sizes (the names on the days), so nothing matching there is not a mistake
async function looks(label, m, t, sels, phone = []) {
  // the pointer rests where the last click left it, and what is under it would show its hover colour on one page only
  await m.mouse.move(1, 1); await t.mouse.move(1, 1);
  for (const p of [m, t]) { await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})))); }
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length && !phone.includes(sel)) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
const expect = (label, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${label}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
// the line a page says after something was done (it fades after a few seconds, so it is read as soon as it shows)
const toast = async p => { try { await p.waitForFunction(() => { const x = document.querySelector('.toast.show'); return x && x.textContent.trim(); }, null, { timeout: 4000 }); } catch (e) { return ''; } return p.evaluate(() => document.querySelector('.toast.show').textContent.trim()); };

const TOP = ['.topbar h1', '.pl-seg a', '.pl-tools .btn', '.pl-nav b', '.pl-nav .btn'];
const GRID = ['.pl-month', '.pl-head', '.pl-cell', '.pl-cell b', '.pl-chip', '.pl-dot', '.pl-key'];
const ROWS = ['.sec-head h2', '.pl-row', '.pl-row h3', '.pl-row p', '.pl-row .when b', '.pl-row .when span', '.pl-row .btn'];
const TASKS = ['.pl-tasks', '.pl-task', '.pl-task b', '.pl-task p', '.pl-tick', '.pl-task .btn'];
const VIEW = ['.team-sheet', '.sheet-head h2', '.sheet-head .when', '.pl-kind', '.pl-desc', '.pl-facts dt', '.pl-facts dd', '.sheet-foot .btn'];
const FORM = ['.team-sheet', '.sheet-head h2', '.field label', '.field input', '.field select', '.field textarea', '.f-hint', '.sheet-foot .btn'];
const PDF = name => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nstand-in for ' + name) });
// a PDF that was downloaded: how many pages, and its words
const pdf = file => [(/Pages:\s+(\d+)/.exec(spawnSync('pdfinfo', [file], { encoding: 'utf8' }).stdout) || [])[1] || '0', spawnSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }).stdout.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const THEME = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();

  for (const [w, h] of sizes) {
    const at = `${w}`, shot = w === 1440 || w === 390, wide = w > 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(8000);
    // the mock at the same moment as the site
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + extra }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    // the mock's clock runs on from its moment while the page is open; here it stands still, as the stand-in's does
    await m.addInitScript(() => { const t0 = Date.now(); Date.now = () => t0; });
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    await m.goto(MOCK + 'index.html');
    const mock = async page => { await m.goto(MOCK + page); await settle(m); await m.addStyleTag({ content: '.mock-tools{display:none!important}' }); };
    const live = async page => { await t.goto(THEME + page); await settle(t); };
    // each person starts with the planner as it was: the mock's own changes forgotten, the site's put back
    const start = async (as, page) => { who = as; put(); await m.evaluate(() => localStorage.clear()); await mock(page); await live('planner/'); };
    // a press that draws the mock's page again and is a link, or sends a form, on the site
    const go = async sel => { await m.click(sel); await Promise.all([t.waitForNavigation(), t.click(sel)]); await settle(t); };
    // a press that stays on the page on both
    const press = async sel => { await m.click(sel); await t.click(sel); };
    // a box filled in, a list chosen from or a tick set, on both
    const set = async (sel, v) => { for (const p of [m, t]) { const box = p.locator(sel).first(), is = await box.evaluate(e => `${e.tagName}:${e.type || ''}`); if (is.startsWith('SELECT')) await box.selectOption(v); else if (is.endsWith(':checkbox')) await box.setChecked(!!v); else await box.fill(v); } };
    const said = async (label, want) => expect(label, [await toast(m), await toast(t)], [want, want]);
    const marks = () => t.evaluate(() => [...document.querySelectorAll('.side nav a.active')].map(a => a.dataset.key).join());
    const search = () => t.evaluate(() => location.search);
    const VIEWS = n => `.pl-seg a:nth-child(${n})`, PREV = '.pl-nav [aria-label^="Previous"]', NEXT = '.pl-nav [aria-label^="Next"]', TODAY = '.pl-today', ADD = '.pl-tools .btn-blue', SAVE = '.pl-form .sheet-foot .btn-blue', CLOSE = '.sheet-foot [data-close]';
    const day = n => `.pl-month .pl-cell:not(.out) >> nth=${n - 1}`;
    const row = name => `.pl-row:has(h3:text-is("${name}")) .btn`;
    const foot = name => `.sheet-foot .btn:has-text("${name}")`;
    const link = (n, k) => `#pl-links .pl-line:nth-child(${n}) input >> nth=${k}`;
    const task = (n, what) => `#pl-tasks .pl-line:nth-child(${n}) ${what}`;
    // Download PDF on both, and the two files read: the same name, as many pages, the same words
    const download = async (p, file) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }).catch(() => null), p.click('#pl-pdf')]); if (!dl) return ''; await dl.saveAs(file); return dl.suggestedFilename(); };
    const pdfs = async (label, name, holds) => {
      const fm = `${work}/${label.replace(/\W+/g, '-')}-mock.pdf`, ft = `${out}/planner-${label.replace(/\W+/g, '-')}.pdf`;
      const names = [await download(m, fm), await download(t, ft)];
      if (!names[0] || !names[1]) return errors.push(`${label}: no PDF came (${names.join(' | ')})`);
      expect(`${label}: the files' names`, names, [name, name]);
      const [pm, wm] = pdf(fm), [pt, wt] = pdf(ft);
      expect(`${label}: the PDF's pages`, pt, pm);
      if (wm !== wt) { let i = 0; while (i < wm.length && wm[i] === wt[i]) i++; errors.push(`${label}: the PDF's words differ at ${i}: mock "${wm.slice(Math.max(0, i - 40), i + 80)}" | theme "${wt.slice(Math.max(0, i - 40), i + 80)}"`); }
      for (const [word, there] of holds) if (wt.includes(word) !== there) errors.push(`${label}: the PDF ${there ? 'does not hold' : 'holds'} "${word}"`);
      for (const p of [m, t]) await p.waitForFunction(() => { const x = document.querySelector('#pl-pdf'); return x && !x.disabled && x.textContent.trim() === 'Download PDF'; });
    };
    // an event's name on a day, and the day it is dropped on
    const chip = name => `.pl-chip[data-move]:has-text("${name}")`, on = d => `.pl-month .pl-cell[data-day="${d}"]`;

    // ================= an administrator =================
    await start('staff', 'planner.html?as=admin');
    await same(`${at} an administrator's month`, m, t);
    await looks(`${at} an administrator's month`, m, t, TOP.concat(GRID, ROWS, TASKS), ['.pl-chip']);
    if (shot) await t.screenshot({ path: `${out}/planner-month-${w}.png`, fullPage: true });
    if (wide) expect(`${at} the menu marks`, await marks(), 'planner');
    await looks(`${at} Download PDF`, m, t, ['.pl-acts', '#pl-pdf', '#pl-pdf svg', '#pl-pdf span']);
    if (shot) await pdfs(`${at} an administrator's year`, 'ScienceXperts-Year-Planner-2027.pdf', [['Year Planner 2027', true], ['Events In 2027', true], ["Directors' Meeting", true], ['Downloaded by Zanele Dube on 9 February 2027 from the ScienceXperts dashboard.', true], ['teams.microsoft.com', false]]);

    // ----- the views -----
    await go(VIEWS(2));
    await same(`${at} 3 months`, m, t);
    await looks(`${at} 3 months`, m, t, TOP.concat(GRID, ROWS, ['.pl-month h3 a', '.pl-sub']), ['.pl-chip']);
    if (shot) await t.screenshot({ path: `${out}/planner-3-months-${w}.png`, fullPage: true });
    await go(NEXT);
    await same(`${at} the next 3 months`, m, t);
    await looks(`${at} the next 3 months`, m, t, ['.pl-today']);
    await go(PREV); await go(PREV);
    await same(`${at} the 3 months before`, m, t);
    await go(TODAY);
    await same(`${at} 3 months, back at today`, m, t);
    await go(VIEWS(3));
    await same(`${at} the year`, m, t);
    await looks(`${at} the year`, m, t, TOP.concat(GRID, ROWS, ['.pl-month h3 a', '.pl-sub']), ['.pl-chip']);
    if (shot) await t.screenshot({ path: `${out}/planner-year-${w}.png`, fullPage: true });
    await go(NEXT);
    await same(`${at} the next year`, m, t);
    await go(TODAY);
    await go(`.pl-month:nth-child(6) h3 a`);
    await same(`${at} a month reached from the year`, m, t);
    expect(`${at} the address of that month`, await search(), '?at=2027-06');
    await go(PREV);
    await same(`${at} the month before`, m, t);
    await go(VIEWS(4));
    await same(`${at} any months, as it opens`, m, t);
    await looks(`${at} any months, as it opens`, m, t, ['.pl-custom label', '.pl-custom input', '.pl-custom .btn']);
    await set('#pl-from', '2027-11'); await set('#pl-to', '2028-02');
    await go('.pl-custom .btn');
    await same(`${at} any months, from November to February`, m, t);
    if (shot) await t.screenshot({ path: `${out}/planner-custom-${w}.png`, fullPage: true });
    await set('#pl-from', '2027-06'); await set('#pl-to', '2027-03');
    await go('.pl-custom .btn');
    await same(`${at} any months, given the wrong way round`, m, t);
    await go(VIEWS(1));
    await same(`${at} the month after any months`, m, t);
    await go(TODAY);
    await same(`${at} this month again`, m, t);

    // ----- a kind switched off -----
    await go('.pl-key:nth-child(1)');
    await same(`${at} no online meetings`, m, t);
    await looks(`${at} no online meetings`, m, t, ['.pl-key', '.pl-key .pl-dot']);
    await go('.pl-key:nth-child(3)');
    await same(`${at} no online meetings and no deadlines`, m, t);
    await go(VIEWS(2));
    await same(`${at} 3 months without two kinds`, m, t);
    if (w === 1440) await pdfs(`${at} the year without two kinds`, 'ScienceXperts-Year-Planner-2027.pdf', [['Online Meeting', false], ['Deadline', false], ['School Break', true], ['Term 1 Test 1', true]]);
    await go('.pl-key:nth-child(5)');
    await same(`${at} 3 months without the breaks too`, m, t);
    await go('.pl-key:nth-child(5)'); await go('.pl-key:nth-child(3)'); await go('.pl-key:nth-child(1)');
    await go(VIEWS(1));
    await same(`${at} every kind on again`, m, t);

    // ----- an event's sheet, and a task ticked in it -----
    await go(row("Tutors' Monthly Meeting"));
    await same(`${at} an event's sheet`, m, t, SHEET);
    await looks(`${at} an event's sheet`, m, t, VIEW.concat(['.pl-join', '.tl-sub', '.tl-files a', '.tl-files span', '.pl-task', '.pl-task b', '.pl-task p', '.pl-tick']));
    if (shot) await t.screenshot({ path: `${out}/planner-event-${w}.png` });
    await go('.team-sheet .pl-tick >> nth=1');
    await said(`${at} a task ticked in the sheet`, 'Task done.');
    await same(`${at} the sheet with the task done`, m, t, SHEET);
    await go('.team-sheet .pl-tick >> nth=0');
    await said(`${at} a task unticked in the sheet`, 'Task not done.');
    await same(`${at} the sheet with the first task open again`, m, t, SHEET);
    await go(CLOSE);
    await same(`${at} the month after the ticks`, m, t);
    // what shows by itself: the day the task logs are due, and a school break
    await go(row('Task Logs Due For January 2027'));
    await same(`${at} the due day's sheet`, m, t, SHEET);
    await go(CLOSE);
    await go(VIEWS(2));
    await go(row('School Break'));
    await same(`${at} a break's sheet`, m, t, SHEET);
    await go(CLOSE);
    await go(row('Autumn Revision Week'));
    await same(`${at} the sheet of an event of five days`, m, t, SHEET);
    await go(CLOSE);
    await go(VIEWS(1));

    // ----- a task ticked on the page -----
    await same(`${at} the month before a task is ticked`, m, t);
    await go('.pl-tasks .pl-task:nth-child(1) .pl-tick');
    await said(`${at} a task ticked on the page`, 'Task done.');
    await same(`${at} the month with one task fewer`, m, t);

    // ----- a day's sheet, and the form -----
    await go(day(10));
    await same(`${at} a day's sheet`, m, t, SHEET);
    await looks(`${at} a day's sheet`, m, t, ['.team-sheet', '.sheet-head h2', '.pl-day-list .pl-row', '.pl-day-list h3', '.pl-day-list p', '.sheet-foot .btn']);
    if (shot) await t.screenshot({ path: `${out}/planner-day-${w}.png` });
    await go(foot('Add Event'));
    await same(`${at} Add Event for a day`, m, t, SHEET);
    await go(CLOSE);
    await go(day(11));
    await same(`${at} Add Event from an empty day`, m, t, SHEET);
    await go(CLOSE);
    await go(ADD);
    await same(`${at} Add Event`, m, t, SHEET);
    await looks(`${at} Add Event`, m, t, FORM.concat(['.tl-tick', '.tl-tick span']));
    if (shot) await t.screenshot({ path: `${out}/planner-form-${w}.png` });
    await press(SAVE);
    await same(`${at} Add Event with nothing typed`, m, t, SHEET);
    await looks(`${at} Add Event with nothing typed`, m, t, ['.field.bad label', '.field.bad input', '.f-err']);
    await set('#pl-title', 'Grade 12 Revision Planning');
    await set('#pl-kind', 'event'); await set('#pl-for', 'tutors'); await set('#pl-date', '2027-02-18');
    await set('#pl-allday', true);
    await same(`${at} Add Event, all day`, m, t, SHEET);
    await set('#pl-allday', false);
    await set('#pl-start', '18:00'); await set('#pl-finish', '17:00');
    await set('#pl-link', 'teams.microsoft.com/meet');
    await press(SAVE);
    await same(`${at} Add Event with a time and a link that are not right`, m, t, SHEET);
    await set('#pl-finish', '19:00'); await set('#pl-link', 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_x%40thread.v2/0');
    await set('#pl-place', 'Microsoft Teams'); await set('#pl-desc', 'What each class revises, and when.'); await set('#pl-lead', '51');
    await press('#pl-link-add'); await press('#pl-link-add');
    await set(link(1, 0), 'Revision timetable'); await set(link(1, 1), 'https://docs.example.com/revision'); await set(link(2, 0), 'Agenda');
    await same(`${at} Add Event with two rows for links`, m, t, SHEET);
    await press(SAVE);
    await same(`${at} Add Event with a link that has no address`, m, t, SHEET);
    await press('#pl-links .pl-line:nth-child(2) button');
    await same(`${at} Add Event with the second link row taken out`, m, t, SHEET);
    await press('#pl-task-add'); await press('#pl-task-add');
    await set(task(1, 'input:not([type=hidden]) >> nth=0'), 'Bring your revision plan'); await set(task(1, 'select'), '31'); await set(task(1, 'input[type=date]'), '2027-02-17');
    await set(task(2, 'input:not([type=hidden]) >> nth=0'), 'Book the revision lessons'); await set(task(2, 'select'), '1');
    for (const p of [m, t]) await p.setInputFiles('#pl-pick', [PDF('Revision plan.pdf')]);
    await set('#pl-repeat', 'week');
    await same(`${at} Add Event, filled in`, m, t, SHEET);
    await looks(`${at} Add Event, filled in`, m, t, ['.pl-line input', '.pl-line select', '.pl-line button', '.as-files li', '.as-files span', '.as-files b']);
    if (shot) await t.screenshot({ path: `${out}/planner-form-filled-${w}.png`, fullPage: true });
    await press(SAVE);
    await same(`${at} Add Event that repeats with no last day`, m, t, SHEET);
    await set('#pl-until', '2027-03-04');
    await go(SAVE);
    await said(`${at} the events added`, '3 events added.');
    await same(`${at} the month with the new events`, m, t);
    expect(`${at} the address after the events were added`, await search(), '');
    const made = eventsNow().filter(e => e.title === 'Grade 12 Revision Planning').sort((a, c) => a.date < c.date ? -1 : 1);
    expect(`${at} the events as kept`, made.map(e => [e.date, e.kind, e.for, e.start, e.finish, e.lead, e.by, e.links.map(l => l.name).join(), e.files.map(f => `${f.name}.${f.ext}`).join(), e.tasks.map(k => `${k.what}/${k.who}/${k.due}`).join('; ')]),
      [['2027-02-18', 'event', 'tutors', '18:00', '19:00', 51, 1, 'Revision timetable', 'Revision plan.pdf', 'Bring your revision plan/31/2027-02-17; Book the revision lessons/1/'], ['2027-02-25', 'event', 'tutors', '18:00', '19:00', 51, 1, 'Revision timetable', '', 'Bring your revision plan/31/2027-02-24; Book the revision lessons/1/'],
        ['2027-03-04', 'event', 'tutors', '18:00', '19:00', 51, 1, 'Revision timetable', '', 'Bring your revision plan/31/2027-03-03; Book the revision lessons/1/']]);

    // ----- the new event: seen, changed, removed -----
    await go(day(18));
    await same(`${at} the new event's day`, m, t, SHEET);
    await go('.pl-day-list .pl-row .btn');
    await same(`${at} the new event's sheet`, m, t, SHEET);
    await go(foot('Edit Event'));
    await same(`${at} Edit Event`, m, t, SHEET);
    await looks(`${at} Edit Event`, m, t, FORM.concat(['.pl-line input', '.pl-line select', '.as-files li']));
    if (shot) await t.screenshot({ path: `${out}/planner-edit-${w}.png`, fullPage: true });
    await set('#pl-title', '');
    await press(SAVE);
    await same(`${at} Edit Event with no title`, m, t, SHEET);
    await set('#pl-title', 'Grade 12 Revision Planning, Moved'); await set('#pl-date', '2027-02-19'); await set('#pl-end', '2027-02-20');
    await press(task(2, 'button'));
    await press('#pl-files [data-drop]');
    await same(`${at} Edit Event with a task and the file taken out`, m, t, SHEET);
    await go(SAVE);
    await said(`${at} the event saved`, 'Event saved.');
    await same(`${at} the month with the event moved`, m, t);
    await go(row('Grade 12 Revision Planning, Moved'));
    await same(`${at} the moved event's sheet`, m, t, SHEET);
    await go(foot('Edit Event'));
    await go('.sheet-foot .quiet.warn');
    await said(`${at} the event removed`, 'Event removed.');
    await same(`${at} the month without the event`, m, t);
    expect(`${at} what is left of the new events`, eventsNow().filter(e => /Grade 12 Revision/.test(e.title)).map(e => e.date).sort(), ['2027-02-25', '2027-03-04']);

    // ----- a whole repeat changed at once, then removed -----
    const meetings = () => eventsNow().filter(e => /^Tutors' (Monthly )?Meeting/.test(e.title)).sort((a, c) => a.date < c.date ? -1 : 1);
    await go(row("Tutors' Monthly Meeting"));
    await same(`${at} the sheet of one event of a repeat`, m, t, SHEET);
    await go(foot('Edit Event'));
    await same(`${at} Edit Event, for one of a repeat`, m, t, SHEET);
    await looks(`${at} Edit Event, for one of a repeat`, m, t, FORM.concat(['.sheet-foot .quiet']));
    await set('#pl-scope', 'all');
    await same(`${at} Edit Event, for all of the repeat`, m, t, SHEET);
    if (shot) await t.screenshot({ path: `${out}/planner-repeat-${w}.png`, fullPage: true });
    await set('#pl-title', "Tutors' Meeting"); await set('#pl-date', '2027-02-11'); await set('#pl-remind', '7');
    await go(SAVE);
    await said(`${at} the whole repeat saved`, '3 events saved.');
    await same(`${at} the month with the repeat a day on`, m, t);
    expect(`${at} the repeat as kept`, meetings().map(e => [e.title, e.date, e.remind, e.tasks.map(k => `${k.due}${k.done ? ' done' : ''}`).join()]), [["Tutors' Meeting", '2027-02-11', '7', '2027-02-08 done,2027-02-10 done,2027-02-10'], ["Tutors' Meeting", '2027-03-11', '7', '2027-03-08,2027-03-10,2027-03-10'], ["Tutors' Meeting", '2027-04-15', '7', '2027-04-12,2027-04-14,2027-04-14']]);
    await go(VIEWS(2));
    await same(`${at} 3 months with the repeat a day on`, m, t);
    await go(row("Tutors' Meeting") + ' >> nth=1');
    await same(`${at} the second event of the repeat`, m, t, SHEET);
    await go(foot('Edit Event'));
    await set('#pl-scope', 'all');
    await go('.sheet-foot .quiet.warn');
    await said(`${at} the whole repeat removed`, '3 events removed.');
    await same(`${at} 3 months without the repeat`, m, t);
    expect(`${at} nothing is left of the repeat`, meetings().length, 0);
    await go(VIEWS(1));

    // ----- an event's name dragged to another day: where the days show their events by name -----
    if (wide) {
      await m.locator(chip("Directors' Meeting")).first().dragTo(m.locator(on('2027-02-18')));
      await Promise.all([t.waitForNavigation(), t.locator(chip("Directors' Meeting")).first().dragTo(t.locator(on('2027-02-18')))]);
      await settle(t);
      await said(`${at} an event dragged three days on`, 'Event moved to Thursday 18 February.');
      await same(`${at} the month with the event dragged`, m, t);
      await looks(`${at} the month with the event dragged`, m, t, ['.pl-chip', '.pl-cell']);
      if (w === 1440) await t.screenshot({ path: `${out}/planner-dragged-${w}.png`, fullPage: true });
      expect(`${at} the dragged event as kept`, eventsNow().filter(e => e.title === "Directors' Meeting").map(e => [e.date, e.tasks.map(k => k.due).join()]), [['2027-02-18', '2027-02-18']]);
      expect(`${at} the address after a drag`, await search(), '');
      // dropped on the day it is on: nothing happens on either
      await m.locator(chip("Directors' Meeting")).first().dragTo(m.locator(on('2027-02-18')));
      await t.locator(chip("Directors' Meeting")).first().dragTo(t.locator(on('2027-02-18')));
      await same(`${at} the month after a drop on the same day`, m, t);
    } else {
      expect(`${at} no names to drag on a phone`, [await m.locator('.pl-chip:visible').count(), await t.locator('.pl-chip:visible').count()], [0, 0]);
    }

    // ================= a tutor =================
    await start('tutor', 'planner.html?as=tutor');
    await same(`${at} a tutor's month`, m, t);
    await looks(`${at} a tutor's month`, m, t, TOP.concat(GRID, ROWS, TASKS), ['.pl-chip']);   // a tutor has Download PDF and no Add Event
    expect(`${at} a tutor drags nothing`, [await m.locator('[data-move]').count(), await t.locator('[data-move]').count()], [0, 0]);
    if (shot) await pdfs(`${at} a tutor's year`, 'ScienceXperts-Year-Planner-2027.pdf', [['Downloaded by Lerato Khumalo on 9 February 2027 from the ScienceXperts dashboard.', true], ["Directors' Meeting", false], ["Tutors' Monthly Meeting", true]]);
    if (shot) await t.screenshot({ path: `${out}/planner-tutor-${w}.png`, fullPage: true });
    await go(day(10));
    await same(`${at} a tutor's day with one event: the event`, m, t, SHEET);
    await looks(`${at} a tutor's event sheet`, m, t, VIEW.concat(['.pl-task', '.pl-tick']));
    await go('.team-sheet form .pl-tick');
    await said(`${at} a tutor's task ticked in the sheet`, 'Task done.');
    await same(`${at} a tutor's sheet with the task done`, m, t, SHEET);
    await go(CLOSE);
    await same(`${at} a tutor's month after the tick`, m, t);
    await go('.pl-tasks .pl-task:nth-child(1) .pl-tick');
    await same(`${at} a tutor's month after a tick on the page`, m, t);
    await go(row('Task Log Due For January 2027'));
    await same(`${at} a tutor's due day`, m, t, SHEET);
    await go(CLOSE);
    await go(VIEWS(2));
    await same(`${at} a tutor's 3 months`, m, t);
    await go(VIEWS(3));
    await same(`${at} a tutor's year`, m, t);
    await go(VIEWS(1));

    // ================= a Subject Advisor =================
    await start('advisor', 'planner.html?as=sa');
    await same(`${at} a Subject Advisor's month`, m, t);
    await looks(`${at} a Subject Advisor's month`, m, t, TOP.concat(GRID, ROWS, TASKS), ['.pl-chip']);
    if (shot) await t.screenshot({ path: `${out}/planner-advisor-${w}.png`, fullPage: true });
    await go(row('Term 1 Test 1 Papers Due'));
    await same(`${at} a Subject Advisor's own event`, m, t, SHEET);
    await go(foot('Edit Event'));
    await same(`${at} a Subject Advisor's Edit Event`, m, t, SHEET);
    await go(CLOSE);
    await go(row('Term 1 Test 1'));
    await same(`${at} an administrator's event, for a Subject Advisor`, m, t, SHEET);
    await go(CLOSE);
    await go(day(11));
    await same(`${at} a Subject Advisor's Add Event from an empty day`, m, t, SHEET);
    await set('#pl-title', 'Life Sciences Moderation'); await set('#pl-kind', 'other'); await set('#pl-for', 'sas'); await set('#pl-allday', true);
    await go(SAVE);
    await said(`${at} a Subject Advisor's event added`, 'Event added.');
    await same(`${at} a Subject Advisor's month with the event`, m, t);
    await go(VIEWS(3));
    await same(`${at} a Subject Advisor's year`, m, t);

    // ================= a director =================
    await start('made2', 'planner.html?as=director');
    await same(`${at} a director's month`, m, t);
    await go(row("Directors' Meeting"));
    await same(`${at} a director's own event`, m, t, SHEET);
    await go(CLOSE);

    if (quiet.length) errors.push(`${at} the page logged: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();

    // ----- JavaScript off: the same form, checked by the site -----
    if (shot) {
      const off = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      off.setDefaultTimeout(8000);
      const n = await off.newPage();
      const still = () => n.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
      const tap = async sel => { await Promise.all([n.waitForNavigation(), n.click(sel)]); await still(); };
      const line = () => n.evaluate(() => { const x = document.querySelector('noscript .toast:not([hidden]), .toast.show:not([hidden])'); return x ? x.textContent.trim() : ''; });
      const wrong = () => n.evaluate(() => [...document.querySelectorAll('.field.bad')].map(f => `${f.dataset.f}: ${f.querySelector('.f-err').textContent}`));
      who = 'advisor'; put();
      await n.goto(THEME + 'planner/'); await still();
      await tap('.pl-seg a:nth-child(3)');
      expect(`${at} JavaScript off, the year`, await n.evaluate(() => [document.querySelector('.pl-nav b').textContent, document.querySelectorAll('.pl-month').length]), ['2027', 12]);
      await tap('.pl-seg a:nth-child(1)');
      expect(`${at} JavaScript off, Download PDF and the names on the days`, await n.evaluate(() => [getComputedStyle(document.getElementById('pl-pdf')).display, !!document.querySelector('.pl-acts .btn-blue')]), ['none', true]);
      await tap('.pl-tools .btn-blue');
      expect(`${at} JavaScript off, the rows that show`, await n.evaluate(() => [...document.querySelectorAll('#pl-links .pl-line, #pl-tasks .pl-line')].filter(x => x.getClientRects().length).length), 17);
      expect(`${at} JavaScript off, the file box`, await n.evaluate(() => [getComputedStyle(document.getElementById('pl-pick')).display, getComputedStyle(document.getElementById('pl-add')).display]), ['block', 'none']);
      await tap('.pl-form .sheet-foot .btn-blue');
      expect(`${at} JavaScript off, nothing typed`, await wrong(), ['title: Give the event a title.', 'start: Enter the time it starts, or tick All day.']);
      await n.fill('#pl-title', 'Typed With JavaScript Off'); await n.fill('#pl-start', '16:00'); await n.fill('#pl-finish', '17:00'); await n.fill('#pl-date', '2027-02-11');
      await n.fill('#pl-tasks .pl-line:nth-child(1) input:not([type=hidden])', 'Send the notes'); await n.selectOption('#pl-tasks .pl-line:nth-child(1) select', '31');
      await n.fill('#pl-links .pl-line:nth-child(1) input >> nth=1', 'https://docs.example.com/notes');
      await n.setInputFiles('#pl-pick', [PDF('Notes.pdf')]);
      if (await n.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0) errors.push(`${at} JavaScript off, the form scrolls sideways`);
      await n.screenshot({ path: `${out}/planner-off-${w}.png` });
      await tap('.pl-form .sheet-foot .btn-blue');
      const kept = eventsNow().find(e => e.title === 'Typed With JavaScript Off') || { links: [], files: [], tasks: [] };
      expect(`${at} JavaScript off, an event added`, [await line(), kept.date, kept.start, kept.links.map(l => l.url).join(), kept.files.map(f => f.name).join(), kept.tasks.map(k => `${k.what}/${k.who}`).join()], ['Event added.', '2027-02-11', '16:00', 'https://docs.example.com/notes', 'Notes', 'Send the notes/31']);
      await tap('.pl-row:has(h3:text-is("Typed With JavaScript Off")) .btn');
      await tap('.sheet-foot .btn:has-text("Edit Event")');
      await tap('.sheet-foot .quiet.warn');
      expect(`${at} JavaScript off, the event removed`, [await line(), eventsNow().some(e => e.title === 'Typed With JavaScript Off')], ['Event removed.', false]);
      if (await n.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0) errors.push(`${at} JavaScript off scrolls sideways`);
      await off.close();
    }
  }
  await b.close();
  server.close();
  console.log('planner compared with the mock: errors', JSON.stringify(errors, null, 1));
})().catch(e => { console.log('planner compared with the mock: errors', JSON.stringify([String(e && e.stack || e)].concat(errors), null, 1)); process.exit(1); });
