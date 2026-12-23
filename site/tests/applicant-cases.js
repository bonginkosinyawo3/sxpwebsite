// A tutor applicant's journey after the application form, checked with the WordPress stand-in (shim.php). No browser.
// Staff shortlist an application: an account is made and two emails go out. The applicant's Home shows the stages and
// what is awaited. A demo video goes up in pieces and is kept locked; only staff and the subject's Subject Advisor can
// play it, whole or in parts. The Subject Advisor reviews it, a director records the outcome, the applicant is told
// the outcome only, signs the agreement, and staff open the tutor's dashboard. Then who may do what, and what is refused.
// Each story starts with its own site. Usage: node site/tests/applicant-cases.js <theme folder> <folder for the output>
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

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', `now=${now}`, 'piece=1024', 'videomax=6000', ...args], { encoding: 'utf8' });
  const raw = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.alloc(0);
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html: raw.toString('utf8'), raw, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const answer = v => { const m = v.html.match(/^JSON (.*)$/m); return m ? JSON.parse(m[1]) : null; };
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const text = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };

// A site with one application, as the application form leaves it. 25 January 2027, 09:15.
const APP = 101;
function site(more = {}, fields = {}) {
  const s = empty();
  s.options.sxp_settings = { notify_email: 'admin@example.com', agreement: '' };
  s.posts[APP] = { type: 'sxp_application', status: 'private', title: 'Lerato Khumalo', at: sast(new Date(2027, 0, 25, 9, 15)) };
  s.meta[APP] = Object.fromEntries(Object.entries({ job: 'caps-10-11-life-sciences', job_title: 'Gr. 10/11 CAPS Life Sciences Tutor', full_name: 'Lerato Khumalo', personal_email: 'lerato@example.com', whatsapp_phone: '082 555 0100', year: '2027', status: 'received', ...fields }).map(([k, v]) => ['_sxp_' + k, v]));
  return Object.assign(s, more);
}
const rec = (v, id = APP) => Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, x]) => [k.replace(/^_sxp_/, ''), x]));
const saveBox = (status, more = ['user=staff'], id = APP, now) => visit('x', [`cron=save_post_sxp_application:${id}`, `post=sxp_application_nonce:${md5('sxp_application_' + id)}`, `post=sxp_application_status:${status}`, ...more], now);
const home = (who, more = [], now) => visit('dashboard', [`user=${who.replace(/^user=/, '')}`, ...more], now);
// the applicant's page: each stage as "done|now|todo Name: line", and the action card's words
const stages = html => [...part(html, '<ol class="stages">', '</ol>').matchAll(/<li class="st-(done|now|todo)"><span class="dot">(<svg[^>]*><path d="M5 12\.5l4\.5 4\.5L19 7\.5"\/><\/svg>)?<\/span><div><b>([^<]*)<\/b>(?:<span>([^<]*)<\/span>)?<\/div><\/li>/g)].map(m => `${m[1]}${m[2] ? '+' : ''} ${m[3]}${m[4] ? ': ' + m[4].replace(/&#039;/g, "'") : ''}`);
const action = html => text(part(html, '<section class="card act-card">', '</section>'));

// ---------- shortlisted: the account and the emails ----------
begin('shortlisted', site());
let v = saveBox('shortlisted', ['user=learner']);
expect(rec(v).status === 'received' && !v.site.mail.length, 'someone who is not staff changed an application');
v = saveBox('shortlisted', ['user=staff'], APP, '2027-02-03T11:30');
let r = rec(v);
const applicantId = Number(r.user);
const U = `user=made${applicantId}`;
let made = (v.site.users || {})[applicantId] || {};
expect(r.status === 'shortlisted' && Number(r.shortlisted_at) === sast(new Date(2027, 1, 3, 11, 30)), `shortlisted at ${r.shortlisted_at}`);
expect(applicantId > 0 && made.user_email === 'lerato@example.com' && made.roles.join() === 'sxp_applicant' && made.first_name === 'Lerato' && made.last_name === 'Khumalo' && made.display_name === 'Lerato Khumalo', `the account: ${JSON.stringify(made)}`);
expect(v.site.mail.length === 2, `${v.site.mail.length} emails went out`);
let [first, second] = v.site.mail;
expect(first && first.to.join() === 'lerato@example.com' && first.subject === 'You are shortlisted: Gr. 10/11 CAPS Life Sciences Tutor', `the first email: ${first && first.subject}`);
expect(first && first.message === ['Hello Lerato,', '', 'You are shortlisted for the position of Gr. 10/11 CAPS Life Sciences Tutor at ScienceXperts eTutoring.', '', 'The next step is a demo lesson. Record a lesson for Gr. 10/11 CAPS Life Sciences and upload the video on your application page. The Life Sciences Subject Advisor reviews it within 5 days of your upload.', '', 'We have made an account for you. A second email, "Your ScienceXperts eTutoring account", has the link to choose your password. Then log in here with your email, lerato@example.com:', '/log-in/?as=tutor', '', 'If you have a question, WhatsApp us on 063 881 8244.', '', 'ScienceXperts eTutoring'].join('\n'), `the shortlisted email reads: ${first && first.message}`);
expect(second && second.to.join() === 'lerato@example.com' && second.subject === 'Your ScienceXperts eTutoring account' && /To choose your password, open this link/.test(second.message), `the account email: ${second && second.subject}`);
// saving the box again sends nothing more and makes no second account
v = saveBox('shortlisted');
expect(v.site.mail.length === 2 && Object.keys(v.site.users).length === 1 && Number(rec(v).shortlisted_at) === sast(new Date(2027, 1, 3, 11, 30)), 'saving the box again emailed the applicant again, or made another account');
// what staff read on the application's screen
v = visit('x', [`admin-page=sxp_application_box:${APP}`, 'user=staff']);
expect(/<th scope="row">Shortlisted<\/th><td>Wednesday 3 February 2027 at 11:30<\/td>/.test(v.html) && /<th scope="row">Log In<\/th><td>The applicant logs in with lerato@example\.com and sees their application page\.<\/td>/.test(v.html) && /<th scope="row">Demo Video<\/th><td>Not uploaded yet\.<\/td>/.test(v.html), `the box's rows: ${text(part(v.html, 'Shortlisted</th>', '</table>')).slice(0, 300)}`);
expect(/Shortlisted makes the applicant a log in and emails them to upload a demo video\./.test(v.html), 'the box does not say what Shortlisted does');

