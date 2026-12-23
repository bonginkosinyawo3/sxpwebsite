// What the site does with a package's money, story by story, checked with the WordPress stand-in (shim.php) and its
// stand-ins for Paystack and Tutor LMS. No browser is needed. Each story starts with a fresh site (its own db
// file) and plays visits and hourly runs one after the other, each at a moment the story sets.
// The stories: the first payment at Checkout and what follows from it (accounts, the subscription, the classes,
// the emails), the monthly payments, a payment that fails and the days of grace, classes closing and a late
// payment, cancelling and resuming, changing the package with and without a once-off payment, a new card, a
// payment made twice, the end of the year, who may do what, and a chosen charge day (the first payment in full,
// the second for the days up to the chosen day: paid, failed, paid late, changed, cancelled).
// Usage: node site/tests/billing-cases.js <theme folder> <folder for the output>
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
// The welcome email after a first payment (inc/billing-mail.php): sent with a design and a plain text copy that says
// the same, with one highlighted box at most, and nothing private in either. Gives the email, its words in 'alt'.
function welcome(site, why, highlighted = true) {
  const m = mail1(site, 'You are enrolled'), html = m.message || '', alt = m.alt || '';
  const words = x => x.replace(/[^A-Za-z0-9]+/g, ' ').trim();
  const shown = words(text(html));
  expect(/^<!doctype html>/.test(html) && (m.headers || []).includes('Content-Type: text/html; charset=UTF-8'), `${why}: the welcome email is not sent with its design`);
  expect(alt.startsWith('Hello ') && !/<[a-z!\/]/i.test(alt), `${why}: the welcome email has no plain text copy`);
  for (const line of alt.split('\n').map(l => l.trim()).filter(Boolean)) {
    const link = line.match(/^([A-Z][A-Za-z ]+): (\/\S*|https?:\/\/\S+)$/);
    const day = line.match(/^Your charge day is the (\d+(?:st|nd|rd|th)) of each month\.$/); // in the design: the day, large, in the highlighted box
    if (day) expect(html.includes(`>The ${day[1]} Of Each Month</div>`) && html.includes('>Your charge day</div>'), `${why}: the design does not show the charge day, the ${day[1]}`);
    else if (link) expect(new RegExp(`<a href="${link[2].replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')}"[^>]*>${link[1]}</a>`).test(html), `${why}: the design has no "${link[1]}" link to ${link[2]}`);
    else expect(shown.includes(words(line)), `${why}: the design does not say "${line}"`);
  }
  for (const title of ['Welcome To ScienceXperts eTutoring', 'Your Package', 'Getting Started', 'What You Can Change', 'Cancelling, In Short'])
    expect(html.includes(`>${title}</h`), `${why}: the design has no heading "${title}"`);
  same([(html.match(/linear-gradient/g) || []).length, alt.includes('You Are Charged When You Get Paid'), alt.includes('If A Payment Does Not Go Through')], highlighted ? [1, true, true] : [0, false, false], `${why}: the highlighted box about the charge day`);
  expect(!/1234567890|250655|Example Bank|AUTH_|sxp_t|[·•]|border-radius:(999|50%)|<script|<link|@import|url\(/.test(html + alt), `${why}: the welcome email carries something it must not`);
  expect((html.match(/<img /g) || []).length <= 1 && !/<img (?![^>]*alt="ScienceXperts eTutoring")/.test(html), `${why}: the welcome email has a picture other than our logo`);
  return m;
}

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

// ---------- the first payment ----------
begin('the first payment, by a parent');
at('2027-01-20T10:00');
let o = order();
let v = visit('package-checkout', [`get=o:${o.token}`]);
has(text(v.html), 'The next payment is taken from the same card on 20 February 2027, and then on the 20th of each month.', 'Checkout before paying');
expect(/<form[^>]*id="pay-form"[^>]*method="post"|<form[^>]*method="post"[^>]*id="pay-form"/.test(v.html) && /<button[^>]*id="pay"(?![^>]*disabled)/.test(v.html), 'Checkout has no working Pay button');
same(pays(v.site).length, 0, 'payments before Pay is pressed');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
expect(/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), `Pay with Paystack went to "${sentTo(v)}"`);
let call = started(v.site).pop();
same([call.key, call.body.email, call.body.amount, call.body.currency, call.body.channels, call.body.callback_url.endsWith(`/package-checkout/?o=${o.token}&back=1`), call.body.metadata.paying_for], ['sent', 'mpho@example.com', 50000, 'ZAR', ['card'], true, '2027 package: CAPS 2 Subjects'], 'what Paystack was asked for');
expect(/^sxp-pay-\d+-[A-Za-z0-9]{12}$/.test(call.body.reference), `the reference "${call.body.reference}"`);
same(v.site.cron.filter(c => c.hook === 'sxp_recheck_payment').length, 1, 'the later check of the payment');
same([subs(v.site).length, Object.keys(v.site.users || {}).length], [0, 0], 'nothing is made before the money is in');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1']);
same(sentTo(v), `/package-checkout/?o=${o.token}`, 'back from Paystack');
let s = sub(v.site), p = pays(v.site)[0];
same([s.state, s.day, s.next, s.paid_until, s.paid_level, s.price, s.subjects, s.year, s.curric, s.grade, s.cancelled, s.ended], ['running', '20', '2027-02-20', '2027-02-19', '500', '500', 'Mathematics|Accounting', '2027', 'caps', '11', '', ''], 'the subscription');
same([s.card_brand, s.card_last4, s.card_exp, s.card_email], ['visa', '4521', '2028-09', 'mpho@example.com'], 'the saved card');
expect(s.auth && !JSON.stringify([subs(v.site), pays(v.site), v.site.mail]).includes('AUTH_shim'), 'the card code is kept in the open somewhere');
same([p.status, p.what, p.period, p.due, p.paid_at, p.card, p.applied, p.watch, p.open, p.kind, p.cents, p.sub], ['paid', 'January 2027', '2027-01-20', '2027-01-20', '2027-01-20 10:00', 'Visa ending 4521', '1', '0', '', 'month', '50000', String(s.id)], 'the payment');
const kid = person(v.site, 'lerato@example.com'), mom = person(v.site, 'mpho@example.com');
same([kid && kid.id, mom && mom.id, kid && kid.display_name, mom && mom.display_name, kid && kid.roles.join(), mom && mom.roles.join()], [61, 62, 'Lerato Dlamini', 'Mpho Dlamini', 'subscriber', 'sxp_parent'], 'the accounts');
same([s.learner, s.holder, String((v.site.usermeta[62] || {}).sxp_parent_of)], ['61', '62', '61'], 'who the subscription is for');
same(enrolled(v.site, 61), 'Accounting|Mathematics', 'classes');
same(orders(v.site).pop().status, 'paid', 'the order');
same([mails(v.site, 'You are enrolled: CAPS 2 Subjects at ScienceXperts eTutoring').map(m => m.to).join(), mails(v.site, 'New package: Lerato Dlamini, CAPS 2 Subjects').map(m => m.to).join()], ['mpho@example.com', 'office@example.com'], 'the emails about the package');
let m = welcome(v.site, 'the email to the account holder').alt;
for (const line of ['Hello Mpho,', 'Thank you. We received R500 for Lerato\'s package, and Lerato is enrolled.', 'Welcome to ScienceXperts eTutoring. We are glad to have you and Lerato with us for 2027.', 'This email explains how your payments work, step by step. It is worth keeping.', 'CAPS 2 Subjects, R500 per month', 'CAPS Grade 11 Mathematics and Accounting', 'Paid on 20 January 2027, Visa ending 4521.', `Your receipt reference is SXP-2701-${String(p.id).padStart(4, '0')}.`,
  'We have sent you and Lerato each a separate email with a link to choose a password.', "Lerato's live lessons, recordings and resources are in the dashboard, and you can follow them from yours.", 'Log In: /log-in/',
  'Families are paid on different days of the month, so we let you choose when your payment is taken. You chose the day you bought your package, so we charge you on the 20th of each month.', 'If another day lines up better with when you get paid, WhatsApp us on 063 881 8244 and we will move it to the 16th, the 26th or the 1st.',
  '1. Paid on 20 January 2027: R500', 'It covers a month of classes, 20 January to 19 February 2027.', '2. 20 February 2027, and then the 20th of each month: R500', 'Each payment covers the month of classes that starts on that day. The last payment of the year is in November.', 'Every payment is taken from the same card, the Visa ending 4521, and we email you a receipt each time.',
  'We email you, and we try the card again 2 days and 5 days later. You can also pay straight away with Retry Payment under Subscription.', "Lerato's classes stay open for 7 days from the day the payment was due, so there is time to sort it out.", 'A payment still unpaid at the end of the day it was due carries a once-off late payment fee of R60.',
  'Your Charge Day. WhatsApp us at least 5 days before your next payment and we move it to another pay day. If that leaves a few days in between, you pay for just those days, once. It can be moved once every 3 months.', 'Open Subscription: /subscription/',
  'You can cancel at any time under Subscription in your dashboard. There is no cancellation fee.', 'Once you cancel, no more payments are taken. Lerato keeps access to classes and recordings until the end of the days already paid for, and you can resume later.',
  'You have 7 days to change your mind and get your money back in full, as long as Lerato has not attended a live lesson or watched a recording. To use this, WhatsApp us on 063 881 8244 within those 7 days.', 'Cancellation Policy: /cancellation-policy/', 'Refund Policy: /refund-policy/', 'If you have a question, WhatsApp us on 063 881 8244.'])
  has(m, line, 'the email to the account holder');
hasNot(m, 'No day is paid for twice.', 'the email to the account holder');
same(mails(v.site, 'Your ScienceXperts eTutoring account').flatMap(x => x.to).sort(), ['lerato@example.com', 'mpho@example.com'], 'the emails to choose a password');
// Back again, Pay again, the page again: nothing is made or asked for twice.
const before = JSON.stringify([subs(v.site), pays(v.site), v.site.mail.length, started(v.site).length]);
visit('package-checkout', [`get=o:${o.token}`, 'get=back:1']);
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same(sentTo(v), `/package-checkout/?o=${o.token}`, 'Pay pressed after it was paid');
v = visit('package-checkout', [`get=o:${o.token}`]);
same(JSON.stringify([subs(v.site), pays(v.site), v.site.mail.length, started(v.site).length]), before, 'after coming back a second time');
has(text(v.html), 'Payment successful You\'re enrolled.', 'Checkout once it is paid');
// What the two of them see: the parent manages it on the Subscription page, the learner reads it in Account Settings.
v = page(MOM);
let t = text(v.html);
for (const line of ['Package CAPS 2 Subjects R500 per month Active', 'For Lerato Dlamini , CAPS Grade 11', '6 live lessons a week', 'Next payment R500 on 20 February 2027', 'Change Package Cancel Subscription', 'Payment Method Visa ending 4521 Paid on the 20th of each month Edit', 'Payments January 2027 Paid on 20 January 2027 R500 Paid Receipt'])
  has(t, line, 'the parent\'s Subscription page');
v = page(KID);
t = text(v.html);
for (const line of ['Profile Subscription', 'Managed by Mpho Dlamini , the account holder', 'Only the account holder can change the package or cancel.', 'Payment Method Visa ending 4521 Paid on the 20th of each month Edit'])
  has(t, line, 'the learner\'s Subscription tab');
hasNot(t, 'Cancel Subscription', 'the learner\'s Subscription tab');
// A learner who opens the parent's page is taken to their own tab; the parent's Account Settings has no tab.
same(sentTo(visit('subscription', ['user=made61'])), '/account-settings/?tab=subscription', 'the learner on the Subscription page');
hasNot(visit('account-settings', ['user=made62']).html, 'data-panel="subscription"', 'the parent\'s Account Settings');


begin('the first payment, by a learner who filled in the form themselves');
at('2027-03-03T16:45');
o = order(['Life Sciences'], 'learner');
v = payFirst(o);
s = sub(v.site);
// the parent named on the registration gets an account as well, linked to the learner; the package stays the learner's
// (owner, 22 Dec: close the gaps; we added the parent by hand before)
same([Object.keys(v.site.users).length, s.learner, s.holder, s.price, s.day, s.next, s.card_email, started(v.site)[0].body.email], [2, '61', '61', '300', '3', '2027-04-03', 'lerato@example.com', 'lerato@example.com'], 'a learner\'s own package');
same([v.site.users[62].user_email, v.site.users[62].roles.join(), v.site.users[62].first_name, v.site.users[62].last_name, String((v.site.usermeta[62] || {}).sxp_parent_of)], ['mpho@example.com', 'sxp_parent', 'Mpho', 'Dlamini', '61'], 'the parent\'s account made with a learner\'s own package');
same([mails(v.site, 'You are enrolled: CAPS 1 Subject at').flatMap(x => x.to).join(), mails(v.site, 'Your ScienceXperts eTutoring account').flatMap(x => x.to).join()], ['lerato@example.com', 'lerato@example.com,mpho@example.com'], 'the learner\'s emails');
m = welcome(v.site, 'the email to a learner who pays').alt;
for (const line of ['Hello Lerato,', 'We received R300 for your package, and you are enrolled.', 'We are glad to have you with us for 2027.', 'We have sent you a separate email with a link to choose your password. Your parent has an account too, to follow your progress: we have sent them an email with a link to choose a password.', 'Your live lessons, recordings and resources are in your dashboard.', 'Your classes stay open for 7 days from the day the payment was due', 'You keep access to classes and recordings until the end of the days already paid for', 'as long as you have not attended a live lesson or watched a recording.'])
  has(m, line, 'the email to a learner who pays');
t = text(page(KID).html);
for (const line of ['Package CAPS 1 Subject R300 per month Active', 'Change Package Cancel Subscription', 'Next payment R300 on 3 April 2027'])
  has(t, line, 'the tab of a learner who pays');
hasNot(t, 'Managed by', 'the tab of a learner who pays');

// when the parent's account is not made with a learner's own package: the email is an account that is not a
// parent's, or it is the parent of another learner. (Register does not take one email for both, so the two
// emails are never one.) And a parent's account with no learner
// yet is linked, not made again.
for (const [why, people, before, want] of [
  ['the parent\'s email is a staff account', { parent_email: 'owner@example.com' }, null, { users: 1, linked: [] }],
  ['the parent\'s email is the parent of another learner', { parent_email: 'nomsa@example.com' }, 21, { users: 1, linked: ['41:21'] }],
  ['the parent\'s email is a parent\'s account with no learner yet', { parent_email: 'nomsa@example.com' }, null, { users: 1, linked: ['41:61'] }],
]) {
  begin(`a learner's own package: ${why}`);
  at('2027-03-03T16:45');
  if (before) { const site = JSON.parse(fs.readFileSync(db, 'utf8')); site.usermeta = { ...(site.usermeta || {}), 41: { sxp_parent_of: before } }; fs.writeFileSync(db, JSON.stringify(site)); }
  o = order(['Life Sciences'], 'learner', people);
  v = payFirst(o);
  s = sub(v.site);
  const linked = Object.entries(v.site.usermeta || {}).filter(([, m2]) => m2 && m2.sxp_parent_of).map(([id, m2]) => `${id}:${m2.sxp_parent_of}`);
  same([Object.keys(v.site.users).length, s && s.learner, s && s.holder, linked, mails(v.site, 'Your ScienceXperts eTutoring account').flatMap(x => x.to).join()], [want.users, '61', '61', want.linked, 'lerato@example.com'], why);
  hasNot(mail1(v.site, 'You are enrolled').alt, 'Your parent has an account too', why);
}

begin('paying in December for lessons that start in January', { first_day: '2027-01-18' });
at('2026-12-20T09:00');
o = order();
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), 'Lessons start on 18 January 2027, and this payment covers the first month from that day. The next payment is taken from the same card on 18 February 2027, and then on the 18th of each month.', 'Checkout before lessons start');
v = payFirst(o);
s = sub(v.site); p = pays(v.site)[0];
same([s.day, s.next, s.paid_until, p.what, p.period, p.due, p.paid_at], ['18', '2027-02-18', '2027-02-17', 'January 2027', '2027-01-18', '2026-12-20', '2026-12-20 09:00'], 'a package paid before lessons start');
m = welcome(v.site, 'the email before lessons start').alt;
for (const line of ['Lessons start on 18 January 2027. It covers a month of classes, 18 January to 17 February 2027.', '2. 18 February 2027, and then the 18th of each month: R500', 'so we charge you on the 18th of each month.'])
  has(m, line, 'the email before lessons start');
same(enrolled(v.site, 61), 'Accounting|Mathematics', 'classes before lessons start');
for (const day of ['2027-01-18T08:00', '2027-01-20T08:00', '2027-02-17T23:10']) { at(day); v = hourly(); }
same(charges(v.site).length, 0, 'card charges before the first billing date');
at('2027-02-18T00:10'); v = hourly();
same([charges(v.site).length, sub(v.site).next, pay(v.site, 'February 2027').status], [1, '2027-03-18', 'paid'], 'the first monthly payment after a December sign-up');

