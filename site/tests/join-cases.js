// What Join Our Team and the tutor application form do with each kind of visit, checked with the WordPress
// stand-in (shim.php). No browser is needed. Each story below starts with an empty site (its own db file and
// its own uploads folder) and plays visits one after the other.
// Usage: node site/tests/join-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '', folder = '';
const errors = [];
let story = '';
function begin(name) { story = name; stories++; folder = path.join(out, `site-${stories}`); fs.mkdirSync(folder); db = path.join(folder, 'site.json'); }
function visit(slug, args = []) {
  const file = path.join(folder, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the page gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };

// the hidden time field as the page prints it: drawn `age` seconds ago, signed the way the stand-in signs
const drawn = (age = 30) => { const t = Math.floor(Date.now() / 1000) - age; return `post=sxp_t:${t}.${crypto.createHash('md5').update('shim' + 'sxp-form-' + t).digest('hex')}`; };
const post = fields => Object.entries(fields).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);

// reading a page
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
// the line under the question with this name ('birth' for the birthday, a file box by its name)
function line(html, name) {
  const at = name === 'birth' ? html.indexOf('class="dob"') : name === 'can_tutor' ? html.indexOf('name="can_tutor[]"') : name === 'terms' ? html.indexOf('id="terms-err"') - 20 : html.indexOf(`name="${name}"`);
  if (at < 0) return undefined;
  const found = html.slice(at).match(/<p class="err"(?: id="terms-err")? role="alert"( hidden)?>([^<]*)</);
  return found && !found[1] ? unescape(found[2]) : '';
}
const formLine = html => unescape((html.match(/<p class="msg bad" role="alert" data-for="form">([^<]*)</) || [])[1] || '');
const open = html => (html.match(/<section class="fstep on" data-step="(\w+)"/g) || []).map(s => s.match(/data-step="(\w+)"/)[1]).join(',');
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const records = v => Object.keys(v.site.posts).filter(id => v.site.posts[id].type === 'sxp_application').map(id => ({ id, title: v.site.posts[id].title, state: v.site.posts[id].status, ...Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, val]) => [k.replace('_sxp_', ''), val])) }));
const kept = () => { const dir = path.join(folder, 'uploads', 'sxp-applications'); return fs.existsSync(dir) ? fs.readdirSync(dir) : []; };

const nextYear = new Date().getFullYear() + 1;
const ANSWERS = {
  full_name: 'Zanele Mokoena', birth_day: '14', birth_month: '3', birth_year: '2004', gender: 'Female', pronouns: 'she/her',
  whatsapp_phone: '082 555 0199', cell_phone: '', personal_email: 'zanele@example.com', citizen: 'yes',
  university: 'University of Cape Town', degree: 'MBChB', study_year: '3rd Year', residence: 'Rondebosch', school_email: 'mknzan001@myuct.ac.za',
  curriculum: 'ieb', subject_mark: '92', average: '88',
  can_tutor: ['Accounting', 'Mathematics'], job: 'ieb-12-life-sciences',
  experience: 'yes', experience_text: 'I tutored Grade 11 Accounting for two years.', start_date: `${nextYear}-01-15`, terms: '1',
};
const FILES = ['file=id_copy:my-id.pdf', 'file=photo:me.jpg', 'file=certificate:matric.png'];
// the whole form as it is sent, with its three files
const whole = (more = {}, files = FILES) => [...post({ sxp_form: 'apply', ...ANSWERS, ...more }), drawn(), ...files];

