// ATPs: the annual teaching plan of each course (owner, 5 Dec: a Subject Advisor creates the ATPs, and a tutor views
// the ATP and requests amendments; 23 Dec: "build these too - properly"), checked with the WordPress stand-in
// (shim.php). No browser is needed.
// The dashboard page /atp/ (the plugin's inc/atp.php, the theme's page-atp.php).
// This plays who gets the page and which courses each person has on it; a Subject Advisor writing a plan week by
// week, with everything the form refuses; a draft staying its writers' until it is shared, and who is emailed then;
// a tutor asking for a change and the Subject Advisor answering, with Home's row and each email; and a request
// about a course whose subject has no Subject Advisor, which goes to the directors.
// Usage: node site/tests/atp-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock } = require('./dash-data.js');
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
const courses = html => [...part(html, '<select id="atp-course"', '</select>').matchAll(/<option value="([^"]*)"( selected[^>]*)?>([^<]*)<\/option>/g)].map(m => m[1] + (m[2] ? '*' : ''));
const title = html => un((html.match(/<div class="pl-tools atp-tools"><div><h2>([^<]*)<\/h2>/) || [])[1] || '');
const said = html => un((html.match(/<p class="atp-said">([^<]*)<\/p>/) || [])[1] || '');
const toast = html => un((html.match(/<div id="atp" data-said="([^"]*)"/) || [])[1] || '');
const empty = html => un((html.match(/<div class="card empty">([^<]*)<\/div>/) || [])[1] || '');
const buttons = html => [...part(html, '<div class="pl-acts">', '</div>\n').matchAll(/<(?:a|button) class="btn[^"]*"[^>]*>([^<]*)</g)].map(m => m[1]);
const weeks = html => [...html.matchAll(/<li class="as-row( atp-read)?"><div class="ic n">(\d+)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p>(?:<p class="atp-as">([^<]*)<\/p>)?<\/div>\s*(?:<div class="act"><a class="btn btn-ghost" href="([^"]*)">([^<]*)<\/a><\/div>)?/g)]
  .map(m => `${m[2]} ${un(m[3])} | ${un(m[4])}${m[5] ? ' | ' + un(m[5]) : ''}${m[7] ? ` [${m[7]} ${un(m[6]).replace(/^.*\?/, '?')}]` : m[1] ? ' [read]' : ''}`);
const terms = html => [...html.matchAll(/<div class="sec-head"><h2>(Term \d)<\/h2><span class="date">([^<]*)<\/span>/g)].map(m => `${m[1]}: ${m[2]}`);
const asks = html => [...html.matchAll(/<li class="as-row no-ic"><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p>(?:<p>([^<]*)<\/p>)?<\/div>\s*<div class="act">(?:<a class="btn" href="([^"]*)">Answer<\/a>|<span class="state (\w+)">([^<]*)<\/span>)/g)]
  .map(m => `${un(m[1])} | ${un(m[2])}${m[3] ? ' | ' + un(m[3]) : ''} | ${m[4] ? 'Answer ' + un(m[4]).replace(/^.*\?/, '?') : `${m[5]}: ${m[6]}`}`);
const asksHead = html => (html.match(/<h2>(Your Requests|Changes Asked For)<\/h2>/) || [])[1] || '';
const thisWeek = html => { const m = html.match(/<section class="next atp-now"><div><h2>([^<]*)<\/h2><p>([\s\S]*?)<\/p>/); return m ? un(m[1] + ' | ' + m[2].replace(/<br>/g, ' | ')) : ''; };
const sheet = html => { const s = part(html, 'id="atp-sheet"', '</form>'); const m = s.match(/<h2 id="team-title">([^<]*)<\/h2><p class="when">([^<]*)<\/p>/); return m ? un(m[1] + ' | ' + m[2]) : ''; };
const errs = html => [...html.matchAll(/<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => un(m[1]));
const box = (html, name) => un((html.match(new RegExp(`name="${name}"[^>]*value="([^"]*)"`)) || [])[1] || '');
const mails = () => site().mail.map(m => `${m.to.join(',')} | ${m.subject}`);
const records = type => Object.entries(site().posts).filter(([, p]) => p.type === type).map(([id]) => +id);
const meta = (id, key) => site().meta[id]['_sxp_' + key];
const home = html => [...html.matchAll(/<li class="as-row"><div class="ic n">(\d+)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="btn[^"]*" href="([^"]*)">([^<]*)<\/a>/g)].map(m => `${m[1]} ${un(m[2])} | ${un(m[3])} | ${m[5]} ${un(m[4])}`);

const STAFF = 1, LEARNER = 21, TUTOR = 31, TUTOR2 = 32, PARENT = 41, ADVISOR = 51, VA = 61, PVA = 62;
const as = who => `user=${{ [STAFF]: 'staff', [PVA]: 'pva', [VA]: 'va', [TUTOR]: 'tutor', [TUTOR2]: 'tutor2', [ADVISOR]: 'advisor', [LEARNER]: 'learner', [PARENT]: 'parent' }[who]}`;
const get = o => Object.entries(o).map(([k, x]) => `get=${k}:${x}`);
const LS = 'caps-11-life-sciences', MA = 'caps-11-mathematics';
const post = (form, key, id, fields = {}, who = ADVISOR) => [`post=sxp_atp:${form}`, `post=course:${key}`, `post=id:${id}`, `post=code:${md5(`sxp_atp_${form}_${who}_${key}_${id}`)}`, ...Object.entries(fields).map(([k, x]) => `post=${k}:${x}`)];
const week = (from, topic, more = {}) => ({ term: 1, from, topic, covers: '', assess: '', ...more });

// The mock's two courses, a director, a VA and a Payments VA, two tutors with a course each, and a Subject Advisor
// with Life Sciences ticked. Mathematics has no Subject Advisor.
function team(more = () => {}) {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' };
  more(M);
  return M;
}
// A plan put straight into the records
function plan(M, id, key, list, more = {}) {
  M.site.posts[id] = { type: 'sxp_atp', status: 'private', title: 'ATP ' + key };
  M.site.meta[id] = { _sxp_course: key, _sxp_weeks: JSON.stringify(list.map((w, i) => ({ id: i + 1, ...w }))), _sxp_shared: '', _sxp_changed: '0', _sxp_by: String(ADVISOR), ...Object.fromEntries(Object.entries(more).map(([k, x]) => ['_sxp_' + k, String(x)])) };
}
const SHARED = Math.floor(new Date('2027-01-11T09:00:00+02:00').getTime() / 1000);
const three = [week('2027-01-18', 'Biodiversity of microorganisms', { covers: 'Viruses, bacteria, protists and fungi.' }), week('2027-02-08', 'Biodiversity of animals', { covers: 'Body plans.', assess: 'Assignment: comparing body plans' }), week('2027-04-12', 'Cellular respiration', { term: 2 })];

// ---------- who gets the page ----------
let M = team();
begin('who gets the page', M.site);
let v;
for (const who of [TUTOR, ADVISOR, VA, PVA, STAFF]) {
  v = visit('atp', [as(who)]);
  expect(/<h1>ATPs<\/h1>/.test(v.html) && menu(v.html).split(',').includes('atp'), `${who} does not get the ATPs`);
}
for (const who of [LEARNER, PARENT]) {
  v = visit('atp', [as(who)]);
  expect(sentTo(v) !== '' && !/<h1>ATPs<\/h1>/.test(v.html), `${who} is not sent away from the ATPs`);
  expect(!menu(visit('dashboard', [as(who)]).html).split(',').includes('atp'), `${who} has the ATPs in the menu`);
}
// with no plan yet: a tutor and a VA have nothing to read; the Subject Advisor has the courses of their subject, and
// a director every course, each ready for its first week
v = visit('atp', [as(TUTOR)]);
same([empty(v.html), courses(v.html), buttons(v.html)], ['No ATP has been shared for your course yet.', [], []], 'a tutor with no plan shared');
v = visit('atp', [as(VA)]);
same(empty(v.html), 'No ATP has been shared for your course yet.', 'a VA with no plan shared');
v = visit('atp', [as(ADVISOR)]);
const mine = courses(v.html);
expect(mine.length > 1 && mine.every(k => /life-sciences/.test(k)) && mine.includes(LS) && mine[0].endsWith('*'), `the Subject Advisor's courses: ${mine}`);
same([empty(v.html), buttons(v.html), said(v.html)], ['No weeks yet. Choose Add A Week to start the plan.', ['Add A Week'], ''], 'an empty plan for its writer');
v = visit('atp', [as(STAFF)]);
expect(courses(v.html).length > mine.length && courses(v.html).some(k => k.startsWith(MA)), 'a director does not have every course');
// a course that is not theirs in the address is not opened
v = visit('atp', [as(ADVISOR), ...get({ course: MA })]);
expect(!title(v.html).includes('Mathematics'), 'the Subject Advisor opened a course of another subject');

// ---------- writing a plan ----------
M = team();
begin('writing a plan', M.site);
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' })]);
same([sheet(v.html), box(v.html, 'from'), /<option selected[^>]*>1<\/option>/.test(v.html)], ['Add A Week | CAPS Grade 11 Life Sciences', '', true], 'the form for a first week');
// what the form refuses, one thing at a time, keeping what was typed
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '', topic: 'Biodiversity of microorganisms' })]);
same([errs(v.html), box(v.html, 'topic')], [['Choose the day the week starts.'], 'Biodiversity of microorganisms'], 'a week with no day');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-02-30', topic: 'x' })]);
same(errs(v.html), ['Choose the day the week starts.'], 'a day that is not one');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-01-20', topic: '' })]);
same([errs(v.html), box(v.html, 'from')], [['Add the topic first.'], '2027-01-20'], 'a week with no topic');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-01-20', topic: 'x'.repeat(121) })]);
same(errs(v.html), ['Keep the topic to 120 letters.'], 'a topic that is too long');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), 'post=sxp_atp:week', `post=course:${LS}`, 'post=id:0', 'post=code:nope', 'post=from:2027-01-20', 'post=topic:x']);
same(errs(v.html), ['This page was open for a long time. Please try again.'], 'a form with a stale code');
expect(records('sxp_atp').length === 0, 'something was kept from a form that was refused');
// a Wednesday is kept as its Monday
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-01-20', topic: 'Biodiversity of microorganisms', covers: 'Viruses, bacteria, protists and fungi.' })]);
same(un(sentTo(v)), `/atp/?course=${LS}&did=added`, 'after adding a week');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, did: 'added' })]);
same([toast(v.html), said(v.html), buttons(v.html), terms(v.html), weeks(v.html)],
  ['Week added.', 'A draft. The tutors see it once you choose Share With Tutors.', ['Share With Tutors', 'Add A Week'], ['Term 1: 18 January to 24 January'], [`1 Biodiversity of microorganisms | Week of Monday 18 January. Viruses, bacteria, protists and fungi. [Edit ?course=${LS}&week=1]`]], 'the plan with its first week');
