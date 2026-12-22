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
const proofs = path.join(out, 'uploads', 'sxp-proofs');
// each story starts with an empty site: its own db file, and no files kept
function begin(name) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.rmSync(path.join(out, 'uploads'), { recursive: true, force: true }); }
// the Proof of Payment files the site keeps: locked, in a folder of their own
const kept = () => (fs.existsSync(proofs) && fs.statSync(proofs).isDirectory() ? fs.readdirSync(proofs).filter(f => fs.statSync(path.join(proofs, f)).isFile()) : []);
const held = record => { try { const list = JSON.parse(record.proof_file); return Array.isArray(list) ? list : []; } catch (e) { return []; } };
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
// the day before packages go on sale, so the sale date line is in the email and on the done step (it goes on 15 Dec)
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:My Proof.PDF', 'bank', 'today=2026-12-14']));
let r = records(v);
expect(r.length === 1, `${r.length} registrations saved`);
expect(sentTo(v) === `/register/?step=done&r=${r[0] && r[0].token}`, `goes to "${sentTo(v)}"`);
expect(r[0] && r[0].status === 'proof_uploaded' && r[0].method === 'eft' && r[0].year === '2027', `saved as ${JSON.stringify(r[0])}`);
expect(r[0] && r[0].learner_email === 'thabo@example.com' && r[0].parent_phone === '083 555 0102' && /UTC$/.test(r[0].terms_at), 'the details are not all saved');
// the Proof of Payment: locked, under a name nobody can guess, with no address of its own
let files = kept();
expect(files.length === 1 && /^[a-f0-9]{32}\.bin$/.test(files[0]), `the files kept: ${files}`);
expect(held(r[0]).length === 1 && held(r[0])[0].file === files[0] && held(r[0])[0].ext === 'pdf' && held(r[0])[0].type === 'application/pdf' && !r[0].proof_url, `proof saved as ${r[0] && r[0].proof_file}, address "${r[0] && r[0].proof_url}"`);
const lying = fs.readFileSync(path.join(proofs, files[0]));
expect(!lying.includes('stand-in for') && !lying.includes('%PDF'), 'the Proof of Payment can be read as it lies on the site');
expect(!JSON.stringify(v.site.meta).includes('My Proof') && !JSON.stringify(v.site.meta).includes('uploads/'), "the file's own name or an address is kept with the record");
expect(!v.site.mail.some(m => /\.bin|sxp-proofs|My Proof/.test(m.message)), 'an email points at the file');
expect(v.site.posts[r[0].id].status === 'private' && v.site.posts[r[0].id].title === 'Thabo Nkosi', 'the record is not private or not named after the learner');
expect(v.site.mail.length === 2, `${v.site.mail.length} emails sent, expected 2`);
const [family, staff] = v.site.mail;
expect(family && family.to.join() === 'nomsa@example.com,thabo@example.com' && family.subject === 'You are registered for 2027 at ScienceXperts eTutoring', `family email: ${JSON.stringify(family && [family.to, family.subject])}`);
expect(family && /Thabo Nkosi is registered for 2027 enrolment/.test(family.message) && /R125, paid by EFT/.test(family.message) && /Packages go on sale on 15 Dec 2026\./.test(family.message) && /063 881 8244/.test(family.message), 'the family email is missing a line');
expect(staff && staff.to.join() === 'office@example.com' && /New 2027 registration: Thabo Nkosi/.test(staff.subject) && /post\.php\?post=101&action=edit/.test(staff.message), `staff email: ${JSON.stringify(staff && [staff.to, staff.subject])}`);
expect(v.site.http.length === 0, 'Paystack was called for an EFT');
const eftToken = r[0].token;
v = visit('register', ['get=step:done', `get=r:${eftToken}`, 'today=2026-12-14']);
expect(shown(v.html) === 'done' && /Registration Successful, Proceed to Choose Plan/.test(v.html) && /Packages go on sale on 15 Dec 2026\./.test(v.html), 'the done step does not show');
expect(!/thabo@example\.com|Nkosi/.test(v.html), 'the done step prints personal details');
v = visit('register', ['get=step:done', `get=r:${eftToken}`, 'today=2026-12-15']);
expect(!/Packages go on sale/.test(v.html), 'the sale date line still shows on the day');
v = visit('register', ['get=step:pay', `get=r:${eftToken}`]);
expect(sentTo(v) === `/register/?step=done&r=${eftToken}`, 'a settled registration can be paid again');
v = visit('register', [...post({ sxp_form: 'pay', r: eftToken, paymethod: 'eft' }), 'file=proof:again.pdf']);
expect(sentTo(v) === `/register/?step=done&r=${eftToken}` && kept().length === 1 && v.site.mail.length === 2, 'a settled registration took a second proof or sent more emails');
// the same learner again
v = visit('register', register({ paymethod: 'eft', parent_name: 'Someone Else' }, ['file=proof:pop.pdf']));
expect(shown(v.html) === 'form' && lineUnder(v.html, 'learner_email') === 'This learner is already registered for 2027. Go back and choose Yes to continue.', `registering the same learner twice: step "${shown(v.html)}", line "${lineUnder(v.html, 'learner_email')}"`);
expect(records(v).length === 1 && kept().length === 1, 'the second try saved a record or a file');
// staff open the Proof of Payment; nobody else can
const proofNonce = (id, n) => crypto.createHash('md5').update('shim-nonce' + `sxp_proof_file_${id}_${n}`).digest('hex');
const openProof = (id, n, more = []) => visit('register', ['admin-post=sxp_proof_file', `get=id:${id}`, `get=n:${n}`, `get=_wpnonce:${proofNonce(id, n)}`, ...more]);
v = openProof(r[0].id, 1, ['user=staff']);
expect(v.html === '%PDF-1.4\nstand-in for My Proof.PDF', `staff open the Proof of Payment and get "${v.html.slice(0, 60)}"`);
v = openProof(r[0].id, 1, ['user=learner']);
expect(/^DIED You are not allowed to open this file\./.test(v.html), `a learner who is logged in gets "${v.html.slice(0, 60)}"`);
v = openProof(r[0].id, 1);
expect(/^DIED Not signed in\./.test(v.html), `someone who is not logged in gets "${v.html.slice(0, 60)}"`);
v = visit('register', ['admin-post=sxp_proof_file', `get=id:${r[0].id}`, 'get=n:1', 'get=_wpnonce:made-up', 'user=staff']);
expect(/^DIED The link you followed has expired\./.test(v.html), `a made-up link gets "${v.html.slice(0, 60)}"`);
for (const n of [0, 2, -1]) {
  v = openProof(r[0].id, n, ['user=staff']);
  expect(/^DIED This file is no longer on the site\./.test(v.html), `file number ${n}, which the registration does not have, gets "${v.html.slice(0, 60)}"`);
}
v = openProof(999, 1, ['user=staff']);
expect(/^DIED This file is no longer on the site\./.test(v.html), 'a registration that does not exist gives a file');
// a file that was changed on the site's disk does not open
const onDisk = path.join(proofs, files[0]);
const asKept = fs.readFileSync(onDisk);
const changed = Buffer.from(asKept); changed[changed.length - 1] ^= 1;
fs.writeFileSync(onDisk, changed);
v = openProof(r[0].id, 1, ['user=staff']);
expect(/^DIED This file is no longer on the site\./.test(v.html), 'a Proof of Payment that was changed on the disk still opens');
fs.writeFileSync(onDisk, asKept);
// deleting the registration for good deletes its file, and one kept the earlier way under an address of its own
const earlier = path.join(proofs, '2026', '12', 'proof-' + 'ab'.repeat(16) + '.pdf');
const beside = path.join(proofs, '2026', '12', 'other.pdf');
fs.mkdirSync(path.dirname(earlier), { recursive: true });
fs.writeFileSync(earlier, 'an earlier proof'); fs.writeFileSync(beside, 'not ours to remove');
const site = JSON.parse(fs.readFileSync(db, 'utf8'));
site.meta[r[0].id]._sxp_proof_url = 'https://sciencexperts.test/wp-content/uploads/sxp-proofs/2026/12/proof-' + 'ab'.repeat(16) + '.pdf';
fs.writeFileSync(db, JSON.stringify(site));
v = visit('register', [`cron=before_delete_post:${r[0].id}`]);
expect(kept().length === 0 && !fs.existsSync(earlier) && fs.existsSync(beside), `after the registration is deleted: ${kept().length} locked files stay, the earlier file ${fs.existsSync(earlier) ? 'stays' : 'is gone'}, another file ${fs.existsSync(beside) ? 'stays' : 'is gone'}`);

