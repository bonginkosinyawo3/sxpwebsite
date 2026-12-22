// What the Choose Subjects and Checkout pages do with each kind of visit, checked with the WordPress stand-in
// (shim.php). No browser is needed. Each story below starts with an empty site (its own db file) and plays
// visits one after the other; the stand-in keeps the package orders and registrations in that file.
// Nobody chooses a package before registering (owner, 10 Dec 2026), so most stories register the learner first.
// Usage: node site/tests/choose-cases.js <theme folder> <folder for the output>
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
// fields as the form sends them; a list (the ticked subjects) is sent one box at a time
const post = fields => Object.entries(fields).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);

// reading a page
const shown = html => (html.match(/<section class="fstep" data-step="(\w+)"(?:(?! hidden)[^>])*>/g) || []).map(s => s.match(/data-step="(\w+)"/)[1]).join(',');
const lineUnder = (html, name) => (html.match(new RegExp(`name="${name}"[^>]*><p class="err" role="alert">([^<]*)<`)) || [])[1] || '';
const stepLine = (html, name) => (html.match(new RegExp(`role="alert" data-for="${name}">([^<]*)<`)) || [])[1] || '';
const hiddenBox = (html, name) => (html.match(new RegExp(`<input type="hidden" name="${name}" value="([^"]*)"`)) || [])[1];
const summary = html => ((html.match(/<ul class="summary" id="summary">([\s\S]*?)<\/ul>/) || [])[1] || '').replace(/<\/?li>/g, '|').replace(/\s*\|\s*/g, '|').replace(/^\||\|$/g, '').replace(/\|\|/g, '|');
const ticked = html => (html.match(/name="subjects\[\]" value="[^"]*" checked(?! disabled)/g) || []).map(s => s.match(/value="([^"]*)"/)[1]).join('|');
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const records = (v, type) => Object.keys(v.site.posts).filter(id => v.site.posts[id].type === type).map(id => ({ id, title: v.site.posts[id].title, ...Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, val]) => [k.replace('_sxp_', ''), val])) }));
const orders = v => records(v, 'sxp_order');
function change(id, field, value) { const site = JSON.parse(fs.readFileSync(db, 'utf8')); site.meta[id]['_sxp_' + field] = value; fs.writeFileSync(db, JSON.stringify(site)); }

const PARENT = { parent_name: 'Nomsa Nkosi', parent_email: 'nomsa@example.com' };
const LEARNER = { learner_first: 'Thabo', learner_last: 'Nkosi', learner_email: 'thabo@example.com' };
const base = (plan = 'caps-2') => ({ sxp_form: 'choose', plan });
// Registers a learner the way the Register page does, paid by EFT with a Proof of Payment. Gives back the record.
function register(more = {}, payment = ['file=proof:pop.pdf']) {
  const r = visit('register', [...post({ sxp_form: 'register', ...LEARNER, learner_phone: '082 555 0101', parent_name: 'Nomsa Nkosi', parent_phone: '083 555 0102', parent_email: 'nomsa@example.com', terms: '1', paymethod: 'eft', ...more }), drawn(), ...payment]);
  return records(r, 'sxp_registration').pop();
}
// the answer the page's script gets when it asks whether the details are right and registered
const answer = v => { try { return JSON.parse((v.html.match(/^JSON (.*)$/m) || [])[1]); } catch (e) { return null; } };
const NOT_REGISTERED = 'We could not find a registration under this email. Use the same email you registered with, or ';
// everything the form holds when it is sent from the summary
const whole = (more = {}, plan = 'caps-2') => [...post({ ...base(plan), sxp_at: 'summary', sxp_go: 'checkout', who: 'parent', ...PARENT, ...LEARNER, grade: '11', subjects: ['Mathematics', 'Accounting'], charge: 'own', ...more }), drawn()];

// ---------- addresses that belong to Tutor LMS ----------
begin('addresses Tutor LMS uses');
// Tutor LMS makes its own pages at these addresses and fills them itself. A theme file named after one would
// replace Tutor LMS's page, and a page of ours at one would never be made.
for (const slug of ['dashboard', 'cart', 'checkout', 'student-registration', 'instructor-registration'])
  expect(!fs.existsSync(path.join(theme, `page-${slug}.php`)), `the theme has a file for /${slug}/, which is Tutor LMS's page`);