// ---------- what Checkout refuses ----------
begin('Checkout while package payments are switched off', { packages_on: '0' });
at('2027-01-20T10:00');
o = order();
v = visit('package-checkout', [`get=o:${o.token}`]);
has(text(v.html), 'Online payment for packages is not switched on yet. Your choice is saved.', 'Checkout with payments off');
expect(/<button[^>]*id="pay"[^>]*disabled/.test(v.html), 'the Pay button is not disabled while payments are off');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same([sentTo(v), v.site.http.length, pays(v.site).length], [`/package-checkout/?o=${o.token}&pay=unavailable`, 0, 0], 'Pay with payments off');

begin('Checkout with no Paystack key, a form sent by a robot, and Paystack out of reach');
at('2027-01-20T10:00');
o = order();
let site = read(); const key = site.options.sxp_paystack_secret; delete site.options.sxp_paystack_secret; write(site);
has(text(visit('package-checkout', [`get=o:${o.token}`], ['key=test']).html), 'Online payment for packages is not switched on yet.', 'Checkout with no key');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()], ['key=test']);
same([sentTo(v), v.site.http.length], [`/package-checkout/?o=${o.token}&pay=unavailable`, 0], 'Pay with no key');
expect(!!key, 'the story had no key to begin with');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(0)]);
same([sentTo(v), v.site.http.length], [`/package-checkout/?o=${o.token}&pay=unavailable`, 0], 'Pay sent the moment the page was drawn');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay', sxp_extra: 'x' }), drawn()]);
same([sentTo(v), v.site.http.length], [`/package-checkout/?o=${o.token}&pay=unavailable`, 0], 'Pay with the hidden box filled in');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=down']);
same([sentTo(v), pays(v.site)[0].open, pays(v.site)[0].watch, pays(v.site)[0].status], [`/package-checkout/?o=${o.token}&pay=unavailable`, '', '0', 'failed'], 'Pay while Paystack is out of reach');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=pay:unavailable']).html), 'We could not start the payment just now. Please try again in a few minutes.', 'Checkout after Paystack was out of reach');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=evil']);
same(sentTo(v), `/package-checkout/?o=${o.token}&pay=unavailable`, 'a payment page that is not Paystack\'s');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=refused']);
same(sentTo(v), `/package-checkout/?o=${o.token}&pay=unavailable`, 'Paystack refusing the key');
same([subs(v.site).length, pays(v.site).length, Object.keys(v.site.users || {}).length], [0, 1, 0], 'after the refusals');

begin('a payment that was left, one that failed, and one still being confirmed');
at('2027-01-20T10:00');
o = order();
visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', 'paystack=abandoned']);
same([sentTo(v), subs(v.site).length, orders(v.site).pop().status], [`/package-checkout/?o=${o.token}&pay=failed`, 0, 'awaiting_payment'], 'back without paying');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=pay:failed']).html), 'The payment did not go through. Please try again.', 'Checkout after a payment that failed');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', 'paystack=ongoing']);
same([sentTo(v), subs(v.site).length], [`/package-checkout/?o=${o.token}&pay=checking`, 0], 'back while the bank is busy');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=pay:checking']).html), 'We are still waiting for Paystack to confirm the payment. If you have paid, you do not need to pay again', 'Checkout while a payment is being confirmed');
// Pay pressed again while the bank is busy: nobody is sent to pay twice.
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=ongoing']);
same([sentTo(v), started(v.site).length], [`/package-checkout/?o=${o.token}&pay=checking`, 1], 'Pay while a payment is being confirmed');
// The person never comes back: the check a quarter of an hour later picks the payment up.
p = pays(v.site)[0];
at('2027-01-20T10:20');
v = visit('help', [`cron=sxp_recheck_payment:${p.id}`]);
s = sub(v.site);
same([subs(v.site).length, s && s.state, pays(v.site)[0].status, pays(v.site)[0].paid_at, mails(v.site, 'You are enrolled').length, enrolled(v.site, 61)], [1, 'running', 'paid', '2027-01-20 10:20', 1, 'Accounting|Mathematics'], 'a payment picked up without the person');

begin('the same first payment made twice');
at('2027-01-20T10:00');
o = order();
visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=abandoned']);
const refs = started(v.site).map(c => c.body.reference);
expect(refs.length === 2 && refs[0] !== refs[1] && /^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), 'a second try on Paystack\'s page was not started');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1']);
p = pays(v.site)[0];
same([subs(v.site).length, pays(v.site).length, p.status, p.reference, p.extra, p.open, mails(v.site, 'Refund needed: January 2027').length], [1, 1, 'paid', refs[1], refs[0], '', 1], 'both tries paid');
m = mails(v.site, 'Refund needed')[0];
same([m.to].flat().join(), 'office@example.com', 'who is told to refund');
for (const line of ['Learner: Lerato Dlamini', 'What: January 2027, R500', `Paystack reference to refund: ${refs[0]}`, `Why: the same payment was already paid under reference ${refs[1]}.`])
  has(m.message, line, 'the refund email');
visit('package-checkout', [`get=o:${o.token}`, 'get=back:1']);
at('2027-01-20T11:00'); v = hourly();
same([mails(v.site, 'Refund needed').length, mails(v.site, 'You are enrolled').length, subs(v.site).length], [1, 1, 1], 'after the second payment was seen once');

begin('a package paid for while the learner\'s account could not be made');
at('2027-01-20T10:00');
o = order();
visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', 'users=down']);
p = pays(v.site)[0];
same([sentTo(v), p.status, p.applied, p.watch, subs(v.site).length, mails(v.site, 'Package paid but not set up: Lerato Dlamini').length], [`/package-checkout/?o=${o.token}`, 'paid', '0', '1', 0, 1], 'paid, not set up');
v = visit('package-checkout', [`get=o:${o.token}`, 'users=down']);
has(text(v.html), 'We have your payment and are setting up your package. We will email you as soon as it is ready.', 'Checkout while a paid package is being set up');
expect(!/<button[^>]*id="pay"(?![^>]*disabled)/.test(v.html), 'the Pay button works while a paid package is being set up');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'users=down']);
same([sentTo(v), started(v.site).length], [`/package-checkout/?o=${o.token}`, 1], 'Pay pressed while a paid package is being set up');
at('2027-01-20T11:00'); v = hourly(['users=down']);
same([mails(v.site, 'Package paid but not set up').length, subs(v.site).length], [1, 0], 'the hourly run while the account still cannot be made');
at('2027-01-20T12:00'); v = hourly();
s = sub(v.site); p = pays(v.site)[0];
same([subs(v.site).length, s && s.card_last4, s && s.next, p.applied, p.watch, p.what, mails(v.site, 'You are enrolled').length, enrolled(v.site, 61)], [1, '4521', '2027-02-20', '1', '0', 'January 2027', 1, 'Accounting|Mathematics'], 'the hourly run finishes the set-up');

// ---------- the months that follow ----------
family('a year of monthly payments');
at('2027-02-19T23:40'); v = hourly();
same(charges(v.site).length, 0, 'card charges the day before the billing date');
at('2027-02-20T00:40'); v = hourly();
call = charges(v.site)[0];
p = pay(v.site, 'February 2027'); s = sub(v.site);
same([charges(v.site).length, call.key, call.body.email, call.body.amount, call.body.currency, call.body.authorization_code, call.body.reference, call.body.metadata.paying_for], [1, 'sent', 'mpho@example.com', 50000, 'ZAR', 'AUTH_shim4521', `sxp-pay-${p.id}-a1`, 'February 2027'], 'the charge to the saved card');
same([p.status, p.period, p.due, p.paid_at, p.card, p.reference, p.applied, p.watch, p.open, s.next, s.paid_until, s.day, s.billed.split('@')[0]], ['paid', '2027-02-20', '2027-02-20', '2027-02-20 00:40', 'Visa ending 4521', `sxp-pay-${p.id}-a1`, '1', '0', '', '2027-03-20', '2027-03-19', '20', '2027-02-20'], 'February\'s payment');
m = mails(v.site, 'Receipt: February 2027, ScienceXperts eTutoring');
same([m.length, m[0] && [m[0].to].flat().join()], [1, 'mpho@example.com'], 'February\'s receipt');
for (const line of ['Hello Mpho,', 'We received R500 for Lerato\'s package on 20 February 2027, from your Visa ending 4521.', 'For: February 2027, CAPS 2 Subjects', `Receipt reference: SXP-2702-${String(p.id).padStart(4, '0')}`, 'The next payment of R500 is on 20 March 2027.'])
  has(m[0].message, line, 'February\'s receipt');
// The run comes round every hour: a month is charged once.
for (const hour of ['2027-02-20T01:40', '2027-02-20T02:40', '2027-02-21T00:40', '2027-03-19T12:00']) { at(hour); v = hourly(); }
same([charges(v.site).length, mails(v.site, 'Receipt:').length], [1, 1], 'after more hourly runs in the same month');
t = text(page(MOM).html);
for (const line of ['Next payment R500 on 20 March 2027', 'Payments February 2027 Paid on 20 February 2027 R500 Paid Receipt January 2027 Paid on 20 January 2027 R500 Paid Receipt'])
  has(t, line, 'the Subscription page after February');
for (const month of ['03', '04', '05', '06', '07', '08', '09', '10']) { at(`2027-${month}-20T06:10`); v = hourly(); at(`2027-${month}-27T06:10`); v = hourly(); }
same([charges(v.site).length, sub(v.site).next, pays(v.site).filter(x => x.status === 'paid').length, enrolled(v.site, 61)], [9, '2027-11-20', 10, 'Accounting|Mathematics'], 'by the end of October');
// November's is the last payment of the year.
at('2027-11-20T06:10'); v = hourly();
s = sub(v.site);
same([charges(v.site).length, s.next, s.paid_until, s.state], [10, '2027-12-20', '2027-12-19', 'running'], 'November\'s payment');
has(mail1(v.site, 'Receipt: November 2027').message, 'No more payments will be taken. Lerato keeps access to classes and recordings until 19 December 2027.', 'November\'s receipt');
t = text(page(MOM).html);
has(t, 'No more payments this year. Paid until 19 December 2027 Change Package Cancel Subscription', 'the Subscription page in the last paid month');
at('2027-12-19T23:00'); v = hourly();
same([sub(v.site).state, enrolled(v.site, 61)], ['running', 'Accounting|Mathematics'], 'the last paid day');
at('2027-12-20T00:10'); v = hourly();
at('2027-12-27T00:10'); v = hourly();
s = sub(v.site);
same([charges(v.site).length, s.state, s.ended, enrolled(v.site, 61), mails(v.site, 'did not go through').length, mails(v.site, 'classes are closed').length], [10, 'ended', '2027-12-20', '', 0, 0], 'the year\'s end');
t = text(page(MOM).html);
for (const line of ['Your 2027 Subscription Has Ended No more payments will be taken.', 'R500 per month Ended', 'Ended on 19 December 2027 Payment Method'])
  has(t, line, 'the Subscription page after the year');
for (const word of ['Resume Subscription', 'Change Package', 'Cancel Subscription', 'Retry Payment', 'Edit Payment Method'])
  hasNot(t, word, 'the Subscription page after the year');
// Nothing to resume or change once the year is over, even if the forms are sent by hand.
for (const [form, fields] of [['sub-resume', { sxp_once: 500 }], ['sub-change', { sxp_subjects: ['Mathematics'] }], ['sub-cancel', {}], ['sub-retry', {}], ['sub-card', {}]]) v = act(MOM, form, fields);
same([JSON.stringify(sub(v.site)) === JSON.stringify(s), charges(v.site).length, started(v.site).length], [true, 10, 1], 'forms sent after the year ended');

// ---------- a payment that fails ----------
family('a month that fails, the days of grace, and the classes closing');
at('2027-02-20T06:00'); v = hourly(['charge=failed']);
p = pay(v.site, 'February 2027'); s = sub(v.site);
same([p.status, p.tries, p.open, p.watch, s.next, s.paid_until, s.warned, enrolled(v.site, 61)], ['failed', '1', '', '0', '2027-02-20', '2027-02-19', '2027-02-20', 'Accounting|Mathematics'], 'February fails');
m = mails(v.site, 'February\'s payment did not go through');
same([m.length, m[0] && [m[0].to].flat().join()], [1, 'mpho@example.com'], 'the notice of a failed payment');
for (const line of ['Hello Mpho,', 'We could not take R500 from your card ending 4521 on 20 February 2027 for Lerato\'s package.', 'To pay, log in and choose Retry Payment under Subscription. You can also change the card there.', '/subscription/', 'We also try the card again on 22 February and 25 February.', 'If the payment has not been made by the end of 20 February 2027, a once-off late payment fee of R60 is added to it.', 'Lerato\'s classes stay open until 26 February 2027. If the payment has not been made by then, the classes close until it is.'])
  has(m[0].message, line, 'the notice of a failed payment');
t = text(page(MOM).html);
for (const line of ['February\'s Payment Did Not Go Through We could not take R500 from your card ending 4521 on 20 February. Retry the payment to keep Lerato\'s classes open. Retry Payment', 'R500 per month Payment Failed', 'R500 for February is still to be paid', 'February 2027 Could not be paid on 20 February 2027 R500 Failed Retry Payment', 'Cancel Subscription? No more payments will be taken. Because February has not been paid, Lerato\'s classes close today.', 'You type the new card on Paystack\'s page, and it pays February\'s R500.'])
  has(t, line, 'the Subscription page with a month unpaid');
t = text(visit('dashboard', ['user=made62']).html);
for (const line of ['February\'s Payment Did Not Go Through We could not take R500 from your card ending 4521 on 20 February. Retry the payment to keep Lerato\'s classes open. Retry Payment', 'Subscription CAPS 2 Subjects R500 per month. February\'s payment is still to be paid. Manage Subscription'])
  has(t, line, 'the parent\'s Home with a month unpaid');
t = text(page(KID).html);
has(t, 'February\'s Payment Did Not Go Through We could not take R500 from the card ending 4521 on 20 February. Mpho Dlamini can retry the payment from the parent dashboard to keep your classes open.', 'the learner\'s tab with a month unpaid');
hasNot(t, 'Retry Payment', 'the learner\'s tab with a month unpaid');
// The rest of the billing date: nothing more is tried, and the amount stays the month's.
at('2027-02-20T23:30'); v = hourly(['charge=failed']);
same([charges(v.site).length, pay(v.site, 'February 2027').cents, pay(v.site, 'February 2027').fee || '0', mails(v.site, 'did not go through').length], [1, '50000', '0', 1], 'the rest of the billing date');
// The day after: the once-off late payment fee joins the month's payment, once (the owner, 18 Dec).
at('2027-02-21T00:30'); v = hourly(['charge=failed']);
at('2027-02-21T13:30'); v = hourly(['charge=failed']);
same([charges(v.site).length, pay(v.site, 'February 2027').cents, pay(v.site, 'February 2027').fee, pays(v.site).length], [1, '56000', '6000', 2], 'the late payment fee, the day after the billing date');
t = text(page(MOM).html);
for (const line of ['February\'s Payment Did Not Go Through We could not take R500 from your card ending 4521 on 20 February. A once-off late payment fee of R60 has been added, so R560 is now due. Retry the payment to keep Lerato\'s classes open. Retry Payment', 'R560 for February is still to be paid', 'February 2027 Could not be paid on 20 February 2027, R60 late payment fee added R560 Failed Retry Payment'])
  has(t, line, 'the Subscription page once the fee is added');
has(text(page(KID).html), 'We could not take R500 from the card ending 4521 on 20 February. A once-off late payment fee of R60 has been added, so R560 is now due. Mpho Dlamini can retry the payment from the parent dashboard to keep your classes open.', 'the learner\'s tab once the fee is added');
// The saved card is tried again by itself on day 2 and day 5, for the month and the fee together.
at('2027-02-22T00:30'); v = hourly(['charge=failed']);
at('2027-02-24T23:30'); v = hourly(['charge=failed']);
same([charges(v.site).length, charges(v.site)[1].body.reference, charges(v.site)[1].body.amount, pay(v.site, 'February 2027').tries], [2, `sxp-pay-${p.id}-a2`, 56000, '2'], 'the automatic try on day 2');
at('2027-02-25T00:30'); v = hourly(['charge=failed']);
at('2027-02-26T23:30'); v = hourly(['charge=failed']);
same([charges(v.site).length, charges(v.site)[2].body.reference, charges(v.site)[2].body.amount, pay(v.site, 'February 2027').cents, enrolled(v.site, 61), mails(v.site, 'classes are closed').length, mails(v.site, 'did not go through').length], [3, `sxp-pay-${p.id}-a3`, 56000, '56000', 'Accounting|Mathematics', 0, 1], 'the automatic try on day 5, and the last day of grace');
at('2027-02-27T00:30'); v = hourly(['charge=failed']);
m = mails(v.site, 'Lerato\'s classes are closed until February\'s payment is made');
same([charges(v.site).length, enrolled(v.site, 61), m.length, m[0] && [m[0].to].flat().join(), sub(v.site).state], [3, '', 1, 'mpho@example.com', 'running'], 'the day after the days of grace');
for (const line of ['February\'s payment of R560, which includes the once-off late payment fee of R60, for Lerato\'s package has not been made, so Lerato\'s classes are closed from today.', 'They open again as soon as the payment is made. Log in and choose Retry Payment under Subscription.', 'No further payments are taken while the classes are closed.'])
  has(m[0].message, line, 'the notice that classes are closed');