// an email that already has another kind of account gets no log in, and staff are told why
begin('shortlisted with an email that is a learner\'s', site({}, { personal_email: 'thabo@example.com' }));
v = saveBox('shortlisted');
expect(rec(v).status === 'shortlisted' && !Number(rec(v).user || 0) && v.site.mail.length === 0 && !Object.keys(v.site.users || {}).length, `an account was made or an email sent: ${JSON.stringify(v.site.mail.map(m => m.subject))}`);
v = visit('x', [`admin-page=sxp_application_box:${APP}`, 'user=staff']);
expect(/No log in was made: thabo@example\.com already has another kind of account on the site\. The applicant needs to apply again with another email address\./.test(v.html), 'staff are not told why there is no log in');
v = home('learner');
expect(!/Your Application/.test(v.html) && /id="courses"|My Courses/.test(v.html), 'a learner whose email is on an application got the applicant\'s page');

// ---------- the applicant's page ----------
begin('the applicant\'s page', site());
saveBox('shortlisted', ['user=staff'], APP, '2027-02-03T11:30');
v = home(U);
expect(/<body class="[^"]*\bdash\b[^"]*" data-role="applicant">/.test(v.html), 'the page is not marked as an applicant\'s');
expect(/<h1>Good afternoon, Lerato<\/h1>\s*<p class="sub">Gr\. 10\/11 CAPS Life Sciences Tutor<\/p>/.test(v.html), `the greeting: ${text(part(v.html, '<header class="topbar">', '</header>')).slice(0, 120)}`);
expect(/<section class="card steps-card"><h2>Your Application<\/h2><p class="m">Your application number is 101\.<\/p><ol class="stages">/.test(v.html), 'the application card does not open as the mock\'s does');
let st = stages(v.html);
expect(st.join(' | ') === 'done+ Application Submitted: Monday 25 January at 09:15 | done+ Shortlisted: Wednesday 3 February at 11:30 | now Demo Video Submitted: Waiting for your demo video. | todo Demo Video Reviewed | todo Final Outcome | todo Tutor Agreement Signed | todo Dashboard Unlocked', `the stages: ${st.join(' | ')}`);
expect(action(v.html) === 'Awaiting Your Action Upload Your Demo Video Record a lesson for Gr. 10/11 CAPS Life Sciences and upload it here. The Life Sciences Subject Advisor will review it. Upload Video Uploading a video needs JavaScript. Switch it on in your browser, then open this page again.', `the action card: ${action(v.html)}`);
expect(/<button class="btn" type="button" data-do="video">Upload Video<\/button>/.test(v.html), 'Upload Video is not the button the page\'s script opens the sheet from');
// the menu holds Home and Log Out, and the account menu Log Out alone
const side = part(v.html, '<aside class="side">', '</aside>');
expect([...side.matchAll(/<a [^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]+)<\/a>/g)].map(m => m[1]).join('|') === 'Home|Log Out', `the menu: ${[...side.matchAll(/<a [^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]+)<\/a>/g)].map(m => m[1]).join('|')}`);
const acct = part(v.html, '<div class="acct-menu"', '</header>');
expect(/Lerato Khumalo/.test(acct) && /Log Out/.test(acct) && !/Account Settings|Subscription/.test(acct), `the account menu: ${text(acct)}`);
// the video sheet: the mock's words, what it may take, and where it sends
const sheet = part(v.html, '<div class="sheet team-sheet" id="video-sheet"', '</form>');
expect(/hidden\s+data-code="[a-f0-9]{32}" data-to="\/dashboard\/" data-max="6000" data-kinds="mp4,m4v,mov,webm"/.test(sheet), `the video sheet's settings: ${sheet.slice(0, 260)}`);
expect(text(sheet) === 'Upload Your Demo Video Gr. 10/11 CAPS Life Sciences Tutor Choose the recording of your demo lesson. One video for this position. Choose Video An MP4, MOV or WebM file, up to 0 MB. Close Submit Video', `the video sheet reads: ${text(sheet)}`);
expect(/<button class="btn btn-blue" type="submit" id="v-send" disabled>Submit Video<\/button>/.test(sheet) && !/id="sign-sheet"/.test(v.html), 'Submit Video is not switched off until a video is chosen, or the agreement is on the page already');
expect(/assets\/js\/applicant\.js/.test(v.html) && !/assets\/js\/tour\.js/.test(v.html), 'the page does not load its own script, or loads the learner\'s tour');
// morning and evening, and today's stamp
v = home(U, [], '2027-02-03T19:00');
expect(/<h1>Good evening, Lerato<\/h1>/.test(v.html) && stages(v.html)[1] === 'done+ Shortlisted: Today at 11:30', `in the evening of the same day: ${stages(v.html)[1]}`);
// an applicant has this one page: every other dashboard page leads back to it
for (const slug of ['my-courses', 'live-lessons', 'timetable', 'announcements', 'assessments', 'resources', 'help', 'account-settings', 'subscription']) {
  v = visit(slug, [U]);
  expect(sentTo(v) === '/dashboard/', `${slug} sent the applicant to "${sentTo(v)}"`);
}
// someone not logged in is sent to log in; staff and a tutor keep Tutor LMS's page; a learner keeps their Home
v = visit('dashboard');
expect(/^\/log-in\/\?redirect_to=/.test(sentTo(v)), `not logged in: ${sentTo(v)}`);
v = home('staff');
expect(/data-role="team"/.test(v.html) && !/Your Application/.test(v.html), 'staff got the applicant\'s page');
v = home('learner');
expect(!/Your Application|Awaiting Your Action/.test(v.html), 'a learner got the applicant\'s page');

// ---------- the demo video goes up in pieces ----------
// a made-up MP4: it opens the way an MP4 does, and is 2500 bytes long, so three pieces of 1024
const VIDEO = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypmp42'), crypto.randomBytes(2488)]);
const pieceFile = (n, from = VIDEO) => { const f = path.join(out, `piece-${stories}-${n}-${visits}.bin`); fs.writeFileSync(f, from.subarray(n * 1024, Math.min(from.length, (n + 1) * 1024))); return f; };
const code = () => md5('sxp_applicant_' + applicantId);
const post = (what, fields = {}, more = []) => visit('dashboard', [U, `post=sxp_applicant:${what}`, `post=code:${code()}`, ...Object.entries(fields).map(([k, x]) => `post=${k}:${x}`), ...more]);
const sendPiece = (n, from = VIDEO, more = []) => post('piece', { at: n }, [`photo=piece:piece:${pieceFile(n, from)}`, ...more]);
function upload(from = VIDEO, name = 'demo-lesson.mp4') {
  let a = answer(post('start', { name, size: from.length }));
  if (!a || !a.ok) return a;
  for (let n = 0; n < a.pieces; n++) { const p = answer(sendPiece(n, from)); if (!p || !p.ok) return p; }
  return answer(post('finish'));
}
const videoDir = () => path.join(path.dirname(db), 'uploads', 'sxp-videos');
const keptFiles = v => { const k = JSON.parse(rec(v).video || 'null'); return k ? fs.readdirSync(path.join(uploads(v), 'sxp-videos', k.dir)).sort() : []; };
let uploadsDir = '';
const uploads = v => { if (!uploadsDir) { const hit = (function find(dir, depth) { if (depth > 4) return ''; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (!e.isDirectory()) continue; const p = path.join(dir, e.name); if (e.name === 'sxp-videos') return dir; const deeper = find(p, depth + 1); if (deeper) return deeper; } return ''; })(out, 0); uploadsDir = hit; } return uploadsDir; };

