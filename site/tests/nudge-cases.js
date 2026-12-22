// The emails that keep people moving, story by story, checked with the WordPress stand-in (shim.php) and its
// stand-ins for Paystack and Tutor LMS. No browser is needed. Each story starts with a fresh site (its own db
// file) and plays visits and hourly runs one after the other, each at a moment the story sets.
// The stories: a family that registered and has no package is reminded twice and never a third time, in the
// daytime only; nobody is reminded while packages cannot be paid for, or when the learner has an account; a
// package left at Checkout is reminded of once; a paid package is never reminded; the family is told once when
// staff confirm a Proof of Payment; and "send the link again" on Checkout after the payment.
// (The helpers are the billing stories' own: billing-cases.js.)
// Usage: node site/tests/nudge-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '', clock = '';
const errors = [];
let story = '';
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const read = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const write = site => fs.writeFileSync(db, JSON.stringify(site));

// The year's courses in Tutor LMS, as Course Set-Up makes them: published, each with its key.
const COURSES = { 201: 'Mathematics', 202: 'Accounting', 203: 'Physical Sciences', 204: 'Life Sciences', 205: 'Geography', 206: 'Economics' };
// A fresh site: package payments switched on, the courses of CAPS Grade 11 there. `more` changes the settings.
function begin(name, settings = {}, courses = COURSES) {
  story = name; stories++; db = path.join(out, `site-${stories}.json`); clock = '';
  const site = { posts: {}, meta: {}, options: { sxp_settings: { bank: 'Example Bank', account_name: 'ScienceXperts eTutoring', account_number: '1234567890', branch_code: '250655', notify_email: 'office@example.com', packages_on: '1', ...settings } }, transients: {}, mail: [], http: [], cron: [], paid: {} };
  for (const [id, subject] of Object.entries(courses)) {
    site.posts[id] = { type: 'courses', status: 'publish', title: `CAPS Grade 11 ${subject}` };
    site.meta[id] = { _sxp_course_key: `caps-11-${subject.toLowerCase().replace(/ /g, '-')}` };
  }
  write(site);
}
const at = moment => { clock = moment; };
// One visit to a page, at the story's moment. Tutor LMS is on and a Paystack key is saved, unless `without` names them.
function visit(slug, args = [], without = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const all = [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...['tutor', 'key=test'].filter(a => !without.includes(a)), ...(clock ? [`now=${clock}`] : []), ...args];
  const run = spawnSync('php', all, { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: visit ${visits} (${slug} ${args.join(' ')}) gave a PHP notice or stopped (${run.stderr.trim().slice(0, 400)})`);
  return { html, log: run.stderr, site: read() };
}
// The hourly run of the monthly payments, at the story's moment.
const hourly = (args = []) => visit('help', ['cron=sxp_billing_run:0', ...args]);
// A function of the plugin, asked for its answer.
function ask(fn, args = [], more = []) { const v = visit('help', [`ask=${fn}:${args.join(',')}`, ...more]); try { return JSON.parse((v.html.match(/^JSON (.*)$/m) || [])[1])[0]; } catch (e) { return undefined; } }

const drawn = (age = 30) => { const t = Math.floor(Date.now() / 1000) - age; return `post=sxp_t:${t}.${crypto.createHash('md5').update('shim' + 'sxp-form-' + t).digest('hex')}`; };
const post = fields => Object.entries(fields).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = html => unescape(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
const records = (site, type) => Object.keys(site.posts).filter(id => site.posts[id].type === type).map(id => ({ id, status_of_record: site.posts[id].status, author: site.posts[id].author, parent: site.posts[id].parent, title: site.posts[id].title, ...Object.fromEntries(Object.entries(site.meta[id] || {}).map(([k, val]) => [k.replace('_sxp_', ''), val])) }));
const subs = site => records(site, 'sxp_sub');
const pays = site => records(site, 'sxp_payment');
const orders = site => records(site, 'sxp_order');
const enrolled = (site, learner) => records(site, 'tutor_enrolled').filter(e => e.author === learner && e.status_of_record === 'completed').map(e => COURSES[e.parent]).sort().join('|');
const mailsTo = (site, to) => site.mail.filter(m => m.to.includes(to));
const calls = (site, part) => site.http.filter(h => h.url.includes(part));
const person = (site, email) => { const id = Object.keys(site.users || {}).find(i => site.users[i].user_email === email); return id ? { id: +id, ...site.users[id] } : null; };
const sub = site => subs(site)[0] || {};
const pay = (site, what) => pays(site).filter(p => p.what === what).pop() || {};
const charges = site => calls(site, 'charge_authorization');
const started = site => calls(site, 'transaction/initialize');
const mails = (site, part) => site.mail.filter(m => m.subject.includes(part));
// The first email with these words in its subject (an empty one when there is none, so that a check fails instead of the run stopping).
const mail1 = (site, part) => mails(site, part)[0] || { to: '', subject: '', message: '' };
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
const has = (hay, needle, what) => expect(String(hay).includes(needle), `${what}: "${needle}" is not there`);
const hasNot = (hay, needle, what) => expect(!String(hay).includes(needle), `${what}: "${needle}" is there`);

// The two people of a family, as the stand-in numbers the accounts a first payment makes: the learner, then the parent.
const MOM = { as: 'made62', slug: 'subscription', args: [], home: '/subscription/', mark: '?' };
const KID = { as: 'made61', slug: 'account-settings', args: ['get=tab:subscription'], home: '/account-settings/?tab=subscription', mark: '&' };
// The Subscription page (a parent's) or the Subscription tab (a learner's), as that person sees it.
const page = (p, more = []) => visit(p.slug, [`user=${p.as}`, ...p.args, ...more]);
// A form on that page, sent as a browser sends it: with the code the page itself printed.
function act(p, form, fields = {}, more = []) {
  const code = (page(p).html.match(/name="sxp_sub_nonce" value="([^"]+)"/) || [])[1] || '';
  return visit(p.slug, [`user=${p.as}`, ...p.args, ...post({ sxp_form: form, sxp_sub_nonce: code, ...fields }), ...more]);
}
// Back from Paystack's page with a payment's number in the address.
const back = (p, id, more = []) => visit(p.slug, [`user=${p.as}`, ...p.args, `get=back:${id}`, ...more]);
// Is one of the page's sheets drawn open (as it is when a form comes back with something to fix or to agree to)?
const sheetOpen = (html, key) => new RegExp(`id="sub-sheet-${key}"[^>]*>`).test(html) && !new RegExp(`id="sub-sheet-${key}"[^>]* hidden>`).test(html);
const did = (p, word) => p.home + (word ? `${p.mark}did=${word}` : '');

const PARENT = { parent_name: 'Mpho Dlamini', parent_email: 'mpho@example.com' };
const LEARNER = { learner_first: 'Lerato', learner_last: 'Dlamini', learner_email: 'lerato@example.com' };
// Registers the learner (the fee by EFT, with a Proof of Payment), then saves the package order. Gives back the order.
function order(subjects = ['Mathematics', 'Accounting'], who = 'parent', people = {}, charge = 'own') {
  const P = { ...PARENT, ...people }, L = { ...LEARNER, ...people };
  visit('register', [...post({ sxp_form: 'register', learner_first: L.learner_first, learner_last: L.learner_last, learner_email: L.learner_email, learner_phone: '082 555 0101', parent_name: P.parent_name, parent_phone: '083 555 0102', parent_email: P.parent_email, terms: '1', paymethod: 'eft' }), drawn(), 'file=proof:pop.pdf']);
  const v = visit('choose-subjects', [...post({ sxp_form: 'choose', plan: `caps-${subjects.length}`, sxp_at: 'summary', sxp_go: 'checkout', who, ...(who === 'parent' ? { parent_name: P.parent_name, parent_email: P.parent_email } : {}), learner_first: L.learner_first, learner_last: L.learner_last, learner_email: L.learner_email, grade: '11', subjects, charge }), drawn()]);
  const o = orders(v.site).pop();
  expect(o && sentTo(v) === `/package-checkout/?o=${o.token}`, `the order was not saved (went to "${sentTo(v)}")`);
  return o;
}
// Pays an order's first month at Checkout: the button, Paystack's page, and back. Gives back the last visit.
function payFirst(o, args = []) {
  let v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), ...args]);
  expect(/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), `Pay with Paystack went to "${sentTo(v)}"`);
  v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', ...args]);
  return v;
}

// A family that has paid its first month: most stories start from here.
function family(name, when = '2027-01-20T10:00', subjects = ['Mathematics', 'Accounting'], who = 'parent', settings = {}) {
  begin(name, settings); at(when);
  const o = order(subjects, who);
  const v = payFirst(o);
  expect(sub(v.site).state === 'running', 'the first payment did not make a subscription');
  return o;
}

// Only the registration: the fee by EFT, with a Proof of Payment. Gives back the registration.
function register(people = {}) {
  const P = { ...PARENT, ...people }, L = { ...LEARNER, ...people };
  const v = visit('register', [...post({ sxp_form: 'register', learner_first: L.learner_first, learner_last: L.learner_last, learner_email: L.learner_email, learner_phone: '082 555 0101', parent_name: P.parent_name, parent_phone: '083 555 0102', parent_email: P.parent_email, terms: '1', paymethod: 'eft' }), drawn(), 'file=proof:pop.pdf']);
  const r = records(v.site, 'sxp_registration').pop();
  expect(r && r.status === 'proof_uploaded', 'the registration was not saved');
  return r || {};
}
const reg = site => records(site, 'sxp_registration')[0] || {};
// The hourly run of the reminders, at the story's moment.
const nudge = () => visit('help', ['cron=sxp_nudge_run:0']);
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
// Staff save a registration's box in WP Admin with a status chosen.
const saveBox = (id, status, who = 'staff') => visit('x', [`cron=save_post_sxp_registration:${id}`, `post=sxp_registration_nonce:${md5('sxp_registration_' + id)}`, `post=sxp_status:${status}`, `user=${who}`]);
const FIRST = 'Your next step: choose your 2027 package', LAST = 'A last reminder to choose your 2027 package', WAITING = 'Your ScienceXperts package is waiting for payment', CONFIRMED = 'Your registration fee is confirmed', ACCOUNT = 'Your ScienceXperts eTutoring account';
const reminders = site => site.mail.filter(m => [FIRST, LAST, WAITING].includes(m.subject)).map(m => m.subject);
const BOTH = ['mpho@example.com', 'lerato@example.com'];

// ---------- registered, and no package ----------
begin('registered and no package: two reminders, then none');
at('2027-01-20T10:00');
let r = register();
expect(/^\d{9,}$/.test(String(reg(read()).made_at)), 'the moment of registering was not noted');
at('2027-01-22T10:00'); let v = nudge();
same(reminders(v.site), [], 'two days on');
at('2027-01-23T20:00'); v = nudge();
same(reminders(v.site), [], 'three days on, in the evening');
at('2027-01-24T02:00'); v = nudge();
same(reminders(v.site), [], 'in the night');
at('2027-01-24T09:00'); v = nudge();
same(reminders(v.site), [FIRST], 'the next morning');
let m = mail1(v.site, FIRST);
same(m.to, BOTH, 'who the first reminder goes to');
for (const line of ['Hello Mpho Dlamini and Lerato,', 'Lerato Dlamini is registered for 2027 at ScienceXperts eTutoring, and no package has been paid for yet. Classes open as soon as the first month is paid.', 'Choose your package and subjects here, with the email you registered with:', '/packages/', 'If you have arranged this with us already, or would rather not be reminded, reply to this email and we will stop.', 'If you have a question, WhatsApp us on ', 'ScienceXperts eTutoring']) has(m.message, line, 'the first reminder');
hasNot(m.message, 'last reminder', 'the first reminder');
hasNot(m.message, 'package-checkout', 'the first reminder');
at('2027-01-24T10:00'); v = nudge();
at('2027-01-30T09:00'); v = nudge();
same(reminders(v.site), [FIRST], 'six days after the first');
at('2027-01-31T09:00'); v = nudge();
same(reminders(v.site), [FIRST, LAST], 'a week after the first');
m = mail1(v.site, LAST);
same(m.to, BOTH, 'who the last reminder goes to');
has(m.message, 'This is our last reminder.', 'the last reminder');
at('2027-02-07T09:00'); v = nudge();
at('2027-03-20T09:00'); v = nudge();
same([reminders(v.site).length, String(reg(v.site).nudged).split(':')[0]], [2, '2'], 'never a third');

// ---------- nobody is reminded while packages cannot be paid for ----------
begin('no reminders while package payments are switched off', { packages_on: '' });
at('2027-01-20T10:00'); register();
at('2027-01-25T09:00'); v = nudge();
same([reminders(v.site), String(reg(v.site).nudged || '')], [[], ''], 'switched off');
// Switched on later: the reminders start then.
let site = read(); site.options.sxp_settings.packages_on = '1'; write(site);
at('2027-01-26T09:00'); v = nudge();
same(reminders(v.site), [FIRST], 'switched on');

begin('no reminders when the learner has an account already');
at('2027-01-20T10:00'); register();
site = read(); site.users = { ...(site.users || {}), 90: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Dlamini', first_name: 'Lerato', last_name: 'Dlamini', roles: ['subscriber'], registered: '2027-01-21 09:00:00' } }; write(site);
at('2027-01-25T09:00'); v = nudge();
at('2027-02-05T09:00'); v = nudge();
same([reminders(v.site), reg(v.site).package], [[], 'account'], 'set up by hand');

begin('no reminders for a registration whose fee is not in');
at('2027-01-20T10:00'); register();
site = read(); site.meta[reg(site).id]._sxp_status = 'awaiting_payment'; write(site);
at('2027-01-25T09:00'); v = nudge();
same(reminders(v.site), [], 'the fee is not in');

begin('no reminders for a registration older than the window');
at('2027-01-20T10:00'); register();
site = read(); site.options.sxp_settings.packages_on = ''; write(site);
at('2027-01-25T09:00'); nudge();
site = read(); site.options.sxp_settings.packages_on = '1'; write(site);
at('2027-04-01T09:00'); v = nudge();
same(reminders(v.site), [], 'seventy days on');

// ---------- a package left at Checkout ----------
begin('a package left at Checkout is reminded of once');
at('2027-01-20T10:00');
let o = order();
at('2027-01-21T09:00'); v = nudge();
same(reminders(v.site), [], 'twenty-three hours on');
at('2027-01-21T11:00'); v = nudge();
same(reminders(v.site), [WAITING], 'a day on');
m = mail1(v.site, WAITING);
same(m.to, ['mpho@example.com'], 'who hears about the waiting package');
for (const line of ['Hello Mpho,', 'You chose a package for Lerato at ScienceXperts eTutoring and it has not been paid for yet:', 'Package: CAPS 2 Subjects, R500 per month', 'CAPS Grade 11: Mathematics and Accounting', 'Pay the first month here and the classes open at once:', `/package-checkout/?o=${o.token}`, 'To change the package or the subjects, press Back on that page.']) has(m.message, line, 'the waiting package');
at('2027-01-21T12:00'); v = nudge();
at('2027-01-23T12:00'); v = nudge();
same(reminders(v.site), [WAITING], 'three days after registering, two after the last reminder');
at('2027-01-24T12:00'); v = nudge();
same(reminders(v.site), [WAITING, FIRST], 'three days after the last reminder');
m = mail1(v.site, FIRST);
for (const line of ['The package you chose is saved. Pay for it here:', `/package-checkout/?o=${o.token}`]) has(m.message, line, 'the first reminder with a package saved');
hasNot(m.message, '/packages/', 'the first reminder with a package saved');
// Paid after the first reminder: nothing more is sent.
v = payFirst(o);
same([sub(v.site).state, reg(v.site).package], ['running', '1'], 'paid after the reminder');
at('2027-02-01T12:00'); v = nudge();
at('2027-02-10T12:00'); v = nudge();
same(reminders(v.site), [WAITING, FIRST], 'after paying');

begin('a paid package is never reminded');
at('2027-01-20T10:00');
o = order(); v = payFirst(o);
at('2027-01-21T11:00'); v = nudge();
at('2027-01-24T11:00'); v = nudge();
at('2027-02-02T11:00'); v = nudge();
same([reminders(v.site), reg(v.site).package, String(reg(v.site).nudged || '')], [[], '1', ''], 'a paid package');

begin('a learner who chose for themselves is reminded at their own address');
at('2027-01-20T10:00');
o = order(['Mathematics'], 'learner');
at('2027-01-21T11:00'); v = nudge();
m = mail1(v.site, WAITING);
same([m.to, m.message.split('\n')[0]], [['lerato@example.com'], 'Hello Lerato,'], 'the learner');
has(m.message, 'You chose a package at ScienceXperts eTutoring and it has not been paid for yet:', 'the learner');

// ---------- staff confirm a Proof of Payment ----------
begin('staff confirm a Proof of Payment: the family is told once');
at('2027-01-20T10:00'); r = register();
at('2027-01-21T09:30');
v = saveBox(r.id, 'confirmed', 'learner');
same([reg(v.site).status, mails(v.site, CONFIRMED).length], ['proof_uploaded', 0], 'a learner cannot confirm');
v = saveBox(r.id, 'confirmed');
same([reg(v.site).status, mails(v.site, CONFIRMED).length], ['confirmed', 1], 'confirmed by staff');
m = mail1(v.site, CONFIRMED);
same(m.to, BOTH, 'who is told');
for (const line of ['Hello Mpho Dlamini and Lerato,', 'We have checked your Proof of Payment against our account: Lerato Dlamini\'s registration fee for 2027 is confirmed. Thank you.', 'Next, choose your package: ', '/packages/', 'If you have a question, WhatsApp us on ']) has(m.message, line, 'the confirmation');
expect(/^\d{9,}$/.test(String(reg(v.site).confirm_told)), 'that the family was told is not noted');
v = saveBox(r.id, 'proof_uploaded'); v = saveBox(r.id, 'confirmed');
same(mails(v.site, CONFIRMED).length, 1, 'confirmed a second time');
// The reminders still go to a confirmed registration with no package.
at('2027-01-24T09:00'); v = nudge();
same(reminders(v.site), [FIRST], 'a confirmed registration is reminded');

begin('a fee paid online and then marked confirmed: no email');
at('2027-01-20T10:00'); r = register();
site = read(); site.meta[r.id]._sxp_status = 'paid'; write(site);
v = saveBox(r.id, 'confirmed');
same([reg(v.site).status, mails(v.site, CONFIRMED).length], ['confirmed', 0], 'paid online');

begin('confirmed with no proof sent: staff found the payment');
at('2027-01-20T10:00'); r = register();
site = read(); site.meta[r.id]._sxp_status = 'awaiting_payment'; write(site);
v = saveBox(r.id, 'confirmed');
m = mail1(v.site, CONFIRMED);
same([reg(v.site).status, mails(v.site, CONFIRMED).length], ['confirmed', 1], 'no proof sent');
has(m.message, "We have found your payment in our account: Lerato Dlamini's registration fee for 2027 is confirmed. Thank you.", 'no proof sent');
hasNot(m.message, 'Proof of Payment', 'no proof sent');

begin('confirmed after the package is paid: no line about choosing one');
at('2027-01-20T10:00'); o = order(); v = payFirst(o);
v = saveBox(reg(v.site).id, 'confirmed');
m = mail1(v.site, CONFIRMED);
same(mails(v.site, CONFIRMED).length, 1, 'confirmed with a package');
hasNot(m.message, 'choose your package', 'confirmed with a package');

// ---------- "send the link again" on Checkout ----------
begin('send the link again, after the payment');
at('2027-01-20T10:00'); o = order();
v = visit('package-checkout', [`get=o:${o.token}`]);
hasNot(v.html, 'send the link again', 'Checkout before paying');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'again' }), drawn()]);
same([sentTo(v), mails(v.site, ACCOUNT).length], [`/package-checkout/?o=${o.token}`, 0], 'asked before paying');
payFirst(o);
v = visit('package-checkout', [`get=o:${o.token}`]);
expect(/<form class="again" id="again" method="post" action="[^"]*\/package-checkout\/\?o=[A-Za-z0-9]+">\s*<input type="hidden" name="sxp_form" value="again">/.test(v.html), 'the paid page has no form to send the link again');
has(text(v.html), 'No email after a few minutes? Check your spam folder, or send the link again .', 'the paid page');
const before = mails(v.site, ACCOUNT).map(x => x.to.join());
same(before, ['lerato@example.com', 'mpho@example.com'], 'the first two emails with the link');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'again' })]);
same([sentTo(v), mails(v.site, ACCOUNT).length], [`/package-checkout/?o=${o.token}&again=unavailable`, 2], 'sent by something that is not the form');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'again' }), drawn()]);
same([sentTo(v), mails(v.site, ACCOUNT).map(x => x.to.join())], [`/package-checkout/?o=${o.token}&again=sent`, ['lerato@example.com', 'mpho@example.com', 'lerato@example.com', 'mpho@example.com']], 'sent again');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=again:sent']);
has(text(v.html), 'We have sent the link again. It can take a few minutes to arrive.', 'the page afterwards');
hasNot(v.html, 'name="sxp_form" value="again"', 'the page afterwards');
for (const address of BOTH) hasNot(text(v.html), address, 'the page afterwards never shows an address');
for (let i = 0; i < 4; i++) v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'again' }), drawn()]);
same([sentTo(v), mails(v.site, ACCOUNT).length], [`/package-checkout/?o=${o.token}&again=sent`, 12], 'five times');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'again' }), drawn()]);
same([sentTo(v), mails(v.site, ACCOUNT).length], [`/package-checkout/?o=${o.token}&again=wait`, 12], 'a sixth time');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=again:wait']).html), 'We have sent the link a few times already. Check your spam folder, or WhatsApp us on ', 'the page after too many');
hasNot(text(visit('package-checkout', [`get=o:${o.token}`, 'get=again:made-up']).html), 'We have sent', 'a made-up word in the address');

// No email carries a card code, a password, or anything about another family.
for (let n = 1; n <= stories; n++) {
  for (const mail of JSON.parse(fs.readFileSync(path.join(out, `site-${n}.json`), 'utf8')).mail) {
    if (/AUTH_|sk_test|sk_live/.test(mail.message)) errors.push(`site ${n}: an email carries a secret ("${mail.subject}")`);
  }
}

console.log(`nudge cases: ${stories} stories, ${visits} visits`);
console.log(`errors ${JSON.stringify(errors, null, 1)}`);
