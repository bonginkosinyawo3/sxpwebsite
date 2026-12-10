// What the Register and Contact Us pages do with each kind of visit, checked with the WordPress stand-in (shim.php).
// No browser is needed. Each story below starts with an empty site (its own db file) and plays visits one after
// the other; the stand-in keeps the registrations, emails, files and calls to Paystack in that file.
// The stand-in for Paystack answers as the paystack= option says; nothing here talks to the real Paystack.
// Usage: node site/tests/register-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name) { story = name; stories++; db = path.join(out, `site-${stories}.json`); }
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the page gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };

// the hidden time field as the page prints it: drawn `age` seconds ago, signed the way the stand-in signs
const drawn = (age = 30) => { const t = Math.floor(Date.now() / 1000) - age; return `post=sxp_t:${t}.${crypto.createHash('md5').update('shim' + 'sxp-form-' + t).digest('hex')}`; };
const post = fields => Object.entries(fields).map(([k, v]) => `post=${k}:${v}`);

// reading a page
const shown = html => (html.match(/<(?:form|section) class="fstep" data-step="(\w+)"(?:(?! hidden)[^>])*>/g) || []).map(s => s.match(/data-step="(\w+)"/)[1]).join(',');
const lineUnder = (html, name) => (html.match(new RegExp(`name="${name}"[^>]*>(?:<span>.*?</span></label>\\s*)?<p class="err" role="alert">([^<]*)<`)) || [])[1] || '';
const uploadLine = (html, id) => (html.match(new RegExp(`id="${id}"[\\s\\S]*?</label>\\s*<p class="err" role="alert">([^<]*)<`)) || [])[1] || '';
const formLine = (html, step) => { const part = step === 'contact' ? html : html.split(`data-step="${step}"`)[1] || ''; return (part.match(/<p class="msg bad" role="alert">([^<]*)</) || [])[1] || ''; };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');

const DETAILS = {
  learner_first: 'Thabo', learner_last: 'Nkosi', learner_email: 'thabo@example.com', learner_phone: '082 555 0101',
  parent_name: 'Nomsa Nkosi', parent_phone: '083 555 0102', parent_email: 'nomsa@example.com', terms: '1',
};
const register = (more = {}, extra = []) => [...post({ sxp_form: 'register', ...DETAILS, ...more }), drawn(), ...extra];
const records = v => Object.keys(v.site.posts).map(id => ({ id, ...Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, val]) => [k.replace('_sxp_', ''), val])) }));
const token = v => records(v)[0].token;

// ---------- opening the page ----------
begin('plain visit');
let v = visit('register');
expect(shown(v.html) === 'ask', `shows "${shown(v.html)}", expected the question`);
expect(/not to be saved as a copy/.test(v.log), 'the page may be saved as a copy');
expect(/Have You Registered<br>With Us Yet\?/.test(v.html), 'the question is missing');
expect(/name="paymethod" value="online" disabled/.test(v.html) && /name="paymethod" value="eft" checked/.test(v.html), 'with no Paystack key, Pay Online should be off and EFT chosen');
expect(/Online payment is not switched on yet\./.test(v.html), 'no line saying online payment is off');
expect((v.html.match(/<dd>TBD<\/dd>/g) || []).length === 2, 'bank and account number should read TBD until they are filled in');
expect(/register\.js/.test(v.html) && /site\.js/.test(v.html), 'the scripts are not loaded');
expect(!/sk_test|sk_live/.test(v.html), 'a key is printed in the page');
v = visit('register', ['get=step:form']); expect(shown(v.html) === 'form', `?step=form shows "${shown(v.html)}"`);
v = visit('register', ['get=step:proof']); expect(shown(v.html) === 'proof', `?step=proof shows "${shown(v.html)}"`);
v = visit('register', ['get=step:<script>']); expect(shown(v.html) === 'ask', `an unknown step shows "${shown(v.html)}"`);
v = visit('register', ['get=step:done']); expect(sentTo(v) === '/register/', `"done" with no code goes to "${sentTo(v)}"`);
v = visit('register', ['get=step:pay', 'get=r:' + 'a'.repeat(32)]); expect(sentTo(v) === '/register/', `"pay" with an unknown code goes to "${sentTo(v)}"`);
v = visit('register', ['get=step:return', 'get=r:nonsense']); expect(sentTo(v) === '/register/', `"return" with a bad code goes to "${sentTo(v)}"`);

