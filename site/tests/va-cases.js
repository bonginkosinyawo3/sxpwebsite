// Who the office is (owner, 23 Dec), checked with the WordPress stand-in (shim.php). No browser is needed.
// "The main administrators are just us two directors, admin as in virtual assistants, finance admin are that
// subset and they should have their own dashboard." A director is an administrator. A VA has the role Virtual
// Assistant; a Payments VA is a VA with Payments ticked by a director (the plugin's inc/va.php). This plays who is
// who and what each may reach: the two rights, the Home of each (what waits, the shortcuts, the menu), the pages a
// VA is kept off, the screens and files of WP Admin each may open, what a VA reads on a registration and on an
// application, the Payments tick and who may tick it, and that a site with no VA stays as it was.
// Usage: node site/tests/va-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockResources, sast, VIDEO_KEPT } = require('./dash-data.js');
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
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: ${JSON.stringify(got)}`);
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const died = v => (v.html.match(/^DIED (.*)$/m) || [])[1] || '';
// vas=on: the site has its two VAs, whoever asks
const ask = (who, ...asks) => { const m = visit('x', ['vas=on', ...(who ? [`user=${who}`] : []), ...asks.map(a => `ask=${a}`)]).html.match(/^JSON (.*)$/m); return m ? JSON.parse(m[1]) : null; };
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const foot = html => [...part(html, '<div class="side-foot">', '</div>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const heads = html => [...part(html, '<div', '</main>').matchAll(/<section class="sec"><div class="sec-head"><h2>([^<]*?)(?: <span class="tk-n">\d+<\/span>)?<\/h2>/g)].map(m => un(m[1]));
const section = (html, title) => { const all = html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]); return all.find(s => (s.includes(`<h2>${title}</h2>`) || s.includes(`<h2>${title} <span class="tk-n">`))) || ''; };
// a row of a waiting list: its count, heading, line and button
const waits = sec => [...sec.matchAll(/<li class="as-row(?: no-ic)?">(?:<div class="ic n">(\d+)<\/div>|<div class="ic"[^>]*>[^<]*<\/div>)?<div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="([^"]*)" href="([^"]*)">([^<]*)<\/a><\/div><\/li>/g)].map(m => `${m[1] || '-'} | ${un(m[2])} | ${un(m[3])} | ${m[6]} [${m[4]}] ${un(m[5])}`);
const shortcuts = html => [...section(html, 'Shortcuts').matchAll(/<a class="btn btn-ghost" href="([^"]*)">([^<]*)<\/a>/g)].map(m => un(m[2]));

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, LEARNER = 21, PARENT = 41, VA = 61, PVA = 62;
const T = (d, h, mi = 0) => sast(new Date(2027, 1, d, h, mi));
const record = (X, id, type, fields, more = {}) => { X.site.posts[id] = { type, status: 'private', title: `${type} ${id}`, ...more }; X.site.meta[id] = Object.fromEntries(Object.entries(fields).map(([k, x]) => ['_sxp_' + k, x])); };
const logged = (X, id, who, name, month, log) => { X.site.posts[id] = { type: 'sxp_task_log', status: 'publish', title: `${name}, ${month}`, author: who }; X.site.meta[id] = { _sxp_log_key: `${who}-${month}`, _sxp_log_month: month, _sxp_log: { kind: 'tutor', next: 2, changed: 0, rates: null, signed: name, lines: [{ id: 1, date: `${month}-12`, cat: 'Lesson', what: 'Lesson', n: 1.5, own: 0, link: '', file: null, at: 0, edited: 0 }], decisions: [], ...log } }; };

// The mock's two courses and a busy office: two proofs to check, a new application, a signed agreement, a task log
// to approve, a payment that failed, and a lesson with no Teams link.
function office(more = () => {}) {
  const M = siteFromMock();
  addMockResources(M);
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' };
  M.site.options.sxp_log_first = '2027-01';
  record(M, 701, 'sxp_registration', { status: 'proof_uploaded', learner_first: 'Ayanda', learner_last: 'Zulu', learner_email: 'ayanda@example.com', parent_name: 'Thandi Zulu', parent_email: 'thandi@example.com', year: '2027', method: 'eft', code: 'REG-4821', reference: 'PSK-REF-1', amount: '12500', paid_at: '2027-02-06 10:00' }, { at: T(6, 10), title: 'Ayanda Zulu' });
  record(M, 702, 'sxp_registration', { status: 'proof_uploaded', learner_first: 'Bongani', learner_last: 'Dube', learner_email: 'bongani@example.com', year: '2027', method: 'eft' }, { at: T(8, 10), title: 'Bongani Dube' });
  record(M, 711, 'sxp_application', { status: 'received', full_name: 'Dineo Radebe', job_title: 'Gr. 11 CAPS Mathematics Tutor', personal_email: 'dineo@example.com' }, { at: T(9, 8) });
  record(M, 713, 'sxp_application', { status: 'shortlisted', outcome: 'approved', signed_at: String(T(8, 9)), signed_name: 'Nandi Mthembu', full_name: 'Nandi Mthembu', job_title: 'Gr. 11 CAPS Life Sciences Tutor' });
  logged(M, 721, TUTOR, 'Sipho Mokoena', '2027-01', { submitted: T(1, 18) });
  record(M, 731, 'sxp_sub', { state: 'running', learner: String(LEARNER), holder: '41', ended: '', cancelled: '', year: '2027', curric: 'caps', grade: '11', subjects: 'Life Sciences|Mathematics', price: '500', day: '7', next: '2027-02-07', paid_until: '2027-02-06' });
  record(M, 732, 'sxp_payment', { status: 'failed', sub: '731', kind: 'month', what: 'February 2027', period: '2027-02-07', due: '2027-02-07', cents: '50000', fee: '', tries: '1', last_try: String(T(7, 6)), open: '' });
  more(M);
  return M;
}

// ---------- who is who ----------
let M = office();
begin('who is who', M.site);
const ALL = [STAFF, VA, PVA, TUTOR, ADVISOR, LEARNER, PARENT, 0];
let a = ask('', ...ALL.map(id => `sxp_is_va:${id}`));
same(a, [false, true, true, false, false, false, false, false], 'who is a VA');
a = ask('', ...ALL.map(id => `sxp_is_payments_va:${id}`));
same(a, [false, false, true, false, false, false, false, false], 'who is a Payments VA');
a = ask('', ...ALL.map(id => `sxp_may_office:${id}`));
same(a, [true, true, true, false, false, false, false, false], 'who may do the office\'s work');
a = ask('', ...ALL.map(id => `sxp_may_payments:${id}`));
same(a, [true, false, true, false, false, false, false, false], 'who may do the money\'s work');
a = ask('', ...ALL.map(id => `sxp_is_team:${id}`));
same(a, [true, true, true, true, true, false, false, false], 'who is one of the team');
a = ask('', `sxp_team_title:${STAFF}`, `sxp_team_title:${VA}`, `sxp_team_title:${PVA}`);
same(a, ['Director', 'Virtual Assistant', 'Payments Virtual Assistant'], 'what each is called');
// a VA is not a tutor, a Subject Advisor, a director, or anyone's learner; and has no task log of their own
a = ask('', `sxp_is_tutor:${VA}`, `sxp_is_advisor:${VA}`, `sxp_is_director:${VA}`, `sxp_is_director:${PVA}`, `sxp_log_kind:${VA}`, `sxp_log_kind:${PVA}`, `sxp_planner_group:${VA}`, `sxp_planner_may_add:${VA}`);
same(a, [false, false, false, false, '', '', 'admins', true], 'what a VA is not, and their group in the planner');
// every course is theirs to look at and to join; none is theirs to change in Tutor LMS
const MA = M.ids['Mathematics'], LS = M.ids['Life Sciences'];
a = ask('', `sxp_team_course_ids:${VA}`, `sxp_team_course_ids:${PVA}`, `sxp_team_may_edit:${VA},${MA}`, `sxp_team_may_edit:${PVA},${LS}`, `sxp_resource_reach:${VA}`, `sxp_va_ids`, 'sxp_va_ids:true');
same(a, [[MA, LS], [MA, LS], false, false, 'all', [VA, PVA], [PVA]], 'a VA\'s courses, and the VAs');
// the planner's people include the VAs
a = ask('', 'sxp_planner_people');
expect(a && a[0] && a[0][VA] === 'Zanele Dube' && a[0][PVA] === 'Busisiwe Radebe', `the planner's people: ${JSON.stringify(a)}`);
// whose task logs each may see: a director and a Payments VA everyone's, a VA nobody's
a = ask('', `sxp_log_may_see:${STAFF},${TUTOR}`, `sxp_log_may_see:${PVA},${TUTOR}`, `sxp_log_may_see:${VA},${TUTOR}`, `sxp_log_may_see:${VA},${VA}`, `sxp_log_may_see:${TUTOR},${TUTOR}`);
same(a, [true, true, false, false, true], 'whose task logs each may see');