begin('EFT problems');
v = visit('register', register({ paymethod: 'eft' }));
expect(shown(v.html) === 'pay' && uploadLine(v.html, 'r-proof') === 'Attach your Proof of Payment. A PDF, JPG or PNG file.', `no file: step "${shown(v.html)}", line "${uploadLine(v.html, 'r-proof')}"`);
expect(/name="paymethod" value="eft" checked/.test(v.html) && !/id="eft-box" class="eft" hidden/.test(v.html), 'the EFT choice is not kept open');
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:virus.exe']));
expect(uploadLine(v.html, 'r-proof') === 'Upload a PDF, JPG or PNG file.', `wrong kind of file: "${uploadLine(v.html, 'r-proof')}"`);
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:scan.png:9000000']));
expect(uploadLine(v.html, 'r-proof') === 'The file is too big. The limit is 8 MB.', `big file: "${uploadLine(v.html, 'r-proof')}"`);
expect(records(v).length === 0 && kept().length === 0 && v.site.mail.length === 0, 'a refused file still saved something');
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
expect(records(v).length === 0 && kept().length === 0 && v.site.mail.length === 0, 'a refused form saved a record, a file or sent an email');
v = visit('register', [...post({ sxp_form: 'proof', email: 'thabo@example.com', sxp_extra: 'x' }), drawn(), 'file=proof:pop.pdf']);
expect(shown(v.html) === 'proof' && formLine(v.html, 'proof') === 'Something went wrong while sending the form. Please try again.' && kept().length === 0, 'the "already registered" form took a file from a program');