let v = visit('choose-subjects', ['get=plan:caps-2']);
expect(/package-checkout "Package Checkout" publish/.test(v.log) && !/; checkout "/.test(v.log), 'our Checkout page is not added at /package-checkout/');

// ---------- opening the page ----------
begin('opening the page');
v = visit('choose-subjects');
expect(sentTo(v) === '/packages/', `with no package it goes to "${sentTo(v)}"`);
v = visit('choose-subjects', ['get=plan:caps-9']);
expect(sentTo(v) === '/packages/', `an unknown package goes to "${sentTo(v)}"`);
v = visit('choose-subjects', ['get=plan:<script>']);
expect(sentTo(v) === '/packages/', `a package that is code goes to "${sentTo(v)}"`);
v = visit('choose-subjects', ['get=plan:caps-2']);
expect(shown(v.html) === 'who', `shows "${shown(v.html)}", expected the first step`);
expect(/<span class="chip">CAPS<\/span><span class="chip">2 subjects<\/span><span class="chip">R500 per month<\/span>/.test(v.html), 'the package is not named at the top');
expect(/<a class="back" href="\/packages\/">Back to packages<\/a>/.test(v.html), 'Back to packages does not lead to the packages');
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by search engines');
expect(/choose-subjects\.js/.test(v.html) && /site\.js/.test(v.html), 'the scripts are not loaded');
expect(/action="\/choose-subjects\/\?plan=caps-2"/.test(v.html) && hiddenBox(v.html, 'plan') === 'caps-2' && hiddenBox(v.html, 'o') === undefined, 'the form does not carry the package');
expect(/<h2 id="subj-title">Choose 2 subjects<\/h2>/.test(v.html) && /Which grade in 2027\?/.test(v.html), 'the step titles are not right');
expect((v.html.match(/class="grade-btn" data-grade="\d+">/g) || []).length === 3, 'all three grades should be open for CAPS 2 subjects');
v = visit('choose-subjects', ['get=plan:caps-1']);
expect(/<span class="chip">1 subject<\/span><span class="chip">R300 per month<\/span>/.test(v.html) && /Choose 1 subject</.test(v.html), 'one subject is not written as "1 subject"');
v = visit('choose-subjects', ['get=plan:ieb-3']);
expect(/data-grade="10" disabled>Grade 10</.test(v.html) && /data-grade="11" disabled>Grade 11</.test(v.html) && /data-grade="12">Grade 12</.test(v.html), 'IEB 3 subjects: Grade 10 and 11 should be off, Grade 12 on');
expect(/Your package is for the IEB curriculum\. IEB Grade 10 and Grade 11 do not have 3 subjects, so this package is for Grade 12\.</.test(v.html), 'the line that says why two grades are off is missing');
expect(!/class="subject-list" data-grade="10"/.test(v.html) && /class="subject-list" data-grade="12"/.test(v.html), 'a list of subjects is drawn for a grade that cannot take the package');
expect(/<a class="back" href="\/packages\/\?curric=ieb">/.test(v.html), 'Back to packages does not open the IEB packages');
expect(Object.keys(v.site.posts).length === 0, 'opening the page saved something');

// ---------- step by step, as the page works without JavaScript ----------
begin('step by step without JavaScript');
register();
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'who', sxp_who: 'parent' })]);
expect(shown(v.html) === 'details' && hiddenBox(v.html, 'who') === 'parent' && hiddenBox(v.html, 'sxp_at') === 'details', `"I'm the parent" shows "${shown(v.html)}"`);
expect(/<div id="parent-fields">/.test(v.html), "the parent's boxes should show");
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'grade' })]);
expect(shown(v.html) === 'details', `Continue with empty boxes shows "${shown(v.html)}"`);
expect(unescape(lineUnder(v.html, 'parent_name')) === "Enter the parent's full name." && unescape(lineUnder(v.html, 'parent_email')) === "Enter the parent's email address." && unescape(lineUnder(v.html, 'learner_first')) === "Enter the learner's first name." && unescape(lineUnder(v.html, 'learner_last')) === "Enter the learner's last name." && unescape(lineUnder(v.html, 'learner_email')) === "Enter the learner's email address.", 'the lines under the empty boxes are not right');
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'grade', ...PARENT, ...LEARNER, learner_email: 'thabo-at-example', parent_name: '<script>alert(1)</script>Nomsa' })]);
expect(shown(v.html) === 'details' && lineUnder(v.html, 'learner_email') === 'This email address does not look right.', `a bad email: "${lineUnder(v.html, 'learner_email')}"`);
expect(/name="learner_email"[^>]*value="thabo-at-example"/.test(v.html) && /name="learner_first"[^>]*value="Thabo"/.test(v.html), 'what was typed is not kept');
expect(!/<script>alert/.test(v.html), 'typed code is printed as code');
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'who', learner_first: 'Thabo' })]);
expect(shown(v.html) === 'who' && !/<p class="err" role="alert">/.test(v.html) && /name="learner_first"[^>]*value="Thabo"/.test(v.html), 'Back from the details should check nothing and keep what was typed');
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'enter', ...PARENT, ...LEARNER })]);
expect(shown(v.html) === 'grade', `Enter in a box of the details shows "${shown(v.html)}"`);
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'grade', ...PARENT, ...LEARNER })]);
expect(shown(v.html) === 'grade' && /name="parent_email"[^>]*value="nomsa@example.com"/.test(v.html), `Continue from the details shows "${shown(v.html)}"`);
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'grade', who: 'parent', ...PARENT, ...LEARNER, sxp_grade: '11' })]);
expect(shown(v.html) === 'subjects' && hiddenBox(v.html, 'grade') === '11', `Grade 11 shows "${shown(v.html)}"`);
expect(/<div class="subject-list" data-grade="11">/.test(v.html) && /<div class="subject-list" data-grade="12" hidden>/.test(v.html), "only Grade 11's subjects should show");
expect(/data-grade="11">\s*<label class="opt"><input type="checkbox" name="subjects\[\]" value="Mathematics"><span/.test(v.html) && /value="Economics" disabled>/.test(v.html), "Grade 11's boxes should be on and the other grades' off");
expect(/<p class="sub" id="subj-sub">CAPS Grade 11\. 0 of 2 chosen\.<\/p>/.test(v.html), 'the count line is not right');
const atSubjects = { ...base(), sxp_at: 'subjects', who: 'parent', ...PARENT, ...LEARNER, grade: '11' };
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_go: 'summary', subjects: ['Mathematics'] })]);
expect(shown(v.html) === 'subjects' && stepLine(v.html, 'subjects') === 'Choose 2 subjects.' && ticked(v.html) === 'Mathematics', `one subject of two: "${stepLine(v.html, 'subjects')}", ticked "${ticked(v.html)}"`);
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_go: 'summary', subjects: ['Mathematics', 'Geography', 'Accounting'] })]);
expect(shown(v.html) === 'subjects' && stepLine(v.html, 'subjects') === 'Choose 2 subjects.', 'three subjects of two were taken');
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_go: 'summary', subjects: ['Mathematics', 'Economics'] })]);
expect(shown(v.html) === 'subjects' && stepLine(v.html, 'subjects') === 'Choose 2 subjects.', 'a subject Grade 11 does not have was taken');
// when to be charged (the owner, 18 Dec): the step after the subjects, with four answers and none chosen
const chargeBoxes = html => [...html.matchAll(/<input type="radio" name="charge" value="([^"]*)" data-day="(\d+)"( checked)?>/g)].map(m => m[1] + ':' + m[2] + (m[3] ? '*' : '')).join(' ');
const chargeWords = html => [...html.matchAll(/<span class="t">([^<]*)<\/span><br><span class="d">([^<]*)<\/span>/g)].map(m => m[1] + ' / ' + m[2]).join(' | ');
const billed = html => (html.match(/<p class="sub" id="billed">([^<]*)<\/p>/) || [])[1] || '';
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_go: 'charge', subjects: ['Accounting', 'Mathematics'] })]);
expect(shown(v.html) === 'charge' && chargeBoxes(v.html) === '16:16 26:26 1:1 own:0' && stepLine(v.html, 'charge') === '', `Continue from the subjects shows "${shown(v.html)}" with "${chargeBoxes(v.html)}"`);
expect(chargeWords(v.html) === 'On the 15th to the 18th / Charged on the 16th of each month. | On the 25th to the 28th / Charged on the 26th of each month. | On the 31st to the 2nd / Charged on the 1st of each month. | On the day I buy my package / Charged on that day of each month.', `the answers read "${chargeWords(v.html)}"`);
expect(/<div class="stepbar">Step 5 of 5<\/div>\s*<h2>When would you like to be charged\?<\/h2>/.test(v.html) && (v.html.match(/Step \d of 5/g) || []).length === 5 && !/Step \d of 4/.test(v.html), 'the steps are not numbered 1 to 5 of 5');
const atCharge = { ...atSubjects, sxp_at: 'charge', subjects: ['Accounting', 'Mathematics'] };
v = visit('choose-subjects', [...post({ ...atCharge, sxp_go: 'summary' })]);
expect(shown(v.html) === 'charge' && stepLine(v.html, 'charge') === 'Choose when you would like to be charged.', `no answer about the charge date: shows "${shown(v.html)}", "${stepLine(v.html, 'charge')}"`);
v = visit('choose-subjects', [...post({ ...atCharge, sxp_go: 'summary', charge: '15' })]);
expect(shown(v.html) === 'charge' && chargeBoxes(v.html) === '16:16 26:26 1:1 own:0', 'a made-up answer about the charge date was taken');
v = visit('choose-subjects', [...post({ ...atCharge, sxp_go: 'enter', charge: '1' })]);
expect(shown(v.html) === 'summary' && billed(v.html) === 'Billed monthly through Paystack, on the 1st of each month. Cancel anytime.', `Enter on the charge step shows "${shown(v.html)}", "${billed(v.html)}"`);
v = visit('choose-subjects', [...post({ ...atCharge, sxp_go: 'summary', charge: 'own' })]);
expect(shown(v.html) === 'summary' && billed(v.html) === 'Billed monthly through Paystack. Cancel anytime.' && chargeBoxes(v.html) === '16:16 26:26 1:1 own:0*', `the day the package is bought: "${billed(v.html)}"`);
v = visit('choose-subjects', [...post({ ...atCharge, sxp_go: 'summary', charge: '26' })]);
expect(shown(v.html) === 'summary' && summary(v.html) === 'CAPS Grade 11 Mathematics|CAPS Grade 11 Accounting', `the summary reads "${summary(v.html)}"`);
expect(billed(v.html) === 'Billed monthly through Paystack, on the 26th of each month. Cancel anytime.' && chargeBoxes(v.html) === '16:16 26:26* 1:1 own:0' && /<label class="opt sel"><input type="radio" name="charge" value="26"/.test(v.html), `the summary's line about the charge day: "${billed(v.html)}", ${chargeBoxes(v.html)}`);
expect(/<strong id="total">R500 per month<\/strong>/.test(v.html) && ticked(v.html) === 'Mathematics|Accounting', 'the total or the ticks are not right');
expect(/<button class="btn btn-ghost" type="submit" name="sxp_go" value="charge" data-go="charge">Back<\/button><button class="btn btn-blue" type="submit" name="sxp_go" value="checkout" id="checkout">/.test(v.html), "the summary's Back does not lead to the charge step");
v = visit('choose-subjects', [...post({ ...atCharge, sxp_at: 'summary', sxp_go: 'charge', charge: '26' })]);
expect(shown(v.html) === 'charge' && chargeBoxes(v.html) === '16:16 26:26* 1:1 own:0', 'Back from the summary loses the answer about the charge date');
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_at: 'charge', sxp_go: 'subjects', subjects: ['Mathematics', 'Accounting'], charge: '26' })]);
expect(shown(v.html) === 'subjects' && ticked(v.html) === 'Mathematics|Accounting' && /2 of 2 chosen\./.test(v.html), 'Back from the charge step loses the ticks');
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_at: 'grade', sxp_grade: '12', subjects: ['Mathematics', 'Accounting'] })]);
expect(shown(v.html) === 'subjects' && hiddenBox(v.html, 'grade') === '12' && ticked(v.html) === '' && /CAPS Grade 12\. 0 of 2 chosen\./.test(v.html), 'another grade should start with nothing ticked');
v = visit('choose-subjects', [...post({ ...atSubjects, sxp_at: 'grade', sxp_grade: '11', subjects: ['Mathematics', 'Accounting'] })]);
expect(ticked(v.html) === 'Mathematics|Accounting', 'the same grade again should keep its ticks');
expect(orders(v).length === 0, 'something was saved before the summary');

