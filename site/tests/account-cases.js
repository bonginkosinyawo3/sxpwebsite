// What Account Settings does with each kind of visit, checked on the HTML the WordPress stand-in (shim.php) produces:
// who gets the page, what it shows, which form is open, what each form refuses and with which words, what is
// saved where, the emails WordPress sends, the limit on wrong passwords, and that a new password or a new email
// then works on the Log In page. No browser is needed (the page in the browser is in compare-account.js).
// Usage: node site/tests/account-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { empty, LEARNER } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.mkdirSync(out, { recursive: true });

let stories = 0, visits = 0, story = '', db = '';
const errors = [];
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
// a visit to Account Settings (or another page: slug=...), at the mock's moment unless it names another
function visit(args = [], view = 'named') {
  const file = path.join(out, `visit-${++visits}.html`);
  const clock = args.some(a => a.startsWith('now=')) ? [] : ['now=2027-02-09T14:10'];
  const where = view === 'named' && !args.some(a => a.startsWith('slug=')) ? ['slug=account-settings'] : [];
  const run = spawnSync('php', [shim, theme, view, file, `db=${db}`, 'tutor', ...where, ...clock, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the page gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
// the rows of each card: "Full Name Thabo Nkosi; WhatsApp Number Not added yet; ..."
const rows = html => [...html.matchAll(/<div><dt>([^<]*)<\/dt><dd(?: class="dots")?>([^<]*)<\/dd><\/div>/g)].map(x => `${x[1]} ${unescape(x[2])}`).join('; ');
const heads = html => [...html.matchAll(/<h2(?: id="[^"]*")?>([^<]*)<\/h2>/g)].map(x => x[1]).join(', ');
// which sheet is open as the page is drawn, and whether the dimmed background is
const openSheet = html => [...html.matchAll(/<div class="sheet sub-sheet" id="sheet-(\w+)"[^>]*?( hidden)?>/g)].filter(x => !x[2]).map(x => x[1]).join() + (/<div class="sheet-bg" id="acct-bg">/.test(html) ? ' dimmed' : '');
// the line under a box, and what the box holds
const lineUnder = (html, id) => unescape((html.match(new RegExp(`<div class="field[^"]*" data-f="${id}">[\\s\\S]*?<small class="f-err"(?: hidden)?>([^<]*)</small></div>`)) || [])[1] || '');
const inBox = (html, id) => { const m = html.match(new RegExp(`<input id="e-${id}" name="sxp_${id}"[^>]*>`)); return m ? unescape((m[0].match(/ value="([^"]*)"/) || [null, null])[1] ?? '(no value)') : '(no box)'; };
const formLine = (html, sheet) => unescape(((html.split(`id="sheet-${sheet}"`)[1] || '').match(/<small class="f-err" data-form-err(?: hidden)?>([^<]*)<\/small>/) || [])[1] || '');
const toast = html => unescape((html.match(/<div class="toast show" id="toast" role="status">([^<]*)<\/div>/) || [])[1] || '');
const NONCE = require('crypto').createHash('md5').update(`shim-nonce` + `sxp_account_${LEARNER}`).digest('hex');
const details = (name, phone, email, more = []) => ['user=learner', 'post=sxp_form:details', `post=sxp_account_nonce:${NONCE}`, `post=sxp_name:${name}`, `post=sxp_phone:${phone}`, `post=sxp_email:${email}`, ...more];
const password = (old, now, more = []) => ['user=learner', 'post=sxp_form:password', `post=sxp_account_nonce:${NONCE}`, `post=sxp_old:${old}`, `post=sxp_new:${now}`, ...more];
const logIn = (email, pwd) => visit(['post=sxp_form:login', `post=log:${email}`, `post=pwd:${pwd}`], 'login');
const person = () => Object.assign({ display_name: 'Thabo Nkosi', first_name: 'Thabo', last_name: 'Nkosi', user_email: 'thabo@example.com', user_pass: 'shim-hash:correct-horse' }, (site().users || {})[LEARNER] || {});
const mailTo = (who, subject) => site().mail.filter(m => m.to.includes(who) && m.subject.includes(subject)).length;

// ---------- who gets the page ----------
begin('who gets the page');
let v = visit();
expect(sentTo(v) === '/log-in/?redirect_to=%2Faccount-settings%2F', `someone not logged in is sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
for (const [user, name, email] of [['learner', 'Thabo Nkosi', 'thabo@example.com'], ['tutor', 'Sipho Mokoena', 'sipho@example.com'], ['staff', 'Site Owner', 'owner@example.com']]) {
  v = visit([`user=${user}`]);
  expect(/<h1>Account Settings<\/h1>/.test(v.html) && rows(v.html).startsWith(`Full Name ${name}; WhatsApp Number Not added yet; Email ${email}`), `a ${user} sees: "${rows(v.html)}"`);
}

// ---------- what the page shows ----------
begin('what the page shows');
v = visit(['user=learner']);
expect(heads(v.html) === 'Personal Details, Password, Edit Personal Details, Change Password', `the headings: ${heads(v.html)}`);
expect(rows(v.html) === 'Full Name Thabo Nkosi; WhatsApp Number Not added yet; Email thabo@example.com; Password ••••••••••', `the rows with nothing known of the password: ${rows(v.html)}`);
expect(/<a class="backlink" href="\/dashboard\/"><svg[^>]*><path d="M15 6l-6 6 6 6"\/><\/svg>Back to Dashboard<\/a>/.test(v.html), 'Back to Dashboard');
// not built yet: the mock's Profile Picture card and its Subscription tab
expect(!/Profile Picture|role="tablist"|data-tab=|Subscription<\/button>|class="seg"/.test(v.html), 'the page speaks of the profile picture or the Subscription tab, which are not built yet');
expect(openSheet(v.html) === '', `a sheet is open as the page opens: "${openSheet(v.html)}"`);
expect([...v.html.matchAll(/<button class="btn btn-ghost" type="submit" form="acct-open" name="edit" value="(\w+)" data-edit="\1">([^<]*)<\/button>/g)].map(x => `${x[1]} ${x[2]}`).join() === 'details Edit Personal Details,password Change Password', 'the two buttons that open the forms');
// the profile circle's menu: Account Settings leads here on every page; Subscription stays switched off
for (const slug of ['account-settings', 'dashboard', 'help']) {
  const w = visit(['user=learner', `slug=${slug}`]);
  const items = [...w.html.matchAll(/<a role="menuitem"( href="([^"]*)")?( aria-disabled="true")?><svg[^>]*>[\s\S]*?<\/svg>([^<]*)<\/a>/g)].map(x => `${x[4]} ${x[2] || ''}${x[3] ? 'off' : ''}`);
  expect(items.slice(0, 2).join() === 'Account Settings /account-settings/,Subscription off', `the account menu on ${slug}: ${items}`);
}
// the frame: no menu link is marked, the styles and scripts are the page's, and it is not kept as a copy
const scripts = [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join();
expect(scripts === 'sxp-dash,sxp-account', `the scripts: ${scripts}`);
expect(!/<a class="active"/.test(v.html), 'a menu link is marked as the open page');
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by a search engine');
// the sheets are printed after the phone's tab bar, outside the page
expect(v.html.indexOf('id="acct-bg"') > v.html.lastIndexOf('<nav class="tabbar"') && v.html.indexOf('</main>') < v.html.lastIndexOf('<nav class="tabbar"'), 'the sheets are not after the tab bar');
// a password is never printed, and the password form tells password managers whose it is
expect(inBox(v.html, 'old') === '(no value)' && inBox(v.html, 'new') === '(no value)' && /<input type="email" autocomplete="username" value="thabo@example.com" hidden>/.test(v.html), 'the password boxes');
expect(inBox(v.html, 'name') === 'Thabo Nkosi' && inBox(v.html, 'phone') === '' && inBox(v.html, 'email') === 'thabo@example.com', 'what the boxes of Edit Personal Details start with');
// each form carries its one-time code, and no id is used twice on the page
expect((v.html.match(new RegExp(`<input type="hidden" name="sxp_account_nonce" value="${NONCE}">`, 'g')) || []).length === 2, 'each form does not carry the one-time code once');
const ids = [...v.html.matchAll(/ id="([^"]+)"/g)].map(x => x[1]);
expect(ids.every((x, i) => ids.indexOf(x) === i), `ids used twice on the page: ${[...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))]}`);

// the WhatsApp number: the registration's, until one is saved; and when the password last changed
begin('the number and the date', (() => {
  const s = empty();
  s.posts[300] = { type: 'sxp_registration', status: 'private', title: 'Thabo Nkosi' };
  s.meta[300] = { _sxp_learner_email: 'thabo@example.com', _sxp_learner_phone: '082 555 0101', _sxp_parent_phone: '083 555 0102' };
  s.posts[301] = { type: 'sxp_registration', status: 'private', title: 'Someone else' };
  s.meta[301] = { _sxp_learner_email: 'other@example.com', _sxp_learner_phone: '071 000 0000' };
  s.users = { [LEARNER]: { registered: '2026-12-31 23:30:00' } };   // UTC: 1 January in South Africa
  return s;
})());
v = visit(['user=learner']);
expect(rows(v.html) === 'Full Name Thabo Nkosi; WhatsApp Number 082 555 0101; Email thabo@example.com; Password ••••••••••; Last Changed 1 January 2027', `from the registration and the day the account was made: ${rows(v.html)}`);
const S2 = site(); S2.usermeta[LEARNER].sxp_phone = '060 123 4567'; S2.usermeta[LEARNER].sxp_password_changed = Date.UTC(2027, 0, 20, 9, 0) / 1000; fs.writeFileSync(db, JSON.stringify(S2));
v = visit(['user=learner']);
expect(rows(v.html) === 'Full Name Thabo Nkosi; WhatsApp Number 060 123 4567; Email thabo@example.com; Password ••••••••••; Last Changed 20 January 2027', `once saved: ${rows(v.html)}`);
expect(inBox(v.html, 'phone') === '060 123 4567', 'the saved number is not in its box');
// the registration is never changed
expect(site().meta[300]._sxp_learner_phone === '082 555 0101', 'the registration was changed');

// ---------- which form is open ----------
begin('which form is open');
for (const [ask, open] of [['details', 'details dimmed'], ['password', 'password dimmed'], ['picture', ''], ['<script>', '']]) {
  v = visit(['user=learner', `get=edit:${ask}`]);
  expect(openSheet(v.html) === open, `with ?edit=${ask}: "${openSheet(v.html)}"`);
}
for (const [said, line] of [['details', 'Personal details saved.'], ['password', 'Password changed.'], ['<b>hi</b>', '']]) {
  v = visit(['user=learner', `get=saved:${said}`]);
  expect(toast(v.html) === line && (line !== '' || !/id="toast"/.test(v.html)), `with ?saved=${said}: "${toast(v.html)}"`);
}

// ---------- Edit Personal Details refuses ----------
begin('Edit Personal Details refuses');
const before = JSON.stringify(site().users || {}) + JSON.stringify(site().usermeta);
for (const [what, args, box, line] of [
  ['an empty name', details('', '082 555 0101', 'thabo@example.com'), 'name', 'Enter your full name.'],
  ['a name of one letter', details('T', '082 555 0101', 'thabo@example.com'), 'name', 'Enter your full name.'],
  ['a short number', details('Thabo Nkosi', '082 555', 'thabo@example.com'), 'phone', 'Enter a 10 digit number.'],
  ['a number with letters', details('Thabo Nkosi', '082 555 O1O1 extra', 'thabo@example.com'), 'phone', 'Enter a 10 digit number.'],
  ['an empty number', details('Thabo Nkosi', '', 'thabo@example.com'), 'phone', 'Enter a 10 digit number.'],
  ['an email that is not one', details('Thabo Nkosi', '082 555 0101', 'thabo-at-example'), 'email', 'Enter a valid email address.'],
  ['the email of another account', details('Thabo Nkosi', '082 555 0101', 'Owner@Example.com'), 'email', 'This email address is already used by another account.'],
]) {
  v = visit(args);
  expect(sentTo(v) === '' && openSheet(v.html) === 'details dimmed' && lineUnder(v.html, box) === line && new RegExp(`<div class="field bad" data-f="${box}">`).test(v.html) && new RegExp(`id="e-${box}"[^>]*aria-invalid="true"`).test(v.html), `${what}: sent to "${sentTo(v)}", open "${openSheet(v.html)}", the line "${lineUnder(v.html, box)}"`);
}
// what was typed stays in the boxes, cleaned as WordPress cleans a line of text (tags are taken out)
v = visit(details('<script>alert(1)</script>', '082 555', 'thabo-at-example'));
expect(inBox(v.html, 'name') === 'alert(1)' && !/<script>alert/.test(v.html) && inBox(v.html, 'phone') === '082 555' && inBox(v.html, 'email') === 'thabo-at-example', `what was typed: "${inBox(v.html, 'name')}" "${inBox(v.html, 'phone')}" "${inBox(v.html, 'email')}"`);
expect(lineUnder(v.html, 'phone') === 'Enter a 10 digit number.' && lineUnder(v.html, 'email') === 'Enter a valid email address.', 'every box with a problem has its line');
expect(JSON.stringify(site().users || {}) + JSON.stringify(site().usermeta) === before && !site().mail.length, 'something was saved or sent from a refused form');
// a form from somewhere else (no code, or another person's) is refused, and nothing is saved
for (const code of ['', 'nonsense', require('crypto').createHash('md5').update('shim-nonce' + 'sxp_account_1').digest('hex')]) {
  v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo@example.com').map(a => a.startsWith('post=sxp_account_nonce:') ? `post=sxp_account_nonce:${code}` : a));
  expect(sentTo(v) === '' && openSheet(v.html) === 'details dimmed' && formLine(v.html, 'details') === 'Something went wrong while sending the form. Please try again.', `a form with the code "${code}": "${formLine(v.html, 'details')}"`);
}
expect(JSON.stringify(site().users || {}) + JSON.stringify(site().usermeta) === before, 'a form from somewhere else saved something');
// WordPress cannot save just now
v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo@example.com', ['users=down']));
expect(sentTo(v) === '' && formLine(v.html, 'details') === 'We could not save your changes just now. Please try again in a few minutes.' && !site().usermeta[LEARNER]?.sxp_phone, `when WordPress cannot save: "${formLine(v.html, 'details')}"`);
// a form whose name is not one of the two is left alone
v = visit(['user=learner', 'post=sxp_form:delete', `post=sxp_account_nonce:${NONCE}`]);
expect(sentTo(v) === '' && openSheet(v.html) === '', 'an unknown form');

// ---------- Edit Personal Details saves ----------
begin('Edit Personal Details saves');
v = visit(details("  Thabo   Sipho O'Brien-Nkosi ", '082 555 0101', 'thabo@example.com'));
expect(sentTo(v) === '/account-settings/?saved=details', `after saving: sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
let p = person();
expect(p.display_name === "Thabo Sipho O'Brien-Nkosi" && p.first_name === 'Thabo' && p.last_name === "Sipho O'Brien-Nkosi" && p.user_email === 'thabo@example.com', `the name as kept: ${JSON.stringify(p)}`);
expect(site().usermeta[LEARNER].sxp_phone === '082 555 0101' && !site().mail.length, `the number, and no email when the address stays: ${site().usermeta[LEARNER].sxp_phone}, ${site().mail.length} emails`);
v = visit(['user=learner', 'get=saved:details']);
expect(rows(v.html).startsWith("Full Name Thabo Sipho O'Brien-Nkosi; WhatsApp Number 082 555 0101; Email thabo@example.com") && toast(v.html) === 'Personal details saved.', `the page after saving: ${rows(v.html)} "${toast(v.html)}"`);
// Home greets by the new first name
v = visit(['user=learner', 'slug=dashboard']);
expect(/<h1>Good afternoon, Thabo<\/h1>/.test(v.html), 'Home does not greet by the first name');
// the same address in other capitals is not a change
visit(details('Thabo Nkosi', '082 555 0101', 'THABO@example.com'));
expect(person().user_email === 'thabo@example.com' && !site().mail.length, `the same address in capitals: ${person().user_email}, ${site().mail.length} emails`);
// a new address: kept, WordPress tells the old one, and the new one logs in from then on
v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo.nkosi@example.org'));
expect(sentTo(v) === '/account-settings/?saved=details' && person().user_email === 'thabo.nkosi@example.org' && mailTo('thabo@example.com', 'Email Changed') === 1, `a new address: ${person().user_email}, the old address told ${mailTo('thabo@example.com', 'Email Changed')} times`);
expect(sentTo(logIn('thabo.nkosi@example.org', 'correct-horse')) === '/dashboard/' && sentTo(logIn('thabo@example.com', 'correct-horse')) === '', 'logging in with the new address, and not the old one');

// ---------- Change Password ----------
begin('Change Password');
for (const [what, args, box, line] of [
  ['no current password', password('', 'a-new-password'), 'old', 'Enter your current password.'],
  ['a short new password', password('correct-horse', 'short'), 'new', 'Use at least 8 characters.'],
  ['a new password of spaces', password('correct-horse', '          '), 'new', 'Use at least 8 characters.'],
]) {
  v = visit(args);
  expect(sentTo(v) === '' && openSheet(v.html) === 'password dimmed' && lineUnder(v.html, box) === line, `${what}: "${lineUnder(v.html, box)}"`);
}
// a wrong current password: refused, never printed back, and counted
v = visit(password('wrong-password-1', 'a-new-password'));
expect(lineUnder(v.html, 'old') === 'That password is not right. Please try again.' && !/wrong-password-1|a-new-password/.test(v.html) && inBox(v.html, 'old') === '(no value)', `a wrong current password: "${lineUnder(v.html, 'old')}"`);
expect(person().user_pass === 'shim-hash:correct-horse' && !site().usermeta[LEARNER]?.sxp_password_changed, 'a wrong current password changed the password');
for (let i = 2; i <= 5; i++) visit(password(`wrong-password-${i}`, 'a-new-password'));
v = visit(password('correct-horse', 'a-new-password'));
expect(lineUnder(v.html, 'old') === 'Too many tries. Please try again in an hour.' && person().user_pass === 'shim-hash:correct-horse', `after five wrong passwords, the right one: "${lineUnder(v.html, 'old')}"`);
// an hour later, it works: the password as typed, quotes and a backslash included, and WordPress tells the person
const site3 = site(); site3.transients = {}; fs.writeFileSync(db, JSON.stringify(site3));
const NEW = `It's a "new" one \\ 2027`;
v = visit(password('correct-horse', NEW, ['now=2027-02-10T08:05']));
expect(sentTo(v) === '/account-settings/?saved=password', `after changing: sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
expect(person().user_pass === 'shim-hash:' + NEW && mailTo('thabo@example.com', 'Password Changed') === 1, `the new password as kept: ${person().user_pass}, told ${mailTo('thabo@example.com', 'Password Changed')} times`);
v = visit(['user=learner', 'get=saved:password']);
expect(rows(v.html).endsWith('Password ••••••••••; Last Changed 10 February 2027') && toast(v.html) === 'Password changed.', `the page after changing: ${rows(v.html)} "${toast(v.html)}"`);
// the new password logs in, the old one no longer does
expect(sentTo(logIn('thabo@example.com', NEW)) === '/dashboard/' && sentTo(logIn('thabo@example.com', 'correct-horse')) === '', 'logging in with the new password, and not the old one');
// a code from somewhere else is refused here too
v = visit(password(NEW, 'another-password').map(a => a.startsWith('post=sxp_account_nonce:') ? 'post=sxp_account_nonce:x' : a));
expect(formLine(v.html, 'password') === 'Something went wrong while sending the form. Please try again.' && person().user_pass === 'shim-hash:' + NEW, `a password form from somewhere else: "${formLine(v.html, 'password')}"`);

// ---------- the rest of the dashboard ----------
begin('the rest of the dashboard');
// Account Settings counts as built; Help's question about it waits for the profile picture, which its answer names
v = visit(['user=learner', 'ask=sxp_dash_is_built:account', 'ask=sxp_dash_is_built:picture']);
expect(v.html.trim() === 'JSON [true,false]', `Account Settings and the picture count as built: ${v.html.trim()}`);
v = visit(['user=learner', 'slug=help']);
expect(!/How do I change my details or my password\?/.test(v.html), 'Help asks about Account Settings before the profile picture is built');

console.log(`account cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