// ---------- a VA's Home ----------
begin('a VA\'s Home', M.site);
let v = visit('dashboard', ['user=va']);
expect(/Zanele/.test(text(v.html)) && text(v.html).includes('Virtual Assistant') && !text(v.html).includes('Payments Virtual Assistant'), 'the greeting and what a VA is called');
same(menu(v.html), 'home,reviews,atp,planner,courses,live,timetable,announcements,resources', 'a VA\'s menu');
expect(!/tutorlms/.test(foot(v.html)), `a VA is offered Tutor LMS: ${foot(v.html)}`);
same(waits(section(v.html, 'Awaiting Your Action')), [
  '1 | New Tutor Application | Read it, then choose Shortlisted or Not Shortlisted. | Open Applications [btn] /wp-admin/edit.php?post_type=sxp_application',
  '1 | Tutor Dashboard To Open | Nandi Mthembu has signed the tutor agreement. | Open Demo Reviews [btn] /demo-reviews/?id=713',
  '2 | Registered With No Package | Each family is reminded twice by email. A call or a WhatsApp may help. | Open The List [btn btn-ghost] /wp-admin/edit.php?post_type=sxp_registration&sxp_mark=no_package',
], 'what waits for a VA: the office\'s rows, none of the money\'s');
expect(!/Proofs? Of Payment|Task Log|Package Payment|Waiting For The|Set-Up To Finish/.test(text(part(v.html, '<main', '</main>'))), 'a VA is shown the money\'s rows, a director\'s list or the set-up');
same(shortcuts(v.html), ['Post Announcement', 'Add Resource', 'Edit Timetable', 'Demo Reviews', 'Registrations', 'Tutor Applications'], 'a VA\'s shortcuts');
expect(/<h2>Upcoming Live Lessons<\/h2><a href="\/live-lessons\/">View All<\/a>/.test(v.html), 'a VA\'s Upcoming Live Lessons with View All');
same(waits(section(v.html, 'My Courses')).length + [...section(v.html, 'My Courses').matchAll(/<li class="as-row">/g)].length > 0, true, 'a VA\'s courses');
expect(!/Edit In Tutor LMS/.test(v.html), 'a VA is offered Edit In Tutor LMS');