begin('steps out of order');
register();
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'grade', sxp_grade: '11' })]);
expect(shown(v.html) === 'who' && stepLine(v.html, 'who') === 'Choose who is filling in this form.', `a grade before anything else shows "${shown(v.html)}"`);
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'who', sxp_who: 'admin' })]);
expect(shown(v.html) === 'who' && hiddenBox(v.html, 'who') === '', 'a made-up answer to "who" was taken');
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'summary', sxp_go: 'checkout', who: 'parent', ...PARENT, ...LEARNER }), drawn()]);
expect(shown(v.html) === 'grade' && stepLine(v.html, 'grade') === 'Choose a grade.', `sent with no grade: shows "${shown(v.html)}"`);
v = visit('choose-subjects', whole({ charge: '' }));
expect(shown(v.html) === 'charge' && stepLine(v.html, 'charge') === 'Choose when you would like to be charged.', `sent with no answer about the charge date: shows "${shown(v.html)}"`);
v = visit('choose-subjects', whole({ grade: '9' }));
expect(shown(v.html) === 'grade' && hiddenBox(v.html, 'grade') === '', 'a grade we do not offer was taken');
v = visit('choose-subjects', whole({ grade: '10', subjects: ['Mathematics', 'Physical Sciences'] }, 'ieb-3'));
expect(shown(v.html) === 'grade' && stepLine(v.html, 'grade') === 'Choose a grade.', 'IEB 3 subjects was taken for Grade 10, which has two');
v = visit('choose-subjects', whole({}, 'caps-9'));
expect(sentTo(v) === '/packages/', `a form for an unknown package goes to "${sentTo(v)}"`);
expect(orders(v).length === 0, 'something was saved');