begin('too many forms from one connection');
for (let i = 0; i < 60; i++) v = visit('register', register({ paymethod: 'eft', learner_email: `learner${i}@example.com` }));
expect(uploadLine(v.html, 'r-proof') !== '', 'the 60th form was not looked at');
v = visit('register', register({ paymethod: 'eft', learner_email: 'learner61@example.com' }, ['file=proof:pop.pdf']));
expect(formLine(v.html, 'pay') === 'Too many forms were sent from this connection. Please try again in an hour.' && records(v).length === 0 && kept().length === 0, `the 61st form in an hour: "${formLine(v.html, 'pay')}"`);

// ---------- paying online ----------
// The later checks of a registration fee that are planned. (The hourly run of the monthly payments is planned on
// every site as well: it is not one of these.)
const rechecks = s => s.site.cron.filter(c => c.hook === 'sxp_recheck_fee');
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
expect(rechecks(s).length === 1 && rechecks(s)[0].args[0] === 101, 'no later check was planned');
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
expect(records(v)[0].status === 'awaiting_payment' && rechecks(v).length === 2 && v.site.mail.length === 0, 'a payment still under way was settled, or no second check was planned');
v = visit('register', ['cron=sxp_recheck_fee:101', 'key=test', 'paystack=success']);
expect(records(v)[0].status === 'paid' && v.site.mail.length === 2, `the later check did not pick the payment up: ${records(v)[0].status}`);
v = visit('register', ['cron=sxp_recheck_fee:999', 'key=test']);
expect(v.site.http.length === 3, 'a check for a record that does not exist called Paystack');

// ---------- "Yes, I have registered" ----------
begin('already registered, not in our list');
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn(), 'file=proof:pop.pdf']);
r = records(v);
expect(sentTo(v) === '/packages/', `goes to "${sentTo(v)}"`);
expect(r.length === 1 && r[0].method === 'returning' && r[0].status === 'proof_uploaded' && r[0].learner_email === 'old@example.com' && held(r[0]).length === 1 && kept().join() === held(r[0])[0].file && !r[0].proof_url, `saved as ${JSON.stringify(r[0])}`);
expect(v.site.mail.length === 1 && v.site.mail[0].to.join() === 'admin@example.com' && /earlier registration: old@example\.com/.test(v.site.mail[0].subject) && v.site.mail[0].message.includes('Open it there: /wp-admin/post.php?post=101&action=edit') && !/\.bin|uploads|pop\.pdf/.test(v.site.mail[0].message), `staff were not told, or were sent the file: ${JSON.stringify(v.site.mail[0])}`);
v = visit('register', [...post({ sxp_form: 'proof', email: '' }), drawn(), 'file=proof:pop.pdf']);
expect(shown(v.html) === 'proof' && lineUnder(v.html, 'email') === 'Enter the email you registered with.' && kept().length === 1, `no email: "${lineUnder(v.html, 'email')}"`);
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
// the second file is kept with the same registration, and staff open each by its number
r = records(v);
expect(held(r[0]).length === 2 && kept().length === 2 && held(r[0])[1].type === 'image/png', `the registration holds ${held(r[0]).length} files, the site ${kept().length}`);
// the registration's own screen in WP Admin lists both, each with a link only staff can use
v = visit('register', [`admin-page=sxp_registration_box:${r[0].id}`, 'user=staff']);
const links = [...v.html.matchAll(/<th scope="row">(Proof of Payment[^<]*)<\/th><td><a href="([^"]*)"[^>]*>Open the file<\/a>/g)].map(m => [m[1], unescape(m[2])]);
expect(links.length === 2 && links[0][0] === 'Proof of Payment' && links[1][0] === 'Proof of Payment 2', `the screen lists ${JSON.stringify(links.map(l => l[0]))}`);
expect(links.every((l, i) => l[1] === `/wp-admin/admin-post.php?action=sxp_proof_file&id=${r[0].id}&n=${i + 1}&_wpnonce=${proofNonce(r[0].id, i + 1)}`), `the links: ${JSON.stringify(links.map(l => l[1]))}`);
expect(!/\.bin|uploads/.test(v.html), 'the screen prints where a file lies');
v = openProof(r[0].id, 2, ['user=staff']);
expect(v.html.endsWith('stand-in for pop2.png'), `staff open the second file and get "${v.html.slice(0, 60)}"`);
v = openProof(r[0].id, 1, ['user=staff']);
expect(v.html.endsWith('stand-in for pop.png'), 'the first file no longer opens');
// a registration holds five files at most: a sixth is not kept, and staff are not written to again
for (let n = 3; n <= 5; n++) v = visit('register', [...post({ sxp_form: 'proof', email: 'thabo@example.com' }), drawn(), `file=proof:pop${n}.pdf`]);
expect(held(records(v)[0]).length === 5 && kept().length === 5 && v.site.mail.length === 6, `after five: ${held(records(v)[0]).length} with the registration, ${kept().length} on the site, ${v.site.mail.length} emails`);
v = visit('register', [...post({ sxp_form: 'proof', email: 'thabo@example.com' }), drawn(), 'file=proof:pop6.pdf']);
expect(sentTo(v) === '/packages/' && held(records(v)[0]).length === 5 && kept().length === 5 && v.site.mail.length === 6 && records(v).length === 1, `a sixth file: goes to "${sentTo(v)}", ${kept().length} on the site, ${v.site.mail.length} emails`);

