// What a director can change about the website in WP Admin, under Registrations, Settings (owner, 23 Dec: "give
// directors/administrators functionalities to make changes on the website such as being able to change prices of
// packages"), checked with the WordPress stand-in (shim.php) and its stand-in for Paystack. No browser is needed.
// The stories: the page and who may save it; a changed price, fee and late payment fee on every page that names
// them; values that cannot be right; a family already paying keeps its price, an order keeps the price it was
// chosen at, a new order pays the new price, a swap of subjects keeps the family's price and a bigger package is
// priced as packages are priced today; a registration keeps the fee it was made at; the late payment
// fee on a month that is not paid; and the contact details on the pages, in the policies and in the emails.
// Each story starts with its own site.
// Usage: node site/tests/settings-cases.js <theme folder> <folder for the output>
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
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
const has = (hay, needle, what) => expect(String(hay).includes(needle), `${what}: "${needle}" is not there`);
const hasNot = (hay, needle, what) => expect(!String(hay).includes(needle), `${what}: "${needle}" is there`);

// The year's courses in Tutor LMS, as Course Set-Up makes them.
const COURSES = { 201: 'Mathematics', 202: 'Accounting', 203: 'Physical Sciences', 204: 'Life Sciences', 205: 'Geography', 206: 'Economics' };
function begin(name) {
  story = name; stories++; db = path.join(out, `site-${stories}.json`); clock = '';
  const site = { posts: {}, meta: {}, options: { sxp_settings: { bank: 'Example Bank', account_name: 'ScienceXperts eTutoring', account_number: '1234567890', branch_code: '250655', notify_email: 'office@example.com', packages_on: '1' } }, transients: {}, mail: [], http: [], cron: [], paid: {} };
  for (const [id, subject] of Object.entries(COURSES)) {
    site.posts[id] = { type: 'courses', status: 'publish', title: `CAPS Grade 11 ${subject}` };
    site.meta[id] = { _sxp_course_key: `caps-11-${subject.toLowerCase().replace(/ /g, '-')}` };
  }
  write(site);
}
const at = moment => { clock = moment; };
// One visit, at the story's moment: a page by its address, or Home ('front') and Packages ('packages') by their view.
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const view = ['front', 'packages'].includes(slug) ? [slug, file] : ['named', file, `slug=${slug}`];
  const run = spawnSync('php', [shim, theme, ...view, `db=${db}`, 'tutor', 'key=test', ...(clock ? [`now=${clock}`] : []), ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: visit ${visits} (${slug} ${args.join(' ')}) gave a PHP notice or stopped (${run.stderr.trim().slice(0, 400)})`);
  return { html, log: run.stderr, site: read() };
}
const hourly = (args = []) => visit('help', ['cron=sxp_billing_run:0', ...args]);
const drawn = (age = 30) => { const t = Math.floor(Date.now() / 1000) - age; return `post=sxp_t:${t}.${crypto.createHash('md5').update('shim' + 'sxp-form-' + t).digest('hex')}`; };
const post = fields => Object.entries(fields).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
const records = (site, type) => Object.keys(site.posts).filter(id => site.posts[id].type === type).map(id => ({ id, ...Object.fromEntries(Object.entries(site.meta[id] || {}).map(([k, val]) => [k.replace('_sxp_', ''), val])) }));
const calls = (site, part) => site.http.filter(h => h.url.includes(part));
const mails = (site, part) => site.mail.filter(m => m.subject.includes(part));
// The last email to an address, or an empty one, so that a missing email is a failed check and not a stop.
const lastTo = (site, to, part = '') => site.mail.filter(m => String(m.to).includes(to) && m.subject.includes(part)).pop() || { subject: '', message: '' };
// What a director has changed, as the site keeps it, or null when nothing was ever changed.
const kept = site => site.options.sxp_site || null;
// The prices on the cards of Packages, in the page's order: [300, 500, 700, 850]
const cards = html => [...html.matchAll(/<div class="price"><sup>R<\/sup>(\d+)<\/div>/g)].map(m => +m[1]);
// The Subscription page of the first family's parent, and one of its forms sent with the code the page printed.
const MOM = ['subscription', 'user=made62'];
const page = () => visit(MOM[0], [MOM[1]]);
function act(form, fields = {}) {
  const code = (page().html.match(/name="sxp_sub_nonce" value="([^"]+)"/) || [])[1] || '';
  return visit(MOM[0], [MOM[1], ...post({ sxp_form: form, sxp_sub_nonce: code, ...fields })]);
}
// The lines of Activity, oldest first: "1: Payments: Changed ..."
const did = site => records(site, 'sxp_did').map(d => `${d.by}: ${d.kind}: ${d.what}`);

// ---------- the settings page, as WP Admin draws and saves it ----------
const CODE = crypto.createHash('md5').update('shim-nonce' + 'sxp_save_settings').digest('hex');
const settings = (who = 'staff') => visit('x', ['admin-page=sxp_settings_page', `user=${who}`]);
// What the page's boxes hold: { fee: '125', 'price[caps-2]': '500', phone: '063 881 8244', ... }
const boxes = html => Object.fromEntries([...html.matchAll(/<input[^>]*name="(fee|late_fee|price\[[a-z0-9-]+\]|phone|whatsapp|site_email|location|instagram|youtube|tiktok)"[^>]*>/g)].map(m => [m[1], un((m[0].match(/value="([^"]*)"/) || [])[1] || '')]));
// Save, as the page's own form sends it: every box as it stands, but for the ones the story changes.
function save(changes = {}, who = 'staff', more = []) {
  const now = boxes(settings().html);
  const kept = read().options.sxp_settings || {};
  const all = { ...now, ...changes };
  return visit('x', ['admin-post=sxp_save_settings', `user=${who}`, `post=_wpnonce:${CODE}`, 'post=site_listed:1', ...Object.entries(all).map(([k, v]) => `post=${k}:${v}`),
    ...post({ bank: kept.bank || '', account_name: kept.account_name || '', account_number: kept.account_number || '', branch_code: kept.branch_code || '', notify_email: kept.notify_email || '', packages_on: kept.packages_on || '' }), ...more]);
}
const SAVED = '/wp-admin/edit.php?post_type=sxp_registration&page=sxp-settings&sxp_saved=yes';

const PARENT = { parent_name: 'Mpho Dlamini', parent_email: 'mpho@example.com' };
const LEARNER = { learner_first: 'Lerato', learner_last: 'Dlamini', learner_email: 'lerato@example.com' };
// Registers the learner (the fee by EFT, with a Proof of Payment).
const register = (people = {}, how = { paymethod: 'eft' }, extra = ['file=proof:pop.pdf']) => visit('register', [...post({ sxp_form: 'register', ...LEARNER, learner_phone: '082 555 0101', ...PARENT, parent_phone: '083 555 0102', ...people, terms: '1', ...how }), drawn(), ...extra]);
// Saves a package order for that learner. Gives back the order.
function choose(subjects = ['Mathematics', 'Accounting'], people = {}) {
  const P = { ...PARENT, ...people }, L = { ...LEARNER, ...people };
  const v = visit('choose-subjects', [...post({ sxp_form: 'choose', plan: `caps-${subjects.length}`, sxp_at: 'summary', sxp_go: 'checkout', who: 'parent', parent_name: P.parent_name, parent_email: P.parent_email, learner_first: L.learner_first, learner_last: L.learner_last, learner_email: L.learner_email, grade: '11', subjects, charge: 'own' }), drawn()]);
  const o = records(v.site, 'sxp_order').pop();
  expect(o && sentTo(v) === `/package-checkout/?o=${o.token}`, `the order was not saved (went to "${sentTo(v)}")`);
  return o;
}
// Pays an order's first month at Checkout: the button, Paystack's page, and back.
function payFirst(o) {
  const v = visit('package-checkout', [`get=o:${o.token}`, ...post({ sxp_form: 'pay' }), drawn()]);
  expect(/^https:\/\/checkout\.paystack\.com\//.test(sentTo(v)), `Pay with Paystack went to "${sentTo(v)}"`);
  return visit('package-checkout', [`get=o:${o.token}`, 'get=back:1']);
}

// ---------- the page, and who may save it ----------
begin('the page');
let v = settings();
let t = text(v.html);
same([...v.html.matchAll(/<h[12]>([^<]*)<\/h[12]>/g)].map(m => un(m[1])).slice(0, 4), ['Website Settings', 'Prices', 'Contact Details On The Website', 'Banking Details for EFT'], 'the headings');
same(boxes(v.html), { fee: '125', 'price[caps-1]': '300', 'price[caps-2]': '500', 'price[caps-3]': '700', 'price[caps-4]': '850', 'price[ieb-1]': '500', 'price[ieb-2]': '900', 'price[ieb-3]': '1250', late_fee: '60', phone: '063 881 8244', whatsapp: '', site_email: 'sciencexpertstutoring@gmail.com', location: 'Observatory, Cape Town', instagram: 'https://www.instagram.com/sciencexperts/', youtube: 'https://www.youtube.com/@ScienceXperts', tiktok: 'https://www.tiktok.com/@sciencexperts' }, 'the boxes, with nothing changed yet');
same([...v.html.matchAll(/<label for="sxp-price-[^"]*">([^<]*)<\/label>/g)].map(m => m[1]), ['CAPS, 1 Subject', 'CAPS, 2 Subjects', 'CAPS, 3 Subjects', 'CAPS, 4 Subjects', 'IEB, 1 Subject', 'IEB, 2 Subjects', 'IEB, 3 Subjects'], 'the packages by name');
for (const line of ['A new price shows on the website as soon as you save, and holds for what is bought from then on.', 'A registration already made keeps the fee it was made at, paid or not.', 'A family already paying keeps the price they started on while they keep the same number of subjects. A change to more or fewer subjects is priced at the new price. A package chosen but not paid for yet keeps the price it was chosen at.', 'A payment that already carries the fee keeps it.', 'Left empty, WhatsApp links use the phone number.']) has(t, line, 'the page');
// saved with nothing changed: nothing is kept that was not typed, and no line of Activity
v = save();
same([sentTo(v), kept(v.site), did(v.site)], [SAVED, null, []], 'saved with nothing changed');
same(boxes(settings().html).fee, '125', 'the fee after a save with nothing changed');
// only a director saves: a VA, a tutor and a visitor are refused, and so is a form without the page's code
const start = JSON.stringify(read().options);
for (const who of ['va', 'pva', 'tutor', 'advisor', 'learner']) {
  v = save({ fee: '1', 'price[caps-2]': '1' }, who);
  expect(JSON.stringify(v.site.options) === start && !/sxp_saved/.test(v.html), `${who} could change the prices (${v.html.slice(0, 80)})`);
}
v = visit('x', ['admin-post=sxp_save_settings', 'user=staff', 'post=_wpnonce:nonsense', 'post=site_listed:1', 'post=fee:1']);
expect(JSON.stringify(v.site.options) === start && !/sxp_saved/.test(v.html), 'a form without the page\'s code changed the prices');
// a form from before the prices were on the page (no site_listed) saves the rest and leaves the prices alone
v = visit('x', ['admin-post=sxp_save_settings', 'user=staff', `post=_wpnonce:${CODE}`, 'post=fee:1', ...post({ bank: 'Example Bank', notify_email: 'office@example.com', packages_on: '1' })]);
same([sentTo(v), kept(v.site)], [SAVED, null], 'a form without the prices');

// ---------- a changed price, fee and late payment fee, on every page ----------
begin('prices changed');
at('2027-01-20T10:00');
// before: the figures written in the theme
same([/of R125 to secure/.test(text(visit('front').html)), cards(visit('packages').html)], [true, [300, 500, 700, 850, 500, 900, 1250]], 'Home and Packages before a change');
v = save({ fee: '150', 'price[caps-1]': '320', 'price[caps-2]': '550', 'price[ieb-3]': 'R1 300', late_fee: '75.00' });
same([sentTo(v), v.site.options.sxp_site], [SAVED, { fee: 150, late_fee: 75, prices: { 'caps-1': 320, 'caps-2': 550, 'ieb-3': 1300 } }], 'the prices saved');
same(did(v.site), ['1: Payments: Changed the registration fee from R125 to R150.', '1: Payments: Changed the late payment fee from R60 to R75.', '1: Payments: Changed the price of CAPS, 1 Subject from R300 to R320 a month.', '1: Payments: Changed the price of CAPS, 2 Subjects from R500 to R550 a month.', '1: Payments: Changed the price of IEB, 3 Subjects from R1250 to R1300 a month.'], 'the lines of Activity');
same(Object.fromEntries(Object.entries(boxes(settings().html)).filter(([k]) => /fee|price/.test(k))), { fee: '150', 'price[caps-1]': '320', 'price[caps-2]': '550', 'price[caps-3]': '700', 'price[caps-4]': '850', 'price[ieb-1]': '500', 'price[ieb-2]': '900', 'price[ieb-3]': '1300', late_fee: '75' }, 'the boxes after the change');
// saved again as it stands: no second line of Activity
v = save();
same(did(v.site).length, 5, 'saved again with nothing changed');
// Home: the fee in step 1, and "from" the lowest price of each curriculum
t = text(visit('front').html);
has(t, 'once-off registration fee of R150 to secure', 'Home'); hasNot(t, 'R125', 'Home');
has(t, 'R320 per month', 'Home, CAPS from'); hasNot(t, 'R300', 'Home');
// Packages: each card's price
same(cards(visit('packages').html), [320, 550, 700, 850, 500, 900, 1300], 'Packages');
same(cards(visit('packages', ['curric=ieb']).html), [320, 550, 700, 850, 500, 900, 1300], 'Packages, opened at IEB');
// Register: the fee asked for
t = text(visit('register', ['get=step:form']).html);
has(t, 'Registration Fee of R150 once-off', 'Register'); hasNot(t, 'R125', 'Register');
// Choose Subjects: the package's price
t = text(visit('choose-subjects', ['get=plan:caps-2']).html);
has(t, 'R550 per month', 'Choose Subjects'); hasNot(t, 'R500', 'Choose Subjects');
// the policies name the late payment fee as it is now
t = text(visit('terms-and-conditions').html);
has(t, 'R75', 'the Terms'); hasNot(t, 'R60', 'the Terms');
t = text(visit('refund-policy').html);
has(t, 'R75', 'the Refund Policy'); hasNot(t, 'R60', 'the Refund Policy');

// ---------- values that cannot be right change nothing ----------
begin('values that cannot be right');
v = save({ fee: 'abc', 'price[caps-1]': '0', 'price[caps-2]': '549.50', 'price[caps-3]': '-700', 'price[caps-4]': '900000', 'price[ieb-1]': '520', late_fee: '5000', phone: '12345', whatsapp: '0821', site_email: 'not an address', instagram: 'http://www.instagram.com/other/', youtube: 'javascript:alert(1)', tiktok: 'www.tiktok.com/@other' });
const KEPT = ['Registration Fee', 'Late Payment Fee', 'CAPS, 1 Subject', 'CAPS, 2 Subjects', 'CAPS, 3 Subjects', 'CAPS, 4 Subjects', 'Phone Number', 'WhatsApp Number', 'Email Address', 'Instagram', 'YouTube', 'TikTok'];
same([sentTo(v).split('&sxp_kept=')[0], decodeURIComponent(sentTo(v).split('&sxp_kept=')[1] || '').split('|')], [SAVED, KEPT], 'what was not changed');
// the one good value among them was saved, and only it
same([kept(v.site), did(v.site)], [{ prices: { 'ieb-1': 520 } }, ['1: Payments: Changed the price of IEB, 1 Subject from R500 to R520 a month.']], 'only the good value was saved');
// the page says which, in the order of the page, and shows the figures as they still are
v = visit('x', ['admin-page=sxp_settings_page', 'user=staff', 'get=sxp_saved:yes', `get=sxp_kept:${KEPT.join('|')}|<script>|Nothing`]);
has(text(v.html), 'Not changed: Registration Fee, Late Payment Fee, Phone Number, WhatsApp Number, Email Address, Instagram, YouTube, TikTok, CAPS, 1 Subject, CAPS, 2 Subjects, CAPS, 3 Subjects, CAPS, 4 Subjects. An amount is a whole number of rand, such as 550.', 'the page after a save with wrong values');
hasNot(v.html, '<script>|', 'a name the page does not know'); hasNot(text(v.html), 'Nothing', 'a name the page does not know');
same(Object.fromEntries(Object.entries(boxes(v.html)).filter(([k]) => /fee|caps|phone|email/.test(k))), { fee: '125', 'price[caps-1]': '300', 'price[caps-2]': '500', 'price[caps-3]': '700', 'price[caps-4]': '850', late_fee: '60', phone: '063 881 8244', site_email: 'sciencexpertstutoring@gmail.com' }, 'the boxes after wrong values');
// a box left empty keeps what it had
v = save({ fee: '', 'price[caps-2]': '', late_fee: '', phone: '', site_email: '', location: '', instagram: '' });
same([sentTo(v), kept(v.site)], [SAVED, { prices: { 'ieb-1': 520 } }], 'boxes left empty');
// what is saved is checked again where it is used: a list changed by hand to nonsense is not shown
let site = read(); site.options.sxp_site = { fee: -5, late_fee: 'x', prices: { 'caps-2': 0, 'caps-3': 'abc', nonsense: 9 }, phone: '99', email: 'nope', location: '', instagram: '' }; write(site);
t = text(visit('front').html);
has(t, 'registration fee of R125 to secure', 'Home, with nonsense saved'); has(t, '063 881 8244', 'Home, with nonsense saved');
same(cards(visit('packages').html), [300, 500, 700, 850, 500, 900, 1250], 'Packages, with nonsense saved');
same(boxes(settings().html).late_fee, '60', 'the late payment fee, with nonsense saved');

// ---------- a family already paying keeps its price; a new order pays the new one ----------
begin('families and orders');
at('2027-01-20T10:00');
register();
const first = choose();
v = payFirst(first);
let subs = records(v.site, 'sxp_sub');
same([subs.length, subs[0].state, subs[0].price, calls(v.site, 'transaction/initialize').pop().body.amount], [1, 'running', '500', 50000], 'the family before the change');
// a second family chooses a package before the change and has not paid yet
const OTHER = { parent_name: 'Zanele Khumalo', parent_email: 'zanele@example.com', learner_first: 'Sizwe', learner_last: 'Khumalo', learner_email: 'sizwe@example.com' };
register(OTHER);
const waiting = choose(['Mathematics', 'Accounting'], OTHER);
same(waiting.price, '500', 'the order chosen before the change');
// the price of two subjects goes up
at('2027-02-01T09:00');
v = save({ 'price[caps-2]': '550' });
same(v.site.options.sxp_site.prices, { 'caps-2': 550 }, 'the new price');
// the family already paying: the next month is taken at the price they started on
at('2027-02-20T06:30'); v = hourly();
let charge = calls(v.site, 'charge_authorization');
same([charge.length, charge[0].body.amount, records(v.site, 'sxp_sub')[0].price], [1, 50000, '500'], 'the monthly payment after the change');
// their Subscription page still says R500
v = page(); t = text(v.html);
has(t, 'R500', 'the Subscription page of a family already paying'); hasNot(v.html, 'R550', 'the Subscription page of a family already paying');
// the order chosen before the change is paid at the price it was chosen at
t = text(visit('package-checkout', [`get=o:${waiting.token}`]).html);
has(t, 'R500', 'Checkout for the order chosen before the change'); hasNot(t, 'R550', 'Checkout for the order chosen before the change');
v = payFirst(waiting);
same([calls(v.site, 'transaction/initialize').pop().body.amount, records(v.site, 'sxp_sub').pop().price], [50000, '500'], 'the order chosen before the change, paid');
// a family that chooses after the change pays the new price, and keeps paying it
const THIRD = { parent_name: 'Themba Nkosi', parent_email: 'themba.nkosi@example.com', learner_first: 'Anele', learner_last: 'Nkosi', learner_email: 'anele.nkosi@example.com' };
register(THIRD);
const later = choose(['Mathematics', 'Accounting'], THIRD);
same(later.price, '550', 'the order chosen after the change');
t = text(visit('package-checkout', [`get=o:${later.token}`]).html);
has(t, 'R550', 'Checkout after the change');
v = payFirst(later);
same([calls(v.site, 'transaction/initialize').pop().body.amount, records(v.site, 'sxp_sub').pop().price], [55000, '550'], 'the order chosen after the change, paid');
has(lastTo(v.site, 'themba.nkosi@example.com', 'You are enrolled').message, 'R550', 'the welcome email after the change');
hasNot(lastTo(v.site, 'themba.nkosi@example.com', 'You are enrolled').message, 'R500', 'the welcome email after the change');
// The first family swaps one subject for another: still two subjects, so still the price they started on, and nothing to pay.
t = text(page().html);
has(t, 'R500', 'the Subscription page before a swap');
v = act('sub-change', { sxp_subjects: ['Mathematics', 'Geography'] });
subs = records(v.site, 'sxp_sub');
same([sentTo(v), subs[0].subjects, subs[0].price, calls(v.site, 'charge_authorization').length], ['/subscription/?did=changed', 'Mathematics|Geography', '500', 1], 'a swap after the change of price');
// A third subject is a bigger package: it is priced as packages are priced today (three subjects now R750), and
// the once-off is the difference from what this month was paid at.
v = save({ 'price[caps-3]': '750' });
v = act('sub-change', { sxp_subjects: ['Mathematics', 'Geography', 'Accounting'] });
has(text(v.html), 'CAPS 3 Subjects R750 per month', 'the sheet for a bigger package after the change of price');
has(text(v.html), 'Pay R250 now, once, for the bigger package.', 'the sheet for a bigger package after the change of price');
v = act('sub-change', { sxp_subjects: ['Mathematics', 'Geography', 'Accounting'], sxp_once: 250 });
subs = records(v.site, 'sxp_sub');
same([sentTo(v), subs[0].price, calls(v.site, 'charge_authorization').pop().body.amount], ['/subscription/?did=changed', '750', 25000], 'a bigger package after the change of price');
// Back to two subjects: a different number again, so two subjects at today's price.
v = act('sub-change', { sxp_subjects: ['Mathematics', 'Geography'] });
same([sentTo(v), records(v.site, 'sxp_sub')[0].price], ['/subscription/?did=changed', '550'], 'a smaller package after the change of price');

// ---------- a registration keeps the fee it was made at ----------
begin('the registration fee');
at('2027-01-20T10:00');
// two registrations at R125: one by EFT with its proof, one online and left unpaid
v = register();
let regs = records(v.site, 'sxp_registration');
same([regs.length, regs[0].fee, regs[0].status], [1, '125', 'proof_uploaded'], 'a registration before the change');
has(v.site.mail[0].message, 'R125', 'the email of a registration before the change');
v = register(OTHER, { paymethod: 'online' }, []);
const unpaid = records(v.site, 'sxp_registration').pop();
same([unpaid.fee, unpaid.status, calls(v.site, 'transaction/initialize').pop().body.amount], ['125', 'awaiting_payment', 12500], 'an online registration before the change');
// the fee goes up
v = save({ fee: '150' });
same(v.site.options.sxp_site.fee, 150, 'the new fee');
// the proof that waits is still checked against R125
t = text(visit('payments', ['user=staff', 'get=tab:check']).html);
has(t, 'The registration fee of R125.', 'To Check after the change'); hasNot(t, 'R150', 'To Check after the change');
t = text(visit('payments', ['user=staff', 'get=tab:check', `get=proof:${regs[0].id}`]).html);
has(t, 'Amount R125', 'Check Proof Of Payment after the change');
// the family who had not paid yet is still asked for R125, on the page and at Paystack
t = text(visit('register', ['get=step:pay', `get=r:${unpaid.token}`]).html);
has(t, 'Registration Fee of R125 once-off', 'the fee step of a registration from before the change'); hasNot(t, 'R150', 'the fee step of a registration from before the change');
v = visit('register', [...post({ sxp_form: 'pay', r: unpaid.token, paymethod: 'online' })]);
same(calls(v.site, 'transaction/initialize').pop().body.amount, 12500, 'Paystack is asked for the fee the registration was made at');
v = visit('register', ['get=step:return', `get=r:${unpaid.token}`, 'paystack=success']);
let paid = records(v.site, 'sxp_registration').find(r => r.id === unpaid.id);
same([paid.status, paid.amount], ['paid', '12500'], 'the registration from before the change, paid');
has(lastTo(v.site, 'zanele@example.com').message, 'R125', 'its email');
// a new registration is asked for R150
t = text(visit('register', ['get=step:form']).html);
has(t, 'Registration Fee of R150 once-off', 'Register after the change');
v = register(THIRD, { paymethod: 'online' }, []);
const fresh = records(v.site, 'sxp_registration').pop();
same([fresh.fee, calls(v.site, 'transaction/initialize').pop().body.amount], ['150', 15000], 'a registration after the change');
v = visit('register', ['get=step:return', `get=r:${fresh.token}`, 'paystack=success']);
paid = records(v.site, 'sxp_registration').find(r => r.id === fresh.id);
same([paid.status, paid.amount], ['paid', '15000'], 'the registration after the change, paid');
has(lastTo(v.site, 'themba.nkosi@example.com').message, 'R150', 'its email');
// Payments lists each fee at what was paid
t = text(visit('payments', ['user=staff', 'get=tab:history']).html);
has(t, 'R125', 'Payments, the fee from before'); has(t, 'R150', 'Payments, the fee from after');

// ---------- the late payment fee on a month that is not paid ----------
begin('the late payment fee');
at('2027-01-20T10:00');
register();
v = payFirst(choose());
v = save({ late_fee: '75' });
at('2027-02-20T06:30'); v = hourly(['charge=failed']);
at('2027-02-21T13:30'); v = hourly(['charge=failed']);
let month = records(v.site, 'sxp_payment').find(p => p.what === 'February 2027');
same([month.cents, month.fee], ['57500', '7500'], 'the late payment fee, as changed');
t = text(page().html);
has(t, 'A once-off late payment fee of R75 has been added, so R575 is now due.', 'the Subscription page');
// changed again while the month is unpaid: the payment keeps the fee it was given
v = save({ late_fee: '90' });
at('2027-02-22T13:30'); v = hourly(['charge=failed']);
month = records(v.site, 'sxp_payment').find(p => p.what === 'February 2027');
same([month.cents, month.fee], ['57500', '7500'], 'a payment that already carries the fee');

// ---------- the contact details ----------
begin('contact details');
v = save({ phone: '082 555 0111', site_email: 'hello@example.com', location: 'Rondebosch, Cape Town', instagram: 'https://www.instagram.com/example/', youtube: 'https://www.youtube.com/@example', tiktok: 'https://www.tiktok.com/@example' });
same([sentTo(v), kept(v.site), did(v.site)], [SAVED, { phone: '0825550111', email: 'hello@example.com', location: 'Rondebosch, Cape Town', instagram: 'https://www.instagram.com/example/', youtube: 'https://www.youtube.com/@example', tiktok: 'https://www.tiktok.com/@example' }, []], 'the contact details saved');
for (const page of ['front', 'packages', 'contact-us', 'register']) {
  v = visit(page);
  has(v.html, '082 555 0111', page); hasNot(v.html, '063 881 8244', page);
  hasNot(v.html, 'wa.me/27638818244', page); hasNot(v.html, 'tel:+27638818244', page);
}
v = visit('contact-us');
has(v.html, 'https://wa.me/27825550111', 'Contact Us, WhatsApp follows the phone number');
has(v.html, 'hello@example.com', 'Contact Us, the email address'); hasNot(v.html, 'sciencexpertstutoring@gmail.com', 'Contact Us');
has(v.html, 'Rondebosch, Cape Town', 'Contact Us, the location');
v = visit('front');
for (const link of ['https://www.instagram.com/example/', 'https://www.youtube.com/@example', 'https://www.tiktok.com/@example', 'tel:+27825550111']) has(v.html, link, 'the footer');
// the policies follow the phone number and the email address
for (const page of ['terms-and-conditions', 'refund-policy', 'cancellation-policy', 'privacy-policy']) {
  v = visit(page);
  hasNot(v.html, '063 881 8244', page); hasNot(v.html, 'sciencexpertstutoring@gmail.com', page);
  expect(/082 555 0111|hello@example\.com/.test(v.html), `${page} names neither the new phone number nor the new email address`);
}
// an email to a family carries the new phone number
v = register();
has(v.site.mail[0].message, '082 555 0111', 'the registration email'); hasNot(v.site.mail[0].message, '063 881 8244', 'the registration email');
// WhatsApp on a number of its own, typed the international way
v = save({ whatsapp: '+27 83 555 0122' });
same(kept(v.site).whatsapp, '0835550122', 'the WhatsApp number saved');
v = visit('contact-us');
has(v.html, 'https://wa.me/27835550122', 'WhatsApp on its own number'); has(v.html, 'tel:+27825550111', 'the phone link stays the phone number');
same(boxes(settings().html).whatsapp, '0835550122', 'the WhatsApp box');
// the box emptied: WhatsApp follows the phone number again
v = save({ whatsapp: '' });
same('whatsapp' in kept(v.site), false, 'the WhatsApp number after its box is emptied');
has(visit('contact-us').html, 'https://wa.me/27825550111', 'WhatsApp after its box is emptied');
// the first phone number typed back in: the website shows it again
v = save({ phone: '063 881 8244' });
has(visit('contact-us').html, '063 881 8244', 'the first phone number typed back in');

console.log(`settings cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
