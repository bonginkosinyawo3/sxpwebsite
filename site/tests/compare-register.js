// Compares the theme's Register page (WordPress stand-in, port 8771) with the mock's register.html (port 8765),
// step by step: the question, "already registered", the form, the fee with each payment choice, and
// "Registration Successful". The same visible boxes in the same places and the same text, at five screen sizes.
// Then what only the theme has: the boxes are checked before the next step, the browser's Back button goes back
// one step, the chosen file's name shows, nothing is sent while something is missing, the pages the server
// answers with after a problem, and the page with JavaScript off.
// What happens once a form reaches the server is checked in register-cases.js.
// Usage: node compare-register.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/register.html';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const DETAILS = { 'l-first': 'Thabo', 'l-last': 'Nkosi', 'l-email': 'thabo@example.com', 'l-cell': '082 555 0101', 'g-name': 'Nomsa Nkosi', 'g-cell': '083 555 0102', 'g-email': 'nomsa@example.com' };

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// Every visible box in the page, with its place. Left out: what only the working page needs and nobody sees
// (the form around two steps, the hidden box for programs, the file control itself). A link, a button and a
// submit button count as the same thing; so do a section and a form that are a step.
const boxes = p => p.evaluate(() => [...document.querySelectorAll('main, main *')]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.closest('.hp') && !e.matches('form.reg-form, input[type="file"], script'))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    const tag = /(^|\.)(fstep|back|btn)(\.|$)/.test(cls) ? '*' : e.tagName.toLowerCase();
    return [tag + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }));
// (The payment reference is drawn anew for every visit, so both sides are read as REG-0000.)
const text = p => p.evaluate(() => [...document.querySelectorAll('.fstep')].filter(s => !s.hidden).map(s => s.innerText).join(' ').replace(/Leave this box empty/g, '').replace(/(?:SXP|REG)-\d{4,5}/g, 'REG-0000').replace(/\s+/g, ' ').trim());