// ---------- a Payments VA's Home ----------
begin('a Payments VA\'s Home', M.site);
v = visit('dashboard', ['user=pva']);
expect(text(v.html).includes('Payments Virtual Assistant'), 'what a Payments VA is called');
same(menu(v.html), 'home,reviews,payments,tasklog,atp,planner,courses,live,timetable,announcements,resources', 'a Payments VA\'s menu');
expect(/<a data-key="tasklog"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Task Logs<\/a>/.test(v.html), 'Task Logs in a Payments VA\'s menu');
a = waits(section(v.html, 'Awaiting Your Action')).map(x => x.split(' | ')[1]);
same(a, ['Proofs Of Payment To Check', 'New Tutor Application', 'Tutor Dashboard To Open', 'Task Log To Approve', 'Package Payment Failed', 'Registered With No Package'], 'what waits for a Payments VA: both kinds of rows');
expect(!/Waiting For The|Set-Up To Finish/.test(text(part(v.html, '<main', '</main>'))), 'a Payments VA is shown a director\'s list or the set-up');
a = shortcuts(v.html);
expect(a.includes('Task Logs') && a.includes('Registrations') && !a.includes('Settings') && !a.includes('WP Admin') && !a.includes('Go To Tutor LMS') && !a.includes('Overview'), `a Payments VA's shortcuts: ${JSON.stringify(a)}`);