// ---------- saving the choice ----------
begin('sent from the summary');
let registration = register();
const mailBefore = registration ? JSON.parse(fs.readFileSync(db, 'utf8')).mail.length : 0;
v = visit('choose-subjects', whole({ subjects: ['Accounting', 'Mathematics'], price: '1', status: 'paid', registration: '999', charge: '16' }));
let o = orders(v);
expect(o.length === 1, `${o.length} orders saved`);
expect(o[0] && o[0].charge === '16', `the answer about the charge date is saved as "${o[0] && o[0].charge}"`);
expect(sentTo(v) === `/package-checkout/?o=${o[0] && o[0].token}` && /^[a-f0-9]{32}$/.test(o[0] ? o[0].token : ''), `goes to "${sentTo(v)}"`);
expect(o[0] && o[0].plan === 'caps-2' && o[0].curric === 'caps' && o[0].size === '2' && o[0].price === '500' && o[0].grade === '11' && o[0].subjects === 'Mathematics|Accounting' && o[0].year === '2027' && o[0].status === 'awaiting_payment', `saved as ${JSON.stringify(o[0])}`);
expect(o[0] && o[0].who === 'parent' && o[0].parent_name === 'Nomsa Nkosi' && o[0].parent_email === 'nomsa@example.com' && o[0].learner_email === 'thabo@example.com' && o[0].title === 'Thabo Nkosi' && o[0].registration === String(registration.id), 'the details are not all saved, or the order is not linked to the registration');
expect(v.site.posts[o[0].id].status === 'private', 'the order is not private');
expect(v.site.mail.length === mailBefore && v.site.http.length === 0, 'an email went out or Paystack was called');

begin('the learner fills in the form');
register();
v = visit('choose-subjects', [...post({ ...base('ieb-1'), sxp_at: 'who', sxp_who: 'learner' })]);
expect(shown(v.html) === 'details' && /<div id="parent-fields" hidden>/.test(v.html), "the parent's boxes should be out of sight");
v = visit('choose-subjects', [...post({ ...base('ieb-1'), sxp_at: 'details', who: 'learner', sxp_go: 'grade', ...LEARNER })]);
expect(shown(v.html) === 'grade', `with only the learner's details it shows "${shown(v.html)}"`);
v = visit('choose-subjects', whole({ who: 'learner', grade: '12', subjects: ['Life Sciences'] }, 'ieb-1'));
o = orders(v);
expect(o.length === 1 && o[0].who === 'learner' && o[0].parent_name === '' && o[0].parent_email === '' && o[0].price === '500' && o[0].curric === 'ieb' && o[0].subjects === 'Life Sciences', `saved as ${JSON.stringify(o[0])}`);
// IEB Grade 12 has no Accounting (owner, 17 Dec): it is refused like any subject the grade does not have
v = visit('choose-subjects', whole({ who: 'learner', grade: '12', subjects: ['Accounting'] }, 'ieb-1'));
expect(shown(v.html) === 'subjects' && orders(v).length === 1, `IEB Grade 12 Accounting was taken: shows ${shown(v.html)}, ${orders(v).length} orders`);