// the next week is offered, in the same term; the same week twice is refused
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' })]);
same(box(v.html, 'from'), '2027-01-25', 'the week offered next');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-01-22', topic: 'Again' })]);
same(errs(v.html), ['That week is already in the plan. Edit it instead.'], 'the same week twice');
visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 2, from: '2027-04-12', topic: 'Cellular respiration', assess: 'Class test on respiration' })]);
visit('atp', [as(ADVISOR), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-02-08', topic: 'Biodiversity of animals', covers: 'Body plans.' })]);
v = visit('atp', [as(ADVISOR), ...get({ course: LS })]);
same([terms(v.html), weeks(v.html).map(w => w.split(' | ')[0]), weeks(v.html)[2]], [['Term 1: 18 January to 14 February', 'Term 2: 12 April to 18 April'], ['1 Biodiversity of microorganisms', '2 Biodiversity of animals', '1 Cellular respiration'], `1 Cellular respiration | Week of Monday 12 April. | Assessment: Class test on respiration [Edit ?course=${LS}&week=2]`], 'weeks in the order of the year, numbered within their term');
same(thisWeek(v.html), 'Biodiversity of animals | This week, Term 1 Week 2 | Body plans.', 'the week of today');
// a week is changed, and may move to a week that is free
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 3 })]);
same([sheet(v.html), box(v.html, 'from'), box(v.html, 'topic'), /id="w-drop" form="atp-sure">Remove Week</.test(v.html)], ['Edit Week | CAPS Grade 11 Life Sciences, Term 1 Week 2', '2027-02-08', 'Biodiversity of animals', true], 'the form for a week of the plan');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 3 }), ...post('week', LS, 3, { term: 1, from: '2027-01-18', topic: 'Biodiversity of animals' })]);
same(errs(v.html), ['That week is already in the plan. Edit it instead.'], 'a week moved onto another');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 3 }), ...post('week', LS, 3, { term: 1, from: '2027-02-08', topic: 'Biodiversity of animals', covers: 'Body plans and the six phyla.', assess: 'Assignment' })]);
same(un(sentTo(v)), `/atp/?course=${LS}&did=saved`, 'after saving a week');
v = visit('atp', [as(ADVISOR), ...get({ course: LS })]);
same(weeks(v.html)[1], `2 Biodiversity of animals | Week of Monday 8 February. Body plans and the six phyla. | Assessment: Assignment [Edit ?course=${LS}&week=3]`, 'the week as changed');
// removing asks once more
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 2, sure: 1 })]);
expect(/id="w-drop" form="atp-drop">Remove It For Good</.test(v.html), 'removing a week does not ask once more');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, week: 2 }), ...post('remove', LS, 2)]);
same(un(sentTo(v)), `/atp/?course=${LS}&did=removed`, 'after removing a week');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, did: 'removed' })]);
same([toast(v.html), weeks(v.html).length, terms(v.html).length], ['Week removed.', 2, 1], 'the plan without the week');
v = visit('atp', [as(ADVISOR), ...get({ course: LS }), ...post('remove', LS, 2)]);
same(toast(v.html), 'This week is not in the plan any more.', 'removing a week that is gone');
// a draft is its writers' alone, and nobody else writes
for (const who of [TUTOR, VA]) same(empty(visit('atp', [as(who), ...get({ course: LS })]).html), 'No ATP has been shared for your course yet.', `the draft for ${who}`);
expect(weeks(visit('atp', [as(STAFF), ...get({ course: LS })]).html).length === 2, 'a director does not read the draft');
for (const who of [TUTOR, VA, PVA]) {
  v = visit('atp', [as(who), ...get({ course: LS, week: 'new' }), ...post('week', LS, 0, { term: 1, from: '2027-03-01', topic: 'Not mine' }, who)]);
  expect(sheet(v.html) === '' && !sentTo(v), `${who} got the form for a week`);
}
v = visit('atp', [as(ADVISOR), ...get({ course: MA, week: 'new' }), ...post('week', MA, 0, { term: 1, from: '2027-03-01', topic: 'Not mine' })]);
expect(!sentTo(v) && records('sxp_atp').length === 1 && JSON.parse(meta(records('sxp_atp')[0], 'weeks')).length === 2, 'a plan was written by someone who may not');
same(site().mail.length, 0, 'emails sent while a plan is a draft');