// ---------- a director's Home, with VAs and without ----------
begin('a director\'s Home', M.site);
v = visit('dashboard', ['user=staff', 'vas=on', 'key=test']);
a = waits(section(v.html, 'Waiting For The VAs'));
same(a.map(x => x.split(' | ')[1]), ['Proofs Of Payment To Check', 'New Tutor Application', 'Tutor Dashboard To Open', 'Task Log To Approve', 'Package Payment Failed', 'Registered With No Package'], 'what waits for the VAs');
expect(a.every(x => / \[btn btn-ghost\] /.test(x)), `a VA's row has a quiet button on a director's Home: ${JSON.stringify(a)}`);
expect(/then choose Confirm(?:ed by Staff| Payment)\. Waiting for 3 days\. \|/.test(a[0]) && /New today\. \|/.test(a[1]) && /Waiting since yesterday\. \|/.test(a[2]) && /Waiting for 2 days\. \|/.test(a[4]), `how long each has waited: ${JSON.stringify(a)}`);
expect(!/<h2>Waiting For The Office(?: <span class="tk-n">\d+<\/span>)?<\/h2>/.test(v.html), 'Waiting For The Office beside Waiting For The VAs');
expect(/<h2>Awaiting Your Action(?: <span class="tk-n">\d+<\/span>)?<\/h2>/.test(v.html) && v.html.indexOf('<h2>Awaiting Your Action') < v.html.indexOf('<h2>Waiting For The VAs'), 'a director\'s own list comes first');
a = shortcuts(v.html);
expect(a[0] === 'Go To Tutor LMS' && a.includes('Settings') && a[a.length - 1] === 'WP Admin', `a director's shortcuts: ${JSON.stringify(a)}`);
// with no Payments VA, the money's rows are a director's own
visit('x', ['vas=on', 'user=staff', `ask=delete_user_meta:${PVA},sxp_va_payments`]);
v = visit('dashboard', ['user=staff', 'vas=on', 'key=test']);
same(waits(section(v.html, 'Waiting For The VAs')).map(x => x.split(' | ')[1]), ['New Tutor Application', 'Tutor Dashboard To Open', 'Registered With No Package'], 'with no Payments VA, the VAs have the office\'s rows');
a = waits(section(v.html, 'Awaiting Your Action'));
same(a.map(x => x.split(' | ')[1]), ['Proofs Of Payment To Check', 'Task Log To Approve', 'Package Payment Failed'], 'with no Payments VA, the money\'s rows are a director\'s own');
expect(/ \[btn\] /.test(a[0]) && /Waiting for 3 days\./.test(a[0]), `a director's own row keeps its button: ${a[0]}`);
// with no VA at all the list is the office's, as before 23 Dec
v = visit('dashboard', ['user=staff', 'key=test']);
expect(/<h2>Waiting For The Office(?: <span class="tk-n">\d+<\/span>)?<\/h2>/.test(v.html) && !/Waiting For The VAs/.test(v.html), 'with no VA, the list is the office\'s');
same(waits(section(v.html, 'Waiting For The Office')).length, 6, 'the office\'s rows with no VA');