begin('the demo video', site());
saveBox('shortlisted', ['user=staff'], APP, '2027-02-03T11:30');
// what is refused before a single piece is taken
let a = answer(post('start', { name: 'demo.mp4', size: 2500 }, ['post=code:made-up']));
expect(a && a.ok === false && /Refresh the page and try again/.test(a.line), `a form with the wrong code: ${JSON.stringify(a)}`);
a = answer(post('start', { name: 'lesson.exe', size: 2500 }));
expect(a && a.ok === false && a.line === 'Upload an MP4, MOV or WebM video.', `a file that is not a video: ${JSON.stringify(a)}`);
a = answer(post('start', { name: 'lesson.mp4', size: 6001 }));
expect(a && a.ok === false && /^The video is too big\. The limit is \d+ MB\.$/.test(a.line), `a video over the limit: ${JSON.stringify(a)}`);
a = answer(post('start', { name: 'lesson.mp4', size: 0 }));
expect(a && a.ok === false && a.line === 'The video did not upload. Please try again.', `an empty video: ${JSON.stringify(a)}`);
a = answer(post('finish'));
expect(a && a.ok === false, 'a video was handed in before any of it came');
// a file that is named .mp4 and is not one is turned away at its first piece
const FAKE = Buffer.from('<html><script>alert(1)</script></html>'.padEnd(1500, ' '));
a = answer(post('start', { name: 'page.mp4', size: FAKE.length }));
expect(a && a.ok && a.piece === 1024 && a.pieces === 2, `the start of an upload: ${JSON.stringify(a)}`);
a = answer(sendPiece(0, FAKE));
expect(a && a.ok === false && a.line === 'Upload an MP4, MOV or WebM video.', `a web page named .mp4: ${JSON.stringify(a)}`);
v = home(U);
expect(!rec(v).video && !rec(v).video_try && stages(v.html)[2] === 'now Demo Video Submitted: Waiting for your demo video.', 'a file that is not a video was kept');
// the real one: pieces in order, one sent twice, one out of turn, one of the wrong size
a = answer(post('start', { name: 'Demo lesson (final).mp4', size: VIDEO.length }));
expect(a && a.ok && a.pieces === 3, `the start: ${JSON.stringify(a)}`);
a = answer(sendPiece(1));
expect(a && a.ok === false, 'the second piece was taken before the first');
a = answer(sendPiece(0));
expect(a && a.ok && a.got === 1, `the first piece: ${JSON.stringify(a)}`);
a = answer(sendPiece(0));
expect(a && a.ok && a.got === 1, `the first piece sent again: ${JSON.stringify(a)}`);
a = answer(post('piece', { at: 1 }, [`photo=piece:piece:${pieceFile(2)}`]));
expect(a && a.ok === false, 'a piece of the wrong size was taken');
a = answer(post('finish'));
expect(a && a.ok === false, 'a video was handed in with pieces missing');
a = answer(sendPiece(1));
a = answer(sendPiece(2));
expect(a && a.ok && a.got === 3, `the last piece: ${JSON.stringify(a)}`);
v = post('finish');
a = answer(v);
r = rec(v);
let kept = JSON.parse(r.video || 'null');
expect(a && a.ok === true && kept && kept.pieces === 3 && kept.piece === 1024 && kept.size === 2500 && kept.ext === 'mp4' && kept.type === 'video/mp4' && /^[a-f0-9]{32}$/.test(kept.dir) && !('got' in kept), `the video as kept: ${r.video}`);
expect(Number(r.video_at) === sast(new Date(2027, 1, 9, 14, 10)) && !r.video_try, `when it came in: ${r.video_at}, and the try is ${r.video_try}`);
// on the disk: three locked pieces under a name nobody can guess, none of them readable as the video
const dir = path.join(uploads(v), 'sxp-videos', kept.dir);
const onDisk = fs.readdirSync(dir).sort();
expect(onDisk.join() === '0.bin,1.bin,2.bin' && fs.readdirSync(path.join(uploads(v), 'sxp-videos')).length === 1, `on the disk: ${onDisk.join()} in ${fs.readdirSync(path.join(uploads(v), 'sxp-videos')).length} folders`);
expect(onDisk.every(f => !fs.readFileSync(path.join(dir, f)).includes(Buffer.from('ftyp')) && !fs.readFileSync(path.join(dir, f)).includes(VIDEO.subarray(100, 140))), 'a piece on the disk can be read as it is');
// the Subject Advisor is told; with none set for the subject, the note comes to us and says so
let m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'admin@example.com' && m.subject === 'Demo video to review: Lerato Khumalo, Gr. 10/11 CAPS Life Sciences Tutor' && /Review due: Sunday 14 February 2027/.test(m.message) && /\/demo-reviews\/\?id=101$/m.test(m.message.split('\n')[6] || '') && /No Subject Advisor is set for Life Sciences, so this came to you\./.test(m.message), `the note about the video: ${m.subject} | ${m.message}`);
expect(!/\.bin|sxp-videos|Demo lesson/.test(m.message), 'the note points at the video\'s file');
// the applicant's page now waits for the review, and takes no second video
v = home(U, ['get=did:video']);
st = stages(v.html);
expect(st[2] === 'done+ Demo Video Submitted: Today at 14:10' && st[3] === 'now Demo Video Reviewed: The Life Sciences Subject Advisor reviews your video within 5 days.' && st[4] === 'todo Final Outcome', `after the upload: ${st.join(' | ')}`);
expect(action(v.html) === 'Awaiting Your Action You are all caught up.' && !/id="video-sheet"/.test(v.html) && /<div class="apply" data-said="Your demo video was submitted\.">/.test(v.html), `the action card after the upload: ${action(v.html)}`);
a = answer(post('start', { name: 'again.mp4', size: 2500 }));
expect(a && a.ok === false && /We already have your demo video/.test(a.line), `a second video: ${JSON.stringify(a)}`);