// a learner and a parent may not use the same email (owner, 17 Dec)
begin('the same email for the parent and the learner');
register();
const SAME = "The parent's email must be different from the learner's.";
const twice = { ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'grade', ...PARENT, ...LEARNER, parent_email: 'Thabo@Example.com' };
v = visit('choose-subjects', [...post({ ...twice, sxp_go: '', sxp_check: '1' })]);
expect(answer(v) && answer(v).ok === false && JSON.stringify(answer(v).errors) === JSON.stringify({ parent_email: SAME }), `the script is told ${v.html.trim()}`);
v = visit('choose-subjects', [...post(twice)]);
expect(shown(v.html) === 'details' && unescape(lineUnder(v.html, 'parent_email')) === SAME && lineUnder(v.html, 'learner_email') === '' && /name="parent_email"[^>]*value="Thabo@Example.com"/.test(v.html), `Continue shows "${shown(v.html)}", line "${unescape(lineUnder(v.html, 'parent_email'))}"`);
expect(!/data-for="registration">/.test(v.html), 'the line about not being registered shows as well');
v = visit('choose-subjects', whole({ parent_email: 'thabo@example.com' }));
expect(shown(v.html) === 'details' && unescape(lineUnder(v.html, 'parent_email')) === SAME && orders(v).length === 0, `sent from the summary: shows "${shown(v.html)}", ${orders(v).length} orders`);
// the learner fills in the form: the parent's boxes are not asked for, whatever they still hold
v = visit('choose-subjects', whole({ who: 'learner', parent_email: 'thabo@example.com' }));
expect(orders(v).length === 1 && orders(v)[0].parent_email === '', `the learner's own form was held up: shows "${shown(v.html)}"`);
// two different emails go through
v = visit('choose-subjects', whole());
expect(orders(v).length === 2, 'two different emails were held up');

begin('nobody chooses a package before registering');
const atDetails = { ...base(), sxp_at: 'details', who: 'parent', sxp_go: 'grade', ...PARENT, ...LEARNER };
v = visit('choose-subjects', [...post(atDetails)]);
expect(shown(v.html) === 'details' && stepLine(v.html, 'registration') === NOT_REGISTERED, `Continue from the details with no registration shows "${shown(v.html)}" and "${stepLine(v.html, 'registration')}"`);
expect(/or <a href="\/register\/">register first<\/a>\.<\/p>/.test(v.html), 'the line does not lead to Register');
expect(/name="learner_email"[^>]*value="thabo@example.com"/.test(v.html) && !/<p class="err" role="alert">/.test(v.html), 'what was typed is not kept, or a box is marked');
v = visit('choose-subjects', [...post({ ...atDetails, sxp_go: 'who' })]);
expect(shown(v.html) === 'who', 'Back from the details should not look for a registration');
v = visit('choose-subjects', whole());
expect(shown(v.html) === 'details' && stepLine(v.html, 'registration') === NOT_REGISTERED && orders(v).length === 0, `sent from the summary with no registration: shows "${shown(v.html)}", ${orders(v).length} orders`);
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'grade', who: 'parent', ...PARENT, ...LEARNER, sxp_grade: '11' })]);
expect(shown(v.html) === 'details', `a grade chosen with no registration shows "${shown(v.html)}"`);
// what the page's script is told
v = visit('choose-subjects', [...post({ ...atDetails, sxp_go: '', sxp_check: '1' })]);
expect(answer(v) && answer(v).ok === false && Object.keys(answer(v).errors).join() === 'registration', `the script is told ${v.html.trim()}`);
v = visit('choose-subjects', [...post({ ...atDetails, sxp_go: '', sxp_check: '1', learner_email: 'thabo-at-example', parent_name: '' })]);
expect(answer(v) && answer(v).ok === false && Object.keys(answer(v).errors).sort().join() === 'learner_email,parent_name', `with boxes to fix the script is told ${v.html.trim()}`);
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', sxp_check: '1', ...PARENT, ...LEARNER })]);
expect(answer(v) && answer(v).ok === false && Object.keys(answer(v).errors).join() === 'who', `with nobody chosen the script is told ${v.html.trim()}`);
expect(orders(v).length === 0 && records(v, 'sxp_registration').length === 0, 'asking saved something');

