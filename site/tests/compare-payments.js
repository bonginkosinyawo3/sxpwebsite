// Compares Payments on the live site (page-payments.php, drawn by the WordPress stand-in) with the mock's
// payments.html (port 8765), box by box and word by word, at five screen sizes, as a Payments VA and as a director:
// To Check and the form that checks a proof; Behind, a family's form and the question before a subscription ends;
// Refunds as each of them lists them, a refund that waits, one to pay back and one that is paid back, and Record
// A Refund; and History. The live site is given the mock's own made-up office (dash-data.js, addMockOffice()).
// Then what the mock cannot show: the list under Find A Learner as it is typed, a form that is refused, and a
// proof confirmed through the browser. The pages are served by this script itself, on a port of its own, so the
// forms reach the plugin as they would on the site. Who may do what is checked in pay-cases.js.
// Usage: node compare-payments.js <theme folder> <folder the stand-in's pages are in> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { spawnSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockOffice } = require('./dash-data.js');
const [theme, root, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const MOCK = 'http://localhost:8765/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const work = path.join(root, '..', 'payments-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });
const errors = [];

// ---------- the site: the mock's office, with the mock's Payments VA and director, at the mock's moment ----------
const VA = 61, PVA = 62, DIRECTOR = 73, DIRECTOR2 = 74;
const NOW = new Date(2027, 1, 9, 14, 10);
let made = null;
function site() {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  const person = (login, name) => ({ user_login: `${login}@example.com`, user_email: `${login}@example.com`, display_name: name, first_name: name.split(' ')[0], last_name: name.split(' ')[1], roles: ['administrator'], registered: '2026-12-01 08:00:00' });
  M.site.users = { [DIRECTOR]: person('sizwe', 'Sizwe Ndlovu'), [DIRECTOR2]: person('naledi', 'Naledi Ndlovu') };
  M.site.usermeta[DIRECTOR] = { sxp_director: '1' };
  M.site.usermeta[DIRECTOR2] = { sxp_director: '1' };
  M.site.options.sxp_settings = { notify_email: 'admin@example.com' };
  made = addMockOffice(M, { by: { 1: VA, 2: DIRECTOR, 3: PVA, 4: DIRECTOR2 }, now: NOW.getTime() });
  return M.site;
}

