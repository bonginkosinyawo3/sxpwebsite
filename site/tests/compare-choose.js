// Compares the theme's Choose Subjects and Checkout pages (WordPress stand-in, port 8771) with the mock's
// plan-form.html and checkout.html (port 8765), step by step: who, the details, the grade, the subjects with
// none, one and all chosen, the summary, Checkout, and "Payment successful". The same visible boxes in the same
// places and the same text, at five screen sizes.
// Then what only the theme has: the details are checked before the next step, Enter counts as Continue, one
// subject too many is not taken, the browser's Back button goes back one step, the form is sent once and
// carries the right things, the pages the server answers with, and the page with JavaScript off.
// What happens once the form reaches the server is checked in choose-cases.js.
// Usage: node compare-choose.js <folder for the screenshots>
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const DETAILS = { 'pf-name': 'Nomsa Nkosi', 'pf-email': 'nomsa@example.com', 'lf-first': 'Thabo', 'lf-last': 'Nkosi', 'lf-email': 'thabo@example.com' };

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// Every visible box in the page, with its place. Left out: what only the working page needs and nobody sees
// (the form around the steps, the hidden box for programs, the out-of-sight button that stands for Enter).
// A link and a button count as the same thing.
const boxes = p => p.evaluate(() => [...document.querySelectorAll('main, main *')]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.closest('.hp') && !e.matches('form.plan-form, script'))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    const tag = /(^|\.)(back|btn)(\.|$)/.test(cls) ? '*' : e.tagName.toLowerCase();
    return [tag + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
  }));
const text = p => p.evaluate(() => [document.querySelector('.plan-chip'), ...document.querySelectorAll('.fstep')].filter(s => s && !s.hidden).map(s => s.innerText).join(' ').replace(/\s+/g, ' ').trim());