// ---------- the site cannot keep a file ----------
begin('the file cannot be kept');
// something else sits where the folder for the files should be
fs.mkdirSync(path.join(out, 'uploads'), { recursive: true });
fs.writeFileSync(proofs, 'in the way');
v = visit('register', register({ paymethod: 'eft' }, ['file=proof:pop.pdf']));
r = records(v);
expect(r.length === 1 && r[0].status === 'awaiting_payment' && held(r[0]).length === 0 && v.site.mail.length === 0, `saved as ${JSON.stringify(r.map(x => [x.status, x.proof_file]))}, ${v.site.mail.length} emails`);
expect(shown(v.html) === 'pay' && formLine(v.html, 'pay') === 'We could not save your Proof of Payment just now. Please try again in a few minutes.' && new RegExp(`name="r" value="${r[0] && r[0].token}"`).test(v.html), `the fee step: "${shown(v.html)}", line "${formLine(v.html, 'pay')}"`);
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn(), 'file=proof:pop.pdf']);
expect(shown(v.html) === 'proof' && formLine(v.html, 'proof') === 'We could not save your Proof of Payment just now. Please try again in a few minutes.' && /name="email"[^>]*value="old@example.com"/.test(v.html), `"already registered": "${shown(v.html)}", line "${formLine(v.html, 'proof')}"`);
expect(records(v).length === 1 && v.site.mail.length === 0, `a claim with no file was kept: ${records(v).length} records, ${v.site.mail.length} emails`);
// once the site can keep files again, the same registration is finished from the fee step
fs.rmSync(proofs);
v = visit('register', [...post({ sxp_form: 'pay', r: r[0].token, paymethod: 'eft' }), 'file=proof:pop.pdf']);
expect(sentTo(v) === `/register/?step=done&r=${r[0].token}` && records(v).length === 1 && records(v)[0].status === 'proof_uploaded' && held(records(v)[0]).length === 1 && kept().length === 1 && v.site.mail.length === 2, `the second try: "${sentTo(v)}", ${records(v)[0].status}, ${kept().length} files, ${v.site.mail.length} emails`);

// ---------- a learner and a parent may not use the same email (owner, 17 Dec) ----------
begin('the same email for the learner and the parent');
const SAME = "The parent's email must be different from the learner's.";
v = visit('register', register({ paymethod: 'eft', parent_email: 'Thabo@Example.com' }, ['file=proof:pop.pdf', 'bank']));
expect(shown(v.html) === 'form' && unescape(lineUnder(v.html, 'parent_email')) === SAME, `step "${shown(v.html)}", line under the parent's email "${unescape(lineUnder(v.html, 'parent_email'))}"`);
expect(lineUnder(v.html, 'learner_email') === '' && /name="parent_email"[^>]*value="Thabo@Example.com"[^>]*aria-invalid="true"/.test(v.html), "the line is under the wrong box, or what was typed is lost");
expect(records(v).length === 0 && kept().length === 0 && v.site.mail.length === 0, 'something was saved or sent');
v = visit('register', register({ sxp_next: 'pay', parent_email: 'thabo@example.com' }));
expect(shown(v.html) === 'form' && unescape(lineUnder(v.html, 'parent_email')) === SAME, 'Continue goes on with the same email twice');
// a box with a problem of its own keeps its own line
v = visit('register', register({ sxp_next: 'pay', learner_email: 'thabo-at-example', parent_email: 'thabo-at-example' }));
expect(lineUnder(v.html, 'learner_email') === 'This email address does not look right.' && lineUnder(v.html, 'parent_email') === 'This email address does not look right.', 'two bad emails that are the same');
v = visit('register', register({ sxp_next: 'pay', learner_email: '', parent_email: '' }));
expect(unescape(lineUnder(v.html, 'parent_email')) === "Enter the parent's email address.", 'two empty emails');
// two different emails go through
v = visit('register', register({ sxp_next: 'pay', parent_email: 'thabo.parent@example.com' }));
expect(shown(v.html) === 'pay', 'two different emails do not go on');
// the page's script holds the same line
expect(fs.readFileSync(path.join(theme, 'assets/js/register.js'), 'utf8').includes(`"${SAME}"`) && fs.readFileSync(path.join(theme, 'assets/js/choose-subjects.js'), 'utf8').includes(`"${SAME}"`), 'the page scripts do not hold the same line');

