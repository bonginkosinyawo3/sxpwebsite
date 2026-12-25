// Payments, family by family (owner, 23 Dec), checked with the WordPress stand-in (shim.php). No browser is needed.
// "finance functionalities excluding total revenue and analytics etc - just to facilitate refunds, verifying, other
// general stuff": the dashboard page /payments/ for a Payments VA and a director (the plugin's inc/payments.php, the
// theme's page-payments.php). This plays who gets the page, the Proofs of Payment and Confirm Payment, the
// families that are behind and End Subscription, a refund from recorded to approved or declined to paid back with
// who may do each step and who is emailed, History with Find A Learner, what Home shows for it, and the lines kept
// for the directors (inc/activity.php).
// Usage: node site/tests/pay-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, sast } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', 'vas=on', `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: ${JSON.stringify(got)}`);
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const section = (html, title) => { const all = html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]); return all.find(s => (s.includes(`<h2>${title}</h2>`) || s.includes(`<h2>${title} <span class="tk-n">`))) || ''; };
const heads = html => [...html.matchAll(/<section class="sec"><div class="sec-head"><h2>([^<]*?)(?: <span class="tk-n">\d+<\/span>)?<\/h2>/g)].map(m => un(m[1]));
// the page's own part, and the form that is open over it
const page = html => part(html, '<div class="narrow" id="pay"', '</main>');
const sheet = html => part(html, 'id="pay-sheet"', '</body>');
// the tabs: "To Check 2*" (the star marks the one that is open)
const tabs = html => [...part(html, 'class="pl-seg pay-seg"', '</div>').matchAll(/<a href="([^"]*)"( aria-current="true")?>([^<]*)(?:<i>(\d+)<\/i>)?<\/a>/g)].map(m => m[3] + (m[4] ? ' ' + m[4] : '') + (m[2] ? '*' : '')).join(' | ');
// a row: heading | line | state and button [classes] address
const rows = sec => [...sec.matchAll(/<li class="as-row no-ic"><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="act">(?:<span class="state (\w+)">([^<]*)<\/span>)?<a class="([^"]*)" href="([^"]*)">([^<]*)<\/a><\/div><\/li>/g)]
  .map(m => `${un(m[1])} | ${un(m[2])} | ${m[4] ? `(${m[3]}) ${m[4]} ` : ''}${m[7]} [${m[5]}] ${un(m[6])}`);