begin('with a test key and the banking details');
v = visit('register', ['key=test', 'bank', 'get=step:form']);
expect(/name="paymethod" value="online" checked/.test(v.html) && !/value="online" disabled/.test(v.html), 'Pay Online should be on and chosen');
expect(/Test mode\. No real payment is taken online\./.test(v.html), 'the test mode line is missing');
expect(/<dd>Example Bank<\/dd>/.test(v.html) && /<dd>1234567890<\/dd>/.test(v.html) && /<dt>Branch code<\/dt><dd>250655<\/dd>/.test(v.html), 'the banking details are not shown');
expect(!/shimshim/.test(v.html), 'the key is printed in the page');
v = visit('register', ['key=live']);
expect(!/Test mode/.test(v.html), 'a live key shows the test mode line');

// ---------- the form ----------
begin('nothing filled in');
v = visit('register', [...post({ sxp_form: 'register' }), drawn()]);
expect(shown(v.html) === 'form', `shows "${shown(v.html)}"`);
expect(unescape(lineUnder(v.html, 'learner_first')) === "Enter the learner's first name.", `first name line: "${lineUnder(v.html, 'learner_first')}"`);
expect(unescape(lineUnder(v.html, 'parent_email')) === "Enter the parent's email address.", `parent email line: "${lineUnder(v.html, 'parent_email')}"`);
expect(/id="terms-err" role="alert">Tick the box to accept the Terms &amp; Conditions and Privacy Policy\.</.test(v.html), 'no line about the tick box');
expect(records(v).length === 0, 'something was saved');

begin('details that are not right');
v = visit('register', register({ learner_email: 'thabo-at-example', learner_phone: '082 555', parent_name: '<script>alert(1)</script>Nomsa' }));
expect(shown(v.html) === 'form', `shows "${shown(v.html)}"`);
expect(lineUnder(v.html, 'learner_email') === 'This email address does not look right.', `email line: "${lineUnder(v.html, 'learner_email')}"`);
expect(/name="learner_email"[^>]*value="thabo-at-example"/.test(v.html), 'the email as typed is not kept in the box');
expect(lineUnder(v.html, 'learner_phone') === 'Enter the full number, with at least 10 digits.', `phone line: "${lineUnder(v.html, 'learner_phone')}"`);
expect(!/<script>alert/.test(v.html), 'typed code is printed as code');
expect(/name="learner_first"[^>]*value="Thabo"/.test(v.html) && /name="terms" value="1" id="terms" checked/.test(v.html), 'what was typed is not kept');
expect(records(v).length === 0, 'something was saved');

begin('Continue without JavaScript');
v = visit('register', [...register({ sxp_next: 'pay' }).filter(a => !a.startsWith('post=sxp_t')), 'key=test']);
expect(shown(v.html) === 'pay', `shows "${shown(v.html)}", expected the fee`);
expect(/name="parent_name"[^>]*value="Nomsa Nkosi"/.test(v.html), 'the details do not travel on to the fee step');
expect(records(v).length === 0 && v.site.http.length === 0, 'Continue alone saved or paid something');
v = visit('register', register({ sxp_next: 'pay', learner_last: '' }));
expect(shown(v.html) === 'form' && unescape(lineUnder(v.html, 'learner_last')) === "Enter the learner's last name.", 'Continue with a box empty does not stay on the form');

