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
// each story has a folder of its own, for its site and for the files it keeps (uploads)
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `story-${stories}`, 'site.json'); fs.mkdirSync(path.dirname(db), { recursive: true }); fs.writeFileSync(db, JSON.stringify(site)); }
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
const lineUnder = (html, id) => unescape((html.match(new RegExp(`<div class="field[^"]*" data-f="${id}"(?: hidden)?>[\\s\\S]*?<small class="f-err"(?: hidden)?>([^<]*)</small></div>`)) || [])[1] || '');
const inBox = (html, id) => { const m = html.match(new RegExp(`<input id="e-${id}" name="sxp_${id}"[^>]*>`)); return m ? unescape((m[0].match(/ value="([^"]*)"/) || [null, null])[1] ?? '(no value)') : '(no box)'; };
const formLine = (html, sheet) => unescape(((html.split(`id="sheet-${sheet}"`)[1] || '').match(/<small class="f-err" data-form-err(?: hidden)?>([^<]*)<\/small>/) || [])[1] || '');
const toast = html => unescape((html.match(/<div class="toast show" id="toast" role="status">([^<]*)<\/div>/) || [])[1] || '');
const NONCE = require('crypto').createHash('md5').update(`shim-nonce` + `sxp_account_${LEARNER}`).digest('hex');
const details = (name, phone, email, more = []) => ['user=learner', 'post=sxp_form:details', `post=sxp_account_nonce:${NONCE}`, `post=sxp_name:${name}`, `post=sxp_phone:${phone}`, `post=sxp_email:${email}`, ...more];
const password = (old, now, more = []) => ['user=learner', 'post=sxp_form:password', `post=sxp_account_nonce:${NONCE}`, `post=sxp_old:${old}`, `post=sxp_new:${now}`, ...more];
// the Current Password box of Edit Personal Details, which asks for the password when the email changes: shown or hidden
const pwBox = html => { const m = html.match(/<div class="field( bad)?" data-f="pw"( hidden)?><label for="e-pw">Current Password<\/label><input id="e-pw" name="sxp_pw" type="password" autocomplete="current-password"( aria-invalid="true")?><p class="f-hint">Only needed when you change your email\.<\/p>/); return m ? (m[2] ? 'hidden' : 'shown') : '(no box)'; };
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
expect(heads(v.html) === 'Profile Picture, Personal Details, Password, Edit Personal Details, Change Password, Profile Picture', `the headings: ${heads(v.html)}`);
expect(rows(v.html) === 'Full Name Thabo Nkosi; WhatsApp Number Not added yet; Email thabo@example.com; Password ••••••••••', `the rows with nothing known of the password: ${rows(v.html)}`);
expect(/<a class="backlink" href="\/dashboard\/"><svg[^>]*><path d="M15 6l-6 6 6 6"\/><\/svg>Back to Dashboard<\/a>/.test(v.html), 'Back to Dashboard');
// the mock's two tabs: Profile is open; what the Subscription tab holds is in billing-cases.js and compare-sub.js
expect(/role="tablist"/.test(v.html) && [...v.html.matchAll(/<button type="submit"(?: name="tab" value="subscription")? role="tab" data-tab="(\w+)" aria-selected="(true|false)">([^<]*)<\/button>/g)].map(x => `${x[1]} ${x[2]} ${x[3]}`).join() === 'profile true Profile,subscription false Subscription', `the tabs: ${(v.html.match(/<[^>]*role="tablist"[\s\S]{0,600}/) || [''])[0].replace(/\s+/g, ' ')}`);
expect(openSheet(v.html) === '', `a sheet is open as the page opens: "${openSheet(v.html)}"`);
expect([...v.html.matchAll(/<button class="btn btn-ghost" type="submit" form="acct-open" name="edit" value="(\w+)" data-edit="\1">([^<]*)<\/button>/g)].map(x => `${x[1]} ${x[2]}`).join() === 'picture Add Profile Picture,details Edit Personal Details,password Change Password', 'the three buttons that open the forms');
// the profile circle's menu: Account Settings leads here on every page, and Subscription to the page's second tab
for (const slug of ['account-settings', 'dashboard', 'help']) {
  const w = visit(['user=learner', `slug=${slug}`]);
  const items = [...w.html.matchAll(/<a role="menuitem"( href="([^"]*)")?( aria-disabled="true")?><svg[^>]*>[\s\S]*?<\/svg>([^<]*)<\/a>/g)].map(x => `${x[4]} ${x[2] || ''}${x[3] ? 'off' : ''}`);
  expect(items.slice(0, 2).join() === 'Account Settings /account-settings/,Subscription /account-settings/?tab=subscription', `the account menu on ${slug}: ${items}`);
}
// the frame: no menu link is marked, the styles and scripts are the page's, and it is not kept as a copy
const scripts = [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join();
expect(scripts === 'sxp-dash,sxp-account,sxp-sub', `the scripts: ${scripts}`);
expect(!/<a class="active"/.test(v.html), 'a menu link is marked as the open page');
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by a search engine');
// the sheets are printed after the phone's tab bar, outside the page
expect(v.html.indexOf('id="acct-bg"') > v.html.lastIndexOf('<nav class="tabbar"') && v.html.indexOf('</main>') < v.html.lastIndexOf('<nav class="tabbar"'), 'the sheets are not after the tab bar');
// a password is never printed, and the password form tells password managers whose it is
expect(inBox(v.html, 'old') === '(no value)' && inBox(v.html, 'new') === '(no value)' && /<input type="email" autocomplete="username" value="thabo@example.com" hidden>/.test(v.html), 'the password boxes');
expect(inBox(v.html, 'name') === 'Thabo Nkosi' && inBox(v.html, 'phone') === '' && inBox(v.html, 'email') === 'thabo@example.com', 'what the boxes of Edit Personal Details start with');
// the password a new email asks for: its box is there, hidden until the email changes (shown with JavaScript off), and never holds a value
expect(pwBox(v.html) === 'hidden' && inBox(v.html, 'pw') === '(no value)' && /<form class="sheet-form" method="post" action="\/account-settings\/" data-kept="thabo@example\.com" novalidate>/.test(v.html) && /<noscript><style>#sheet-details \.field\[data-f="pw"\]\{display:block\}<\/style><\/noscript>/.test(v.html), `the Current Password box: ${pwBox(v.html)}`);
// each form carries its one-time code, and no id is used twice on the page
expect((v.html.match(new RegExp(`<input type="hidden" name="sxp_account_nonce" value="${NONCE}">`, 'g')) || []).length === 3, 'each form does not carry the one-time code once');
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
for (const [ask, open] of [['details', 'details dimmed'], ['password', 'password dimmed'], ['picture', 'picture dimmed'], ['photo', ''], ['<script>', '']]) {
  v = visit(['user=learner', `get=edit:${ask}`]);
  expect(openSheet(v.html) === open, `with ?edit=${ask}: "${openSheet(v.html)}"`);
}
for (const [said, line] of [['details', 'Personal details saved.'], ['password', 'Password changed.'], ['picture', 'Profile picture saved.'], ['picture-removed', 'Profile picture removed.'], ['<b>hi</b>', '']]) {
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
// the box for the password: hidden when the form comes back with the email kept, shown when it comes back with a new one
v = visit(details('', '082 555 0101', 'THABO@example.com'));
expect(pwBox(v.html) === 'hidden' && lineUnder(v.html, 'pw') === '', `sent back with the email kept: ${pwBox(v.html)}`);
v = visit(details('', '082 555 0101', 'thabo.nkosi@example.org'));
expect(pwBox(v.html) === 'shown' && lineUnder(v.html, 'pw') === 'Enter your current password to change your email.' && lineUnder(v.html, 'name') === 'Enter your full name.', `sent back with a new email and no password: ${pwBox(v.html)}, "${lineUnder(v.html, 'pw')}"`);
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
// a new address needs the current password (owner, 11 Dec): without it, or with a wrong one, nothing is saved
v = visit(details('Thabo Nkosi', '082 555 0199', 'thabo.nkosi@example.org'));
expect(sentTo(v) === '' && openSheet(v.html) === 'details dimmed' && pwBox(v.html) === 'shown' && lineUnder(v.html, 'pw') === 'Enter your current password to change your email.' && inBox(v.html, 'email') === 'thabo.nkosi@example.org', `a new address without the password: sent to "${sentTo(v)}", "${lineUnder(v.html, 'pw')}"`);
v = visit(details('Thabo Nkosi', '082 555 0199', 'thabo.nkosi@example.org', ['post=sxp_pw:not-my-password']));
expect(sentTo(v) === '' && lineUnder(v.html, 'pw') === 'That password is not right. Please try again.' && !/not-my-password/.test(v.html) && inBox(v.html, 'pw') === '(no value)', `a new address with a wrong password: "${lineUnder(v.html, 'pw')}"`);
expect(person().user_email === 'thabo@example.com' && site().usermeta[LEARNER].sxp_phone === '082 555 0101' && !site().mail.length, `a refused new address saved something: ${person().user_email}, ${site().usermeta[LEARNER].sxp_phone}`);
// a new address: kept, WordPress tells the old one, and the new one logs in from then on
v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo.nkosi@example.org', ['post=sxp_pw:correct-horse']));
expect(sentTo(v) === '/account-settings/?saved=details' && person().user_email === 'thabo.nkosi@example.org' && mailTo('thabo@example.com', 'email was changed') === 1, `a new address: ${person().user_email}, the old address told ${mailTo('thabo@example.com', 'email was changed')} times`);
expect(sentTo(logIn('thabo.nkosi@example.org', 'correct-horse')) === '/dashboard/' && sentTo(logIn('thabo@example.com', 'correct-horse')) === '', 'logging in with the new address, and not the old one');

// wrong passwords sent for a new email count with Change Password's: after five, the password cannot be changed either
begin('a new email, five wrong passwords');
for (let i = 1; i <= 5; i++) visit(details('Thabo Nkosi', '082 555 0101', 'thabo.nkosi@example.org', [`post=sxp_pw:wrong-${i}`]));
v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo.nkosi@example.org', ['post=sxp_pw:correct-horse']));
expect(lineUnder(v.html, 'pw') === 'Too many tries. Please try again in an hour.' && person().user_email === 'thabo@example.com', `the right password after five wrong: "${lineUnder(v.html, 'pw')}"`);
v = visit(password('correct-horse', 'a-new-password'));
expect(lineUnder(v.html, 'old') === 'Too many tries. Please try again in an hour.' && person().user_pass === 'shim-hash:correct-horse', `Change Password after five wrong for a new email: "${lineUnder(v.html, 'old')}"`);
// the name and number still save: they need no password
v = visit(details('Thabo Nkosi', '082 555 0199', 'thabo@example.com'));
expect(sentTo(v) === '/account-settings/?saved=details' && site().usermeta[LEARNER].sxp_phone === '082 555 0199', `the number after five wrong passwords: "${sentTo(v)}"`);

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
// the same hour's limit stops the password a new email asks for
v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo.nkosi@example.org', ['post=sxp_pw:correct-horse']));
expect(lineUnder(v.html, 'pw') === 'Too many tries. Please try again in an hour.' && person().user_email === 'thabo@example.com', `a new email after five wrong passwords: "${lineUnder(v.html, 'pw')}"`);
// an hour later, it works: the password as typed, quotes and a backslash included, and WordPress tells the person
const site3 = site(); site3.transients = {}; fs.writeFileSync(db, JSON.stringify(site3));
const NEW = `It's a "new" one \\ 2027`;
v = visit(password('correct-horse', NEW, ['now=2027-02-10T08:05']));
expect(sentTo(v) === '/account-settings/?saved=password', `after changing: sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
expect(person().user_pass === 'shim-hash:' + NEW && mailTo('thabo@example.com', 'password was changed') === 1, `the new password as kept: ${person().user_pass}, told ${mailTo('thabo@example.com', 'password was changed')} times`);
v = visit(['user=learner', 'get=saved:password']);
expect(rows(v.html).endsWith('Password ••••••••••; Last Changed 10 February 2027') && toast(v.html) === 'Password changed.', `the page after changing: ${rows(v.html)} "${toast(v.html)}"`);
// the new password logs in, the old one no longer does
expect(sentTo(logIn('thabo@example.com', NEW)) === '/dashboard/' && sentTo(logIn('thabo@example.com', 'correct-horse')) === '', 'logging in with the new password, and not the old one');
// a new email takes the password as typed too, quotes and backslash included
v = visit(details('Thabo Nkosi', '082 555 0101', 'thabo.n@example.org', [`post=sxp_pw:${NEW}`]));
expect(sentTo(v) === '/account-settings/?saved=details' && person().user_email === 'thabo.n@example.org', `a new email with a password holding quotes: sent to "${sentTo(v)}", "${lineUnder(v.html, 'pw')}"`);
// a code from somewhere else is refused here too
v = visit(password(NEW, 'another-password').map(a => a.startsWith('post=sxp_account_nonce:') ? 'post=sxp_account_nonce:x' : a));
expect(formLine(v.html, 'password') === 'Something went wrong while sending the form. Please try again.' && person().user_pass === 'shim-hash:' + NEW, `a password form from somewhere else: "${formLine(v.html, 'password')}"`);

// ---------- the profile picture ----------
// Photos made here with PHP's own image library: a wide one with a red strip down the left, green across the middle
// and a blue strip down the right; a tall PNG, red at the top, green in the middle, blue at the foot. Cut to a square
// from the middle, each is green all over. And files that are not photos, or that would not fit in memory.
const pics = path.join(out, 'photos');
fs.mkdirSync(pics, { recursive: true });
const php = code => spawnSync('php', ['-r', code], { encoding: 'utf8' });
php(`$i=imagecreatetruecolor(600,400); imagefill($i,0,0,imagecolorallocate($i,0,160,0)); imagefilledrectangle($i,0,0,99,399,imagecolorallocate($i,220,0,0)); imagefilledrectangle($i,500,0,599,399,imagecolorallocate($i,0,0,220)); imagejpeg($i,'${pics}/wide.jpg',92);`);
php(`$i=imagecreatetruecolor(300,500); imagefill($i,0,0,imagecolorallocate($i,0,160,0)); imagefilledrectangle($i,0,0,299,99,imagecolorallocate($i,220,0,0)); imagefilledrectangle($i,0,400,299,499,imagecolorallocate($i,0,0,220)); imagepng($i,'${pics}/tall.png');`);
fs.writeFileSync(path.join(pics, 'page.jpg'), '<html><script>alert(1)</script></html>');
fs.writeFileSync(path.join(pics, 'broken.jpg'), Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('JFIF and nothing a picture needs')]));
// a PNG whose header says 10000 by 10000: 100 million dots, more than the site would try to open
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(10000, 0); ihdr.writeUInt32BE(10000, 4); ihdr[8] = 8; ihdr[9] = 2;
const crc = buf => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
fs.writeFileSync(path.join(pics, 'huge.png'), Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IEND', Buffer.alloc(0))]));
const picture = (file, more = []) => ['user=learner', 'post=sxp_form:picture', `post=sxp_account_nonce:${NONCE}`, `photo=sxp_picture:${file}:${path.join(pics, file)}`, ...more];
const removing = (more = []) => ['user=learner', 'post=sxp_form:picture', `post=sxp_account_nonce:${NONCE}`, 'post=sxp_remove:1', ...more];
// what a printed picture is: its size, and the colour at its middle and near two corners
function look(data) {
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(data || '')) return `(not a JPEG: ${(data || '').slice(0, 40)})`;
  const file = path.join(pics, `seen-${visits}.jpg`); fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  const r = php(`$i=imagecreatefromjpeg('${file}'); $w=imagesx($i); $h=imagesy($i); $c=function($x,$y)use($i){ $v=imagecolorat($i,$x,$y); $r=($v>>16)&255; $g=($v>>8)&255; $b=$v&255; return $g>120&&$r<70&&$b<70?'green':($r>150?'red':($b>150?'blue':"$r,$g,$b")); }; echo "{$w}x{$h} ".$c(intdiv($w,2),intdiv($h,2)).' '.$c(2,2).' '.$c($w-3,$h-3);`);
  return r.stdout.trim();
}
const avatar = html => { const m = html.match(/<button class="avatar( has-pic)?" type="button" aria-label="Account" aria-haspopup="true" aria-expanded="false"(?: style="background-image:url\(&quot;([^&"]*)&quot;\)")?>([^<]*)<\/button>/); return m ? (m[1] ? look(m[2]) : `initial ${m[3]}`) : '(no profile circle)'; };
const circles = html => [...html.matchAll(/<span class="pic( big)?"(?: style="background-image:url\('([^']*)'\)")? role="img" aria-label="([^"]*)">([^<]*)<\/span>/g)].map(x => `${x[1] ? 'big' : 'card'} ${x[3]} ${x[2] ? look(x[2]) : 'initial ' + x[4]}`);
const kept = () => { const d = path.join(path.dirname(db), 'uploads', 'sxp-pictures'); return fs.existsSync(d) ? fs.readdirSync(d).sort() : []; };
const picCard = html => ((html.match(/<div class="pic-row">[\s\S]*?<p>([^<]*)<\/p><\/div>\s*<div class="info-foot"><button[^>]*data-edit="picture">([^<]*)<\/button>/) || []).slice(1)).map(unescape).join(' | ');
const picSheet = html => { const b = html.split('id="sheet-picture"')[1] || ''; return [(b.match(/id="pic-choose">([^<]*)</) || [])[1], /id="pic-remove"/.test(b) ? 'Remove Picture' : 'no Remove', /<input type="file" id="pic-file" name="sxp_picture" accept="image\/\*" hidden>/.test(b) ? 'file box' : 'no file box', /enctype="multipart\/form-data"/.test(b) ? 'sends files' : 'sends no files'].join(', '); };

begin('the profile picture: none yet');
v = visit(['user=learner']);
expect(picCard(v.html) === 'No picture yet. Your initial shows in the top corner of your dashboard. | Add Profile Picture', `the card: ${picCard(v.html)}`);
expect(circles(v.html).join('; ') === 'card No profile picture yet initial T; big No profile picture yet initial T', `the circles: ${circles(v.html)}`);
expect(avatar(v.html) === 'initial T', `the profile circle: ${avatar(v.html)}`);
expect(picSheet(v.html) === 'Choose A Picture, no Remove, file box, sends files', `the sheet: ${picSheet(v.html)}`);
expect(/<p class="f-hint">A clear photo of your face works best\. It is cut to a square from the middle\.<\/p>/.test(v.html) && /<button class="btn btn-blue" type="submit" id="pic-save">Save Picture<\/button>/.test(v.html), 'the hint and Save Picture');

begin('the profile picture: saved');
v = visit(picture('wide.jpg'));
expect(sentTo(v) === '/account-settings/?saved=picture', `a photo is sent to "${sentTo(v) || formLine(v.html, 'picture')}"`);
const first = site().usermeta[LEARNER].sxp_picture || {};
expect(kept().length === 2 && kept().join() === [first.big.file, first.small.file].sort().join(), `kept: ${kept()} for ${JSON.stringify(first)}`);
// locked: nothing in the folder can be read as a picture, and the page never names the files or the folder
const plainly = kept().filter(f => { const b = fs.readFileSync(path.join(path.dirname(db), 'uploads', 'sxp-pictures', f)); return b.slice(0, 2).equals(Buffer.from([0xFF, 0xD8])) || b.includes('JFIF'); });
expect(!plainly.length, `files kept unlocked: ${plainly}`);
// turned the right way up once, from the photo; the big picture, then the small one made from it
const made = site().pictures || [];
expect(made.length === 3 && made[0].startsWith('turned the right way up: sent-sxp_picture-') && made.slice(1).join() === 'saved 320x320 image/jpeg,saved 144x144 image/jpeg', `what was made: ${made}`);
v = visit(['user=learner', 'get=saved:picture']);
expect(toast(v.html) === 'Profile picture saved.', `the line: ${toast(v.html)}`);
expect(picCard(v.html) === 'This picture shows in the top corner of your dashboard. | Change Profile Picture', `the card: ${picCard(v.html)}`);
expect(circles(v.html).join('; ') === 'card Your profile picture 320x320 green green green; big Your profile picture 320x320 green green green', `the circles: ${circles(v.html)}`);
expect(avatar(v.html) === '144x144 green green green', `the profile circle: ${avatar(v.html)}`);
expect(picSheet(v.html) === 'Choose Another Picture, Remove Picture, file box, sends files', `the sheet: ${picSheet(v.html)}`);
expect(!/sxp-pictures|\.bin\b|uploads/.test(v.html), 'the page names where the picture is kept');
// the profile circle on every page of the dashboard; never on someone else's
for (const slug of ['dashboard', 'my-courses', 'live-lessons', 'timetable', 'announcements', 'help']) {
  const w = visit(['user=learner', `slug=${slug}`]);
  expect(avatar(w.html) === '144x144 green green green', `the profile circle on ${slug}: ${avatar(w.html)}`);
  expect((w.html.match(/data:image\//g) || []).length === 1, `the picture is printed ${(w.html.match(/data:image\//g) || []).length} times on ${slug}`);
}
v = visit(['user=tutor', 'slug=dashboard']);
expect(!/data:image\//.test(v.html), "a tutor's page shows the learner's picture");
v = visit(['user=tutor']);
expect(avatar(v.html) === 'initial S' && picCard(v.html).startsWith('No picture yet.'), `a tutor's Account Settings: ${avatar(v.html)}, ${picCard(v.html)}`);

begin('the profile picture: changed and removed');
visit(picture('wide.jpg'));
const was = kept();
v = visit(picture('tall.png'));
expect(sentTo(v) === '/account-settings/?saved=picture', `a PNG is sent to "${sentTo(v) || formLine(v.html, 'picture')}"`);
expect(kept().length === 2 && !kept().some(f => was.includes(f)), `after a change the old files are gone: ${was} then ${kept()}`);
v = visit(['user=learner']);
// a photo smaller than the big size is not blown up
expect(circles(v.html)[0] === 'card Your profile picture 300x300 green green green' && avatar(v.html) === '144x144 green green green', `a tall PNG: ${circles(v.html)[0]}, ${avatar(v.html)}`);
v = visit(removing());
expect(sentTo(v) === '/account-settings/?saved=picture-removed', `Remove Picture is sent to "${sentTo(v) || formLine(v.html, 'picture')}"`);
expect(!kept().length && site().usermeta[LEARNER].sxp_picture === undefined, `after Remove Picture: ${kept()} ${JSON.stringify(site().usermeta[LEARNER].sxp_picture)}`);
v = visit(['user=learner', 'get=saved:picture-removed']);
expect(toast(v.html) === 'Profile picture removed.' && avatar(v.html) === 'initial T' && picSheet(v.html) === 'Choose A Picture, no Remove, file box, sends files', `after Remove Picture: ${toast(v.html)}, ${avatar(v.html)}, ${picSheet(v.html)}`);
// Remove Picture wins over a photo sent with it, and removing when there is nothing is fine
v = visit(removing([`photo=sxp_picture:wide.jpg:${path.join(pics, 'wide.jpg')}`]));
expect(sentTo(v) === '/account-settings/?saved=picture-removed' && !kept().length, `Remove Picture with a photo: ${sentTo(v)}, ${kept()}`);
// a deleted account takes its picture with it
visit(picture('wide.jpg'));
v = visit(['user=learner', 'ask=do_action:delete_user,21']);
expect(!kept().length && site().usermeta[LEARNER].sxp_picture === undefined, `after the account was deleted: ${kept()}`);
// the site's own choice of format (for example WebP) is set aside: the pictures are JPEGs
v = visit(picture('wide.jpg', ['format=webp']));
v = visit(['user=learner', 'slug=dashboard']);
expect(avatar(v.html) === '144x144 green green green', `with the site saving WebP: ${avatar(v.html)}`);

begin('the profile picture refuses');
visit(picture('wide.jpg'));
const keptBefore = kept().join();
const pictureBefore = JSON.stringify(site().usermeta[LEARNER].sxp_picture);
for (const [what, args, line] of [
  ['no photo', ['user=learner', 'post=sxp_form:picture', `post=sxp_account_nonce:${NONCE}`], 'Choose a picture first.'],
  ['a web page called a JPG', picture('page.jpg'), 'This picture could not be opened. Please try a JPG or PNG.'],
  ['a JPG that is broken', picture('broken.jpg'), 'This picture could not be opened. Please try a JPG or PNG.'],
  ['a picture too big to open', picture('huge.png'), 'This picture could not be opened. Please try a JPG or PNG.'],
  ['a PDF', ['user=learner', 'post=sxp_form:picture', `post=sxp_account_nonce:${NONCE}`, 'file=sxp_picture:photo.pdf'], 'This picture could not be opened. Please try a JPG or PNG.'],
  ['a photo over 8 MB', ['user=learner', 'post=sxp_form:picture', `post=sxp_account_nonce:${NONCE}`, 'file=sxp_picture:photo.jpg:9000000'], 'The file is too big. The limit is 8 MB.'],
  ['a picture the site cannot save', picture('wide.jpg', ['imagesave=down']), 'We could not save your changes just now. Please try again in a few minutes.'],
  ['a form from somewhere else', picture('wide.jpg').map(a => a.startsWith('post=sxp_account_nonce:') ? 'post=sxp_account_nonce:x' : a), 'Something went wrong while sending the form. Please try again.'],
  ['Remove Picture from somewhere else', removing().map(a => a.startsWith('post=sxp_account_nonce:') ? 'post=sxp_account_nonce:x' : a), 'Something went wrong while sending the form. Please try again.'],
]) {
  v = visit(args);
  expect(!sentTo(v) && openSheet(v.html) === 'picture dimmed' && formLine(v.html, 'picture') === line, `${what}: "${sentTo(v) || formLine(v.html, 'picture')}", open "${openSheet(v.html)}"`);
  // the picture already kept is still there, and still shown
  expect(kept().join() === keptBefore && JSON.stringify(site().usermeta[LEARNER].sxp_picture) === pictureBefore && circles(v.html)[1] === 'big Your profile picture 320x320 green green green', `${what} changed the kept picture: ${kept()} ${circles(v.html)[1]}`);
  expect(!fs.existsSync(path.join(path.dirname(db), 'tmp')) || !fs.readdirSync(path.join(path.dirname(db), 'tmp')).length, `${what} left a picture in the temporary folder`);
}

begin('the profile picture: twenty an hour');
for (let n = 1; n <= 20; n++) {
  v = visit(picture(n % 2 ? 'wide.jpg' : 'tall.png'));
  if (sentTo(v) !== '/account-settings/?saved=picture') { expect(false, `photo ${n} was refused: ${formLine(v.html, 'picture')}`); break; }
}
v = visit(picture('wide.jpg'));
expect(formLine(v.html, 'picture') === 'Too many tries. Please try again in an hour.' && kept().length === 2, `the 21st photo: "${sentTo(v) || formLine(v.html, 'picture')}", kept ${kept().length}`);
v = visit(removing());
expect(sentTo(v) === '/account-settings/?saved=picture-removed', 'Remove Picture still works once the limit is reached');

// ---------- the emails WordPress sends about an account, and every email's sender and reply address ----------
begin('the emails about an account');
const ask = more => { const v = visit(['user=learner', 'ask=sxp_fact:email', 'ask=sxp_fact:phone', ...more]); try { return JSON.parse(v.html.replace(/^JSON /, '')); } catch (e) { errors.push(`${story}: no answer: ${v.html.slice(0, 200)} ${v.log.slice(0, 200)}`); return [null, null, null]; } };
const replies = m => (m && m.headers || []).filter(h => /^reply-to:/i.test(String(h).trim()));
// WordPress's notice of a new password, in our words: no site admin address, and the help is our WhatsApp number
let [ours, phone, sent] = ask(['ask=shim_account_notice_for:password,Thabo,thabo@example.com']);
const forgot = (sent && sent.message.match(/: (\S*\/log-in\/\?step=forgot)$/m) || [])[1] || '(no link)';
expect(sent && sent.subject === 'Your ScienceXperts eTutoring password was changed' && sent.message === [
  'Hello Thabo,', '', 'The password for your ScienceXperts eTutoring account, thabo@example.com, was just changed.', '',
  'If you changed it, there is nothing more to do.', '', `If you did not, set a new password now with Forgot Password? on the Log In page: ${forgot}`,
  `Then WhatsApp us on ${phone} straight away, so we can check your account.`, '', 'ScienceXperts eTutoring'].join('\n'), `the password notice: ${JSON.stringify(sent)}`);
expect(sent && sent.to.join() === 'thabo@example.com' && sent.from === 'ScienceXperts eTutoring' && replies(sent).join() === `Reply-To: ScienceXperts eTutoring <${ours}>`, `the password notice's sender and reply address: ${JSON.stringify(sent)}`);
// WordPress's notice to the old address of a new email
[ours, phone, sent] = ask(['ask=shim_account_notice_for:email,Thabo,thabo.n@example.org']);
expect(sent && sent.subject === 'Your ScienceXperts eTutoring email was changed' && sent.to.join() === 'thabo@example.com' && sent.message === [
  'Hello Thabo,', '', 'The email for your ScienceXperts eTutoring account was changed from thabo@example.com to thabo.n@example.org. From now on you log in with the new email.', '',
  'If you changed it, there is nothing more to do.', '', `If you did not, WhatsApp us on ${phone} straight away, so we can put it back.`, '', 'ScienceXperts eTutoring'].join('\n'), `the email notice: ${JSON.stringify(sent)}`);
// a name typed with WordPress's fill-in words cannot make the notice print the site admin's address
[ours, phone, sent] = ask(['ask=shim_account_notice_for:password,Th###ADMIN_EMAIL###abo,thabo@example.com']);
expect(sent && sent.message.startsWith('Hello Th#ADMIN_EMAIL#abo,\n') && !/admin@example\.com|###/.test(sent.message), `a name with ###ADMIN_EMAIL###: ${sent && sent.message.split('\n')[0]}`);
[ours, phone, sent] = ask(['ask=shim_account_notice_for:email,Thabo,x###ADMIN_EMAIL###@example.org']);
expect(sent && !/admin@example\.com|###/.test(sent.message), `an email with ###ADMIN_EMAIL###: ${sent && sent.message.split('\n')[2]}`);
// no first name: the name shown
[ours, phone, sent] = ask(['ask=shim_account_notice_for:password,,thabo@example.com']);
expect(sent && /^Hello \S/.test(sent.message) && !/^Hello ,/.test(sent.message), `with no first name: ${sent && sent.message.split('\n')[0]}`);
// any other email (wp_mail() answers true, then the email as sent): from us, and a reply comes to our email on Contact Us
[ours, phone, , sent] = ask(['ask=wp_mail:thabo@example.com,A subject,Some words', 'ask=shim_last_mail']);
expect(sent && sent.from === 'ScienceXperts eTutoring' && replies(sent).join() === `Reply-To: ScienceXperts eTutoring <${ours}>` && /@/.test(ours), `an email to a learner: ${JSON.stringify(sent)}`);
// the notes to the staff address (the site's admin address until one is set in Registrations, Settings, which the
// site then keeps) are left as they are, whatever the capitals
for (const [to, more] of [['admin@example.com', []], ['office@example.com', ['bank']], ['Office@Example.com', []]]) {
  [ours, phone, , sent] = ask([...more, `ask=wp_mail:${to},A note for staff,Some words`, 'ask=shim_last_mail']);
  expect(sent && sent.from === 'ScienceXperts eTutoring' && !replies(sent).length, `a note to ${to} has a reply address: ${JSON.stringify(sent)}`);
}
// an email that already says where replies go keeps it (Contact Us: a reply goes to the person who wrote)
[ours, phone, , sent] = ask(['ask=wp_mail:thabo@example.com,A subject,Some words,Reply-To: parent@example.org', 'ask=shim_last_mail']);
expect(sent && replies(sent).join() === 'Reply-To: parent@example.org', `an email with its own reply address: ${JSON.stringify(sent && sent.headers)}`);

// ---------- the rest of the dashboard ----------
begin('the rest of the dashboard');
// Account Settings and its profile picture count as built, so Help now asks the mock's question about them
v = visit(['user=learner', 'ask=sxp_dash_is_built:account', 'ask=sxp_dash_is_built:picture']);
expect(v.html.trim() === 'JSON [true,true]', `Account Settings and the picture count as built: ${v.html.trim()}`);
v = visit(['user=learner', 'slug=help']);
expect(/How do I change my details or my password\?/.test(v.html), 'Help does not ask about Account Settings');

console.log(`account cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