// ---------- who can play it ----------
const vnonce = md5('sxp_demo_video_' + APP);
const play = (who, more = []) => visit('x', ['admin-post=sxp_demo_video', `get=id:${APP}`, `get=_wpnonce:${vnonce}`, ...(who ? [`user=${who}`] : []), ...more]);
v = play('staff');
expect(v.raw.equals(VIDEO), `staff got ${v.raw.length} bytes of the video's ${VIDEO.length}`);
v = play('staff', ['range=bytes=1000-1100']);
expect(v.raw.equals(VIDEO.subarray(1000, 1101)), `bytes 1000 to 1100 came as ${v.raw.length} bytes`);
v = play('staff', ['range=bytes=2400-']);
expect(v.raw.equals(VIDEO.subarray(2400)), `the end of the video came as ${v.raw.length} bytes`);
v = play('staff', ['range=bytes=-100']);
expect(v.raw.equals(VIDEO.subarray(2400)), `the last 100 bytes came as ${v.raw.length} bytes`);
v = play('staff', ['range=bytes=9000-9100']);
expect(v.raw.length === 0, 'a part past the end of the video was answered with something');
v = play('staff', ['get=download:1']);
expect(v.raw.equals(VIDEO), 'the download is not the video');
v = visit('x', ['admin-post=sxp_demo_video', `get=id:${APP}`, 'get=_wpnonce:made-up', 'user=staff']);
expect(/^DIED/.test(v.html), 'the video opened with a made-up code');
for (const who of [U.slice(5), 'learner', 'parent', 'tutor', 'advisor']) {
  v = play(who);
  expect(/^DIED You are not allowed to open this video\./.test(v.html), `${who} could open the video: ${v.html.slice(0, 60)}`);
}
v = play('');
expect(/^DIED/.test(v.html) && !v.raw.includes(Buffer.from('ftyp')), 'someone not logged in could open the video');