// ---------- this script's own server: the theme's files as they are, and the page answered by the stand-in ----------
const db = path.join(work, 'site.json');
let visits = 0, who = 'pva';
const put = () => fs.writeFileSync(db, JSON.stringify(site()));
const now = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const PAGES = { '/payments/': 'payments', '/dashboard/': 'dashboard' };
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
const SHEET = '.team-sheet';

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const LIVE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  for (const [w, h] of sizes) {
    const tag = `${w}x${h}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const m = await ctx.newPage(), t = await ctx.newPage();
    for (const p of [m, t]) p.on('pageerror', e => errors.push(`${tag} a script stopped: ${e.message}`));
    const both = async (role, tab) => {
      who = role === 'director' ? `made${DIRECTOR}` : 'pva';
      await m.goto(`${MOCK}payments.html?as=${role}&tab=${tab}`); await t.goto(`${LIVE}/payments/?tab=${tab}`);
    };
    // the form over the page: opened the way a person opens it, on each
    const open = async (mockSel, liveSel) => {
      await m.click(mockSel); await m.waitForSelector(`${SHEET}.open, ${SHEET}`, { state: 'visible' });
      await Promise.all([t.waitForNavigation(), t.click(liveSel)]); await t.waitForSelector('#pay-sheet');
      await m.waitForTimeout(350); await t.waitForTimeout(350);
    };
    const close = async () => { await m.keyboard.press('Escape'); await Promise.all([t.waitForNavigation(), t.keyboard.press('Escape')]); await m.waitForTimeout(350); };
    put();

    // ----- a Payments VA -----
    await both('pva', 'check');
    await same(`${tag} to check`, m, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-check-${w}.png`), fullPage: true });
    await open('[data-proof="1042"]', 'a[href*="proof=1042"]');
    await same(`${tag} the proof form`, m, t, SHEET);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-proof-${w}.png`) });
    await close();

    await both('pva', 'behind');
    await same(`${tag} behind`, m, t);
    await open('[data-behind="311"]', `a[href*="sub=${made.subs['Sipho Dlamini']}"]`);
    await same(`${tag} a family that is behind`, m, t, SHEET);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-behind-${w}.png`) });
    await m.click(`${SHEET} [data-end]`);
    await Promise.all([t.waitForNavigation(), t.click(`${SHEET} a[href*="sure=1"]`)]);
    await m.waitForTimeout(300); await t.waitForTimeout(300);
    await same(`${tag} the question before a subscription ends`, m, t, SHEET);
    await m.click(`${SHEET} [data-keep]`);
    await Promise.all([t.waitForNavigation(), t.click(`${SHEET} .sheet-foot a.btn-ghost`)]);
    await m.waitForTimeout(300); await t.waitForTimeout(300);
    await same(`${tag} kept`, m, t, SHEET);
    await close();
    await open('[data-behind="324"]', `a[href*="sub=${made.subs['Lindiwe Khoza']}"]`);
    await same(`${tag} a family behind since today`, m, t, SHEET);
    await close();

    await both('pva', 'refunds');
    await same(`${tag} refunds, a Payments VA's`, m, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-refunds-${w}.png`), fullPage: true });
    for (const [id, what] of [[7, 'a refund that waits'], [6, 'a refund to pay back'], [5, 'a refund paid back']]) {
      await open(`[data-refund="${id}"]`, `a[href*="refund=${made.refunds[id]}"]`);
      await same(`${tag} ${what}`, m, t, SHEET);
      if (id === 6 && (w === 1440 || w === 390)) await t.screenshot({ path: path.join(out, `payments-pay-back-${w}.png`) });
      await close();
    }
    await open('[data-new]', 'a[href*="sheet=new"]');
    await same(`${tag} record a refund`, m, t, SHEET);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-new-${w}.png`) });
    // a payment is chosen: the amount follows on both, and a refused form says the same
    const pick = made.keys[Object.keys(made.keys).find(k => k.startsWith('Zinhle Ngcobo|'))];
    await m.selectOption('#rf-pay', { label: await t.$eval(`#rf-pay option[value="${pick}"]`, o => o.textContent) });
    await t.selectOption('#rf-pay', pick);
    await same(`${tag} a payment chosen`, m, t, SHEET);
    for (const p of [m, t]) { await p.fill('#rf-amount', '9000'); await p.selectOption('#rf-why', 'Other'); await p.click(`${SHEET} button[type=submit]`); await p.waitForTimeout(250); }
    await same(`${tag} a refund that is refused`, m, t, SHEET);
    await close();

    await both('pva', 'history');
    await same(`${tag} history`, m, t);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-history-${w}.png`), fullPage: true });
    // Find A Learner, as it is typed
    for (const p of [m, t]) await p.fill('#pay-find', 'tha');
    await t.waitForFunction(() => document.querySelectorAll('#pay-hist .pay-row').length === 3);
    await same(`${tag} a learner found`, m, t);
    for (const p of [m, t]) await p.fill('#pay-find', 'zzz');
    await t.waitForFunction(() => !document.querySelector('#pay-hist .pay-row'));
    await same(`${tag} nobody found`, m, t);

    // ----- a director -----
    await both('director', 'refunds');
    await same(`${tag} refunds, a director's`, m, t);
    await open('[data-refund="7"]', `a[href*="refund=${made.refunds[7]}"]`);
    await same(`${tag} a refund for a director to decide`, m, t, SHEET);
    if (w === 1440 || w === 390) await t.screenshot({ path: path.join(out, `payments-decide-${w}.png`) });
    for (const p of [m, t]) { await p.click(p === m ? `${SHEET} [data-decide="declined"]` : `${SHEET} button[value="declined"]`); await p.waitForTimeout(250); }
    await same(`${tag} declining without a comment`, m, t, SHEET);
    await close();

    // ----- what the mock cannot show: a proof confirmed through the browser, with JavaScript on -----
    if (w === 1440) {
      who = 'pva';
      await t.goto(`${LIVE}/payments/?tab=check&proof=1042`);
      await Promise.all([t.waitForNavigation(), t.click('#pay-save')]);
      await settle(t);
      const toast = await t.evaluate(() => (document.querySelector('.toast') || {}).textContent || '');
      if (!/Payment confirmed\. The family was emailed\./.test(toast)) errors.push(`after Confirm Payment the page says: "${toast}"`);
      if ((now().meta[1042] || {})._sxp_status !== 'confirmed') errors.push('Confirm Payment through the browser did not confirm the fee');
      if (/did=/.test(t.url())) errors.push(`the word stays in the address after it was said: ${t.url()}`);
      const left = await t.$$eval('#pay .as-row', r => r.length);
      if (left !== 1) errors.push(`after confirming one proof ${left} are listed`);
    }
    await ctx.close();
  }

  // ----- with JavaScript off: every form opens from its address and is sent -----
  {
    put(); who = 'pva';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(`${LIVE}/payments/?tab=refunds&sheet=new`);
    const pick = made.keys[Object.keys(made.keys).find(k => k.startsWith('Mpho Sithole|'))];
    await p.selectOption('#rf-pay', pick); await p.fill('#rf-amount', '250'); await p.selectOption('#rf-why', 'A live lesson did not take place');
    await Promise.all([p.waitForNavigation(), p.click('#pay-save')]);
    const mine = Object.entries(now().posts).filter(([id, x]) => x.type === 'sxp_refund' && !Object.values(made.refunds).includes(+id));
    if (mine.length !== 1 || now().meta[mine[0][0]]._sxp_cents !== '25000') errors.push(`with JavaScript off a refund is not recorded: ${JSON.stringify(mine)}`);
    if (!/tab=refunds&did=recorded/.test(p.url())) errors.push(`with JavaScript off, after recording: ${p.url()}`);
    await p.goto(`${LIVE}/payments/?tab=history&find=mpho`);
    const rows = await p.$$eval('#pay-hist .pay-row', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    if (rows.length !== 1 || !/Refunding$/.test(rows[0])) errors.push(`with JavaScript off, Find A Learner: ${JSON.stringify(rows)}`);
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(JSON.stringify({ sizes: sizes.length, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