// ---------- paying by EFT ----------
begin('EFT with a Proof of Payment');
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:My Proof.PDF', 'bank']));
let r = records(v);
expect(r.length === 1, `${r.length} registrations saved`);
expect(sentTo(v) === `/register/?step=done&r=${r[0] && r[0].token}`, `goes to "${sentTo(v)}"`);
expect(r[0] && r[0].status === 'proof_uploaded' && r[0].method === 'eft' && r[0].year === '2027', `saved as ${JSON.stringify(r[0])}`);
expect(r[0] && r[0].learner_email === 'thabo@example.com' && r[0].parent_phone === '083 555 0102' && /UTC$/.test(r[0].terms_at), 'the details are not all saved');
expect(r[0] && /^https:\/\/sciencexperts\.test\/wp-content\/uploads\/sxp-proofs\/2026\/12\/proof-[a-f0-9]{32}\.pdf$/.test(r[0].proof_url), `proof saved as "${r[0] && r[0].proof_url}"`);
expect(v.site.posts[r[0].id].status === 'private' && v.site.posts[r[0].id].title === 'Thabo Nkosi', 'the record is not private or not named after the learner');
expect(v.site.mail.length === 2, `${v.site.mail.length} emails sent, expected 2`);
const [family, staff] = v.site.mail;
expect(family && family.to.join() === 'nomsa@example.com,thabo@example.com' && family.subject === 'You are registered for 2027 at ScienceXperts eTutoring', `family email: ${JSON.stringify(family && [family.to, family.subject])}`);
expect(family && /Thabo Nkosi is registered for 2027 enrolment/.test(family.message) && /R125, paid by EFT/.test(family.message) && /Packages go on sale on 15 Dec 2026\./.test(family.message) && /063 881 8244/.test(family.message), 'the family email is missing a line');
expect(staff && staff.to.join() === 'office@example.com' && /New 2027 registration: Thabo Nkosi/.test(staff.subject) && /post\.php\?post=101&action=edit/.test(staff.message), `staff email: ${JSON.stringify(staff && [staff.to, staff.subject])}`);
expect(v.site.http.length === 0, 'Paystack was called for an EFT');
const eftToken = r[0].token;
v = visit('register', ['get=step:done', `get=r:${eftToken}`]);
expect(shown(v.html) === 'done' && /Registration Successful, Proceed to Choose Plan/.test(v.html) && /Packages go on sale on 15 Dec 2026\./.test(v.html), 'the done step does not show');
expect(!/thabo@example\.com|Nkosi/.test(v.html), 'the done step prints personal details');
v = visit('register', ['get=step:done', `get=r:${eftToken}`, 'today=2026-12-15']);
expect(!/Packages go on sale/.test(v.html), 'the sale date line still shows on the day');
v = visit('register', ['get=step:pay', `get=r:${eftToken}`]);
expect(sentTo(v) === `/register/?step=done&r=${eftToken}`, 'a settled registration can be paid again');
v = visit('register', [...post({ sxp_form: 'pay', r: eftToken, paymethod: 'eft' }), 'file=proof:again.pdf']);
expect(sentTo(v) === `/register/?step=done&r=${eftToken}` && v.site.uploads.length === 1 && v.site.mail.length === 2, 'a settled registration took a second proof or sent more emails');
// the same learner again
v = visit('register', register({ paymethod: 'eft', parent_name: 'Someone Else' }, ['file=proof:pop.pdf']));
expect(shown(v.html) === 'form' && lineUnder(v.html, 'learner_email') === 'This learner is already registered for 2027. Go back and choose Yes to continue.', `registering the same learner twice: step "${shown(v.html)}", line "${lineUnder(v.html, 'learner_email')}"`);
expect(records(v).length === 1 && v.site.uploads.length === 1, 'the second try saved a record or a file');

begin('EFT problems');
v = visit('register', register({ paymethod: 'eft' }));
expect(shown(v.html) === 'pay' && uploadLine(v.html, 'r-proof') === 'Attach your Proof of Payment. A PDF, JPG or PNG file.', `no file: step "${shown(v.html)}", line "${uploadLine(v.html, 'r-proof')}"`);
expect(/name="paymethod" value="eft" checked/.test(v.html) && !/id="eft-box" class="eft" hidden/.test(v.html), 'the EFT choice is not kept open');
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:virus.exe']));
expect(uploadLine(v.html, 'r-proof') === 'Upload a PDF, JPG or PNG file.', `wrong kind of file: "${uploadLine(v.html, 'r-proof')}"`);
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:scan.png:9000000']));
expect(uploadLine(v.html, 'r-proof') === 'The file is too big. The limit is 8 MB.', `big file: "${uploadLine(v.html, 'r-proof')}"`);
expect(records(v).length === 0 && v.site.uploads.length === 0 && v.site.mail.length === 0, 'a refused file still saved something');
v = visit('register', register({ paymethod: 'online' }));
expect(shown(v.html) === 'pay' && formLine(v.html, 'pay') === 'Online payment is not switched on yet. Please pay by EFT.', `online with no key: "${formLine(v.html, 'pay')}"`);
expect(records(v).length === 0, 'online with no key saved a record');