// ---------- the Subject Advisor's review, and the outcome ----------
const ADVISOR = 51;
const screen = (who, id = 0, more = []) => visit('x', ['admin-page=sxp_demo_reviews_page', ...(id ? [`get=id:${id}`] : []), `user=${who}`, ...more]);
const adminPost = (action, who, fields = {}, id = APP) => visit('x', [`admin-post=${action}`, `user=${who}`, `post=id:${id}`, `post=_wpnonce:${md5(action + '_' + id)}`, ...Object.entries(fields).map(([k, x]) => `post=${k}:${x}`)]);
// a Subject Advisor with no subject sees nothing, and is told why
v = screen('advisor');
expect(/No subject is set on your account yet/.test(v.html) && !/Lerato/.test(v.html), 'a Subject Advisor with no subject sees a video, or is not told why not');
v = screen('advisor', APP);
expect(/This demo video is not one of yours to review\./.test(v.html) && !/<video/.test(v.html), 'a Subject Advisor for another subject opened the review');
// an administrator ticks the subject on the Subject Advisor's account
v = visit('x', [`admin-page=sxp_demo_profile_box:user${ADVISOR}`, 'user=staff']);
expect(/<h2>Demo Video Reviews<\/h2>/.test(v.html) && (v.html.match(/name="sxp_advisor_subjects\[\]"/g) || []).length === 6 && !/name="sxp_director"/.test(v.html), 'the Subject Advisor\'s account does not offer the six subjects');
v = visit('x', [`admin-page=sxp_demo_profile_box:user${ADVISOR}`, 'user=advisor']);
expect(v.html.trim() === '', 'a Subject Advisor can see the box that sets their own subjects');
v = visit('x', [`cron=edit_user_profile_update:${ADVISOR}`, 'user=advisor', `post=sxp_demo_profile_nonce:${md5('sxp_demo_profile_' + ADVISOR)}`, 'post=sxp_advisor_subjects[]:Life Sciences']);
expect(!(v.site.usermeta[ADVISOR] || {}).sxp_advisor_subjects, 'a Subject Advisor set their own subjects');
v = visit('x', [`cron=edit_user_profile_update:${ADVISOR}`, 'user=staff', `post=sxp_demo_profile_nonce:${md5('sxp_demo_profile_' + ADVISOR)}`, 'post=sxp_advisor_subjects[]:Life Sciences', 'post=sxp_advisor_subjects[]:Astrology']);
expect(JSON.stringify((v.site.usermeta[ADVISOR] || {}).sxp_advisor_subjects) === '["Life Sciences"]', `the subjects saved: ${JSON.stringify((v.site.usermeta[ADVISOR] || {}).sxp_advisor_subjects)}`);
v = play('advisor', ['range=bytes=0-11']);
expect(v.raw.equals(VIDEO.subarray(0, 12)), 'the subject\'s Subject Advisor cannot play the video');
// the lists
v = screen('advisor');
expect(/<h2>To Review<\/h2>/.test(v.html) && /<strong>Lerato Khumalo<\/strong><br>Application 101/.test(v.html) && /Video came in on Tuesday 9 February 2027 at 14:10\. Review due Sunday 14 February 2027\./.test(v.html) && />Review Video<\/a>/.test(v.html) && /<h2>Submitted<\/h2><p>No reviews submitted yet\.<\/p>/.test(v.html), `the Subject Advisor's lists: ${text(v.html).slice(0, 400)}`);
v = screen('advisor', 0, [], );
v = visit('x', ['admin-page=sxp_demo_reviews_page', 'user=advisor'], '2027-02-15T08:00');
expect(/<strong>Late\.<\/strong> Video came in on Tuesday 9 February 2027 at 14:10\. The review was due Sunday 14 February 2027\./.test(v.html), 'a late review is not marked late');
v = screen('staff');
expect(/<h2>To Decide<\/h2><p>No reviews are waiting for an outcome\.<\/p><h2>With The Subject Advisor<\/h2>/.test(v.html) && /Lerato Khumalo/.test(v.html) && /<h2>Decided<\/h2><p>No outcomes yet\.<\/p>/.test(v.html), `staff's lists: ${text(v.html).slice(0, 300)}`);
for (const who of ['learner', 'parent', 'tutor', U.slice(5)]) {
  v = screen(who);
  expect(/^DIED You are not allowed to open this screen\./.test(v.html), `${who} opened Demo Reviews`);
}
// the review form: the owner's five questions, five levels each, the recommendation and the comment
v = screen('advisor', APP);
expect(/<h1>Lerato Khumalo, application 101<\/h1>/.test(v.html) && /<video controls preload="metadata"[^>]* src="\/wp-admin\/admin-post\.php\?action=sxp_demo_video&amp;id=101&amp;_wpnonce=[a-f0-9]{32}"><\/video>/.test(v.html) && /Review due Sunday 14 February 2027\./.test(v.html), `the review screen's top: ${text(v.html).slice(0, 260)}`);
expect((v.html.match(/<input type="radio" name="rating_\d" value="[1-5]"/g) || []).length === 25 && (v.html.match(/<textarea class="large-text" rows="3" id="sxp-note-\d" name="note_\d">/g) || []).length === 5 && (v.html.match(/<input type="radio" name="rec" value="[0-2]"/g) || []).length === 3, 'the form does not hold five ratings of five levels, five observations and three recommendations');
expect(/<h3>1\. Teaching Methodology<\/h3><p><strong>What device\(s\) does the tutor use to deliver the lesson\?<\/strong><br>Although not all subjects require a digital pen/.test(v.html) && /value="5"> 5\. iPad with digital pen \(very smooth, clear, and natural writing\)<\/label>/.test(v.html) && /<h3>5\. Overall Professional Judgement<\/h3>/.test(v.html) && /value="1"> 1\. Not suitable for the programme<\/label>/.test(v.html), 'the form\'s words are not the owner\'s');
expect(/The applicant is told the final outcome only, never the ratings or the comments\./.test(v.html) && />Save Draft<\/button> <button class="button button-primary" type="submit" name="submit_review" value="1">Submit Review<\/button>/.test(v.html), 'the form\'s foot');
// a draft, then a submit with a part missing, then the whole review
const REVIEW = { rating_0: 4, note_0: 'Laptop with a writing pad. The writing was clear.', rating_1: 4, note_1: 'Clear and confident.', rating_2: 5, note_2: 'Accurate.', rating_3: 4, note_3: 'She checked that the learner followed.', rating_4: 4, note_4: 'Suitable.', rec: 0, comment: 'A confident first lesson. I recommend her.' };
v = adminPost('sxp_demo_review', 'advisor', { rating_0: 4, note_0: 'Laptop with a writing pad.', save_draft: 1 });
expect(/sxp_did=draft/.test(sentTo(v)) && !rec(v).review && JSON.parse(rec(v).review_draft).ratings.join() === '4,0,0,0,0', `a draft: ${sentTo(v)} ${rec(v).review_draft}`);
v = screen('advisor', APP, ['get=sxp_did:draft']);
expect(/<div class="notice notice-success"><p>Draft saved\.<\/p><\/div>/.test(v.html) && /name="rating_0" value="4" checked='checked'|name="rating_0" value="4" checked="checked"|name="rating_0" value="4" checked/.test(v.html) && />Laptop with a writing pad\.<\/textarea>/.test(v.html), 'the draft is not shown back in the form');
const { note_3, ...short } = REVIEW;
v = adminPost('sxp_demo_review', 'advisor', { ...short, submit_review: 1 });
expect(/sxp_did=missing/.test(sentTo(v)) && !rec(v).review && JSON.parse(rec(v).review_draft).comment === REVIEW.comment && v.site.mail.length === 3, `a review with a part missing: ${sentTo(v)}`);
v = adminPost('sxp_demo_review', 'tutor', { ...REVIEW, submit_review: 1 });
expect(/^DIED You are not allowed to review this video\./.test(v.html) && !rec(v).review, 'a tutor submitted a review');
v = adminPost('sxp_demo_review', 'advisor', { ...REVIEW, submit_review: 1 });
r = rec(v);
let review = JSON.parse(r.review || 'null');
expect(/sxp_did=reviewed/.test(sentTo(v)) && review && review.ratings.join() === '4,4,5,4,4' && review.rec === 0 && review.by === ADVISOR && review.name === 'Palesa Khumalo' && review.at === sast(new Date(2027, 1, 9, 14, 10)) && !r.review_draft, `the review as saved: ${r.review}`);
m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === 4 && m.to.join() === 'admin@example.com' && m.subject === 'Demo video reviewed: Lerato Khumalo, 21 out of 25' && /Recommendation: Recommend candidate/.test(m.message) && /A director records the final outcome here:/.test(m.message), `the note about the review: ${m.subject}`);
v = adminPost('sxp_demo_review', 'advisor', { ...REVIEW, rating_0: 1, submit_review: 1 });
expect(JSON.parse(rec(v).review).ratings[0] === 4 && v.site.mail.length === 4, 'a submitted review was changed');
// the applicant sees that it was reviewed, and nothing of the review
v = home(U, [], '2027-02-10T09:00');
st = stages(v.html);
expect(st[3] === 'done+ Demo Video Reviewed: Yesterday at 14:10' || st[3] === 'done+ Demo Video Reviewed: Tuesday 9 February at 14:10', `the reviewed stage: ${st[3]}`);
expect(st[4] === 'now Final Outcome: We will email you as soon as the outcome is decided.' && !/21|out of 25|Recommend|writing pad|confident/i.test(text(part(v.html, '<main', '</main>'))), `the applicant can read the review: ${st[4]}`);
// the Subject Advisor reads their review back, and has no outcome to record
v = screen('advisor', APP);
expect(/<h2>21 Out Of 25<\/h2>/.test(v.html) && /Reviewed by Palesa Khumalo on Tuesday 9 February 2027 at 14:10\./.test(v.html) && /<strong>5 out of 5\.<\/strong> Fully accurate, clearly explained, and shows strong subject knowledge<br>Accurate\./.test(v.html) && /<h2>Final Outcome<\/h2><p>A director records the final outcome\.<\/p>/.test(v.html) && !/name="outcome"/.test(v.html), `the submitted review, for the Subject Advisor: ${text(part(v.html, 'Out Of 25', '</div>')).slice(0, 300)}`);
v = adminPost('sxp_demo_outcome', 'advisor', { outcome: 'approved' });
expect(/^DIED Only a director records the final outcome\./.test(v.html) && !rec(v).outcome, 'a Subject Advisor recorded the outcome');
// while nobody is ticked as a director, every administrator is one
v = screen('staff', APP);
expect((v.html.match(/<input type="radio" name="outcome" value="(approved|not_approved|resubmit)"/g) || []).length === 3 && />Record Outcome<\/button>/.test(v.html) && /No tutor agreement is uploaded yet \(Registrations, Settings\)/.test(v.html), 'an administrator has no outcome to record while no director is ticked');
v = adminPost('sxp_demo_outcome', 'staff', {});
expect(/sxp_did=choose/.test(sentTo(v)) && !rec(v).outcome, 'an outcome was recorded with none chosen');
v = adminPost('sxp_demo_outcome', 'staff', { outcome: 'hired' });
expect(!rec(v).outcome, 'a made-up outcome was recorded');

