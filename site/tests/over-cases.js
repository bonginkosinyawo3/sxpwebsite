// The directors' Overview (owner, 23 Dec: "make our directors dashboard comprehensive to include all functionalities
// and full oversight"), checked with the WordPress stand-in (shim.php). No browser is needed.
// The dashboard page /overview/ (the plugin's inc/oversight.php and inc/activity.php, the theme's page-overview.php).
// This plays who gets the page; The Year's numbers against records counted by hand, and the month on a director's
// Home; Team, with what each person is and may reach and when each last logged in; and Activity: the line kept for
// each thing the office does in WP Admin and on the dashboard, who it names, what it leaves out, and Show.
// Usage: node site/tests/over-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockOffice, addAnnouncement, sast } = require('./dash-data.js');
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
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const section = (html, title) => { const all = html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]); return all.find(s => (s.includes(`<h2>${title}</h2>`) || s.includes(`<h2>${title} <span class="tk-n">`))) || ''; };
const heads = html => [...html.matchAll(/<section class="sec"><div class="sec-head"><h2>([^<]*)<\/h2>(?:<a href="([^"]*)">([^<]*)<\/a>)?/g)].map(m => un(m[1]) + (m[3] ? ` (${m[3]} ${un(m[2])})` : ''));
const tabs = html => [...part(html, 'class="pl-seg pay-seg"', '</div>').matchAll(/<a href="([^"]*)"( aria-current="true")?>([^<]*)<\/a>/g)].map(m => `${m[3]}${m[2] ? '*' : ''} ${un(m[1])}`).join(' | ');
const nums = sec => [...sec.matchAll(/<div><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div>/g)].map(m => `${m[1]} ${un(m[2])}`);
const months = sec => [...sec.matchAll(/<div class="pay-row"><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="pay-amt">([^<]*)<\/div><span><\/span><\/div>/g)].map(m => `${m[1]} | ${m[2]} | ${m[3]}`);
const bars = sec => [...sec.matchAll(/<div class="ov-bar"><span>([^<]*)<\/span><i><em style="width:(\d+)%"><\/em><\/i><b>(\d+)<\/b><\/div>/g)].map(m => `${m[1]} ${m[3]} (${m[2]}%)`);
const people = html => [...html.matchAll(/<li class="as-row no-ic"><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="act"><a class="btn btn-ghost" href="([^"]*)">Change<\/a><\/div><\/li>/g)].map(m => `${un(m[1])} | ${un(m[2])} | ${un(m[3])}`);
const lines = html => [...html.matchAll(/<li class="as-row no-ic"><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="act"><span class="ov-when">([^<]*)<\/span><\/div><\/li>/g)].map(m => `${un(m[1])} | ${un(m[2])} | ${m[3]}`);
const kinds = html => [...part(html, '<select id="ov-kind"', '</select>').matchAll(/<option( value="")?( selected)?>([^<]*)<\/option>/g)].map(m => m[3] + (m[2] ? '*' : '')).join();
const did = () => Object.entries(site().posts).filter(([, p]) => p.type === 'sxp_did').map(([id]) => `${site().meta[id]._sxp_by}: ${site().meta[id]._sxp_kind}: ${site().meta[id]._sxp_what}`);

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, VA = 61, PVA = 62;
const NOW = new Date(2027, 1, 9, 14, 10);
const T = (d, h, mi = 0, mo = 1) => sast(new Date(2027, mo, d, h, mi));
const record = (X, id, type, fields, more = {}) => { X.site.posts[id] = { type, status: 'private', title: `${type} ${id}`, ...more }; X.site.meta[id] = Object.fromEntries(Object.entries(fields).map(([k, x]) => ['_sxp_' + k, x])); };
const logged = (X, id, who, name, month, log) => { X.site.posts[id] = { type: 'sxp_task_log', status: 'publish', title: `${name}, ${month}`, author: who }; X.site.meta[id] = { _sxp_log_key: `${who}-${month}`, _sxp_log_month: month, _sxp_log: { kind: 'tutor', next: 2, changed: 0, rates: null, signed: name, lines: [{ id: 1, date: `${month}-12`, cat: 'Live lesson', desc: 'A lesson', qty: 1, rate: null, link: '', notes: '', at: 1, edited: 0, late: false, files: [] }], ...log } }; };
const get = o => Object.entries(o).map(([k, x]) => `get=${k}:${x}`);

// The mock's office (its proofs, families, payments and refunds) on the mock's two courses, with a director, a VA
// and a Payments VA, two tutors with a course each and a Subject Advisor with a subject.
function office(more = () => {}) {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' };
  M.made = addMockOffice(M, { by: { 1: VA, 2: STAFF, 3: PVA, 4: STAFF }, now: NOW.getTime() });
  more(M);
  return M;
}

// ---------- who gets the page ----------
let M = office();
begin('who gets the page', M.site);
let v = visit('overview', ['user=staff']);
expect(/<h1>Overview<\/h1>/.test(v.html), 'a director does not get Overview');
same(tabs(v.html), 'The Year* /overview/?tab=year | Team /overview/?tab=team | Activity /overview/?tab=activity', 'the parts of Overview');
expect(/<a data-key="overview"[^>]*class="active"|<a data-key="overview"[^>]*aria-current/.test(v.html), 'Overview is not marked in the menu');
for (const who of ['va', 'pva', 'tutor', 'advisor', 'learner', 'parent']) {
  v = visit('overview', [`user=${who}`]);
  expect(/^\/(dashboard|tutor-dashboard)?\/?/.test(sentTo(v)) && !/<h1>Overview<\/h1>/.test(v.html) && sentTo(v) !== '', `${who} is not sent away from Overview: ${sentTo(v) || 'the page was drawn'}`);
  v = visit('dashboard', [`user=${who}`]);
  expect(!/overview/i.test(menu(v.html)) && !/View Overview|\/overview\//.test(v.html), `${who} is offered Overview on Home`);
}
v = visit('overview', []);
expect(sentTo(v) !== '' && !/<h1>Overview<\/h1>/.test(v.html), 'someone not logged in gets Overview');
v = visit('dashboard', ['user=staff']);
expect(menu(v.html).split(',').includes('overview'), `a director's menu: ${menu(v.html)}`);
// the month on a director's Home: this month's money, counted as on Overview
same(heads(v.html).filter(h => /^February 2027/.test(h)), ['February 2027 (View Overview /overview/)'], 'the month on a director\'s Home');
same(nums(section(v.html, 'February 2027')), ['R3 900 Received', '7 Packages Running', '2 Behind On Payment', '3 Registered For 2027'], 'the month\'s numbers on Home');

// ---------- The Year ----------
// By hand, from the mock's office: three registrations for 2027 (two with a proof to check, one fee paid by card);
// seven packages, two of them behind and still in their days of grace; six package payments in February (R700,
// R850, R500, R1 250 and R300 twice) and one registration fee in January (R125), which was paid back in January.
// The refund of R300 that is approved is not paid back yet, so it is not counted.
begin('the year', M.site);
v = visit('overview', ['user=staff']);
same(heads(v.html), ['2027 So Far', 'Payments By Month (View Payments /payments/?tab=history)', 'Tutor Pay (View Task Logs /task-log/?month=2027-01)', 'Learners In Each Class'], 'the year\'s headings');
same(nums(section(v.html, '2027 So Far')), ['3 Registered', '1 Registration Fee Paid', '7 Packages Running', '2 Behind On Payment'], 'the year so far');
same(months(section(v.html, 'Payments By Month')), ['February 2027 | 6 payments. | R3 900', 'January 2027 | 1 payment. R125 refunded. | R125'], 'payments by month');
same(nums(section(v.html, 'Tutor Pay')), ['R0 Approved For January 2027', 'R0 Marked As Paid'], 'tutor pay with no task log');
same(bars(section(v.html, 'Learners In Each Class')), ['CAPS Grade 11 Mathematics 1 (100%)', 'CAPS Grade 11 Life Sciences 1 (100%)'], 'the learners in each class');
expect(!/ov-note/.test(v.html), 'the note about too many records shows');

// More is counted as it comes in: a proof confirmed is a fee paid in the month it was confirmed, a refund marked
// as paid back is counted in its month, a package that ended no longer runs, a family past the days of grace is
// behind and its classes are closed, and a task log approved and one marked as paid add up under Tutor Pay.
M = office(X => {
  const m = X.site.meta;
  m[1042]._sxp_status = 'confirmed'; m[1042]._sxp_confirm_told = String(T(9, 10));          // Anele's proof: confirmed today
  m[X.made.refunds[6]]._sxp_state = 'paid'; m[X.made.refunds[6]]._sxp_back_at = String(T(9, 11)); m[X.made.refunds[6]]._sxp_back_by = String(PVA); m[X.made.refunds[6]]._sxp_back_ref = 'RF-22';
  m[X.made.subs['Zinhle Ngcobo']]._sxp_state = 'ended'; m[X.made.subs['Zinhle Ngcobo']]._sxp_ended = '2027-02-08'; m[X.made.subs['Zinhle Ngcobo']]._sxp_stopped = '1';
  logged(X, 722, TUTOR, 'Sipho Mokoena', '2027-01', { submitted: T(1, 19), decisions: [{ what: 'approved', at: T(3, 9), by: STAFF, name: 'Site Owner', comment: '', files: [] }] });
  logged(X, 723, TUTOR2, 'Kagiso Molefe', '2027-01', { submitted: T(1, 20), decisions: [{ what: 'approved', at: T(3, 9), by: STAFF, name: 'Site Owner', comment: '', files: [] }], paid: { at: T(5, 9), by: PVA, name: 'Busisiwe Radebe' } });
  logged(X, 724, ADVISOR, 'Palesa Khumalo', '2027-01', { kind: 'advisor', submitted: T(2, 8) });                                  // waits: not counted
});
begin('the year, as more comes in', M.site);
v = visit('overview', ['user=staff']);
same(nums(section(v.html, '2027 So Far')), ['3 Registered', '2 Registration Fee Paid', '6 Packages Running', '2 Behind On Payment'], 'the year so far, later');
same(months(section(v.html, 'Payments By Month')), ['February 2027 | 7 payments. R300 refunded. | R4 025', 'January 2027 | 1 payment. R125 refunded. | R125'], 'payments by month, later');
const pay = nums(section(v.html, 'Tutor Pay'));
expect(pay.length === 2 && /^R[1-9][0-9 ]* Approved For January 2027$/.test(pay[0]) && /^R[1-9][0-9 ]* Marked As Paid$/.test(pay[1]), `tutor pay: ${JSON.stringify(pay)}`);
// two logs of one lesson each are approved, and one of the two is paid: the paid amount is half the approved
const amount = s => +(/^R([0-9 ]+?) [A-Z]/.exec(s) || [0, '0'])[1].replace(/ /g, '');
expect(amount(pay[0]) === 2 * amount(pay[1]) && amount(pay[1]) > 0, `the approved and the paid tutor pay: ${JSON.stringify(pay)}`);
// past the days of grace (the card was first tried on Saturday 6 February): still behind, and no longer running
v = visit('overview', ['user=staff'], '2027-02-14T09:00');
same(nums(section(v.html, '2027 So Far')).slice(2), ['5 Packages Running', '2 Behind On Payment'], 'after the days of grace');
// the VAs' pages add nothing up: no total anywhere on Payments or on a Payments VA's Home
for (const [slug, args] of [['payments', ['user=pva']], ['payments', ['user=pva', 'get=tab:history']], ['dashboard', ['user=pva']], ['dashboard', ['user=va']]]) {
  v = visit(slug, args);
  expect(!/R4 025|R3 900|Received|Packages Running|Payments By Month|Tutor Pay/.test(v.html), `${slug} ${args.join(' ')} shows a total`);
}

// ---------- Team ----------
M = office();
begin('the team', M.site);
v = visit('overview', ['user=staff', 'get=tab:team']);
same(tabs(v.html).split(' | ')[1], 'Team* /overview/?tab=team', 'the Team tab');
expect(/<div class="pl-acts"><a class="btn btn-blue" href="\/wp-admin\/user-new\.php">Add Someone<\/a><\/div>/.test(v.html), 'Add Someone');
same(people(v.html), [
  'Site Owner | Director. May reach: everything. No log in noted yet. | /wp-admin/user-edit.php?user_id=1',
  'Busisiwe Radebe | Payments Virtual Assistant. May reach: the office and payments. No log in noted yet. | /wp-admin/user-edit.php?user_id=62',
  'Zanele Dube | Virtual Assistant. May reach: the office. No log in noted yet. | /wp-admin/user-edit.php?user_id=61',
  'Palesa Khumalo | Subject Advisor. Life Sciences. No log in noted yet. | /wp-admin/user-edit.php?user_id=51',
  'Kagiso Molefe | Tutor. CAPS Grade 11 Mathematics. No log in noted yet. | /wp-admin/user-edit.php?user_id=32',
  'Sipho Mokoena | Tutor. CAPS Grade 11 Life Sciences. No log in noted yet. | /wp-admin/user-edit.php?user_id=31',
], 'everyone on the team');
expect(!/Thabo Nkosi|Nomsa Nkosi|Thembi Dlamini/.test(part(v.html, 'id="over"', '</main>')), 'a learner or a parent is listed with the team');
// a log in is noted for the team, and for nobody else
visit('x', ['cron=wp_login:owner'], '2027-02-09T13:55');
visit('x', ['cron=wp_login:thabo'], '2027-02-09T13:56');
const kept = site().usermeta;
expect(/^\d{9,}$/.test(String((kept[STAFF] || {}).sxp_last_login || '')), `a director's log in is not noted: ${JSON.stringify(kept[STAFF])}`);
expect(!Object.entries(kept).some(([id, m]) => +id !== STAFF && m && m.sxp_last_login), 'a log in is noted for someone who is not on the team');
// as the page says it: the moment that was kept, in our time
const s2 = site(); s2.usermeta[STAFF].sxp_last_login = String(T(9, 13, 55)); s2.usermeta[PVA] = { ...(s2.usermeta[PVA] || {}), sxp_last_login: String(T(8, 20, 10)) }; fs.writeFileSync(db, JSON.stringify(s2));
v = visit('overview', ['user=staff', 'get=tab:team']);
same(people(v.html).slice(0, 2).map(p => p.split(' | ')[1]), ['Director. May reach: everything. Last logged in today at 13:55.', 'Payments Virtual Assistant. May reach: the office and payments. Last logged in on Monday 8 February at 20:10.'], 'when each last logged in');

// ---------- Activity ----------
M = office(X => {
  record(X, 711, 'sxp_application', { status: 'received', full_name: 'Dineo Radebe', job_title: 'Gr. 11 CAPS Mathematics Tutor', personal_email: 'dineo@example.com' }, { at: T(9, 8) });
  logged(X, 722, TUTOR2, 'Kagiso Molefe', '2027-01', { submitted: T(1, 19) });
  X.news = addAnnouncement(X.site, X.next, { title: 'Mid-term break', text: ['No lessons from Monday.'], at: T(9, 9), status: 'draft' });
});
begin('what the office did', M.site);
v = visit('overview', ['user=staff', 'get=tab:activity']);
expect(/<div class="card ann-none">Nothing has been noted yet\.<\/div>/.test(v.html) && kinds(v.html) === 'Everything', `Activity with nothing noted: ${kinds(v.html)}`);
// a Payments VA confirms a proof on its screen in WP Admin; a director changes a registration by hand
visit('x', ['cron=save_post_sxp_registration:1042', `post=sxp_registration_nonce:${md5('sxp_registration_1042')}`, 'post=sxp_status:confirmed', 'user=pva'], '2027-02-09T14:11');
visit('x', ['cron=save_post_sxp_registration:1047', `post=sxp_registration_nonce:${md5('sxp_registration_1047')}`, 'post=sxp_status:awaiting_payment', 'user=staff'], '2027-02-09T14:12');
// saved again with nothing changed, and by someone who may not: no line
visit('x', ['cron=save_post_sxp_registration:1047', `post=sxp_registration_nonce:${md5('sxp_registration_1047')}`, 'post=sxp_status:awaiting_payment', 'user=staff'], '2027-02-09T14:12');
visit('x', ['cron=save_post_sxp_registration:1047', `post=sxp_registration_nonce:${md5('sxp_registration_1047')}`, 'post=sxp_status:confirmed', 'user=va'], '2027-02-09T14:12');
// a VA shortlists an application
visit('x', ['cron=save_post_sxp_application:711', `post=sxp_application_nonce:${md5('sxp_application_711')}`, 'post=sxp_application_status:shortlisted', 'user=va'], '2027-02-09T14:13');
// a VA changes one day of the timetable and tells the class, then removes it
const LS = 'caps-11-life-sciences';
visit('x', ['admin-post=sxp_add_change', `post=_wpnonce:${md5('sxp_add_change')}`, 'post=kind:off', `post=course:${LS}`, 'post=date:2027-02-09', 'post=to:', 'post=start:', 'post=end:', 'post=link:', 'post=tell:1', 'user=va'], '2027-02-09T14:14');
const change = ((site().options.sxp_timetable_changes || [])[0] || {}).id;
visit('x', ['admin-post=sxp_remove_change', `post=_wpnonce:${md5('sxp_remove_change')}`, `post=id:${change}`, 'user=va'], '2027-02-09T14:15');
// a VA posts an announcement; saving it again later adds no line; a tutor's own is not the office's work
visit('x', [`cron=publish_sxp_announcement:${M.news}`, 'user=va'], '2027-02-09T14:16');
visit('x', [`cron=publish_sxp_announcement:${M.news}`, 'user=va'], '2027-02-09T14:17');
// a Payments VA approves a task log and marks it as paid
visit('task-log', ['user=pva', 'get=month:2027-01', `get=who:${TUTOR2}`, 'post=sxp_log:decide', 'post=what:approved', `post=code:${md5(`sxp_log_decide_${PVA}_${TUTOR2}_2027-01`)}`], '2027-02-09T14:18');
visit('task-log', ['user=pva', 'get=month:2027-01', `get=who:${TUTOR2}`, 'post=sxp_log:paid', `post=code:${md5(`sxp_log_paid_${PVA}_${TUTOR2}_2027-01`)}`], '2027-02-09T14:19');
// a director takes the Payments tick off, and puts it back
visit('x', [`cron=edit_user_profile_update:${PVA}`, 'user=staff', `post=sxp_va_profile_nonce:${md5('sxp_va_profile_' + PVA)}`], '2027-02-09T14:20');
visit('x', [`cron=edit_user_profile_update:${PVA}`, 'user=staff', `post=sxp_va_profile_nonce:${md5('sxp_va_profile_' + PVA)}`, 'post=sxp_va_payments:1'], '2027-02-09T14:21');
visit('x', [`cron=edit_user_profile_update:${PVA}`, 'user=staff', `post=sxp_va_profile_nonce:${md5('sxp_va_profile_' + PVA)}`, 'post=sxp_va_payments:1'], '2027-02-09T14:21');
same(did(), [
  `${PVA}: Payments: Confirmed the Proof of Payment for REG-1042.`,
  `${STAFF}: Registrations: Changed the registration of REG-1047 from Proof Uploaded, To Check to Awaiting Payment.`,
  `${VA}: Applications: Shortlisted application 711, Gr. 11 CAPS Mathematics Tutor.`,
  // telling the class posts an announcement, which is a line of its own
  `${VA}: Announcements: Posted the announcement "No Life Sciences Lesson On Tuesday 9 February".`,
  `${VA}: Timetable: Changed one day: No CAPS Grade 11 Life Sciences lesson on Tuesday 9 February. The class was told.`,
  `${VA}: Timetable: Removed a change for one day: No CAPS Grade 11 Life Sciences lesson on Tuesday 9 February.`,
  `${VA}: Announcements: Posted the announcement "Mid-term break".`,
  `${PVA}: Task Logs: Approved the January 2027 task log of Kagiso Molefe.`,
  `${PVA}: Task Logs: Marked the January 2027 task log of Kagiso Molefe as paid.`,
  `${STAFF}: Team: Took the Payments tick off Busisiwe Radebe.`,
  `${STAFF}: Team: Ticked Payments for Busisiwe Radebe.`,
], 'the lines kept');
// no line names an applicant, an email address, a file or a link
expect(!did().some(l => /Dineo|@|https?:|\.pdf|teams\./i.test(l)), `a line holds more than it should: ${JSON.stringify(did())}`);
// the page: newest first, who and when, and Show
v = visit('overview', ['user=staff', 'get=tab:activity'], '2027-02-09T15:00');
same(kinds(v.html), 'Everything,Announcements,Applications,Payments,Registrations,Task Logs,Team,Timetable', 'the kinds under Show');
same(lines(v.html).slice(0, 3), [
  'Site Owner | Ticked Payments for Busisiwe Radebe. | Today at 14:21',
  'Site Owner | Took the Payments tick off Busisiwe Radebe. | Today at 14:20',
  'Busisiwe Radebe | Marked the January 2027 task log of Kagiso Molefe as paid. | Today at 14:19',
], 'the newest lines');
same(lines(v.html).length, 11, 'how many lines are listed');
expect(/<form class="field pay-find" id="ov-show" method="get" action="\/overview\/"><input type="hidden" name="tab" value="activity"><label for="ov-kind">Show<\/label><select id="ov-kind" name="kind">/.test(v.html) && /<noscript><button class="btn btn-ghost" type="submit">Show<\/button><\/noscript>/.test(v.html), 'the Show form');
v = visit('overview', ['user=staff', ...get({ tab: 'activity', kind: 'Timetable' })], '2027-02-10T09:00');
same(kinds(v.html), 'Everything,Announcements,Applications,Payments,Registrations,Task Logs,Team,Timetable*', 'Timetable chosen under Show');
same(lines(v.html), [
  'Zanele Dube | Removed a change for one day: No CAPS Grade 11 Life Sciences lesson on Tuesday 9 February. | Tuesday 9 February at 14:15',
  'Zanele Dube | Changed one day: No CAPS Grade 11 Life Sciences lesson on Tuesday 9 February. The class was told. | Tuesday 9 February at 14:14',
], 'only the timetable\'s lines');
v = visit('overview', ['user=staff', ...get({ tab: 'activity', kind: 'Nonsense' })]);
same(lines(v.html).length, 11, 'a kind that is not one shows everything');
// what a tutor does is not the office's: nothing is kept for it
const before = did().length;
visit('x', [`cron=publish_sxp_announcement:${M.news}`, 'user=tutor']);
same(did().length, before, 'a line was kept for a tutor');
// lines older than 400 days are let go
const s3 = site(); const first = Object.keys(s3.posts).find(id => s3.posts[id].type === 'sxp_did'); s3.meta[first]._sxp_at = String(T(9, 14) - 401 * 86400); fs.writeFileSync(db, JSON.stringify(s3));
visit('x', ['cron=sxp_did_tidy_run:0']);
same(did().length, before - 1, 'an old line is not let go');

console.log(`overview cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