// ---------- sharing ----------
M = team(X => plan(X, 9001, LS, three));
begin('sharing a plan', M.site);
v = visit('atp', [as(ADVISOR), ...get({ course: LS }), ...post('share', LS, 0)]);
same(un(sentTo(v)), `/atp/?course=${LS}&did=shared`, 'after sharing');
same(mails(), ['sipho@example.com | The ATP of CAPS Grade 11 Life Sciences is ready'], 'who is emailed when a plan is shared');
expect(site().mail[0].message.includes(`/atp/?course=${LS}`) && site().mail[0].message.includes('Palesa Khumalo shared the annual teaching plan (ATP) of CAPS Grade 11 Life Sciences.'), `the email: ${site().mail[0].message}`);
v = visit('atp', [as(ADVISOR), ...get({ course: LS, did: 'shared' })]);
same([toast(v.html), said(v.html), buttons(v.html)], ["The plan was shared. The course's tutors were emailed.", 'Shared with the tutors on Tuesday 9 February.', ['Add A Week']], 'the plan once shared');
v = visit('atp', [as(ADVISOR), ...get({ course: LS }), ...post('share', LS, 0)]);
expect(toast(v.html) === 'This plan is shared already, or it has no weeks yet.' && site().mail.length === 1, 'a plan was shared twice');
// its tutor reads it and may ask; a VA reads it; the other course's tutor has nothing
v = visit('atp', [as(TUTOR)]);
same([title(v.html), courses(v.html), buttons(v.html), weeks(v.html)[0], asksHead(v.html)], ['CAPS Grade 11 Life Sciences', [], [], `1 Biodiversity of microorganisms | Week of Monday 18 January. Viruses, bacteria, protists and fungi. [Ask For A Change ?course=${LS}&change=1]`, ''], 'the plan for its tutor');
same(thisWeek(v.html), 'Biodiversity of animals | This week, Term 1 Week 2 | Body plans. | Assessment: Assignment: comparing body plans', 'the week of today for the tutor');
v = visit('atp', [as(VA)]);
same([title(v.html), weeks(v.html).length, weeks(v.html).every(w => w.endsWith('[read]')), buttons(v.html)], ['CAPS Grade 11 Life Sciences', 3, true, []], 'the plan for a VA');
same(empty(visit('atp', [as(TUTOR2)]).html), 'No ATP has been shared for your course yet.', 'the other course\'s tutor');
// a change after sharing says who made it and when
visit('atp', [as(STAFF), ...get({ course: LS, week: 1 }), ...post('week', LS, 1, { term: 1, from: '2027-01-18', topic: 'Biodiversity of microorganisms', covers: 'Viruses and bacteria.' }, STAFF)], '2027-02-10T09:30');
v = visit('atp', [as(TUTOR)], '2027-02-10T10:00');
same(said(v.html), 'Shared with the tutors on Tuesday 9 February. Last changed today at 09:30 by Site Owner.', 'what a changed plan says');
same(site().mail.length, 1, 'emails after a change to a shared plan');
// a course with no tutor yet
M.site = site(); plan(M, 9002, MA, [week('2027-01-18', 'Exponents and surds')]); delete M.site.usermeta[TUTOR2];
begin('sharing a plan with no tutor', M.site);
v = visit('atp', [as(STAFF), ...get({ course: MA }), ...post('share', MA, 0, {}, STAFF)]);
same([un(sentTo(v)), site().mail.length], [`/atp/?course=${MA}&did=shared-none`, 1], 'sharing a plan of a course with no tutor');
same(toast(visit('atp', [as(STAFF), ...get({ course: MA, did: 'shared-none' })]).html), 'The plan was shared. No tutor is on this course yet.', 'what is said then');

