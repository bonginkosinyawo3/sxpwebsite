// Compares the theme's Account Settings (WordPress stand-in, port 8771) with the mock's account.html (port 8765),
// box by box and word by word, at five screen sizes: the page, each form open over it, the lines under the boxes
// when something needs fixing, and the line after a save. The mock's two tabs are taken off the mock's page first:
// the Subscription tab is not built yet (it comes with payments).
// Then: the forms open and close (Close, the cross, Escape, a tap beside the sheet) and hand the keyboard back;
// the page behind does not scroll while one is open; the checks run before a form is sent, and a form that passes
// is sent with what the server reads; a page drawn with a form open (sent back with problems, or asked for)
// opens it with the keyboard on the first box to fix; the line after a save goes, and leaves the address; long
// details hold up. The profile picture: the same photo chosen in both shows in the circle, the theme sends the
// small square the mock keeps, the page with a picture matches the mock's, Remove Picture, a file that is not a
// picture, and a photo the site sent back. And with JavaScript off every button still leads where it should.
// What the server does with each form is in account-cases.js.
// Usage: node compare-account.js <folder for the screenshots>
const { chromium } = require('playwright');
const { NEWS_AS_BUILT, PHOTO } = require('./dash-data.js');
const path = require('path');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const ROOTS = '.app,.tabbar';

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
const boxes = (p, roots) => p.evaluate(roots => [...document.querySelectorAll(roots.split(',').map(r => `${r}, ${r} *`).join(','))]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg') && !e.matches('script,noscript'))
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
function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 6) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 6) errors.push(`${label} ${n} boxes differ in all`);
}
async function same(errors, label, m, t, roots = ROOTS) {
  await settle(m); await settle(t);
  // an open sheet is fixed on the screen: how far the page behind was scrolled to reach its button does not count
  if (roots === SHEET) for (const p of [m, t]) await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  diff(errors, `${label} mock|theme`, await boxes(m, roots), await boxes(t, roots));
  const tm = await words(m, roots), tt = await words(t, roots);
  if (tm !== tt) { let i = 0; while (i < tm.length && tm[i] === tt[i]) i++; errors.push(`${label} text differs at ${i}: mock "${tm.slice(Math.max(0, i - 30), i + 50)}" | theme "${tt.slice(Math.max(0, i - 30), i + 50)}"`); }
  await sideways(errors, label, t);
}
async function sideways(errors, label, t) {
  const wide = await t.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.sheet:not([hidden]) *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length]);
  if (wide[0] > 0 || wide[1]) errors.push(`${label} scrolls sideways by ${wide[0]}px, ${wide[1]} boxes in the sheet stick out`);
}
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.borderRadius, s.borderColor, s.boxShadow, s.letterSpacing, s.position, s.zIndex].join('|'); }), sel);
async function looks(errors, label, m, t, sels) {
  for (const sel of sels) {
    const a = await look(m, sel), c = await look(t, sel);
    if (!a.length) errors.push(`${label} nothing on the mock matches ${sel}`);
    if (JSON.stringify(a) !== JSON.stringify(c)) { const i = a.findIndex((x, k) => x !== c[k]); errors.push(`${label} the look of ${sel} differs (${a.length} against ${c.length}): mock ${JSON.stringify(a[Math.max(i, 0)])} | theme ${JSON.stringify(c[Math.max(i, 0)])}`); }
  }
}
// The open sheet: the mock has one sheet for every form, the theme one for each
const SHEET = '.sheet-bg:not([hidden]),.sheet:not([hidden])';
const state = p => p.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].find(x => !x.hidden); const a = document.activeElement; return { open: s ? s.querySelector('h2').textContent : '', focus: a.id || a.className || a.tagName, scroll: document.body.style.overflow, bg: !!document.querySelector('.sheet-bg:not([hidden])') }; });
// The mock's page without what is not built yet
const trim = p => p.evaluate(() => { document.getElementById('tabs').remove(); });
// The width and height a JPEG says it has, or null.
function jpegSize(buf) {
  if (!buf || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
  for (let i = 2; i + 9 < buf.length;) {
    if (buf[i] !== 0xFF) return null;
    const m = buf[i + 1];
    if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
// The parts of a form sent as multipart/form-data: name => { file, type, body }.
function formParts(buf, type) {
  const mark = Buffer.from('--' + ((type || '').match(/boundary=(.+)$/) || [])[1]), found = {};
  if (!buf) return found;
  let at = buf.indexOf(mark);
  while (at >= 0) {
    const next = buf.indexOf(mark, at + mark.length); if (next < 0) break;
    const part = buf.slice(at + mark.length + 2, next - 2), split = part.indexOf('\r\n\r\n');
    const head = part.slice(0, split).toString(), name = (head.match(/name="([^"]*)"/) || [])[1];
    if (name) found[name] = { file: (head.match(/filename="([^"]*)"/) || [])[1], type: (head.match(/Content-Type: (.*)/i) || [])[1], body: part.slice(split + 4) };
    at = next;
  }
  return found;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    // the mock with its announcements as the live site can post them (dash-data.js), so the menu's number is the same
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;' + NEWS_AS_BUILT }); });
    // the forms are sent to /account-settings/: the stand-in's pages are files, so what is sent is kept here
    const sent = [];
    await ctx.route(/\/account-settings\//, route => { const q = route.request(); sent.push([q.method(), q.url(), q.postData() || '', q.postDataBuffer(), q.headers()['content-type'] || '']); route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>sent</title>' }); });
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));
    const phone = w <= 900;

    // ----- the page -----
    await m.goto(MOCK + 'account.html'); await t.goto(THEME + 'dash-account.html');
    await m.addStyleTag({ content: '#barpick{display:none!important}' });
    await settle(m); await trim(m);
    await same(errors, `${w} account`, m, t);
    await t.screenshot({ path: `${out}/account-${w}.png`, fullPage: true });
    await looks(errors, `${w}`, m, t, ['.backlink', '.topbar h1', '.sec-head h2', '.card.info', '.pic-row', '.pic-row p', '.pic', '.info-list>div', '.info-list dt', '.info-list dd', '.info-list dd.dots', '.info-foot .btn', '.avatar'].concat(phone ? ['.tabbar a'] : ['.side-foot a']));

    // ----- Edit Personal Details -----
    await m.click('[data-edit="details"]'); await t.click('[data-edit="details"]');
    await same(errors, `${w} details`, m, t, SHEET);
    await looks(errors, `${w} details`, m, t, ['.sheet-bg', '.sheet', '.sheet-close', '.sheet h2', '.sheet-form .field label', '.sheet-form .field input', '.sheet-foot .btn']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-details-${w}.png` });
    let s = await state(t);
    if (s.open !== 'Edit Personal Details' || s.focus !== 'sheet-close' || s.scroll !== 'hidden') errors.push(`${w} Edit Personal Details opens: ${JSON.stringify(s)}`);
    // the page behind stays still
    const y0 = await t.evaluate(() => scrollY); await t.mouse.move(10, h - 10); await t.mouse.wheel(0, 400); await t.waitForTimeout(200);
    if (await t.evaluate(() => scrollY) !== y0) errors.push(`${w} the page scrolled behind the open form`);
    // the checks before the form is sent: the same lines as the mock's, and nothing is sent
    for (const p of [m, t]) { await p.fill('#e-name', ''); await p.fill('#e-phone', '082 555'); await p.fill('#e-email', 'thabo-at-example'); await p.click('.sheet:not([hidden]) .sheet-foot .btn-blue'); }
    await m.waitForTimeout(100); await t.waitForTimeout(100);
    await same(errors, `${w} details with problems`, m, t, SHEET);
    await looks(errors, `${w} problems`, m, t, ['.sheet-form .field.bad input', '.sheet-form .f-err']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-details-wrong-${w}.png` });
    s = await state(t);
    if (s.focus !== 'e-name' || sent.length) errors.push(`${w} with problems the keyboard is on "${s.focus}", ${sent.length} forms were sent`);
    // typing in a box takes its line away
    await t.fill('#e-name', 'Thabo Nkosi');
    if (await t.evaluate(() => !document.querySelector('[data-f="name"] .f-err').hidden || document.querySelector('[data-f="name"]').classList.contains('bad'))) errors.push(`${w} typing does not take the line away`);
    // Escape closes the form and the keyboard goes back to its button; opened again, it is as it was
    await t.keyboard.press('Escape');
    s = await state(t);
    if (s.open || s.bg || s.scroll === 'hidden' || s.focus !== 'btn btn-ghost') errors.push(`${w} Escape: ${JSON.stringify(s)}`);
    await m.keyboard.press('Escape');
    await t.click('[data-edit="details"]');
    const again = await t.evaluate(() => [document.getElementById('e-name').value, document.getElementById('e-phone').value, document.querySelectorAll('.sheet:not([hidden]) .field.bad, .sheet:not([hidden]) .f-err:not([hidden])').length]);
    if (again.join('|') !== 'Thabo Nkosi|071 555 0199|0') errors.push(`${w} opened again the form holds ${JSON.stringify(again)}`);
    // a form that passes is sent once, with what the server reads, and the button cannot be pressed twice
    await t.fill('#e-phone', '082 555 0101');
    await Promise.all([t.waitForNavigation(), t.click('.sheet:not([hidden]) .sheet-foot .btn-blue')]);
    const body = sent.length === 1 ? new URLSearchParams(sent[0][2]) : new URLSearchParams();
    if (sent.length !== 1 || sent[0][0] !== 'POST' || !/\/account-settings\/$/.test(sent[0][1]) || body.get('sxp_form') !== 'details' || !/^[a-f0-9]{32}$/.test(body.get('sxp_account_nonce') || '') || body.get('sxp_name') !== 'Thabo Nkosi' || body.get('sxp_phone') !== '082 555 0101' || body.get('sxp_email') !== 'thabo@example.com') errors.push(`${w} Save Changes sent ${JSON.stringify(sent)}`);
    sent.length = 0;

    // ----- a new email asks for the password (owner, 11 Dec) -----
    // the box shows on both as the email changes; sent without the password, the line; the email put back, the box goes
    await t.goto(THEME + 'dash-account.html'); await settle(t);
    await m.click('[data-edit="details"]'); await t.click('[data-edit="details"]');
    if (await t.locator('#e-pw').isVisible()) errors.push(`${w} the Current Password box shows before the email is changed`);
    for (const p of [m, t]) await p.fill('#e-email', 'thabo.nkosi@example.org');
    await same(errors, `${w} a new email`, m, t, SHEET);
    await looks(errors, `${w} a new email`, m, t, ['.sheet-form .field label', '.sheet-form .field input', '.sheet-form .f-hint']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-new-email-${w}.png` });
    for (const p of [m, t]) await p.click('.sheet:not([hidden]) .sheet-foot .btn-blue');
    await same(errors, `${w} a new email without the password`, m, t, SHEET);
    s = await state(t);
    if (s.focus !== 'e-pw' || sent.length || await t.locator('[data-f="pw"] .f-err').textContent() !== 'Enter your current password to change your email.') errors.push(`${w} a new email without the password: the keyboard on "${s.focus}", ${sent.length} sent`);
    for (const p of [m, t]) await p.fill('#e-email', 'THABO@example.com');
    await same(errors, `${w} the email put back`, m, t, SHEET);
    if (await t.locator('#e-pw').isVisible()) errors.push(`${w} the Current Password box stays when the email is put back`);
    // with the password: sent with what the server reads
    await t.fill('#e-email', 'thabo.nkosi@example.org'); await t.fill('#e-pw', `It's "mine" \\ 1`);
    await Promise.all([t.waitForNavigation(), t.click('.sheet:not([hidden]) .sheet-foot .btn-blue')]);
    const moved = sent.length === 1 ? new URLSearchParams(sent[0][2]) : new URLSearchParams();
    if (sent.length !== 1 || moved.get('sxp_form') !== 'details' || moved.get('sxp_email') !== 'thabo.nkosi@example.org' || moved.get('sxp_pw') !== `It's "mine" \\ 1`) errors.push(`${w} a new email with the password sent ${JSON.stringify(sent.map(x => x.slice(0, 3)))}`);
    sent.length = 0;
    await m.keyboard.press('Escape');

    // ----- Change Password -----
    await t.goto(THEME + 'dash-account.html'); await settle(t);
    await m.click('[data-edit="password"]'); await t.click('[data-edit="password"]');
    await same(errors, `${w} password`, m, t, SHEET);
    await looks(errors, `${w} password`, m, t, ['.sheet h2', '.sheet-form .field input', '.sheet-form .f-hint', '.sheet-foot .btn']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-password-${w}.png` });
    for (const p of [m, t]) { await p.fill('#e-new', 'short'); await p.click('.sheet:not([hidden]) .sheet-foot .btn-blue'); }
    await same(errors, `${w} password with problems`, m, t, SHEET);
    // the cross closes it, and so does a tap beside it
    await t.click('.sheet:not([hidden]) .sheet-close');
    if ((await state(t)).open) errors.push(`${w} the cross does not close Change Password`);
    await t.click('[data-edit="password"]'); await t.mouse.click(5, 5);
    if ((await state(t)).open) errors.push(`${w} a tap beside the sheet does not close it`);
    await t.click('[data-edit="password"]'); await t.click('.sheet:not([hidden]) [data-close]');
    if ((await state(t)).open || sent.length) errors.push(`${w} Close does not close Change Password, or sent something: ${sent.length}`);
    await t.click('[data-edit="password"]');
    await t.fill('#e-old', `It's "old" \\ one`); await t.fill('#e-new', 'a-new-password');
    await Promise.all([t.waitForNavigation(), t.click('.sheet:not([hidden]) .sheet-foot .btn-blue')]);
    const pw = sent.length === 1 ? new URLSearchParams(sent[0][2]) : new URLSearchParams();
    if (sent.length !== 1 || pw.get('sxp_form') !== 'password' || pw.get('sxp_old') !== `It's "old" \\ one` || pw.get('sxp_new') !== 'a-new-password') errors.push(`${w} Change Password sent ${JSON.stringify(sent.map(x => x.slice(0, 2)))}`);
    sent.length = 0;

    // ----- a page drawn with a form open -----
    // sent back with problems: the same lines as the mock's checks give, and the keyboard on the first box to fix
    await t.goto(THEME + 'dash-account-wrong.html'); await settle(t);
    await m.goto(MOCK + 'account.html'); await settle(m); await trim(m);
    await m.click('[data-edit="details"]');
    await m.fill('#e-name', ''); await m.fill('#e-phone', '082 555'); await m.fill('#e-email', 'thabo-at-example'); await m.click('.sheet:not([hidden]) .sheet-foot .btn-blue');
    await same(errors, `${w} sent back with problems`, m, t, SHEET);
    s = await state(t);
    if (s.open !== 'Edit Personal Details' || s.focus !== 'e-name' || s.scroll !== 'hidden') errors.push(`${w} sent back with problems: ${JSON.stringify(s)}`);
    await m.keyboard.press('Escape');
    // asked for in the address (JavaScript was off when the button was pressed): open, and the address is tidied when it closes
    await t.goto(THEME + 'dash-account-password.html?edit=password'); await settle(t);
    s = await state(t);
    if (s.open !== 'Change Password' || s.focus !== 'sheet-close') errors.push(`${w} with ?edit=password: ${JSON.stringify(s)}`);
    await t.keyboard.press('Escape');
    if (await t.evaluate(() => location.search) !== '') errors.push(`${w} ?edit stays in the address after the form is closed`);

    // ----- the line after a save -----
    await t.goto(THEME + 'dash-account-saved.html?saved=details'); await settle(t);
    await m.click('[data-edit="details"]'); await m.fill('#e-phone', '082 555 0101'); await m.click('.sheet:not([hidden]) .sheet-foot .btn-blue'); await m.waitForTimeout(300);
    await looks(errors, `${w} saved`, m, t, ['.toast']);
    const toast = async p => p.evaluate(() => { const x = document.getElementById('toast'); const r = x.getBoundingClientRect(); return [x.textContent, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
    const [tm, tt] = [await toast(m), await toast(t)];
    if (tt[0] !== 'Personal details saved.' || tm[0] !== tt[0] || [1, 2, 3, 4].some(k => Math.abs(tm[k] - tt[k]) > 1)) errors.push(`${w} the line after a save: mock ${tm} | theme ${tt}`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-saved-${w}.png` });
    if (await t.evaluate(() => location.search) !== '') errors.push(`${w} ?saved stays in the address`);
    await t.waitForTimeout(3600);
    if (await t.evaluate(() => document.getElementById('toast').classList.contains('show'))) errors.push(`${w} the line after a save does not go`);

    // ----- long details hold up -----
    await t.goto(THEME + 'dash-account-long.html'); await settle(t);
    await sideways(errors, `${w} long details, open`, t);
    await t.keyboard.press('Escape');
    await sideways(errors, `${w} long details`, t);
    if (w === 360) await t.screenshot({ path: `${out}/account-long-${w}.png`, fullPage: true });

    // ----- the profile picture -----
    const photo = PHOTO(path.join(out, 'photo.jpg'));
    const notPicture = path.join(out, 'not-a-picture.jpg');
    fs.writeFileSync(notPicture, 'This is a letter, not a photo.');
    const circle = p => p.evaluate(() => { const c = document.querySelector('.sheet:not([hidden]) .pic.big'), s = document.querySelector('.sheet:not([hidden]) #pic-save'); return [c ? (c.style.backgroundImage ? 'picture' : 'initial ' + c.textContent) : 'no circle', s && s.disabled ? 'Save off' : 'Save on']; });
    // the mock forgets the details saved above, so that its page is the theme's again
    await m.evaluate(() => localStorage.removeItem('sxp-profile-v1'));
    await m.goto(MOCK + 'account.html'); await settle(m); await trim(m);
    await t.goto(THEME + 'dash-account.html'); await settle(t);
    await m.click('[data-edit="picture"]'); await t.click('[data-edit="picture"]');
    await same(errors, `${w} picture`, m, t, SHEET);
    await looks(errors, `${w} picture`, m, t, ['.sheet h2', '.pic.big', '.pic-edit .btn', '.pic-edit .f-hint', '.sheet-foot .btn']);
    s = await state(t);
    if (s.open !== 'Profile Picture' || s.focus !== 'sheet-close' || s.scroll !== 'hidden') errors.push(`${w} Profile Picture opens: ${JSON.stringify(s)}`);
    if ((await circle(t)).join() !== 'initial T,Save off') errors.push(`${w} Profile Picture opens with ${await circle(t)}`);
    // a file that is not a picture: the mock's line at the foot, and nothing changes
    for (const p of [m, t]) await p.setInputFiles('.sheet:not([hidden]) #pic-file', notPicture);
    await m.waitForTimeout(400); await t.waitForTimeout(400);
    const tm2 = await toast(m), tt2 = await toast(t);
    if (tt2[0] !== 'This picture could not be opened. Please try a JPG or PNG.' || tm2[0] !== tt2[0] || [1, 2, 3, 4].some(k => Math.abs(tm2[k] - tt2[k]) > 1)) errors.push(`${w} a file that is not a picture: mock ${tm2} | theme ${tt2}`);
    await looks(errors, `${w} not a picture`, m, t, ['.toast']);
    if ((await circle(t)).join() !== 'initial T,Save off') errors.push(`${w} after a file that is not a picture: ${await circle(t)}`);
    await t.waitForTimeout(3300);
    // the photo: it shows in the circle, and Save Picture comes on
    for (const p of [m, t]) await p.setInputFiles('.sheet:not([hidden]) #pic-file', photo);
    await m.waitForFunction(() => document.querySelector('.pic.big').style.backgroundImage); await t.waitForFunction(() => document.querySelector('.sheet:not([hidden]) .pic.big').style.backgroundImage);
    await same(errors, `${w} picture chosen`, m, t, SHEET);
    await looks(errors, `${w} picture chosen`, m, t, ['.pic.big', '.sheet-foot .btn']);
    if ((await circle(t)).join() !== 'picture,Save on' || (await circle(m)).join() !== 'picture,Save on') errors.push(`${w} with a photo chosen: mock ${await circle(m)} | theme ${await circle(t)}`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-picture-${w}.png` });
    // closed without saving, it opens again as it was
    await t.keyboard.press('Escape'); await t.click('[data-edit="picture"]');
    if ((await circle(t)).join() !== 'initial T,Save off') errors.push(`${w} opened again after Escape: ${await circle(t)}`);
    // saved: the mock keeps it; the theme sends the 320px square the mock keeps, once, with what the server reads
    await t.setInputFiles('.sheet:not([hidden]) #pic-file', photo);
    await t.waitForFunction(() => document.querySelector('.sheet:not([hidden]) .pic.big').style.backgroundImage);
    await Promise.all([t.waitForNavigation(), t.click('#pic-save')]);
    const got = sent.length === 1 ? formParts(sent[0][3], sent[0][4]) : {};
    const sq = got.sxp_picture ? jpegSize(got.sxp_picture.body) : null;
    if (sent.length !== 1 || sent[0][0] !== 'POST' || !/^multipart\/form-data/.test(sent[0][4]) || (got.sxp_form || {}).body + '' !== 'picture' || !/^[a-f0-9]{32}$/.test((got.sxp_account_nonce || {}).body + '') || !got.sxp_picture || got.sxp_picture.type !== 'image/jpeg' || (sq || []).join('x') !== '320x320' || got.sxp_remove) errors.push(`${w} Save Picture sent ${sent.length} forms: ${JSON.stringify(Object.keys(got))}, the picture ${got.sxp_picture ? got.sxp_picture.file + ' ' + got.sxp_picture.type + ' ' + sq : 'none'}`);
    sent.length = 0;
    await m.click('#pic-save'); await m.waitForTimeout(300);
    // the page with a picture, and the line after it was saved
    await t.goto(THEME + 'dash-account-pic-saved.html?saved=picture'); await settle(t);
    const tm3 = await toast(m), tt3 = await toast(t);
    if (tt3[0] !== 'Profile picture saved.' || tm3[0] !== tt3[0] || [1, 2, 3, 4].some(k => Math.abs(tm3[k] - tt3[k]) > 1)) errors.push(`${w} the line after the picture was saved: mock ${tm3} | theme ${tt3}`);
    await m.waitForTimeout(3300); await t.waitForTimeout(3300);
    await same(errors, `${w} account with a picture`, m, t);
    await looks(errors, `${w} with a picture`, m, t, ['.pic', '.pic-row p', '.info-foot .btn', '.avatar']);
    const pics = p => p.evaluate(() => [...document.querySelectorAll('.avatar, .pic')].filter(e => e.getClientRects().length).map(e => (e.style.backgroundImage ? 'picture' : 'initial') + ' ' + e.textContent + ' ' + (e.getAttribute('aria-label') || '')).join('; '));
    const [pm, pt] = [await pics(m), await pics(t)];
    if (pm !== pt || !/^picture  Account; picture  Your profile picture/.test(pt)) errors.push(`${w} the pictures on the page: mock "${pm}" | theme "${pt}"`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-pic-${w}.png`, fullPage: true });
    // with a picture the sheet offers another, and Remove Picture, which sends no photo
    await m.click('[data-edit="picture"]'); await t.click('[data-edit="picture"]');
    await same(errors, `${w} picture again`, m, t, SHEET);
    await looks(errors, `${w} picture again`, m, t, ['.pic-edit .btn', '.pic-edit .quiet.warn', '.sheet-foot .btn']);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/account-pic-change-${w}.png` });
    await t.setInputFiles('.sheet:not([hidden]) #pic-file', photo);
    await t.waitForTimeout(300);
    await Promise.all([t.waitForNavigation(), t.click('#pic-remove')]);
    const gone = sent.length === 1 ? formParts(sent[0][3], sent[0][4]) : {};
    if (sent.length !== 1 || (gone.sxp_remove || {}).body + '' !== '1' || (gone.sxp_form || {}).body + '' !== 'picture' || (gone.sxp_picture && gone.sxp_picture.body.length)) errors.push(`${w} Remove Picture sent ${sent.length} forms: ${JSON.stringify(Object.keys(gone))}, a photo of ${gone.sxp_picture ? gone.sxp_picture.body.length : 0} bytes`);
    sent.length = 0;
    await m.click('#pic-remove'); await m.waitForTimeout(300);
    // Home with the picture in its profile circle
    await t.goto(THEME + 'dash-home-pic.html'); await settle(t);
    if (!(await t.evaluate(() => { const a = document.querySelector('.avatar'); return a.classList.contains('has-pic') && a.style.backgroundImage.startsWith('url("data:image/jpeg;base64,') && a.textContent === ''; }))) errors.push(`${w} Home's profile circle has no picture`);
    // a photo the site could not open: the sheet comes back open with the site's line, and Save Picture off
    await t.goto(THEME + 'dash-account-pic-wrong.html'); await settle(t);
    s = await state(t);
    const line = await t.evaluate(() => { const l = document.querySelector('#sheet-picture [data-form-err]'); return l && !l.hidden ? l.textContent : ''; });
    if (s.open !== 'Profile Picture' || s.focus !== 'sheet-close' || line !== 'This picture could not be opened. Please try a JPG or PNG.' || (await circle(t)).join() !== 'initial T,Save off') errors.push(`${w} a photo sent back: ${JSON.stringify(s)}, "${line}", ${await circle(t)}`);
    const red = await t.evaluate(() => getComputedStyle(document.querySelector('#sheet-picture [data-form-err]')).color);
    if (red !== 'rgb(184, 67, 58)') errors.push(`${w} the line on a photo sent back is ${red}`);
    if (w === 390) await t.screenshot({ path: `${out}/account-pic-wrong-${w}.png` });

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // ----- with JavaScript off -----
    if (w === 1440 || w === 390) {
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const asked = [];
      await plain.route(/\/account-settings\//, route => { asked.push(route.request().method() + ' ' + route.request().url().replace(/^https?:\/\/[^/]+/, '')); route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>asked</title>' }); });
      const p = await plain.newPage();
      // on a phone a button can sit under the menu bar at the foot until the page is scrolled, as a person would
      const press = sel => Promise.all([p.waitForNavigation(), p.evaluate(sel => { const e = document.querySelector(sel); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: 'instant' }); }, sel).then(() => p.click(sel))]);
      await p.goto(THEME + 'dash-account.html');
      if (await p.locator('.sheet:visible').count()) errors.push(`${w} with JavaScript off a form shows as the page opens`);
      await press('[data-edit="details"]');
      await p.goto(THEME + 'dash-account-details.html');
      const shown = [await p.locator('#sheet-details').isVisible(), await p.locator('#acct-bg').isVisible()];
      await press('#sheet-details [data-close]');
      await p.goto(THEME + 'dash-account-details.html');
      await press('#sheet-details .sheet-close');
      await p.goto(THEME + 'dash-account-details.html');
      // the Current Password box shows, since nothing can show it when the email changes
      shown.push(await p.locator('#e-pw').isVisible());
      await press('#sheet-details .sheet-foot .btn-blue');
      if (asked.join(', ') !== 'GET /account-settings/?edit=details, GET /account-settings/?, GET /account-settings/?, POST /account-settings/' || shown.join() !== 'true,true,true') errors.push(`${w} with JavaScript off: the form shown ${shown}, asked for ${asked.join(', ')}`);
      await p.goto(THEME + 'dash-account-details.html');
      await p.screenshot({ path: `${out}/account-plain-${w}.png` });
      // the profile picture with JavaScript off: the button asks for the sheet, which shows the device's own file box
      asked.length = 0;
      await p.goto(THEME + 'dash-account.html');
      await press('[data-edit="picture"]');
      await p.goto(THEME + 'dash-account-picture.html');
      const box = [await p.locator('#sheet-picture').isVisible(), await p.locator('#pic-file').isVisible(), await p.locator('#pic-choose').isVisible()];
      await p.setInputFiles('#pic-file', PHOTO(path.join(out, 'photo.jpg')));
      await press('#pic-save');
      if (asked.join(', ') !== 'GET /account-settings/?edit=picture, POST /account-settings/' || box.join() !== 'true,true,false') errors.push(`${w} the picture with JavaScript off: shown ${box}, asked for ${asked.join(', ')}`);
      await p.goto(THEME + 'dash-account-picture.html');
      await p.screenshot({ path: `${out}/account-plain-picture-${w}.png` });

      await plain.close();
    }
  }
  await b.close();
  console.log(`account: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