// a registration whose fee is not paid does not count
registration = register({}, ['post=paymethod:online', 'key=test']);
expect(registration && registration.status === 'awaiting_payment', `the registration waiting for its payment is "${registration && registration.status}"`);
v = visit('choose-subjects', whole());
expect(shown(v.html) === 'details' && stepLine(v.html, 'registration') === NOT_REGISTERED && orders(v).length === 0, 'a registration whose fee is not paid was taken');
// paid by EFT with a Proof of Payment: registered
change(registration.id, 'status', 'proof_uploaded');
v = visit('choose-subjects', [...post({ ...atDetails, sxp_go: '', sxp_check: '1' })]);
expect(answer(v) && answer(v).ok === true && Object.keys(answer(v).errors).length === 0, `once registered the script is told ${v.html.trim()}`);
v = visit('choose-subjects', [...post(atDetails)]);
expect(shown(v.html) === 'grade' && !/data-for="registration">/.test(v.html), `once registered, Continue shows "${shown(v.html)}"`);
v = visit('choose-subjects', whole());
o = orders(v);
expect(o.length === 1 && o[0].registration === String(registration.id), `the order is not linked to the registration: ${o[0] && o[0].registration} against ${registration.id}`);
for (const status of ['paid', 'confirmed']) {
  change(registration.id, 'status', status);
  v = visit('choose-subjects', [...post(atDetails)]);
  expect(shown(v.html) === 'grade', `a registration that is "${status}" was not taken`);
}
// another year's registration does not count
change(registration.id, 'year', '2026');
v = visit('choose-subjects', [...post(atDetails)]);
expect(shown(v.html) === 'details' && stepLine(v.html, 'registration') === NOT_REGISTERED, "last year's registration was taken");
change(registration.id, 'year', '2027');

// which email finds the registration
v = visit('choose-subjects', whole({ learner_email: 'thabo.school@example.com' }));
o = orders(v);
expect(o.length === 2 && o[1].registration === String(registration.id), "the parent's email did not find the registration");
v = visit('choose-subjects', whole({ who: 'learner', learner_email: 'nomsa@example.com' }));
expect(orders(v).length === 3, "the parent's email, typed by the learner, did not find the registration");
v = visit('choose-subjects', whole({ who: 'learner', learner_email: 'thabo.school@example.com' }));
expect(shown(v.html) === 'details' && orders(v).length === 3, "the learner filled in the form with an unknown email and the parent's boxes, which are not asked for, were used");
v = visit('choose-subjects', whole({ learner_email: 'someone-else@example.com', parent_email: 'another@example.com' }));
expect(shown(v.html) === 'details' && stepLine(v.html, 'registration') === NOT_REGISTERED && orders(v).length === 3, 'an order for a learner who is not registered was saved');
// a parent with two children registered: the child named on the form
const sister = register({ learner_first: 'Lerato', learner_email: 'lerato@example.com' });
v = visit('choose-subjects', whole({ learner_first: 'lerato', learner_email: 'lerato.school@example.com' }));
o = orders(v);
expect(sister && o.length === 4 && o[3].registration === String(sister.id), `the sister's order went to registration ${o[3] && o[3].registration}, hers is ${sister && sister.id}`);
v = visit('choose-subjects', whole({ learner_email: 'thabo.school@example.com' }));
o = orders(v);
expect(o.length === 5 && o[4].registration === String(registration.id), `the brother's order went to registration ${o[4] && o[4].registration}, his is ${registration.id}`);

begin('registered on the previous website');
// "Yes, already registered": the email and a Proof of Payment, kept for staff to match. It counts as registered.
v = visit('register', [...post({ sxp_form: 'proof', email: 'old@example.com' }), drawn(), 'file=proof:pop.pdf']);
const claim = records(v, 'sxp_registration')[0];
expect(claim && claim.method === 'returning', `the claim was saved as ${JSON.stringify(claim)}`);
v = visit('choose-subjects', whole({ learner_email: 'old@example.com' }));
o = orders(v);
expect(o.length === 1 && o[0].registration === String(claim.id), 'the email of a claim did not find it');
v = visit('choose-subjects', whole({ parent_email: 'old@example.com', learner_email: 'child@example.com' }));
expect(orders(v).length === 2, "the email of a claim, given as the parent's, did not find it");

begin('guessing who is registered');
register();
const miss = n => [...post({ ...base(), sxp_at: 'details', who: 'learner', sxp_check: '1', ...LEARNER, learner_email: `guess${n}@example.com` })];
for (let i = 0; i < 30; i++) v = visit('choose-subjects', miss(i));
expect(answer(v) && Object.keys(answer(v).errors).join() === 'registration', `the 30th guess is told ${v.html.trim()}`);
v = visit('choose-subjects', miss(31));
expect(answer(v) && answer(v).ok === false && answer(v).errors.details === 'Too many forms were sent from this connection. Please try again in an hour.', `the 31st guess is told ${v.html.trim()}`);
// from then on a registered email is told the same, so the answers say nothing about who is registered
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'learner', sxp_check: '1', ...LEARNER })]);
expect(answer(v) && answer(v).ok === false && answer(v).errors.details && !answer(v).errors.registration, `after the limit a registered email is told ${v.html.trim()}`);
v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'learner', sxp_go: 'grade', ...LEARNER })]);
expect(shown(v.html) === 'details' && stepLine(v.html, 'details') === 'Too many forms were sent from this connection. Please try again in an hour.' && !/data-for="registration">/.test(v.html), `after the limit the page shows "${shown(v.html)}" and "${stepLine(v.html, 'details')}"`);
v = visit('choose-subjects', whole());
expect(shown(v.html) === 'details' && orders(v).length === 0, 'after the limit an order was saved');