// ---------- the pages a VA is kept off, and the ones they read ----------
begin('a VA\'s pages', M.site);
v = visit('task-log', ['user=va']);
expect(sentTo(v) !== '' && !/task-log/.test(sentTo(v)), `a VA opens Task Log: ${sentTo(v) || text(v.html).slice(0, 80)}`);
v = visit('task-log', ['user=pva']);
expect(sentTo(v) === '' && /Sipho Mokoena/.test(text(v.html)), 'a Payments VA does not get everyone\'s task logs');
// a VA cannot approve a month: the form is refused, and the month still waits
v = visit('task-log', ['user=va', `get=who:${TUTOR}`, 'get=month:2027-01', 'post=sxp_log:decide', 'post=what:approved', `post=code:${md5('sxp_log_' + VA)}`]);
same((site().meta[721]._sxp_log.decisions || []).length, 0, 'a VA approved a task log');
for (const [slug, who, re] of [['demo-reviews', 'va', /Demo Reviews/], ['planner', 'va', /Add Event/], ['live-lessons', 'va', /Live Lessons/], ['my-courses', 'va', /CAPS Grade 11 Mathematics/], ['timetable', 'va', /Edit Timetable/], ['announcements', 'va', /Post Announcement/], ['resources', 'pva', /Add Resource/], ['help', 'va', /Where do I change the timetable or a Teams link\?/]]) {
  v = visit(slug, [`user=${who}`]);
  expect(sentTo(v) === '' && re.test(text(v.html)), `${slug} for a ${who}: ${sentTo(v) || text(v.html).slice(0, 120)}`);
}
// Help: a VA has the office's questions, a Payments VA the money's too, and only a director how to make a VA
const asked = who => [...visit('help', [`user=${who}`, ...(who === 'staff' ? ['vas=on'] : [])]).html.matchAll(/<summary><span>([^<]*)<\/span>/g)].map(m => un(m[1]));
a = asked('va');
expect(a.includes('Where do I post an announcement?') && !a.some(q => /Proof of Payment|task log|refund|VA\?|totals/i.test(q)), `a VA's Help: ${JSON.stringify(a)}`);
a = asked('pva');
expect(a.includes('Where do I check a Proof of Payment?') && a.includes('How do I approve a task log?') && !a.some(q => /make someone a VA|totals/.test(q)), `a Payments VA's Help: ${JSON.stringify(a)}`);
a = asked('staff');
expect(a.includes('How do I make someone a VA?') && a.includes('How do I approve a task log?'), `a director's Help: ${JSON.stringify(a)}`);

// ---------- demo reviews: a VA reads, and decides nothing ----------
M = office(X => {
  record(X, 741, 'sxp_application', { status: 'shortlisted', full_name: 'Lerato Khoza', job_title: 'Gr. 11 CAPS Life Sciences Tutor', subject: 'Life Sciences', user: '0', video_at: String(T(5, 9)), video: VIDEO_KEPT, review: JSON.stringify({ ratings: [4, 4, 4, 4, 4], notes: ['a', 'b', 'c', 'd', 'e'], rec: 0, comment: 'Good.', by: ADVISOR, name: 'Palesa Khumalo', at: T(7, 9) }) });
  record(X, 742, 'sxp_application', { status: 'shortlisted', full_name: 'Musa Ndlovu', job_title: 'Gr. 11 CAPS Life Sciences Tutor', subject: 'Life Sciences', user: '0', video_at: String(T(8, 9)), video: VIDEO_KEPT });
});
begin('demo reviews for a VA', M.site);
v = visit('demo-reviews', ['user=va']);
expect(/Lerato Khoza/.test(text(v.html)) && /Musa Ndlovu/.test(text(v.html)), `a VA's list of reviews: ${text(part(v.html, '<main', '</main>')).slice(0, 300)}`);
v = visit('demo-reviews', ['user=va', 'get=id:741']);
expect(/A director records the final outcome\./.test(text(v.html)) && !/name="outcome"/.test(v.html) && !/Record Outcome/.test(v.html), 'a VA is offered the outcome');
// a VA sends an outcome and a review all the same: nothing is saved
visit('demo-reviews', ['user=va', 'get=id:741', 'post=sxp_review:outcome', 'post=outcome:approved', `post=code:${md5('sxp_review_' + VA + '_741')}`]);
same(site().meta[741]._sxp_outcome || '', '', 'a VA recorded an outcome');
v = visit('demo-reviews', ['user=va', 'get=id:742']);
expect(!/name="sxp_review" value="send"/.test(v.html) && !/Submit Review/.test(v.html), 'a VA is offered the review form');
visit('demo-reviews', ['user=va', 'get=id:742', 'post=sxp_review:draft', 'post=comment:Mine', `post=code:${md5('sxp_review_' + VA + '_742')}`]);
same(site().meta[742]._sxp_review_draft || '', '', 'a VA saved a review');