// ---------- each registration has a payment reference of its own (owner, 17 Dec) ----------
const codeOn = html => [(html.match(/name="sxp_code" value="([^"]*)"/) || [])[1] || '', (html.match(/<dt>Reference<\/dt><dd id="pay-code">([^<]*)<\/dd>/) || [])[1] || ''];
const SAMPLE = name => path.join(__dirname, 'proofs', name);
begin('the payment reference');
v = visit('register', ['bank']);
let [boxed, printed] = codeOn(v.html);
expect(/^REG-[1-9]\d{3}$/.test(boxed) && printed === boxed, `the fee step shows "${printed}", the form carries "${boxed}"`);
expect(!/Learner&#039;s name and surname|Learner's name and surname/.test(v.html), 'the old reference is still on the page');
expect(records(v).length === 0, 'opening the page saved something');
// the next visitor is not shown the same one (drawn by chance: twenty visits never all agree)
const drawnCodes = new Set([boxed]);
for (let i = 0; i < 4; i++) drawnCodes.add(codeOn(visit('register').html)[0]);
expect(drawnCodes.size > 1, 'every visit is shown the same reference');
// a problem on the fee step: the page comes back with the same reference
v = visit('register', register({ paymethod: 'eft', sxp_code: 'REG-1042' }, ['bank']));
expect(shown(v.html) === 'pay' && codeOn(v.html).join() === 'REG-1042,REG-1042', `after a problem the fee step shows ${codeOn(v.html)}`);
v = visit('register', register({ sxp_next: 'pay', sxp_code: 'REG-1042' }, ['bank']));
expect(shown(v.html) === 'pay' && codeOn(v.html).join() === 'REG-1042,REG-1042', `Continue without JavaScript shows ${codeOn(v.html)}`);
// paid by EFT with that reference: saved with it, and it is in both emails
// The sample PDFs in tests/proofs were made with a reference in the older style (SXP-), which stays good.
v = visit('register', register({ paymethod: 'eft', sxp_code: 'SXP-1042' }, [`photo=proof:pop.pdf:${SAMPLE('plain.pdf')}`, 'bank']));
r = records(v);
expect(r.length === 1 && r[0].code === 'SXP-1042' && r[0].status === 'proof_uploaded', `saved as ${JSON.stringify(r.map(x => [x.code, x.status]))}`);
expect(v.site.posts[r[0].id].content === 'SXP-1042' && v.site.posts[r[0].id].title === 'Thabo Nkosi', `the Search box will not find it: ${JSON.stringify(v.site.posts[r[0].id])}`);
expect(/R125, paid by EFT\.\nYour payment reference: SXP-1042\nWe have your Proof of Payment/.test(v.site.mail[0].message), `the family email: ${v.site.mail[0].message}`);
expect(/Paid by EFT\. The Proof of Payment is waiting to be checked\.\nPayment reference: SXP-1042\nFirst look at the proof: the PDF shows R125, our account number and the reference SXP-1042\.\n\nOpen it:/.test(v.site.mail[1].message), `the staff email: ${v.site.mail[1].message}`);
expect(!/First look|Check this|Check by eye/i.test(v.site.mail[0].message), 'the family email says something about the first look');
const first = r[0];
// the record's own screen and the list in WP Admin
v = visit('register', [`admin-page=sxp_registration_box:${first.id}`, 'user=staff']);
expect(/<th scope="row">Payment Reference<\/th><td>SXP-1042<\/td>/.test(v.html), 'the screen does not show the payment reference');
expect(/<th scope="row">First Look at the Proof<\/th><td>The PDF shows R125, our account number and the reference SXP-1042\.<p class="description">/.test(v.html), `the screen's first look: ${(v.html.match(/First Look at the Proof.*?<\/td>/) || [''])[0]}`);
expect(/the payment carries the Payment Reference above\./.test(v.html), 'the screen does not say where to look on the bank statement');
v = visit('register', ['admin-page=shim_registration_list', 'user=staff']);
expect(/<td class="sxp_payment"><strong>Proof Uploaded, To Check<\/strong><br><a [^>]*>View Proof of Payment<\/a><br>SXP-1042<\/td>/.test(v.html), `the list's row: ${(v.html.match(/<td class="sxp_payment">.*?<\/td>/) || [''])[0]}`);
expect(/<ul class="subsubsub"><\/ul>/.test(v.html), 'the list offers a mark nobody carries');
// someone else sends a form that carries the same reference: they get one of their own
v = visit('register', register({ paymethod: 'eft', sxp_code: 'SXP-1042', learner_email: 'lerato@example.com', learner_first: 'Lerato' }, ['file=proof:pop.jpg', 'bank']));
r = records(v);
const second = r.find(x => x.learner_email === 'lerato@example.com');
expect(r.length === 2 && second && /^REG-[1-9]\d{3}$/.test(second.code) && second.code !== 'SXP-1042', `the second registration's reference: ${second && second.code}`);
expect(v.site.mail[2].message.includes(`Your payment reference: ${second.code}`), 'the second family was emailed another reference than the one saved');
// a reference that is not one of ours is never saved
for (const [n, made] of ['REG-0001', 'SXP-1042', 'REG-123456', '<b>SXP-1042</b>', ''].entries()) {
  v = visit('register', register({ paymethod: 'eft', sxp_code: made, learner_email: `made${n}@example.com` }, ['file=proof:pop.png']));
  const saved = records(v).find(x => x.learner_email === `made${n}@example.com`);
  expect(saved && /^REG-[1-9]\d{3}$/.test(saved.code) && saved.code !== made, `"${made}" was saved as "${saved && saved.code}"`);
}
expect(new Set(records(v).map(x => x.code)).size === records(v).length, `two registrations share a reference: ${records(v).map(x => x.code)}`);

begin('the payment reference, paying online and paying later');
({ s, rec } = startOnline(['bank', 'post=sxp_code:REG-2077']));
expect(rec.code === 'REG-2077' && rec.reference !== rec.code, `saved with "${rec.code}"`);
// the fee step for a saved registration shows its own reference, and the form no longer carries one
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'get=pay:failed', 'key=test', 'bank']);
expect(codeOn(v.html).join() === ',REG-2077', `paying later shows ${codeOn(v.html)}`);
v = visit('register', ['get=step:return', `get=r:${rec.token}`, 'key=test', 'paystack=success', 'bank']);
expect(new RegExp(`R125, paid online\\.\\nYour payment reference: REG-2077\\nPaystack reference: ${rec.reference}\\n`).test(v.site.mail[0].message), `the family email: ${v.site.mail[0].message}`);
expect(new RegExp(`Paid online through Paystack\\. Paystack reference: ${rec.reference}\\nPayment reference: REG-2077\\n\\nOpen it:`).test(v.site.mail[1].message), `the staff email: ${v.site.mail[1].message}`);
// a registration from before references were given gets its own when its fee step is next shown
begin('the payment reference, a registration from before');
({ s, rec } = startOnline(['bank']));
let before = JSON.parse(fs.readFileSync(db, 'utf8'));
delete before.meta[rec.id]._sxp_code;
delete before.posts[rec.id].content;
fs.writeFileSync(db, JSON.stringify(before));
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'key=test', 'bank']);
r = records(v)[0];
expect(/^REG-[1-9]\d{3}$/.test(r.code) && codeOn(v.html)[1] === r.code && v.site.posts[r.id].content === r.code && v.site.posts[r.id].title === 'Thabo Nkosi', `given "${r.code}", shown "${codeOn(v.html)[1]}", ${JSON.stringify(v.site.posts[r.id])}`);
v = visit('register', ['get=step:pay', `get=r:${rec.token}`, 'key=test', 'bank']);
expect(records(v)[0].code === r.code, 'a second visit gave it another reference');

