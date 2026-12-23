// The tutor agreement (owner, 23 Dec: "add a functionality to draw signature or add a signature from their device and
// then a text box to put in their initials, so that when you download the signed and initialed agreement the initials
// are on the bottom of every page, and details filled and the signature in the right places, same for signature of a
// witness"), checked with the WordPress stand-in (shim.php). No browser is needed: what the PDF is drawn from is
// checked here, and the signing and the PDF in a browser in compare-applicant.js.
// The stories: the agreement and the policies uploaded under Registrations, Settings, and the files that are refused;
// an approved applicant reads, fills in and signs; what is refused; who may open a signed agreement and the policies;
// a director signs for ScienceXperts; a signed agreement keeps its words when a newer one is uploaded; a shorter
// agreement asks for less; Your Documents on Help; and a deleted application takes its signatures with it.
// The agreement in these stories is a made-up sample (agreement-kit.js). Each story starts with its own site.
// Usage: node site/tests/agreement-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { empty, sast } = require('./dash-data.js');
const kit = require('./agreement-kit.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const sample = kit.files(out);

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', `now=${now}`, ...args], { encoding: 'utf8' });
  // a page, a refusal and an answer are written to the file; a file that is sent comes back as the visit's own output
  const raw = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.from(run.stdout || '', 'utf8');
  if (run.status !== 0) errors.push(`${story}: visit ${visits} (${slug} ${args.map(a => a.slice(0, 60)).join(' ')}) gave a PHP notice or stopped (${run.stderr.trim().slice(0, 400)})`);
  return { html: raw.toString('utf8'), raw, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const answer = v => { const m = v.html.match(/^JSON (.*)$/m); try { return m ? JSON.parse(m[1]) : JSON.parse(v.html); } catch (e) { return null; } };
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const fields = o => Object.entries(o).map(([k, x]) => `post=${k}:${x}`);

// ---------- the site: one application, approved on Tuesday 9 February 2027 at 13:10, its applicant's account ----------
const APP = 101, WHO = 71, OTHER = 102, OTHERWHO = 72, DIRECTOR = 1;
const U = `user=made${WHO}`, U2 = `user=made${OTHERWHO}`;
function site() {
  const s = empty();
  s.options.sxp_settings = { notify_email: 'admin@example.com' };
  s.users = {
    [WHO]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['sxp_applicant'], registered: '2027-02-03 09:30:00' },
    [OTHERWHO]: { user_login: 'bongani@example.com', user_email: 'bongani@example.com', display_name: 'Bongani Dlamini', first_name: 'Bongani', last_name: 'Dlamini', roles: ['sxp_applicant'], registered: '2027-02-03 09:40:00' },
  };
  const one = (id, who, name, email, job, title) => {
    s.posts[id] = { type: 'sxp_application', status: 'private', title: name, at: sast(new Date(2027, 0, 25, 9, 15)) };
    s.meta[id] = Object.fromEntries(Object.entries({ job, job_title: title, full_name: name, personal_email: email, year: '2027', status: 'shortlisted', user: String(who), shortlisted_at: sast(new Date(2027, 1, 3, 11, 30)),
      video: JSON.stringify({ dir: (id === APP ? 'a' : 'b').repeat(32), pieces: 1, piece: 1024, size: 900, ext: 'mp4', type: 'video/mp4', name: 'demo-lesson.mp4' }), video_at: sast(new Date(2027, 1, 6, 14, 10)),
      review: JSON.stringify({ ratings: [4, 4, 5, 4, 4], notes: ['a', 'b', 'c', 'd', 'e'], rec: 0, comment: 'Good.', by: 51, name: 'Palesa Mokoena', at: sast(new Date(2027, 1, 8, 14, 10)) }),
      outcome: 'approved', outcome_at: sast(new Date(2027, 1, 9, 13, 10)), outcome_by: 1 }).map(([k, v]) => ['_sxp_' + k, String(v)]));
  };
  one(APP, WHO, 'Lerato Khumalo', 'lerato@example.com', 'caps-11-life-sciences', 'Gr. 11 CAPS Life Sciences Tutor');
  one(OTHER, OTHERWHO, 'Bongani Dlamini', 'bongani@example.com', 'caps-10-mathematics', 'Gr. 10 CAPS Mathematics Tutor');
  return s;
}
const rec = (v, id = APP) => Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, x]) => [k.replace(/^_sxp_/, ''), x]));