begin('forms a program sends');
v = visit('register', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'eft', sxp_extra: 'http://spam.example' }), drawn(), 'file=proof:pop.pdf']);
expect(shown(v.html) === 'pay' && formLine(v.html, 'pay') === 'Something went wrong while sending the form. Please try again.', `hidden box filled in: "${formLine(v.html, 'pay')}"`);
v = visit('register', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'eft' }), drawn(0), 'file=proof:pop.pdf']);
expect(formLine(v.html, 'pay') === 'Something went wrong while sending the form. Please try again.', 'a form sent the second it was drawn was accepted');
v = visit('register', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'eft', sxp_t: '1700000000.' + 'a'.repeat(32) }), 'file=proof:pop.pdf']);
expect(formLine(v.html, 'pay') === 'Something went wrong while sending the form. Please try again.', 'a made-up time was accepted');
v = visit('register', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'eft' }), 'file=proof:pop.pdf']);
expect(formLine(v.html, 'pay') === 'Something went wrong while sending the form. Please try again.', 'a form with no time was accepted');
expect(records(v).length === 0 && v.site.uploads.length === 0 && v.site.mail.length === 0, 'a refused form saved a record, a file or sent an email');
v = visit('register', [...post({ sxp_form: 'proof', email: 'thabo@example.com', sxp_extra: 'x' }), drawn(), 'file=proof:pop.pdf']);
expect(shown(v.html) === 'proof' && formLine(v.html, 'proof') === 'Something went wrong while sending the form. Please try again.' && v.site.uploads.length === 0, 'the "already registered" form took a file from a program');

begin('too many forms from one connection');
for (let i = 0; i < 60; i++) v = visit('register', register({ paymethod: 'eft', learner_email: `learner${i}@example.com` }));
expect(uploadLine(v.html, 'r-proof') !== '', 'the 60th form was not looked at');
v = visit('register', register({ paymethod: 'eft', learner_email: 'learner61@example.com' }, ['file=proof:pop.pdf']));
expect(formLine(v.html, 'pay') === 'Too many forms were sent from this connection. Please try again in an hour.' && records(v).length === 0 && v.site.uploads.length === 0, `the 61st form in an hour: "${formLine(v.html, 'pay')}"`);

// ---------- paying online ----------
function startOnline(more = []) {
  const s = visit('register', register({ paymethod: 'online' }, ['key=test', ...more]));
  return { s, rec: records(s)[0] };
}
begin('online, paid');
let { s, rec } = startOnline();
expect(sentTo(s) === 'https://checkout.paystack.com/shim1', `goes to "${sentTo(s)}", expected Paystack's page`);
expect(rec && rec.status === 'awaiting_payment' && rec.method === 'online' && /^sxp-reg-101-[a-f0-9]{12}$/.test(rec.reference), `saved as ${JSON.stringify(rec)}`);
let call = s.site.http[0];
expect(s.site.http.length === 1 && call.method === 'POST' && call.url === 'https://api.paystack.co/transaction/initialize' && call.key === 'sent', `call to Paystack: ${JSON.stringify(call)}`);
expect(call && call.body.amount === 12500 && call.body.currency === 'ZAR' && call.body.email === 'nomsa@example.com' && call.body.reference === rec.reference && call.body.callback_url === `/register/?step=return&r=${rec.token}`, `payment asked for: ${JSON.stringify(call && call.body)}`);
expect(s.site.mail.length === 0, 'an email went out before the payment');
expect(s.site.cron.length === 1 && s.site.cron[0].hook === 'sxp_recheck_fee' && s.site.cron[0].args[0] === 101, 'no later check was planned');
v = visit('register', ['get=step:done', `get=r:${rec.token}`, 'key=test']);
expect(sentTo(v) === `/register/?step=pay&r=${rec.token}`, 'the done step opens before the payment');
// back from Paystack. The address also carries someone else's reference: it must be ignored.
v = visit('register', ['get=step:return', `get=r:${rec.token}`, 'get=reference:someone-elses-payment', 'get=trxref:someone-elses-payment', 'key=test', 'paystack=success']);
r = records(v)[0];
expect(sentTo(v) === `/register/?step=done&r=${rec.token}`, `after paying goes to "${sentTo(v)}"`);
expect(r.status === 'paid' && r.amount === '12500' && r.paid_at === '2026-12-10T09:15:00.000Z', `after paying saved as ${JSON.stringify(r)}`);
call = v.site.http[1];
expect(v.site.http.length === 2 && call.method === 'GET' && call.url === `https://api.paystack.co/transaction/verify/${rec.reference}` && call.key === 'sent', `check with Paystack: ${JSON.stringify(call)}`);
expect(v.site.mail.length === 2 && /R125, paid online\./.test(v.site.mail[0].message) && v.site.mail[0].message.includes(rec.reference) && /Paid online through Paystack/.test(v.site.mail[1].message), 'the emails after paying are not right');
v = visit('register', ['get=step:return', `get=r:${rec.token}`, 'key=test']);
expect(sentTo(v) === `/register/?step=done&r=${rec.token}` && v.site.http.length === 2 && v.site.mail.length === 2, 'coming back a second time asked Paystack or emailed again');
v = visit('register', ['cron=sxp_recheck_fee:101', 'key=test']);
expect(v.site.http.length === 2 && v.site.mail.length === 2, 'the later check ran again for a paid registration');

