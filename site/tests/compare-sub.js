// Compares the theme's Subscription page and the Subscription tab of Account Settings (WordPress stand-in, port
// 8771) with the mock's subscription.html and account.html (port 8765), box by box and word by word, at five
// screen sizes. The stand-in's site holds the mock's own sample (dash-data.js, addSubscription): the same package,
// card and payments, so the two pages can be laid side by side.
// What is compared: the page for the parent with February's payment failed (as the mock opens), pending and paid,
// and cancelled in each of those; the same for the learner, who only reads it; for a learner who holds the
// account; the parent's Home with its payment notice and Subscription part; the Change Package sheet with its
// summary as subjects are ticked; the Cancel sheet; the receipt.
// By design the live site differs in three places, checked here on their own: Edit Payment Method has no boxes for a
// card number (the card is typed on Paystack's page); a cancelled subscription whose paid days are over asks
// before it takes a payment; and a receipt's PDF is a real file.
// Then: the two tabs, the sheets opening and closing and handing the keyboard back, each button sending the form
// the server reads, "Processing" on a button that takes a payment, the short line after a form, and every button
// still leading somewhere with JavaScript off. What the server does with each form is in billing-cases.js.
// Usage: node compare-sub.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar';
const SHEET = '.sheet-bg:not([hidden]),.sheet:not([hidden])';
const HIDE = '.mock-tools{display:none!important}';
const SAMPLE = { subjects: ['Mathematics', 'Life Sciences'], monthAmount: 500, extras: [] };

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// Every visible box under `roots`, with its place. A button is a button whether it sends a form or not.
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript,style,input[type=hidden]') && !(e.matches('form') && !e.className) && !(e.id === 'pay-notice' && !e.children.length))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'active' || !e.closest('.more-list')).join('.') : '';
    const tag = e.matches('.btn') ? 'btn' : e.matches('form.seg') ? 'div' : e.matches('form') ? 'form' : e.tagName.toLowerCase();
    return [tag + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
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
  return seen.join(' ').replace(/\s+([.,])/g, '$1');
}, roots);
function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 5) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 5) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(errors, label, m, t, roots = ROOTS) {
  await settle(m); await settle(t);
  if (roots === SHEET) for (const p of [m, t]) await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
  const wide = await t.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.sheet:not([hidden]) *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length]);
  if (wide[0] > 0 || wide[1]) errors.push(`${label} scrolls sideways by ${wide[0]}px, ${wide[1]} boxes in the sheet stick out`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.backgroundImage, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.cursor].join('|'); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = Math.max(a.findIndex((x, k) => x !== c[k]), 0); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[i])} | theme ${JSON.stringify(c[i])}`); }
  }
}
const PARTS = ['.notice', '.notice h3', '.notice p', '.notice .btn', '.n-ic', '.pkg', '.pkg-top h3', '.cost', '.cost b', '.state', '.subj li', '.subj .ic', '.fact', '.fact b', '.pkg-actions .btn', '.pkg-actions .quiet', '.pkg-note', '.method', '.m-ic', '.method h3', '.method p', '.method .btn', '.pays', '.pay-row', '.pay-what h3', '.pay-what p', '.pay-amt', '.pay-act .quiet', '.pay-act .btn', '.sec-head h2'];
// The mock's page with its account in one state (kept in the browser, as the mock keeps it).
async function mock(m, page, state) {
  await m.goto(MOCK + page);
  await m.evaluate(s => { localStorage.setItem('sxp-account-v1', JSON.stringify(s)); }, { ...SAMPLE, ...state });
  await m.goto(MOCK + page);
  await m.addStyleTag({ content: HIDE });
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const phone = w <= 900;
    // ----- the parent -----
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    await ctx.addInitScript(() => { try { localStorage.setItem('sxp-role', 'parent'); } catch (e) {} });
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.timetable.forEach(function(s){delete s.plan;});' + NEWS_AS_BUILT }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    for (const pay of ['failed', 'pending', 'paid']) {
      await mock(m, 'subscription.html', { pay, cancelled: false }); await t.goto(THEME + `sub-parent-${pay}.html`);
      await same(errors, `${w} parent ${pay}`, m, t);
      await looks(errors, `${w} parent ${pay}`, m, t, PARTS);
      if (pay === 'failed' && (w === 1440 || w === 390)) await t.screenshot({ path: `${out}/sub-parent-${w}.png`, fullPage: true });
      await mock(m, 'subscription.html', { pay, cancelled: true }); await t.goto(THEME + `sub-parent-cancelled-${pay}.html`);
      await same(errors, `${w} parent cancelled ${pay}`, m, t);
      await looks(errors, `${w} parent cancelled ${pay}`, m, t, PARTS);
      await mock(m, 'parent.html', { pay, cancelled: false }); await t.goto(THEME + `sub-home-${pay}.html`);
      await same(errors, `${w} home ${pay}`, m, t);
      await looks(errors, `${w} home ${pay}`, m, t, ['.notice', '.notice h3', '.notice p', '.notice .btn', '.sub-sum', '.sub-sum h3', '.sub-sum p', '.sub-sum .btn']);
    }
    await mock(m, 'parent.html', { pay: 'paid', cancelled: true }); await t.goto(THEME + 'sub-home-cancelled.html');
    await same(errors, `${w} home cancelled`, m, t);

    // ----- the sheets, on the page with everything paid and with February unpaid -----
    const SHEET_PARTS = ['.sheet:not([hidden])', '.sheet:not([hidden]) h2', '.sheet:not([hidden]) .lead', '.sheet:not([hidden]) .opt', '.sheet:not([hidden]) .opt .nm', '.sheet:not([hidden]) .opt .box', '.sheet:not([hidden]) .sum', '.sheet:not([hidden]) .sum-top h3', '.sheet:not([hidden]) .sum p', '.sheet:not([hidden]) .sheet-foot .btn', '.sheet:not([hidden]) .sheet-close', '.sheet-bg:not([hidden])'];
    const shut = async () => { for (const p of [m, t]) { await p.keyboard.press('Escape'); } };
    const tick = async subject => { for (const p of [m, t]) await p.click(`.sheet:not([hidden]) .opt:has-text("${subject}")`); };
    const confirm = p => p.evaluate(() => { const b = document.querySelector('.sheet:not([hidden]) #confirm'); return `${b.textContent.trim()}${b.disabled ? ' off' : ''} full:${document.querySelectorAll('.sheet:not([hidden]) .opt.full').length}`; });
    for (const pay of ['paid', 'failed']) {
      await mock(m, 'subscription.html', { pay, cancelled: false }); await t.goto(THEME + `sub-parent-${pay}.html`);
      await settle(m); await settle(t);
      await m.click('[data-act="change"]'); await t.click('[data-act="change"]');
      await same(errors, `${w} ${pay} change package`, m, t, SHEET);
      await looks(errors, `${w} ${pay} change package`, m, t, SHEET_PARTS);
      if (pay === 'paid' && (w === 1440 || w === 390)) await t.screenshot({ path: `${out}/sub-change-${w}.png` });
      // tick by tick: a third subject, a fourth (the fifth box is then off), down to one, none, and back to the two it has
      for (const subject of ['Geography', 'Accounting', 'Mathematics', 'Life Sciences', 'Geography', 'Accounting', 'Mathematics', 'Physical Sciences', 'Physical Sciences', 'Life Sciences']) {
        await tick(subject);
        const tm = await words(m, SHEET), tt = await words(t, SHEET);
        if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${w} ${pay} change package after ${subject}: mock "${tm.slice(Math.max(0, i - 40), i + 70)}" | theme "${tt.slice(Math.max(0, i - 40), i + 70)}"`); }
        const cm = await confirm(m), ct = await confirm(t);
        if (cm !== ct) errors.push(`${w} ${pay} change package after ${subject}: the button is "${cm}" on the mock and "${ct}" on the theme`);
      }
      await same(errors, `${w} ${pay} change package, back where it began`, m, t, SHEET);
      await shut();
      await m.click('[data-act="cancel"]'); await t.click('[data-act="cancel"]');
      await same(errors, `${w} ${pay} cancel`, m, t, SHEET);
      await looks(errors, `${w} ${pay} cancel`, m, t, SHEET_PARTS);
      if (pay === 'paid' && w === 390) await t.screenshot({ path: `${out}/sub-cancel-${w}.png` });
      await shut();
      // January's receipt (the mock numbers its sample receipts 147, and so is January's payment in the stand-in's site)
      const row = pay === 'paid' ? 1 : 0;
      await m.locator('[data-act="receipt"]').nth(row).click(); await t.locator('[data-act="receipt"]').nth(row).click();
      await same(errors, `${w} ${pay} receipt`, m, t, SHEET);
      await looks(errors, `${w} ${pay} receipt`, m, t, SHEET_PARTS);
      if (pay === 'paid' && w === 390) await t.screenshot({ path: `${out}/sub-receipt-${w}.png` });
      await shut();
      // Edit Payment Method: the same sheet with the same first line, but no boxes for a card: the card is typed on Paystack's page
      await m.click('[data-act="card"]'); await t.click('[data-act="card"]');
      await looks(errors, `${w} ${pay} card`, m, t, ['.sheet:not([hidden])', '.sheet:not([hidden]) h2', '.sheet:not([hidden]) .secure', '.sheet:not([hidden]) .sheet-foot .btn', '.sheet-bg:not([hidden])']);
      const card = await t.evaluate(() => { const s = document.querySelector('.sheet:not([hidden])'); return { title: s.querySelector('h2').textContent, lead: [...s.querySelectorAll('.lead')].map(x => x.textContent.trim()).join(' / '), boxes: s.querySelectorAll('input:not([type=hidden])').length, button: s.querySelector('#do-card').textContent.trim(), secure: s.querySelector('.secure').textContent.trim() }; });
      const lead = pay === 'paid' ? "The new card replaces the Visa ending 4521 for all future payments. / You type the new card on Paystack's page. Paystack checks the card with a R1 payment, which we refund straight away." : "The new card replaces the Visa ending 4521 for all future payments. / You type the new card on Paystack's page, and it pays February's R500.";
      if (JSON.stringify(card) !== JSON.stringify({ title: 'Edit Payment Method', lead, boxes: 0, button: 'Continue to Paystack', secure: 'Card details go straight to our payment partner. We never see or store the full card number.' })) errors.push(`${w} ${pay} Edit Payment Method reads ${JSON.stringify(card)}`);
      const mLead = await m.evaluate(() => document.querySelector('.sheet:not([hidden]) .lead').textContent.trim());
      if (!lead.startsWith(mLead)) errors.push(`${w} ${pay} Edit Payment Method begins differently from the mock's: "${mLead}"`);
      if (pay === 'paid' && (w === 1440 || w === 390)) await t.screenshot({ path: `${out}/sub-card-${w}.png` });
      const wide = await t.evaluate(() => [...document.querySelectorAll('.sheet:not([hidden]) *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length);
      if (wide) errors.push(`${w} ${pay} Edit Payment Method: ${wide} boxes stick out`);
      await shut();
    }

    // ----- a sheet opens and closes, and hands the keyboard back -----
    await t.goto(THEME + 'sub-parent-paid.html'); await settle(t);
    const where = () => t.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].find(x => !x.hidden); const a = document.activeElement; return { open: s ? s.querySelector('h2').textContent : '', focus: a.getAttribute('data-act') || a.className || a.tagName, scroll: document.body.style.overflow, bg: !document.getElementById('sub-bg').hidden }; });
    for (const [how, act] of [['Escape', () => t.keyboard.press('Escape')], ['the cross', () => t.click('.sheet:not([hidden]) .sheet-close')], ['Close', () => t.click('.sheet:not([hidden]) [data-close]')], ['a tap beside it', () => t.mouse.click(4, 4)]]) {
      await t.click('[data-act="change"]');
      const a = await where();
      if (a.open !== 'Change Package' || a.focus !== 'sheet-close' || a.scroll !== 'hidden' || !a.bg) errors.push(`${w} Change Package opened as ${JSON.stringify(a)}`);
      await act();
      const z = await where();
      if (z.open || z.focus !== 'change' || z.scroll === 'hidden' || z.bg) errors.push(`${w} after ${how}: ${JSON.stringify(z)}`);
    }
    // closed without confirming, the sheet opens again as the package is
    await t.click('[data-act="change"]'); await t.click('.sheet:not([hidden]) .opt:has-text("Geography")'); await t.keyboard.press('Escape'); await t.click('[data-act="change"]');
    const again = await words(t, '.sheet:not([hidden]) .sum');
    if (!again.includes('This is the package you have now.')) errors.push(`${w} Change Package opened again with "${again}"`);
    await t.keyboard.press('Escape');

    // ----- each button sends the form the server reads -----
    const sent = [];
    await ctx.route(url => url.href.startsWith(THEME + 'subscription/'), async route => { const r = route.request(); sent.push({ method: r.method(), url: r.url(), body: r.postData() || '' }); await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>sent</title><p id="sent">sent</p>' }); });
    const fields = body => Object.fromEntries([...new URLSearchParams(body)].reduce((list, [k, v]) => { const f = list.find(x => x[0] === k); if (f) f[1] += '|' + v; else list.push([k, v]); return list; }, []));
    const send = async (page, steps, want, label) => {
      sent.length = 0;
      await t.goto(THEME + page); await settle(t);
      const said = await steps();
      await t.waitForSelector('#sent', { timeout: 4000 }).catch(() => {});
      const got = sent.filter(x => x.method === 'POST');
      const f = got.length ? fields(got[0].body) : {};
      const code = f.sxp_sub_nonce; delete f.sxp_sub_nonce;
      const sorted = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
      if (got.length !== 1 || sorted(f) !== sorted(want) || !code) errors.push(`${w} ${label}: sent ${got.length} forms, the first with ${JSON.stringify(f)}${code ? '' : ' and no code'}`);
      return said;
    };
    // Retry Payment says "Processing" and cannot be pressed twice
    let said = await send('sub-parent-failed.html', async () => {
      await t.evaluate(() => { addEventListener('submit', () => { window.__state = [...document.querySelectorAll('[data-act="retry"]')].map(b => b.textContent.trim()); setTimeout(() => { window.__off = [...document.querySelectorAll('[data-act="retry"]')].every(b => b.disabled); }, 5); }); });
      await t.evaluate(() => { const b = document.querySelector('.notice [data-act="retry"]'); b.click(); b.click(); });
      return 'pressed';
    }, { sxp_form: 'sub-retry' }, 'Retry Payment');
    await send('sub-parent-failed.html', () => t.click('.pay-row [data-act="retry"]'), { sxp_form: 'sub-retry' }, 'Retry Payment in the list');
    await send('sub-parent-paid.html', async () => { await t.click('[data-act="cancel"]'); await t.click('#do-cancel'); }, { sxp_form: 'sub-cancel' }, 'Cancel Subscription');
    await send('sub-parent-paid.html', async () => { await t.click('[data-act="card"]'); await t.click('#do-card'); }, { sxp_form: 'sub-card' }, 'Continue to Paystack');
    await send('sub-parent-cancelled-paid.html', () => t.click('.notice [data-act="resume"]'), { sxp_form: 'sub-resume' }, 'Resume Subscription');
    await send('sub-parent-cancelled-paid.html', () => t.click('.pkg-actions [data-act="resume"]'), { sxp_form: 'sub-resume' }, 'Resume Subscription under the package');
    await send('sub-parent-paid.html', async () => { await t.click('[data-act="change"]'); await t.click('.sheet:not([hidden]) .opt:has-text("Geography")'); await t.click('.sheet:not([hidden]) .opt:has-text("Accounting")'); await t.click('#confirm'); }, { sxp_form: 'sub-change', 'sxp_subjects[]': 'Mathematics|Life Sciences|Geography|Accounting', sxp_once: '350' }, 'Change Package to four subjects');
    await send('sub-parent-paid.html', async () => { await t.click('[data-act="change"]'); await t.click('.sheet:not([hidden]) .opt:has-text("Life Sciences")'); await t.click('#confirm'); }, { sxp_form: 'sub-change', 'sxp_subjects[]': 'Mathematics', sxp_once: '' }, 'Change Package to one subject');
    await send('sub-parent-failed.html', async () => { await t.click('[data-act="change"]'); await t.click('.sheet:not([hidden]) .opt:has-text("Geography")'); await t.click('#confirm'); }, { sxp_form: 'sub-change', 'sxp_subjects[]': 'Mathematics|Life Sciences|Geography', sxp_once: '' }, 'Change Package with February unpaid');
    // with the bank still busy, the package cannot be changed: the sheet says so and its button is off
    await t.goto(THEME + 'sub-parent-pending.html'); await settle(t);
    await t.click('[data-act="change"]'); await t.click('.sheet:not([hidden]) .opt:has-text("Geography")');
    const stuck = await t.evaluate(() => ({ off: document.querySelector('#confirm').disabled, says: document.querySelector('#sum').textContent.replace(/\s+/g, ' ').trim() }));
    if (!stuck.off || !/still being confirmed/.test(stuck.says)) errors.push(`${w} Change Package while the bank is busy: ${JSON.stringify(stuck)}`);
    await ctx.unroute(url => url.href.startsWith(THEME + 'subscription/'));

    // ----- the receipt as a PDF -----
    await t.goto(THEME + 'sub-parent-paid.html'); await settle(t);
    await t.locator('[data-act="receipt"]').nth(1).click();
    const [file] = await Promise.all([t.waitForEvent('download', { timeout: 8000 }).catch(() => null), t.click('#do-pdf')]);
    if (!file) errors.push(`${w} Download PDF gave no file`);
    else {
      const to = `${out}/receipt-${w}.pdf`; await file.saveAs(to);
      const pdf = fs.readFileSync(to);
      if (file.suggestedFilename() !== 'ScienceXperts-Receipt-SXP-2701-0147.pdf' || pdf.slice(0, 5).toString() !== '%PDF-' || pdf.length < 3000) errors.push(`${w} the receipt came as ${file.suggestedFilename()}, ${pdf.length} bytes`);
    }
    await t.waitForTimeout(200);
    const after = await t.evaluate(() => ({ open: [...document.querySelectorAll('.sheet')].some(x => !x.hidden), toast: (document.querySelector('.toast.show') || {}).textContent || '' }));
    if (after.open || after.toast !== 'Receipt downloaded.') errors.push(`${w} after Download PDF: ${JSON.stringify(after)}`);

    // ----- the short line after a form: there, then gone, and the address is tidy -----
    await mock(m, 'subscription.html', { pay: 'paid', cancelled: false }); await settle(m);
    await m.evaluate(() => DASH.toast('Payment received. Thank you.'));
    await t.goto(THEME + 'sub-parent-did-paid.html?did=paid'); await settle(t);
    await looks(errors, `${w} the short line`, m, t, ['.toast.show']);
    const line = await t.evaluate(() => ({ says: (document.querySelector('.toast.show') || {}).textContent || '', address: location.search }));
    if (line.says !== 'Payment received. Thank you.' || line.address) errors.push(`${w} the short line: ${JSON.stringify(line)}`);
    const tb = await boxes(t, '.toast.show'), mb = await boxes(m, '.toast.show');
    diff(errors, `${w} the short line mock|theme`, mb, tb);
    await t.waitForTimeout(3400);
    if (await t.evaluate(() => !!document.querySelector('.toast.show'))) errors.push(`${w} the short line stays`);
    for (const [word, says] of [['cancelled', 'Subscription cancelled.'], ['resumed', 'Subscription resumed.'], ['changed', 'Package updated.'], ['card', 'Payment method updated.'], ['cardno', 'This card cannot be saved for monthly payments. Please use another card.'], ['notpaid', 'The payment did not go through.'], ['busy', 'The bank is still busy with this payment. Please try again in a few minutes.'], ['wait', "This month's payment is still being confirmed. You can change the package once it is."], ['unavailable', 'We could not start the payment just now. Please try again in a few minutes.'], ['again', 'Something went wrong. Please try again.']]) {
      await t.goto(THEME + `sub-parent-did-${word}.html?did=${word}`); await settle(t);
      const got = await t.evaluate(() => { const e = document.querySelector('.toast.show'); if (!e) return null; const r = e.getBoundingClientRect(); return { says: e.textContent, fits: r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight, wide: document.documentElement.scrollWidth - innerWidth }; });
      if (!got || got.says !== says || !got.fits || got.wide > 0) errors.push(`${w} the line for ${word}: ${JSON.stringify(got)}`);
    }
    // a line about something that went wrong stays long enough to read
    await t.goto(THEME + 'sub-parent-did-cardno.html?did=cardno'); await settle(t); await t.waitForTimeout(3600);
    if (!await t.evaluate(() => !!document.querySelector('.toast.show'))) errors.push(`${w} the line about a card that cannot be saved goes too soon`);

    // ----- no package, and a package the mock's sample does not have -----
    for (const page of ['sub-parent-none.html', 'sub-parent-four.html']) {
      await t.goto(THEME + page); await settle(t);
      const got = { wide: await t.evaluate(() => document.documentElement.scrollWidth - innerWidth), says: await words(t, '#sub') };
      if (got.wide > 0) errors.push(`${w} ${page} scrolls sideways by ${got.wide}px`);
      if (page.includes('none') && !/^No Package Yet There is no package on this account yet\. For help, WhatsApp us on 063 881 8244\.$/.test(got.says)) errors.push(`${w} ${page} reads "${got.says}"`);
      if (page.includes('four') && !['CAPS 4 Subjects R850 per month Active', '12 live lessons a week', 'American Express ending 0005', 'Change to CAPS 4 Subjects Paid on 3 February 2027 R350 Paid Receipt'].every(x => got.says.includes(x))) errors.push(`${w} ${page} reads "${got.says.slice(0, 400)}"`);
      if (w === 390 || (w === 1440 && page.includes('four'))) await t.screenshot({ path: `${out}/${page.replace('.html', '')}-${w}.png`, fullPage: true });
    }
    if (quiet.length) errors.push(`${w} the parent's pages wrote to the console: ${quiet.slice(0, 3).join(' / ')}`);
    await ctx.close();

    // ----- with JavaScript off, every button still leads somewhere -----
    const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    plain.setDefaultTimeout(6000);
    const asked = [];
    await plain.route(url => url.href.startsWith(THEME + 'subscription/') || url.href.startsWith(THEME + 'account-settings/'), async route => { const r = route.request(); asked.push(`${r.method()} ${r.url().replace(THEME, '/')}${r.postData() ? ' ' + r.postData().replace(/sxp_sub_nonce=[^&]*/, 'code') : ''}`); await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>asked</title><p id="asked">asked</p>' }); });
    const n = await plain.newPage();
    const press = async (page, sel, want, label) => {
      asked.length = 0;
      await n.goto(THEME + page); await n.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await n.click(sel); await n.waitForSelector('#asked', { timeout: 4000 }).catch(() => {});
      if (asked.join(' ; ') !== want) errors.push(`${w} JavaScript off, ${label}: ${asked.join(' ; ') || 'nothing was asked for'}`);
    };
    await press('sub-parent-paid.html', '[data-act="change"]', 'GET /subscription/?sheet=change', 'Change Package');
    await press('sub-parent-paid.html', '[data-act="cancel"]', 'GET /subscription/?sheet=cancel', 'Cancel Subscription');
    await press('sub-parent-paid.html', '[data-act="card"]', 'GET /subscription/?sheet=card', 'Edit');
    await press('sub-parent-paid.html', '.pay-row:nth-child(2) [data-act="receipt"]', 'GET /subscription/?sheet=receipt-1', 'Receipt');
    await press('sub-parent-failed.html', '.notice [data-act="retry"]', 'POST /subscription/ sxp_form=sub-retry&code', 'Retry Payment');
    await press('sub-parent-cancelled-paid.html', '.notice [data-act="resume"]', 'POST /subscription/ sxp_form=sub-resume&code', 'Resume Subscription');
    await press('sub-parent-sheet-cancel.html', '#do-cancel', 'POST /subscription/ sxp_form=sub-cancel&code', 'the Cancel sheet');
    await press('sub-parent-sheet-cancel.html', '.sheet:not([hidden]) [data-close]', 'GET /subscription/?', 'Keep Subscription');
    await press('sub-parent-sheet-card.html', '#do-card', 'POST /subscription/ sxp_form=sub-card&code', 'the card sheet');
    await press('sub-parent-sheet-change.html', '.sheet:not([hidden]) .sheet-close', 'GET /subscription/?', 'the cross');
    await press('sub-learner-paid.html', '[data-act="card"]', 'GET /account-settings/?sheet=card&tab=subscription', 'Edit on the learner\'s tab');
    await press('sub-learner-paid.html', '#tabs button:first-child', 'GET /account-settings/?', 'the Profile tab');
    await press('sub-learner-sheet-card.html', '#do-card', 'POST /account-settings/?tab=subscription sxp_form=sub-card&code', 'the learner\'s card sheet');
    // the sheets drawn open by the server read as the mock's do (the mock's opened by its own script)
    const ctx3 = await b.newContext({ viewport: { width: w, height: h } });
    await ctx3.addInitScript(() => { try { localStorage.setItem('sxp-role', 'parent'); } catch (e) {} });
    const m3 = await ctx3.newPage();
    for (const [sheet, open] of [['change', p => p.click('[data-act="change"]')], ['cancel', p => p.click('[data-act="cancel"]')], ['receipt-1', p => p.locator('[data-act="receipt"]').nth(1).click()]]) {
      await mock(m3, 'subscription.html', { pay: 'paid', cancelled: false }); await settle(m3); await open(m3);
      await n.goto(THEME + `sub-parent-sheet-${sheet}.html`);
      const tm = (await words(m3, SHEET)).replace(' Download PDF', ''), tt = await words(n, SHEET);
      if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${w} JavaScript off, the ${sheet} sheet: mock "${tm.slice(Math.max(0, i - 30), i + 60)}" | theme "${tt.slice(Math.max(0, i - 30), i + 60)}"`); }
      const fits = await n.evaluate(() => { const s = document.querySelector('.sheet:not([hidden])'); if (!s) return 'no sheet'; const r = s.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth ? '' : 'sticks out'; });
      if (fits) errors.push(`${w} JavaScript off, the ${sheet} sheet: ${fits}`);
    }
    // the Change Package sheet sent as it is drawn (nothing changed) is a form the server can read
    await press('sub-parent-sheet-change.html', '#confirm', 'POST /subscription/ sxp_form=sub-change&code&sxp_once=&sxp_subjects%5B%5D=Mathematics&sxp_subjects%5B%5D=Life+Sciences', 'Confirm Change');
    await ctx3.close(); await plain.close();

    // ----- the learner, who reads it; and a learner who holds the account -----
    for (const [who, extra] of [['learner', ''], ['own', "\n;SXP.account.holder='learner';"]]) {
      const c2 = await b.newContext({ viewport: { width: w, height: h } });
      c2.setDefaultTimeout(6000);
      await c2.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.timetable.forEach(function(s){delete s.plan;});' + NEWS_AS_BUILT + extra }); });
      const m2 = await c2.newPage(), t2 = await c2.newPage();
      const quiet2 = [];
      t2.on('console', x => { if (x.type() === 'error') quiet2.push(x.text()); });
      t2.on('pageerror', x => quiet2.push(String(x)));
      for (const pay of ['failed', 'pending', 'paid']) {
        await mock(m2, 'account.html?tab=subscription', { pay, cancelled: false }); await t2.goto(THEME + `sub-${who}-${pay}.html?tab=subscription`);
        await same(errors, `${w} ${who} ${pay}`, m2, t2);
        await looks(errors, `${w} ${who} ${pay}`, m2, t2, PARTS.concat(['.seg', '.seg button']));
        if (pay === 'failed' && who === 'learner' && (w === 1440 || w === 390)) await t2.screenshot({ path: `${out}/sub-learner-${w}.png`, fullPage: true });
        if (who === 'learner') {
          await mock(m2, 'account.html?tab=subscription', { pay, cancelled: true }); await t2.goto(THEME + `sub-learner-cancelled-${pay}.html?tab=subscription`);
          await same(errors, `${w} learner cancelled ${pay}`, m2, t2);
        }
      }
      // the two tabs swap in place, as the mock's do, and the address follows
      await mock(m2, 'account.html?tab=subscription', { pay: 'paid', cancelled: false }); await t2.goto(THEME + `sub-${who}-paid.html?tab=subscription`);
      await settle(m2); await settle(t2);
      for (const tab of ['Profile', 'Subscription', 'Profile']) {
        await m2.click(`#tabs button:has-text("${tab}")`); await t2.click(`#tabs button:has-text("${tab}")`);
        // what the Profile tab holds is compared in compare-account.js: here, the tabs themselves and which part shows
        await same(errors, `${w} ${who} the ${tab} tab`, m2, t2, tab === 'Profile' ? '#tabs' : undefined);
        const shows = await t2.evaluate(() => [...document.querySelectorAll('[data-panel]')].filter(e => !e.hidden && e.getClientRects().length).map(e => e.dataset.panel).join());
        if (shows !== tab.toLowerCase()) errors.push(`${w} ${who} the ${tab} tab shows "${shows}"`);
        const am = await m2.evaluate(() => location.search), at = await t2.evaluate(() => location.search);
        if (am !== at) errors.push(`${w} ${who} the ${tab} tab: the address ends "${at}", the mock's "${am}"`);
      }
      if (who === 'learner') {
        await t2.goto(THEME + 'sub-learner-none.html?tab=subscription'); await settle(t2);
        const none = { wide: await t2.evaluate(() => document.documentElement.scrollWidth - innerWidth), says: await words(t2, '#sub') };
        if (none.wide > 0 || none.says !== 'No Package Yet There is no package on this account yet. For help, WhatsApp us on 063 881 8244.') errors.push(`${w} a learner with no package: ${JSON.stringify(none)}`);
        if (w === 390) await t2.screenshot({ path: `${out}/sub-learner-none-${w}.png`, fullPage: true });
      }
      if (quiet2.length) errors.push(`${w} the ${who}'s pages wrote to the console: ${quiet2.slice(0, 3).join(' / ')}`);
      await c2.close();
    }
  }
  await b.close();
  console.log('subscription', sizes.map(s => s[0]).join(','), 'errors', JSON.stringify(errors, null, 1));
})();