// `free` names boxes whose own words differ between mock and theme: they are left out, and the height of the
// boxes around them is not compared.
function diff(errors, label, A, B, free) {
  if (free) { const keep = x => !free.test(x[0]); A = A.filter(keep); B = B.filter(keep); }
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    const around = free && /^(main|div\.wrap|section|div\.panel)/.test(a[0]);
    if (a[0] !== c[0] || (around ? [1, 2, 3] : [1, 2, 3, 4]).some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 5) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 5) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(errors, label, m, t, free, words) {
  await settle(m); await settle(t);
  diff(errors, `${label} mock|theme`, await boxes(m), await boxes(t), free);
  let tm = await text(m), tt = await text(t);
  if (words) { tm = tm.replace(words[0], ''); tt = tt.replace(words[1], ''); }
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  const wide = await t.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) errors.push(`${label} scrolls sideways by ${wide}px`);
  const footer = await t.evaluate(() => Math.round(document.querySelector('footer').getBoundingClientRect().top + scrollY - innerHeight));
  if (footer < 0) errors.push(`${label} the footer shows on the first screen (${-footer}px of it)`);
}
const step = p => p.evaluate(() => [...document.querySelectorAll('.fstep')].filter(s => !s.hidden).map(s => s.dataset.step).join(','));
const lines = p => p.evaluate(() => [...document.querySelectorAll('.fstep:not([hidden]) .err, .fstep:not([hidden]) .msg')].filter(e => !e.hidden).map(e => e.textContent));
const tick = (p, subject) => p.check(`.subject-list:not([hidden]) input[value="${subject}"]`);
const sticksOut = p => p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('main *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && !x.closest('.hp') && (r.left < -1 || r.right > innerWidth + 1); }).length]);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    const big = w === 390 || w === 1440;
    const shot = (p, name, full) => big ? p.screenshot({ path: `${out}/choose-${name}-${w}.png`, fullPage: !!full }) : null;
    // a form that is sent is caught here: the stand-in's pages are plain files, with no server behind them
    const posted = [];
    await ctx.route(u => u.pathname === '/choose-subjects/', route => { posted.push(route.request().method()); route.fulfill({ status: 200, contentType: 'text/html', body: '<title>sent</title>sent' }); });
    const watch = (p, label) => {
      p.on('pageerror', e => errors.push(`${w} ${label} pageerror ${e.message}`));
      p.on('console', x => x.type() === 'error' && errors.push(`${w} ${label} console ${x.text()}`));
      p.on('response', r => r.status() >= 400 && errors.push(`${w} ${label} ${r.status()} ${r.url()}`));
    };
    const m = await ctx.newPage(), t = await ctx.newPage(); watch(t, 'choose');
    m.on('pageerror', e => errors.push(`${w} the mock's own script failed: ${e.message}`));
    await m.goto(MOCK + 'plan-form.html?plan=caps-2'); await t.goto(THEME + 'choose-subjects.html');

    // 1. who is filling in the form
    await same(errors, `${w} who`, m, t);
    await shot(t, 'who');
    const font = await t.evaluate(() => [...document.querySelectorAll('.who-btn, .grade-btn, .actions .btn, .back')].map(e => getComputedStyle(e).fontFamily.split(',')[0]).join());
    if (!/^(Arial,?)+$/.test(font)) errors.push(`${w} buttons are not in the page's font: ${font}`);

    // 2. the details: checked before the grade is asked
    await m.click('[data-who="parent"]'); await t.click('[data-who="parent"]');
    await same(errors, `${w} details`, m, t);
    await shot(t, 'details');
    if (w >= 1024) {
      const fits = await t.evaluate(() => Math.round(document.querySelector('.fstep[data-step="details"] .panel').getBoundingClientRect().bottom + scrollY - innerHeight));
      if (fits > 0) errors.push(`${w} the details are ${fits}px taller than one screen`);
    }
    if (!/step=details/.test(t.url())) errors.push(`${w} the address does not follow the step: ${t.url()}`);
    await t.click('.fstep[data-step="details"] [data-go="grade"]');
    let said = await lines(t);
    if (await step(t) !== 'details' || said.length !== 5 || said[0] !== "Enter the parent's full name." || said[4] !== "Enter the learner's email address.") errors.push(`${w} Continue with empty boxes: step ${await step(t)}, ${said.length} lines, ${said[0]} … ${said[4]}`);
    const red = await t.evaluate(() => { const e = document.querySelector('.fstep[data-step="details"] .err:not([hidden])'); return [getComputedStyle(e).color, getComputedStyle(e).fontSize, document.activeElement.id]; });
    if (red.join() !== 'rgb(184, 67, 58),14px,pf-name') errors.push(`${w} the lines under the boxes: ${red}`);
    const spill = await sticksOut(t);
    if (spill[0] > 0 || spill[1]) errors.push(`${w} the details with their lines scroll sideways by ${spill[0]}px, ${spill[1]} things stick out`);
    await shot(t, 'details-lines', true);
    for (const [id, value] of Object.entries(DETAILS)) { await m.fill('#' + id, value); await t.fill('#' + id, value); }
    await t.fill('#lf-email', 'thabo@example');
    await t.click('.fstep[data-step="details"] [data-go="grade"]');
    said = await lines(t);
    if (said.join('|') !== 'This email address does not look right.') errors.push(`${w} bad email: ${said.join(' | ')}`);
    await t.fill('#lf-email', DETAILS['lf-email']);
    if ((await lines(t)).length) errors.push(`${w} the line stays after the box is fixed`);
    await t.press('#lf-email', 'Enter'); // Enter in a box counts as Continue
    if (await step(t) !== 'grade' || posted.length) errors.push(`${w} Enter in the last box: step ${await step(t)}, sent ${posted.length}`);
    await m.click('.fstep[data-step="details"] [data-go="grade"]');

    // 3. the grade
    await same(errors, `${w} grade`, m, t);
    await shot(t, 'grade');
    await m.click('[data-grade="11"]'); await t.click('[data-grade="11"]');

    // 4. the subjects: none, one, and as many as the package holds
    await same(errors, `${w} subjects none`, m, t);
    if (!await t.isDisabled('#to-summary')) errors.push(`${w} Continue is on with no subject chosen`);
    await tick(m, 'Mathematics'); await tick(t, 'Mathematics');
    await same(errors, `${w} subjects one`, m, t);
    await tick(m, 'Accounting'); await tick(t, 'Accounting');
    await same(errors, `${w} subjects full`, m, t);
    await shot(t, 'subjects');
    // one more than the package holds is not taken, however it is ticked
    const more = await t.evaluate(() => { const i = document.querySelector('.subject-list:not([hidden]) input[value="Geography"]'); i.click(); return [i.checked, document.querySelectorAll('.subject-list:not([hidden]) input:checked').length, document.getElementById('subj-sub').textContent, document.getElementById('to-summary').disabled]; });
    if (more.join('|') !== 'false|2|CAPS Grade 11. 2 of 2 chosen.|false') errors.push(`${w} a third subject: ${more.join(' | ')}`);
    await m.click('#to-summary'); await t.click('#to-summary');

    // 5. the summary
    await same(errors, `${w} summary`, m, t);
    await shot(t, 'summary');
    // the browser's Back button: back to the subjects with the ticks kept, and on again
    await t.goBack();
    const back = await t.evaluate(() => [[...document.querySelectorAll('.fstep')].filter(s => !s.hidden).map(s => s.dataset.step).join(), [...document.querySelectorAll('.subject-list:not([hidden]) input:checked')].map(i => i.value).join('+'), document.getElementById('lf-first').value]);
    if (back.join('|') !== 'subjects|Mathematics+Accounting|Thabo') errors.push(`${w} the browser's Back button from the summary: ${back.join(' | ')}`);
    await t.goForward();
    if (await step(t) !== 'summary') errors.push(`${w} the browser's Forward button shows "${await step(t)}"`);
    // what the form sends, read from the form itself just before the button is pressed
    const sent = await t.evaluate(() => [...new FormData(document.getElementById('choose')).entries()].map(([k, v]) => k + '=' + v));
    for (const part of ['sxp_form=choose', 'plan=caps-2', 'sxp_at=summary', 'who=parent', 'grade=11', 'parent_name=Nomsa Nkosi', 'parent_email=nomsa@example.com', 'learner_first=Thabo', 'learner_last=Nkosi', 'learner_email=thabo@example.com', 'subjects[]=Mathematics', 'subjects[]=Accounting', 'sxp_extra='])
      if (!sent.includes(part)) errors.push(`${w} the form that is sent is missing ${part}`);
    if (sent.filter(x => x.startsWith('subjects[]=')).length !== 2 || !sent.some(x => /^sxp_t=\d+\.[a-f0-9]{32}$/.test(x))) errors.push(`${w} the form that is sent: ${sent.join(' & ')}`);
    const button = await t.evaluate(() => { const c = document.getElementById('checkout'); return [c.name, c.value, c.type].join(); });
    if (button !== 'sxp_go,checkout,submit') errors.push(`${w} the summary's button: ${button}`);
    await t.click('#checkout'); await t.waitForLoadState();
    if (posted.join() !== 'POST') errors.push(`${w} the form was not sent once: ${posted}`);
    posted.length = 0;

    // 6. Back, a step at a time, and another grade: its subjects start with nothing ticked
    await t.goto(THEME + 'choose-subjects.html'); await settle(t);
    await t.click('[data-who="parent"]');
    for (const [id, value] of Object.entries(DETAILS)) await t.fill('#' + id, value);
    await t.click('.fstep[data-step="details"] [data-go="grade"]'); await t.click('[data-grade="11"]');
    await tick(t, 'Mathematics'); await tick(t, 'Accounting'); await t.click('#to-summary');
    const way = [];
    for (const from of ['summary', 'subjects', 'grade', 'details']) { await t.click(`.fstep[data-step="${from}"] .btn-ghost`); way.push(await step(t)); }
    if (way.join() !== 'subjects,grade,details,who' || posted.length) errors.push(`${w} Back, a step at a time: ${way}, sent ${posted.length}`);
    await t.click('[data-who="parent"]'); await t.click('.fstep[data-step="details"] [data-go="grade"]'); await t.click('[data-grade="12"]');
    const other = await t.evaluate(() => [document.querySelectorAll('.subject-list:not([hidden]) input:checked').length, document.querySelectorAll('.subject-list:not([hidden]) input').length, document.getElementById('subj-sub').textContent, document.querySelectorAll('.subject-list input:not(:disabled)').length]);
    if (other.join('|') !== '0|6|CAPS Grade 12. 0 of 2 chosen.|6') errors.push(`${w} another grade: ${other.join(' | ')}`);

    // 7. the learner fills in the form: the parent's boxes are not asked for
    await m.goto(MOCK + 'plan-form.html?plan=caps-2'); await t.goto(THEME + 'choose-subjects.html');
    await m.click('[data-who="learner"]'); await t.click('[data-who="learner"]');
    await same(errors, `${w} details learner`, m, t);
    await shot(t, 'details-learner');
    for (const id of ['lf-first', 'lf-last', 'lf-email']) await t.fill('#' + id, DETAILS[id]);
    await t.click('.fstep[data-step="details"] [data-go="grade"]');
    if (await step(t) !== 'grade') errors.push(`${w} the learner's own details were not enough: ${await step(t)}, ${(await lines(t)).join(' | ')}`);

    // 8. a package two of the grades cannot take: their buttons are off and the line says why
    await m.goto(MOCK + 'plan-form.html?plan=ieb-3'); await t.goto(THEME + 'choose-ieb3.html');
    for (const p of [m, t]) { await p.click('[data-who="learner"]'); for (const id of ['lf-first', 'lf-last', 'lf-email']) await p.fill('#' + id, DETAILS[id]); await p.click('.fstep[data-step="details"] [data-go="grade"]'); }
    await same(errors, `${w} grade ieb-3`, m, t);
    await shot(t, 'grade-ieb3');
    const off = await t.evaluate(() => [...document.querySelectorAll('.grade-btn')].map(g => [g.disabled, getComputedStyle(g).opacity, getComputedStyle(g).cursor].join('/')).join());
    if (off !== 'true/0.45/not-allowed,true/0.45/not-allowed,false/1/pointer') errors.push(`${w} the grades of IEB 3 subjects: ${off}`);
    await t.click('[data-grade="10"]', { force: true });
    if (await step(t) !== 'grade') errors.push(`${w} a grade that is off was taken`);
    await m.click('[data-grade="12"]'); await t.click('[data-grade="12"]');
    for (const s of ['Mathematics', 'Physical Sciences', 'Accounting']) { await tick(m, s); await tick(t, s); }
    await m.click('#to-summary'); await t.click('#to-summary');
    await same(errors, `${w} summary ieb-3`, m, t);

    // 9. the pages the server answers with
    for (const [file, name, want, said0] of [
      ['choose-details.html', 'server-details', 'details', ''],
      ['choose-details-errors.html', 'server-details-lines', 'details', "Enter the parent's full name."],
      ['choose-subjects-errors.html', 'server-subjects', 'subjects', 'Choose 2 subjects.'],
      ['choose-refused.html', 'server-refused', 'summary', 'Something went wrong while sending the form. Please try again.'],
      ['choose-summary.html', 'server-summary', 'summary', '']]) {
      const e = await ctx.newPage(); watch(e, name); await e.goto(THEME + file); await settle(e);
      const got = [await step(e), (await lines(e))[0] || ''];
      if (got.join('|') !== `${want}|${said0}`) errors.push(`${w} ${file} shows ${got.join(' | ')}`);
      const wide = await sticksOut(e);
      if (wide[0] > 0 || wide[1]) errors.push(`${w} ${file} scrolls sideways by ${wide[0]}px, ${wide[1]} things stick out`);
      if (file === 'choose-subjects-errors.html') {
        // the script takes over from where the server left off: one more tick, and Continue opens
        const before = await e.evaluate(() => [document.getElementById('to-summary').disabled, document.getElementById('subj-sub').textContent].join('|'));
        await tick(e, 'Accounting');
        const after = await e.evaluate(() => [document.getElementById('to-summary').disabled, document.querySelector('[data-for="subjects"]').hidden].join('|'));
        if (before !== 'true|CAPS Grade 11. 1 of 2 chosen.' || after !== 'false|true') errors.push(`${w} ${file} after one more tick: ${before} then ${after}`);
      }
      if (file === 'choose-summary.html') {
        // the summary of a saved order, as the mock shows it to someone coming back from Checkout
        const r = await ctx.newPage(); await r.goto(MOCK + 'plan-form.html?plan=caps-2&grade=11&subjects=' + encodeURIComponent('Mathematics|Accounting'));
        await same(errors, `${w} summary of a saved order`, r, e);
        await r.close();
        await e.click('.fstep[data-step="summary"] .btn-ghost');
        const kept = await e.evaluate(() => [[...document.querySelectorAll('.subject-list:not([hidden]) input:checked')].map(i => i.value).join('+'), document.getElementById('pf-name').value, !!document.querySelector('input[name="o"]').value].join('|'));
        if (kept !== 'Mathematics+Accounting|Nomsa Nkosi|true') errors.push(`${w} ${file}, Back from the summary: ${kept}`);
      }
      if (file === 'choose-refused.html') {
        const colour = await e.evaluate(() => getComputedStyle(document.querySelector('.fstep[data-step="summary"] .msg.bad')).color);
        if (colour !== 'rgb(184, 67, 58)') errors.push(`${w} the line about the whole form is ${colour}`);
      }
      if (big) await e.screenshot({ path: `${out}/choose-${name}-${w}.png`, fullPage: true });
      await e.close();
    }

    // 10. Checkout: the mock with the same choice in its address, the theme with the saved order
    const cm = await ctx.newPage(), ct = await ctx.newPage(); watch(ct, 'checkout');
    await cm.goto(MOCK + 'checkout.html?plan=caps-2&grade=11&subjects=' + encodeURIComponent('Mathematics|Accounting')); await ct.goto(THEME + 'checkout.html');
    // the one line that differs: the mock says it is a mock, the theme that payment is not switched on yet
    await same(errors, `${w} checkout`, cm, ct, /^p\.note/, ['This is a mock. No payment is taken.', 'Online payment for packages is not switched on yet. Your choice is saved.']);
    const pay = await ct.evaluate(() => { const p = document.getElementById('pay'), n = document.querySelector('.panel .note'); return [p.disabled, getComputedStyle(p).opacity, n.textContent, getComputedStyle(n).textAlign, document.getElementById('back').getAttribute('href').replace(/[a-f0-9]{32}/, 'CODE')].join('|'); });
    if (pay !== 'true|0.45|Online payment for packages is not switched on yet. Your choice is saved.|center|/choose-subjects/?plan=caps-2&o=CODE') errors.push(`${w} Checkout: ${pay}`);
    const wide = await sticksOut(ct);
    if (wide[0] > 0 || wide[1]) errors.push(`${w} Checkout scrolls sideways by ${wide[0]}px, ${wide[1]} things stick out`);
    if (big) await ct.screenshot({ path: `${out}/checkout-${w}.png`, fullPage: true });
    // "Payment successful": the mock after its button, the theme for an order staff marked as paid
    await cm.click('#pay'); await ct.goto(THEME + 'checkout-done.html');
    await same(errors, `${w} checkout done`, cm, ct);
    if (big) await ct.screenshot({ path: `${out}/checkout-done-${w}.png` });
    await m.close(); await t.close(); await cm.close(); await ct.close(); await ctx.close();

    // 11. with JavaScript off: every button sends the form, and the step the server drew can be used as it is
    if (big) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const n = await plain.newPage();
      await n.goto(THEME + 'choose-subjects.html');
      const buttons = await n.evaluate(() => [...document.querySelectorAll('.fstep:not([hidden]) button')].map(x => [x.type, x.name, x.value].join(':')).join());
      if (buttons !== 'submit:sxp_who:parent,submit:sxp_who:learner') errors.push(`${w} without JavaScript, the first step's buttons: ${buttons}`);
      await n.goto(THEME + 'choose-subjects-errors.html');
      const drawnStep = await n.evaluate(() => [[...document.querySelectorAll('.fstep')].filter(s => !s.hidden).map(s => s.dataset.step).join(), document.getElementById('to-summary').disabled, [...document.querySelectorAll('.subject-list:not([hidden]) input')].filter(i => !i.disabled).length, document.querySelectorAll('.subject-list[hidden] input:not(:disabled)').length, document.documentElement.scrollWidth > innerWidth].join('|'));
      if (drawnStep !== 'subjects|false|5|0|false') errors.push(`${w} without JavaScript, the subjects as the server drew them: ${drawnStep}`);
      await n.screenshot({ path: `${out}/choose-nojs-subjects-${w}.png` });
      await plain.close();
    }
  }
  await b.close();
  console.log('choose and checkout errors', JSON.stringify(errors, null, 1));
})();