// ---------- the first look at a PDF proof, for staff only (owner, 17 Dec) ----------
const look = record => { try { return JSON.parse(record.proof_check); } catch (e) { return null; } };
const listRow = (html, id) => (html.match(new RegExp(`<tr data-id="${id}">(.*?)</tr>`)) || ['', ''])[1];
const views = html => [...html.matchAll(/<li class="(\w+)"><a href="([^"]*)"( class="current" aria-current="page")?>([^<]*) <span class="count">\((\d+)\)<\/span><\/a><\/li>/g)].map(m => [m[1], unescape(m[2]), !!m[3], m[4], +m[5]]);
begin('the first look at a proof');
// four families: a proof with everything, one with another reference, a screenshot, and a PDF that cannot be read
const families = [['a', 'plain.pdf', 'SXP-1042'], ['b', 'no-reference.pdf', 'REG-3051'], ['c', 'screenshot.png', 'REG-4400'], ['d', 'picture-only.pdf', 'REG-5123'], ['e', 'wrong-amount.pdf', 'SXP-1042']];
for (const [who, sample, code] of families) {
  v = visit('register', register({ paymethod: 'eft', sxp_code: code, learner_email: `${who}@example.com`, learner_first: who.toUpperCase() }, [`photo=proof:${sample}:${SAMPLE(sample)}`, 'bank']));
  // the family sees the same thing whatever the proof holds
  expect(sentTo(v) === `/register/?step=done&r=${records(v).find(x => x.learner_email === `${who}@example.com`).token}`, `${sample}: goes to "${sentTo(v)}"`);
  expect(!/First look|Check this|Check by eye/i.test(v.site.mail[v.site.mail.length - 2].message), `${sample}: the family email mentions the first look`);
}
const by = who => records(v).find(x => x.learner_email === `${who}@example.com`);
expect(kept().length === 5 && records(v).every(x => x.status === 'proof_uploaded'), 'not every proof was kept, whatever it holds');
expect(by('a').proof_flag === 'fine' && look(by('a')).found.join() === 'amount,account,reference' && look(by('a')).n === 1, `plain.pdf: ${by('a').proof_check}`);
expect(by('b').proof_flag === 'first' && look(by('b')).missing.join() === 'reference' && look(by('b')).found.join() === 'amount,account', `no-reference.pdf: ${by('b').proof_check}`);
expect(by('c').proof_flag === 'eye' && look(by('c')).kind === 'picture', `screenshot.png: ${by('c').proof_check}`);
expect(by('d').proof_flag === 'eye' && look(by('d')).kind === 'pdf', `picture-only.pdf: ${by('d').proof_check}`);
// family e typed the reference family a already has: they were given another, so the proof does not show theirs
expect(by('e').code !== 'SXP-1042' && by('e').proof_flag === 'first' && look(by('e')).missing.join() === 'amount,reference', `wrong-amount.pdf: ${by('e').code} ${by('e').proof_check}`);
const staffMail = who => v.site.mail.find(mail => /^New 2027 registration/.test(mail.subject) && mail.message.includes(`${who}@example.com`)).message;
expect(staffMail('b').includes('\nFirst look at the proof: check this one first. The PDF does not show the reference REG-3051. It does show R125 and our account number.\n'), `staff email for b: ${staffMail('b')}`);
expect(staffMail('c').includes('\nFirst look at the proof: check by eye. The site cannot read a photo or a screenshot.\n'), `staff email for c: ${staffMail('c')}`);
expect(staffMail('d').includes('\nFirst look at the proof: check by eye. The site could not read the text in this PDF.\n'), `staff email for d: ${staffMail('d')}`);
// the list in WP Admin: the marks, and the links that show only the marked ones
v = visit('register', ['admin-page=shim_registration_list', 'user=staff']);
expect(JSON.stringify(views(v.html)) === JSON.stringify([['sxp_first', '/wp-admin/edit.php?post_type=sxp_registration&sxp_mark=first', false, 'Check This One First', 2], ['sxp_eye', '/wp-admin/edit.php?post_type=sxp_registration&sxp_mark=eye', false, 'Check by Eye', 2], ['sxp_no_package', '/wp-admin/edit.php?post_type=sxp_registration&sxp_mark=no_package', false, 'No Package Yet', 5]]), `the links above the list: ${JSON.stringify(views(v.html))}`);
expect((v.html.match(/<tr data-id/g) || []).length === 5, 'the list does not show every registration');
expect(!/Check This|Check by/.test(listRow(v.html, by('a').id)), `a proof with everything is marked: ${listRow(v.html, by('a').id)}`);
expect(listRow(v.html, by('b').id).includes('<br><strong style="color:#b32d2e">Check This One First</strong><br>The PDF does not show the reference REG-3051. It does show R125 and our account number.<br>REG-3051</td>'), `row b: ${listRow(v.html, by('b').id)}`);
expect(listRow(v.html, by('c').id).includes('<br><strong>Check by Eye</strong><br>The site cannot read a photo or a screenshot.<br>REG-4400</td>'), `row c: ${listRow(v.html, by('c').id)}`);
expect(listRow(v.html, by('d').id).includes('<br><strong>Check by Eye</strong><br>The site could not read the text in this PDF.<br>REG-5123</td>'), `row d: ${listRow(v.html, by('d').id)}`);
v = visit('register', ['admin-page=shim_registration_list', 'user=staff', 'get=sxp_mark:first']);
expect([...v.html.matchAll(/<tr data-id="(\d+)"/g)].map(m => m[1]).sort().join() === [by('b').id, by('e').id].sort().join() && views(v.html)[0][2] === true && views(v.html)[1][2] === false, `"Check This One First" lists ${[...v.html.matchAll(/<tr data-id="(\d+)"/g)].map(m => m[1])}`);
v = visit('register', ['admin-page=shim_registration_list', 'user=staff', 'get=sxp_mark:eye']);
expect([...v.html.matchAll(/<tr data-id="(\d+)"/g)].map(m => m[1]).sort().join() === [by('c').id, by('d').id].sort().join(), '"Check by Eye" does not list the two');
v = visit('register', ['admin-page=shim_registration_list', 'user=staff', 'get=sxp_mark:nonsense']);
expect((v.html.match(/<tr data-id/g) || []).length === 5, 'a mark that does not exist narrows the list');
// the record's own screen says what was and was not found
v = visit('register', [`admin-page=sxp_registration_box:${by('b').id}`, 'user=staff']);
expect(/<th scope="row">First Look at the Proof<\/th><td>Check this one first\. The PDF does not show the reference REG-3051\. It does show R125 and our account number\.<p class="description">The site looks inside a PDF for the fee, our account number and the payment reference\. It only helps you choose which proof to check first: anyone can type those into a file\.<\/p><\/td>/.test(v.html), `screen b: ${(v.html.match(/First Look at the Proof.*?<\/td>/) || [''])[0]}`);
// once staff have confirmed a payment its mark is gone, from the row and from the count
let confirmed = JSON.parse(fs.readFileSync(db, 'utf8'));
confirmed.meta[by('b').id]._sxp_status = 'confirmed';
fs.writeFileSync(db, JSON.stringify(confirmed));
v = visit('register', ['admin-page=shim_registration_list', 'user=staff']);
expect(views(v.html)[0][4] === 1 && !/Check This|Check by/.test(listRow(v.html, Object.keys(confirmed.posts).find(id => confirmed.meta[id]._sxp_code === 'REG-3051'))), `after confirming: ${JSON.stringify(views(v.html))}`);