for (const day of ['2027-02-28T00:30', '2027-03-04T00:30', '2027-03-20T00:30', '2027-03-21T00:30']) { at(day); v = hourly(); }
same([charges(v.site).length, mails(v.site, 'classes are closed').length, mails(v.site, 'did not go through').length, pays(v.site).length, enrolled(v.site, 61)], [3, 1, 1, 2, ''], 'while the classes are closed');
has(text(page(MOM).html), 'Retry the payment to open Lerato\'s classes again. Retry Payment', 'the Subscription page once the classes are closed');
has(text(page(KID).html), 'Mpho Dlamini can retry the payment from the parent dashboard to open your classes again.', 'the learner\'s tab once the classes are closed');
// A late payment opens the classes again, and a new billing month starts on the day it is made.
at('2027-03-25T17:20'); v = act(MOM, 'sub-retry');
p = pays(v.site)[1]; s = sub(v.site);
same([sentTo(v), charges(v.site).length, charges(v.site)[3].body.reference, p.status, p.what, p.period, p.due, p.paid_at, s.day, s.next, s.paid_until, enrolled(v.site, 61)], [did(MOM, 'paid'), 4, `sxp-pay-${p.id}-a4`, 'paid', 'March 2027', '2027-03-25', '2027-02-20', '2027-03-25 17:20', '25', '2027-04-25', '2027-04-24', 'Accounting|Mathematics'], 'a late Retry Payment');
// The month and the late payment fee were paid in one payment; the package's level is the month's price.
same([charges(v.site)[3].body.amount, p.cents, p.fee, s.paid_level, s.price], [56000, '56000', '6000', '500', '500'], 'the late payment fee is paid with the month');
has(mail1(v.site, 'Receipt: March 2027').message, 'The next payment of R500 is on 25 April 2027.', 'the receipt of a late payment');
for (const line of ['We received R560 for Lerato\'s package on 25 March 2027', 'For: March 2027, CAPS 2 Subjects, and the once-off late payment fee of R60'])
  has(mail1(v.site, 'Receipt: March 2027').message, line, 'the receipt of a late payment');
v = page(MOM, ['get=did:paid']);
t = text(v.html);
for (const line of ['March 2027 Paid on 25 March 2027, with the R60 late payment fee R560 Paid Receipt', 'Next payment R500 on 25 April 2027'])
  has(t, line, 'the page after a late payment');
v = page(MOM, ['get=sheet:receipt-0']);
has(text(v.html), 'R560 was paid on 25 March 2027 for March 2027 and the late payment fee, with the Visa ending 4521.', 'the receipt of a month paid with the late payment fee');
// the lines of the PDF receipt
has(v.html, '["Paid For","March 2027"],["Late Payment Fee","R60"],["Paid With","Visa ending 4521"],["Amount Paid","R560"]', 'the PDF receipt of a month paid with the late payment fee');
has(t, 'Payment received. Thank you.', 'the page after a late payment');
has(t, 'Payment Method Visa ending 4521 Paid on the 25th of each month', 'the page after a late payment');
at('2027-04-24T12:00'); v = hourly();
same(charges(v.site).length, 4, 'the day before the new billing date');
at('2027-04-25T00:20'); v = hourly();
same([charges(v.site).length, sub(v.site).next, pay(v.site, 'April 2027').status], [5, '2027-05-25', 'paid'], 'the new billing date');

family('a failed month paid with another card on Paystack\'s page');
at('2027-02-20T06:00'); hourly(['charge=failed']);
at('2027-02-21T19:00'); v = act(MOM, 'sub-retry', {}, ['charge=failed']);
p = pay(v.site, 'February 2027');
call = started(v.site).pop();
same([/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), charges(v.site).length, p.tries, call.body.email, call.body.amount, call.body.channels, call.body.callback_url.endsWith(`/subscription/?back=${p.id}`), p.open === call.body.reference], [true, 2, '2', 'mpho@example.com', 50000, ['card'], true, true], 'Retry Payment when the saved card fails again');
// Left without paying: nothing changes, and the page says so.
v = back(MOM, p.id, ['paystack=abandoned']);
same([sentTo(v), pay(v.site, 'February 2027').status, sub(v.site).card_last4], [did(MOM, 'notpaid'), 'failed', '4521'], 'back without paying');
has(text(page(MOM, ['get=did:notpaid']).html), 'The payment did not go through.', 'the page after coming back without paying');
at('2027-02-22T08:15');
// Paid with a new card: the month runs from its billing date as always, and the new card is the saved one.
v = back(MOM, p.id, ['card=mastercard:8890']);
p = pay(v.site, 'February 2027'); s = sub(v.site);
same([sentTo(v), p.status, p.what, p.period, p.card, s.next, s.paid_until, s.day, s.card_brand, s.card_last4, started(v.site).length], [did(MOM, 'paid'), 'paid', 'February 2027', '2027-02-20', 'Mastercard ending 8890', '2027-03-20', '2027-03-19', '20', 'mastercard', '8890', 2], 'a failed month paid on Paystack\'s page');
has(mail1(v.site, 'Receipt: February 2027').message, 'from your Mastercard ending 8890', 'the receipt names the new card');
at('2027-03-20T00:30'); v = hourly();
same([charges(v.site).pop().body.authorization_code, pay(v.site, 'March 2027').status, pay(v.site, 'March 2027').card], ['AUTH_shim8890', 'paid', 'Visa ending 8890'], 'next month is charged to the new card');

family('a try left open on Paystack\'s page');
at('2027-02-20T06:00'); hourly(['charge=failed']);
at('2027-02-25T19:00'); v = act(MOM, 'sub-retry', {}, ['charge=failed']);
p = pay(v.site, 'February 2027');
// While that try could still be finished on Paystack's page, the saved card is not tried by itself.
at('2027-02-26T00:30'); v = hourly(['charge=failed', 'paystack=abandoned']);
same([charges(v.site).length, pay(v.site, 'February 2027').open !== ''], [2, true], 'the automatic try while a try on Paystack\'s page is open');
// Pressing Retry Payment again asks about the open try first; it starts a new one only when that one is not paid.
v = act(MOM, 'sub-retry', {}, ['paystack=ongoing']);
same([sentTo(v), charges(v.site).length, started(v.site).length], [did(MOM, 'busy'), 2, 2], 'Retry Payment while the bank is busy with a try');
has(text(page(MOM, ['get=did:busy']).html), 'The bank is still busy with this payment. Please try again in a few minutes.', 'the page while the bank is busy');
// A day on, the try is put aside and the classes close.
at('2027-02-27T00:30'); v = hourly(['paystack=abandoned']);
same([pay(v.site, 'February 2027').open, pay(v.site, 'February 2027').watch, enrolled(v.site, 61), mails(v.site, 'classes are closed').length], ['', '0', '', 1], 'a day after the try was left');
// With no try under way any more, the late payment fee has joined the payment.
same([pay(v.site, 'February 2027').cents, pay(v.site, 'February 2027').fee], ['56000', '6000'], 'the fee once the try was put aside');
// The page was still open all along, and is paid at last: the payment is found when the person comes back.
at('2027-02-28T09:00'); v = back(MOM, p.id);
p = pay(v.site, 'February 2027'); s = sub(v.site);
same([sentTo(v), p.status, p.period, s.day, s.next, s.paid_until, enrolled(v.site, 61), mails(v.site, 'Refund needed').length], [did(MOM, 'paid'), 'paid', '2027-02-28', '28', '2027-03-28', '2027-03-27', 'Accounting|Mathematics', 0], 'a page paid days later');
// That page was for the month alone, started before the fee: what was paid is what the record says, and the fee is let go.
same([p.cents, p.fee, s.paid_level], ['50000', '0', '500'], 'a try from before the fee, paid after it');
has(text(page(MOM).html), 'February 2027 Paid on 28 February 2027 R500 Paid Receipt', 'the list after a try from before the fee was paid');

family('billing on the 31st');
same([sub(read()).day, sub(read()).next], ['20', '2027-02-20'], 'the usual family');
begin('a package first paid on the 31st'); at('2027-01-31T10:00');
v = payFirst(order());
same([sub(v.site).day, sub(v.site).next, sub(v.site).paid_until], ['31', '2027-02-28', '2027-02-27'], 'paid on 31 January');
m = welcome(v.site, 'the email for the 31st').alt;
for (const line of ['2. 28 February 2027, and then the 31st of each month: R500', 'Each payment covers the month of classes that starts on that day. In a shorter month it is taken on the last day. The last payment of the year is in November.'])
  has(m, line, 'the email for the 31st');
at('2027-02-28T00:20'); v = hourly();
same([charges(v.site).length, sub(v.site).next, sub(v.site).paid_until], [1, '2027-03-31', '2027-03-30'], 'February has no 31st');
at('2027-03-31T00:20'); v = hourly();
at('2027-04-30T00:20'); v = hourly();
same([charges(v.site).length, sub(v.site).next, sub(v.site).day, pay(v.site, 'April 2027').period], [3, '2027-05-31', '31', '2027-04-30'], 'April has 30 days');

family('a charge the bank is slow with, and answers that get lost');
at('2027-02-20T06:00'); v = hourly(['charge=pending']);
p = pay(v.site, 'February 2027');
same([p.status, p.open, p.watch, p.tries, sub(v.site).next], ['pending', `sxp-pay-${p.id}-a1`, '1', '1', '2027-02-20'], 'the bank has not answered');
t = text(page(MOM).html);
for (const line of ['February\'s Payment Is Pending We are waiting for your bank to confirm the R500 payment from 20 February. If it has not gone through, you can retry it. Retry Payment', 'R500 per month Payment Pending', 'R500 for February is being confirmed by the bank'])
  has(t, line, 'the Subscription page while the bank is busy');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics'] }, ['charge=pending']);
same([sentTo(v), sub(v.site).subjects], [did(MOM, 'wait'), 'Mathematics|Accounting'], 'Change Package while the bank is busy');
has(text(page(MOM, ['get=did:wait', 'charge=pending']).html), 'This month\'s payment is still being confirmed. You can change the package once it is.', 'the line about waiting');
at('2027-02-20T07:00'); v = hourly(['charge=pending']);
v = act(MOM, 'sub-retry', {}, ['charge=pending']);
same([sentTo(v), charges(v.site).length, started(v.site).length, mails(v.site, 'did not go through').length, enrolled(v.site, 61)], [did(MOM, 'busy'), 1, 1, 0, 'Accounting|Mathematics'], 'while the bank is busy, the card is not charged again');
at('2027-02-20T08:00'); v = hourly(['charge=success', 'settle']);
p = pay(v.site, 'February 2027');
same([p.status, p.paid_at, p.open, p.watch, charges(v.site).length, sub(v.site).next, mails(v.site, 'Receipt: February 2027').length], ['paid', '2027-02-20 08:00', '', '0', 1, '2027-03-20', 1], 'the bank says yes in the end');
// No answer at all comes back, though the card was charged: the payment is found, not made again.
at('2027-03-20T06:00'); v = hourly(['charge=silent']);
p = pay(v.site, 'March 2027');
same([p.status, p.open, p.watch, charges(v.site).length], ['pending', `sxp-pay-${p.id}-a1`, '1', 2], 'no answer from Paystack');
at('2027-03-20T07:00'); v = hourly();
same([pay(v.site, 'March 2027').status, charges(v.site).length, sub(v.site).next, mails(v.site, 'did not go through').length], ['paid', 2, '2027-04-20', 0], 'the lost answer is found');
// Paystack was not reached at all, so nothing was taken: the card is charged at the next run.
at('2027-04-20T06:00'); v = hourly(['charge=down']);
p = pay(v.site, 'April 2027');
same([p.status, p.open, p.tries, Object.keys(v.site.paid).filter(r => r.startsWith(`sxp-pay-${p.id}-`)).length], ['pending', `sxp-pay-${p.id}-a1`, '1', 0], 'Paystack out of reach');
at('2027-04-20T07:00'); v = hourly();
p = pay(v.site, 'April 2027');
same([p.status, p.tries, p.reference, Object.keys(v.site.paid).filter(r => r.startsWith(`sxp-pay-${p.id}-`)).length, sub(v.site).next, mails(v.site, 'did not go through').length], ['paid', '1', `sxp-pay-${p.id}-a1`, 1, '2027-05-20', 0], 'charged once Paystack is back');
// Paystack turns the charge down outright; then the bank wants the cardholder to approve it in person.
at('2027-05-20T06:00'); v = hourly(['charge=refused']);
same([pay(v.site, 'May 2027').status, pay(v.site, 'May 2027').open, mails(v.site, 'May\'s payment did not go through').length], ['failed', '', 1], 'a charge Paystack refuses');
at('2027-05-21T18:00'); v = act(MOM, 'sub-retry', {}, ['charge=paused']);
p = pay(v.site, 'May 2027');
expect(/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)) && p.tries === '2', `a charge the bank wants approved in person went to "${sentTo(v)}"`);
v = back(MOM, p.id);
same([sentTo(v), pay(v.site, 'May 2027').status, sub(v.site).next], [did(MOM, 'paid'), 'paid', '2027-06-20'], 'paid on Paystack\'s page after that');
// The bank is slow, and then says no.
at('2027-06-20T06:00'); v = hourly(['charge=pending']);
same(mails(v.site, 'June\'s payment did not go through').length, 0, 'no notice while the bank is busy');
at('2027-06-20T07:00'); v = hourly(['charge=failed', 'settle']);
p = pay(v.site, 'June 2027');
same([p.status, p.open, p.watch, mails(v.site, 'June\'s payment did not go through').length, charges(v.site).filter(c => c.body.reference.startsWith(`sxp-pay-${p.id}-`)).length], ['failed', '', '0', 1, 1], 'the bank says no in the end');

// A run that was cut short after noting the billing date, before it made the payment, is taken over a quarter of an hour on.
family('an hourly run that was cut short');
site = read();
const stamp = Date.parse('2027-02-20T06:00:00+02:00') / 1000;
site.meta[sub(site).id]._sxp_billed = `2027-02-20@${stamp}`; write(site);
at('2027-02-20T06:10'); v = hourly();
same(charges(v.site).length, 0, 'ten minutes after a run noted the date');
at('2027-02-20T06:20'); v = hourly();
same([charges(v.site).length, pay(v.site, 'February 2027').status], [1, 'paid'], 'twenty minutes after');

// ---------- cancelling and resuming ----------
family('cancelling, and resuming while paid days are left');
at('2027-02-01T15:30');
has(text(page(MOM).html), 'Cancel Subscription? Lerato keeps access to classes and recordings until 19 February 2027. No more payments will be taken. You can resume at any time from this page. Cancel Subscription Keep Subscription', 'the sheet that asks');
v = act(MOM, 'sub-cancel');
s = sub(v.site);
same([sentTo(v), s.cancelled, s.state, s.ended, enrolled(v.site, 61)], [did(MOM, 'cancelled'), '2027-02-01 15:30', 'running', '', 'Accounting|Mathematics'], 'Cancel Subscription');
m = mail1(v.site, 'Your subscription is cancelled');
same([m.to].flat().join(), 'mpho@example.com', 'who hears of the cancelling');
for (const line of ['Hello Mpho,', 'Lerato\'s subscription was cancelled on 1 February 2027, as you asked. No more payments will be taken.', 'Lerato keeps access to classes and recordings until 19 February 2027.', 'You can resume at any time under Subscription in your dashboard.'])
  has(m.message, line, 'the email about cancelling');
t = text(page(MOM, ['get=did:cancelled']).html);
for (const line of ['Subscription cancelled.', 'Your Subscription Is Cancelled Lerato keeps access to classes and recordings until 19 February 2027. No more payments will be taken. Resume Subscription', 'R500 per month Cancelled'])
  has(t, line, 'the Subscription page once cancelled');