// ---------- a tutor asks, the Subject Advisor answers ----------
M = team(X => plan(X, 9001, LS, three, { shared: SHARED, changed: SHARED }));
begin('asking for a change', M.site);
v = visit('atp', [as(TUTOR), ...get({ course: LS, change: 2 })]);
same(sheet(v.html), 'Ask For A Change | Term 1 Week 2, Biodiversity of animals', 'the form to ask');
expect(v.html.includes('It goes to the Subject Advisor, who answers here and by email.'), 'who the request goes to is not said');
v = visit('atp', [as(TUTOR), ...get({ course: LS, change: 2 }), ...post('ask', LS, 2, { text: '' }, TUTOR)]);
same(errs(v.html), ['Say what should change first.'], 'a request with no words');
v = visit('atp', [as(TUTOR), ...get({ course: LS, change: 2 }), ...post('ask', LS, 2, { text: 'Could the six phyla move a week later?' }, TUTOR)]);
same(un(sentTo(v)), `/atp/?course=${LS}&did=asked`, 'after asking');
same(mails(), ['palesa.khumalo@example.com | ATP change asked for: CAPS Grade 11 Life Sciences'], 'who is emailed about a request');
expect(/Sipho Mokoena asked for a change to the ATP of CAPS Grade 11 Life Sciences, Term 1 Week 2 \(Biodiversity of animals\):\n\nCould the six phyla move a week later\?/.test(site().mail[0].message) && /\/atp\/\?course=caps-11-life-sciences&ask=\d+/.test(site().mail[0].message), `the email: ${site().mail[0].message}`);
const askId = records('sxp_atp_ask')[0];
v = visit('atp', [as(TUTOR), ...get({ course: LS, did: 'asked' })]);
same([toast(v.html), asksHead(v.html), asks(v.html)], ['Your request was sent to the Subject Advisor.', 'Your Requests', ['Term 1 Week 2, Biodiversity of animals | You asked today at 14:10: Could the six phyla move a week later? | wait: Waiting']], 'the request for the tutor');
v = visit('atp', [as(TUTOR), ...get({ course: LS, change: 2 }), ...post('ask', LS, 2, { text: 'Again' }, TUTOR)]);
same(errs(v.html), ['You asked for a change to this week already. It waits for an answer.'], 'the same week asked about twice');
// nobody else asks: its writers change the plan, a VA reads, another course's tutor has no plan
for (const who of [ADVISOR, VA, TUTOR2, STAFF]) visit('atp', [as(who), ...get({ course: LS, change: 1 }), ...post('ask', LS, 1, { text: 'Not mine to ask' }, who)]);
same(records('sxp_atp_ask').length, 1, 'requests kept');
expect(asksHead(visit('atp', [as(VA)]).html) === '', 'a VA sees what tutors asked');
// Home's row for the Subject Advisor, and the request on the page
same(home(visit('dashboard', [as(ADVISOR)]).html).filter(r => /ATP/.test(r)), [`1 ATP Change To Answer | Sipho Mokoena asked for a change to the plan of CAPS Grade 11 Life Sciences. | Open ATPs /atp/?course=${LS}`], 'the row on the Subject Advisor\'s Home');
expect(!home(visit('dashboard', [as(STAFF)]).html).some(r => /ATP/.test(r)) && !home(visit('dashboard', [as(TUTOR)]).html).some(r => /ATP/.test(r)), 'the row is on a Home it does not belong on');
v = visit('atp', [as(ADVISOR), ...get({ course: LS })]);
same([asksHead(v.html), asks(v.html)], ['Changes Asked For', [`Term 1 Week 2, Biodiversity of animals | Sipho Mokoena asked today at 14:10: Could the six phyla move a week later? | Answer ?course=${LS}&ask=${askId}`]], 'the request for the Subject Advisor');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, ask: askId })]);
same(sheet(v.html), 'Answer The Request | Sipho Mokoena, Term 1 Week 2', 'the form to answer');
expect(/<dt>Asked<\/dt><dd>Could the six phyla move a week later\?<\/dd>/.test(v.html), 'the request is not in the form');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, ask: askId }), ...post('answer', LS, askId, { reply: 'It stays.' })], '2027-02-10T08:30');
same(errs(v.html), ['Choose your answer first.'], 'an answer with nothing chosen');
expect(/<textarea id="a-reply"[^>]*>It stays\.<\/textarea>/.test(v.html), 'the reply typed is not kept');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, ask: askId }), ...post('answer', LS, askId, { what: 'kept', reply: '' })], '2027-02-10T08:30');
same([errs(v.html), /value="kept" checked/.test(v.html)], [['Write a reply to the tutor first.'], true], 'an answer with no reply');
for (const who of [VA, TUTOR, TUTOR2]) visit('atp', [as(who), ...get({ course: LS, ask: askId }), ...post('answer', LS, askId, { what: 'changed', reply: 'Not mine to answer' }, who)]);
same(meta(askId, 'state'), 'asked', 'the request after people who may not answer tried');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, ask: askId }), ...post('answer', LS, askId, { what: 'kept', reply: 'The test stays in the last week of term.' })], '2027-02-10T08:30');
same(un(sentTo(v)), `/atp/?course=${LS}&did=answered`, 'after answering');
same(mails()[1], 'sipho@example.com | Your ATP request was answered: CAPS Grade 11 Life Sciences', 'who is emailed the answer');
expect(/Palesa Khumalo answered your request about the ATP of CAPS Grade 11 Life Sciences, Term 1 Week 2\.\n\nThe plan stays as it is\.\n\nThe test stays in the last week of term\./.test(site().mail[1].message), `the email: ${site().mail[1].message}`);
v = visit('atp', [as(TUTOR), ...get({ course: LS })], '2027-02-10T09:00');
same(asks(v.html), ['Term 1 Week 2, Biodiversity of animals | You asked on Tuesday 9 February at 14:10: Could the six phyla move a week later? | Palesa Khumalo answered today at 08:30: The test stays in the last week of term. | off: Kept As It Is'], 'the answer for the tutor');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, did: 'answered' })], '2027-02-10T09:00');
same([toast(v.html), asks(v.html).map(a => a.split(' | ').pop())], ['Your answer was sent to the tutor.', ['off: Kept As It Is']], 'the request once answered');
v = visit('atp', [as(ADVISOR), ...get({ course: LS }), ...post('answer', LS, askId, { what: 'changed', reply: 'Twice' })], '2027-02-10T09:00');
expect(toast(v.html) === 'This request was answered already.' && site().mail.length === 2, 'a request was answered twice');
expect(home(visit('dashboard', [as(ADVISOR)], '2027-02-10T09:00').html).every(r => !/ATP/.test(r)), 'Home still has the row once the request is answered');
// the tutor may ask about the same week again, and a week that is removed leaves the request standing
visit('atp', [as(TUTOR), ...get({ course: LS, change: 3 }), ...post('ask', LS, 3, { text: 'Could respiration start a week earlier?' }, TUTOR)], '2027-02-10T09:10');
visit('atp', [as(ADVISOR), ...get({ course: LS, week: 3 }), ...post('remove', LS, 3)], '2027-02-10T09:20');
v = visit('atp', [as(ADVISOR), ...get({ course: LS })], '2027-02-10T09:30');
same(asks(v.html)[0].split(' | ')[0], 'A week no longer in the plan', 'a request about a week that was removed');
v = visit('atp', [as(ADVISOR), ...get({ course: LS, ask: records('sxp_atp_ask')[1] })], '2027-02-10T09:30');
same(sheet(v.html), 'Answer The Request | Sipho Mokoena, a week no longer in the plan', 'answering it');