// ---------- the positions ----------
begin('the positions');
let v = visit('join-our-team');
const cards = [...v.html.matchAll(/<a class="job" href="\/join-our-team\/\?job=([a-z0-9-]+)"><h2>([^<]+)<\/h2><span>View Job/g)].map(m => [m[1], m[2]]);
expect(cards.length === 15, `${cards.length} positions are listed, expected 15`);
expect(/<h1>Become Part Of The ScienceXperts Team<\/h1>/.test(v.html) && /Want to make a positive impact while earning a few bucks\? Join our team! We&#039;re just uni students|We're just uni students who would love to get more helping hands to make the dream work!/.test(v.html), 'the heading or the sentence under it is not the previous website\'s');
expect(/<div class="jobs-set" data-curric="caps">\s*<p class="count">10 positions available for CAPS\.<\/p>/.test(v.html) && /<div class="jobs-set" data-curric="ieb" hidden>\s*<p class="count">5 positions available for IEB\.<\/p>/.test(v.html), 'the CAPS positions should show first, 10 of them, with the 5 IEB ones out of sight');
expect(cards[0] && cards[0].join() === 'caps-12-maths,Gr. 12 CAPS Maths Tutor' && cards.some(c => c.join() === 'caps-10-11-physical-sciences,Gr. 10/11 CAPS Physical Sciences Tutor') && cards.some(c => c.join() === 'caps-11-geography,Gr. 11 CAPS Geography Tutor') && cards.some(c => c.join() === 'ieb-12-life-sciences,Gr. 12 IEB Life Sciences Tutor'), `the positions are not named as expected: ${cards.slice(0, 3)}`);
expect(new Set(cards.map(c => c[0])).size === 15, 'two positions share an address');
expect(/join-our-team\.js/.test(v.html) && /<noscript><style>/.test(v.html), 'the switch script, or what shows both lists without it, is missing');
expect(/join-our-team "Join Our Team" publish; tutor-application "Tutor Application" publish/.test(v.log), 'the two pages are not added to the site');
v = visit('join-our-team', ['get=curric:IEB']);
expect(/data-curric="caps" hidden>/.test(v.html) && /<div class="jobs-set" data-curric="ieb">/.test(v.html) && /aria-pressed="true" data-curric="ieb"/.test(v.html), '?curric=IEB does not open the IEB positions');
v = visit('join-our-team', ['get=curric:<script>']);
expect(/<div class="jobs-set" data-curric="caps">/.test(v.html) && !/<script>"/.test(v.html), 'a curriculum that is code is not ignored');
// every position has its own page
for (const [key, title] of cards) {
  v = visit('join-our-team', [`get=job:${key}`]);
  const esc = title.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  expect(new RegExp(`<h1>${esc}</h1>`).test(v.html) && (v.html.match(new RegExp(`href="/tutor-application/\\?job=${key}">Apply Now`, 'g')) || []).length === 2, `${key}: the page does not carry its title and two Apply Now buttons`);
}
v = visit('join-our-team', ['get=job:ieb-12-life-sciences']);
expect(/<a class="back" href="\/join-our-team\/\?curric=IEB">Back<\/a>/.test(v.html), 'Back from an IEB position does not lead to the IEB positions');
expect(/<h2>About the Role<\/h2>/.test(v.html) && /<h2>Requirements<\/h2>/.test(v.html) && /<h2>A Bit About the Programme<\/h2>/.test(v.html), 'a heading of the position page is missing');
expect(/A <strong>minimum of 85%<\/strong> for the subject you want to tutor\./.test(v.html) && /The business was founded in 2023\./.test(v.html), 'the requirements or the story are not there');
expect(!/class="job"/.test(v.html), 'the list shows on a position\'s page');
v = visit('join-our-team', ['get=job:caps-12-maths']);
expect(/<a class="back" href="\/join-our-team\/">Back<\/a>/.test(v.html), 'Back from a CAPS position does not lead to the positions');
v = visit('join-our-team', ['get=job:nonsense']);
expect(/<h1>Become Part Of The ScienceXperts Team<\/h1>/.test(v.html), 'an unknown position does not show the list');
// IEB Grade 12 has no Accounting (owner, 17 Dec): an old link to that position shows the list, like any unknown one
v = visit('join-our-team', ['get=job:ieb-12-accounting']);
expect(/<h1>Become Part Of The ScienceXperts Team<\/h1>/.test(v.html) && !/IEB Accounting Tutor/.test(v.html), 'the old IEB Grade 12 Accounting position still has a page');
// Our Story is told from one place: About Us and the position page print the same words
v = visit('about-us');
expect(/<h1>Our Story<\/h1>\s*<p>We are an online tutoring business in South Africa, founded by Provincial Top Achievers[^<]*The business was founded in 2023\.<\/p>/.test(v.html), 'About Us lost Our Story');

// ---------- opening the form ----------
begin('opening the form');
v = visit('tutor-application', ['get=job:ieb-12-life-sciences']);
expect(open(v.html) === 'personal', `opens on "${open(v.html)}"`);
expect((v.html.match(/<section class="fstep/g) || []).length === 5 && /Application, step 1 of 5/.test(v.html) && /Application, step 5 of 5/.test(v.html), 'the form does not hold five parts');
expect(/<option value="ieb-12-life-sciences" selected>Gr\. 12 IEB Life Sciences Tutor<\/option>/.test(v.html), 'the position from "Apply Now" is not chosen');
expect((v.html.match(/<option value="(caps|ieb)-[a-z0-9-]+"/g) || []).length === 15, 'the form does not list the 15 positions');
expect(/<a class="back" href="\/join-our-team\/\?curric=IEB">Back to positions<\/a>/.test(v.html), 'Back does not lead to the IEB positions');
expect(/enctype="multipart\/form-data"/.test(v.html) && /name="sxp_extra"/.test(v.html) && /name="sxp_t" value="\d+\.[a-f0-9]{32}"/.test(v.html), 'the form cannot carry files, or lacks its hidden fields');
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by search engines');
expect(/tutor-application\.js/.test(v.html), 'the script is not loaded');
expect(/Current University Enrolled at for 2027/.test(v.html) && /Place of Residence for Academic Year 2027/.test(v.html), 'the university questions do not name the year');
expect(!/<p class="err"[^>]*role="alert">[^<]/.test(v.html) && formLine(v.html) === '', 'a fresh form shows a problem');
v = visit('tutor-application', ['get=job:nonsense']);
expect(!/<option value="[a-z0-9-]+" selected>Gr\./.test(v.html) && /<a class="back" href="\/join-our-team\/">Back to positions<\/a>/.test(v.html), 'an unknown position was chosen');
v = visit('tutor-application', ['get=sent:1']);
expect(/<h2>Application Received<\/h2>/.test(v.html) && !/<form/.test(v.html.split('<main')[1].split('</main>')[0]), 'after sending, the page should say thank you and hold no form');
expect(Object.keys(v.site.posts).length === 0 && kept().length === 0, 'opening the page saved something');

// ---------- a form that is right ----------
begin('a form that is right');
v = visit('tutor-application', whole());
let r = records(v);
expect(sentTo(v) === '/tutor-application/?sent=1', `goes to "${sentTo(v)}" (${formLine(v.html)} ${open(v.html)})`);
expect(r.length === 1 && r[0].state === 'private' && r[0].title === 'Zanele Mokoena', `saved as ${JSON.stringify(r.map(x => [x.title, x.state]))}`);
const a = r[0] || {};
expect(a.job === 'ieb-12-life-sciences' && a.job_title === 'Gr. 12 IEB Life Sciences Tutor' && a.birth_date === '2004-03-14' && a.citizen === 'yes' && a.study_year === '3rd Year' && a.curriculum === 'ieb' && a.subject_mark === '92' && a.average === '88' && a.can_tutor === 'Mathematics|Accounting' && a.experience === 'yes' && a.start_date === `${nextYear}-01-15` && a.year === '2027' && a.status === 'received' && / UTC$/.test(a.terms_at || ''), `the answers are not all saved: ${JSON.stringify(a)}`);
expect(a.personal_email === 'zanele@example.com' && a.whatsapp_phone === '082 555 0199' && a.school_email === 'mknzan001@myuct.ac.za' && a.university === 'University of Cape Town', 'the contact details are not all saved');
// the three files: locked, under names nobody can guess
const files = kept();
expect(files.length === 3 && files.every(f => /^[a-f0-9]{32}\.bin$/.test(f)), `the files kept: ${files}`);
const where = box => { try { return JSON.parse(a['file_' + box]); } catch (e) { return {}; } };
expect(where('id_copy').type === 'application/pdf' && where('id_copy').ext === 'pdf' && where('photo').type === 'image/jpeg' && where('photo').ext === 'jpg' && where('certificate').type === 'image/png', `the kinds of the files: ${a.file_id_copy} ${a.file_photo} ${a.file_certificate}`);
for (const f of files) {
  const bytes = fs.readFileSync(path.join(folder, 'uploads', 'sxp-applications', f));
  expect(!bytes.includes('stand-in for') && !bytes.includes('%PDF') && !bytes.includes('JFIF') && !bytes.includes('PNG'), `the file ${f} can be read as it lies on the site`);
}
expect(!JSON.stringify(v.site.meta).includes('my-id.pdf') && !JSON.stringify(v.site.meta).includes('uploads/'), "a file's own name or address is kept with the record");
expect(typeof v.site.options.sxp_file_key === 'string' && Buffer.from(v.site.options.sxp_file_key, 'base64').length === 32, 'the key the files are locked with is not saved');
// the emails: one to the applicant, one to us; neither carries a file
expect(v.site.mail.length === 2, `${v.site.mail.length} emails went out`);
const [toApplicant, toStaff] = v.site.mail;
expect(toApplicant && toApplicant.to.join() === 'zanele@example.com' && toApplicant.subject === 'We have your application: Gr. 12 IEB Life Sciences Tutor' && toApplicant.message.includes('Hello Zanele Mokoena,') && toApplicant.message.includes(`Your application number is ${a.id}.`) && toApplicant.message.includes('063 881 8244'), `the email to the applicant: ${JSON.stringify(toApplicant)}`);
expect(toStaff && toStaff.to.join() === 'admin@example.com' && toStaff.subject === 'New tutor application: Zanele Mokoena, Gr. 12 IEB Life Sciences Tutor' && toStaff.message.includes(`/wp-admin/post.php?post=${a.id}&action=edit`), `the email to us: ${JSON.stringify(toStaff)}`);
expect(!v.site.mail.some(m => /\.bin|sxp-applications|my-id/.test(m.message)), 'an email points at a file');

// staff open a file; nobody else can
const nonce = (id, box) => crypto.createHash('md5').update('shim-nonce' + `sxp_application_file_${id}_${box}`).digest('hex');
const openFile = (box, more = []) => visit('tutor-application', ['admin-post=sxp_application_file', `get=id:${a.id}`, `get=file:${box}`, `get=_wpnonce:${nonce(a.id, box)}`, ...more]);
v = openFile('id_copy', ['user=staff']);
expect(v.html === '%PDF-1.4\nstand-in for my-id.pdf', `staff open the ID copy and get "${v.html.slice(0, 60)}"`);
v = openFile('photo', ['user=staff']);
expect(v.html.endsWith('stand-in for me.jpg'), 'staff cannot open the photo');
v = openFile('certificate', ['user=staff']);
expect(v.html.endsWith('stand-in for matric.png'), 'staff cannot open the certificate');
v = openFile('id_copy', ['user=learner']);
expect(/^DIED You are not allowed to open this file\./.test(v.html), `a learner who is logged in gets "${v.html.slice(0, 60)}"`);
v = openFile('id_copy');
expect(/^DIED Not signed in\./.test(v.html), `someone who is not logged in gets "${v.html.slice(0, 60)}"`);
v = visit('tutor-application', ['admin-post=sxp_application_file', `get=id:${a.id}`, 'get=file:id_copy', 'get=_wpnonce:made-up', 'user=staff']);
expect(/^DIED The link you followed has expired\./.test(v.html), `a made-up link gets "${v.html.slice(0, 60)}"`);
v = visit('tutor-application', ['admin-post=sxp_application_file', `get=id:${a.id}`, 'get=file:proof', `get=_wpnonce:${nonce(a.id, 'proof')}`, 'user=staff']);
expect(/^DIED This file is no longer on the site\./.test(v.html), `a file the application does not have gets "${v.html.slice(0, 60)}"`);
v = visit('tutor-application', ['admin-post=sxp_application_file', 'get=id:999', 'get=file:id_copy', `get=_wpnonce:${nonce(999, 'id_copy')}`, 'user=staff']);
expect(/^DIED This file is no longer on the site\./.test(v.html), 'an application that does not exist gives a file');
// a file that was tampered with on the site's disk does not open
const first = path.join(folder, 'uploads', 'sxp-applications', where('id_copy').file || 'none');
const original = fs.readFileSync(first);
const changed = Buffer.from(original); changed[changed.length - 1] ^= 1;
fs.writeFileSync(first, changed);
v = openFile('id_copy', ['user=staff']);
expect(/^DIED This file is no longer on the site\./.test(v.html), 'a file that was changed on the disk still opens');
fs.writeFileSync(first, original);
// deleting the application for good deletes its files
v = visit('tutor-application', [`cron=before_delete_post:${a.id}`]);
expect(kept().length === 0, `after the application is deleted ${kept().length} files stay`);

// ---------- answers that need fixing ----------
begin('answers that need fixing');
v = visit('tutor-application', [...post({ sxp_form: 'apply' }), drawn()]);
const EMPTY = {
  full_name: 'Enter your name and surname.', birth: 'Enter your birthday.', gender: 'Enter your gender.', pronouns: 'Enter your pronouns.', whatsapp_phone: 'Enter your WhatsApp number.', cell_phone: '', personal_email: 'Enter your email address.', citizen: 'Choose Yes or No.',
  id_copy: 'Attach a copy of your ID or passport. A PDF, JPG or PNG file.', photo: 'Attach a photo of yourself. A JPG or PNG file.',
  university: 'Enter your university.', degree: 'Enter your course or degree.', study_year: 'Choose your year of study.', residence: 'Enter your place of residence.', school_email: 'Enter the email you use at university.',
  curriculum: 'Choose your curriculum.', subject_mark: 'Enter your final mark for the subject, as a percentage.', average: 'Enter your final average, as a percentage.', certificate: 'Attach your Grade 12 certificate or statement. A PDF, JPG or PNG file.',
  can_tutor: 'Choose at least one subject.', job: 'Choose a position.', experience: 'Choose one of the two.', experience_text: '', start_date: 'Choose a start date.', terms: 'Tick the box to accept the Terms & Conditions and Privacy Policy.',
};
for (const [name, words] of Object.entries(EMPTY)) expect(line(v.html, name) === words, `an empty form, ${name}: "${line(v.html, name)}"`);
expect(open(v.html) === 'personal' && records(v).length === 0 && kept().length === 0 && v.site.mail.length === 0, 'an empty form was saved, or the first part is not opened');
// one thing wrong at a time: the line under it shows, and nothing is saved
const wrong = [
  [{ personal_email: 'zanele-at-example' }, 'personal_email', 'This email address does not look right.'],
  [{ whatsapp_phone: '082 555' }, 'whatsapp_phone', 'Enter the full number, with at least 10 digits.'],
  [{ cell_phone: '12345' }, 'cell_phone', 'Enter the full number, with at least 10 digits.'],
  [{ birth_day: '31', birth_month: '2' }, 'birth', 'This date does not look right.'],
  [{ birth_year: String(new Date().getFullYear() - 3) }, 'birth', 'This date does not look right.'],
  [{ birth_year: '1890' }, 'birth', 'This date does not look right.'],
  [{ birth_month: '' }, 'birth', 'Enter your birthday.'],
  [{ citizen: 'maybe' }, 'citizen', 'Choose Yes or No.'],
  [{ school_email: 'x' }, 'school_email', 'This email address does not look right.'],
  [{ study_year: '9th Year' }, 'study_year', 'Choose your year of study.'],
  [{ curriculum: 'cambridge' }, 'curriculum', 'Choose your curriculum.'],
  [{ subject_mark: '101' }, 'subject_mark', 'Enter a number from 0 to 100.'],
  [{ average: 'ninety' }, 'average', 'Enter a number from 0 to 100.'],
  [{ can_tutor: ['Hacking'] }, 'can_tutor', 'Choose at least one subject.'],
  [{ job: 'caps-12-history' }, 'job', 'Choose a position.'],
  [{ experience: 'lots' }, 'experience', 'Choose one of the two.'],
  [{ experience_text: '' }, 'experience_text', 'Describe your past experience.'],
  [{ experience_text: 'x'.repeat(3001) }, 'experience_text', 'This is too long. Please keep it under 3,000 characters.'],
  [{ start_date: '2020-01-15' }, 'start_date', 'Choose a date from today onwards.'],
  [{ start_date: '15 January' }, 'start_date', 'This date does not look right.'],
  [{ start_date: `${nextYear}-02-31` }, 'start_date', 'This date does not look right.'],
  [{ terms: '' }, 'terms', 'Tick the box to accept the Terms & Conditions and Privacy Policy.'],
];
for (const [change, name, words] of wrong) {
  v = visit('tutor-application', whole(change));
  // the files were fine but are not kept, so the part they are in opens first
  expect(line(v.html, name) === words && sentTo(v) === '', `${JSON.stringify(change).slice(0, 60)}: "${line(v.html, name)}"${sentTo(v) ? ', and it was taken' : ''}`);
  expect(line(v.html, 'id_copy') === 'Attach this file again.' && line(v.html, 'photo') === 'Attach this file again.' && line(v.html, 'certificate') === 'Attach this file again.' && open(v.html) === 'personal', `${name}: the files should be asked for again, with the first part open (${open(v.html)})`);
}
expect(records(v).length === 0 && kept().length === 0 && v.site.mail.length === 0, 'a form with something to fix was saved, or its files were kept');
// what was typed is kept, and typed code is not printed as code
v = visit('tutor-application', whole({ full_name: '<script>alert(1)</script>Zanele', terms: '', experience_text: 'Two years </textarea><script>alert(2)</script>' }));
expect(!/<script>alert/.test(v.html) && /name="university"[^>]*value="University of Cape Town"/.test(v.html) && /<option value="3rd Year" selected>/.test(v.html) && /name="can_tutor\[\]" value="Accounting" checked/.test(v.html) && /name="experience" value="yes" checked/.test(v.html) && /name="birth_year"[^>]*value="2004"/.test(v.html) && /<option value="3" selected>March<\/option>/.test(v.html), 'what was typed is not kept, or typed code is printed as code');
// marks as people type them
v = visit('tutor-application', whole({ subject_mark: '85%', average: '85,5' }));
r = records(v);
expect(sentTo(v) === '/tutor-application/?sent=1' && r[0] && r[0].subject_mark === '85' && r[0].average === '85.5', `marks typed as "85%" and "85,5" were saved as ${r[0] && [r[0].subject_mark, r[0].average]}`);
// someone tutoring for the first time is not asked to describe past experience
v = visit('tutor-application', whole({ experience: 'first', experience_text: 'left over', cell_phone: '021 555 0100', personal_email: 'second@example.com' }));
r = records(v);
expect(r.length === 2 && r[1].experience === 'first' && r[1].experience_text === '' && r[1].cell_phone === '021 555 0100', `a first-time tutor was saved as ${JSON.stringify(r[1] && [r[1].experience, r[1].experience_text, r[1].cell_phone])}`);

// ---------- the files ----------
begin('the files');
const swap = (box, file) => FILES.filter(f => !f.startsWith(`file=${box}:`)).concat(file ? [`file=${box}:${file}`] : []);
const bad = [
  ['id_copy', '', 'Attach a copy of your ID or passport. A PDF, JPG or PNG file.'],
  ['photo', '', 'Attach a photo of yourself. A JPG or PNG file.'],
  ['certificate', '', 'Attach your Grade 12 certificate or statement. A PDF, JPG or PNG file.'],
  ['id_copy', 'my-id.docx', 'Upload a PDF, JPG or PNG file.'],
  ['id_copy', 'my-id.php', 'Upload a PDF, JPG or PNG file.'],
  ['id_copy', 'my-id.pdf.html', 'Upload a PDF, JPG or PNG file.'],
  ['photo', 'me.pdf', 'Upload a JPG or PNG file.'],
  ['photo', 'me.jpg::fake', 'Upload a JPG or PNG file.'],
  ['certificate', 'matric.pdf::fake', 'Upload a PDF, JPG or PNG file.'],
  ['certificate', 'matric.pdf:9000000', 'The file is too big. The limit is 8 MB.'],
];
for (const [box, file, words] of bad) {
  v = visit('tutor-application', whole({}, swap(box, file)));
  expect(line(v.html, box) === words && sentTo(v) === '', `${box} sent as "${file}": "${line(v.html, box)}"${sentTo(v) ? ', and it was taken' : ''}`);
}
expect(records(v).length === 0 && kept().length === 0, 'a form with a bad file was saved, or a file of it was kept');
v = visit('tutor-application', whole({}, swap('photo', 'me.PNG')));
expect(sentTo(v) === '/tutor-application/?sent=1' && kept().length === 3, 'a photo whose ending is written in capitals was not taken');
// a form sent with files bigger than the server takes in one go arrives empty
v = visit('tutor-application', ['file=nothing:a.pdf']);
expect(/The files were too big to send together\. Each file can be up to 8 MB\./.test(formLine(v.html)) && open(v.html) === 'personal', `a form that arrives empty: "${formLine(v.html)}"`);

// ---------- not a person, or too many ----------
begin('not a person, or too many');
v = visit('tutor-application', whole({ sxp_extra: 'x' }));
expect(formLine(v.html) === 'Something went wrong while sending the form. Please try again.' && records(v).length === 0 && kept().length === 0, `the hidden box was ignored: "${formLine(v.html)}"`);
expect(line(v.html, 'id_copy') === 'Attach this file again.' && open(v.html) === 'personal', 'after a refusal the files should be asked for again');
v = visit('tutor-application', [...whole().filter(x => !x.startsWith('post=sxp_t')), drawn(1)]);
expect(formLine(v.html) === 'Something went wrong while sending the form. Please try again.' && records(v).length === 0, 'a form sent one second after the page was drawn was taken');
v = visit('tutor-application', whole().filter(x => !x.startsWith('post=sxp_t')));
expect(records(v).length === 0, 'a form with no time was taken');
for (let i = 0; i < 10; i++) v = visit('tutor-application', whole({ personal_email: `applicant${i}@example.com` }));
expect(records(v).length === 10 && sentTo(v) === '/tutor-application/?sent=1', `the 10th application did not go: ${records(v).length}`);
v = visit('tutor-application', whole());
expect(formLine(v.html) === 'Too many forms were sent from this connection. Please try again in an hour.' && records(v).length === 10 && kept().length === 30, `the 11th application: "${formLine(v.html)}", ${records(v).length} saved, ${kept().length} files`);

begin('emails cannot be sent');
v = visit('tutor-application', [...whole(), 'mail=down']);
expect(sentTo(v) === '/tutor-application/?sent=1' && records(v).length === 1 && kept().length === 3, 'an application was lost because the emails could not be sent');

// ---------- positions opened and closed in Settings (owner, 22 Dec: close the gaps) ----------
// An administrator takes the tick off a position under Registrations, Settings: it leaves Join Our Team and the
// application form, and nobody can apply for it.
{
  const code = crypto.createHash('md5').update('shim-nonce' + 'sxp_save_settings').digest('hex');
  const ALL = cards.map(c => c[0]);
  const save = (open, more = ['user=staff', 'post=jobs_listed:1']) => visit('x', ['admin-post=sxp_save_settings', `post=_wpnonce:${code}`, ...open.map(k => `post=jobs_open[]:${k}`), ...more]);
  const listed = html => [...html.matchAll(/<a class="job" href="\/join-our-team\/\?job=([a-z0-9-]+)">/g)].map(m => m[1]);
  begin('positions opened and closed');
  v = visit('x', ['admin-page=sxp_settings_page', 'user=staff']);
  const ticks = [...v.html.matchAll(/<input type="checkbox" name="jobs_open\[\]" value="([a-z0-9-]+)"( checked=['"]checked['"])?> ([^<]*)<\/label>/g)];
  expect(/<h2>Tutor Positions<\/h2>/.test(v.html) && ticks.length === 15 && ticks.every(t => t[2]) && ticks.map(t => t[1]).join() === ALL.join() && unescape(ticks[0][3]) === 'Gr. 12 CAPS Maths Tutor' && /<input type="hidden" name="jobs_listed" value="1">/.test(v.html), `the positions in Settings: ${ticks.length}, ticked ${ticks.filter(t => t[2]).length}`);
  // Geography and every IEB position are closed
  const CLOSED = ['caps-11-geography', ...ALL.filter(k => k.startsWith('ieb-'))];
  v = save(ALL.filter(k => !CLOSED.includes(k)));
  expect(/^REDIRECT .*sxp_saved=yes/.test(v.html) && JSON.stringify(v.site.options.sxp_jobs_closed) === JSON.stringify(CLOSED), `closing positions: ${v.html.slice(0, 90)}, kept ${JSON.stringify(v.site.options.sxp_jobs_closed)}`);
  v = visit('x', ['admin-page=sxp_settings_page', 'user=staff']);
  expect([...v.html.matchAll(/name="jobs_open\[\]" value="([a-z0-9-]+)" checked/g)].length === 9 && /name="jobs_open\[\]" value="caps-11-geography"> Gr\. 11 CAPS Geography Tutor/.test(v.html), 'Settings does not show the closed positions without their tick');
  v = visit('join-our-team');
  expect(listed(v.html).length === 9 && !listed(v.html).includes('caps-11-geography') && /<p class="count">9 positions available for CAPS\.<\/p>/.test(v.html) && /<div class="jobs-set" data-curric="ieb" hidden>\s*<p class="count">No IEB positions are open at the moment\.<\/p>\s*<div class="jobs">\s*<\/div>/.test(v.html), `Join Our Team with positions closed: ${listed(v.html).length} listed`);
  // a closed position has no page, is not offered on the form, and cannot be applied for
  v = visit('join-our-team', ['get=job:caps-11-geography']);
  expect(/<h1>Become Part Of The ScienceXperts Team<\/h1>/.test(v.html) && !/Geography Tutor/.test(v.html), 'a closed position still has a page');
  v = visit('tutor-application', ['get=job:ieb-12-life-sciences']);
  expect(!/<option value="ieb-12-life-sciences"/.test(v.html) && !/<option value="caps-11-geography"/.test(v.html) && /<option value="caps-12-maths"/.test(v.html) && !/<option value="[a-z0-9-]+" selected>Gr\./.test(v.html), 'the form offers a closed position, or opens with it chosen');
  const sentBefore = (v.site.mail || []).length;
  v = visit('tutor-application', whole());   // the answers ask for ieb-12-life-sciences, which is closed now
  expect(!/^REDIRECT/.test(v.html) && line(v.html, 'job') !== '' && (v.site.mail || []).length === sentBefore && !Object.values(v.site.posts || {}).some(p => p.type === 'sxp_application'), `an application for a closed position: ${v.html.slice(0, 60)}, line "${line(v.html, 'job')}"`);
  // a form without the list (an older copy of the screen) changes nothing; someone who is not an administrator changes nothing
  v = save([], ['user=staff']);
  expect(JSON.stringify(v.site.options.sxp_jobs_closed) === JSON.stringify(CLOSED), 'a form without the list of positions changed them');
  v = save(ALL, ['user=tutor', 'post=jobs_listed:1']);
  expect(/^DIED/.test(v.html) && JSON.stringify(v.site.options.sxp_jobs_closed) === JSON.stringify(CLOSED), `a tutor saving Settings: ${v.html.slice(0, 60)}`);
  // every tick back on, with one that is not a position: all open again
  v = save([...ALL, 'made-up']);
  expect(JSON.stringify(v.site.options.sxp_jobs_closed) === '[]' && listed(visit('join-our-team').html).length === 15, `opening every position again: ${JSON.stringify(v.site.options.sxp_jobs_closed)}`);
  // every tick off: nothing is open, and the page says so for both
  v = save([]);
  v = visit('join-our-team');
  expect(listed(v.html).length === 0 && /No CAPS positions are open at the moment\./.test(v.html) && /No IEB positions are open at the moment\./.test(v.html), 'with every position closed the page still lists one');
  // saved junk closes nothing
  const junk = JSON.parse(fs.readFileSync(db, 'utf8')); junk.options.sxp_jobs_closed = 'caps-12-maths'; fs.writeFileSync(db, JSON.stringify(junk));
  expect(listed(visit('join-our-team').html).length === 15, 'a closed list that is not a list closed a position');
  junk.options.sxp_jobs_closed = [['x'], 7, 'caps-12-maths']; fs.writeFileSync(db, JSON.stringify(junk));
  expect(listed(visit('join-our-team').html).length === 14, 'a list with junk in it did not close the one real position');
}

console.log(`join our team cases: ${stories} stories, ${visits} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