// ---------- WP Admin: Registrations, Settings ----------
const SAVE = md5('sxp_save_settings');
const settings = (who = 'staff') => visit('x', ['admin-page=sxp_settings_page', `user=${who}`]);
const save = (more = [], who = 'staff') => visit('x', ['admin-post=sxp_save_settings', `user=${who}`, `post=_wpnonce:${SAVE}`, 'post=site_listed:1', 'post=notify_email:admin@example.com', ...more]);
const sendAgreement = (kind = 'full', name = 'Tutor agreement 2027.docx') => `photo=agreement_file:${name}:${sample.docx(kind)}`;
const sendPolicies = () => `photo=policies_file:Important Policies for Tutors.pdf:${sample.pdf}`;
const section = html => text(part(html, '<h2>Tutor Agreement</h2>', '<h2>Tutor Positions</h2>'));
// Everything the site keeps, as one text: nothing a person typed for the agreement may be readable in it.
const everything = v => JSON.stringify(v.site);
const uploadsOf = () => (function find(dir, depth) { if (depth > 5) return ''; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (!e.isDirectory()) continue; const p = path.join(dir, e.name); if (e.name === 'sxp-agreement') return p; const deeper = find(p, depth + 1); if (deeper) return deeper; } return ''; })(out, 0);
const kept = () => { const dir = uploadsOf(); return dir ? fs.readdirSync(dir).filter(f => !/^(index\.php|\.htaccess)$/.test(f)).map(f => path.join(dir, f)) : []; };

begin('the agreement is uploaded in Settings', site());
let v = settings();
let said = section(v.html);
expect(/enctype="multipart\/form-data"/.test(v.html) && /<input id="sxp-agreement-file" name="agreement_file" type="file" accept="\.docx">/.test(v.html) && /<input id="sxp-policies-file" name="policies_file" type="file" accept="application\/pdf,\.pdf">/.test(v.html), 'the Settings page has no boxes for the agreement and the policies');
expect(/Tutor Agreement None yet\. An approved applicant is told the agreement is on its way and cannot sign yet\./.test(said) && /Important Policies For Tutors None yet\./.test(said), `with nothing uploaded the page says: ${said}`);
// who may not: a VA, and a form with the wrong code
v = save([sendAgreement()], 'va');
expect(!v.site.options.sxp_agreement, 'a VA uploaded the agreement');
v = visit('x', ['admin-post=sxp_save_settings', 'user=staff', 'post=_wpnonce:made-up', 'post=notify_email:admin@example.com', sendAgreement()]);
expect(!v.site.options.sxp_agreement, 'the agreement was taken from a form with a made-up code');
// files that are not an agreement
v = save([`photo=agreement_file:Agreement.pdf:${sample.pdf}`]);
let page = settings();
expect(!page.site.options.sxp_agreement && /Tutor Agreement: upload a Word file \(\.docx\)\./.test(text(page.html)), `a PDF sent as the agreement is not refused in words: ${text(part(page.html, 'notice-error', '</div>'))}`);
expect(!/upload a Word file \(\.docx\)\./.test(text(part(settings().html, '<h1', '<h2>'))), 'the refusal is shown a second time');
v = save(['file=agreement_file:Agreement.docx']);
page = settings();
expect(!page.site.options.sxp_agreement && /This file could not be read as a Word document\./.test(text(page.html)), 'a file that is not a Word document inside was kept, or nothing was said');
v = save([sendAgreement('noline')]);
page = settings();
expect(!page.site.options.sxp_agreement && /The site could not find where the tutor signs in this file\. It looks for a line of underscores with the word Tutor under it\./.test(text(page.html)), 'an agreement with nowhere to sign was kept, or nothing was said');
v = save([`photo=policies_file:Policies.docx:${sample.docx()}`]);
page = settings();
expect(!page.site.options.sxp_agreement_policies && /Important Policies For Tutors: upload a PDF\./.test(text(page.html)), 'a Word file sent as the policies was kept, or nothing was said');
expect(kept().length === 0, `files were kept from uploads that were refused: ${kept().length}`);
// the real upload: both files at once
v = save([sendAgreement(), sendPolicies()]);
same(sentTo(v), '/wp-admin/edit.php?post_type=sxp_registration&page=sxp-settings&sxp_saved=yes', 'after the upload');
let now = v.site.options.sxp_agreement || {};
expect(now.name === 'Tutor agreement 2027.docx' && /^[a-f0-9]{16}$/.test(now.hash || '') && Number(now.at) === sast(new Date(2027, 1, 9, 14, 10)) && Number(now.by) === DIRECTOR, `the agreement as kept: ${JSON.stringify({ ...now, found: undefined, file: undefined })}`);
same((now.found || []).filter((x, i, a) => a.indexOf(x) === i).sort(), ['banking', 'company_day', 'company_month', 'company_place', 'company_year', 'email', 'grades', 'idno', 'name', 'sign:company', 'sign:company_witness', 'sign:tutor', 'sign:tutor_witness', 'subjects', 'tutor_day', 'tutor_month', 'tutor_place', 'tutor_year'].sort(), 'what was found in the agreement');
expect(!Object.values(v.site.posts).some(p => p.type === 'attachment'), 'the agreement went into the Media Library');
expect(!/gives the lessons on the timetable|SAMPLE TUTOR AGREEMENT/.test(everything(v)), 'the words of the agreement are readable in what the site keeps');
expect(kept().length === 2 && kept().every(f => { const b = fs.readFileSync(f); return !b.includes('PK\x03\x04') && !b.includes('%PDF') && !b.includes('timetable'); }), `the two files are not kept locked: ${kept().map(f => path.basename(f)).join(', ')}`);
page = settings();
said = section(page.html);
expect(/<strong>Tutor agreement 2027\.docx<\/strong>, uploaded on 9 February 2027\./.test(page.html), `the page does not name the agreement in use: ${said}`);
expect(said.includes("The site found where to fill in: Full Name, ID Number, where and when the tutor signs, the tutor's signature, the tutor's witness, where and when the company signs, the company's signature, the company's witness, the agreed subjects, the grades, the tutor's email address, the banking details."), `the page does not say what it found: ${said}`);
expect(/<strong>Important Policies for Tutors\.pdf<\/strong>, uploaded on 9 February 2027\./.test(page.html), `the page does not name the policies: ${said}`);
// saving the page again without a file keeps both
v = save();
expect((v.site.options.sxp_agreement || {}).hash === now.hash && v.site.options.sxp_agreement_policies && kept().length === 2, 'saving the page without a file lost the agreement or the policies');