// ---------- a subject with no Subject Advisor ----------
M = team(X => plan(X, 9002, MA, [week('2027-02-08', 'Equations and inequalities')], { shared: SHARED, changed: SHARED, by: STAFF }));
begin('a subject with no Subject Advisor', M.site);
v = visit('atp', [as(TUTOR2), ...get({ course: MA, change: 1 })]);
expect(v.html.includes('It goes to the directors, who answer here and by email.'), 'who the request goes to is not said');
v = visit('atp', [as(TUTOR2), ...get({ course: MA, change: 1 }), ...post('ask', MA, 1, { text: 'One more week on inequalities, please.' }, TUTOR2)]);
same([un(sentTo(v)), mails()], [`/atp/?course=${MA}&did=asked-us`, ['owner@example.com | ATP change asked for: CAPS Grade 11 Mathematics']], 'a request about a course with no Subject Advisor');
same(toast(visit('atp', [as(TUTOR2), ...get({ course: MA, did: 'asked-us' })]).html), 'Your request was sent to the directors.', 'what the tutor is told');
same(home(visit('dashboard', [as(STAFF)]).html).filter(r => /ATP/.test(r)), [`1 ATP Change To Answer | Kagiso Molefe asked for a change to the plan of CAPS Grade 11 Mathematics. | Open ATPs /atp/?course=${MA}`], 'the row on a director\'s Home');
expect(home(visit('dashboard', [as(ADVISOR)]).html).every(r => !/ATP/.test(r)), 'the Life Sciences Subject Advisor has the Mathematics row');
const id2 = records('sxp_atp_ask')[0];
v = visit('atp', [as(STAFF), ...get({ course: MA, ask: id2 }), ...post('answer', MA, id2, { what: 'changed', reply: 'Agreed. Functions move a week on.' }, STAFF)]);
same([un(sentTo(v)), mails()[1], meta(id2, 'state')], [`/atp/?course=${MA}&did=answered`, 'kagiso.molefe@example.com | Your ATP request was answered: CAPS Grade 11 Mathematics', 'changed'], 'a director answers');
v = visit('atp', [as(TUTOR2)]);
same(asks(v.html).map(a => a.split(' | ').pop()), ['ok: Changed'], 'the answer for the tutor');
// no email carries a file, a link to a meeting or an address
expect(site().mail.every(m => !/teams\.microsoft|https?:\/\/[^\s]*\.(pdf|docx?)\b|@example\.com/.test(m.message)), 'an email carries something it should not');

console.log(`atp cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