begin('not a person, or too many');
register();
v = visit('choose-subjects', whole({ sxp_extra: 'x' }));
expect(shown(v.html) === 'summary' && stepLine(v.html, 'form') === 'Something went wrong while sending the form. Please try again.' && orders(v).length === 0, `the hidden box was ignored: "${stepLine(v.html, 'form')}"`);
expect(summary(v.html) === 'CAPS Grade 11 Mathematics|CAPS Grade 11 Accounting', 'the summary is lost after a refusal');
v = visit('choose-subjects', [...whole().filter(a => !a.startsWith('post=sxp_t')), drawn(1)]);
expect(stepLine(v.html, 'form') === 'Something went wrong while sending the form. Please try again.' && orders(v).length === 0, 'a form sent one second after the page was drawn was taken');
v = visit('choose-subjects', whole().filter(a => !a.startsWith('post=sxp_t')));
expect(orders(v).length === 0, 'a form with no time was taken');
for (let i = 0; i < 30; i++) v = visit('choose-subjects', whole());
expect(orders(v).length === 30 && /^\/package-checkout\/\?o=/.test(sentTo(v)), `the 30th order did not go: ${orders(v).length}`);
v = visit('choose-subjects', whole());
expect(stepLine(v.html, 'form') === 'Too many forms were sent from this connection. Please try again in an hour.' && orders(v).length === 30, `the 31st order: "${stepLine(v.html, 'form')}"`);

// ---------- Checkout, and coming back to change the choice ----------
begin('checkout');
register();
v = visit('package-checkout');
expect(sentTo(v) === '/packages/', `with no code it goes to "${sentTo(v)}"`);
v = visit('package-checkout', ['get=o:' + 'a'.repeat(32)]);
expect(sentTo(v) === '/packages/', `an unknown code goes to "${sentTo(v)}"`);
v = visit('package-checkout', ['get=o:nonsense']);
expect(sentTo(v) === '/packages/', `a code that is not one goes to "${sentTo(v)}"`);
v = visit('choose-subjects', whole());
const code = orders(v)[0].token, number = orders(v)[0].id;
v = visit('package-checkout', [`get=o:${code}`]);
expect(shown(v.html) === 'pay' && summary(v.html) === 'CAPS Grade 11 Mathematics|CAPS Grade 11 Accounting', `checkout shows "${shown(v.html)}" with "${summary(v.html)}"`);
expect(/<span>Monthly subscription<\/span><strong id="total">R500 per month<\/strong>/.test(v.html), 'the total is not right');
// package payments are switched off until the owner ticks the box under Website Details (what Pay does once they are on is in billing-cases.js)
expect(/<button class="btn btn-paystack" type="submit" id="pay" disabled>Pay with <b>Paystack<\/b><\/button>/.test(v.html), 'the payment button should be there and switched off');
expect(/<p class="note center">Online payment for packages is not switched on yet\. Your choice is saved\.<\/p>/.test(v.html), 'the line saying payment is not switched on is missing');
expect(new RegExp(`<a class="back" id="back" href="/choose-subjects/\\?plan=caps-2&amp;o=${code}">Back</a>`).test(v.html), 'Back does not lead to the choices');
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by search engines');
expect(!/nomsa@example\.com|thabo@example\.com/.test(v.html), 'an email address is printed on the Checkout page');
expect(!/Payment successful/.test(v.html), '"Payment successful" is in the page of an order that is not paid');

v = visit('choose-subjects', ['get=plan:caps-2', `get=o:${code}`]);
expect(shown(v.html) === 'summary' && summary(v.html) === 'CAPS Grade 11 Mathematics|CAPS Grade 11 Accounting' && hiddenBox(v.html, 'o') === code, `back from Checkout shows "${shown(v.html)}"`);
expect(hiddenBox(v.html, 'who') === 'parent' && hiddenBox(v.html, 'grade') === '11' && /name="parent_name"[^>]*value="Nomsa Nkosi"/.test(v.html) && ticked(v.html) === 'Mathematics|Accounting', 'the saved choices are not put back');
v = visit('choose-subjects', [`get=o:${code}`]);
expect(shown(v.html) === 'summary' && hiddenBox(v.html, 'plan') === 'caps-2', 'the code alone should open the order with its package');
v = visit('choose-subjects', ['get=plan:caps-3', `get=o:${code}`]);
expect(shown(v.html) === 'who' && hiddenBox(v.html, 'o') === undefined, 'the code of an order was carried to another package');
v = visit('choose-subjects', whole({ o: code, grade: '12', subjects: ['Economics', 'Geography'], learner_first: 'Thabiso' }));
o = orders(v);
expect(o.length === 1 && sentTo(v) === `/package-checkout/?o=${code}`, `changing the choice made ${o.length} orders and went to "${sentTo(v)}"`);
expect(o[0].grade === '12' && o[0].subjects === 'Geography|Economics' && o[0].title === 'Thabiso Nkosi' && o[0].token === code, `the order after the change: ${JSON.stringify(o[0])}`);
// an order saved before the question about the charge date was asked: the person is asked on the way back
{
  const site = JSON.parse(fs.readFileSync(db, 'utf8'));
  delete site.meta[o[0].id]._sxp_charge;
  fs.writeFileSync(db, JSON.stringify(site));
  v = visit('choose-subjects', ['get=plan:caps-2', `get=o:${code}`]);
  expect(shown(v.html) === 'charge' && ticked(v.html) === 'Geography|Economics' && !/name="charge"[^>]* checked/.test(v.html), `an order with no answer about the charge date opens at "${shown(v.html)}"`);
  v = visit('package-checkout', [`get=o:${code}`]);
  expect(shown(v.html) === 'pay', 'Checkout of an order with no answer about the charge date does not open');
  v = visit('choose-subjects', whole({ o: code, grade: '12', subjects: ['Economics', 'Geography'], learner_first: 'Thabiso', charge: '26' }));
  expect(orders(v).length === 1 && orders(v)[0].charge === '26', 'the answer about the charge date is not saved with a changed order');
}
v = visit('choose-subjects', whole({ o: 'b'.repeat(32) }));
expect(orders(v).length === 2, 'a form with an unknown code should be saved as a new order');

