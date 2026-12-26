// What a parent's account does, checked on what the WordPress stand-in (shim.php) produces: how staff link a parent's
// account to a learner under WP Admin, Users (every refusal and its words), which learner a parent's account sees,
// and the parent's dashboard (Proposed, 12 Dec). No browser is needed (the pages beside the mock's are in compare-parent.js).
// Usage: node site/tests/parent-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { empty, LEARNER, siteFromMock, addParentNews, mockSlots } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.mkdirSync(out, { recursive: true });

const PARENT = 41;     // the stand-in's parent, Nomsa Nkosi, with the role Parent (dash-data.js has it too)
let stories = 0, visits = 0, story = '', db = '';
const errors = [];
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `story-${stories}`, 'site.json'); fs.mkdirSync(path.dirname(db), { recursive: true }); fs.writeFileSync(db, JSON.stringify(site)); }
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const change = fn => { const s = site(); fn(s); fs.writeFileSync(db, JSON.stringify(s)); };
function visit(args = [], view = 'named') {
  const file = path.join(out, `visit-${++visits}.html`);
  const clock = args.some(a => a.startsWith('now=')) ? [] : ['now=2027-02-09T14:10'];
  const run = spawnSync('php', [shim, theme, view, file, `db=${db}`, 'tutor', ...clock, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the page gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const answers = v => { try { return JSON.parse(v.html.replace(/^JSON /, '')); } catch (e) { errors.push(`${story}: no answer: ${v.html.slice(0, 200)} ${v.log.slice(0, 200)}`); return []; } };
const ask = (who, ...calls) => answers(visit([`user=${who}`, ...calls.map(c => `ask=${c}`)]));
const linkOf = id => ((site().usermeta || {})[id] || {}).sxp_parent_of;
const NONCE = require('crypto').createHash('md5').update('shim-nonce' + 'sxp_parent_of').digest('hex');
// staff send an account's screen with "Parent Of" filled in (and a role chosen, when `role` is given)
const save = (id, typed, role, who = 'staff', more = []) => answers(visit([`user=${who}`, `post=sxp_parent_of:${typed}`, `post=sxp_parent_nonce:${NONCE}`, ...(role ? [`post=role:${role}`] : []), ...more, `ask=shim_user_screen_save:${id}`]))[0];

// ---------- which learner a parent's account sees ----------
begin('which learner a parent sees');
let [child] = ask('staff', `sxp_parent_child:${PARENT}`);
expect(child === 0, `a parent with no learner yet sees ${child}`);
change(s => { s.usermeta = s.usermeta || {}; s.usermeta[PARENT] = { sxp_parent_of: LEARNER }; });
[child] = ask('staff', `sxp_parent_child:${PARENT}`);
expect(child === LEARNER, `a parent linked to Thabo sees ${child}`);
// the link counts only on an account with the role Parent, and only to a learner's account that still is one
for (const [what, fn] of [
  ['the parent\'s role taken away', s => { s.users = { [PARENT]: { roles: ['subscriber'] } }; }],
  ['the learner made staff', s => { s.users = { [LEARNER]: { roles: ['administrator'] } }; }],
  ['the learner made a tutor', s => { s.users = { [LEARNER]: { roles: ['tutor_instructor'] } }; }],
  ['the learner made a Subject Advisor', s => { s.users = { [LEARNER]: { roles: ['sxp_subject_advisor'] } }; }],
  ['the learner made a parent', s => { s.users = { [LEARNER]: { roles: ['sxp_parent'] } }; }],
  ['the learner\'s account deleted', s => { s.usermeta[PARENT].sxp_parent_of = 99; }],
  ['linked to the parent\'s own account', s => { s.usermeta[PARENT].sxp_parent_of = PARENT; }],
  ['linked to staff', s => { s.usermeta[PARENT].sxp_parent_of = 1; }],
  ['linked to a tutor', s => { s.usermeta[PARENT].sxp_parent_of = 31; }],
  ['linked to a Subject Advisor', s => { s.usermeta[PARENT].sxp_parent_of = 51; }],
]) {
  begin(`which learner a parent sees: ${what}`);
  change(s => { s.usermeta = { [PARENT]: { sxp_parent_of: LEARNER } }; fn(s); });
  [child] = ask('staff', `sxp_parent_child:${PARENT}`);
  expect(child === 0, `${what}: the parent sees ${child}`);
}
begin('a learner with a link of their own');
change(s => { s.usermeta = { [LEARNER]: { sxp_parent_of: 31 } }; });
[child] = ask('staff', `sxp_parent_child:${LEARNER}`, `sxp_is_parent:${LEARNER}`, `sxp_is_parent:${PARENT}`);
expect(child === 0, `a learner's account with a link counts as a parent's: ${child}`);

// ---------- the account's screen in WP Admin ----------
begin('Parent Of on an account\'s screen');
let v = visit(['user=staff', `admin-page=sxp_parent_profile_box:user${PARENT}`]);
const box = html => (html.match(/<input type="email" class="regular-text" id="sxp-parent-of" name="sxp_parent_of" value="([^"]*)">/) || [null, '(no box)'])[1];
expect(/<h2>ScienceXperts<\/h2>/.test(v.html) && box(v.html) === '' && /<label for="sxp-parent-of">Parent Of<\/label>/.test(v.html) && v.html.includes(`value="${NONCE}"`), `the parent's screen: ${v.html.slice(0, 400)}`);
expect(/For an account with the role Parent: the learner's email, as on the learner's account\. The parent sees that learner's courses, timetable, announcements and marks, and cannot join a lesson or hand in work\. Leave it empty for any other account\./.test(v.html), 'the line under Parent Of');
v = visit(['user=staff', 'admin-page=sxp_parent_profile_box:user-new']);
expect(box(v.html) === '', `Add New User has Parent Of: ${box(v.html)}`);
// only staff who may edit accounts see it
for (const who of ['learner', 'tutor', 'parent']) {
  v = visit([`user=${who}`, `admin-page=sxp_parent_profile_box:user${PARENT}`]);
  expect(v.html.trim() === '', `${who} sees the ScienceXperts box: ${v.html.slice(0, 80)}`);
}

// saving: the learner's email is kept as the learner's account
expect(save(PARENT, 'Thabo@Example.com') === '' && linkOf(PARENT) === LEARNER, `saving Thabo's email: kept ${linkOf(PARENT)}`);
v = visit(['user=staff', `admin-page=sxp_parent_profile_box:user${PARENT}`]);
expect(box(v.html) === 'thabo@example.com', `the box after saving: ${box(v.html)}`);
// the learner's screen names the parent instead, and has no Parent Of
v = visit(['user=staff', `admin-page=sxp_parent_profile_box:user${LEARNER}`]);
expect(/<th scope="row">Parent<\/th><td>Nomsa Nkosi \(nomsa@example\.com\)<p class="description">This parent's account sees this learner's dashboard\.<\/p>/.test(v.html) && box(v.html) === '(no box)', `the learner's screen: ${v.html.slice(0, 500)}`);
// every refusal: nothing is saved, and the screen says why
for (const [what, id, typed, role, words] of [
  ['an email nobody has', PARENT, 'nobody@example.com', '', 'Parent Of: no account has the email nobody@example.com. Make the learner\'s account first, then type the email it has.'],
  ['not an email', PARENT, 'thabo', '', 'Parent Of: no account has the email thabo. Make the learner\'s account first, then type the email it has.'],
  ['a tutor\'s email', PARENT, 'sipho@example.com', '', 'Parent Of: sipho@example.com is not a learner\'s account.'],
  ['staff\'s email', PARENT, 'owner@example.com', '', 'Parent Of: owner@example.com is not a learner\'s account.'],
  ['the parent\'s own email', PARENT, 'nomsa@example.com', '', 'Parent Of: nomsa@example.com is not a learner\'s account.'],
  ['on an account that is not a parent\'s', LEARNER, 'thabo@example.com', '', 'Parent Of is only for an account with the role Parent. Choose Parent under Role, or leave Parent Of empty.'],
  ['with another role chosen on the screen', PARENT, 'thabo@example.com', 'subscriber', 'Parent Of is only for an account with the role Parent. Choose Parent under Role, or leave Parent Of empty.'],
]) {
  begin(`Parent Of refused: ${what}`);
  const said = save(id, typed, role);
  expect(said === words && linkOf(id) === undefined && !(site().users || {})[id], `${what}: "${said}", kept ${linkOf(id)}`);
}
// a learner's account made a parent's on the same screen: the role chosen there counts
begin('Parent Of with the role Parent chosen on the screen');
change(s => { s.users = { 31: { roles: ['subscriber'] } }; });
expect(save(31, 'thabo@example.com', 'sxp_parent') === '' && linkOf(31) === LEARNER, `a new parent by role: kept ${linkOf(31)}`);
// emptying the box removes the link; a screen sent without the box, or with a wrong nonce, changes nothing
begin('Parent Of emptied, or not sent');
change(s => { s.usermeta = { [PARENT]: { sxp_parent_of: LEARNER } }; });
let said = answers(visit(['user=staff', `ask=shim_user_screen_save:${PARENT}`]))[0];
expect(said === '' && linkOf(PARENT) === LEARNER, `a screen without Parent Of: "${said}", kept ${linkOf(PARENT)}`);
said = answers(visit(['user=staff', 'post=sxp_parent_of:', 'post=sxp_parent_nonce:wrong', `ask=shim_user_screen_save:${PARENT}`]))[0];
expect(said === '' && linkOf(PARENT) === LEARNER, `a wrong nonce: "${said}", kept ${linkOf(PARENT)}`);
expect(save(PARENT, '') === '' && linkOf(PARENT) === undefined, `emptied: kept ${linkOf(PARENT)}`);
// the role taken away on the screen with the box still filled in: refused, so the link cannot outlive the role unseen
change(s => { s.usermeta = { [PARENT]: { sxp_parent_of: LEARNER } }; });
said = save(PARENT, 'thabo@example.com', 'subscriber');
expect(/^Parent Of is only for an account with the role Parent/.test(said) && linkOf(PARENT) === LEARNER, `the role changed with the link kept: "${said}"`);
// someone who may not edit accounts cannot set a link, whatever they send
begin('Parent Of sent by someone else');
for (const who of ['learner', 'parent', 'tutor']) {
  said = save(PARENT, 'thabo@example.com', '', who);
  expect(linkOf(PARENT) === undefined, `${who} set a link: "${said}", kept ${linkOf(PARENT)}`);
}
// Add New User: the account is made with the role Parent and the link at once
begin('Add New User with Parent Of');
said = save(0, 'thabo@example.com', 'sxp_parent', 'staff', ['post=email:mother@example.org']);
expect(said === '' && linkOf(42) === LEARNER, `a new parent's account: "${said}", kept ${linkOf(42)}`);
[child] = ask('staff', 'sxp_parent_child:42');
expect(child === LEARNER, `the new parent sees ${child}`);
begin('Add New User with Parent Of and another role');
said = save(0, 'thabo@example.com', 'subscriber', 'staff', ['post=email:someone@example.org']);
expect(/^Parent Of is only for an account with the role Parent/.test(said) && !(site().users || {})[42], `a new learner with Parent Of: "${said}"`);

// the role is added once, with nothing but reading
begin('the role Parent');
visit(['user=learner', 'slug=help']);
expect(JSON.stringify(site().roles.sxp_parent) === '{"label":"Parent","caps":{"read":true}}' && Object.keys(site().roles).sort().join() === 'sxp_advisor_tutor,sxp_applicant,sxp_parent,sxp_subject_advisor,sxp_va', `the role kept: ${JSON.stringify(site().roles)}`);

// ===================== the parent's dashboard =====================
// The mock's learner and parent: Nomsa linked to Thabo, the mock's courses, timetable and announcements (the ones for
// parents among them), at the mock's moment (Tuesday 9 February 2027, 14:10) unless a visit names another.
const mockSite = () => { const m = siteFromMock(); addParentNews(m.site, m.next, m.SXP); return m.site; };
const page = (slug, more = []) => visit([`slug=${slug}`, ...more]);
const asParent = (slug, more = []) => page(slug, ['user=parent', ...more]);
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const h1 = html => unescape((html.match(/<header class="topbar">\s*<div>\s*<h1>([^<]*)<\/h1>/) || [])[1] || '');
const sub = html => unescape((html.match(/<p class="sub">([^<]*)<\/p>/) || [])[1] || '');
const menu = html => [...((html.match(/<nav aria-label="Dashboard">([\s\S]*?)<\/nav>/) || [])[1] || '').matchAll(/<a data-key="([^"]*)"( aria-disabled="true")?/g)].map(m => m[1] + (m[2] ? ' off' : '')).join();
const bar = html => [...((html.match(/<nav class="tabbar" aria-label="Dashboard">([\s\S]*?)<\/nav>/) || [])[1] || '').matchAll(/<a data-key="([^"]*)"( aria-disabled="true")?/g)].map(m => m[1] + (m[2] ? ' off' : '')).join();
const heads = html => [...html.matchAll(/<div class="sec-head"><h2>([^<]*)<\/h2>/g)].map(m => unescape(m[1])).join(', ');
const teams = html => /teams\.microsoft\.com/.test(html);
const SAFE = 'the Teams link';

begin('the parent\'s Home', mockSite());
let p = asParent('dashboard');
expect(/<body class="[^"]*\bdash\b[^"]*" data-role="parent">/.test(p.html), 'the page is not marked as a parent\'s');
expect(h1(p.html) === 'Good afternoon, Nomsa' && sub(p.html) === 'Parent of Thabo Nkosi, CAPS Grade 11', `the top: "${h1(p.html)}", "${sub(p.html)}"`);
expect(menu(p.html) === 'home,courses,timetable,announcements,assessments,resources,subscription', `the menu: ${menu(p.html)}`);
expect(bar(p.html) === 'home,courses,timetable,subscription', `the phone's bar: ${bar(p.html)}`);
// with no package on the website, Home holds no payment notice and no Subscription part (with one: billing-cases.js)
expect(!/id="pay-notice"|<h2>Subscription<\/h2>/.test(p.html), 'Home speaks of a subscription while there is no package');
expect(heads(p.html) === "Upcoming Live Lessons, Announcements, Thabo's Courses", `the parts: ${heads(p.html)}`);
expect(!/tour-link|data-tour/.test(p.html), 'a parent has the tour');
expect(/<section class="next"><div><h2>Life Sciences<\/h2>\s*<p>Thabo&#039;s next live lesson is today, 18:00 to 19:30<\/p><\/div>\s*<button class="btn" type="button" data-i="0" data-key="caps-11-life-sciences@\d+">Class Details<\/button><\/section>/.test(p.html), `the next live lesson: ${(p.html.match(/<section class="next[\s\S]*?<\/section>/) || [''])[0]}`);
// Class Details holds the lesson, and neither the joining line nor Join
const sheet = (p.html.match(/<template id="class-0">([\s\S]*?)<\/template>/) || [])[1] || '';
expect(/<h2 id="class-title">CAPS Grade 11 Life Sciences<\/h2>/.test(sheet) && !/sheet-foot|Join|join/.test(sheet), `Class Details: ${sheet}`);
// the announcements sent to parents, the latest two; and the number of new ones is the parent's own
const posts = html => [...html.matchAll(/<article class="card post" id="a\d+">[\s\S]*?<h3>([^<]*)<\/h3>/g)].map(m => unescape(m[1]));
expect(posts(p.html).join(' | ') === 'Calculator needed on Friday | Term 1 test dates', `the announcements: ${posts(p.html).join(' | ')}`);
expect(/data-key="announcements" href="\/announcements\/"><svg[^>]*>[\s\S]*?<\/svg>Announcements<span class="count" data-ann-count aria-label="2 new">2<\/span>/.test(p.html), 'the number of new announcements is not 2');
// the courses: View Course, the next live lesson, no Continue
// a course's card (owner, 26 Dec): its picture, its name, how many topics and the way in; no progress on the card
const cards = html => [...html.matchAll(/<article class="card course has-cv" style="--sub:#[0-9a-f]{6}">\s*<a class="cv art" href="([^"]*)"[^>]*><img [^>]*><\/a>[\s\S]*?<h3><a href="[^"]*">([^<]*)<\/a><\/h3>[\s\S]*?<div class="foot"><span>([^<]*)<\/span><a class="btn btn-blue" href="([^"]*)">([^<]*)<\/a>/g)].map(m => `${m[2]}: ${m[3]}, ${m[5]}${m[1] === m[4] ? '' : ' (the picture and the button lead to different places)'}`);
expect(cards(p.html).join(' | ') === 'CAPS Grade 11 Mathematics: 8 topics, View Course | CAPS Grade 11 Life Sciences: 10 topics, View Course' && !/class="bar"|lessons done/.test(p.html.split('<div class="courses"')[1].split('</section>')[0]), `the course cards: ${cards(p.html).join(' | ')}`);
expect((p.html.match(/Next live lesson <b>/g) || []).length === 2, 'the cards do not say when the next live lesson is');
// once joining is open, and during the lesson: still no link anywhere on the page, and no asking again every minute
for (const now of ['2027-02-09T17:50', '2027-02-09T18:20']) {
  p = asParent('dashboard', [`now=${now}`]);
  expect(!teams(p.html), `at ${now} the page holds ${SAFE}`);
  const clock = JSON.parse((p.html.match(/<script type="application\/json" id="live-clock">([^<]*)<\/script>/) || [])[1] || '{}');
  expect(clock.change && clock.change - clock.now > 60, `at ${now} the page asks for itself again in ${clock.change - clock.now} seconds`);
}
p = asParent('dashboard', ['now=2027-02-09T18:20']);
expect(/<p>Thabo&#039;s live lesson is on now, until 19:30<\/p>/.test(p.html), 'during the lesson the box does not say it is on now');
// the learner's own Home is as it was
p = page('dashboard', ['user=learner', 'now=2027-02-09T17:50']);
expect(/data-role="learner"/.test(p.html) && teams(p.html) && h1(p.html) === 'Good afternoon, Thabo' && /tour-link/.test(p.html), 'the learner\'s Home changed');
// staff get the team's Home (owner, 18 Dec), never a parent's
p = page('dashboard', ['user=staff']);
expect(/data-role="team"/.test(p.html) && !/data-role="parent"/.test(p.html), 'staff did not get the team\'s Home');

begin('a parent with no learner yet', mockSite());
change(s => { delete s.usermeta[PARENT].sxp_parent_of; });
p = asParent('dashboard');
expect(h1(p.html) === 'Good afternoon, Nomsa' && sub(p.html) === '' && heads(p.html) === 'Upcoming Live Lessons, Announcements, Courses', `the top and parts: "${sub(p.html)}", ${heads(p.html)}`);
expect(/<div class="card empty">Your child&#039;s courses will show here once we have linked your account to theirs\.<\/div>/.test(p.html) && /No Live Lessons In The Next 7 Days<\/h2><p>The timetable shows the full term\.<\/p>/.test(p.html), 'the lines for no learner');
// the announcements for everyone sent to parents still show
expect(posts(p.html).join(' | ') === 'Term 1 test dates | Please join live lessons early', `the announcements with no learner: ${posts(p.html).join(' | ')}`);
for (const slug of ['my-courses', 'timetable', 'assessments', 'resources', 'help', 'live-lessons', 'announcements']) {
  p = asParent(slug);
  expect(!/Thabo/.test(p.html) && !/REDIRECT/.test(p.html), `${slug} with no learner: ${h1(p.html)}`);
}
// a learner with a parent's link of their own is still a learner
begin('a learner with a link', mockSite());
change(s => { s.usermeta[LEARNER].sxp_parent_of = 31; });
p = page('dashboard', ['user=learner']);
expect(/data-role="learner"/.test(p.html) && h1(p.html) === 'Good afternoon, Thabo' && sub(p.html) === 'CAPS Grade 11', `a learner with a link: "${h1(p.html)}", "${sub(p.html)}"`);

begin('the parent\'s other pages', mockSite());
p = asParent('my-courses');
expect(h1(p.html) === "Thabo's Courses" && cards(p.html).length === 2 && /class="active"[^>]*>|data-key="courses" href="\/my-courses\/" class="active"/.test(p.html), `My Courses: "${h1(p.html)}", ${cards(p.html).length} cards`);
// a course's topics for a parent (owner, 26 Dec): the learner's progress, topic by topic; the way back names the learner
p = asParent('my-courses', ['get=course:caps-11-mathematics']);
expect(h1(p.html) === 'CAPS Grade 11 Mathematics' && /<div class="topics-top"><a class="tl-back" href="\/my-courses\/"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"\/><\/svg><span>Thabo&#039;s Courses<\/span><\/a><p>8 topics\. 14 of 31 lessons done\.<\/p><\/div>/.test(p.html) && (p.html.match(/<article class="card course">/g) || []).length === 8 && (p.html.match(/>Open Topic<\/a>/g) || []).length === 8, `a course's topics for a parent: "${h1(p.html)}", ${(p.html.match(/<article class="card course">/g) || []).length} topics`);
p = asParent('timetable');
expect(h1(p.html) === 'Timetable For The Week' && /<p>Thabo&#039;s subjects are in bold\.<\/p>/.test(p.html) && /<span class="sr">Thabo&#039;s subject<\/span>/.test(p.html), 'the timetable\'s words for a parent');
expect(/This is the timetable for every subject in Thabo&#039;s grade\. Lessons run on Microsoft Teams, and learners can join 15 to 20 minutes before a lesson starts\. The timetable is set by the ScienceXperts admin team; you will see changes here as soon as they are made\./.test(p.html), 'the timetable\'s note for a parent');
expect(/Thabo Nkosi&#039;s subjects are in bold|Thabo Nkosi\\u0027s subjects are in bold|Thabo Nkosi's subjects are in bold/.test(p.html), 'the PDF does not name Thabo');
p = asParent('resources');
expect(h1(p.html) === "Thabo's Resources" && /It is on the lesson('|&#039;)s page in <a href="\/my-courses\/">Courses<\/a>\./.test(p.html), `Resources: "${h1(p.html)}"`);
p = asParent('assessments');
const rows = html => [...html.matchAll(/<li class="as-row"[^>]*>[\s\S]*?<h3>([^<]*)<\/h3><p>([^<]*)<\/p>[\s\S]*?<a class="(btn[^"]*)"( aria-disabled="true"| href="[^"]*")>([^<]*)<\/a>/g)].map(m => `${unescape(m[1])} [${m[3]}${m[4].startsWith(' aria') ? ' off' : ''} ${m[5]}]`);
// View opens our own page for each one, where the parent reads and hands nothing in (assess-do-cases.js)
expect(h1(p.html) === "Thabo's Assessments" && rows(p.html).length === 5 && rows(p.html).every(r => / \[btn btn-ghost View\]$/.test(r)) && (p.html.match(/href="\/assessment\/\?id=\d+&amp;from=assessments">View</g) || []).length === 5, `Assessments: "${h1(p.html)}", ${rows(p.html).join(' | ')}`);
expect(!/Start Quiz|Open Assignment|your tutor&#039;s mark/.test(p.html), 'a parent is asked to start or open something');
p = page('assessments', ['user=learner']);
expect(/Start Quiz|Open Assignment/.test(p.html) && h1(p.html) === 'Assessments', 'the learner\'s Assessments changed');
p = asParent('live-lessons', ['now=2027-02-09T17:50']);
expect(!teams(p.html) && !/class="btn (soon|later)"/.test(p.html) && /<div class="lesson" role="button"/.test(p.html), `Upcoming Live Lessons holds ${SAFE} or Join`);
p = asParent('help');
const faq = html => [...html.matchAll(/<summary><span>([^<]*)<\/span>/g)].map(m => unescape(m[1])).join(' | ');
expect(faq(p.html) === 'How do I see how Thabo is doing? | How do I change my details or my password?' && !/help-tour/.test(p.html), `Help: ${faq(p.html)}`);
expect(/Courses shows how far Thabo is in each course\. Assessments shows every quiz and assignment, with the marks and the tutor&#039;s feedback\./.test(p.html), 'Help\'s answer for a parent');
p = asParent('account-settings');
const rowsOf = html => [...html.matchAll(/<div><dt>([^<]*)<\/dt><dd(?: class="dots")?>([^<]*)<\/dd><\/div>/g)].map(x => `${x[1]} ${unescape(x[2])}`).join('; ');
expect(rowsOf(p.html).startsWith('Full Name Nomsa Nkosi; WhatsApp Number Not added yet; Email nomsa@example.com'), `Account Settings: ${rowsOf(p.html)}`);
// the parent's number from the learner's registration, only when it names the parent's email
change(s => { s.posts[900] = { type: 'sxp_registration', status: 'private', title: 'Thabo Nkosi' }; s.meta[900] = { _sxp_learner_email: 'thabo@example.com', _sxp_learner_phone: '082 555 0101', _sxp_parent_email: 'Nomsa@Example.com', _sxp_parent_phone: '082 555 0142' }; });
expect(rowsOf(asParent('account-settings').html).includes('WhatsApp Number 082 555 0142'), 'the parent\'s number from the registration');
expect(rowsOf(page('account-settings', ['user=learner']).html).includes('WhatsApp Number 082 555 0101'), 'the learner\'s number from the registration');
change(s => { s.meta[900]._sxp_parent_email = 'someone.else@example.com'; });
expect(rowsOf(asParent('account-settings').html).includes('WhatsApp Number Not added yet'), 'a registration naming another parent gave its number');
// opening Announcements: the parent's list, and only the parent's own "seen" moves
const before = site().usermeta;
p = asParent('announcements');
expect(posts(p.html).length === 5 && posts(p.html)[3] === 'Following your child on the dashboard', `the parent's announcements: ${posts(p.html).join(' | ')}`);
expect(!posts(p.html).includes('Before tonight\'s class'), 'a parent reads an announcement sent to learners only');
const seen = site().usermeta;
expect(seen[PARENT].sxp_announcements_seen > before[PARENT].sxp_announcements_seen && seen[LEARNER].sxp_announcements_seen === before[LEARNER].sxp_announcements_seen, `seen: parent ${before[PARENT].sxp_announcements_seen} to ${seen[PARENT].sxp_announcements_seen}, learner ${before[LEARNER].sxp_announcements_seen} to ${seen[LEARNER].sxp_announcements_seen}`);
p = page('announcements', ['user=learner']);
expect(!posts(p.html).includes('Following your child on the dashboard'), 'a learner reads an announcement sent to parents only');

// the course page: the learner's lessons, without Mark As Complete or Join; a quiz leads to Assessments
begin('the parent on the course page', mockSite());
const idOf = title => Number(Object.keys(site().posts).find(id => site().posts[id].title === title && site().posts[id].type !== 'attachment'));
const BODY = idOf('Body plans'), KEY = idOf('Key words for body plans'), QUIZ = idOf('Body plans quiz');
p = asParent(`step:${BODY}`, ['now=2027-02-09T17:50']);
expect(/<body class="[^"]*\bdash cpage\b[^"]*" data-role="parent">/.test(p.html), 'a parent does not get the course page on the learner\'s lesson');
expect(!/done-form|done-btn/.test(p.html) && !teams(p.html), `the course page holds Mark As Complete, Completed or ${SAFE}`);
expect(/<div class="live"><div><b>Next Live Lesson: Today at 18:00<\/b><\/div><\/div>/.test(p.html), 'the next live lesson under the recording');
p = page(`step:${BODY}`, ['user=learner', 'now=2027-02-09T17:50']);
expect(teams(p.html) && /done-form|done-btn/.test(p.html), 'the learner\'s course page changed');
p = asParent(`step:${KEY}`);
expect(/data-role="parent"/.test(p.html) && !/done-form|done-btn/.test(p.html), 'a lesson the learner finished');
p = asParent(`step:${QUIZ}`);
// a quiz our own page shows is a step on the course page for a parent too, with View and nothing to start
expect(/data-role="parent"/.test(p.html) && /<div class="live assess"><div><b>5 multiple choice questions<\/b><span>Thabo has not started this quiz yet\.<\/span><\/div><a class="btn btn-ghost" href="\/assessment\/\?id=\d+">View<\/a><\/div>/.test(p.html) && !/Start Quiz|done-form|done-btn/.test(p.html), `a quiz leads a parent to "${(p.html.match(/^REDIRECT (.*)$/m) || [])[1] || p.html.slice(0, 60)}"`);
expect(/<a class="btn" href="\/assessment\/\?id=\d+">Start Quiz<\/a>/.test(page(`step:${QUIZ}`, ['user=learner']).html), 'a learner on a quiz does not get the step with Start Quiz');
// a parent whose learner is not in a course is left with Tutor LMS's page, as a learner is
change(s => { s.usermeta[PARENT].sxp_parent_of = 99; });
p = asParent(`step:${BODY}`);
expect(/^TUTOR /.test(p.html), `a parent with no learner on a lesson: ${p.html.slice(0, 60)}`);

// ===================== announcements sent to parents =====================
begin('Send To on an announcement', mockSite());
const ANN = idOf('Term 1 test dates');
p = visit(['user=staff', `admin-page=sxp_announcement_box:${ANN}`]);
const sendTo = html => [...html.matchAll(/<label><input type="radio" name="sxp_ann_to" value="([^"]*)"( checked="checked")?> ([^<]*)<\/label>/g)].map(m => `${m[1]}${m[2] ? '*' : ''} ${m[3]}`).join(', ');
expect(sendTo(p.html) === 'both* Learners and parents, learners Learners only, parents Parents only', `Send To on a saved announcement: ${sendTo(p.html)}`);
expect(/A parent sees the ones sent to parents, for their learner('|&#039;)s grade and subjects\./.test(p.html), 'the line under Send To');
const NEW = 9001;
change(s => { s.posts[NEW] = { type: 'sxp_announcement', status: 'auto-draft', title: '' }; });
expect(sendTo(visit(['user=staff', `admin-page=sxp_announcement_box:${NEW}`]).html).startsWith('both* '), 'a new announcement is not sent to learners and parents');
change(s => { s.posts[NEW] = { type: 'sxp_announcement', status: 'publish', title: 'Old', at: 1800000000 }; s.meta[NEW] = { _sxp_for: 'all', _sxp_text: 'Saved before Send To.' }; });
expect(sendTo(visit(['user=staff', `admin-page=sxp_announcement_box:${NEW}`]).html).startsWith('both Learners and parents, learners* '), 'one saved before Send To is not learners only');
const ANN_NONCE = id => require('crypto').createHash('md5').update('shim-nonce' + 'sxp_announcement_' + id).digest('hex');
const saveAnn = (id, to, who = 'staff') => visit([`user=${who}`, `post=sxp_announcement_nonce:${ANN_NONCE(id)}`, 'post=sxp_ann_text:Words', 'post=sxp_ann_for:all', ...(to === null ? [] : [`post=sxp_ann_to:${to}`]), `ask=do_action:save_post_sxp_announcement,${id}`]);
saveAnn(NEW, 'parents');
expect(site().meta[NEW]._sxp_to === 'parents', `Parents only saved as ${site().meta[NEW]._sxp_to}`);
saveAnn(NEW, 'everyone');
expect(site().meta[NEW]._sxp_to === 'parents', `a choice that cannot be saved as ${site().meta[NEW]._sxp_to}`);
saveAnn(NEW, null);
expect(site().meta[NEW]._sxp_to === 'parents', `no choice sent saved as ${site().meta[NEW]._sxp_to}`);
saveAnn(NEW, 'learners', 'learner');
expect(site().meta[NEW]._sxp_to === 'parents', `a learner changed Send To to ${site().meta[NEW]._sxp_to}`);
// who reads which
const read = (id, reader) => answers(visit(['user=staff', `ask=sxp_announcements_for:${id},${reader}`]))[0].map(a => a.title);
for (const [to, learner, parent] of [['both', true, true], ['learners', true, false], ['parents', false, true], ['', true, false]]) {
  change(s => { if (to) s.meta[NEW]._sxp_to = to; else delete s.meta[NEW]._sxp_to; });
  const l = read(LEARNER, 'learner').includes('Old'), pa = read(LEARNER, 'parent').includes('Old');
  expect(l === learner && pa === parent, `sent to "${to || 'nothing saved'}": learner reads ${l}, parent reads ${pa}`);
}

console.log(`parent cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