const facts = html => [...html.matchAll(/<div><dt>([^<]*)<\/dt><dd>([^<]*)<\/dd><\/div>/g)].map(m => `${un(m[1])}: ${un(m[2])}`);
const said = html => un((html.match(/id="pay" data-said="([^"]*)"/) || [])[1] || '');
const errs = html => [...sheet(html).matchAll(/<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => un(m[1]));
const hist = html => [...part(html, 'id="pay-hist"', '</section>').matchAll(/<div class="pay-row"><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="pay-amt">([^<]*)<\/div><span class="state (\w+)">([^<]*)<\/span><\/div>/g)].map(m => `${un(m[1])} | ${un(m[2])} | ${m[3]} | (${m[4]}) ${m[5]}`);
const mails = () => site().mail.map(m => `${m.to.join(',')} | ${m.subject}`);
const did = () => Object.entries(site().posts).filter(([, p]) => p.type === 'sxp_did').map(([id]) => `${site().meta[id]._sxp_by}: ${site().meta[id]._sxp_kind}: ${site().meta[id]._sxp_what}`);
const meta = (id, k) => (site().meta[id] || {})['_sxp_' + k];
const refundIds = () => Object.entries(site().posts).filter(([, p]) => p.type === 'sxp_refund').map(([id]) => +id);
// a row of a waiting list on Home
const section2 = section;
const waits = sec => [...sec.matchAll(/<li class="as-row(?: no-ic)?">(?:<div class="ic n">(\d+)<\/div>)?<div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="([^"]*)" href="([^"]*)">([^<]*)<\/a><\/div><\/li>/g)].map(m => `${m[1]} | ${un(m[2])} | ${un(m[3])} | ${un(m[6])} [${m[4]}] ${un(m[5])}`);

const STAFF = 1, TUTOR = 31, ADVISOR = 51, LEARNER = 21, PARENT = 41, VA = 61, PVA = 62;
const T = (d, h, mi = 0, mo = 1) => sast(new Date(2027, mo, d, h, mi));
const record = (X, id, type, fields, more = {}) => { X.site.posts[id] = { type, status: 'private', title: `${type} ${id}`, ...more }; X.site.meta[id] = Object.fromEntries(Object.entries(fields).map(([k, x]) => ['_sxp_' + k, x])); };
const post = (form, id, fields = {}, who = PVA) => [`post=sxp_pay:${form}`, `post=id:${id}`, `post=code:${md5(`sxp_pay_${form}_${who}_${id}`)}`, ...Object.entries(fields).map(([k, x]) => `post=${k}:${x}`)];
const as = who => `user=${{ [STAFF]: 'staff', [PVA]: 'pva', [VA]: 'va', [TUTOR]: 'tutor', [ADVISOR]: 'advisor', [LEARNER]: 'learner', [PARENT]: 'parent' }[who]}`;
const get = o => Object.entries(o).map(([k, x]) => `get=${k}:${x}`);

// The mock's two courses and an office with money to look after: two proofs to check, one family behind, and three
// payments that came in (a package month by card, a registration fee by card, one by EFT).
function office(more = () => {}) {
  const M = siteFromMock();
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' };
  record(M, 701, 'sxp_registration', { status: 'proof_uploaded', learner_first: 'Ayanda', learner_last: 'Zulu', learner_email: 'ayanda@example.com', parent_name: 'Thandi Zulu', parent_email: 'thandi@example.com', year: '2027', method: 'eft', code: 'REG-4821', proof_at: String(T(9, 7, 40)), proof_file: JSON.stringify([{ file: 'a'.repeat(32) + '.bin', ext: 'pdf', type: 'application/pdf' }, { file: 'b'.repeat(32) + '.bin', ext: 'jpg', type: 'image/jpeg' }]), confirm_told: '' }, { at: T(8, 9), title: 'Ayanda Zulu' });
  record(M, 702, 'sxp_registration', { status: 'proof_uploaded', learner_first: 'Bongani', learner_last: 'Dube', learner_email: 'bongani@example.com', parent_name: '', parent_email: '', year: '2027', method: 'eft', code: '', proof_at: String(T(8, 19, 12)), proof_file: JSON.stringify([{ file: 'c'.repeat(32) + '.bin', ext: 'jpg', type: 'image/jpeg' }]), confirm_told: '' }, { at: T(8, 10), title: 'Bongani Dube' });
  // Thabo's package: February's payment failed on the 6th, was tried twice, and carries the late fee
  record(M, 731, 'sxp_sub', { state: 'running', learner: String(LEARNER), holder: String(PARENT), year: '2027', curric: 'caps', grade: '11', subjects: 'Life Sciences|Mathematics|Physical Sciences', price: '700', day: '6', next: '2027-02-06', paid_until: '2027-02-05', cancelled: '', ended: '', stopped: '', auth: 'AUTH_shim' });
  record(M, 732, 'sxp_payment', { sub: '731', kind: 'month', what: 'February 2027', period: '2027-02-06', cents: '76000', fee: '6000', status: 'failed', due: '2027-02-06', tries: '2', last_try: String(T(8, 6)), open: '', tried: 'SXP-a,SXP-b', applied: '', watch: '' });
  record(M, 733, 'sxp_payment', { sub: '731', kind: 'month', what: 'January 2027', period: '2027-01-06', cents: '70000', fee: '', status: 'paid', due: '2027-01-06', paid_at: '2027-01-06 09:14', reference: 'SXP-jan', tries: '1', applied: '1', watch: '' });
  // not for History: the small amount that checks a new card, and a payment that is no longer owed
  record(M, 734, 'sxp_payment', { sub: '731', kind: 'card', what: 'Card check', cents: '100', status: 'paid', paid_at: '2027-01-20 10:00', applied: '1' });
  record(M, 735, 'sxp_payment', { sub: '731', kind: 'month', what: 'December 2026', period: '2026-12-06', cents: '70000', status: 'dropped', due: '2026-12-06' });
  record(M, 703, 'sxp_registration', { status: 'paid', learner_first: 'Neo', learner_last: 'Molefe', learner_email: 'neo@example.com', parent_name: 'Karabo Molefe', parent_email: 'karabo@example.com', year: '2027', method: 'card', amount: '12500', paid_at: '2027-02-04T16:30:00.000Z', code: 'REG-4822', proof_file: '', proof_at: '', confirm_told: '' }, { at: T(4, 18), title: 'Neo Molefe' });
  record(M, 704, 'sxp_registration', { status: 'confirmed', learner_first: 'Zinhle', learner_last: 'Ngcobo', learner_email: 'zinhle@example.com', parent_name: 'Sbu Ngcobo', parent_email: 'sbu@example.com', year: '2027', method: 'eft', code: 'REG-4823', proof_file: '', proof_at: String(T(1, 8)), confirm_told: String(T(2, 11)) }, { at: T(1, 8), title: 'Zinhle Ngcobo' });
  more(M);
  return M;
}

// ---- 1. Who gets the page ----
begin('who gets the page', office().site);
{
  const pva = visit('payments', [as(PVA)]).html;
  same(menu(pva), 'home,reviews,payments,tasklog,atp,planner,courses,live,timetable,announcements,resources', 'a Payments VA has Payments in the menu, before Task Logs');
  expect(/<h1>Payments<\/h1>/.test(pva), 'the page is headed Payments');
  same(tabs(pva), 'To Check 2* | Behind 1 | Refunds | History', 'the four parts, with what waits in each');
  const dir = visit('payments', [as(STAFF)]).html;
  expect(menu(dir).split(',').includes('payments') && /<h1>Payments<\/h1>/.test(dir), 'a director has the page too');
  for (const who of [VA, TUTOR, ADVISOR, LEARNER, PARENT]) {
    const v = visit('payments', [as(who)]);
    expect(sentTo(v) !== '' && !/id="pay"/.test(v.html), `${as(who)} is sent away from Payments (${sentTo(v)})`);
  }
  const va = visit('dashboard', [as(VA)]).html;
  expect(!menu(va).split(',').includes('payments'), 'a VA without the tick has no Payments in the menu');
  // nothing on the page adds up
  for (const tab of ['check', 'behind', 'refunds', 'history']) expect(!/total|revenue|income/i.test(text(page(visit('payments', [as(PVA), ...get({ tab })]).html))), `nothing is added up under ${tab}`);
}

// ---- 2. To Check: the Proofs of Payment ----
begin('a proof is checked and the fee confirmed', office().site);
{
  const first = visit('payments', [as(PVA)]).html;
  same(heads(page(first)), ['Proofs Of Payment To Check'], 'To Check has one list');
  same(rows(page(first)), [
    'Bongani Dube | For 2027. The registration fee of R125. Sent on Monday 8 February at 19:12. | Check Proof [btn] /payments/?tab=check&proof=702',
    'Ayanda Zulu, REG-4821 | For 2027. The registration fee of R125. Sent today at 07:40. | Check Proof [btn] /payments/?tab=check&proof=701',
  ], 'the proofs, the one that has waited longest first');
  const open = visit('payments', [as(PVA), ...get({ tab: 'check', proof: 701 })]).html;
  expect(/<h2 id="team-title">Check Proof Of Payment<\/h2><p class="when">Ayanda Zulu, for 2027<\/p>/.test(sheet(open)), 'the form names the learner');
  same(facts(sheet(open)), ['Reference: REG-4821', 'Amount: R125', 'Parent: Thandi Zulu', 'Sent: Today at 07:40'], 'what the form says about the proof');
  same([...sheet(open).matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener"><span class="ft">(\w+)<\/span>([^<]*)<\/a><\/li>/g)].map(m => `${m[2]} ${m[3]} ${/action=sxp_proof_file&(amp;|#038;)id=701&(amp;|#038;)n=\d/.test(m[1])}`), ['PDF Proof Of Payment 1 true', 'IMG Proof Of Payment 2 true'], 'each file opens through the locked address');
  expect(/Compare the proof with the bank account before you confirm\. The family is emailed once it is confirmed\./.test(sheet(open)) && />Confirm Payment<\/button>/.test(sheet(open)), 'the hint and the button');
  expect(sheet(visit('payments', [as(PVA), ...get({ tab: 'check', proof: 999 })]).html) === '', 'a number that is no proof opens nothing');
  // a VA, and a form with a wrong code, change nothing
  visit('payments', [as(VA), ...get({ tab: 'check', proof: 701 }), ...post('confirm', 701, {}, VA)]);
  expect(meta(701, 'status') === 'proof_uploaded', 'a VA cannot confirm a fee');
  const stale = visit('payments', [as(PVA), ...get({ tab: 'check', proof: 701 }), 'post=sxp_pay:confirm', 'post=id:701', 'post=code:nope']).html;
  same(errs(stale), ['This page was open for a long time. Please try again.'], 'a form with an old code says so');
  expect(meta(701, 'status') === 'proof_uploaded' && site().mail.length === 0, 'and nothing was changed');
  // Confirm Payment
  const done = visit('payments', [as(PVA), ...get({ tab: 'check', proof: 701 }), ...post('confirm', 701)]);
  same(sentTo(done), '/payments/?tab=check&did=confirmed', 'confirming goes back to the list');
  expect(meta(701, 'status') === 'confirmed' && /^\d+$/.test(meta(701, 'confirm_told')), 'the fee is confirmed');
  same(mails(), ['thandi@example.com,ayanda@example.com | Your registration fee is confirmed'], 'the family is emailed, once');
  same(did(), ['62: Payments: Confirmed the Proof of Payment for REG-4821.'], 'a line is kept for the directors');
  const after = visit('payments', [as(PVA), ...get({ tab: 'check', did: 'confirmed' })]).html;
  same(said(after), 'Payment confirmed. The family was emailed.', 'the page says so');
  same(tabs(after), 'To Check 1* | Behind 1 | Refunds | History', 'one proof is left');
  // confirming it again
  const again = visit('payments', [as(PVA), ...get({ tab: 'check', proof: 701 }), ...post('confirm', 701)]).html;
  same(said(again), 'This Proof of Payment is not waiting any more. Someone else may have confirmed it.', 'a second confirm says it is done already');
  expect(site().mail.length === 1 && did().length === 1, 'and nothing more is sent or kept');
  // the one without a reference is named by the learner
  visit('payments', [as(STAFF), ...get({ tab: 'check', proof: 702 }), ...post('confirm', 702, {}, STAFF)]);
  expect(meta(702, 'status') === 'confirmed', 'a director confirms a fee too');
  same(did()[1], '1: Payments: Confirmed the Proof of Payment for Bongani Dube.', 'named by the learner when the registration has no reference');
  same(rows(page(visit('payments', [as(PVA)]).html)), [], 'no proof is left');
  expect(/<div class="card ann-none">No proofs are waiting\.<\/div>/.test(visit('payments', [as(PVA)]).html), 'and the list says so');
}

// ---- 3. Behind: a package payment that failed ----
begin('a family that is behind', office().site);
{
  const list = visit('payments', [as(PVA), ...get({ tab: 'behind' })]).html;
  same(heads(page(list)), ['Behind On Payment'], 'Behind has one list');
  same(rows(page(list)), ['Thabo Nkosi, CAPS 3 Subjects | R760 is due: R700 and the R60 late fee. Next try on Thursday 11 February. Classes close on Saturday 13 February. | View [btn btn-ghost] /payments/?tab=behind&sub=731'], 'the family, what is due, the next try and when classes close');
  const open = visit('payments', [as(PVA), ...get({ tab: 'behind', sub: 731 })]).html;
  expect(/<h2 id="team-title">Package Payment<\/h2><p class="when">Thabo Nkosi, CAPS 3 Subjects<\/p>/.test(sheet(open)), 'the form names the learner and the package');
  same(facts(sheet(open)), ['Due: R760: R700 and the R60 late fee', 'Parent: Nomsa Nkosi', 'Billing Date: Saturday 6 February', 'Card Tried: Twice, the last time on Monday 8 February at 06:00', 'Next Try: Thursday 11 February', 'Classes Close: Saturday 13 February'], 'what the form says');
  expect(/The family can pay at any time with Retry Payment on their Subscription page\. The late fee is cleared with that payment\./.test(sheet(open)) && !/name="sxp_pay"/.test(sheet(open)), 'the first look has no form to send');
  expect(/<a class="btn btn-ghost" href="\/payments\/\?tab=behind&(amp;|#038;)sub=731&(amp;|#038;)sure=1">End Subscription<\/a>/.test(sheet(open)), 'End Subscription asks first');
  const sure = visit('payments', [as(PVA), ...get({ tab: 'behind', sub: 731, sure: 1 })]).html;
  expect(/End this subscription now\? Classes close at once and the card is not charged again\./.test(sheet(sure)) && />Keep It<\/a>/.test(sheet(sure)) && /name="sxp_pay" value="end"/.test(sheet(sure)), 'the question, with Keep It');
  // what Home says while the family is behind
  const home = visit('dashboard', [as(PVA)]).html;
  expect(waits(section2(home, 'Awaiting Your Action')).includes('1 | Package Payment Failed | The card is tried again by itself and the family has been emailed. Classes close when the days of grace end. | Open Payments [btn btn-ghost] /payments/?tab=behind'), `Home sends a Payments VA to Behind: ${JSON.stringify(waits(section2(home, 'Awaiting Your Action')))}`);
  // a VA cannot end it
  visit('payments', [as(VA), ...get({ tab: 'behind', sub: 731, sure: 1 }), ...post('end', 731, {}, VA)]);
  expect(meta(731, 'ended') === '', 'a VA cannot end a subscription');
  const done = visit('payments', [as(PVA), ...get({ tab: 'behind', sub: 731, sure: 1 }), ...post('end', 731)]);
  same(sentTo(done), '/payments/?tab=behind&did=ended', 'ending goes back to the list');
  expect(meta(731, 'ended') === '2027-02-09' && meta(731, 'stopped') === '1' && meta(732, 'status') === 'dropped', 'the subscription has ended and the payment is no longer owed');
  same(did(), ['62: Payments: Ended the subscription of Thabo Nkosi.'], 'a line is kept');
  const after = visit('payments', [as(PVA), ...get({ tab: 'behind', did: 'ended' })]).html;
  same(said(after), 'The subscription was ended.', 'the page says so');
  expect(/<div class="card ann-none">Nobody is behind on payment\.<\/div>/.test(after) && tabs(after) === 'To Check 2 | Behind* | Refunds | History', 'nobody is behind any more');
  same(said(visit('payments', [as(PVA), ...get({ tab: 'behind', sub: 731, sure: 1 }), ...post('end', 731)]).html), 'This subscription has ended already.', 'ending it twice says so');
}
// the days of grace are over, or the family cancelled: the card is not tried again
begin('behind, after the days of grace', office().site);
{
  const late = visit('payments', [as(PVA), ...get({ tab: 'behind' })], '2027-02-14T09:00').html;
  same(rows(page(late)), ['Thabo Nkosi, CAPS 3 Subjects | R760 is due: R700 and the R60 late fee. The card is not tried again. Classes closed on Saturday 13 February. | View [btn btn-ghost] /payments/?tab=behind&sub=731'], 'after the grace: no more tries, classes closed');
  expect(facts(sheet(visit('payments', [as(PVA), ...get({ tab: 'behind', sub: 731 })], '2027-02-14T09:00').html)).includes('Classes Closed: Saturday 13 February'), 'the form says closed');
}

// ---- 4. A refund is recorded ----
begin('a refund is recorded', office().site);
{
  const empty = visit('payments', [as(PVA), ...get({ tab: 'refunds' })]).html;
  same(heads(page(empty)), ['To Pay Back'], 'with no refunds a Payments VA sees their own list');
  expect(/<div class="card ann-none">No refunds are waiting to be paid back\.<\/div>/.test(empty) && /<a class="btn btn-blue" href="\/payments\/\?tab=refunds&(amp;|#038;)sheet=new">Record A Refund<\/a>/.test(empty), 'empty, with Record A Refund');
  expect(/<div class="card ann-none">No refunds are waiting for you\.<\/div>/.test(visit('payments', [as(STAFF), ...get({ tab: 'refunds' })]).html), "a director's own list is To Approve");
  const form = visit('payments', [as(PVA), ...get({ tab: 'refunds', sheet: 'new' })]).html;
  expect(/<h2 id="team-title">Record A Refund<\/h2><p class="when">A director approves it before it is paid back<\/p>/.test(sheet(form)), 'the form');
  same([...sheet(form).matchAll(/<option value="([pr]\d+)"[^>]*>([^<]*)<\/option>/g)].map(m => `${m[1]} ${un(m[2])}`), [
    'r703 Neo Molefe, Registration fee, R125, Thursday 4 February',
    'r704 Zinhle Ngcobo, Registration fee, R125, Tuesday 2 February',
    'p733 Thabo Nkosi, CAPS 3 Subjects, January 2027, R700, Wednesday 6 January',
  ], 'the payments that were paid, newest first: no card check, no failed payment, no proof still to check');
  const send = (fields, who = PVA) => visit('payments', [as(who), ...get({ tab: 'refunds', sheet: 'new' }), ...post('record', 0, fields, who)]);
  same(errs(send({ pay: '', amount: '', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['Choose the payment to refund.', 'Type the amount in rand, without cents.'], 'an empty form');
  same(errs(send({ pay: 'p733', amount: '900', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['This payment was R700. A refund cannot be more.'], 'more than was paid');
  same(errs(send({ pay: 'p733', amount: '12.50', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['Type the amount in rand, without cents.'], 'cents');
  const other = send({ pay: 'p733', amount: '500', why: 'Other', note: '', how: 'Paystack', end: '1' }).html;
  same(errs(other), ['Say what the refund is for.'], 'Other needs a note');
  expect(/<option value="p733"[^>]* selected[^>]*>/.test(sheet(other)) && /name="amount"[^>]*value="500"/.test(sheet(other)) && /<option selected[^>]*>Other<\/option>|<option[^>]* selected[^>]*>Other</.test(sheet(other)) && /name="end" value="1"[^>]* checked/.test(sheet(other)), 'what was typed is still there');
  same(errs(send({ pay: 'r704', amount: '125', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['This payment came by EFT, so it is paid back by EFT.'], 'a fee that came by EFT goes back by EFT');
  same(errs(send({ pay: 'p732', amount: '100', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['Choose the payment to refund.'], 'a payment that failed cannot be refunded');
  same(errs(send({ pay: 'r701', amount: '100', why: 'Charged twice', note: '', how: 'EFT' }).html), ['Choose the payment to refund.'], 'nor a fee that is not confirmed');
  expect(refundIds().length === 0 && site().mail.length === 0, 'nothing was kept so far');
  send({ pay: 'p733', amount: '500', why: 'Charged twice', note: 'x', how: 'Paystack' }, VA);
  expect(refundIds().length === 0, 'a VA cannot record a refund');
  // a good one: part of January, ending the subscription
  const ok = send({ pay: 'p733', amount: '500', why: 'Changed their mind within 7 days', note: 'Asked by email on Monday.', how: 'Paystack', end: '1' });
  same(sentTo(ok), '/payments/?tab=refunds&did=recorded', 'recording goes back to the list');
  const id = refundIds()[0], m = site().meta[id];
  same([m._sxp_state, m._sxp_source, m._sxp_sub, m._sxp_learner, m._sxp_parent, m._sxp_emails, m._sxp_what, m._sxp_of, m._sxp_cents, m._sxp_why, m._sxp_note, m._sxp_how, m._sxp_end, m._sxp_by],
    ['asked', 'p733', '731', 'Thabo Nkosi', 'Nomsa Nkosi', 'nomsa@example.com', 'CAPS 3 Subjects, January 2027', '70000', '50000', 'Changed their mind within 7 days', 'Asked by email on Monday.', 'Paystack', '1', '62'], 'what the refund holds');
  same(mails(), ['owner@example.com | Refund to approve: Thabo Nkosi, R500'], 'the director is emailed');
  const mail = site().mail[0].message;
  expect(/A refund was recorded and waits for a director\./.test(mail) && /Payment: CAPS 3 Subjects, January 2027, R700, paid on Wednesday 6 January 2027 at 09:14/.test(mail) && /Refund: R500/.test(mail) && /Subscription: ends when the refund is approved/.test(mail) && /Recorded by: Busisiwe Radebe/.test(mail) && mail.includes(`/payments/?tab=refunds&refund=${id}`), `the email says what it is: ${mail}`);
  expect(!/\b\d{9,}\b/.test(mail), 'and carries no banking details');
  same(did(), ['62: Payments: Recorded a refund of R500 for Thabo Nkosi. It waits for a director.'], 'a line is kept');
  const list = visit('payments', [as(PVA), ...get({ tab: 'refunds', did: 'recorded' })]).html;
  same(said(list), 'The refund was recorded. It waits for a director.', 'the page says so');
  same(heads(page(list)), ['To Pay Back', 'Waiting For A Director'], "a Payments VA's lists");
  same(rows(section(page(list), 'Waiting For A Director')), [`Thabo Nkosi, R500 | CAPS 3 Subjects, January 2027. Changed their mind within 7 days. Recorded by Busisiwe Radebe today at 14:10. | (wait) Waiting For A Director View [btn btn-ghost] /payments/?tab=refunds&refund=${id}`], 'the row');
  // what is left of the payment
  same(errs(send({ pay: 'p733', amount: '300', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['Part of this payment is in a refund already. R200 is left.'], 'a second refund cannot take more than is left');
  send({ pay: 'p733', amount: '200', why: 'Charged twice', note: '', how: 'Paystack' });
  same(errs(send({ pay: 'p733', amount: '1', why: 'Charged twice', note: '', how: 'Paystack' }).html), ['All of this payment is in a refund already.'], 'and none once all of it is in refunds');
  expect(hist(visit('payments', [as(PVA), ...get({ tab: 'history' })]).html).some(r => /^Thabo Nkosi \| CAPS 3 Subjects, January 2027\..*\(wait\) Refunding$/.test(r)), 'History says the payment is being refunded');
}

// ---- 5. A director decides, and the refund is paid back ----
const withRefund = (fields = {}) => office(M => record(M, 751, 'sxp_refund', { state: 'asked', source: 'p733', sub: '731', learner: 'Thabo Nkosi', parent: 'Nomsa Nkosi', emails: 'nomsa@example.com', what: 'CAPS 3 Subjects, January 2027', paid_at: String(T(6, 9, 14, 0)), of: '70000', cents: '50000', why: 'Changed their mind within 7 days', note: 'Asked by email on Monday.', how: 'Paystack', end: '1', by: String(PVA), at: String(T(8, 11, 30)), decided_by: '', decided_at: '', decided_note: '', back_by: '', back_at: '', back_ref: '', ...fields }, { title: 'Thabo Nkosi, R500' })).site;
begin('a director approves a refund and it is paid back', withRefund());
{
  // the Payments VA reads it and cannot decide
  const mine = visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 })]).html;
  expect(/<h2 id="team-title">Refund Of R500<\/h2><p class="when">Thabo Nkosi, CAPS 3 Subjects, January 2027<\/p><\/div><span class="state wait">Waiting For A Director<\/span>/.test(sheet(mine)), 'the form, with where it stands');
  same(facts(sheet(mine)), ['Paid: Wednesday 6 January at 09:14, R700', 'Refund: R500 of the R700 paid', 'Reason: Changed their mind within 7 days', 'Note: Asked by email on Monday.', 'Paid Back By: Paystack, to the card', 'Subscription: Ends when the refund is approved', 'Parent: Nomsa Nkosi', 'Recorded By: Busisiwe Radebe, on Monday 8 February at 11:30'], 'what it says');
  expect(/A director approves or declines this refund\. You are emailed as soon as it is decided\./.test(sheet(mine)) && !/name="sxp_pay"/.test(sheet(mine)), 'a Payments VA has nothing to send');
  const tried = visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 }), ...post('decide', 751, { what: 'approved', note: '' })]).html;
  expect(meta(751, 'state') === 'asked' && meta(731, 'ended') === '', 'a Payments VA cannot approve');
  // Home: the director's own list has it
  const home = visit('dashboard', [as(STAFF)]).html;
  expect(waits(section2(home, 'Awaiting Your Action')).some(r => r.startsWith('1 | Refund To Approve | A recorded refund waits for a director. Approve or decline it. | Open Payments [btn] /payments/?tab=refunds&refund=751')), `a director's Home has Refund To Approve: ${JSON.stringify(waits(section2(home, 'Awaiting Your Action')))}`);
  const dir = visit('payments', [as(STAFF), ...get({ tab: 'refunds' })]).html;
  same(tabs(dir), 'To Check 2 | Behind 1 | Refunds 1* | History', "a director's count is what waits for a director");
  same(rows(section(page(dir), 'To Approve')), ['Thabo Nkosi, R500 | CAPS 3 Subjects, January 2027. Changed their mind within 7 days. Recorded by Busisiwe Radebe on Monday 8 February at 11:30. | (wait) Waiting For A Director View [btn] /payments/?tab=refunds&refund=751'], "a director's To Approve");
  const open = visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: 751 })]).html;
  expect(/<label for="rf-note">Comment<\/label>/.test(sheet(open)) && /name="what" value="declined"[^>]*>Decline<\/button>/.test(sheet(open)) && /name="what" value="approved"[^>]*>Approve<\/button>/.test(sheet(open)), 'a director has Comment, Decline and Approve');
  same(errs(visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: 751 }), ...post('decide', 751, { what: 'declined', note: '' }, STAFF)]).html), ['Say why the refund is declined.'], 'declining needs a comment');
  expect(meta(751, 'state') === 'asked', 'and nothing was decided');
  const ok = visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: 751 }), ...post('decide', 751, { what: 'approved', note: '' }, STAFF)]);
  same(sentTo(ok), '/payments/?tab=refunds&did=approved', 'approving goes back to the list');
  expect(meta(751, 'state') === 'approved' && meta(751, 'decided_by') === '1' && /^\d+$/.test(meta(751, 'decided_at')), 'approved, by whom and when');
  expect(meta(731, 'ended') === '2027-02-09' && meta(731, 'stopped') === '1', 'the subscription has ended with it');
  same(mails(), ['busisiwe.radebe@example.com | Refund approved: Thabo Nkosi, R500', 'nomsa@example.com | Your subscription has ended'], 'the Payments VA and the family are emailed');
  expect(/Site Owner approved the refund of R500 for Thabo Nkosi\./.test(site().mail[0].message) && /Pay it back in Paystack, to the card that paid, then choose Mark As Paid Back: \/payments\/\?tab=refunds&refund=751/.test(site().mail[0].message), `what the Payments VA reads: ${site().mail[0].message}`);
  expect(/We have approved a refund of R500 of the R700 you paid for CAPS 3 Subjects, January 2027 \(Thabo Nkosi\)\./.test(site().mail[1].message) && /We will pay it back to the card that paid and email you once it is done\./.test(site().mail[1].message) && /The subscription has ended: classes are closed and the card will not be charged again\./.test(site().mail[1].message), `what the family reads: ${site().mail[1].message}`);
  same(did(), ['1: Payments: Approved the refund of R500 for Thabo Nkosi. The subscription has ended.'], 'a line is kept');
  same(said(visit('payments', [as(STAFF), ...get({ tab: 'refunds', did: 'approved' })]).html), 'Refund approved. It waits to be paid back.', 'the page says so');
  same(errs(visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: 751 }), ...post('decide', 751, { what: 'declined', note: 'No.' }, STAFF)]).html), ['This refund has been decided already.'], 'deciding it again says it is decided');
  expect(meta(751, 'state') === 'approved' && site().mail.length === 2, 'and deciding it again changes nothing');
  // the Payments VA pays it back
  const home2 = visit('dashboard', [as(PVA)]).html;
  expect(waits(section2(home2, 'Awaiting Your Action')).some(r => r.startsWith('1 | Refund To Pay Back | A director approved it. Pay it back, then choose Mark As Paid Back. | Open Payments [btn] /payments/?tab=refunds')), `a Payments VA's Home has Refund To Pay Back: ${JSON.stringify(waits(section2(home2, 'Awaiting Your Action')))}`);
  const back = visit('payments', [as(PVA), ...get({ tab: 'refunds' })]).html;
  same(tabs(back), 'To Check 2 | Behind | Refunds 1* | History', "a Payments VA's count is what waits to be paid back");
  same(rows(section(page(back), 'To Pay Back')), ['Thabo Nkosi, R500 | CAPS 3 Subjects, January 2027. Changed their mind within 7 days. Recorded by Busisiwe Radebe on Monday 8 February at 11:30. | (ok) To Pay Back View [btn] /payments/?tab=refunds&refund=751'], 'To Pay Back');
  const form = visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 })]).html;
  expect(/Pay R500 back in Paystack, to the card that paid, then mark it here\. The family is emailed\./.test(sheet(form)) && /<label for="rf-ref">Paystack Refund Reference<\/label>/.test(sheet(form)) && />Mark As Paid Back<\/button>/.test(sheet(form)), 'the form to mark it');
  expect(facts(sheet(form)).includes('Subscription: Ended') && facts(sheet(form)).includes('Approved By: Site Owner, today at 14:10'), 'it says who approved it and that the subscription ended');
  same(errs(visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 }), ...post('back', 751, { ref: '' })]).html), ['Type the reference Paystack gave the refund.'], 'the reference is needed');
  visit('payments', [as(VA), ...get({ tab: 'refunds', refund: 751 }), ...post('back', 751, { ref: 'RF-1' }, VA)]);
  expect(meta(751, 'state') === 'approved', 'a VA cannot mark it');
  const paid = visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 }), ...post('back', 751, { ref: 'RF-20270209-1' })]);
  same(sentTo(paid), '/payments/?tab=refunds&did=back', 'marking goes back to the list');
  expect(meta(751, 'state') === 'paid' && meta(751, 'back_ref') === 'RF-20270209-1' && meta(751, 'back_by') === '62', 'paid back, with the reference');
  same(mails().slice(2), ['nomsa@example.com | Your refund of R500'], 'the family is emailed');
  expect(/We have paid back R500 of the R700 you paid for CAPS 3 Subjects, January 2027 \(Thabo Nkosi\)\./.test(site().mail[2].message) && /It went back to the card that paid\. A bank can take up to 10 working days to show it\./.test(site().mail[2].message) && !site().mail[2].message.includes('RF-20270209-1'), `what the family reads: ${site().mail[2].message}`);
  same(did().slice(1), ['62: Payments: Marked the refund of R500 for Thabo Nkosi as paid back.'], 'a line is kept');
  const end = visit('payments', [as(PVA), ...get({ tab: 'refunds', did: 'back' })]).html;
  same(said(end), 'Marked as paid back. The family was emailed.', 'the page says so');
  same(heads(page(end)), ['To Pay Back', 'Done'], 'it is under Done');
  expect(rows(section(page(end), 'Done'))[0].includes('(off) Paid Back View [btn btn-ghost]'), 'as Paid Back');
  expect(facts(sheet(visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 })]).html)).includes('Paid Back: Today at 14:10. RF-20270209-1'), 'the form shows the reference');
  same(errs(visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 }), ...post('back', 751, { ref: 'again' })]).html), ['This refund has been marked as paid back already.'], 'marking it twice says it is done');
  expect(meta(751, 'back_ref') === 'RF-20270209-1' && site().mail.length === 3, 'and changes nothing');
  expect(hist(visit('payments', [as(PVA), ...get({ tab: 'history' })]).html).some(r => /^Thabo Nkosi \| CAPS 3 Subjects, January 2027\..*\(off\) Refunded$/.test(r)), 'History says Refunded');
}
begin('a director declines a refund', withRefund({ how: 'EFT', source: 'r704', sub: '0', what: 'Registration fee', learner: 'Zinhle Ngcobo', parent: 'Sbu Ngcobo', emails: 'sbu@example.com,zinhle@example.com', of: '12500', cents: '12500', end: '', why: 'Charged twice', note: '' }));
{
  const open = visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: 751 })]).html;
  expect(!facts(sheet(open)).some(f => f.startsWith('Subscription')) && facts(sheet(open)).includes('Paid Back By: EFT') && facts(sheet(open)).includes('Refund: R125'), 'a registration fee has no subscription line');
  const no = visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: 751 }), ...post('decide', 751, { what: 'declined', note: 'The bank statement shows one payment only.' }, STAFF)]);
  same(sentTo(no), '/payments/?tab=refunds&did=declined', 'declining goes back to the list');
  expect(meta(751, 'state') === 'declined' && meta(751, 'decided_note') === 'The bank statement shows one payment only.', 'declined, with the comment');
  same(mails(), ['busisiwe.radebe@example.com | Refund declined: Zinhle Ngcobo, R125'], 'only the Payments VA is emailed');
  expect(/Comment: The bank statement shows one payment only\./.test(site().mail[0].message) && /Nothing is paid back\./.test(site().mail[0].message), 'with the comment');
  same(did(), ['1: Payments: Declined the refund of R125 for Zinhle Ngcobo.'], 'a line is kept');
  const list = visit('payments', [as(PVA), ...get({ tab: 'refunds', did: 'declined' })]).html;
  same(said(list), 'Refund declined.', 'the page says so');
  expect(rows(section(page(list), 'Done'))[0].includes('(off) Declined View [btn btn-ghost]'), 'it is under Done as Declined');
  const read = sheet(visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 })]).html);
  expect(facts(read).includes('Declined By: Site Owner, today at 14:10') && facts(read).includes('Comment: The bank statement shows one payment only.') && !/name="sxp_pay"/.test(read), 'the form shows the decision and has nothing to send');
  same(errs(visit('payments', [as(PVA), ...get({ tab: 'refunds', refund: 751 }), ...post('back', 751, { ref: 'x' })]).html), ['A director has not approved this refund.'], 'a declined refund cannot be marked as paid back');
  expect(meta(751, 'state') === 'declined', 'and stays declined');
  expect(hist(visit('payments', [as(PVA), ...get({ tab: 'history' })]).html).some(r => /^Zinhle Ngcobo \| Registration fee\..*\(ok\) Paid$/.test(r)), 'History says Paid again');
  // the payment can be refunded again
  expect(/<option value="r704"/.test(sheet(visit('payments', [as(PVA), ...get({ tab: 'refunds', sheet: 'new' })]).html)), 'and the payment is offered again');
}
// a director who records a refund is not emailed about it, and one who approves their own emails nobody
begin('a director records and approves a refund', office().site);
{
  visit('payments', [as(STAFF), ...get({ tab: 'refunds', sheet: 'new' }), ...post('record', 0, { pay: 'r703', amount: '125', why: 'Charged twice', note: 'Paid by card and by EFT.', how: 'Paystack' }, STAFF)]);
  const id = refundIds()[0];
  expect(id && meta(id, 'state') === 'asked' && meta(id, 'end') === '' && meta(id, 'emails') === 'karabo@example.com,neo@example.com', 'a director records one');
  same(mails(), [], 'and is not emailed about their own');
  visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: id }), ...post('decide', id, { what: 'approved', note: 'Seen on the statement.' }, STAFF)]);
  expect(meta(id, 'state') === 'approved', 'and approves it');
  same(mails(), [], 'nobody is emailed about what they did themselves');
  visit('payments', [as(STAFF), ...get({ tab: 'refunds', refund: id }), ...post('back', id, { ref: 'RF-2' }, STAFF)]);
  same(mails(), ['karabo@example.com | Your refund of R125', 'neo@example.com | Your refund of R125'], 'the family is emailed, one person per email');
  expect(/We have paid back R125 for the registration fee \(Neo Molefe\)\./.test(site().mail[0].message), `what they read: ${site().mail[0].message}`);
}