begin('an order staff marked as paid, or cancelled');
register();
v = visit('choose-subjects', whole());
const paid = orders(v)[0];
change(paid.id, 'status', 'paid');
v = visit('package-checkout', [`get=o:${paid.token}`]);
expect(shown(v.html) === 'done' && /<h2>Payment successful<\/h2>/.test(v.html) && /<a class="btn btn-blue" href="\/log-in\/">Go to my dashboard/.test(v.html) && !/id="pay"/.test(v.html), `a paid order shows "${shown(v.html)}"`);
v = visit('choose-subjects', ['get=plan:caps-2', `get=o:${paid.token}`]);
expect(sentTo(v) === `/package-checkout/?o=${paid.token}`, `the choices of a paid order can be opened: "${sentTo(v)}"`);
v = visit('choose-subjects', whole({ o: paid.token, grade: '12' }));
expect(sentTo(v) === `/package-checkout/?o=${paid.token}` && orders(v)[0].grade === '11', 'a paid order was changed');
change(paid.id, 'status', 'cancelled');
v = visit('package-checkout', [`get=o:${paid.token}`]);
expect(sentTo(v) === '/packages/', `a cancelled order's Checkout goes to "${sentTo(v)}"`);
v = visit('choose-subjects', ['get=plan:caps-2', `get=o:${paid.token}`]);
expect(sentTo(v) === '/packages/', `a cancelled order's choices go to "${sentTo(v)}"`);

// ---------- the details are not typed twice (owner, 22 Dec: close the gaps) ----------
// Register's last step leaves a cookie with the registration's private code in the browser that registered.
// Choose Subjects fills in the details from it, to check and change. A typed email alone still shows nothing.
begin('the details are filled in for the browser that registered');
{
  const filled = html => ['parent_name', 'parent_email', 'learner_first', 'learner_last', 'learner_email'].map(n => (html.match(new RegExp(`name="${n}"[^>]*value="([^"]*)"`)) || [, ''])[1]).join('|');
  const reg = register();
  v = visit('register', ['get=step:done', `get=r:${reg.token}`]);
  expect(v.log.includes(`cookie sxp_registered: ${reg.token}`), `Register's last step does not leave the cookie (${v.log.trim().slice(0, 120)})`);
  v = visit('choose-subjects', ['get=plan:caps-2', `cookie=sxp_registered:${reg.token}`]);
  expect(filled(v.html) === 'Nomsa Nkosi|nomsa@example.com|Thabo|Nkosi|thabo@example.com' && shown(v.html) === 'who' && !/<p class="err" role="alert">/.test(v.html), `the boxes of the browser that registered hold "${filled(v.html)}", on "${shown(v.html)}"`);
  // any other browser gets empty boxes: no cookie, a code nobody has, a code that is not a code
  for (const [what, cookie] of [['no cookie', []], ['a code nobody has', ['cookie=sxp_registered:' + 'ab12'.repeat(8)]], ['a cookie that is not a code', ['cookie=sxp_registered:<script>alert(1)</script>']], ['a cookie that is a list', ['cookie=sxp_registered[]:' + reg.token]]]) {
    v = visit('choose-subjects', ['get=plan:caps-2', ...cookie]);
    expect(filled(v.html) === '||||', `with ${what} the boxes hold "${filled(v.html)}"`);
  }
  // what the person types wins over what was kept
  v = visit('choose-subjects', [...post({ ...base(), sxp_at: 'details', who: 'learner', sxp_go: 'who', learner_first: 'Thabiso', learner_last: 'Nkosi', learner_email: 'thabo@example.com' }), `cookie=sxp_registered:${reg.token}`]);
  expect(/name="learner_first"[^>]*value="Thabiso"/.test(v.html), 'a changed name was put back to the registered one');
  // a fee still to be paid: Register leaves no cookie, and a cookie for it fills in nothing
  const open = register({ learner_first: 'Lindi', learner_email: 'lindi@example.com' });
  expect(open && open.id !== reg.id && open.learner_first === 'Lindi', 'the second registration was not saved');
  change(open.id, 'status', 'awaiting_payment');
  v = visit('register', ['get=step:done', `get=r:${open.token}`]);
  expect(!v.log.includes('cookie sxp_registered'), 'a registration whose fee is not paid leaves the cookie');
  v = visit('choose-subjects', ['get=plan:caps-2', `cookie=sxp_registered:${open.token}`]);
  expect(filled(v.html) === '||||', `a registration whose fee is not paid fills in "${filled(v.html)}"`);
  // last year's registration fills in nothing
  change(reg.id, 'year', '2026');
  v = visit('choose-subjects', ['get=plan:caps-2', `cookie=sxp_registered:${reg.token}`]);
  expect(filled(v.html) === '||||', `a registration for another year fills in "${filled(v.html)}"`);
}

console.log(`choose and checkout cases: ${stories} stories, ${visits} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