hasNot(t, 'Change Package', 'the Subscription page once cancelled');
t = text(page(KID).html);
has(t, 'Your Subscription Is Cancelled You keep access to classes and recordings until 19 February 2027. No more payments will be taken. Mpho Dlamini can resume it from the parent dashboard.', 'the learner\'s tab once cancelled');
hasNot(t, 'Resume Subscription', 'the learner\'s tab once cancelled');
has(text(visit('dashboard', ['user=made62']).html), 'Your Subscription Is Cancelled Lerato keeps access to classes and recordings until 19 February 2027.', 'the parent\'s Home once cancelled');
// Cancelled is cancelled: the same form again, or a change of package, does nothing.
act(MOM, 'sub-cancel');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics'] });
same([sentTo(v), mails(v.site, 'Your subscription is cancelled').length, sub(v.site).subjects, sub(v.site).cancelled], [did(MOM, ''), 1, 'Mathematics|Accounting', '2027-02-01 15:30'], 'forms sent after cancelling');
at('2027-02-10T10:00'); v = act(MOM, 'sub-resume');
s = sub(v.site);
same([sentTo(v), s.cancelled, s.state, s.next, charges(v.site).length, started(v.site).length], [did(MOM, 'resumed'), '', 'running', '2027-02-20', 0, 1], 'Resume Subscription while paid days are left');
has(text(page(MOM, ['get=did:resumed']).html), 'Subscription resumed.', 'the page after resuming');
at('2027-02-20T06:00'); v = hourly();
same([charges(v.site).length, sub(v.site).next], [1, '2027-03-20'], 'the month after resuming');

family('a cancelled subscription that runs out, and resuming it with a payment');
at('2027-02-01T15:30'); act(MOM, 'sub-cancel');
at('2027-02-19T23:00'); v = hourly();
same([sub(v.site).state, enrolled(v.site, 61)], ['running', 'Accounting|Mathematics'], 'the last paid day after cancelling');
at('2027-02-20T00:30'); v = hourly();
at('2027-03-10T12:00'); v = hourly();
s = sub(v.site);
same([s.state, s.ended, enrolled(v.site, 61), charges(v.site).length, mails(v.site, 'did not go through').length, mails(v.site, 'classes are closed').length], ['ended', '2027-02-20', '', 0, 0, 0], 'once the paid days are over');
t = text(page(MOM).html);
for (const line of ['Your Subscription Is Cancelled No more payments will be taken, and Lerato\'s classes are closed. Resume Subscription', 'R500 per month Cancelled', 'Ended on 19 February 2027 Resume Subscription', 'Resume Subscription? Resuming takes R500 now, from the Visa ending 4521, for a month of classes from today. The next payment is R500 on 10 April 2027. Close Pay R500 Now'])
  has(t, line, 'the Subscription page once the paid days are over');
// Resuming now takes a month's payment. Nobody is charged an amount the page has not shown them.
v = act(MOM, 'sub-resume');
same([sentTo(v), charges(v.site).length, sub(v.site).state, sheetOpen(v.html, 'resume')], ['', 0, 'ended', true], 'Resume Subscription sent without the amount');
v = act(MOM, 'sub-resume', { sxp_once: 300 });
same([sentTo(v), charges(v.site).length], ['', 0], 'Resume Subscription sent with another amount');
v = act(MOM, 'sub-resume', { sxp_once: 500 });
s = sub(v.site); p = pay(v.site, 'March 2027'); call = charges(v.site)[0] || { body: {} };
same([sentTo(v), charges(v.site).length, call.body.amount, call.body.reference, s.state, s.cancelled, s.ended, s.day, s.next, s.paid_until, p.status, p.period, p.resume, enrolled(v.site, 61), mails(v.site, 'Receipt: March 2027').length], [did(MOM, 'resumed'), 1, 50000, `sxp-pay-${p.id}-a1`, 'running', '', '', '10', '2027-04-10', '2027-04-09', 'paid', '2027-03-10', '1', 'Accounting|Mathematics', 1], 'Resume Subscription with a payment');
at('2027-04-10T06:00'); v = hourly();
same([charges(v.site).length, sub(v.site).next], [2, '2027-05-10'], 'the month after a paid resume');

family('resuming with a payment when the saved card fails');
at('2027-02-01T15:30'); act(MOM, 'sub-cancel');
at('2027-02-20T00:30'); hourly();
at('2027-03-10T12:00'); v = act(MOM, 'sub-resume', { sxp_once: 500 }, ['charge=failed']);
p = pays(v.site).pop();
same([/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), sub(v.site).state, p.resume, p.status, started(v.site).pop().body.callback_url.endsWith(`/subscription/?back=${p.id}`)], [true, 'ended', '1', 'failed', true], 'a paid resume when the card says no');
v = back(MOM, p.id, ['paystack=abandoned']);
same([sentTo(v), sub(v.site).state, enrolled(v.site, 61)], [did(MOM, 'notpaid'), 'ended', ''], 'back without paying for the resume');
// Pressed again: the same payment is used, not a second one.
v = act(MOM, 'sub-resume', { sxp_once: 500 }, ['paystack=abandoned']);
same([sentTo(v), pays(v.site).length, sub(v.site).state, sub(v.site).next, pays(v.site).pop().id], [did(MOM, 'resumed'), 2, 'running', '2027-04-10', p.id], 'the resume paid at the second go');
// The try left on Paystack's page is paid after all: that money is to go back.
at('2027-03-10T12:30'); v = hourly();
same([mails(v.site, 'Refund needed: March 2027').length, sub(v.site).next], [1, '2027-04-10'], 'the resume paid twice');

family('cancelling while a month is unpaid');
at('2027-02-20T06:00'); hourly(['charge=failed']);
at('2027-02-22T10:00'); v = act(MOM, 'sub-cancel');
same([sentTo(v), enrolled(v.site, 61)], [did(MOM, 'cancelled'), ''], 'cancelling with a month unpaid closes the classes');
has(mail1(v.site, 'Your subscription is cancelled').message, 'Lerato\'s classes closed today, because the last payment had not been made.', 'the email about cancelling with a month unpaid');
at('2027-02-23T00:30'); v = hourly(['charge=failed']);
same([charges(v.site).length, sub(v.site).state, mails(v.site, 'classes are closed').length], [1, 'ended', 0], 'no tries after cancelling');
t = text(page(MOM).html);
has(t, 'Your Subscription Is Cancelled No more payments will be taken, and Lerato\'s classes are closed. Resume Subscription', 'the Subscription page, cancelled with a month unpaid');
// Resumed inside the days of grace: the unpaid month is simply owed again.
at('2027-02-24T09:00'); v = act(MOM, 'sub-resume');
s = sub(v.site);
same([sentTo(v), s.state, s.cancelled, s.ended, enrolled(v.site, 61), charges(v.site).length], [did(MOM, 'resumed'), 'running', '', '', 'Accounting|Mathematics', 1], 'resuming with a month still unpaid');
has(text(page(MOM).html), 'February\'s Payment Did Not Go Through', 'the page after resuming with a month unpaid');
at('2027-02-26T00:30'); v = hourly();
same([charges(v.site).length, pay(v.site, 'February 2027').status, sub(v.site).next], [2, 'paid', '2027-03-20'], 'the unpaid month is tried again');

// ---------- changing the package ----------
family('changing the package');
at('2027-02-01T12:00');
// A bigger package costs the difference at once. The amount is shown first; only then is the card charged.
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'] });
same([sentTo(v), charges(v.site).length, sub(v.site).subjects, sheetOpen(v.html, 'change')], ['', 0, 'Mathematics|Accounting', true], 'a bigger package sent without the amount');
has(text(v.html), 'CAPS 3 Subjects R700 per month Adds Geography. Pay R200 now, once, for the bigger package. Your next monthly payment is R700 on 20 February 2027, the same date as before. Close Pay R200 Now', 'the sheet that names the amount');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'], sxp_once: 100 });
same([sentTo(v), charges(v.site).length, sub(v.site).subjects], ['', 0, 'Mathematics|Accounting'], 'a bigger package sent with another amount');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'], sxp_once: 200 });
s = sub(v.site); p = pay(v.site, 'Change to CAPS 3 Subjects'); call = charges(v.site)[0] || { body: { metadata: {} } };
same([sentTo(v), charges(v.site).length, call.body.amount, call.body.reference, call.body.metadata.paying_for, s.subjects, s.price, s.paid_level, s.next, s.paid_until, p.status, p.kind, enrolled(v.site, 61)], [did(MOM, 'changed'), 1, 20000, `sxp-pay-${p.id}-a1`, 'Change to CAPS 3 Subjects', 'Mathematics|Geography|Accounting', '700', '700', '2027-02-20', '2027-02-19', 'paid', 'change', 'Accounting|Geography|Mathematics'], 'a bigger package');
m = mail1(v.site, 'Receipt: Change to CAPS 3 Subjects, ScienceXperts eTutoring');
for (const line of ['We received R200 for Lerato\'s package on 1 February 2027, from your Visa ending 4521.', 'For: Change to CAPS 3 Subjects', 'The next payment of R700 is on 20 February 2027.'])
  has(m.message, line, 'the receipt for a bigger package');
t = text(page(MOM, ['get=did:changed']).html);
for (const line of ['Package updated.', 'Package CAPS 3 Subjects R700 per month Active', '9 live lessons a week', 'Next payment R700 on 20 February 2027', 'Change to CAPS 3 Subjects Paid on 1 February 2027 R200 Paid Receipt'])
  has(t, line, 'the page after a bigger package');
// A smaller package happens the same day and costs nothing; the lower price starts with the next payment.
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Geography'] });
s = sub(v.site);
same([sentTo(v), s.subjects, s.price, s.paid_level, enrolled(v.site, 61), charges(v.site).length, pays(v.site).length], [did(MOM, 'changed'), 'Mathematics|Geography', '500', '700', 'Geography|Mathematics', 1, 2], 'a smaller package');
// A subject added back in a month already paid at the higher price costs nothing more.
v = act(MOM, 'sub-change', { sxp_subjects: ['Geography', 'Mathematics', 'Life Sciences'] });
s = sub(v.site);
same([sentTo(v), s.subjects, s.price, s.paid_level, enrolled(v.site, 61), charges(v.site).length], [did(MOM, 'changed'), 'Mathematics|Life Sciences|Geography', '700', '700', 'Geography|Life Sciences|Mathematics', 1], 'a subject added back in a paid month');
// A swap costs nothing.
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Life Sciences', 'Physical Sciences'] });
same([sentTo(v), sub(v.site).subjects, sub(v.site).price, enrolled(v.site, 61), charges(v.site).length], [did(MOM, 'changed'), 'Mathematics|Physical Sciences|Life Sciences', '700', 'Life Sciences|Mathematics|Physical Sciences', 1], 'a swap');
// The lists the sheet does not take.
for (const [list, line] of [[[], 'Choose at least 1 subject.'], [['Mathematics', 'Physical Sciences', 'Life Sciences', 'Geography', 'Accounting'], 'Choose up to 4 subjects.'], [['Mathematics', 'Economics'], 'Choose at least 1 subject.']]) {
  v = act(MOM, 'sub-change', { sxp_subjects: list, sxp_once: 150 });
  same([sentTo(v), sheetOpen(v.html, 'change'), text(v.html).includes(line), sub(v.site).subjects, charges(v.site).length], ['', true, true, 'Mathematics|Physical Sciences|Life Sciences', 1], `the list ${list.join(', ') || '(none)'}`);
}
v = act(MOM, 'sub-change', { sxp_subjects: ['Life Sciences', 'Mathematics', 'Physical Sciences'] });
same([sentTo(v), charges(v.site).length], [did(MOM, ''), 1], 'the same subjects again');
// The learner reads the package; only the account holder changes it.
v = act(KID, 'sub-change', { sxp_subjects: ['Mathematics'] });
same([sentTo(v), sub(v.site).subjects], [did(KID, ''), 'Mathematics|Physical Sciences|Life Sciences'], 'Change Package sent by the learner');
// Four subjects: the difference from what this month was paid at.
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Life Sciences', 'Physical Sciences', 'Accounting'], sxp_once: 150 });
same([sentTo(v), sub(v.site).price, sub(v.site).paid_level, charges(v.site).pop().body.amount, enrolled(v.site, 61)], [did(MOM, 'changed'), '850', '850', 15000, 'Accounting|Life Sciences|Mathematics|Physical Sciences'], 'four subjects');
at('2027-02-20T06:00'); v = hourly();
same([charges(v.site).pop().body.amount, pay(v.site, 'February 2027').cents, sub(v.site).paid_level], [85000, '85000', '850'], 'the next month at the new price');
// A smaller package in a month paid at the higher price, then the month after at the lower one.
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics'] });
at('2027-03-20T06:00'); v = hourly();
same([charges(v.site).pop().body.amount, sub(v.site).paid_level, sub(v.site).price, enrolled(v.site, 61)], [30000, '300', '300', 'Mathematics'], 'the month after a smaller package');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting'] });
same([sentTo(v), sheetOpen(v.html, 'change'), sub(v.site).subjects], ['', true, 'Mathematics'], 'a bigger package again, without the amount');
has(text(v.html), 'Pay R200 Now', 'the amount on the button');

family('changing the package while a month is unpaid');
at('2027-02-20T06:00'); hourly(['charge=failed']);
// No once-off: the unpaid month is paid at the new price.
at('2027-02-21T10:00'); v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'] });
s = sub(v.site); p = pay(v.site, 'February 2027');
same([sentTo(v), s.subjects, s.price, s.paid_level, p.cents, p.status, charges(v.site).length, enrolled(v.site, 61)], [did(MOM, 'changed'), 'Mathematics|Geography|Accounting', '700', '500', '70000', 'failed', 1, 'Accounting|Geography|Mathematics'], 'a bigger package with a month unpaid');
has(text(page(MOM).html), 'We could not take R700 from your card ending 4521 on 20 February.', 'the notice after the change');
v = act(MOM, 'sub-retry');
same([sentTo(v), charges(v.site).pop().body.amount, sub(v.site).paid_level, sub(v.site).next], [did(MOM, 'paid'), 70000, '700', '2027-03-20'], 'the unpaid month at the new price');

family('changing the package while a month and its late payment fee are unpaid');
at('2027-02-20T06:00'); hourly(['charge=failed']);
at('2027-02-21T06:00'); hourly(['charge=failed']);
at('2027-02-21T10:00'); v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'] });
s = sub(v.site); p = pay(v.site, 'February 2027');
same([sentTo(v), s.price, p.cents, p.fee, charges(v.site).length], [did(MOM, 'changed'), '700', '76000', '6000', 1], 'a bigger package with a month and its fee unpaid');
has(text(page(MOM).html), 'We could not take R700 from your card ending 4521 on 20 February. A once-off late payment fee of R60 has been added, so R760 is now due.', 'the notice after the change, with the fee');
v = act(MOM, 'sub-retry');
same([sentTo(v), charges(v.site).pop().body.amount, sub(v.site).paid_level, sub(v.site).next], [did(MOM, 'paid'), 76000, '700', '2027-03-20'], 'the unpaid month at the new price, with the fee');

family('changing the package while a try at the old price is open');
at('2027-02-20T06:00'); hourly(['charge=failed']);
at('2027-02-21T10:00'); act(MOM, 'sub-retry', {}, ['charge=failed']);
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics'] }, ['paystack=abandoned']);
same([sentTo(v), sub(v.site).subjects, pay(v.site, 'February 2027').cents], [did(MOM, 'wait'), 'Mathematics|Accounting', '50000'], 'a change while a try could still be finished');

family('a bigger package paid on Paystack\'s page');
at('2027-02-01T12:00'); v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'], sxp_once: 200 }, ['charge=failed']);
p = pay(v.site, 'Change to CAPS 3 Subjects'); call = started(v.site).pop();
same([/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), call.body.amount, call.body.callback_url.endsWith(`/subscription/?back=${p.id}`), sub(v.site).subjects], [true, 20000, true, 'Mathematics|Accounting'], 'a bigger package when the card says no');
v = back(MOM, p.id, ['paystack=abandoned']);
same([sentTo(v), sub(v.site).subjects, sub(v.site).price], [did(MOM, 'notpaid'), 'Mathematics|Accounting', '500'], 'back without paying for the bigger package');
// Sent again: the same payment is used; this time it is paid on Paystack's page.
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'], sxp_once: 200 }, ['charge=failed', 'paystack=abandoned']);
same([pays(v.site).length, pays(v.site).pop().id], [2, p.id], 'the same change sent again');
v = back(MOM, p.id, ['paystack=last']);
s = sub(v.site);
same([sentTo(v), s.subjects, s.price, s.paid_level, s.card_last4, enrolled(v.site, 61), mails(v.site, 'Refund needed').length], [did(MOM, 'changed'), 'Mathematics|Geography|Accounting', '700', '700', '4521', 'Accounting|Geography|Mathematics', 0], 'the bigger package paid on Paystack\'s page');