for (const [answer, where, why] of [['failed', 'failed', 'a failed payment'], ['abandoned', 'failed', 'a payment that was left'], ['short', 'failed', 'a payment of less than the fee'],
  ['usd', 'failed', 'a payment in another currency'], ['wrongref', 'failed', 'an answer about another payment'], ['ongoing', 'checking', 'a payment still under way'],
  ['down', 'checking', 'Paystack not answering'], ['refused', 'checking', 'Paystack refusing the key']]) {
  begin(`online, ${why}`);
  ({ s, rec } = startOnline());
  v = visit('register', ['get=step:return', `get=r:${rec.token}`, 'key=test', `paystack=${answer}`]);
  r = records(v)[0];
  expect(sentTo(v) === `/register/?step=pay&pay=${where}&r=${rec.token}`, `goes to "${sentTo(v)}"`);
  expect(r.status === 'awaiting_payment' && v.site.mail.length === 0, `counted as paid or emailed: ${r.status}, ${v.site.mail.length} emails`);
}
// the page they land on, and trying again
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'get=pay:failed', 'key=test']);
expect(shown(v.html) === 'pay' && formLine(v.html, 'pay') === 'The payment did not go through. Please try again, or pay by EFT.', `after a failed payment: step "${shown(v.html)}", line "${formLine(v.html, 'pay')}"`);
expect(/name="sxp_form" value="pay"/.test(v.html) && new RegExp(`name="r" value="${rec.token}"`).test(v.html) && !/data-step="form"/.test(v.html), 'the page for paying later is not set up for it');
expect(!/nomsa@example\.com|Nkosi/.test(v.html), 'the page for paying later prints personal details');
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'get=pay:checking', 'key=test']);
expect(/We are still waiting for Paystack to confirm the payment\./.test(formLine(v.html, 'pay')), `the "still waiting" line: "${formLine(v.html, 'pay')}"`);
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'get=pay:<script>', 'key=test']);
expect(formLine(v.html, 'pay') === '' && !/<script>"/.test(v.html), 'an unknown notice is shown');
v = visit('register', [...post({ sxp_form: 'pay', r: rec.token, paymethod: 'online' }), 'key=test']);
r = records(v)[0];
expect(sentTo(v) === 'https://checkout.paystack.com/shim2' && r.reference !== rec.reference && records(v).length === 1, `trying again goes to "${sentTo(v)}" with ${records(v).length} record(s)`);
v = visit('register', [...post({ sxp_form: 'pay', r: rec.token, paymethod: 'eft' }), 'key=test']);
expect(shown(v.html) === 'pay' && uploadLine(v.html, 'r-proof') === 'Attach your Proof of Payment. A PDF, JPG or PNG file.' && new RegExp(`name="r" value="${rec.token}"`).test(v.html), 'paying later by EFT without a file');
v = visit('register', [...post({ sxp_form: 'pay', r: rec.token, paymethod: 'eft' }), 'key=test', 'file=proof:pop.jpg']);
r = records(v)[0];
expect(sentTo(v) === `/register/?step=done&r=${rec.token}` && r.status === 'proof_uploaded' && r.method === 'eft' && v.site.mail.length === 2, `paying later by EFT: "${sentTo(v)}", ${r.status}`);
v = visit('register', [...post({ sxp_form: 'pay', r: 'f'.repeat(32), paymethod: 'online' }), 'key=test']);
expect(sentTo(v) === '/register/', 'paying later with an unknown code');

begin('online, paid on an earlier try left open in another tab');
({ s, rec } = startOnline());
v = visit('register', [...post({ sxp_form: 'pay', r: rec.token, paymethod: 'online' }), 'key=test']);
expect(records(v)[0].reference !== rec.reference && records(v)[0].tried === `${rec.reference},${records(v)[0].reference}`, `the tries are not both kept: ${records(v)[0].tried}`);
v = visit('register', ['get=step:return', `get=r:${rec.token}`, 'key=test', 'paystack=first']);
r = records(v)[0];
expect(sentTo(v) === `/register/?step=done&r=${rec.token}` && r.status === 'paid' && r.reference === rec.reference && v.site.mail.length === 2 && v.site.mail[0].message.includes(rec.reference), `a payment on the first try was missed: ${sentTo(v)}, ${r.status}, ${r.reference}`);

begin('online, Paystack cannot start the payment');
({ s, rec } = startOnline(['paystack=down']));
expect(rec && sentTo(s) === `/register/?step=pay&r=${rec.token}&pay=unavailable`, `goes to "${sentTo(s)}"`);
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'get=pay:unavailable', 'key=test']);
expect(formLine(v.html, 'pay') === 'We could not start the payment just now. Please try again in a few minutes, or pay by EFT.', `line: "${formLine(v.html, 'pay')}"`);
begin('online, a payment page that is not Paystack\'s');
({ s, rec } = startOnline(['paystack=evil']));
expect(rec && sentTo(s) === `/register/?step=pay&r=${rec.token}&pay=unavailable`, `goes to "${sentTo(s)}"`);