// ---- 6. History ----
begin('history, and finding a learner', office().site);
{
  const all = visit('payments', [as(PVA), ...get({ tab: 'history' })]).html;
  same(heads(page(all)), ['Latest Payments'], 'History has one list');
  same(hist(all), [
    'Ayanda Zulu | Registration fee. Today at 07:40. EFT. | R125 | (wait) To Check',
    'Bongani Dube | Registration fee. Monday 8 February at 19:12. EFT. | R125 | (wait) To Check',
    'Thabo Nkosi | CAPS 3 Subjects, February 2027. Monday 8 February at 06:00. Card. | R760 | (bad) Failed',
    'Neo Molefe | Registration fee. Thursday 4 February at 18:30. Card. | R125 | (ok) Paid',
    'Zinhle Ngcobo | Registration fee. Tuesday 2 February at 11:00. EFT. | R125 | (ok) Paid',
    'Thabo Nkosi | CAPS 3 Subjects, January 2027. Wednesday 6 January at 09:14. Card. | R700 | (ok) Paid',
  ], 'the latest payments, newest first, without the card check and the payment no longer owed');
  expect(/<form class="field pay-find" method="get" action="\/payments\/" role="search"><input type="hidden" name="tab" value="history"><label for="pay-find">Find A Learner<\/label>/.test(all), 'Find A Learner works without a script');
  same(hist(visit('payments', [as(PVA), ...get({ tab: 'history', find: 'THABO' })]).html).map(r => r.split(' | ')[0] + ' ' + r.split(' | ')[2]), ['Thabo Nkosi R760', 'Thabo Nkosi R700'], 'finding a learner, in any case');
  const none = visit('payments', [as(PVA), ...get({ tab: 'history', find: 'zzz' })]).html;
  expect(hist(none).length === 0 && /<div class="card ann-none">No payments for that name\.<\/div>/.test(none) && /name="find" type="search" value="zzz"/.test(none), 'no payments for a name nobody has');
}

console.log(`payments cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