// ---------- WP Admin: the screens, the files and the saves ----------
M = office();
begin('WP Admin for a VA', M.site);
const proof = who => visit('x', ['admin-post=sxp_proof_file', 'get=id:701', 'get=n:1', `get=_wpnonce:${md5('sxp_proof_file_701_1')}`, `user=${who}`, 'vas=on']);
expect(/not allowed to open this file/.test(died(proof('va'))), `a VA opens a Proof of Payment: ${proof('va').html.slice(0, 120)}`);
expect(/not allowed to open this file/.test(died(proof('tutor'))), 'a tutor opens a Proof of Payment');
for (const who of ['pva', 'staff']) expect(!/not allowed/.test(proof(who).html), `a ${who} is refused a Proof of Payment`);
const appFile = (who, box) => visit('x', ['admin-post=sxp_application_file', 'get=id:711', `get=file:${box}`, `get=_wpnonce:${md5('sxp_application_file_711_' + box)}`, `user=${who}`, 'vas=on']);
for (const who of ['va', 'pva']) {
  expect(/not allowed to open this file/.test(died(appFile(who, 'id_copy'))), `a ${who} opens an applicant's ID copy`);
  expect(!/not allowed/.test(appFile(who, 'photo').html) && !/not allowed/.test(appFile(who, 'certificate').html), `a ${who} is refused an applicant's photo or certificate`);
}
expect(!/not allowed/.test(appFile('staff', 'id_copy').html), 'a director is refused an applicant\'s ID copy');
expect(/not allowed/.test(died(appFile('tutor', 'photo'))), 'a tutor opens an applicant\'s photo');
// a registration as a VA reads it: who the family is and where it stands, nothing of the money
const box = who => visit('x', ['admin-page=sxp_registration_box:701', `user=${who}`, 'vas=on']).html;
let b = box('va');
expect(/Ayanda Zulu/.test(text(b)) && /thandi@example\.com/.test(b) && /Registration Fee/.test(b) && /A Payments VA or a director checks a Proof of Payment and confirms the fee\./.test(text(b)), `a VA's registration: ${text(b).slice(0, 300)}`);
expect(!/REG-4821|PSK-REF-1|R125|Paid By|Paid At|Proof of Payment<\/th>|<select/.test(b), `a VA's registration shows the money: ${text(b).slice(0, 400)}`);
b = box('pva');
expect(/REG-4821/.test(b) && /PSK-REF-1/.test(b) && /<select id="sxp-status" name="sxp_status">/.test(b), 'a Payments VA\'s registration lacks the money or the status');
// the status: a Payments VA confirms the fee and the family is told; a VA cannot
const saveReg = (who, status) => visit('x', ['cron=save_post_sxp_registration:701', `post=sxp_registration_nonce:${md5('sxp_registration_701')}`, `post=sxp_status:${status}`, `user=${who}`, 'vas=on']);
saveReg('va', 'confirmed');
same(site().meta[701]._sxp_status, 'proof_uploaded', 'a VA confirmed a registration fee');
saveReg('pva', 'confirmed');
same(site().meta[701]._sxp_status, 'confirmed', 'a Payments VA could not confirm a registration fee');
// an application: a VA shortlists it; the ID copy is not offered
b = visit('x', ['admin-page=sxp_application_box:711', 'user=va']).html;
expect(/Dineo Radebe/.test(text(b)) && /<select id="sxp-application-status"/.test(b) && !/file=id_copy/.test(un(b)), `a VA's application: ${text(b).slice(0, 200)}`);
visit('x', ['cron=save_post_sxp_application:711', `post=sxp_application_nonce:${md5('sxp_application_711')}`, 'post=sxp_application_status:shortlisted', 'user=va']);
same(site().meta[711]._sxp_status, 'shortlisted', 'a VA could not shortlist an application');
// the timetable's forms: a VA is let in, a tutor is not
const change = who => visit('x', ['admin-post=sxp_add_change', `post=_wpnonce:${md5('sxp_add_change')}`, `user=${who}`, 'vas=on']);
expect(/not allowed to change the timetable/.test(died(change('tutor'))) && !/not allowed/.test(change('va').html), 'the timetable\'s form for a tutor and a VA');
// the directors' screens stay theirs
for (const fn of ['sxp_settings_page', 'sxp_courses_page', 'sxp_overview_page']) {
  for (const who of ['va', 'pva']) expect(text(visit('x', [`admin-page=${fn}`, `user=${who}`]).html).length < 40, `${fn} is drawn for a ${who}`);
}

