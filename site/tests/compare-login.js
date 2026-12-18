// Compares the theme's Log In page (WordPress stand-in, port 8771) with the mock's login.html (port 8765):
// the same visible boxes in the same places and the same text, for the log in form, "Forgot Your Password?"
// and "Check Your Email"; the Parent, Learner and Tutor switch, Show and Hide, and moving between the steps;
// the page fitting one screen; and the message shown after a wrong password. Then "Set Your Password", which the
// mock does not have: built from the forgot step's parts, so it is held to that step's boxes, at every size.
// What happens when a form is sent is checked in login-cases.js.
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/login.html';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const EMAIL = 'thabo@example.com';

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300); // the switch's highlight fades
}
// Every visible box in the page, with its place. The theme uses a form where the mock has a section, and a link or a
// submit button where the mock has a plain button, so those tags are left out of the comparison; the class still counts.
const boxes = p => p.evaluate(() => [...document.querySelectorAll('main, main *')]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg'))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).filter(c => c !== 'bad').join('.') : '';
    const tag = /(^|\.)(fstep|link|btn)(\.|$)/.test(cls) ? '*' : e.tagName.toLowerCase();
    return [tag + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }));
const text = p => p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ').trim());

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
  diff(errors, `${label} mock|theme`, await boxes(m), await boxes(t));
  const tm = await text(m), tt = await text(t);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
}
const step = p => p.evaluate(() => [...document.querySelectorAll('.fstep')].filter(s => !s.hidden).map(s => s.dataset.step).join(','));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    const watch = (p, label) => {
      p.on('pageerror', e => errors.push(`${w} ${label} pageerror ${e.message}`));
      p.on('console', x => x.type() === 'error' && errors.push(`${w} ${label} console ${x.text()}`));
      p.on('response', r => r.status() >= 400 && errors.push(`${w} ${label} ${r.status()} ${r.url()}`));
    };

    // 1. the log in form, opened as a learner and as a parent
    for (const [role, file] of [['learner', 'log-in.html'], ['parent', 'log-in-parent.html']]) {
      const m = await ctx.newPage(), t = await ctx.newPage(); watch(t, role);
      await m.goto(`${MOCK}?as=${role}`); await settle(m);
      await t.goto(THEME + file); await settle(t);
      await same(errors, `${w} ${role}`, m, t);
      if (await t.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} ${role} overflows sideways`);
      if (w >= 1024 && await t.evaluate(() => document.documentElement.scrollHeight > innerHeight)) errors.push(`${w} ${role} does not fit one screen`);
      const font = await t.evaluate(() => [getComputedStyle(document.querySelector('h1')).fontFamily, document.fonts.check('700 26px "Atkinson Hyperlegible Next"'), document.querySelector('.auth-logo img').naturalWidth > 0]);
      if (!/Atkinson/.test(font[0]) || !font[1]) errors.push(`${w} ${role} font: ${font[0]}, loaded ${font[1]}`);
      if (!font[2]) errors.push(`${w} ${role} logo did not load`);
      if (role === 'learner' && (w === 390 || w === 1440)) await t.screenshot({ path: `${out}/login-${w}.png`, fullPage: true });

      if (role === 'learner') {
        // 2. the switch: title, highlight, the value both forms send, and the address
        await t.click('.roles button[data-role="parent"]'); await settle(t);
        const p = await ctx.newPage(); await p.goto(THEME + 'log-in-parent.html'); await settle(p);
        diff(errors, `${w} switched|opened as parent`, await boxes(t), await boxes(p)); await p.close();
        const got = await t.evaluate(() => [document.getElementById('dash-name').textContent, [...document.querySelectorAll('input[name="as"]')].map(i => i.value).join(','), location.search]);
        if (got[0] !== 'Parent Dashboard' || got[1] !== 'parent,parent' || !/as=parent/.test(got[2])) errors.push(`${w} after choosing Parent: ${got}`);
        await t.click('.roles button[data-role="tutor"]');
        const tutor = await t.evaluate(() => [document.getElementById('dash-name').textContent, document.getElementById('go').disabled]);
        if (tutor[0] !== 'Tutor Dashboard' || tutor[1]) errors.push(`${w} after choosing Tutor: ${tutor}`);
        await t.click('.roles button[data-role="learner"]'); await settle(t);

        // 3. Show and Hide on the password
        await t.fill('#pw', 'secret words');
        await t.click('#eye'); const shown = await t.evaluate(() => [document.getElementById('pw').type, document.getElementById('eye').textContent]);
        await t.click('#eye'); const hidden = await t.evaluate(() => [document.getElementById('pw').type, document.getElementById('eye').textContent]);
        if (shown.join() !== 'text,Hide' || hidden.join() !== 'password,Show') errors.push(`${w} Show and Hide: ${shown} then ${hidden}`);

        // 4. "Forgot Password?": the same picture as the mock's, and as the address that opens on it; the email comes along
        await t.fill('#email', EMAIL);
        await t.click('[data-go="forgot"]'); await settle(t);
        await m.click('[data-go="forgot"]'); await settle(m);
        if (await step(t) !== 'forgot') errors.push(`${w} Forgot Password? shows step "${await step(t)}"`);
        await same(errors, `${w} forgot`, m, t);
        const carried = await t.inputValue('#f-email');
        if (carried !== EMAIL) errors.push(`${w} email not carried to the forgot form: "${carried}"`);
        const f = await ctx.newPage(); watch(f, 'forgot'); await f.goto(THEME + 'log-in-forgot.html'); await settle(f);
        diff(errors, `${w} forgot clicked|opened`, await boxes(t), await boxes(f)); await f.close();
        if (w === 390 || w === 1440) await t.screenshot({ path: `${out}/login-forgot-${w}.png`, fullPage: true });
        await t.click('.fstep[data-step="forgot"] [data-go="login"]');
        if (await step(t) !== 'login') errors.push(`${w} Back to Log In shows step "${await step(t)}"`);

        // 5. "Check Your Email": the mock after sending, the theme as the server answers the form
        await m.fill('#f-email', EMAIL); await m.click('#send'); await settle(m);
        const s = await ctx.newPage(); watch(s, 'sent'); await s.goto(THEME + 'log-in-sent.html'); await settle(s);
        await same(errors, `${w} sent`, m, s);
        if (w === 390 || w === 1440) await s.screenshot({ path: `${out}/login-sent-${w}.png`, fullPage: true });
        await s.click('.fstep[data-step="sent"] [data-go="login"]');
        if (await step(s) !== 'login') errors.push(`${w} Back to Log In from sent shows step "${await step(s)}"`);
        await s.close();
      }
      await m.close(); await t.close();
    }

    // 6. after a wrong password: the message shows, in the soft red, and the page still fits
    const e = await ctx.newPage(); watch(e, 'wrong'); await e.goto(THEME + 'log-in-wrong.html'); await settle(e);
    const note = await e.evaluate(() => { const n = document.getElementById('note'); const r = n.getBoundingClientRect(); return [n.textContent, getComputedStyle(n).color, r.height > 0, document.getElementById('email').value, document.getElementById('pw').value]; });
    if (note[0] !== 'That email or password is not right. Please try again.' || note[1] !== 'rgb(184, 67, 58)' || !note[2] || note[3] !== EMAIL || note[4] !== '') errors.push(`${w} wrong password page: ${note}`);
    if (await e.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} wrong password page overflows sideways`);
    if (w >= 1024 && await e.evaluate(() => document.documentElement.scrollHeight > innerHeight)) errors.push(`${w} wrong password page does not fit one screen`);
    if (w === 390 || w === 1440) await e.screenshot({ path: `${out}/login-wrong-${w}.png`, fullPage: true });
    await e.close();

    // 6b. Set Your Password (the link in an email; the mock has no such step). Its heading, box, button and link sit
    // where the forgot step's do; Show and Hide work; a password too short, the line after saving and a link that
    // no longer works each show their line in the right colour, and the page still fits.
    const r = await ctx.newPage(), f = await ctx.newPage(); watch(r, 'reset'); watch(f, 'forgot');
    await r.goto(THEME + 'log-in-reset.html'); await settle(r);
    await f.goto(THEME + 'log-in-forgot.html'); await settle(f);
    if (await step(r) !== 'reset') errors.push(`${w} the link shows step "${await step(r)}"`);
    const parts = p => p.evaluate(() => ['.auth-head h1', '.auth-head .sub', '.field label', '.field input', '.actions .btn', '.alt .link'].map(sel => {
      const e = [...document.querySelectorAll('.fstep:not([hidden]) ' + sel)][0]; if (!e) return sel + ' missing';
      const b = e.getBoundingClientRect(), c = getComputedStyle(e);
      return [sel, Math.round(b.x), Math.round(b.width), sel === '.auth-head .sub' ? '' : Math.round(b.height), c.fontFamily.split(',')[0], c.fontSize, c.fontWeight, c.color].join(' ');
    }));
    const pr = await parts(r), pf = await parts(f);
    pr.forEach((x, i) => { if (x !== pf[i]) errors.push(`${w} Set Your Password | forgot: ${x} | ${pf[i]}`); });
    const gap = p => p.evaluate(() => { const s = document.querySelector('.fstep:not([hidden])'); const y = sel => s.querySelector(sel).getBoundingClientRect().top; return [y('.field') - y('.auth-head .sub') - s.querySelector('.auth-head .sub').getBoundingClientRect().height, y('.alt') - y('.actions')].map(Math.round).join(); });
    if (await gap(r) !== await gap(f)) errors.push(`${w} Set Your Password spacing ${await gap(r)}, the forgot step's ${await gap(f)}`);
    await r.fill('#r-pw', 'new-horse-77'); await r.click('.fstep[data-step="reset"] .eye');
    const showing = await r.evaluate(() => [document.getElementById('r-pw').type, document.querySelector('.fstep[data-step="reset"] .eye').textContent, document.getElementById('pw').type]);
    if (showing.join() !== 'text,Hide,password') errors.push(`${w} Show on Set Your Password: ${showing}`);
    if (await r.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} Set Your Password overflows sideways`);
    if (w >= 1024 && await r.evaluate(() => document.documentElement.scrollHeight > innerHeight)) errors.push(`${w} Set Your Password does not fit one screen`);
    if (w === 390 || w === 1440) await r.screenshot({ path: `${out}/login-reset-${w}.png`, fullPage: true });
    await r.click('.fstep[data-step="reset"] [data-go="login"]');
    if (await step(r) !== 'login') errors.push(`${w} Back to Log In from Set Your Password shows step "${await step(r)}"`);
    await r.close(); await f.close();
    for (const [file, want, words, colour] of [
      ['log-in-reset-short.html', 'reset', 'Use at least 8 characters.', 'rgb(184, 67, 58)'],
      ['log-in-saved.html', 'login', 'Your new password is saved. Log in with it now.', null],
      ['log-in-expired.html', 'forgot', 'This link has expired or was already used. Enter your email to get a new one.', 'rgb(184, 67, 58)'],
    ]) {
      const q = await ctx.newPage(); watch(q, file); await q.goto(THEME + file); await settle(q);
      const got = await q.evaluate(() => { const n = [...document.querySelectorAll('.fstep:not([hidden]) .note')].find(x => !x.hidden); return n ? [n.textContent, getComputedStyle(n).color, (document.getElementById('email') || {}).value] : ['no line']; });
      const muted = await q.evaluate(() => getComputedStyle(document.querySelector('.auth-head .sub') || document.body).color);
      if (await step(q) !== want || got[0] !== words || got[1] !== (colour || muted)) errors.push(`${w} ${file}: step ${await step(q)}, line ${got.slice(0, 2)}`);
      if (file === 'log-in-saved.html' && got[2] !== EMAIL) errors.push(`${w} after saving, the email box holds "${got[2]}"`);
      if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${w} ${file} overflows sideways`);
      if (w >= 1024 && await q.evaluate(() => document.documentElement.scrollHeight > innerHeight)) errors.push(`${w} ${file} does not fit one screen`);
      if (w === 390 && file === 'log-in-saved.html') await q.screenshot({ path: `${out}/login-saved-${w}.png`, fullPage: true });
      await q.close();
    }

    // 7. staff see WordPress's toolbar above the page: still one screen, nothing under the toolbar
    const s = await ctx.newPage(); watch(s, 'toolbar'); await s.goto(THEME + 'log-in-bar.html'); await settle(s);
    const bar = await s.evaluate(() => [document.documentElement.scrollHeight - innerHeight, Math.round(document.querySelector('.auth-back').getBoundingClientRect().top - document.getElementById('wpadminbar').getBoundingClientRect().bottom)]);
    if (w >= 1024 && bar[0] > 0) errors.push(`${w} with the toolbar the page is ${bar[0]}px taller than the screen`);
    if (bar[1] < 8) errors.push(`${w} "Back to Website" is ${bar[1]}px from the toolbar`);
    await s.close();
    await ctx.close();
  }

  // 8. JavaScript off: the address alone decides which step shows
  const plain = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  for (const [file, want] of [['log-in.html', 'login'], ['log-in-forgot.html', 'forgot'], ['log-in-sent.html', 'sent'], ['log-in-reset.html', 'reset'], ['log-in-saved.html', 'login']]) {
    const q = await plain.newPage(); await q.goto(THEME + file);
    const vis = [];
    for (const name of ['login', 'forgot', 'sent', 'reset']) if (await q.locator(`.fstep[data-step="${name}"]`).isVisible()) vis.push(name);
    if (vis.join() !== want) errors.push(`without JavaScript ${file} shows "${vis}"`);
    await q.close();
  }
  await plain.close();
  await b.close();
  console.log('login errors', JSON.stringify(errors, null, 1));
})();