function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 5) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 5) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(errors, label, m, t) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m), await boxes(t));
  const tm = await text(m), tt = await text(t);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
  const footer = await t.evaluate(() => Math.round(document.querySelector('footer').getBoundingClientRect().top + scrollY - innerHeight));
  if (footer < 0) errors.push(`${label} the footer shows on the first screen (${-footer}px of it)`);
}
const step = p => p.evaluate(() => [...document.querySelectorAll('.fstep')].filter(s => !s.hidden).map(s => s.dataset.step).join(','));
const lines = p => p.evaluate(() => [...document.querySelectorAll('.fstep:not([hidden]) .err')].filter(e => !e.hidden).map(e => e.textContent));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    const shot = (p, name) => (w === 390 || w === 1440) ? p.screenshot({ path: `${out}/register-${name}-${w}.png` }) : null;
    // a form that is sent is caught here: the stand-in's pages are plain files, with no server behind them
    const posted = [];
    await ctx.route(u => u.pathname === '/register/', route => { posted.push(route.request().method()); route.fulfill({ status: 200, contentType: 'text/html', body: '<title>sent</title>sent' }); });
    const watch = (p, label) => {
      p.on('pageerror', e => errors.push(`${w} ${label} pageerror ${e.message}`));
      p.on('console', x => x.type() === 'error' && errors.push(`${w} ${label} console ${x.text()}`));
      p.on('response', r => r.status() >= 400 && errors.push(`${w} ${label} ${r.status()} ${r.url()}`));
    };
    const m = await ctx.newPage(), t = await ctx.newPage(); watch(t, 'register');
    await m.goto(MOCK); await t.goto(THEME + 'register.html');

    // 1. the question
    await same(errors, `${w} ask`, m, t);
    await shot(t, 'ask');
    const font = await t.evaluate(() => [...document.querySelectorAll('.choice .btn, #next-btn, #pay-btn, .back')].map(e => getComputedStyle(e).fontFamily.split(',')[0]).join());
    if (!/^(Arial,?)+$/.test(font)) errors.push(`${w} buttons are not in the page's font: ${font}`);

    // 2. Yes: "already registered", and back
    await m.click('[data-go="proof"]'); await t.click('[data-go="proof"]');
    await same(errors, `${w} proof`, m, t);
    await shot(t, 'proof');
    if (!/step=proof/.test(t.url())) errors.push(`${w} the address does not follow the step: ${t.url()}`);
    await t.click('.fstep[data-step="proof"] button[type="submit"]');
    let said = await lines(t);
    if (said.join('|') !== 'Enter the email you registered with.|Attach your Proof of Payment. A PDF, JPG or PNG file.' || posted.length) errors.push(`${w} empty "already registered" form: ${said.join(' | ')}, sent ${posted.length}`);
    await t.fill('#p-email', 'thabo@example'); await t.click('.fstep[data-step="proof"] button[type="submit"]');
    said = await lines(t);
    if (said[0] !== 'This email address does not look right.') errors.push(`${w} bad email line: ${said[0]}`);
    if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/register-proof-lines-${w}.png` });
    await t.fill('#p-email', 'thabo@example.com');
    await t.setInputFiles('#p-proof', { name: 'Proof of payment December.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
    const named = await t.evaluate(() => document.querySelector('.fstep[data-step="proof"] .upload span').innerText.replace(/\s+/g, ' '));
    if (named !== 'Proof of payment December.pdf Choose another file') errors.push(`${w} chosen file shows as "${named}"`);
    if ((await lines(t)).length) errors.push(`${w} lines stay after the boxes are fixed: ${(await lines(t)).join(' | ')}`);
    await shot(t, 'proof-file');
    await t.click('.fstep[data-step="proof"] button[type="submit"]'); await t.waitForLoadState();
    if (posted.join() !== 'POST') errors.push(`${w} the "already registered" form was not sent once: ${posted}`);
    posted.length = 0;
    await t.goto(THEME + 'register.html'); await settle(t);
    await t.click('[data-go="proof"]'); await t.click('.fstep[data-step="proof"] [data-go="ask"]'); await m.click('.fstep[data-step="proof"] [data-go="ask"]');
    if (await step(t) !== 'ask') errors.push(`${w} Back from "already registered" shows "${await step(t)}"`);

    // 3. No: the form
    await m.click('[data-go="form"]'); await t.click('[data-go="form"]');
    await same(errors, `${w} form`, m, t);
    await shot(t, 'form');
    if (w >= 1024) {
      const fits = await t.evaluate(() => Math.round(document.querySelector('.fstep[data-step="form"] .panel').getBoundingClientRect().bottom + scrollY - innerHeight));
      if (fits > 0) errors.push(`${w} the form is ${fits}px taller than one screen`);
    }
    // Continue with nothing filled in: a line under every box, and the page stays
    await t.click('#next-btn');
    said = await lines(t);
    if (await step(t) !== 'form' || said.length !== 8 || said[0] !== "Enter the learner's first name." || said[7] !== 'Tick the box to accept the Terms & Conditions and Privacy Policy.') errors.push(`${w} Continue with empty boxes: step ${await step(t)}, ${said.length} lines, ${said[0]} … ${said[7]}`);
    const red = await t.evaluate(() => { const e = document.querySelector('.fstep[data-step="form"] .err:not([hidden])'); return [getComputedStyle(e).color, getComputedStyle(e).fontSize, document.activeElement.id]; });
    if (red.join() !== 'rgb(184, 67, 58),14px,l-first') errors.push(`${w} the lines under the boxes: ${red}`);
    if (await t.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} the form with its lines scrolls sideways`);
    if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/register-form-lines-${w}.png`, fullPage: true });
    for (const [id, value] of Object.entries(DETAILS)) { await m.fill('#' + id, value); await t.fill('#' + id, value); }
    await t.fill('#l-cell', '082 555'); await t.fill('#g-email', 'nomsa@example');
    await m.check('.check input'); await t.check('#terms');
    await t.click('#next-btn');
    said = await lines(t);
    if (said.join('|') !== 'Enter the full number, with at least 10 digits.|This email address does not look right.') errors.push(`${w} short number and bad email: ${said.join(' | ')}`);
    // the same email for the learner and the parent (capitals do not count): a line under the parent's box
    await t.fill('#l-cell', DETAILS['l-cell']); await t.fill('#g-email', 'THABO@example.com');
    await t.click('#next-btn');
    said = await lines(t);
    const SAME = "The parent's email must be different from the learner's.";
    const under = await t.evaluate(() => [document.querySelector('#g-email').closest('.field').querySelector('.err').textContent, document.querySelector('#g-email').getAttribute('aria-invalid'), document.activeElement.id]);
    if (await step(t) !== 'form' || said.join('|') !== SAME || under.join('|') !== SAME + '|true|g-email') errors.push(`${w} the same email twice: step ${await step(t)}, ${said.join(' | ')}, ${under}`);
    if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/register-same-email-${w}.png`, fullPage: true });
    // changing the learner's email answers the line as well; typing the same one again brings it back on Continue
    await t.fill('#l-email', 'thabo.n@example.com');
    if ((await lines(t)).length) errors.push(`${w} the line stays once the learner's email is changed: ${(await lines(t)).join(' | ')}`);
    await t.fill('#l-email', 'thabo@EXAMPLE.com');
    await t.click('#next-btn');
    if (await step(t) !== 'form' || (await lines(t)).join('|') !== SAME) errors.push(`${w} the same email typed again: step ${await step(t)}, ${(await lines(t)).join(' | ')}`);
    await t.fill('#l-email', DETAILS['l-email']); await t.fill('#g-email', DETAILS['g-email']);
    await t.press('#g-email', 'Enter'); // Enter in a box counts as Continue
    if (await step(t) !== 'pay' || posted.length) errors.push(`${w} Enter in the last box: step ${await step(t)}, sent ${posted.length}`);
    await m.click('.fstep[data-step="form"] [data-go="pay"]');

    // 4. the fee: online, then EFT
    await same(errors, `${w} pay online`, m, t);
    await shot(t, 'pay');
    await m.check('input[value="eft"]'); await t.check('input[value="eft"]');
    await same(errors, `${w} pay eft`, m, t);
    if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/register-pay-eft-${w}.png`, fullPage: true });
    await t.click('#pay-btn');
    said = await lines(t);
    if (said.join() !== 'Attach your Proof of Payment. A PDF, JPG or PNG file.' || posted.length) errors.push(`${w} EFT with no file: ${said.join(' | ')}, sent ${posted.length}`);
    await t.setInputFiles('#r-proof', { name: 'virus.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') });
    if ((await lines(t)).join() !== 'Upload a PDF, JPG or PNG file.') errors.push(`${w} wrong kind of file: ${(await lines(t)).join(' | ')}`);
    await t.setInputFiles('#r-proof', { name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) });
    if ((await lines(t)).join() !== 'The file is too big. The limit is 8 MB.') errors.push(`${w} big file: ${(await lines(t)).join(' | ')}`);
    await t.click('#pay-btn');
    if (posted.length) errors.push(`${w} a file that is too big was sent`);
    // the browser's Back button: back to the form with everything still typed, and forward again
    await t.goBack();
    const back = [await step(t), await t.inputValue('#g-name'), await t.isChecked('#terms')];
    if (back.join() !== 'form,Nomsa Nkosi,true') errors.push(`${w} the browser's Back button from the fee: ${back}`);
    await t.click('#next-btn');
    await t.setInputFiles('#r-proof', { name: 'pop.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('jpg') });
    // what the form sends, read from the form itself just before the button is pressed
    const sending = p => p.evaluate(() => {
      const f = document.getElementById('reg');
      f.addEventListener('submit', e => { window.sxpButton = e.submitter ? e.submitter.id : ''; });
      return [...new FormData(f).entries()].map(([k, v]) => k + '=' + (v instanceof File ? 'file ' + v.name : v));
    });
    let sent = await sending(t);
    const shownCode = await t.evaluate(() => document.getElementById('pay-code').textContent);
    await t.click('#pay-btn'); await t.waitForLoadState();
    for (const part of ['sxp_form=register', 'learner_first=Thabo', 'parent_email=nomsa@example.com', 'terms=1', 'paymethod=eft', 'proof=file pop.jpg', 'sxp_extra='])
      if (!sent.includes(part)) errors.push(`${w} the form that is sent is missing ${part}`);
    if (!sent.some(x => /^sxp_t=\d+\.[a-f0-9]{32}$/.test(x)) || sent.some(x => /^paymethod=online|^sxp_next/.test(x))) errors.push(`${w} the form that is sent: ${sent.join(' & ')}`);
    // the payment reference the fee step shows is the one the form carries
    if (!/^REG-[1-9]\d{3}$/.test(shownCode) || !sent.includes('sxp_code=' + shownCode)) errors.push(`${w} the fee step shows "${shownCode}" and the form carries ${sent.filter(x => x.startsWith('sxp_code'))}`);
    if (posted.join() !== 'POST') errors.push(`${w} the registration was not sent once: ${posted}`);
    posted.length = 0;

    // online: the form goes off with that choice, and no file is asked for
    await t.goto(THEME + 'register.html'); await settle(t);
    await t.click('[data-go="form"]');
    for (const [id, value] of Object.entries(DETAILS)) await t.fill('#' + id, value);
    await t.check('#terms'); await t.click('#next-btn');
    sent = await sending(t);
    await t.click('#pay-btn'); await t.waitForLoadState();
    if (!sent.includes('paymethod=online') || sent.some(x => /^proof=file ./.test(x)) || posted.join() !== 'POST') errors.push(`${w} Pay Online: ${sent.filter(x => /^(paymethod|proof)/.test(x)).join(' & ')}, sent ${posted}`);
    posted.length = 0;

    // 5. "Registration Successful": the mock after its last button, the theme as the server draws it
    await m.click('#pay-btn');
    const d = await ctx.newPage(); watch(d, 'done'); await d.goto(THEME + 'register-done.html');
    await same(errors, `${w} done`, m, d);
    await shot(d, 'done');
    await d.close();

    // 6. the pages the server answers with after a problem, and with no Paystack key
    for (const [file, name, want] of [
      ['register-form-errors.html', 'server-form', 'form'], ['register-pay-errors.html', 'server-pay', 'pay'],
      ['register-pay-failed.html', 'pay-failed', 'pay'], ['register-nokey.html', 'nokey', 'pay'], ['register-testkey.html', 'testkey', 'pay']]) {
      const e = await ctx.newPage(); watch(e, name); await e.goto(THEME + file); await settle(e);
      if (file === 'register-nokey.html' || file === 'register-testkey.html') { for (const [id, value] of Object.entries(DETAILS)) await e.fill('#' + id, value); await e.check('#terms'); await e.click('#next-btn'); }
      if (await step(e) !== want) errors.push(`${w} ${file} shows step "${await step(e)}"`);
      const wide = await e.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('main *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && !x.closest('.hp') && x.type !== 'file' && (r.left < -1 || r.right > innerWidth + 1); }).length]);
      if (wide[0] > 0 || wide[1]) errors.push(`${w} ${file} scrolls sideways by ${wide[0]}px, ${wide[1]} things stick out`);
      if (file === 'register-pay-failed.html') {
        const got = await e.evaluate(() => [document.querySelector('.fstep[data-step="pay"] .msg.bad').textContent, getComputedStyle(document.querySelector('.msg.bad')).color, !!document.querySelector('.fstep[data-step="pay"] .back'), document.querySelector('#pay-btn').textContent.trim()]);
        if (got.join('|') !== 'The payment did not go through. Please try again, or pay by EFT.|rgb(184, 67, 58)|false|Proceed to Payment') errors.push(`${w} the page after a failed payment: ${got.join(' | ')}`);
      }
      if (file === 'register-nokey.html') {
        const got = await e.evaluate(() => [document.querySelector('input[value="online"]').disabled, document.querySelector('input[value="eft"]').checked, document.getElementById('eft-box').hidden, document.querySelector('#pay-btn').textContent.trim(), getComputedStyle(document.querySelector('.opt.dis')).opacity]);
        if (got.join('|') !== 'true|true|false|Upload Proof and Continue|0.45') errors.push(`${w} the fee step with no Paystack key: ${got.join(' | ')}`);
      }
      if (w === 390 || w === 1440) await e.screenshot({ path: `${out}/register-${name}-${w}.png`, fullPage: true });
      await e.close();
    }
    await m.close(); await t.close(); await ctx.close();

    // 7. with JavaScript off: the links lead to the steps, and the file control shows so the chosen file can be seen
    if (w === 390 || w === 1440) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const n = await plain.newPage();
      await n.goto(THEME + 'register.html');
      const links = await n.evaluate(() => [...document.querySelectorAll('.choice a')].map(a => a.getAttribute('href')).join());
      if (links !== '/register/?step=proof,/register/?step=form') errors.push(`${w} without JavaScript, Yes and No lead to ${links}`);
      await n.goto(THEME + 'register-proof.html');
      const control = await n.evaluate(() => { const i = document.getElementById('p-proof'), r = i.getBoundingClientRect(); return [getComputedStyle(i).display, r.width > 100, document.documentElement.scrollWidth > innerWidth]; });
      if (control.join() !== 'block,true,false') errors.push(`${w} without JavaScript, the file control: ${control}`);
      await n.screenshot({ path: `${out}/register-nojs-proof-${w}.png` });
      await plain.close();
    }
  }
  await b.close();
  console.log('register errors', JSON.stringify(errors, null, 1));
})();