begin('the first look, with nothing of ours to look for');
// "Yes, I have registered": no reference was shown on that step, so none is looked for and the claim has none
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn(), `photo=proof:pop.pdf:${SAMPLE('no-reference.pdf')}`, 'bank']);
r = records(v)[0];
expect(r.method === 'returning' && !r.code && r.proof_flag === 'fine' && look(r).found.join() === 'amount,account' && look(r).code === '', `the claim: ${JSON.stringify([r.code, r.proof_check])}`);
v = visit('register', [`admin-page=sxp_registration_box:${r.id}`, 'user=staff']);
expect(/First Look at the Proof<\/th><td>The PDF shows R125 and our account number\.</.test(v.html) && !/Payment Reference/.test(v.html), `the claim's screen: ${(v.html.match(/First Look at the Proof.*?<\/td>/) || [''])[0]}`);
// a second file for the same claim: the look is about the newest file
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn(), 'file=proof:again.jpg', 'bank']);
r = records(v)[0];
expect(r.proof_flag === 'eye' && look(r).n === 2 && held(r).length === 2, `after a second file: ${r.proof_check}`);
v = visit('register', [`admin-page=sxp_registration_box:${r.id}`, 'user=staff']);
expect(/Check by eye\. The site cannot read a photo or a screenshot\. This is about Proof of Payment 2, the newest file\.</.test(v.html), `the screen after a second file: ${(v.html.match(/First Look at the Proof.*?<\/td>/) || [''])[0]}`);
// before our banking details are in ScienceXperts Settings, the account number is not looked for
begin('the first look, before the banking details are filled in');
v = visit('register', register({ paymethod: 'eft', sxp_code: 'SXP-1042' }, [`photo=proof:pop.pdf:${SAMPLE('other-account.pdf')}`]));
r = records(v)[0];
expect(r.proof_flag === 'fine' && look(r).found.join() === 'amount,reference', `with no account number of ours: ${r.proof_check}`);
// a PDF that is not one inside (the tests' usual stand-in file) is "check by eye", and never refused
v = visit('register', register({ paymethod: 'eft', learner_email: 'z@example.com' }, ['file=proof:pop.pdf']));
r = records(v).find(x => x.learner_email === 'z@example.com');
expect(r && r.status === 'proof_uploaded' && r.proof_flag === 'eye' && look(r).kind === 'pdf', `a PDF with nothing inside: ${r && r.proof_check}`);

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