// ---------- Resubmit Video ----------
v = adminPost('sxp_demo_outcome', 'staff', { outcome: 'resubmit' });
r = rec(v);
expect(/sxp_did=outcome/.test(sentTo(v)) && r.outcome === 'resubmit' && Number(r.outcome_by) === 1 && Number(r.outcome_at) === sast(new Date(2027, 1, 9, 14, 10)), `the outcome as saved: ${r.outcome} by ${r.outcome_by}`);
m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'lerato@example.com' && m.subject === 'Please upload a new demo video: Gr. 10/11 CAPS Life Sciences Tutor' && /We would like to see another demo lesson before we decide\./.test(m.message) && !/21|25|Recommend|writing pad|Palesa/.test(m.message), `the email asking for a new video: ${m.subject} | ${m.message}`);
v = home(U, [], '2027-02-10T09:00');
st = stages(v.html);
expect(st.slice(2).join(' | ') === 'now Demo Video Submitted: We asked for a new video on Tuesday 9 February at 14:10. | todo Demo Video Reviewed | todo Final Outcome | todo Tutor Agreement Signed | todo Dashboard Unlocked', `after Resubmit Video: ${st.slice(2).join(' | ')}`);
expect(/^Awaiting Your Action Upload A New Demo Video We would like to see another demo lesson before we decide\. Record it and upload it here\. Upload Video/.test(action(v.html)) && /id="video-sheet"/.test(v.html), `the action card after Resubmit Video: ${action(v.html)}`);
v = screen('staff', APP);
expect(/A new demo video was asked for on Tuesday 9 February 2027 at 14:10\. The review opens again when it comes in\./.test(v.html) && !/<video/.test(v.html), 'the review screen while a new video is awaited');
const VIDEO2 = Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from('ftypqt  '), crypto.randomBytes(1100)]);
a = upload(VIDEO2, 'second.mov');
expect(a && a.ok === true, `the second video: ${JSON.stringify(a)}`);
v = home(U, [], '2027-02-10T09:00');
r = rec(v);
kept = JSON.parse(r.video);
expect(kept.ext === 'mov' && kept.type === 'video/quicktime' && kept.size === VIDEO2.length && !r.review && !r.outcome && !r.outcome_at && JSON.parse(r.earlier).length === 1 && JSON.parse(r.earlier)[0].outcome === 'resubmit' && JSON.parse(r.earlier)[0].review.ratings.join() === '4,4,5,4,4', `after the second video: ${JSON.stringify({ video: r.video, review: r.review, outcome: r.outcome, earlier: r.earlier })}`);
expect(fs.readdirSync(path.join(uploads(v), 'sxp-videos')).join() === kept.dir && !fs.existsSync(dir), 'the first video is still on the disk');
expect(stages(v.html)[3] === 'now Demo Video Reviewed: The Life Sciences Subject Advisor reviews your video within 5 days.', `the stages after the second video: ${stages(v.html).slice(2).join(' | ')}`);
m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'advisor@example.com' || /palesa/.test(m.to.join()), `the second video's note went to ${m.to.join()}`);
expect(m.subject === 'Demo video to review: Lerato Khumalo, Gr. 10/11 CAPS Life Sciences Tutor' && !/No Subject Advisor is set/.test(m.message), `the note to the Subject Advisor: ${m.subject}`);
v = play('staff');
expect(v.raw.equals(VIDEO2), 'the video that plays is not the second one');

// ---------- Not Approved ----------
adminPost('sxp_demo_review', 'advisor', { ...REVIEW, rating_4: 2, rec: 2, submit_review: 1 });
v = adminPost('sxp_demo_outcome', 'staff', { outcome: 'not_approved' });
m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'lerato@example.com' && m.subject === 'Your application: Gr. 10/11 CAPS Life Sciences Tutor' && /Your application was not approved this time\./.test(m.message) && !/19|25|recommend/i.test(m.message), `the email for Not Approved: ${m.subject} | ${m.message}`);
v = home(U, [], '2027-02-10T09:00');
st = stages(v.html);
expect(st.length === 5 && st[4] === 'done+ Final Outcome: Not approved on Tuesday 9 February at 14:10' && action(v.html) === 'Awaiting Your Action Your application was not approved this time. Thank you for applying to ScienceXperts eTutoring.' && !/id="video-sheet"|id="sign-sheet"/.test(v.html), `Not Approved: ${st.join(' | ')} | ${action(v.html)}`);
a = answer(post('start', { name: 'more.mp4', size: 2500 }));
expect(a && a.ok === false, 'a video was taken after Not Approved');
v = adminPost('sxp_demo_outcome', 'staff', { outcome: 'approved' });
expect(rec(v).outcome === 'not_approved', 'a recorded outcome was changed');
v = screen('staff');
expect(/<h2>Decided<\/h2><table/.test(v.html) && /Not Approved on Tuesday 9 February 2027 at 14:10, by Site Owner\./.test(v.html), `the Decided list: ${text(part(v.html, '<h2>Decided</h2>', '</div>')).slice(0, 200)}`);