begin('online, paid but the page was closed');
({ s, rec } = startOnline());
v = visit('register', ['cron=sxp_recheck_fee:101', 'key=test', 'paystack=ongoing']);
expect(records(v)[0].status === 'awaiting_payment' && v.site.cron.length === 2 && v.site.mail.length === 0, 'a payment still under way was settled, or no second check was planned');
v = visit('register', ['cron=sxp_recheck_fee:101', 'key=test', 'paystack=success']);
expect(records(v)[0].status === 'paid' && v.site.mail.length === 2, `the later check did not pick the payment up: ${records(v)[0].status}`);
v = visit('register', ['cron=sxp_recheck_fee:999', 'key=test']);
expect(v.site.http.length === 3, 'a check for a record that does not exist called Paystack');

// ---------- "Yes, I have registered" ----------
begin('already registered, not in our list');
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn(), 'file=proof:pop.pdf']);
r = records(v);
expect(sentTo(v) === '/packages/', `goes to "${sentTo(v)}"`);
expect(r.length === 1 && r[0].method === 'returning' && r[0].status === 'proof_uploaded' && r[0].learner_email === 'old@example.com' && /proof-[a-f0-9]{32}\.pdf$/.test(r[0].proof_url), `saved as ${JSON.stringify(r[0])}`);
expect(v.site.mail.length === 1 && v.site.mail[0].to.join() === 'admin@example.com' && /earlier registration: old@example\.com/.test(v.site.mail[0].subject) && v.site.mail[0].message.includes(r[0].proof_url), 'staff were not told');
v = visit('register', [...post({ sxp_form: 'proof', email: '' }), drawn(), 'file=proof:pop.pdf']);
expect(shown(v.html) === 'proof' && lineUnder(v.html, 'email') === 'Enter the email you registered with.' && v.site.uploads.length === 1, `no email: "${lineUnder(v.html, 'email')}"`);
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example' }), drawn(), 'file=proof:pop.pdf']);
expect(lineUnder(v.html, 'email') === 'This email address does not look right.' && /name="email"[^>]*value="old@example"/.test(v.html), `bad email: "${lineUnder(v.html, 'email')}"`);
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn()]);
expect(shown(v.html) === 'proof' && uploadLine(v.html, 'p-proof') === 'Attach your Proof of Payment. A PDF, JPG or PNG file.' && /name="email"[^>]*value="old@example.com"/.test(v.html), `no file: "${uploadLine(v.html, 'p-proof')}"`);