// ---------- a new card ----------
family('a new card');
at('2027-02-01T12:00');
v = act(MOM, 'sub-card');
p = pay(v.site, 'Card check'); call = started(v.site).pop();
same([/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), call.body.amount, call.body.email, call.body.channels, call.body.metadata.paying_for, call.body.callback_url.endsWith(`/subscription/?back=${p.id}`), p.kind, p.cents, charges(v.site).length], [true, 100, 'mpho@example.com', ['card'], 'Card check', true, 'card', '100', 0], 'Edit Payment Method');
v = back(MOM, p.id, ['card=mastercard:8890']);
s = sub(v.site); p = pay(v.site, 'Card check');
same([sentTo(v), s.card_brand, s.card_last4, s.card_email, p.status, p.refunded, (v.site.refunds || []).join(), mails(v.site, 'Receipt').length, mails(v.site, 'Refund needed').length, s.next, s.paid_level], [did(MOM, 'card'), 'mastercard', '8890', 'mpho@example.com', 'paid', 'yes', p.reference, 0, 0, '2027-02-20', '500'], 'a new card saved');
t = text(page(MOM, ['get=did:card']).html);
for (const line of ['Payment method updated.', 'Payment Method Mastercard ending 8890 Paid on the 20th of each month Edit'])
  has(t, line, 'the page after a new card');
hasNot(t, 'Card check', 'the page after a new card');
// A card that cannot be charged again is not saved; nor is a payment that was not made by card.
v = act(MOM, 'sub-card'); p = pays(v.site).pop();
v = back(MOM, p.id, ['card=visa:1111:once']);
same([sentTo(v), sub(v.site).card_last4, pays(v.site).pop().refunded], [did(MOM, 'cardno'), '8890', 'yes'], 'a card that cannot be saved');
has(text(page(MOM, ['get=did:cardno']).html), 'This card cannot be saved for monthly payments. Please use another card.', 'the line about a card that cannot be saved');
v = act(MOM, 'sub-card'); p = pays(v.site).pop();
v = back(MOM, p.id, ['card=bank']);
same([sentTo(v), sub(v.site).card_last4], [did(MOM, 'cardno'), '8890'], 'a payment not made by card');
// Left without paying; then sent again, which uses the same record.
v = act(MOM, 'sub-card'); p = pays(v.site).pop();
v = back(MOM, p.id, ['paystack=abandoned']);
same([sentTo(v), sub(v.site).card_last4, pays(v.site).pop().status], [did(MOM, 'notpaid'), '8890', 'failed'], 'the card check left without paying');
v = act(MOM, 'sub-card', {}, ['paystack=abandoned']);
same(pays(v.site).pop().id, p.id, 'the card check sent again');
// Paystack cannot be reached for the refund: staff are asked to do it by hand.
v = back(MOM, p.id, ['card=visa:2222', 'refund=down', 'paystack=last']);
same([sentTo(v), sub(v.site).card_last4, pays(v.site).pop().refunded, mails(v.site, 'Refund needed: Card check').length], [did(MOM, 'card'), '2222', 'no', 1], 'a card check that could not be refunded');
has(mail1(v.site, 'Refund needed: Card check').message, 'Why: this small payment only checked a new card, and the website could not refund it by itself.', 'the email about the refund');
// The learner may put in a new card too, as in the mock.
v = act(KID, 'sub-card'); p = pays(v.site).pop(); call = started(v.site).pop();
same([call.body.email, call.body.callback_url.endsWith(`/account-settings/?tab=subscription&back=${p.id}`)], ['lerato@example.com', true], 'Edit Payment Method by the learner');
v = back(KID, p.id, ['card=visa:3333', 'paystack=last']);
same([sentTo(v), sub(v.site).card_last4, sub(v.site).card_email], [did(KID, 'card'), '3333', 'lerato@example.com'], 'the learner\'s new card');
at('2027-02-20T06:00'); v = hourly();
call = charges(v.site).pop();
same([call.body.authorization_code, call.body.email, pay(v.site, 'February 2027').status], ['AUTH_shim3333', 'lerato@example.com', 'paid'], 'the month after, on the newest card');
has(mail1(v.site, 'Receipt: February 2027').to, 'mpho@example.com', 'the receipt still goes to the account holder');

family('a new card while a month is unpaid');
at('2027-02-20T06:00'); hourly(['charge=failed']);
at('2027-02-21T10:00'); v = act(MOM, 'sub-card');
p = pay(v.site, 'February 2027'); call = started(v.site).pop();
same([/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), call.body.amount, call.body.metadata.paying_for, pays(v.site).length, charges(v.site).length], [true, 50000, 'February 2027', 2, 1], 'a new card with a month unpaid pays the month');
v = back(MOM, p.id, ['card=mastercard:8890']);
same([sentTo(v), sub(v.site).card_last4, pay(v.site, 'February 2027').status, sub(v.site).next, (v.site.refunds || []).length], [did(MOM, 'paid'), '8890', 'paid', '2027-03-20', 0], 'the month paid with the new card');
// The learner's new card pays the unpaid month as well.
at('2027-03-20T06:00'); hourly(['charge=failed']);
at('2027-03-21T10:00'); v = act(KID, 'sub-card');
same([/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), started(v.site).pop().body.amount, started(v.site).pop().body.email], [true, 50000, 'lerato@example.com'], 'the learner\'s new card with a month unpaid');
v = back(KID, pay(v.site, 'March 2027').id, ['card=visa:3333', 'paystack=last']);
same([sentTo(v), pay(v.site, 'March 2027').status, sub(v.site).card_last4], [did(KID, 'paid'), 'paid', '3333'], 'the month paid by the learner\'s card');

// ---------- who may do what ----------
family('who may do what');
at('2027-02-01T12:00');
const still = () => JSON.stringify([subs(read()), pays(read()), read().http.length]);
const start = still();
// A form with the wrong code, or with none, changes nothing.
v = visit('subscription', ['user=made62', ...post({ sxp_form: 'sub-cancel', sxp_sub_nonce: 'wrong' })]);
same([sentTo(v), still() === start], [did(MOM, 'again'), true], 'a form with the wrong code');
has(text(page(MOM, ['get=did:again']).html), 'Something went wrong. Please try again.', 'the line after a form with the wrong code');
v = visit('subscription', ['user=made62', ...post({ sxp_form: 'sub-cancel' })]);
same([sentTo(v), still() === start], [did(MOM, 'again'), true], 'a form with no code');
// The parent's code does not work for the learner, and the learner cannot cancel, resume, retry or change.
const momCode = (page(MOM).html.match(/name="sxp_sub_nonce" value="([^"]+)"/) || [])[1];
v = visit('account-settings', ['user=made61', 'get=tab:subscription', ...post({ sxp_form: 'sub-cancel', sxp_sub_nonce: momCode })]);
same([sentTo(v), still() === start], [did(KID, 'again'), true], 'the parent\'s code used by the learner');
for (const [form, fields] of [['sub-cancel', {}], ['sub-resume', { sxp_once: 500 }], ['sub-retry', {}], ['sub-change', { sxp_subjects: ['Mathematics'] }]]) {
  v = act(KID, form, fields);
  same([sentTo(v), still() === start], [did(KID, ''), true], `${form} sent by the learner`);
}
// Nobody logged in.
v = visit('subscription', post({ sxp_form: 'sub-cancel', sxp_sub_nonce: momCode }));
expect(/log-?in/i.test(sentTo(v)) && still() === start, `a form sent by nobody went to "${sentTo(v)}"`);
// A word in the address that is not one of the page's own lines shows nothing.
hasNot(visit('subscription', ['user=made62', 'get=did:<b>hello</b>']).html, 'hello', 'a made-up word in the address');
// An unknown form of ours does nothing.
v = act(MOM, 'sub-everything');
same([sentTo(v), still() === start], [did(MOM, ''), true], 'a form the page does not have');
// A second family on the same site: each parent sees and changes only their own.
const OTHER = { parent_name: 'Zanele Khumalo', parent_email: 'zanele@example.com', learner_first: 'Sizwe', learner_last: 'Khumalo', learner_email: 'sizwe@example.com' };
const MOM2 = { ...MOM, as: 'made64' };
payFirst(order(['Mathematics'], 'parent', OTHER));
site = read();
same([subs(site).length, subs(site)[1].learner, subs(site)[1].holder, enrolled(site, 63), enrolled(site, 61)], [2, '63', '64', 'Mathematics', 'Accounting|Mathematics'], 'a second family');
t = text(page(MOM2).html);
has(t, 'For Sizwe Khumalo , CAPS Grade 11', 'the second parent\'s page');
hasNot(t, 'Lerato', 'the second parent\'s page');
v = act(MOM2, 'sub-cancel');
site = read();
same([subs(site)[0].cancelled, subs(site)[1].cancelled !== ''], ['', true], 'the second parent cancels their own');
at('2027-02-20T06:00'); v = hourly(['charge=failed']);
same([charges(v.site).length, subs(v.site)[1].state, enrolled(v.site, 63)], [1, 'running', 'Mathematics'], 'the hourly run with two families');
// The number of another family's payment in the address does nothing.
p = pay(v.site, 'February 2027');
const mid = JSON.stringify([subs(v.site), pays(v.site)]);
v = back(MOM2, p.id);
same([sentTo(v), JSON.stringify([subs(v.site), pays(v.site)]) === mid], [did(MOM2, 'notpaid'), true], 'another family\'s payment number in the address');
v = act(MOM2, 'sub-retry');
same([JSON.stringify([subs(v.site), pays(v.site)]) === mid, charges(v.site).length], [true, 1], 'Retry Payment by the other parent');
// A parent's second learner, a learner who has a package already, and an email that is staff's: refused before any money is asked for.
at('2027-02-21T10:00');
const paid = () => read().http.length;
let n = paid();
o = order(['Mathematics'], 'parent', { ...PARENT, learner_first: 'Sipho', learner_last: 'Dlamini', learner_email: 'sipho.d@example.com' });
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same([sentTo(v), paid()], [`/package-checkout/?o=${o.token}&pay=account`, n], 'a parent\'s second learner');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=pay:account']).html), 'We could not set up this package online, because one of the emails on it already has an account with us. Please WhatsApp us on 063 881 8244 and we will set it up for you.', 'the line for a parent\'s second learner');
o = order(['Mathematics', 'Geography']);
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same([sentTo(v), paid()], [`/package-checkout/?o=${o.token}&pay=has_package`, n], 'a learner who has a package');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=pay:has_package']).html), 'This learner already has a package. Log in to see it or change it.', 'the line for a learner who has a package');
o = order(['Mathematics'], 'parent', { parent_name: 'Busi Zulu', parent_email: 'busi@example.com', learner_first: 'Owen', learner_last: 'Zulu', learner_email: 'owner@example.com' });
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same([sentTo(v), paid()], [`/package-checkout/?o=${o.token}&pay=account`, n], 'a learner\'s email that is staff\'s');
o = order(['Mathematics'], 'parent', { parent_name: 'Thabo Nkosi', parent_email: 'thabo@example.com', learner_first: 'Lindi', learner_last: 'Nkosi', learner_email: 'lindi@example.com' });
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same([sentTo(v), paid()], [`/package-checkout/?o=${o.token}&pay=account`, n], 'a parent\'s email that is a learner\'s account');
// People with no package: nothing to manage, and nothing breaks.
t = text(visit('account-settings', ['user=learner', 'get=tab:subscription']).html);
has(t, 'No Package Yet', 'a learner with no package');
t = text(visit('subscription', ['user=parent']).html);
has(t, 'No Package Yet', 'a parent with no package');
same(sentTo(visit('subscription', ['user=staff'])), '/account-settings/?tab=subscription', 'staff on the Subscription page');
v = visit('account-settings', ['user=learner', 'get=tab:subscription', ...post({ sxp_form: 'sub-cancel', sxp_sub_nonce: momCode })]);
expect(still().length > 0 && subs(v.site)[0].cancelled === '', 'a form sent by a learner with no package changed something');
// More than 30 forms in an hour from one person are turned away.
begin('too many forms in an hour'); at('2027-01-20T10:00');
payFirst(order());
at('2027-02-01T12:00');
const code = (page(MOM).html.match(/name="sxp_sub_nonce" value="([^"]+)"/) || [])[1];
for (let i = 0; i < 30; i++) v = visit('subscription', ['user=made62', ...post({ sxp_form: 'sub-everything', sxp_sub_nonce: code })]);
same(sentTo(v), did(MOM, ''), 'the 30th form');
v = visit('subscription', ['user=made62', ...post({ sxp_form: 'sub-cancel', sxp_sub_nonce: code })]);
same([sentTo(v), sub(v.site).cancelled], [did(MOM, 'unavailable'), ''], 'the 31st form');
at('2027-02-01T13:05');
v = visit('subscription', ['user=made62', ...post({ sxp_form: 'sub-cancel', sxp_sub_nonce: code })]);
same(sentTo(v), did(MOM, 'cancelled'), 'an hour later');

// ---------- the end of the year ----------
begin('a package first paid in November'); at('2027-11-15T10:00');
o = order(['Mathematics']);
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), 'This payment covers 15 November 2027 to 14 December 2027. It is the last payment of the year.', 'Checkout in November');
v = payFirst(o);
same([sub(v.site).next, sub(v.site).paid_until, pays(v.site)[0].what], ['2027-12-15', '2027-12-14', 'November 2027'], 'a package first paid in November');
m = welcome(v.site, 'the email in November', false).alt;
for (const line of ['Your Payment\n1. Paid on 15 November 2027: R300\n   It covers a month of classes, 15 November to 14 December 2027.\nThis is the last payment of the year: nothing more is taken.', 'Your Card. Use another card under Subscription, with Edit Payment Method.'])
  has(m, line, 'the email in November');
for (const line of ['step by step', 'Your Charge Day', 'email you a receipt each time', '2. '])
  hasNot(m, line, 'the email in November');
has(text(page(MOM).html), 'No more payments this year. Paid until 14 December 2027', 'the page in the last month');
at('2027-11-30T06:00'); v = hourly();
at('2027-12-14T06:00'); v = hourly();
same([charges(v.site).length, sub(v.site).state, enrolled(v.site, 61)], [0, 'running', 'Mathematics'], 'to the last paid day');
at('2027-12-15T06:00'); v = hourly();
same([charges(v.site).length, sub(v.site).state, enrolled(v.site, 61)], [0, 'ended', ''], 'the day after');
// The account holder hears that the year is over, once.
same(mails(v.site, 'Your 2027 subscription has ended').map(x => x.to).join(), 'mpho@example.com', 'the email when the year is over');
for (const line of ['Hello Mpho,', "Lerato's 2027 subscription at ScienceXperts eTutoring has ended: the last month of the year is over. No more payments will be taken from your card.", 'Thank you for learning with us this year. When registration for next year opens, you will find it on our website:']) has(mail1(v.site, 'Your 2027 subscription has ended').message, line, 'the email when the year is over');
at('2027-12-16T06:00'); v = hourly();
same(mails(v.site, 'subscription has ended').length, 1, 'the next day');
// Cancelled in the last month: resuming costs nothing while the paid days last, and cannot be done in December.
begin('cancelling in the last month'); at('2027-11-15T10:00');
payFirst(order(['Mathematics']));
at('2027-11-20T10:00'); act(MOM, 'sub-cancel');
at('2027-11-25T10:00'); v = act(MOM, 'sub-resume');
same([sentTo(v), sub(v.site).cancelled, charges(v.site).length], [did(MOM, 'resumed'), '', 0], 'resuming in the last month');
act(MOM, 'sub-cancel');
at('2027-12-02T10:00'); v = act(MOM, 'sub-resume', { sxp_once: 300 });
same([sentTo(v), sub(v.site).cancelled !== '', charges(v.site).length], [did(MOM, ''), true, 0], 'resuming in December');
hasNot(text(page(MOM).html), 'Resume Subscription', 'the page in December');

begin('Checkout after the last billing date'); at('2027-11-29T10:00');
o = order();
at('2027-11-30T23:00');
expect(/<button[^>]*id="pay"(?![^>]*disabled)/.test(visit('package-checkout', [`get=o:${o.token}`]).html), 'the Pay button on 30 November');
at('2027-12-01T08:00');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same([sentTo(v), v.site.http.length, pays(v.site).length], [`/package-checkout/?o=${o.token}&pay=closed`, 0, 0], 'Pay in December');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'get=pay:closed']).html), 'This package can no longer be paid for online. Please WhatsApp us on 063 881 8244.', 'the line in December');