// ---------- Approved, the agreement, and the tutor's dashboard ----------
// The agreement is a made-up sample, uploaded under Registrations, Settings (agreement-kit.js; its own stories are in
// agreement-cases.js). Here: the step on the applicant's page, signing it, and the tutor's dashboard after it.
const sample = kit.files(out);
const approvedSite = () => site();
begin('approved, with no agreement saved yet', approvedSite());
saveBox('shortlisted', ['user=staff'], APP, '2027-02-03T11:30');
upload();
adminPost('sxp_demo_review', 'staff', { ...REVIEW, submit_review: 1 });
// a director is ticked: from then on only a director records the outcome
v = visit('x', ['admin-page=sxp_demo_profile_box:user1', 'user=staff']);
expect(/name="sxp_director" value="1"> This person is a director<\/label>/.test(v.html) && /Only a director records the final outcome of a tutor application\. While nobody is ticked, every administrator can\./.test(v.html) && !/sxp_advisor_subjects/.test(v.html), 'an administrator\'s account does not offer the Director tick');
const twoAdmins = JSON.parse(fs.readFileSync(db, 'utf8'));
twoAdmins.users = twoAdmins.users || {};
twoAdmins.users[70] = { user_login: 'sizwe', user_email: 'sizwe@example.com', display_name: 'Sizwe Ndlovu', first_name: 'Sizwe', last_name: 'Ndlovu', roles: ['administrator'], registered: '2026-12-01 08:00:00' };
twoAdmins.usermeta[70] = { sxp_director: '1' };
fs.writeFileSync(db, JSON.stringify(twoAdmins));
v = screen('staff');
expect(/<h2>Waiting For A Director<\/h2><table/.test(v.html), 'an administrator who is not a director is offered To Decide');
v = screen('staff', APP);
expect(/<h2>Final Outcome<\/h2><p>A director records the final outcome\. Lerato Khumalo is then told the outcome only, not the ratings or the comments\.<\/p>/.test(v.html) && !/name="outcome"/.test(v.html), 'an administrator who is not a director has the outcome\'s buttons');
v = adminPost('sxp_demo_outcome', 'staff', { outcome: 'approved' });
expect(/^DIED Only a director records the final outcome\./.test(v.html) && !rec(v).outcome, 'an administrator who is not a director recorded the outcome');
v = screen('made70');
expect(/<h2>To Decide<\/h2><table/.test(v.html), 'the director is not offered To Decide');
v = adminPost('sxp_demo_outcome', 'made70', { outcome: 'approved' });
r = rec(v);
expect(r.outcome === 'approved' && Number(r.outcome_by) === 70, `the director's outcome: ${r.outcome} by ${r.outcome_by}`);
m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'lerato@example.com' && m.subject === 'Your application was approved: Gr. 10/11 CAPS Life Sciences Tutor' && /The next step is your tutor agreement\. Log in, read the agreement and sign it:\n\/log-in\/\?as=tutor/.test(m.message), `the email for Approved: ${m.subject} | ${m.message}`);
// approved, but no agreement to sign yet: the task is there, switched off, and nothing can be signed
v = home(U, [], '2027-02-10T09:00');
st = stages(v.html);
expect(st[4] === 'done+ Final Outcome: Approved on Tuesday 9 February at 14:10' && st[5] === 'now Tutor Agreement Signed: Waiting for you to sign.', `Approved: ${st.slice(4).join(' | ')}`);
expect(action(v.html) === 'Awaiting Your Action Sign Your Tutor Agreement Your application was approved. We are getting your agreement ready and will email you when it is here to sign. Open Agreement' && /<button class="btn" type="button" disabled>Open Agreement<\/button>/.test(v.html) && !/id="sign-sheet"/.test(v.html), `with no agreement saved: ${action(v.html)}`);
v = post('sign', { full_name: 'Lerato Khumalo' });
expect(!rec(v).signed_at, 'an agreement that is not there was signed');
v = screen('made70', APP);
expect(/<h2>Tutor Agreement<\/h2><p>No tutor agreement is uploaded yet\. Upload it under Registrations, Settings; the applicant can sign once it is there\.<\/p>/.test(v.html), 'staff are not told that no agreement is saved');

begin('approved, signed and made a tutor', approvedSite());
visit('x', kit.uploadArgs(sample));
saveBox('shortlisted', ['user=staff'], APP, '2027-02-03T11:30');
upload();
adminPost('sxp_demo_review', 'staff', { ...REVIEW, submit_review: 1 });
adminPost('sxp_demo_outcome', 'staff', { outcome: 'approved' });
v = home(U, [], '2027-02-10T09:00');
expect(action(v.html) === 'Awaiting Your Action Sign Your Tutor Agreement Your application was approved. Read the agreement and sign it to open your tutor dashboard. Open Agreement' && /<a class="btn" href="\/dashboard\/\?sheet=sign" data-do="sign">Open Agreement<\/a>/.test(v.html), `the action card with an agreement: ${action(v.html)}`);
let sign = part(v.html, '<div class="sheet team-sheet sheet-wide" id="sign-sheet"', '</form>');
expect(/id="sign-sheet" role="dialog" aria-modal="true" aria-labelledby="sign-title" hidden>/.test(sign) && /<div class="sheet-bg" id="team-bg" hidden>/.test(v.html), 'the agreement\'s sheet is open before it is asked for');
expect(/^Tutor Agreement ScienceXperts eTutoring, 2027 Read the agreement\. Then fill in your details and sign\./.test(text(sign)) && / Close Sign Agreement$/.test(text(sign)), `the agreement's sheet reads: ${text(sign)}`);
expect(/<div class="agree-read" id="s-read"[^>]*data-ag-read><\/div>/.test(sign) && /<input type="hidden" name="sxp_applicant" value="sign"><input type="hidden" name="code" value="[a-f0-9]{32}">/.test(sign), 'the sheet has no agreement to read, or its form carries no code');
// without JavaScript the link opens the sheet
v = home(U, ['get=sheet:sign']);
expect(/id="sign-sheet" role="dialog" aria-modal="true" aria-labelledby="sign-title">/.test(v.html) && /<div class="sheet-bg" id="team-bg">/.test(v.html), 'the agreement\'s sheet does not open from its link');
// one name is not a signature; neither is a form with the wrong code
const SIGNED = { ...kit.TUTOR, full_name: 'Lerato Khumalo', initials: 'LK', sig_tutor: kit.signature(1), sig_witness: kit.signature(2) };
v = post('sign', { ...SIGNED, full_name: 'Lerato' });
expect(!rec(v).signed_at && /id="sign-sheet"[^>]*aria-labelledby="sign-title">/.test(v.html) && /<div class="field bad" data-f="name"[^>]*>/.test(v.html) && /<small class="f-err">Type your first name and surname\.<\/small>/.test(v.html) && /name="full_name" value="Lerato"/.test(v.html), 'one name was taken as a signature, or the sheet did not come back with its line');
v = visit('dashboard', [U, 'post=sxp_applicant:sign', 'post=code:made-up', ...Object.entries(SIGNED).map(([k, x]) => `post=${k}:${x}`)]);
expect(!rec(v).signed_at, 'the agreement was signed with a made-up code');
v = visit('dashboard', ['user=learner', 'post=sxp_applicant:sign', `post=code:${md5('sxp_applicant_41')}`, ...Object.entries(SIGNED).map(([k, x]) => `post=${k}:${x}`)]);
expect(!rec(v).signed_at, 'a learner signed the agreement');
const mails = v.site.mail.length;
v = post('sign', { ...SIGNED, full_name: '  Lerato   Khumalo ' });
r = rec(v);
expect(sentTo(v) === '/dashboard/?did=signed' && r.signed_name === 'Lerato Khumalo' && Number(r.signed_at) === sast(new Date(2027, 1, 9, 14, 10)) && r.signed_file === 'Tutor agreement 2027.docx', `signed: ${sentTo(v)} ${r.signed_name} ${r.signed_at} ${r.signed_file}`);
m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === mails + 1 && m.to.join() === 'admin@example.com' && m.subject === 'Tutor agreement signed: Lerato Khumalo' && /signed the tutor agreement on Tuesday 9 February 2027 at 14:10\./.test(m.message) && /Open the tutor dashboard for them here:/.test(m.message), `the note about the signature: ${m.subject}`);
v = home(U, ['get=did:signed'], '2027-02-10T09:00');
st = stages(v.html);
expect(st[5] === 'done+ Tutor Agreement Signed: Tuesday 9 February at 14:10' && st[6] === 'now Dashboard Unlocked: We are setting up your tutor dashboard and will email you when it is open.' && action(v.html) === 'Awaiting Your Action You are all caught up.' && /data-said="Your tutor agreement is signed\."/.test(v.html) && !/id="sign-sheet"/.test(v.html), `after signing: ${st.slice(5).join(' | ')} | ${action(v.html)}`);
v = post('sign', { ...SIGNED, full_name: 'Someone Else' });
expect(rec(v).signed_name === 'Lerato Khumalo', 'the agreement was signed a second time');
// staff open the tutor's dashboard: the account becomes a tutor's, and the applicant's page is theirs no more
v = screen('staff', APP);
expect(/<h2>Tutor Agreement<\/h2><p>Signed as Lerato Khumalo on Tuesday 9 February 2027 at 14:10\.<\/p>/.test(v.html) && />Open The Tutor Dashboard<\/button>/.test(v.html), 'staff are not offered Open The Tutor Dashboard');
v = adminPost('sxp_demo_tutor', 'advisor');
expect(/^DIED/.test(v.html) && !rec(v).tutor_at, 'a Subject Advisor opened the tutor\'s dashboard');
v = adminPost('sxp_demo_tutor', 'staff');
r = rec(v);
made = v.site.users[applicantId];
expect(/sxp_did=tutor/.test(sentTo(v)) && Number(r.tutor_at) === sast(new Date(2027, 1, 9, 14, 10)) && made.roles.join() === 'tutor_instructor' && v.site.usermeta[applicantId]._tutor_instructor_status === 'approved' && Number(v.site.usermeta[applicantId]._is_tutor_instructor) > 0, `made a tutor: ${JSON.stringify(made.roles)} ${JSON.stringify(v.site.usermeta[applicantId])}`);
m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'lerato@example.com' && m.subject === 'Your tutor dashboard is open' && /Welcome to the ScienceXperts eTutoring team\. Your tutor dashboard is open\./.test(m.message), `the welcome email: ${m.subject}`);
v = adminPost('sxp_demo_tutor', 'staff');
expect(v.site.mail.filter(x => x.subject === 'Your tutor dashboard is open').length === 1, 'the tutor was welcomed twice');
v = home(U);
expect(/data-role="team"/.test(v.html) && !/Your Application/.test(v.html), 'the new tutor still gets the applicant\'s page');
v = visit('x', [`admin-page=sxp_application_box:${APP}`, 'user=staff']);
expect(/<th scope="row">Tutor Agreement<\/th><td>Signed as Lerato Khumalo on Tuesday 9 February 2027 at 14:10\. The tutor dashboard was opened on Tuesday 9 February 2027 at 14:10\.<\/td>/.test(v.html) && /Approved on Tuesday 9 February 2027 at 14:10\. <a href="\/wp-admin\/admin\.php\?page=sxp-demo-reviews&amp;id=101">Open in Demo Reviews<\/a>/.test(v.html), `the application's rows at the end: ${text(part(v.html, 'Shortlisted</th>', '</table>')).slice(0, 400)}`);