// ---------- the applicant reads, fills in and signs ----------
const home = (who = U, more = [], at) => visit('dashboard', [who, ...more], at);
const code = (who = WHO) => md5('sxp_applicant_' + who);
const SIG = kit.signature(1), WSIG = kit.signature(2), DSIG = kit.signature(3), DWSIG = kit.signature(4);
const signed = (changes = {}, who = U, whoId = WHO) => visit('dashboard', [who, 'post=sxp_applicant:sign', `post=code:${code(whoId)}`, ...fields({ ...kit.TUTOR, sig_tutor: SIG, sig_witness: WSIG, ...changes })]);
const lines = html => Object.fromEntries([...part(html, 'id="sign-form"', '</form>').matchAll(/<div class="field[^"]*bad[^"]*" data-f="([a-z]+)"[\s\S]*?<small class="f-err"[^>]*>([^<]*)<\/small>/g)].map(m => [m[1], un(m[2])]));

story = 'an approved applicant signs';
v = home(U, [], '2027-02-10T09:00');
let sheet = part(v.html, '<div class="sheet team-sheet sheet-wide" id="sign-sheet"', '</form>');
expect(/id="sign-sheet" role="dialog" aria-modal="true" aria-labelledby="sign-title" hidden>/.test(sheet), 'the sheet is open before it is asked for, or is not there');
same(text(sheet), "Tutor Agreement ScienceXperts eTutoring, 2027 Read the agreement and the policies that go with it. Then fill in your details and sign. PDF Important Policies for Tutors Signing needs JavaScript. Switch it on in your browser, then open this page again. Your Details Full Name As it is on your ID. ID Or Passport Number Signed At The town or city you are in. Banking Details Account Holder Bank Account Number Branch Code Account Type Savings Cheque Transmission Your Signature Initials They go at the bottom of every page. Witness Ask someone to witness your signature. They sign here, on your device. Witness Full Name I have read the agreement and the Important Policies for Tutors, and I agree to them. Kept locked on the site. Only you and the directors see your ID number, your banking details and the signatures. Close Sign Agreement", "the sheet's words");
const blocks = (() => { try { return JSON.parse(part(sheet, '<script type="application/json" id="ag-blocks">', '</script>').replace('<script type="application/json" id="ag-blocks">', '')); } catch (e) { return []; } })();
same(blocks.map(b => b.k).join(' '), 'p p gap p f gap p p p p p gap f gap s gap s gap f gap s gap s br p t gap s2', 'the agreement handed to the page');
expect(JSON.stringify(blocks).includes('The tutor gives the lessons on the timetable, and says so early when one must move.'), 'the words of the agreement are not on the page to read');
expect(/<div class="sign-pad" data-name="sig_tutor" data-label="Your signature"><\/div>/.test(sheet) && /<div class="sign-pad" data-name="sig_witness" data-label="The signature of the witness"><\/div>/.test(sheet), 'the two places to sign are not on the sheet');
const start = (() => { try { return JSON.parse(un((sheet.match(/data-fill="([^"]*)"/) || [])[1] || '{}')); } catch (e) { return {}; } })();
same(start, { subjects: 'Life Sciences (CAPS)', grades: 'Grade 11', email: 'lerato@example.com', tutor_day: '10th', tutor_month: 'February', tutor_year: '27', tutor_date: '10 February 2027' }, 'what is known before anything is typed');
expect(/href="[^"]*sxp_agreement=policies[^"]*" target="_blank" rel="noopener"><span class="ft">PDF<\/span>Important Policies for Tutors<\/a>/.test(sheet), 'the policies are not linked on the sheet');
// nothing typed: every box says what it needs, and nothing is signed
v = visit('dashboard', [U, 'post=sxp_applicant:sign', `post=code:${code()}`]);
same(lines(v.html), { name: 'Type your first name and surname.', idno: 'Type your ID or passport number.', place: 'Type the town or city you are in.', holder: 'Type the name of the account holder.', bank: 'Type the name of your bank.', account: 'Type your account number.', branch: 'Type the branch code. It has six digits.', sig: 'Draw your signature, or add a picture of it.', initials: 'Type your initials.', wname: 'Type the first name and surname of your witness.', wsig: 'Your witness draws their signature, or adds a picture of it.', agree: 'Tick the box to say you have read both and agree to them.' }, 'an empty form');
expect(!rec(v).signed_at && /id="sign-sheet"[^>]*aria-labelledby="sign-title">/.test(v.html), 'an empty form was signed, or the sheet did not stay open');
// what is typed comes back, but for the signatures
v = signed({ idno: '12', sig_tutor: '' });
expect(/name="full_name" value="Lerato Nomvula Khumalo"/.test(v.html) && /name="bank" value="Example Bank"/.test(v.html) && !v.html.includes(WSIG.slice(0, 80)), 'what was typed did not come back, or a signature was printed back');
same(lines(v.html), { idno: 'Type your ID or passport number.', sig: 'Draw your signature, or add a picture of it.' }, 'a short ID number and no signature');
// signatures that are not a picture of the right kind
for (const [bad, why] of [['data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64'), 'an SVG'], ['data:image/png;base64,' + Buffer.from('<html><script>alert(1)</script></html>'.repeat(4)).toString('base64'), 'a web page named a PNG'], [kit.signature(1, 1200, 80), 'a picture wider than the site takes'], ['lerato', 'a typed word']]) {
  v = signed({ sig_tutor: bad });
  expect(!rec(v).signed_at && lines(v.html).sig === 'The signature could not be read. Draw it again, or add another picture.', `${why} was taken as a signature: ${JSON.stringify(lines(v.html))}`);
}
v = signed({ witness_name: 'lerato nomvula khumalo' });
same(lines(v.html), { wname: 'Your witness is someone other than you.' }, 'the tutor as their own witness');
v = signed({ account: '12ab', branch: '2506' });
same(lines(v.html), { account: 'Type your account number.', branch: 'Type the branch code. It has six digits.' }, 'an account number and a branch code that cannot be right');
v = signed({ type: 'Offshore' });
expect(!rec(v).signed_at, 'a kind of account the site does not know was taken');
// who may not sign it: a made-up code, another applicant with their own code, a learner
v = visit('dashboard', [U, 'post=sxp_applicant:sign', 'post=code:made-up', ...fields({ ...kit.TUTOR, sig_tutor: SIG, sig_witness: WSIG })]);
expect(!rec(v).signed_at, 'the agreement was signed with a made-up code');
v = visit('dashboard', ['user=learner', 'post=sxp_applicant:sign', `post=code:${md5('sxp_applicant_41')}`, ...fields({ ...kit.TUTOR, sig_tutor: SIG, sig_witness: WSIG })]);
expect(!rec(v).signed_at && !rec(v, OTHER).signed_at, 'a learner signed an agreement');
expect(kept().length === 2, `signatures were kept from forms that were refused: ${kept().length - 2}`);
// signed
const mailsBefore = v.site.mail.length;
v = signed({ full_name: '  Lerato  Nomvula   Khumalo ', initials: 'lnk' });
let r = rec(v);
same([sentTo(v), r.signed_name, Number(r.signed_at), r.signed_file], ['/dashboard/?did=signed', 'Lerato Nomvula Khumalo', sast(new Date(2027, 1, 9, 14, 10)), 'Tutor agreement 2027.docx'], 'signed');
expect(!rec(v, OTHER).signed_at, "another applicant's agreement was signed along");
const SECRETS = ['0000000000000', '62000111222', '250655', 'Thandi Mokoena', 'L N Khumalo', SIG.slice(30, 90), WSIG.slice(30, 90)];
expect(SECRETS.every(x => !everything(v).includes(x)), `what was typed is readable in what the site keeps: ${SECRETS.filter(x => everything(v).includes(x)).map(x => x.slice(0, 14)).join(', ')}`);
expect(kept().length === 4 && kept().every(f => !fs.readFileSync(f).includes('\x89PNG')), `the two signatures are not kept locked beside the two files: ${kept().length}`);
let m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === mailsBefore + 1 && m.to.join() === 'admin@example.com' && m.subject === 'Tutor agreement signed: Lerato Khumalo' && /signed the tutor agreement on Tuesday 9 February 2027 at 14:10\./.test(m.message), `the note to the office: ${m.subject}`);
// the Task Log starts with the same details, so they are typed once
v = visit('x', [`ask=sxp_log_details:${WHO}`, U]);
let details = (answer(v) || [])[0] || {};
same([details.name, details.idno, details.holder, details.bank, details.account, details.branch, details.type], ['Lerato Nomvula Khumalo', '0000000000000', 'L N Khumalo', 'Example Bank', '62000111222', '250655', 'Savings'], "the Task Log's details after signing");
// a second signing changes nothing
v = signed({ full_name: 'Someone Else' });
expect(rec(v).signed_name === 'Lerato Nomvula Khumalo' && kept().length === 4, 'the agreement was signed a second time');
// the applicant's page afterwards: the signed copy to download
v = home(U, ['get=did:signed'], '2027-02-10T09:00');
expect(/data-said="Your tutor agreement is signed\."/.test(v.html) && !/id="sign-sheet"/.test(v.html), 'the page after signing');
const button = html => { const b = (html.match(/<button class="[^"]*" type="button" data-ag-get data-src="([^"]*)" data-libs="([^"]*)"><span>Download Signed Agreement<\/span><\/button>/) || []); return { src: un(b[1] || ''), libs: (b[2] || '').split('|') }; };
let get = button(v.html);
expect(/<section class="card act-card" id="docs"><h2>Your Documents<\/h2>\s*<div class="act-row"><div><h3>Tutor Agreement<\/h3>/.test(v.html) && /You are all caught up\./.test(v.html) && /sxp_agreement=data/.test(get.src) && get.libs.length === 3 && /jspdf\.umd\.min\.js$/.test(get.libs[0]) && /logo-print\.js$/.test(get.libs[1]) && /agreement-pdf\.js\?ver=/.test(get.libs[2]), `Download Signed Agreement on the applicant's page: ${JSON.stringify(get)}`);

// ---------- who opens a signed agreement, and the policies ----------
story = 'who opens a signed agreement';
const data = (who, id = APP, whoId = WHO, c) => visit('dashboard', [who, 'get=sxp_agreement:data', `get=id:${id}`, `get=code:${c === undefined ? md5(`sxp_agreement_${whoId}_${id}`) : c}`]);
let got = answer(data(U)) || {};
let d = got.data || {};
expect(got.ok === true && d.file === 'Tutor Agreement Lerato Nomvula Khumalo.pdf', `the tutor's own agreement: ${JSON.stringify({ ok: got.ok, file: d.file })}`);
same((d.blocks || []).map(b => b.k).join(' '), 'p p gap p f gap p p p p p gap f gap s gap s gap f gap s gap s br p t gap s2', 'the agreement handed over for the PDF');
same(d.fill, { name: 'Lerato Nomvula Khumalo', idno: '0000000000000', subjects: 'Life Sciences (CAPS)', grades: 'Grade 11', email: 'lerato@example.com', banking: 'Example Bank, Savings account 62000111222, branch code 250655, account holder L N Khumalo', tutor_place: 'Cape Town', tutor_day: '9th', tutor_month: 'February', tutor_year: '27', tutor_date: '9 February 2027' }, 'the details filled in');
same(d.initials, ['LNK'], 'the initials for the foot of every page');
const who = s => Object.fromEntries(Object.entries(s || {}).map(([k, x]) => [k, [x.name, x.line || '', /^data:image\/png;base64,/.test(x.img || '')]]));
same(who(d.sign), { tutor: ['Lerato Nomvula Khumalo', 'Signed on 9 February 2027 at 14:10', true], tutor_witness: ['Thandi Mokoena', '', true] }, 'the signatures in their places');
for (const [whom, args, why] of [[U2, [OTHER, OTHERWHO], 'another applicant, asking under their own application'], [U2, [APP, OTHERWHO], 'another applicant'], ['user=va', [APP, 61], 'a VA'], ['user=pva', [APP, 62], 'a Payments VA'], ['user=advisor', [APP, 51], 'a Subject Advisor'], ['user=tutor', [APP, 31], 'a tutor'], ['user=learner', [APP, 41], 'a learner'], [U, [APP, WHO, 'made-up'], 'the tutor with a made-up code']]) {
  const a = data(whom, ...args);
  expect(!/0000000000000|62000111222|data:image\/png/.test(a.html) && (answer(a) || {}).ok !== true, `${why} opened a signed agreement`);
}
const loggedOut = visit('dashboard', ['get=sxp_agreement:data', `get=id:${APP}`, `get=code:${md5(`sxp_agreement_0_${APP}`)}`]);
expect(!/0000000000000|data:image\/png/.test(loggedOut.html), 'someone who is not logged in opened a signed agreement');
got = answer(data('user=staff', APP, DIRECTOR)) || {};
expect(got.ok === true && got.data.fill.idno === '0000000000000', 'a director cannot open a signed agreement');
// the policies: the team and an approved applicant, nobody else
const policies = whom => visit('dashboard', [...(whom ? [whom] : []), 'get=sxp_agreement:policies']);
expect(policies(U).raw.includes('A made-up page of policies for the tests.') && policies('user=tutor').raw.includes('A made-up page of policies') && policies('user=va').raw.includes('A made-up page of policies'), 'the policies do not open for an approved applicant, a tutor and a VA');
expect(!policies('user=learner').raw.includes('made-up page') && !policies('user=parent').raw.includes('made-up page') && !policies('').raw.includes('made-up page'), 'the policies opened for a learner, a parent or someone not logged in');

// ---------- a director signs for ScienceXperts ----------
story = 'a director signs for ScienceXperts';
const review = (whom, more = []) => visit('demo-reviews', [`user=${whom}`, `get=id:${APP}`, ...more]);
const cosign = (whom, whoId, changes = {}) => visit('demo-reviews', [`user=${whom}`, `get=id:${APP}`, 'post=sxp_review:company', `post=code:${md5(`sxp_review_${whoId}_${APP}`)}`, ...fields({ ...kit.COMPANY, sig_company: DSIG, sig_company_witness: DWSIG, ...changes })]);
const card = html => part(html, '<div class="card as-card" id="agree">', '\n      </div>');
v = review('staff');
let c = card(v.html);
expect(/^Tutor Agreement Signed as Lerato Nomvula Khumalo today at 14:10\. Opening the tutor dashboard makes the account a tutor and emails them\./.test(text(c)) && /Download Signed Agreement/.test(c) && /<button class="btn" type="button" data-ag-open>Sign For ScienceXperts<\/button>/.test(c) && />Open The Tutor Dashboard<\/button>/.test(c), `a director's card: ${text(c)}`);
sheet = part(v.html, '<div class="sheet team-sheet sheet-wide" id="company-sheet"', '</form>');
same(text(sheet), "Sign For ScienceXperts Tutor agreement, Lerato Nomvula Khumalo Your signature and initials go beside the tutor's on the agreement. Check Annexure A first. Annexure A Agreed Subjects Grades Your Signature Signed At The town or city you are in. Initials They go at the bottom of every page. Witness Ask someone to witness your signature. They sign here, on your device. Witness Full Name Close Sign Agreement", "the director's sheet");
expect(/name="subjects" value="Life Sciences \(CAPS\)"/.test(sheet) && /name="grades" value="Grade 11"/.test(sheet) && /name="initials" value="SO"/.test(sheet) && /data-name="sig_company"/.test(sheet) && /data-name="sig_company_witness"/.test(sheet), "the director's sheet does not start with the position's subject and grade, or has no place to sign");
// a VA sees that it is signed, and nothing else
v = review('va');
c = card(v.html);
expect(/^Tutor Agreement Signed as Lerato Nomvula Khumalo today at 14:10\. Only a director opens the signed agreement\./.test(text(c)) && !/data-ag-get|data-ag-open|sxp_agreement=data/.test(v.html) && !/id="company-sheet"/.test(v.html), `a VA's card: ${text(c)}`);
v = cosign('va', 61);
expect(!rec(v).company_signed_at, 'a VA signed for ScienceXperts');
v = cosign('staff', DIRECTOR, { sig_company: '' });
same([sentTo(v), rec(v).company_signed_at || ''], [`/demo-reviews/?id=${APP}&did=nosign`, ''], 'a director who did not sign');
v = cosign('staff', DIRECTOR, { witness_name: 'Site Owner' });
same([sentTo(v), rec(v).company_signed_at || ''], [`/demo-reviews/?id=${APP}&did=nosign`, ''], 'a director as their own witness');
expect(/data-said="The agreement was not signed\. Open Sign For ScienceXperts and fill in each box\."/.test(review('staff', ['get=did:nosign']).html), 'nothing is said after a signing that was refused');
const before = v.site.mail.length;
v = cosign('staff', DIRECTOR);
same([sentTo(v), Number(rec(v).company_signed_at)], [`/demo-reviews/?id=${APP}&did=cosigned`, sast(new Date(2027, 1, 9, 14, 10))], 'signed for ScienceXperts');
m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === before + 1 && m.to.join() === 'lerato@example.com' && m.subject === 'Your tutor agreement is signed by ScienceXperts eTutoring' && !(m.attachments || []).length, `the email to the tutor: ${m.subject}`);
expect(Object.values(v.site.posts).some((p, i) => p.type === 'sxp_did') ? JSON.stringify(v.site.meta).includes('Signed the tutor agreement for ScienceXperts: application 101.') : false, 'the activity does not say who signed for ScienceXperts');
expect(kept().length === 6 && ![DSIG.slice(30, 90), 'Ayanda Sithole'].some(x => everything(v).includes(x)), 'the company\'s signatures are not kept locked');
d = (answer(data(U)) || {}).data || {};
same(who(d.sign), { tutor: ['Lerato Nomvula Khumalo', 'Signed on 9 February 2027 at 14:10', true], tutor_witness: ['Thandi Mokoena', '', true], company: ['Site Owner, Director', 'Signed on 9 February 2027 at 14:10', true], company_witness: ['Ayanda Sithole', '', true] }, 'all four signatures');
same([d.initials, d.fill.company_place, d.fill.company_day, d.fill.company_month, d.fill.company_year, d.fill.company_date, d.fill.subjects, d.fill.grades], [['LNK', 'SO'], 'Johannesburg', '9th', 'February', '27', '9 February 2027', 'Life Sciences (CAPS)', 'Grade 11'], "the company's side filled in");
v = review('staff', ['get=did:cosigned']);
c = card(v.html);
expect(/data-said="The agreement is signed for ScienceXperts\."/.test(v.html) && /Signed for ScienceXperts by Site Owner today at 14:10\./.test(text(c)) && !/data-ag-open/.test(v.html) && !/id="company-sheet"/.test(v.html) && /data-ag-get/.test(c), `the card after both have signed: ${text(c)}`);
v = cosign('staff', DIRECTOR, { place: 'Durban' });
expect(((answer(data(U)) || {}).data || { fill: {} }).fill.company_place === 'Johannesburg' && kept().length === 6, 'ScienceXperts signed a second time');
// no email says anything private
story = 'every email';
for (const mail of v.site.mail) expect(!SECRETS.concat(['Ayanda Sithole', 'data:image']).some(x => (mail.subject + mail.message).includes(x)) && !(mail.attachments || []).length, `an email carries something private or a file: ${mail.subject}`);

// ---------- a newer agreement, and what was already signed ----------
story = 'a newer agreement is uploaded';
v = save([sendAgreement('second', 'Tutor agreement 2027 revised.docx')]);
const newer = v.site.options.sxp_agreement || {};
expect(newer.hash && newer.hash !== now.hash && newer.name === 'Tutor agreement 2027 revised.docx', `the newer agreement: ${newer.name}`);
d = (answer(data(U)) || {}).data || {};
expect(JSON.stringify(d.blocks || []).includes('says so early when one must move') && !JSON.stringify(d.blocks || []).includes('a week ahead'), 'an agreement that was signed changed its words when a newer one was uploaded');
v = home(U2);
expect(v.html.includes('says so a week ahead when one must move') && !v.html.includes('says so early when one must move'), 'the next applicant is not shown the newer agreement');
v = signed({ full_name: 'Bongani Dlamini', initials: 'BD', holder: 'B Dlamini', idno: 'A1234567' }, U2, OTHERWHO);
d = (answer(data(U2, OTHER, OTHERWHO)) || {}).data || {};
expect(sentTo(v) === '/dashboard/?did=signed' && rec(v, OTHER).signed_file === 'Tutor agreement 2027 revised.docx' && JSON.stringify(d.blocks || []).includes('a week ahead') && d.fill.subjects === 'Mathematics (CAPS)' && d.fill.grades === 'Grade 10' && d.fill.idno === 'A1234567', 'the next applicant did not sign the newer agreement');

// ---------- Your Documents on Help, once the tutor's dashboard is open ----------
story = 'Your Documents';
v = visit('demo-reviews', ['user=staff', `get=id:${APP}`, 'post=sxp_review:tutor', `post=code:${md5(`sxp_review_${DIRECTOR}_${APP}`)}`]);
expect(Number(rec(v).tutor_at) > 0, `the tutor's dashboard did not open: ${sentTo(v)}`);
v = visit('help', [U]);
let docs = part(v.html, '<section class="sec" id="docs">', '</section>');
same(text(docs), 'Your Documents Tutor Agreement You signed on 9 February 2027 ScienceXperts eTutoring Signed on 9 February 2027 Download Signed Agreement Important Policies For Tutors', 'Your Documents');
expect(/sxp_agreement=data/.test(button(docs).src) && /href="[^"]*sxp_agreement=policies[^"]*" id="ag-pol"/.test(docs) && v.html.includes('Where is my signed tutor agreement?') && /agreement\.js/.test(v.html) && /agreement-sign\.js/.test(v.html), 'Your Documents has no download, no policies, no question or no script');
got = answer(data(U)) || {};
expect(got.ok === true, 'a tutor cannot open their own agreement once the dashboard is open');
v = visit('help', ['user=tutor']);
expect(!/id="docs"/.test(v.html) && !v.html.includes('Where is my signed tutor agreement?'), 'a tutor who signed nothing on the site is shown Your Documents');
v = visit('help', ['user=learner']);
expect(!/id="docs"/.test(v.html) && !/agreement\.js/.test(v.html), 'a learner is shown Your Documents or sent its script');

// ---------- a shorter agreement asks for less ----------
begin('a shorter agreement', site());
v = save([sendAgreement('plain')]);
same(v.site.options.sxp_agreement.found, ['name', 'sign:tutor'], 'what was found in the shorter agreement');
v = home(U);
sheet = part(v.html, '<div class="sheet team-sheet sheet-wide" id="sign-sheet"', '</form>');
same(text(sheet), 'Tutor Agreement ScienceXperts eTutoring, 2027 Read the agreement. Then fill in your details and sign. Signing needs JavaScript. Switch it on in your browser, then open this page again. Your Details Full Name As it is on your ID. Your Signature Initials They go at the bottom of every page. I have read the agreement, and I agree to it. Kept locked on the site. Only you and the directors see your ID number, your banking details and the signatures. Close Sign Agreement', "the shorter agreement's sheet");
v = visit('dashboard', [U, 'post=sxp_applicant:sign', `post=code:${code()}`]);
same(lines(v.html), { name: 'Type your first name and surname.', sig: 'Draw your signature, or add a picture of it.', initials: 'Type your initials.', agree: 'Tick the box to say you have read the agreement and agree to it.' }, 'an empty form for the shorter agreement');
v = visit('dashboard', [U, 'post=sxp_applicant:sign', `post=code:${code()}`, ...fields({ full_name: 'Lerato Khumalo', initials: 'LK', agree: 1, sig_tutor: SIG })]);
same([sentTo(v), rec(v).signed_name], ['/dashboard/?did=signed', 'Lerato Khumalo'], 'the shorter agreement signed');
d = (answer(data(U)) || {}).data || {};
same([d.fill.name, d.fill.idno, d.fill.banking, d.fill.tutor_place, Object.keys(d.sign || {}), d.initials], ['Lerato Khumalo', '', '', '', ['tutor'], ['LK']], 'the shorter agreement for the PDF');
v = review('staff');
expect(/data-ag-get/.test(v.html) && !/data-ag-open/.test(v.html) && !/id="company-sheet"/.test(v.html), 'a director is asked to sign an agreement that has no place for ScienceXperts');
expect((answer(visit('x', [`ask=sxp_log_details:${WHO}`, U])) || [{}])[0].at ? false : true, 'the Task Log was given details the shorter agreement never asked for');

// ---------- no agreement uploaded ----------
begin('no agreement uploaded', site());
v = home(U);
expect(!/id="sign-sheet"/.test(v.html) && /We are getting your agreement ready and will email you when it is here to sign\./.test(text(v.html)), 'with no agreement uploaded the applicant is offered one to sign');
v = signed();
expect(!rec(v).signed_at, 'an agreement that is not there was signed');
v = review('staff');
expect(/No tutor agreement is uploaded yet\. Upload it under Registrations, Settings in WP Admin; the applicant can sign once it is there\./.test(text(card(v.html))), `the office is not told there is no agreement: ${text(card(v.html))}`);
expect(!policies(U).raw.includes('%PDF'), 'policies that were never uploaded opened');

// ---------- deleting an application deletes its signatures ----------
begin('deleting an application', site());
save([sendAgreement(), sendPolicies()]);
const base = kept().length;
signed();
cosign('staff', DIRECTOR);
expect(kept().length === base + 4, `the four signatures are not on the disk before the application is deleted: ${kept().length - base}`);
visit('x', [`cron=before_delete_post:${APP}`, 'user=staff']);
expect(kept().length === base, `signatures stayed on the disk after their application was deleted: ${kept().length - base}`);

console.log(`agreement cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