// ---------- the Payments tick ----------
begin('the Payments tick', M.site);
const tick = (who, id, on, nonce) => visit('x', [`cron=edit_user_profile_update:${id}`, `user=${who}`, 'vas=on', `post=sxp_va_profile_nonce:${nonce || md5('sxp_va_profile_' + id)}`, ...(on ? ['post=sxp_va_payments:1'] : [])]);
tick('staff', VA, true);
same(ask('', `sxp_is_payments_va:${VA}`), [true], 'a director ticks Payments for a VA');
tick('staff', VA, false);
same(ask('', `sxp_is_payments_va:${VA}`), [false], 'a director takes the tick off');
tick('pva', VA, true);
tick('va', VA, true);
tick('staff', VA, true, 'made-up');
same(ask('', `sxp_is_payments_va:${VA}`), [false], 'a VA, a Payments VA or a made-up form ticked Payments');
// the tick means nothing on an account that is not a VA's
tick('staff', TUTOR, true);
same(ask('', `sxp_is_payments_va:${TUTOR}`, `sxp_may_payments:${TUTOR}`), [false, false], 'Payments ticked for a tutor');
// the box is drawn for a director on a VA's account only
b = visit('x', [`admin-page=sxp_va_profile_box:user${VA}`, 'user=staff', 'vas=on']).html;
expect(/This VA works with payments/.test(b) && /name="sxp_va_payments"/.test(b), `the Payments box: ${text(b).slice(0, 120)}`);
expect(text(visit('x', [`admin-page=sxp_va_profile_box:user${VA}`, 'user=pva']).html) === '' && text(visit('x', [`admin-page=sxp_va_profile_box:user${TUTOR}`, 'user=staff', 'vas=on']).html) === '', 'the Payments box for a Payments VA, or on a tutor\'s account');

// ---------- nobody else gains anything ----------
begin('nobody else', M.site);
for (const who of ['tutor', 'advisor', 'learner', 'parent']) {
  v = visit('dashboard', [`user=${who}`, 'vas=on']);
  expect(!/Waiting For The VAs|Proofs? Of Payment To Check|Registered With No Package|Tutor Applications/.test(v.html), `a ${who} is shown the office's lists`);
}
// a VA is never a parent's learner
same(ask('', `sxp_parent_learner_ok:${VA}`, `sxp_parent_learner_ok:${LEARNER}`), [false, true], 'whose account may be a parent\'s learner');

console.log(`va cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