// ---------- deleting an application deletes its video ----------
begin('deleting an application', site());
saveBox('shortlisted', ['user=staff'], APP, '2027-02-03T11:30');
upload();
v = home(U);
const gone = path.join(uploads(v), 'sxp-videos', JSON.parse(rec(v).video).dir);
expect(fs.existsSync(gone), 'the video is not on the disk before the application is deleted');
visit('x', [`cron=before_delete_post:${APP}`, 'user=staff']);
expect(!fs.existsSync(gone), 'the video stayed on the disk after its application was deleted');

// ---------- nothing private leaves in an email ----------
story = 'every email';
for (let n = 1; n <= stories; n++) {
  const s = JSON.parse(fs.readFileSync(path.join(out, `site-${n}.json`), 'utf8'));
  for (const mail of s.mail) {
    if (/\.bin\b|sxp-videos|sxp_file_key/.test(mail.message)) errors.push(`site ${n}: an email points at a locked file ("${mail.subject}")`);
    if (mail.to.join() === 'lerato@example.com' && /out of 25|Observations|Recommend/.test(mail.message)) errors.push(`site ${n}: the applicant was emailed part of the review ("${mail.subject}")`);
  }
}

// ---------- Not Shortlisted: the applicant is told, once, when the box is ticked ----------
begin('not shortlisted', site());
const DECLINE = 'Your application: Gr. 10/11 CAPS Life Sciences Tutor';
const declines = x => x.site.mail.filter(mail => mail.subject === DECLINE);
const alike = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
v = visit('x', [`admin-page=sxp_application_box:${APP}`, 'user=staff']);
expect(/<label><input type="checkbox" name="sxp_application_tell" value="1" checked> Email the applicant when I choose Not Shortlisted<\/label>/.test(v.html), 'the box has no tick to email the applicant');
v = saveBox('not_shortlisted', ['user=staff']);
alike([rec(v).status, declines(v).length, rec(v).not_told || ''], ['not_shortlisted', 0, ''], 'without the tick');
v = saveBox('not_shortlisted', ['user=learner', 'post=sxp_application_tell:1']);
alike(declines(v).length, 0, 'a learner cannot send it');
v = saveBox('received', ['user=staff', 'post=sxp_application_tell:1']);
alike(declines(v).length, 0, 'the tick with another status');
v = saveBox('not_shortlisted', ['user=staff', 'post=sxp_application_tell:1'], APP, '2027-02-04T10:00');
alike([rec(v).status, declines(v).map(mail => mail.to.join())], ['not_shortlisted', ['lerato@example.com']], 'with the tick');
for (const line of ['Hello Lerato,', 'Thank you for applying for the position of Gr. 10/11 CAPS Life Sciences Tutor at ScienceXperts eTutoring.', 'Your application was not shortlisted this time. You are welcome to apply again when a position opens:', '/join-our-team/', 'If you have a question, WhatsApp us on ']) expect((declines(v)[0] || { message: '' }).message.includes(line), `the email does not say "${line}"`);
expect(/^\d{9,}$/.test(String(rec(v).not_told)), 'that the applicant was told is not noted');
v = saveBox('not_shortlisted', ['user=staff', 'post=sxp_application_tell:1']);
alike([declines(v).length, Object.keys(v.site.users || {}).filter(id => v.site.users[id].user_email === 'lerato@example.com').length], [1, 0], 'a second time');
v = visit('x', [`admin-page=sxp_application_box:${APP}`, 'user=staff']);
expect(/The applicant was emailed that they were not shortlisted on Thursday 4 February 2027 at 10:00\./.test(v.html) && !/name="sxp_application_tell"/.test(v.html), 'the box does not say the applicant was told');

console.log(`applicant cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