begin('already registered, started here and then paid by EFT');
({ s, rec } = startOnline());
v = visit('register', [...post({ sxp_form: 'proof', email: 'nomsa@example.com' }), drawn(), 'file=proof:pop.png']);
r = records(v);
expect(sentTo(v) === '/packages/' && r.length === 1 && r[0].status === 'proof_uploaded' && r[0].method === 'eft' && v.site.mail.length === 2, `the waiting registration was not completed: ${JSON.stringify(r.map(x => x.status))}, ${v.site.mail.length} emails`);
v = visit('register', [...post({ sxp_form: 'proof', email: 'thabo@example.com' }), drawn(), 'file=proof:pop2.png']);
expect(sentTo(v) === '/packages/' && records(v).length === 1 && v.site.mail.length === 3 && /earlier registration/.test(v.site.mail[2].subject), 'a second proof for a settled registration was not just passed on to staff');

// ---------- Contact Us ----------
begin('contact, plain visit');
v = visit('contact-us');
expect(/<h1>Contact Us<\/h1>/.test(v.html) && /063 881 8244/.test(v.html) && /Observatory, Cape Town/.test(v.html) && /name="message"/.test(v.html), 'the page is missing a part');
expect(/not to be saved as a copy/.test(v.log), 'the page may be saved as a copy');
const MESSAGE = { sxp_form: 'contact', name: 'Lindiwe Dlamini', email: 'lindiwe@example.com', message: 'Do you tutor Grade 9?' };
v = visit('contact-us', [...post(MESSAGE), drawn(), 'bank']);
expect(sentTo(v) === '/contact-us/?sent=1', `goes to "${sentTo(v)}"`);
let m = v.site.mail[0];
expect(v.site.mail.length === 1 && m.to.join() === 'office@example.com' && m.subject === 'Website message from Lindiwe Dlamini' && /Do you tutor Grade 9\?/.test(m.message) && m.headers.join() === 'Reply-To: lindiwe@example.com', `the email: ${JSON.stringify(m)}`);
v = visit('contact-us', ['get=sent:1']);
expect(/<h2>Message Sent<\/h2>/.test(v.html) && !/name="message"/.test(v.html), 'the thank you does not show');

begin('contact, problems');
v = visit('contact-us', [...post({ sxp_form: 'contact', name: '', email: 'lindiwe-at-example', message: '' }), drawn()]);
expect(lineUnder(v.html, 'name') === 'Enter your name.' && lineUnder(v.html, 'email') === 'This email address does not look right.' && /<\/textarea><p class="err" role="alert">Write your message\.</.test(v.html), 'the lines under the boxes are not right');
expect(/name="email"[^>]*value="lindiwe-at-example"/.test(v.html) && v.site.mail.length === 0, 'the email as typed is not kept, or something was sent');
v = visit('contact-us', [...post({ ...MESSAGE, message: '</textarea><script>alert(1)</script> hello', email: '' }), drawn()]);
expect(!/<script>alert/.test(v.html) && /hello<\/textarea>/.test(v.html), 'typed code is printed as code, or the message is lost');
v = visit('contact-us', [...post({ ...MESSAGE, email: 'a@example.com\r\nBcc: victim@example.com' }), drawn()]);
m = v.site.mail[0];
expect(!m || !/\n|Bcc/i.test(m.headers.join()), `an extra header got into the email: ${JSON.stringify(m && m.headers)}`);
v = visit('contact-us', [...post({ ...MESSAGE, sxp_extra: 'x' }), drawn()]);
expect(formLine(v.html, 'contact') === 'Something went wrong while sending the form. Please try again.', 'the hidden box was ignored');
v = visit('contact-us', [...post(MESSAGE), drawn(), 'mail=down']);
expect(formLine(v.html, 'contact') === 'We could not send your message just now. Please try again in a few minutes, or WhatsApp us.' && /Do you tutor Grade 9\?<\/textarea>/.test(v.html), `email down: "${formLine(v.html, 'contact')}"`);
begin('contact, too many messages');
for (let i = 0; i < 10; i++) v = visit('contact-us', [...post(MESSAGE), drawn()]);
expect(sentTo(v) === '/contact-us/?sent=1' && v.site.mail.length === 10, 'the 10th message did not go');
v = visit('contact-us', [...post(MESSAGE), drawn()]);
expect(formLine(v.html, 'contact') === 'Too many messages were sent from this connection. Please try again in an hour, or WhatsApp us.' && v.site.mail.length === 10, `the 11th message: "${formLine(v.html, 'contact')}"`);

console.log(`register and contact cases: ${stories} stories, ${visits} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