// ---------- two packages for one learner, and a price that changes ----------
begin('two packages paid for one learner'); at('2027-01-20T10:00');
const o1 = order(['Mathematics']);
visit('package-checkout', [`get=o:${o1.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
// The family chooses again (another package is another order), pays that one, and then pays the page left open as well.
payFirst(order(), ['paystack=last']);
v = visit('package-checkout', [`get=o:${o1.token}`, 'get=back:1']);
same([subs(v.site).length, sub(v.site).price, orders(v.site).map(x => x.status).join(), enrolled(v.site, 61), mails(v.site, 'You are enrolled').length, mails(v.site, 'Refund needed: 2027 package: CAPS 1 Subject').length, Object.keys(v.site.users).length], [1, '500', 'cancelled,paid', 'Accounting|Mathematics', 1, 1, 2], 'a second package paid for the same learner');
m = mail1(v.site, 'Refund needed');
for (const line of ['Learner: Lerato Dlamini', 'What: 2027 package: CAPS 1 Subject, R300', 'Why: this learner already has a package, paid for under another order, so this one was not set up.'])
  has(m.message, line, 'the email about the second package');
same(sentTo(visit('package-checkout', [`get=o:${o1.token}`])), '/packages/', 'the Checkout of the package that was not set up');
at('2027-01-20T11:00'); v = hourly();
same([mails(v.site, 'Refund needed').length, subs(v.site).length], [1, 1], 'an hour after the second package was paid');

begin('a price that changed between two tries'); at('2027-01-20T10:00');
o = order();
visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
site = read(); site.meta[o.id]._sxp_price = '700'; write(site);
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=abandoned']);
same([pays(v.site).map(x => x.status).join(), pays(v.site).map(x => x.cents).join(), started(v.site).pop().body.amount], ['dropped,failed', '50000,70000', 70000], 'Pay after the price changed');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', 'paystack=last']);
same([subs(v.site).length, sub(v.site).price, sub(v.site).paid_level, pays(v.site).map(x => x.status).join()], [1, '700', '700', 'dropped,paid'], 'paid at the new price');
// The try at the old price is paid as well: that money is to go back.
at('2027-01-20T11:00'); v = hourly();
m = mail1(v.site, 'Refund needed: 2027 package: CAPS 2 Subjects');
for (const line of ['Learner: Lerato Dlamini', 'What: 2027 package: CAPS 2 Subjects, R500', `Paystack reference to refund: ${started(v.site)[0].body.reference}`, 'Why: it was paid at an earlier price of the package, so it does not count.'])
  has(m.message, line, 'the email about the try at the old price');
at('2027-01-20T12:00'); v = hourly();
same([mails(v.site, 'Refund needed').length, subs(v.site).length, pays(v.site)[0].watch, pays(v.site)[0].open], [1, 1, '0', ''], 'an hour after that');

// ---------- what staff see in WP Admin, and ending a subscription at once ----------
family('WP Admin: the two lists and the two screens');
const cells = html => [...html.matchAll(/<tr data-id="(\d+)">([\s\S]*?)<\/tr>/g)].map(r => [...r[2].matchAll(/<td class="[^"]*">([\s\S]*?)<\/td>/g)].map(c => text(c[1].replace(/<br>/g, ' | ')).trim()));
const adminList = (which, more = []) => visit('x', ['user=staff', `admin-page=shim_${which}_list`, ...more]);
const adminBox = (fn, id, more = []) => visit('x', ['user=staff', `admin-page=${fn}:${id}`, ...more]);
const endCode = id => crypto.createHash('md5').update('shim-nonce' + 'sxp_sub_end_' + id).digest('hex');
const endNow = (id, more = ['user=staff'], fields = { sxp_sub_end: '1' }) => visit('x', [`cron=save_post_sxp_sub:${id}`, ...post({ sxp_sub_end_nonce: endCode(id), ...fields }), ...more]);
s = sub(read()); p = pay(read(), 'January 2027');
v = adminList('sub');
same(v.html.match(/<tr><th>.*<\/th><\/tr>/)[0].replace(/<\/?t[rh]>/g, ' ').replace(/\s+/g, ' ').trim(), 'Learner Package Account Holder Status Card', 'the columns of the Subscriptions list');
same(cells(v.html), [['Lerato Dlamini', 'CAPS 2 Subjects, R500 per month | Grade 11: Mathematics, Accounting', 'Mpho Dlamini | mpho@example.com | Parent', 'Active | Next payment: R500 on 20 February 2027', 'Visa ending 4521']], 'the Subscriptions list');
v = adminList('payment');
same(cells(v.html), [['January 2027', 'Lerato Dlamini', 'R500', 'Paid | 20 January 2027', p.reference]], 'the Package Payments list');
v = adminBox('sxp_sub_admin_box', s.id);
t = text(v.html);
for (const line of ['Status Active . Next payment: R500 on 20 February 2027.', 'Learner Lerato Dlamini , lerato@example.com', 'Account Holder Mpho Dlamini , mpho@example.com (the parent)', 'Package CAPS 2 Subjects, R500 per month, for 2027', 'Subjects Grade 11: Mathematics, Accounting', 'Billing Date Paid on the 20th of each month', 'Paid Until 19 February 2027', 'Card Visa ending 4521', 'Came From the package order and the registration', `Payments For Amount Status Paid On Paystack Reference January 2027 R500 Paid 20 January 2027 ${p.reference}`, 'End This Subscription End this subscription now'])
  has(t, line, 'the subscription\'s screen');
expect(new RegExp(`<a href="/wp-admin/user-edit\\.php\\?user_id=61">Lerato Dlamini</a>`).test(v.html) && new RegExp(`<a href="/wp-admin/post\\.php\\?post=${p.id}&amp;action=edit">January 2027</a>`).test(v.html) && /<input type="checkbox" name="sxp_sub_end" value="1">/.test(v.html), 'the links and the tick box on the subscription\'s screen');
expect(!/AUTH_shim|_sxp_auth|authorization/i.test(v.html), 'the saved card\'s code is on the subscription\'s screen');
v = adminBox('sxp_payment_admin_box', p.id);
t = text(v.html);
for (const line of ['For January 2027', 'Kind A month of the package', 'Learner Lerato Dlamini', 'Amount R500', 'Status Paid', 'Fell Due 20 January 2027', 'Paid 20 January 2027, 10:00', 'Paid With Visa ending 4521', `Paystack Reference ${p.reference}`, `Receipt Number SXP-2701-${String(p.id).padStart(4, '0')}`, 'Belongs To the subscription and the package order', 'Nothing is changed here. A refund is made from the Paystack dashboard'])
  has(t, line, 'the payment\'s screen');
hasNot(t, 'Refund Needed', 'the screen of a payment paid once');
// A month that fails, as staff read it; and a second reference that was paid, for the refund.
at('2027-02-20T06:00'); hourly(['charge=failed']);
same(cells(adminList('sub').html)[0][3], "Payment Failed | February's payment is not paid. Classes close after 26 February 2027", 'the list while the days of grace run');
same(cells(adminList('payment').html).map(r => `${r[0]}: ${r[3]}`), ['January 2027: Paid | 20 January 2027', 'February 2027: Not paid'], 'the payments while February is unpaid');
at('2027-02-27T06:00'); hourly(['charge=failed']);
same(cells(adminList('sub').html)[0][3], "Classes Closed | February's payment is not paid", 'the list once the classes are closed');
act(MOM, 'sub-cancel');
same(cells(adminList('sub').html)[0][3], 'Cancelled | Classes are closed', 'the list once the family cancelled');
has(text(adminBox('sxp_sub_admin_box', s.id).html), 'Cancelled By the account holder on 27 February 2027', 'the screen of a cancelled subscription');

family('ending a subscription from WP Admin'); at('2027-02-20T06:00'); hourly(['charge=failed']);
s = sub(read());
// February is unpaid, and a try is open on Paystack's page.
v = act(MOM, 'sub-retry', {}, ['charge=failed']);
expect(/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), `Retry Payment with a card that fails went to "${sentTo(v)}"`);
let was = JSON.stringify(sub(read()));
// Who may: nobody without the screen's code, nobody but an administrator, and not without the tick.
endNow(s.id, ['user=staff'], { sxp_sub_end: '1', sxp_sub_end_nonce: 'wrong' });
endNow(s.id, ['user=made62']); endNow(s.id, ['user=made61']); endNow(s.id, ['user=tutor']); endNow(s.id, []);
endNow(s.id, ['user=staff'], {}); endNow(s.id, ['user=staff'], { sxp_sub_end: '0' });
same(JSON.stringify(sub(read())) === was, true, 'the subscription after forms that may not end it');
const mailsBefore = read().mail.length, chargesBefore = charges(read()).length;
v = endNow(s.id);
s = sub(v.site); p = pay(v.site, 'February 2027');
same([s.state, s.ended, s.stopped, s.auth, s.cancelled, p.status, p.watch, enrolled(v.site, 61), v.site.mail.length - mailsBefore], ['ended', '2027-02-20', '1', '', '', 'dropped', '1', '', 0], 'the subscription once staff ended it');
same(cells(adminList('sub').html)[0].slice(3), ['Ended | Ended by staff on 20 February 2027', 'No card saved'], 'the list once staff ended it');
same(cells(adminList('payment').html).map(r => `${r[0]}: ${r[3]}`), ['January 2027: Paid | 20 January 2027', 'February 2027: No longer owed'], 'the payments once staff ended it');
hasNot(adminBox('sxp_sub_admin_box', s.id).html, 'sxp_sub_end', 'the screen of an ended subscription offers to end it');
endNow(s.id);
same(sub(read()).ended, '2027-02-20', 'ending it a second time');
// The family: nothing more to pay, nothing to resume, and forms sent by hand change nothing.
t = text(page(MOM).html);
has(t, 'Your 2027 Subscription Has Ended No more payments will be taken.', 'the parent\'s page once staff ended it');
for (const word of ['Resume Subscription', 'Retry Payment', 'Change Package', 'Cancel Subscription', 'Edit Payment Method', 'Did Not Go Through'])
  hasNot(t, word, 'the parent\'s page once staff ended it');
hasNot(text(visit('dashboard', ['user=made62']).html), 'Retry Payment', 'the parent\'s Home once staff ended it');
was = JSON.stringify(sub(read()));
for (const [form, fields] of [['sub-resume', { sxp_once: 500 }], ['sub-retry', {}], ['sub-change', { sxp_subjects: ['Mathematics'] }], ['sub-cancel', {}], ['sub-card', {}]]) v = act(MOM, form, fields);
same([JSON.stringify(sub(v.site)) === was, charges(v.site).length - chargesBefore, started(v.site).length], [true, 0, 2], 'forms sent by hand once staff ended it');
// No card is charged again, whatever the day.
for (const day of ['2027-02-23T06:00', '2027-02-26T06:00', '2027-03-20T06:00', '2027-04-20T06:00']) { at(day); v = hourly(['paystack=abandoned']); }
same([charges(v.site).length - chargesBefore, mails(v.site, 'did not go through').length, mails(v.site, 'classes are closed').length, pays(v.site).length], [0, 1, 0, 2], 'the hourly runs once staff ended it');

family('a payment that comes in after staff ended the subscription'); at('2027-02-20T06:00'); hourly(['charge=failed']);
s = sub(read());
act(MOM, 'sub-retry', {}, ['charge=failed']);
endNow(s.id);
// The page on Paystack was left open, and is paid an hour later.
at('2027-02-20T07:10'); v = hourly(['paystack=last']);
p = pay(v.site, 'February 2027'); s = sub(v.site);
m = mail1(v.site, 'Refund needed: February 2027');
same([p.status, p.extra, p.open, p.watch, s.state, s.next, enrolled(v.site, 61), mails(v.site, 'Refund needed').length, mails(v.site, 'Receipt: February').length], ['dropped', started(v.site).pop().body.reference, '', '0', 'ended', '2027-02-20', '', 1, 0], 'February paid after staff ended the subscription');
for (const line of ['Learner: Lerato Dlamini', 'What: February 2027, R500', `Paystack reference to refund: ${p.extra}`, 'Why: the subscription was ended in WP Admin before this payment came in, so it does not count.'])
  has(m.message, line, 'the email about the late payment');
has(text(adminBox('sxp_payment_admin_box', p.id).html), `Refund Needed This was paid more than once, or after it was no longer owed. Refund from the Paystack dashboard: ${p.extra}`, 'the screen of the late payment');
same(cells(adminList('payment').html)[1][3], 'No longer owed | Refund needed', 'the list with the late payment');
at('2027-02-20T08:10'); v = hourly(['paystack=last']);
same(mails(v.site, 'Refund needed').length, 1, 'an hour later');
// The family can choose a package again: a new order, a new subscription, and the old one stays ended.
at('2027-03-01T10:00');
o = order(['Mathematics']);
v = payFirst(o, ['paystack=last']);
same([subs(v.site).map(x => x.state).join(), subs(v.site).pop().subjects, subs(v.site).pop().price, enrolled(v.site, 61)], ['ended,running', 'Mathematics', '300', 'Mathematics'], 'a new package after staff ended the first');
has(text(page(MOM).html), 'CAPS 1 Subject R300 per month Active', 'the parent\'s page with the new package');

family('a subscription moved to the bin');
s = sub(read());
v = visit('x', ['user=staff', `cron=wp_trash_post:${s.id}`]);
same([sub(v.site).state, sub(v.site).stopped, sub(v.site).auth, enrolled(v.site, 61)], ['ended', '1', '', ''], 'the subscription as it goes to the bin');
at('2027-02-20T06:00'); v = hourly();
same(charges(v.site).length, 0, 'card charges after the subscription went to the bin');
// A package order's screen is no place to end anything.
v = visit('x', ['user=staff', `cron=wp_trash_post:${o.id}`]);
same(subs(v.site).length, 1, 'binning something else');

// ---------- what the rest of the dashboard says once there is a package ----------
family('Help, the menu and Home with a package');
const asked = html => [...html.matchAll(/<details class="fold"><summary><span>([^<]*)<\/span>/g)].map(x => unescape(x[1])).join('|');
const links = (html, nav) => [...((html.match(new RegExp(`<nav${nav}>([\\s\\S]*?)</nav>`)) || [])[1] || '').matchAll(/<a([^>]*)>/g)].map(x => `${(x[1].match(/data-key="([^"]*)"/) || [])[1] || ''} ${(x[1].match(/href="([^"]*)"/) || [])[1] || ''}${/aria-disabled="true"/.test(x[1]) ? ' off' : ''}`).filter(x => /^subscription/.test(x)).join();
const account = html => [...html.matchAll(/<a role="menuitem"( href="([^"]*)")?( aria-disabled="true")?><svg[^>]*>[\s\S]*?<\/svg>([^<]*)<\/a>/g)].map(x => `${x[4]} ${unescape(x[2] || '')}${x[3] ? 'off' : ''}`).join();
v = visit('help', ['user=made62']);
same(asked(v.html), 'How do I see how Lerato is doing?|How do I change the package or the subjects?|A payment did not go through. What now?|Where do I find my receipts?|How do I change my details or my password?', "the parent's questions on Help");
has(text(v.html), 'Open Subscription and choose Change Package. Tick the subjects Lerato takes. The package follows the number of subjects.', "the parent's answer on changing the package");
same([links(v.html, ' aria-label="Dashboard"'), links(v.html, ' class="tabbar" aria-label="Dashboard"'), account(v.html).split(',').slice(0, 2).join()], ['subscription /subscription/', 'subscription /subscription/', 'Account Settings /account-settings/,Subscription /subscription/'], "the parent's links to Subscription");
v = visit('help', ['user=made61']);
same(asked(v.html), 'How do I join a live lesson?|Where do I find the recording of a lesson?|How do I hand in an assignment?|Where are the past papers and worksheets?|How do I change my details or my password?|Who can change my package or my subjects?', "the learner's questions on Help");
has(text(v.html), 'Only your parent or guardian can, from their own dashboard. You can see the package under Account Settings, on the Subscription tab.', "the learner's answer on who changes the package");
same([links(v.html, ' aria-label="Dashboard"'), account(v.html).split(',').slice(0, 2).join()], ['', 'Account Settings /account-settings/,Subscription /account-settings/?tab=subscription'], "the learner's links to Subscription");
// Home: nothing to say while the month is paid; a notice with Retry Payment once it is not.
v = visit('dashboard', ['user=made62']);
has(text(v.html), 'Subscription CAPS 2 Subjects R500 per month. The next payment is on 20 February 2027. Manage Subscription', "the Subscription part of the parent's Home");
hasNot(v.html, 'id="pay-notice"', 'Home while the month is paid');
v = visit('dashboard', ['user=made61']);
hasNot(text(v.html), 'per month', "the learner's Home speaks of the package");
at('2027-02-20T10:00'); hourly(['charge=failed']);
v = visit('dashboard', ['user=made62']);
has(text(v.html), "February's Payment Did Not Go Through We could not take R500 from your card ending 4521 on 20 February. Retry the payment to keep Lerato's classes open. Retry Payment Upcoming Live Lessons", 'the notice on Home once the month failed');
has(text(v.html), "Subscription CAPS 2 Subjects R500 per month. February's payment is still to be paid. Manage Subscription", 'the Subscription part of Home once the month failed');
expect(/<div id="pay-notice"><div class="card notice bad">/.test(v.html) && /data-act="retry"/.test(v.html) && /name="sxp_sub_nonce"/.test(v.html), 'the notice on Home has no Retry Payment button that sends a form');
v = visit('dashboard', ['user=made61']);
hasNot(v.html, 'data-act="retry"', "the learner's Home offers Retry Payment");
// A learner who holds the account: the answer about a parent is not for them.
family('Help for a learner who pays for themself', '2027-01-20T10:00', ['Mathematics', 'Accounting'], 'learner');
v = visit('help', ['user=made61']);
same(asked(v.html), 'How do I join a live lesson?|Where do I find the recording of a lesson?|How do I hand in an assignment?|Where are the past papers and worksheets?|How do I change my details or my password?', 'the questions for a learner who pays for themself');

// ---------- a chosen charge day (the owner, 18 Dec) ----------
// "When would you like to be charged?" The first payment is always the full monthly price and covers 30 days
// ("1st payment is always the full amount, second payment can differ"; "each payment is access for 30 days").
// The second payment is taken on the chosen day and covers only the days from the end of those 30 days to the
// chosen day a month on, at the monthly price divided by 30 for each day. The full price follows on that day.
const SECOND = '19 to 25 February 2027';
// What the Change Package sheet says for a number of subjects (the page hands the words to its script).
const words = (html, n) => ((JSON.parse((html.match(/<script type="application\/json" id="sub-data">([\s\S]*?)<\/script>/) || [])[1] || '{}').change || {}).counts || {})[n] || {};
// A family that bought on 20 January and chose the 26th: 30 days to 18 February, then R117 on 26 January.
function chosen(name, charge = '26') {
  begin(name); at('2027-01-20T10:00');
  const o = order(['Mathematics', 'Accounting'], 'parent', {}, charge);
  const v = payFirst(o);
  expect(sub(v.site).state === 'running', 'the first payment did not make a subscription');
  return o;
}
begin('a chosen charge day: the first payment is the full price');
at('2027-01-20T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '26');
same(o.charge, '26', 'the answer saved with the order');
v = visit('package-checkout', [`get=o:${o.token}`]);
t = text(v.html);
for (const line of ["Monthly subscription R500 per month You'll be taken to Paystack", "Today's payment covers 30 days, to 18 February 2027. The second payment is R117 on 26 January 2027, for 19 to 25 February 2027. From 26 February 2027, R500 is taken from the same card on the 26th of each month."])
  has(t, line, 'Checkout with a chosen charge day');
hasNot(t, 'To pay today', 'Checkout with a chosen charge day');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
call = started(v.site).pop();
same([call.body.amount, pays(v.site).length, pays(v.site)[0].period, pays(v.site)[0].until], [50000, 1, '', ''], 'what Paystack was asked for with a chosen charge day');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1']);
p = pays(v.site)[0]; s = sub(v.site);
same([p.status, p.cents, p.what, p.period, p.due, s.day, s.pick, s.next, s.paid_until, s.part, s.price, s.paid_level, enrolled(v.site, 61)], ['paid', '50000', 'January 2027', '2027-01-20', '2027-01-20', '26', '26', '2027-01-26', '2027-02-18', '7', '500', '500', 'Accounting|Mathematics'], 'the subscription after the first payment');
m = welcome(v.site, 'the email after the first payment');
for (const line of ["Thank you. We received R500 for Lerato's package, and Lerato is enrolled.", 'Our payments work a little differently from most, so this email explains them step by step. It is worth keeping.', 'CAPS 2 Subjects, R500 per month',
  'You chose the 25th to the 28th, so we charge you on the 26th of each month, when the money is in your account.', 'Your charge day is the 26th of each month.', 'If your pay day changes, WhatsApp us on 063 881 8244 and we will move your charge day.',
  '1. Paid on 20 January 2027: R500', 'Your first payment is always the full monthly price. It covers 30 days of classes, 20 January to 18 February 2027.', '2. 26 January 2027: R117',
  'A smaller, once-off payment that moves you onto your pay day. It covers only 19 to 25 February 2027, the 7 days between your first 30 days and your first full payment on the 26th. It is your monthly price divided by 30, for each of those days, to the nearest rand.',
  '3. 26 February 2027, and then the 26th of each month: R500', 'From here every payment is the full monthly price, and covers the month of classes that starts on that day. The last payment of the year is in November.', 'No day is paid for twice.'])
  has(m.alt, line, 'the email after the first payment');
expect(m.message.includes('>The 26th Of Each Month</div>'), 'the email after the first payment: the charge day is not shown in the highlighted box');
has(mail1(v.site, 'New package').message, 'Next payment: R117 on 26 January 2027', 'the email to staff');
t = text(page(MOM).html);
for (const line of ['Next payment R117 on 26 January 2027', 'Payment Method Visa ending 4521 Paid on the 26th of each month', 'January 2027 Paid on 20 January 2027 R500 Paid Receipt'])
  has(t, line, 'the Subscription page after the first payment');
has(text(visit('dashboard', ['user=made62']).html), 'R500 per month. The next payment is R117 on 26 January 2027.', "the Subscription card on the parent's Home");
has(text(page(MOM, ['get=sheet:receipt-0']).html), 'R500 was paid on 20 January 2027 for January 2027, with the Visa ending 4521.', 'the receipt of the first payment');
has(text(visit('x', ['user=staff', `admin-page=sxp_sub_admin_box:${s.id}`]).html), 'Paid on the 26th of each month. Chosen on the plan form', "the subscription's screen in WP Admin");
has(text(visit('x', ['user=staff', `admin-page=sxp_order_box:${o.id}`]).html), 'Charge Date On the 25th to the 28th', "the order's screen in WP Admin");
// The chosen day: the second payment, for the days the first 30 do not reach.
at('2027-01-25T23:30'); v = hourly();
same(charges(v.site).length, 0, 'the day before the chosen day');
at('2027-01-26T00:30'); v = hourly();
p = pay(v.site, SECOND); s = sub(v.site);
same([charges(v.site).length, charges(v.site)[0].body.amount, p.status, p.cents, p.period, s.next, s.paid_until, s.day, s.pick, s.part, s.paid_level], [1, 11700, 'paid', '11700', '2027-01-26', '2027-02-26', '2027-02-25', '26', '26', '', '500'], 'the second payment, on the chosen day');
m = mail1(v.site, 'Receipt: ' + SECOND);
for (const line of ["We received R117 for Lerato's package on 26 January 2027, from your Visa ending 4521.", `For: ${SECOND}, CAPS 2 Subjects`, 'The next payment of R500 is on 26 February 2027.'])
  has(m.message, line, 'the receipt of the second payment');
t = text(page(MOM).html);
has(t, `${SECOND} Paid on 26 January 2027 R117 Paid Receipt January 2027 Paid on 20 January 2027 R500 Paid Receipt`, 'the two payments in the list');
has(t, 'Next payment R500 on 26 February 2027', 'the Subscription page after the second payment');
at('2027-01-27T00:30'); v = hourly();
same(charges(v.site).length, 1, 'the day after the second payment');
// The full price, on the chosen day of each month from then on.
at('2027-02-26T00:30'); v = hourly();
p = pay(v.site, 'February 2027'); s = sub(v.site);
same([charges(v.site).length, charges(v.site)[1].body.amount, p.status, s.next, s.paid_until, s.part], [2, 50000, 'paid', '2027-03-26', '2027-03-25', ''], 'the first full month on the chosen day');
// A month that fails on a chosen day and is paid after the days of grace: the billing day moves to the day it is paid.
at('2027-03-26T00:30'); v = hourly(['charge=failed']);
for (const day of ['2027-03-27T00:30', '2027-03-28T00:30', '2027-03-31T00:30', '2027-04-02T00:30']) { at(day); v = hourly(['charge=failed']); }
same([charges(v.site).length, enrolled(v.site, 61), pay(v.site, 'March 2027').cents], [5, '', '56000'], 'a failed month on a chosen day');
at('2027-04-06T12:00'); v = act(MOM, 'sub-retry');
s = sub(v.site);
same([s.day, s.pick, s.next, s.paid_until, enrolled(v.site, 61)], ['6', '', '2027-05-06', '2027-05-05', 'Accounting|Mathematics'], 'paid after the days of grace on a chosen day');

// The second payment fails: the first payment's 30 days are still running, so the classes stay open to their end.
chosen('a chosen charge day: the second payment fails and is paid in time');
at('2027-01-26T00:30'); v = hourly(['charge=failed']);
p = pay(v.site, SECOND);
same([p.status, p.cents, p.period, sub(v.site).next, sub(v.site).part, enrolled(v.site, 61)], ['failed', '11700', '2027-01-26', '2027-01-26', '7', 'Accounting|Mathematics'], 'the second payment fails');
m = mail1(v.site, 'did not go through');
same(m.subject, "January's payment did not go through", 'the subject of the notice');
for (const line of ["We could not take R117 from your card ending 4521 on 26 January 2027 for Lerato's package.", 'We also try the card again on 28 January and 31 January.', "Lerato's classes stay open until 18 February 2027. If the payment has not been made by then, the classes close until it is."])
  has(m.message, line, 'the notice that the second payment failed');
t = text(page(MOM).html);
for (const line of ["January's Payment Did Not Go Through", 'We could not take R117 from your card ending 4521 on 26 January.', "Retry the payment to keep Lerato's classes open.", 'R117 for January is still to be paid'])
  has(t, line, 'the Subscription page while the second payment is unpaid');
has(text(visit('x', ['user=staff', `admin-page=sxp_sub_admin_box:${sub(v.site).id}`]).html), "January's payment is not paid. Classes close after 18 February 2027", "the subscription's screen in WP Admin");
at('2027-01-27T00:30'); v = hourly(['charge=failed']);
same([pay(v.site, SECOND).cents, pay(v.site, SECOND).fee], ['17700', '6000'], 'the late payment fee joins the second payment');
for (const day of ['2027-01-28T00:30', '2027-01-31T00:30', '2027-02-05T00:30']) { at(day); v = hourly(['charge=failed']); }
same([charges(v.site).length, enrolled(v.site, 61), mails(v.site, 'classes are closed').length, mails(v.site, 'did not go through').length], [3, 'Accounting|Mathematics', 0, 1], 'after the days of grace, with paid days left');
at('2027-02-10T12:00'); v = act(MOM, 'sub-retry');
p = pay(v.site, SECOND); s = sub(v.site);
same([sentTo(v), p.status, p.cents, p.period, s.day, s.pick, s.next, s.paid_until, s.part, s.paid_level], [did(MOM, 'paid'), 'paid', '17700', '2027-01-26', '26', '26', '2027-02-26', '2027-02-25', '', '500'], 'the second payment paid late, while the classes are open');

// Still unpaid when the 30 days are over: the classes close, and the days it pays for start on the day it is paid.
chosen('a chosen charge day: the second payment is paid after the classes closed');
at('2027-01-26T00:30'); hourly(['charge=failed']);
at('2027-02-18T23:30'); v = hourly(['charge=failed']);
same([enrolled(v.site, 61), mails(v.site, 'classes are closed').length], ['Accounting|Mathematics', 0], 'the last of the 30 days');
at('2027-02-19T00:30'); v = hourly(['charge=failed']);
same([enrolled(v.site, 61), mails(v.site, 'classes are closed').length], ['', 1], 'the day after the 30 days');
has(mails(v.site, 'classes are closed')[0].message, "January's payment of R177, which includes the once-off late payment fee of R60, for Lerato's package has not been made", 'the notice that classes are closed');
has(text(page(MOM).html), "Retry the payment to open Lerato's classes again.", 'the Subscription page once the classes are closed');
at('2027-02-20T00:30'); v = hourly(['charge=failed']);
same(mails(v.site, 'classes are closed').length, 1, 'the notice is sent once');
at('2027-02-22T12:00'); v = act(MOM, 'sub-retry');
p = pays(v.site).filter(x => x.kind === 'month').pop(); s = sub(v.site);
same([p.status, p.cents, p.what, p.period, s.day, s.pick, s.next, s.paid_until, s.part, enrolled(v.site, 61)], ['paid', '17700', '22 to 28 February 2027', '2027-02-22', '1', '', '2027-03-01', '2027-02-28', '', 'Accounting|Mathematics'], 'the second payment paid after the classes closed');
at('2027-03-01T00:30'); v = hourly();
same([charges(v.site).pop().body.amount, pay(v.site, 'March 2027').status, sub(v.site).next], [50000, 'paid', '2027-04-01'], 'the full price follows');

// A change of package before the second payment: the second payment is worked out at the new price.
chosen('a chosen charge day: a bigger package before the second payment');
at('2027-01-22T12:00'); v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'] });
has(text(v.html), 'Pay R200 now, once, for the bigger package. Your next payment is R163 on 26 January 2027, the same date as before.', 'the sheet about a bigger package');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'], sxp_once: 200 });
s = sub(v.site);
same([sentTo(v), s.price, s.paid_level, s.part, s.next], [did(MOM, 'changed'), '700', '700', '7', '2027-01-26'], 'the bigger package');
has(text(page(MOM).html), 'Next payment R163 on 26 January 2027', 'the Subscription page after the change');
at('2027-01-26T00:30'); v = hourly();
s = sub(v.site);
same([charges(v.site).pop().body.amount, pay(v.site, SECOND).cents, s.paid_level, s.next], [16300, '16300', '700', '2027-02-26'], 'the second payment at the new price');
chosen('a chosen charge day: a smaller package before the second payment');
at('2027-01-22T12:00');
same(words(page(MOM).html, 1).money, 'The change happens today. The lower price starts with your next payment on 26 January 2027.', 'the sheet about a smaller package');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics'] });
at('2027-01-26T00:30'); v = hourly();
same([sub(v.site).price, charges(v.site).pop().body.amount, sub(v.site).paid_level], ['300', 7000, '300'], 'the second payment at the lower price');
chosen('a chosen charge day: a bigger package while the second payment is unpaid');
at('2027-01-26T00:30'); hourly(['charge=failed']);
at('2027-01-27T00:30'); hourly(['charge=failed']);
at('2027-01-27T12:00');
same([words(page(MOM).html, 3).money, words(page(MOM).html, 1).money], ["January has not been paid yet, so January's payment becomes R163, plus the R60 late payment fee.", "January has not been paid yet, so January's payment becomes R70, plus the R60 late payment fee."], 'the sheet while the second payment is unpaid');
v = act(MOM, 'sub-change', { sxp_subjects: ['Mathematics', 'Accounting', 'Geography'] });
same([sub(v.site).price, pay(v.site, SECOND).cents, pay(v.site, SECOND).fee], ['700', '22300', '6000'], 'the unpaid second payment takes the new price');

// Cancelled before the second payment: nothing more is taken, and the 30 days that were paid for run out.
chosen('a chosen charge day: cancelled before the second payment');
at('2027-01-22T12:00');
has(text(page(MOM, ['get=sheet:cancel']).html), 'access to classes and recordings until 18 February 2027. No more payments will be taken.', 'the Cancel sheet');
v = act(MOM, 'sub-cancel');
has(text(page(MOM).html), 'access to classes and recordings until 18 February 2027. No more payments will be taken.', 'the Subscription page after cancelling');
at('2027-01-26T00:30'); v = hourly();
at('2027-02-18T23:30'); v = hourly();
same([charges(v.site).length, sub(v.site).state, enrolled(v.site, 61)], [0, 'running', 'Accounting|Mathematics'], 'the last paid day after cancelling');
at('2027-02-19T00:30'); v = hourly();
same([charges(v.site).length, sub(v.site).state, sub(v.site).ended, enrolled(v.site, 61)], [0, 'ended', '2027-02-19', ''], 'the day after the paid days');
// Cancelled while the second payment is unpaid: the paid days are still the family's.
chosen('a chosen charge day: cancelled while the second payment is unpaid');
at('2027-01-26T00:30'); hourly(['charge=failed']);
at('2027-01-27T12:00');
has(text(page(MOM, ['get=sheet:cancel']).html), 'access to classes and recordings until 18 February 2027. No more payments will be taken.', 'the Cancel sheet while the second payment is unpaid');
v = act(MOM, 'sub-cancel');
t = text(page(MOM).html);
has(t, 'access to classes and recordings until 18 February 2027. No more payments will be taken.', 'the Subscription page after cancelling with the second payment unpaid');
has(t, 'Ends on 18 February 2027', 'the Package card after cancelling with the second payment unpaid');
at('2027-02-10T00:30'); v = hourly(['charge=failed']);
same([charges(v.site).length, enrolled(v.site, 61)], [1, 'Accounting|Mathematics'], 'after cancelling, nothing more is tried');

begin('a chosen charge day with lessons still to start', { first_day: '2027-01-18' });
at('2027-01-05T09:00');
o = order(['Mathematics'], 'learner', {}, '1');
t = text(visit('package-checkout', [`get=o:${o.token}`]).html);
for (const line of ["Monthly subscription R300 per month You'll be taken to Paystack", "Lessons start on 18 January 2027. Today's payment covers 30 days from then, to 16 February 2027. The second payment is R120 on 1 February 2027, for 17 to 28 February 2027. From 1 March 2027, R300 is taken from the same card on the 1st of each month."])
  has(t, line, 'Checkout before lessons start, with a chosen charge day');
v = payFirst(o);
p = pays(v.site)[0]; s = sub(v.site);
same([p.status, p.cents, p.what, p.period, p.due, s.day, s.pick, s.next, s.paid_until, s.part], ['paid', '30000', 'January 2027', '2027-01-18', '2027-01-05', '1', '1', '2027-02-01', '2027-02-16', '12'], 'paid before lessons start, with a chosen charge day');
at('2027-01-18T00:30'); v = hourly();
same(charges(v.site).length, 0, 'the first day of lessons');
at('2027-02-01T00:30'); v = hourly();
same([charges(v.site).length, charges(v.site)[0].body.amount, pay(v.site, '17 to 28 February 2027').status, sub(v.site).next, sub(v.site).paid_until], [1, 12000, 'paid', '2027-03-01', '2027-02-28'], 'the second payment, on the 1st');
at('2027-03-01T00:30'); v = hourly();
same([charges(v.site).length, charges(v.site)[1].body.amount, sub(v.site).next], [2, 30000, '2027-04-01'], 'the first full month, on the 1st');

begin('a chosen charge day that is the day the package is bought, or a month away');
at('2027-01-16T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '16');
t = text(visit('package-checkout', [`get=o:${o.token}`]).html);
has(t, 'The next payment is taken from the same card on 16 February 2027, and then on the 16th of each month.', 'Checkout on the chosen day itself');
hasNot(t, 'second payment', 'Checkout on the chosen day itself');
v = payFirst(o);
p = pays(v.site)[0]; s = sub(v.site);
same([p.cents, p.what, p.period, s.day, s.pick, s.next, s.paid_until, s.part], ['50000', 'January 2027', '2027-01-16', '16', '16', '2027-02-16', '2027-02-15', ''], 'bought on the chosen day');
begin('a chosen charge day one day before the day the package is bought');
at('2027-01-17T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '16');
t = text(visit('package-checkout', [`get=o:${o.token}`]).html);
has(t, 'The next payment is taken from the same card on 16 February 2027, and then on the 16th of each month.', 'Checkout the day after the chosen day');
hasNot(t, 'second payment', 'Checkout the day after the chosen day');
v = payFirst(o);
same([pays(v.site)[0].cents, sub(v.site).day, sub(v.site).next, sub(v.site).paid_until, sub(v.site).part], ['50000', '16', '2027-02-16', '2027-02-15', ''], 'bought the day after the chosen day');
at('2027-02-16T00:30'); v = hourly();
same([charges(v.site)[0].body.amount, pay(v.site, 'February 2027').status], [50000, 'paid'], 'a full second payment a month on');
begin('a chosen charge day the day after the package is bought');
at('2027-01-15T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '16');
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), "Today's payment covers 30 days, to 13 February 2027. The second payment is R33 on 16 January 2027, for 14 to 15 February 2027. From 16 February 2027, R500 is taken from the same card on the 16th of each month.", 'Checkout the day before the chosen day');
v = payFirst(o);
same([pays(v.site)[0].cents, sub(v.site).next, sub(v.site).paid_until, sub(v.site).part], ['50000', '2027-01-16', '2027-02-13', '2'], 'bought the day before the chosen day');
at('2027-01-16T00:30'); v = hourly();
same([charges(v.site)[0].body.amount, pay(v.site, '14 to 15 February 2027').status, sub(v.site).next, sub(v.site).paid_until], [3300, 'paid', '2027-02-16', '2027-02-15'], 'a second payment for two days');
// One day: a 30-day month, bought the day before the chosen day.
begin('a chosen charge day: a second payment for one day');
at('2027-04-15T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '16');
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), "Today's payment covers 30 days, to 14 May 2027. The second payment is R17 on 16 April 2027, for 15 May 2027. From 16 May 2027, R500 is taken from the same card on the 16th of each month.", 'Checkout with a second payment for one day');
// Around February the chosen day comes round twice inside the 30 days: nothing is taken on its first date.
begin('a chosen charge day at the end of January');
at('2027-01-31T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '1');
t = text(visit('package-checkout', [`get=o:${o.token}`]).html);
has(t, 'The next payment is taken from the same card on 1 March 2027, and then on the 1st of each month.', 'Checkout on 31 January for the 1st');
hasNot(t, 'second payment', 'Checkout on 31 January for the 1st');
v = payFirst(o);
same([pays(v.site)[0].cents, pays(v.site)[0].what, sub(v.site).day, sub(v.site).pick, sub(v.site).next, sub(v.site).paid_until, sub(v.site).part], ['50000', 'January 2027', '1', '1', '2027-03-01', '2027-02-28', ''], 'bought on 31 January for the 1st');
at('2027-02-01T00:30'); v = hourly();
same(charges(v.site).length, 0, 'nothing is taken on 1 February');
at('2027-03-01T00:30'); v = hourly();
same([charges(v.site).length, charges(v.site)[0].body.amount], [1, 50000], 'the full price on 1 March');
// In November the second payment can be the year's last, and nothing is planned after 30 November.
begin('a chosen charge day in November');
at('2027-11-10T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '26');
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), "Today's payment covers 30 days, to 9 December 2027. The second payment is R267 on 26 November 2027, for 10 to 25 December 2027. It is the last payment of the year.", 'Checkout in November');
v = payFirst(o);
m = welcome(v.site, 'the email in November').alt;
for (const line of ['2. 26 November 2027: R267', 'A smaller, once-off payment that moves you onto your pay day. It covers only 10 to 25 December 2027. It is your monthly price divided by 30, for each of those days, to the nearest rand. It is the last payment of the year.'])
  has(m, line, 'the email in November');
hasNot(m, '3. ', 'the email in November');
at('2027-11-26T00:30'); v = hourly();
s = sub(v.site);
same([charges(v.site)[0].body.amount, s.next, s.paid_until], [26700, '2027-12-26', '2027-12-25'], 'the second payment in November');
has(text(page(MOM).html), 'No more payments this year. Paid until 25 December 2027', 'the Subscription page after the last payment');
at('2027-12-26T00:30'); v = hourly();
same([charges(v.site).length, sub(v.site).state], [1, 'ended'], 'the year runs out');
begin('a chosen charge day after the last billing date');
at('2027-11-27T10:00');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '1');
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), 'This payment covers 27 November 2027 to 26 December 2027. It is the last payment of the year.', 'Checkout after the last billing date');
v = payFirst(o);
same([sub(v.site).next, sub(v.site).paid_until, sub(v.site).part], ['2027-12-01', '2027-12-26', ''], 'bought after the last billing date');
at('2027-12-01T00:30'); v = hourly();
same(charges(v.site).length, 0, 'nothing is taken in December');

// The first payment is the same amount whichever day it is paid on: the record made on the first day is used.
begin('a chosen charge day: the first payment is started on one day and paid on another');
at('2027-01-20T23:50');
o = order(['Mathematics', 'Accounting'], 'parent', {}, '26');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', 'paystack=abandoned']);
same([pays(v.site).length, pays(v.site)[0].cents, pays(v.site)[0].status, subs(v.site).length], [1, '50000', 'failed', 0], 'left without paying');
at('2027-01-21T08:00');
has(text(visit('package-checkout', [`get=o:${o.token}`, 'paystack=abandoned']).html), "Today's payment covers 30 days, to 19 February 2027. The second payment is R100 on 26 January 2027, for 20 to 25 February 2027.", 'Checkout the next day');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn(), 'paystack=abandoned']);
call = started(v.site).pop();
same([pays(v.site).length, call.body.amount], [1, 50000], 'Pay with Paystack the next day');
v = visit('package-checkout', [`get=o:${o.token}`, 'get=back:1', 'paystack=last']);
p = pays(v.site)[0]; s = sub(v.site);
same([p.status, p.what, p.period, s.next, s.paid_until, s.day, s.part, mails(v.site, 'Refund needed').length], ['paid', 'January 2027', '2027-01-21', '2027-01-26', '2027-02-19', '26', '6', 0], 'paid the next day');
// An order saved before the question was asked is charged as before: on the day the package is bought.
begin('an order with no answer about the charge date');
at('2027-01-20T10:00');
o = order();
{ const site = read(); delete site.meta[o.id]._sxp_charge; write(site); }
has(text(visit('package-checkout', [`get=o:${o.token}`]).html), 'The next payment is taken from the same card on 20 February 2027, and then on the 20th of each month.', 'Checkout of an order with no answer');
v = payFirst(o);
same([pays(v.site)[0].cents, sub(v.site).day, sub(v.site).pick || '', sub(v.site).next], ['50000', '20', '', '2027-02-20'], 'an order with no answer about the charge date');


// Every story ran without a card code, a key or a card number being written to an email or a page.
for (let i = 1; i <= stories; i++) {
  const kept = JSON.parse(fs.readFileSync(path.join(out, `site-${i}.json`), 'utf8'));
  if (/AUTH_shim|sk_test|sk_live/.test(JSON.stringify([kept.mail, kept.posts, kept.meta, kept.usermeta || {}]))) errors.push(`story ${i}: a card code or the key is kept in the open`);
}
for (let i = 1; i <= visits; i++) {
  const file = path.join(out, `visit-${i}.html`);
  if (fs.existsSync(file) && /AUTH_shim|sk_test_|sk_live_/.test(fs.readFileSync(file, 'utf8'))) errors.push(`visit ${i}: a card code or the key is on the page`);
}

// ---------- one screen for a family (owner, 22 Dec: close the gaps) ----------
// The box "This Family" on a registration's screen in WP Admin: the accounts, the package, its payments, the
// courses and the marks, each with a link to where it is changed. It only reads.
begin('one screen for a family'); at('2027-01-20T10:00');
o = order();
const famBox = (more = ['user=staff']) => visit('x', [`admin-page=sxp_family_box:${o.registration}`, ...more]);
v = famBox();
t = text(v.html);
has(t, "Learner's Account None yet. The learner gets an account with the first package payment.", 'the box before any package');
has(t, 'Package None yet.', 'the box before any package');
hasNot(t, 'Payments', 'the box before any package');
v = payFirst(o);
const famBefore = JSON.stringify([v.site.posts, v.site.meta, v.site.usermeta]);
v = famBox();
t = text(v.html).replace(/ ([,:])/g, '$1');   // a name is a link, so its comma or colon follows the link's end
for (const line of ["Learner's Account Lerato Dlamini, lerato@example.com", "Parent's Account Mpho Dlamini, mpho@example.com", 'Package CAPS 2 Subjects, R500 a month Active. Next payment: R500 on 20 February 2027.', 'Payments January 2027: R500, Paid', 'Courses CAPS Grade 11 Mathematics: No steps in this course yet.', 'CAPS Grade 11 Accounting: No steps in this course yet.'])
  has(t, line, 'the box for a family with a package');
hasNot(t, 'Marks', 'the box for a family with no quiz or assignment');
expect(/<a href="[^"]*user-edit\.php\?user_id=61[^"]*">Lerato Dlamini<\/a>/.test(v.html) && /<a href="[^"]*post=\d+[^"]*action=edit[^"]*">CAPS 2 Subjects, R500 a month<\/a>/.test(v.html) && /<a href="[^"]*post=\d+[^"]*action=edit[^"]*">January 2027: R500, Paid<\/a>/.test(v.html) && /<a href="\/my-courses\/\?class=caps-11-mathematics">CAPS Grade 11 Mathematics<\/a>/.test(v.html), `the box's links: ${(v.html.match(/<a href="[^"]*"/g) || []).join(' ')}`);
same(JSON.stringify([v.site.posts, v.site.meta, v.site.usermeta]), famBefore, 'the box changed something');
// a registration that is not there prints nothing
same(visit('x', ['admin-page=sxp_family_box:99999', 'user=staff']).html.trim(), '', 'the box for a registration that is not there');

// ---------- the year at a glance (owner, 22 Dec: close the gaps) ----------
// WP Admin, Registrations, Overview: counts of registrations and packages, who is behind, what the package
// payments brought in each month, and the learners in each class. It only reads.
begin('the year at a glance'); at('2027-01-20T10:00');
const glance = (more = ['user=staff']) => visit('x', ['admin-page=sxp_overview_page', ...more]);
t = text(glance().html);
for (const line of ['Overview Of 2027', 'No registrations for 2027 yet.', 'No packages for 2027 yet.', 'Nobody is behind with a payment.', 'No package payment has been received yet.', 'No class has a learner yet.'])
  has(t, line, 'the overview of an empty site');
same(glance(['user=tutor']).html.trim(), '', 'the overview for someone who is not an administrator');
// two families: one pays and stays paid, the other's second payment fails
payFirst(order());
payFirst(order(['Mathematics'], 'parent', OTHER));
at('2027-02-20T00:40'); v = hourly(['charge=failed', 'paystack=abandoned']);
const glanceBefore = JSON.stringify([v.site.posts, v.site.meta, v.site.usermeta, v.site.options]);
v = glance();
t = text(v.html);
for (const line of [
  'Registrations Where The Fee Stands Registrations Awaiting Payment 0 Proof Uploaded, To Check 2 Paid Online 0 Confirmed by Staff 0 All 2',
  'Packages Where The Package Stands Packages Active 0 Payment Failed 2 Classes Closed 0 Cancelled 0 Ended 0 All 2',
  'Behind With A Payment Learner Where It Stands Owed Lerato Dlamini February\'s payment is not paid. Classes close after',
  'Package Payments Received Month Paid Payments Amount January 2027 2 R800 All R800',
  'The R125 registration fee is not in these amounts',
  'Learners In Each Class Class Learners CAPS Grade 11 Mathematics 2 CAPS Grade 11 Accounting 1',
  '2 learners are in at least one class.',
])
  has(t, line, 'the overview with two families');
expect(/<a href="[^"]*post=\d+[^"]*action=edit[^"]*">Lerato Dlamini<\/a>/.test(v.html) && /<a href="\/my-courses\/\?class=caps-11-mathematics">CAPS Grade 11 Mathematics<\/a>/.test(v.html) && /edit\.php\?post_type=sxp_registration">All Registrations<\/a>/.test(v.html), 'the overview\'s links');
same(JSON.stringify([v.site.posts, v.site.meta, v.site.usermeta, v.site.options]), glanceBefore, 'the overview changed something');

// ---------- the 7 days to change their mind (owner, 22 Dec: close the gaps) ----------
// Checkout says, above Pay, that access starts as soon as they pay and that they have 7 days to change their
// mind (the Cancellation Policy's section 3.1). The first press of Pay is kept on the order.
begin('the 7 days to change their mind'); at('2027-01-20T10:02');
o = order();
v = visit('package-checkout', [`get=o:${o.token}`]);
expect(/<p class="sub cooling">Access to the courses starts as soon as you pay\. You have 7 days to change your mind and get your money back in full, as long as the learner has not attended a live lesson or watched a recording\. See our <a href="\/cancellation-policy\/">Cancellation Policy<\/a>\.<\/p>\s*<form method="post"/.test(v.html), 'Checkout does not hold the line about the 7 days above Pay');
same(orders(v.site).pop().start_told || '', '', 'the order before Pay is pressed');
// a press that is not a person's is not kept
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' })]);
same(orders(v.site).pop().start_told || '', '', 'a press without the form\'s guard');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
const toldAt = String(Math.floor(Date.parse('2027-01-20T10:02:00+02:00') / 1000));
same(orders(v.site).pop().start_told, toldAt, 'the order once Pay is pressed');
// the first press stays, whatever follows
at('2027-01-21T09:00');
v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
same(orders(v.site).pop().start_told, toldAt, 'the order after a second press');
t = text(visit('x', [`admin-page=sxp_order_box:${o.id}`, 'user=staff']).html);
has(t, 'Asked To Start Now Wednesday 20 January 2027 at 10:02, by pressing Pay under the line about the 7 days to change their mind', 'the order\'s screen');

console.log(`billing cases: ${stories} stories, ${visits} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
