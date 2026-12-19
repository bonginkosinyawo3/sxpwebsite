// What the team's portal does (owner, 18 Dec), checked with the WordPress stand-in (shim.php). No browser is needed.
// The team are an administrator (a director is one, ticked), a tutor and a Subject Advisor. The dashboard is their
// portal: their own Home in place of Tutor LMS's dashboard, the learner's pages for the courses they work with, and
// on each page the way into Tutor LMS or WP Admin where what it shows is changed. This plays who the team are and
// which courses are theirs; the Home (what waits, My Courses, Shortcuts, the menu with Go To Tutor LMS); the course
// page as the team sees it (Add Step, Edit Step, no progress, nothing to mark done, a quiz only described); the
// links on Announcements, Resources and Timetable and who gets each; that nobody else is shown any of it; that the
// team cannot do a learner's work, and only a tutor is given the Microsoft Teams link, for their own lessons; and where a tutor kept out of WP Admin
// is sent instead. Each story starts with its own site.
// Usage: node site/tests/team-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, addResource, addMockResources, addAnnouncement, sast } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10', lms = true) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...(lms ? ['tutor'] : []), `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const ask = (who, ...asks) => { const m = visit('x', [...(who ? [`user=${who}`] : []), ...asks.map(a => `ask=${a}`)]).html.match(/^JSON (.*)$/m); return m ? JSON.parse(m[1]) : null; };
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
// the side menu: each link's name, with where the foot's links lead
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const foot = html => [...part(html, '<div class="side-foot">', '</div>').matchAll(/<a data-key="([^"]*)" href="([^"]*)"/g)].map(m => m[1] === 'logout' ? (/^\/wp-login\.php\?action=logout/.test(m[2]) ? 'logout' : `logout ${un(m[2])}`) : `${m[1]} ${un(m[2])}`).join(' | ');
// a section of the team's Home, by its heading
const section = (html, title) => { const all = html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]); return all.find(s => s.includes(`<h2>${title}</h2>`)) || ''; };
const rows = sec => [...sec.matchAll(/<li class="as-row"><div class="ic"[^>]*>([^<]*)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act[^"]*">([\s\S]*?)<\/div><\/li>/g)].map(m => ({
  letter: m[1], name: un(m[2]), line: un(m[3]),
  links: [...m[4].matchAll(/<a class="([^"]*)" (?:href="([^"]*)"|aria-disabled="true")>([^<]*)<\/a>/g)].map(a => `${a[3]} [${a[1]}] ${a[2] ? un(a[2]) : 'off'}`),
}));
const shortcuts = html => [...section(html, 'Shortcuts').matchAll(/<a class="btn btn-ghost" href="([^"]*)">([^<]*)<\/a>/g)].map(m => `${m[2]} ${un(m[1])}`);
const topLink = html => { const m = html.match(/<a class="tour-link" href="([^"]*)">(?:<span class="full">([^<]*)<\/span><span class="short">([^<]*)<\/span>|([^<]*))<\/a>/); return m ? `${m[2] || m[4]}${m[3] ? ' (' + m[3] + ')' : ''} ${un(m[1])}` : ''; };
const TEAMS = /teams\.microsoft\.com|Join On Teams|>Join</;
// nothing of the portal: no link into Tutor LMS or WP Admin anywhere on a page
const PORTAL = /edit-link|edit-step|Tutor LMS|wp-admin|data-role="team"|Shortcuts|Post Announcement|Add Resource|Edit Timetable|Add Step|Edit Step/;

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, LEARNER = 21;
const BUILDER = id => `/wp-admin/admin.php?page=create-course&course_id=${id}`;

// The mock's two courses, with their resources and announcements. The tutor (Sipho) is listed on Life Sciences and on a
// Grade 12 Mathematics course that is still a draft; the second tutor (Kagiso) on Mathematics. The Subject Advisor
// (Palesa) has Life Sciences ticked.
function team(more = () => {}) {
  const M = siteFromMock();
  addMockResources(M);
  M.draft = addCourse(M.site, M.next, { curric: 'CAPS', grade: 12, subject: 'Mathematics', topics: [], status: 'draft', enrolled: false });
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences']), String(M.draft)] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.mine = addResource(M.site, M.next, { course: 'caps-11-life-sciences', group: 'worksheets', name: "Sipho's worksheet", file: 'siphos-worksheet.pdf', author: TUTOR, at: sast(new Date(2027, 1, 8, 9, 0)) });
  M.parents = addAnnouncement(M.site, M.next, { title: 'For parents only', text: ['A note for parents.'], at: sast(new Date(2027, 1, 9, 9, 0)), to: 'parents' });
  more(M);
  return M;
}
const stepsOf = (M, type, course) => Object.entries(M.site.posts).filter(([id, p]) => p.type === type && p.status === 'publish' && (!course || under(M, Number(id)) === course)).map(([id]) => Number(id)).sort((a, b) => a - b);
function under(M, id) { let p = M.site.posts[id]; while (p && p.type !== 'courses') { id = p.parent; p = M.site.posts[id]; } return p ? Number(id) : 0; }

// ---------- who the team are, and which courses are theirs ----------
let M = team();
const LS = M.ids['Life Sciences'], MA = M.ids['Mathematics'];
begin('who the team are', M.site);
let a = ask('', `sxp_is_team:${STAFF}`, `sxp_is_team:${TUTOR}`, `sxp_is_team:${ADVISOR}`, `sxp_is_team:${LEARNER}`, 'sxp_is_team:41', 'sxp_is_team:0');
expect(JSON.stringify(a) === '[true,true,true,false,false,false]', `who is one of the team: ${JSON.stringify(a)}`);
a = ask('', `sxp_team_course_ids:${STAFF}`, `sxp_team_course_ids:${TUTOR}`, `sxp_team_course_ids:${TUTOR2}`, `sxp_team_course_ids:${ADVISOR}`, `sxp_team_course_ids:${LEARNER}`);
expect(JSON.stringify(a) === JSON.stringify([[MA, LS], [LS], [MA], [LS], []]), `the published courses each works with: ${JSON.stringify(a)}`);
a = ask('', `sxp_team_course_keys:${TUTOR}`, `sxp_team_course_keys:${ADVISOR}`);
expect(a[0].join() === 'caps-11-life-sciences,caps-12-mathematics' && a[1].every(k => /life-sciences$/.test(k)) && a[1].length > 1, `a tutor's courses, the draft too, and a Subject Advisor's by subject: ${JSON.stringify(a)}`);
// the dashboard's own list is the team's for a team member, and stays the enrolments for a learner
a = ask('', `sxp_learner_course_ids:${TUTOR}`, `sxp_learner_course_ids:${STAFF}`, `sxp_learner_course_ids:${LEARNER}`);
expect(JSON.stringify(a) === JSON.stringify([[LS], [MA, LS], [MA, LS]]), `the courses the dashboard shows: ${JSON.stringify(a)}`);
a = ask('', `sxp_team_title:${STAFF}`, `sxp_team_title:${TUTOR}`, `sxp_team_title:${TUTOR2}`, `sxp_team_title:${ADVISOR}`, `sxp_team_title:${LEARNER}`);
expect(JSON.stringify(a) === JSON.stringify(['Administrator', 'Tutor', 'CAPS Grade 11 Mathematics', 'Life Sciences Subject Advisor', '']), `what each is called: ${JSON.stringify(a)}`);
// who may change a course in Tutor LMS: an administrator any, a tutor their own, a Subject Advisor none
a = ask('', `sxp_team_may_edit:${STAFF},${MA}`, `sxp_team_may_edit:${TUTOR},${LS}`, `sxp_team_may_edit:${TUTOR},${MA}`, `sxp_team_may_edit:${TUTOR},${M.draft}`, `sxp_team_may_edit:${ADVISOR},${LS}`, `sxp_team_may_edit:${LEARNER},${LS}`);
expect(JSON.stringify(a) === '[true,true,false,true,false,false]', `who may change a course: ${JSON.stringify(a)}`);
// a director is an administrator with the tick; "Maths" on Join Our Team is the courses' Mathematics; an advisor with no subject works with every course
M = team(X => { X.site.usermeta[STAFF] = { sxp_director: '1' }; X.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Maths'] }; });
begin('a director, and an advisor for Maths', M.site);
a = ask('', `sxp_team_title:${STAFF}`, `sxp_team_title:${ADVISOR}`, `sxp_team_course_ids:${ADVISOR}`);
expect(JSON.stringify(a) === JSON.stringify(['Director', 'Mathematics Subject Advisor', [M.ids['Mathematics']]]), `a director and a Maths advisor: ${JSON.stringify(a)}`);
M = team(X => { X.site.usermeta[ADVISOR] = {}; });
begin('an advisor with no subject yet', M.site);
a = ask('', `sxp_team_title:${ADVISOR}`, `sxp_team_course_ids:${ADVISOR}`);
expect(JSON.stringify(a) === JSON.stringify(['Subject Advisor', [M.ids['Mathematics'], M.ids['Life Sciences']]]), `an advisor with no subject: ${JSON.stringify(a)}`);

// ---------- the team's Home ----------
M = team();
begin("the team's Home", M.site);
const firstStep = id => M.site.posts[stepsOf(M, 'lesson', id)[0]].link;
let v = visit('dashboard', ['user=staff']);
expect(/rendered dash-team\.php/.test(v.log) && /not to be saved as a copy/.test(v.log) && /data-role="team"/.test(v.html), `an administrator's Home: ${v.log.slice(0, 80)}`);
expect(/<h1>Good afternoon, Site<\/h1>\s*<p class="sub">Administrator<\/p>/.test(v.html), 'the greeting and what the administrator is');
expect(menu(v.html) === 'home,plans,reviews,tasklog,planner,courses,live,timetable,announcements,resources' && foot(v.html) === 'tutorlms /wp-admin/admin.php?page=tutor | logout', `an administrator's menu: ${menu(v.html)}; ${foot(v.html)}`);
expect(/<a data-key="live" href="\/live-lessons\/"><svg[\s\S]*?<\/svg>Live Lessons<\/a>/.test(v.html), 'Live Lessons is not in an administrator\'s menu');
expect(/<a data-key="tutorlms" href="[^"]*"><svg[\s\S]*?<\/svg>Go To Tutor LMS<\/a>/.test(v.html), 'Go To Tutor LMS is not in the menu');
let r = rows(section(v.html, 'My Courses'));
expect(r.length === 3 && r[0].name === 'CAPS Grade 11 Mathematics' && /^\d+ steps\.$/.test(r[0].line) && r[0].links.join(' | ') === `Edit In Tutor LMS [edit-link] ${BUILDER(MA)} | Open Course [btn] ${firstStep(MA)}`, `an administrator's first course: ${JSON.stringify(r[0])}`);
expect(r[2] && r[2].name === 'CAPS Grade 12 Mathematics' && r[2].line === 'Not published yet. Learners cannot see it.' && r[2].links.join(' | ') === `Edit In Tutor LMS [edit-link] ${BUILDER(M.draft)} | Open Course [btn] off`, `a course that is not published yet: ${JSON.stringify(r[2])}`);
expect(/<h2>My Courses<\/h2><a href="\/my-courses\/">View All<\/a>/.test(v.html), 'View All beside My Courses');
let s = shortcuts(v.html);
expect(s.join(' | ') === ['Go To Tutor LMS /wp-admin/admin.php?page=tutor', 'Quiz Attempts /wp-admin/admin.php?page=tutor_quiz_attempts', 'Post Announcement /wp-admin/post-new.php?post_type=sxp_announcement', 'Add Resource /wp-admin/post-new.php?post_type=sxp_resource', 'Edit Timetable /wp-admin/edit.php?post_type=sxp_registration&page=sxp-timetable', 'Demo Reviews /demo-reviews/', 'Registrations /wp-admin/edit.php?post_type=sxp_registration', 'Tutor Applications /wp-admin/edit.php?post_type=sxp_application', 'WP Admin /wp-admin/'].join(' | '), `an administrator's shortcuts: ${JSON.stringify(s)}`);
// nothing of a learner's Home: no tour, no Account Settings or Subscription in the profile menu. The next live lesson
// of any course comes first, with View All and Join On Teams, which cannot be pressed yet and carries no link
// (owner, 19 Dec: administrators "see and access everything, so courses, meeting links, timetables, everything")
expect(/<div class="narrow" id="home">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><a href="\/live-lessons\/">View All<\/a><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p[^>]*>The next live lesson is today, 18:00 to 19:30<br>Start joining from 17:45, in 3 h 35 min<\/p><\/div>\s*<a class="btn" aria-disabled="true" title="Opens in Microsoft Teams"><svg[\s\S]*?<\/svg>Join On Teams<\/a><\/section>/.test(v.html) && !/teams\.microsoft\.com/.test(v.html) && !/<h2>Class Plans<\/h2>/.test(v.html), "the next live lesson on an administrator's Home, before joining opens");
expect(!/sxp-tour|data-tour|tour-link/.test(v.html) && !/Account Settings|Subscription/.test(v.html) && /role="menuitem" href="[^"]*logout[^"]*"/.test(v.html), "an administrator's Home has a learner's things");
// with nothing waiting, an administrator who may decide is told so
expect(/<h2>Awaiting Your Action<\/h2><a href="\/demo-reviews\/">View All<\/a>/.test(v.html) && /<div class="card ann-none">You are all caught up\.<\/div>/.test(v.html), 'what waits, with nothing waiting');

v = visit('dashboard', ['user=tutor']);
expect(/rendered dash-team\.php/.test(v.log) && /<h1>Good afternoon, Sipho<\/h1>\s*<p class="sub">Tutor<\/p>/.test(v.html), "a tutor's Home");
expect(menu(v.html) === 'home,plans,tasklog,planner,courses,timetable,announcements,resources' && foot(v.html) === 'tutorlms /dashboard/my-courses | logout', `a tutor's menu: ${menu(v.html)}; ${foot(v.html)}`);
r = rows(section(v.html, 'My Courses'));
expect(r.map(x => x.name).join() === 'CAPS Grade 11 Life Sciences,CAPS Grade 12 Mathematics' && r[0].links.join(' | ') === `Edit In Tutor LMS [edit-link] ${BUILDER(LS)} | Open Course [btn] ${firstStep(LS)}`, `a tutor's courses: ${JSON.stringify(r)}`);
s = shortcuts(v.html);
expect(s.join(' | ') === 'Go To Tutor LMS /dashboard/my-courses | Quiz Attempts /dashboard/quiz-attempts | Add Resource /wp-admin/post-new.php?post_type=sxp_resource', `a tutor's shortcuts: ${JSON.stringify(s)}`);
expect(!/Awaiting Your Action|Waiting For A Director|Demo Reviews/.test(v.html), 'a tutor is shown demo reviews');

v = visit('dashboard', ['user=advisor']);
expect(/<h1>Good afternoon, Palesa<\/h1>\s*<p class="sub">Life Sciences Subject Advisor<\/p>/.test(v.html), "a Subject Advisor's Home");
// a Subject Advisor has no way into Tutor LMS: no Go To Tutor LMS, and nothing to edit a course with
expect(foot(v.html) === 'logout' && !/Tutor LMS/.test(text(v.html)), `a Subject Advisor's menu: ${foot(v.html)}`);
r = rows(section(v.html, 'My Courses'));
expect(r.length === 1 && r[0].name === 'CAPS Grade 11 Life Sciences' && r[0].links.join() === `Open Course [btn] ${firstStep(LS)}`, `a Subject Advisor's courses: ${JSON.stringify(r)}`);
s = shortcuts(v.html);
expect(s.join(' | ') === 'Add Resource /wp-admin/post-new.php?post_type=sxp_resource | Demo Reviews /demo-reviews/', `a Subject Advisor's shortcuts: ${JSON.stringify(s)}`);
expect(/<h2>Awaiting Your Action<\/h2>/.test(v.html) && /You are all caught up\./.test(v.html), "a Subject Advisor's list of what waits");
// a second tutor, listed on one course, is called by it; a tutor listed on none is told how courses get here
v = visit('dashboard', ['user=tutor2']);
expect(/<p class="sub">CAPS Grade 11 Mathematics<\/p>/.test(v.html) && rows(section(v.html, 'My Courses')).length === 1, 'a tutor with one course');
// someone not logged in is sent to Log In; a learner and a parent keep their own Home, with nothing of the portal
expect(sentTo(visit('dashboard')) === '/log-in/?redirect_to=%2Fdashboard%2F', 'someone not logged in was not sent to Log In');
for (const who of ['learner', 'parent']) {
  M.site.usermeta[41] = Object.assign(M.site.usermeta[41] || {}, { sxp_parent_of: LEARNER });
  fs.writeFileSync(db, JSON.stringify(M.site));
  for (const page of ['dashboard', 'my-courses', 'timetable', 'announcements', 'resources', `step:${stepsOf(M, 'lesson', LS)[0]}`]) {
    v = visit(page, [`user=${who}`]);
    const found = (text(v.html).match(PORTAL) || v.html.match(/edit-link|edit-step|wp-admin|data-role="team"/) || [''])[0];
    expect(v.html.length > 2000 && !found, `a ${who} on ${page} is shown "${found}"`);
  }
}
// the pages that are not the team's send them Home; a learner's Account Settings is not in their menu
for (const who of ['staff', 'tutor', 'advisor']) for (const page of ['assessments', 'help']) expect(sentTo(visit(page, [`user=${who}`])) === '/dashboard/', `${who} on ${page} was not sent Home`);
// Tutor LMS off: the Home still draws, with no way into Tutor LMS offered
M = team();
begin("the team's Home, Tutor LMS off", M.site);
v = visit('my-courses', ['user=staff'], undefined, false);
expect(/<h1>My Courses<\/h1>/.test(v.html) && !/Go To Tutor LMS|Edit In Tutor LMS/.test(v.html), 'My Courses with Tutor LMS off offers a way into it');

// ---------- a tutor kept out of WP Admin ----------
// Tutor LMS Pro can keep its instructors out of WP Admin: then a course is changed in the builder on Tutor LMS's own
// dashboard, and nothing that opens WP Admin is offered to a tutor. An administrator is never kept out.
M = team(X => { X.site.options.tutor_pro = 1; X.site.options.tutor_option = { hide_admin_bar_for_users: 'on' }; });
begin('a tutor kept out of WP Admin', M.site);
v = visit('dashboard', ['user=tutor']);
r = rows(section(v.html, 'My Courses'));
expect(r[0] && r[0].links[0] === `Edit In Tutor LMS [edit-link] /dashboard/create-course?course_id=${M.ids['Life Sciences']}`, `the builder for a tutor kept out: ${JSON.stringify(r[0])}`);
expect(shortcuts(v.html).join(' | ') === 'Go To Tutor LMS /dashboard/my-courses | Quiz Attempts /dashboard/quiz-attempts' && !/wp-admin/.test(v.html), `a kept-out tutor's shortcuts: ${JSON.stringify(shortcuts(v.html))}`);
v = visit('resources', ['user=tutor']);
expect(topLink(v.html) === '' && !/edit-link|wp-admin/.test(v.html), 'a kept-out tutor is offered Add Resource or Edit');
v = visit('dashboard', ['user=staff']);
expect(rows(section(v.html, 'My Courses'))[0].links[0] === `Edit In Tutor LMS [edit-link] ${BUILDER(M.ids['Mathematics'])}` && shortcuts(v.html).length === 9, 'an administrator is kept out too');

// ---------- what waits: the demo videos ----------
// Three applications with a demo video: Life Sciences still with the Subject Advisor and late, Mathematics with the
// Subject Advisor and in time, and a second Life Sciences one reviewed and waiting for the outcome.
const VIDEO = JSON.stringify({ dir: 'ab'.repeat(16), pieces: 1, piece: 1024, size: 2048, ext: 'mp4', type: 'video/mp4' });
function withVideos(X) {
  const add = (id, name, job, at, more = {}) => {
    X.site.posts[id] = { type: 'sxp_application', status: 'private', title: name, at: sast(new Date(2027, 0, 20, 9, 0)) };
    X.site.meta[id] = Object.fromEntries(Object.entries({ job: 'x', job_title: job, full_name: name, personal_email: `${name.split(' ')[0].toLowerCase()}@example.com`, year: '2027', status: 'shortlisted', video: VIDEO, video_at: String(at), ...more }).map(([k, x]) => ['_sxp_' + k, x]));
  };
  add(101, 'Lerato Khumalo', 'Gr. 10/11 CAPS Life Sciences Tutor', sast(new Date(2027, 1, 1, 10, 0)));          // due 6 February: late
  add(102, 'Anele Zulu', 'Gr. 12 CAPS Maths Tutor', sast(new Date(2027, 1, 8, 10, 0)));                           // due 13 February
  add(103, 'Musa Dlamini', 'Gr. 12 IEB Life Sciences Tutor', sast(new Date(2027, 1, 2, 10, 0)), { review: JSON.stringify({ ratings: [5, 4, 4, 3, 5], at: sast(new Date(2027, 1, 5, 16, 30)), by: ADVISOR }) });
}
M = team(withVideos);
begin('what waits', M.site);
v = visit('dashboard', ['user=advisor']);
r = rows(section(v.html, 'Awaiting Your Action'));
expect(r.length === 1 && r[0].letter === 'L' && r[0].name === 'Lerato Khumalo, application 101' && r[0].line === 'Gr. 10/11 CAPS Life Sciences Tutor. Review the demo video. It was due Saturday 6 February.' && r[0].links.join() === 'Start Review [btn] /demo-reviews/?id=101', `a Subject Advisor's video to review: ${JSON.stringify(r)}`);
expect(!/Anele Zulu|Musa Dlamini|Reviews Running Late/.test(v.html), "a Subject Advisor sees another subject's video, a finished review or the late list");
// an administrator while nobody is ticked as a director may decide: the reviewed one waits for them, and the late one is listed
v = visit('dashboard', ['user=staff']);
r = rows(section(v.html, 'Awaiting Your Action'));
expect(r.length === 1 && r[0].name === 'Musa Dlamini, application 103' && r[0].line === 'Gr. 12 IEB Life Sciences Tutor. Reviewed on Friday 5 February at 16:30: 21 out of 25. Decide the final outcome.' && r[0].links.join() === 'View Review [btn] /demo-reviews/?id=103', `a review to decide on: ${JSON.stringify(r)}`);
r = rows(section(v.html, 'Reviews Running Late'));
expect(r.length === 1 && r[0].name === 'Lerato Khumalo, application 101' && r[0].line === "Gr. 10/11 CAPS Life Sciences Tutor. The Life Sciences Subject Advisor's review was due Saturday 6 February." && r[0].links.length === 0, `the reviews running late: ${JSON.stringify(r)}`);
// with a director ticked, another administrator sees the same review as waiting for a director
M = team(X => {
  withVideos(X);
  X.site.users = { 70: { user_login: 'sizwe', user_email: 'sizwe@example.com', display_name: 'Sizwe Ndlovu', first_name: 'Sizwe', last_name: 'Ndlovu', roles: ['administrator'], registered: '2026-12-01 08:00:00' } };
  X.site.usermeta[70] = { sxp_director: '1' };
});
begin('what waits, for an administrator who is not a director', M.site);
v = visit('dashboard', ['user=staff']);
r = rows(section(v.html, 'Waiting For A Director'));
expect(r.length === 1 && / A director decides the final outcome\.$/.test(r[0].line) && r[0].links.join() === 'View Review [btn btn-ghost] /demo-reviews/?id=103' && !/Awaiting Your Action/.test(v.html), `waiting for a director: ${JSON.stringify(r)}`);

// ---------- My Courses and the course page ----------
M = team();
begin('the course page for the team', M.site);
const lsLessons = stepsOf(M, 'lesson', M.ids['Life Sciences']), maLessons = stepsOf(M, 'lesson', M.ids['Mathematics']);
const QUIZ = stepsOf(M, 'tutor_quiz', M.ids['Mathematics'])[0], WORK = stepsOf(M, 'tutor_assignments', M.ids['Mathematics'])[0];
v = visit('my-courses', ['user=tutor']);
let cards = [...v.html.matchAll(/<article class="card course">([\s\S]*?)<\/article>/g)].map(m => m[1]);
expect(cards.length === 1 && /<h3>CAPS Grade 11 Life Sciences<\/h3>/.test(cards[0]) && new RegExp(`<span><b>${lsLessons.length + stepsOf(M, 'tutor_quiz', M.ids['Life Sciences']).length + stepsOf(M, 'tutor_assignments', M.ids['Life Sciences']).length}</b> lessons for learners</span>`).test(cards[0]), `a tutor's card: ${text(cards[0] || '')}`);
expect(cards[0] && cards[0].includes(`<div class="foot team"><a class="edit-link" href="${BUILDER(M.ids['Life Sciences']).replace(/&/g, '&amp;')}">Edit In Tutor LMS</a><a class="btn btn-blue" href="`) && /">View Course<\/a><\/div>\s*$/.test(cards[0]) && !/class="bar"|lessons done|Working through/.test(cards[0]), `the card's foot: ${(cards[0] || '').slice(-260)}`);
v = visit('my-courses', ['user=advisor']);
cards = [...v.html.matchAll(/<article class="card course">([\s\S]*?)<\/article>/g)].map(m => m[1]);
expect(cards.length === 1 && !/edit-link|Tutor LMS/.test(cards[0]) && /<div class="foot team"><span><\/span><a class="btn btn-blue"/.test(cards[0]), "a Subject Advisor's card offers Edit In Tutor LMS");
// a lesson of the tutor's own course: our course page, with Add Step and Edit Step, and nothing a learner does
const CURRICULUM = id => `${BUILDER(id).replace(/&/g, '&amp;')}#/curriculum`;
v = visit(`step:${lsLessons[0]}`, ['user=tutor']);
expect(/rendered dash-course\.php/.test(v.log) && /data-role="team"/.test(v.html), `a tutor on their own lesson: ${v.log.slice(0, 80)}`);
expect(v.html.includes(`<div class="prog team"><span>${lsLessons.length + stepsOf(M, 'tutor_quiz', M.ids['Life Sciences']).length + stepsOf(M, 'tutor_assignments', M.ids['Life Sciences']).length} lessons. None hidden.</span><a class="edit-link" href="${CURRICULUM(M.ids['Life Sciences'])}">Add Step</a></div>`), `Add Step in the topic list: ${part(v.html, '<div class="prog', '</div>')}`);
expect(v.html.includes(`<a class="btn done-btn edit-step" href="${CURRICULUM(M.ids['Life Sciences'])}">Edit Step</a>`), 'Edit Step under the lesson');
expect(!/done-form|tutor_complete_lesson|Mark As Complete|is-done|lessons done|class="bar"/.test(v.html) && !/class="[^"]*\bdone\b[^"]*"/.test(part(v.html, '<div id="topic-list">', '</aside>').replace(/done-btn/g, '')), 'the team is shown progress or Mark As Complete');
// an administrator sees the same on any course; a Subject Advisor sees the lesson with no way into Tutor LMS
v = visit(`step:${maLessons[0]}`, ['user=staff']);
expect(v.html.includes(`href="${CURRICULUM(M.ids['Mathematics'])}">Add Step</a>`) && v.html.includes(`href="${CURRICULUM(M.ids['Mathematics'])}">Edit Step</a>`), 'an administrator on a lesson');
v = visit(`step:${lsLessons[0]}`, ['user=advisor']);
expect(/rendered dash-course\.php/.test(v.log) && /<div class="prog team"><span>\d+ lessons\. None hidden\.<\/span><\/div>/.test(v.html) && !/edit-link|edit-step|Tutor LMS|wp-admin/.test(v.html) && !/Mark As Complete|done-form/.test(v.html), 'a Subject Advisor on a lesson of their subject');
// a course that is not theirs keeps Tutor LMS's own page: a tutor on another tutor's course, an advisor outside their subject
expect(/^TUTOR its own page for this step/.test(visit(`step:${maLessons[0]}`, ['user=tutor']).html), "a tutor on another tutor's lesson was drawn our course page");
expect(/^TUTOR its own page for this step/.test(visit(`step:${maLessons[0]}`, ['user=advisor']).html), "an advisor on another subject's lesson was drawn our course page");
// a quiz and an assignment are only described, with no button to do them, as in the mock's tutor view
v = visit(`step:${QUIZ}`, ['user=tutor2']);
let box = part(v.html, '<div class="live assess">', '<div class="lesson-nav">');
expect(/rendered dash-course\.php/.test(v.log) && /<b>\d+ multiple choice questions<\/b><span>Learners take it on the quiz page and see their mark at once\.<\/span><\/div><\/div>/.test(box) && !/<a /.test(box) && v.html.includes('>Edit Step</a>'), `a quiz for its tutor: ${text(box)}`);
v = visit(`step:${WORK}`, ['user=tutor2']);
box = part(v.html, '<div class="live assess">', '<div class="lesson-nav">');
expect(/<b>(Due [^<]+|No due date)<\/b><span>\d+ marks\. Learners hand in photos or a PDF on the assignment page\.<\/span><\/div><\/div>/.test(box) && !/<a /.test(box), `an assignment for its tutor: ${text(box)}`);
// the team cannot do a learner's work: a quiz is not open to them, our page for one sends them back to the step, and nothing is taken from them
a = ask('', `sxp_assess_is_open:${QUIZ},${TUTOR2}`, `sxp_assess_is_open:${QUIZ},${STAFF}`, `sxp_assess_is_open:${QUIZ},${LEARNER}`);
expect(JSON.stringify(a) === '[false,false,true]', `who a quiz is open to: ${JSON.stringify(a)}`);
v = visit('assessment', ['user=tutor2', `get=id:${QUIZ}`]);
expect(sentTo(v) === M.site.posts[QUIZ].link, `a tutor on our quiz page is sent to "${sentTo(v)}"`);
// the learner's own course page is as it was
v = visit(`step:${lsLessons[0]}`, ['user=learner']);
expect(/rendered dash-course\.php/.test(v.log) && /lessons done<\/span><div class="bar">/.test(v.html) && !/prog team|edit-link|edit-step/.test(v.html), "the learner's course page changed");

// ---------- the Microsoft Teams link ----------
// At 17:50 the 18:00 Life Sciences lesson can be joined. The learner has the link, and so has the lesson's own tutor
// (owner, 18 Dec: "Tutors should get join on teams"): on Home, on Upcoming Live Lessons, in Class Details and under
// a recording. So has the Subject Advisor of the lesson's subject (owner, 18 Dec: "they should as well"), and so
// has an administrator, for every course's lessons (owner, 19 Dec: "see and access everything, so courses, meeting
// links, timetables, everything"). The tutor of another course is not given it, nor a Subject Advisor of another
// subject or with no subject ticked.
M = team(X => {
  X.site.users = { 70: { user_login: 'zanele', user_email: 'zanele@example.com', display_name: 'Zanele Mthembu', first_name: 'Zanele', last_name: 'Mthembu', roles: ['tutor_instructor', 'sxp_subject_advisor'], registered: '2026-12-01 08:00:00' } };
  X.site.usermeta[70] = { _tutor_instructor_course_id: [String(X.ids['Mathematics'])], sxp_advisor_subjects: ['Life Sciences'] };
});
begin('the Microsoft Teams link, for a tutor on their own lessons', M.site);
const LINK = /<a class="[^"]*" href="https:\/\/teams\.microsoft\.com\/[^"]*" target="_blank" rel="noopener noreferrer"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Join On Teams<\/a>/g;
const links = html => (html.match(LINK) || []).length;
const lessonRows = html => [...html.matchAll(/<div class="lesson" role="button" tabindex="0" data-i="\d+" data-key="([a-z0-9-]+)@\d+">[\s\S]*?Class Details<\/span><\/div>\n([^\n]*)<\/div>\n/g)].map(m => `${m[1]}${/class="btn[^"]*" href="https:\/\/teams/.test(m[2]) ? ' link' : (/class="btn[^"]*" aria-disabled="true"/.test(m[2]) ? ' off' : '')}`);
const video = stepsOf(M, 'lesson', M.ids['Life Sciences']).find(id => /Next Live Lesson/.test(visit(`step:${id}`, ['user=learner'], '2027-02-09T17:50').html));
expect(!!video && TEAMS.test(visit('live-lessons', ['user=learner'], '2027-02-09T17:50').html), 'the learner has no link at 17:50, so this story proves nothing');
// the lesson's own tutor: the next live lesson on Home, as the mock's tutor Home, then every page that shows it
v = visit('dashboard', ['user=tutor'], '2027-02-09T17:50');
expect(/<div id="home">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>Your next live lesson is today, 18:00 to 19:30<br>You can join now<\/p><\/div>/.test(v.html) && links(v.html) === 1 && /title="Opens in Microsoft Teams"/.test(v.html), "a tutor's Home while the lesson can be joined");
expect(rows(section(v.html, 'My Courses')).length === 2 && shortcuts(v.html).length === 3, "a tutor's Home lost its courses or shortcuts");
v = visit('dashboard', ['user=tutor']);
expect(/<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p[^>]*>Your next live lesson is today, 18:00 to 19:30<br>Start joining from 17:45, in 3 h 35 min<\/p><\/div>\s*<a class="btn" aria-disabled="true" title="Opens in Microsoft Teams"><svg[\s\S]*?<\/svg>Join On Teams<\/a><\/section>/.test(v.html) && !/teams\.microsoft\.com/.test(v.html), "a tutor's Home before joining opens");
v = visit('live-lessons', ['user=tutor'], '2027-02-09T17:50');
expect(lessonRows(v.html)[0] === 'caps-11-life-sciences link' && links(v.html) === 2, `Upcoming Live Lessons for the lesson's tutor: ${JSON.stringify(lessonRows(v.html))}, ${links(v.html)} links`);
v = visit(`step:${video}`, ['user=tutor'], '2027-02-09T17:50');
expect(/<div class="live"><div><b>Next Live Lesson: [^<]+<\/b><span[^>]*>[^<]*<\/span><\/div>/.test(v.html) && links(v.html) === 1, 'the next live lesson under a recording, for its tutor');
// the subject's Subject Advisor: the same, with no class plans
v = visit('dashboard', ['user=advisor'], '2027-02-09T17:50');
expect(/<div class="narrow" id="home">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>Your next live lesson is today, 18:00 to 19:30<br>You can join now<\/p><\/div>/.test(v.html) && links(v.html) === 1 && !/<h2>Class Plans<\/h2>/.test(v.html), "a Subject Advisor's Home while the lesson can be joined");
v = visit('dashboard', ['user=advisor']);
expect(/<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p[^>]*>Your next live lesson is today, 18:00 to 19:30<br>Start joining from 17:45, in 3 h 35 min<\/p><\/div>\s*<a class="btn" aria-disabled="true" title="Opens in Microsoft Teams"><svg[\s\S]*?<\/svg>Join On Teams<\/a><\/section>/.test(v.html) && !/teams\.microsoft\.com/.test(v.html), "a Subject Advisor's Home before joining opens");
v = visit('live-lessons', ['user=advisor'], '2027-02-09T17:50');
expect(lessonRows(v.html)[0] === 'caps-11-life-sciences link' && links(v.html) === 2, `Upcoming Live Lessons for the subject's advisor: ${JSON.stringify(lessonRows(v.html))}, ${links(v.html)} links`);
v = visit(`step:${video}`, ['user=advisor'], '2027-02-09T17:50');
expect(links(v.html) === 1, 'the next live lesson under a recording, for the Subject Advisor');
// an administrator: the same on every course's lessons, with View All on Home and Live Lessons in the menu
v = visit('dashboard', ['user=staff'], '2027-02-09T17:50');
expect(/<div class="narrow" id="home">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><a href="\/live-lessons\/">View All<\/a><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>The next live lesson is today, 18:00 to 19:30<br>You can join now<\/p><\/div>/.test(v.html) && links(v.html) === 1 && /title="Opens in Microsoft Teams"/.test(v.html) && !/<h2>Class Plans<\/h2>/.test(v.html), "an administrator's Home at 17:50");
v = visit('live-lessons', ['user=staff'], '2027-02-09T17:50');
expect(lessonRows(v.html)[0] === 'caps-11-life-sciences link' && links(v.html) === 2 && /data-role="team"/.test(v.html) && menu(v.html).split(',').includes('live'), `Upcoming Live Lessons for an administrator: ${JSON.stringify(lessonRows(v.html))}, ${links(v.html)} links`);
// every course of the year is in an administrator's list, each lesson with Join, and none says "your tutor"
expect(new Set(lessonRows(v.html).map(x => x.split(' ')[0])).size >= 2 && lessonRows(v.html).every(x => / (link|off)$/.test(x)) && !/your tutor/.test(v.html), `an administrator's lessons: ${JSON.stringify(lessonRows(v.html))}`);
v = visit(`step:${video}`, ['user=staff'], '2027-02-09T17:50');
expect(/<div class="live"><div><b>Next Live Lesson: [^<]+<\/b><span[^>]*>[^<]*<\/span><\/div>/.test(v.html) && links(v.html) === 1, 'the next live lesson under a recording, for an administrator');
// outside the time a lesson can be joined an administrator is given no link either
for (const page of ['dashboard', 'live-lessons', 'my-courses', 'timetable', `step:${video}`]) {
  v = visit(page, ['user=staff']);
  expect(v.html.length > 2000 && !/teams\.microsoft\.com/.test(v.html), `an administrator on ${page} at 14:10 is given the link`);
}
// a tutor and a Subject Advisor have no Live Lessons in the menu
for (const who of ['tutor', 'advisor']) expect(!menu(visit('dashboard', [`user=${who}`]).html).split(',').includes('live'), `Live Lessons is in the menu of ${who}`);
// the tutor of another course: their own next lesson, which cannot be joined yet, and no link anywhere
for (const page of ['dashboard', 'live-lessons', 'my-courses', 'timetable']) {
  v = visit(page, ['user=tutor2'], '2027-02-09T17:50');
  expect(v.html.length > 2000 && !/teams\.microsoft\.com/.test(v.html) && !/life-sciences@/.test(v.html), `another course's tutor on ${page} at 17:50 is given the link`);
}
v = visit('dashboard', ['user=tutor2'], '2027-02-09T17:50');
expect(/<section class="next"><div><h2>CAPS Grade 11 Mathematics<\/h2>/.test(v.html) && /<a class="btn" aria-disabled="true"[^>]*><svg[\s\S]*?<\/svg>Join On Teams<\/a>/.test(v.html), "another tutor's Home");
// a tutor of Mathematics who is also the Subject Advisor for Life Sciences: joins both, plans only their own
v = visit('live-lessons', ['user=made70'], '2027-02-09T17:50');
let lr = lessonRows(v.html);
expect(lr[0] === 'caps-11-life-sciences link' && lr.includes('caps-11-mathematics off') && links(v.html) === 2, `a tutor who also advises: ${JSON.stringify(lr)}`);
v = visit('dashboard', ['user=made70'], '2027-02-09T17:50');
expect(/<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>Your next live lesson is today, 18:00 to 19:30<br>You can join now<\/p>/.test(v.html) && links(v.html) === 1, `their Home shows the next lesson they may join: ${part(v.html, '<section class="next', '</section>').slice(0, 300)}`);
expect(/<h2>Class Plans<\/h2>/.test(v.html) && /class="lesson cplan"/.test(section(v.html, 'Class Plans')) && !/Life Sciences/.test(section(v.html, 'Class Plans')), "their class plans hold a lesson that is not their own");
v = visit('live-lessons', ['user=made70'], '2027-02-15T17:50');
lr = lessonRows(v.html);
expect(lr[0] === 'caps-11-mathematics link' && links(v.html) === 2, `their own lesson, a week on: ${JSON.stringify(lr)}`);

// a tutor with no live lesson in the next seven days
M = team(X => { X.site.options.sxp_timetable.slots = []; });
begin('a tutor with no live lessons ahead', M.site);
v = visit('dashboard', ['user=tutor']);
expect(/<section class="next none"><div><h2>No Live Lessons In The Next 7 Days<\/h2><\/div><\/section>/.test(v.html) && !TEAMS.test(v.html), "a tutor's Home with no lessons ahead");

// a Subject Advisor of another subject, and one with no subject ticked (who looks at every course): no link
for (const [subjects, name] of [[['Maths'], 'of another subject'], [[], 'with no subject ticked']]) {
  M = team(X => { X.site.usermeta[51] = { sxp_advisor_subjects: subjects }; });
  begin(`the Microsoft Teams link, for a Subject Advisor ${name}`, M.site);
  for (const page of ['dashboard', 'live-lessons', 'my-courses', 'timetable']) {
    v = visit(page, ['user=advisor'], '2027-02-09T17:50');
    expect(v.html.length > 2000 && !/teams\.microsoft\.com/.test(v.html), `a Subject Advisor ${name} on ${page} at 17:50 is given the link`);
  }
}
expect(/life-sciences@/.test(v.html) || /Life Sciences/.test(visit('live-lessons', ['user=advisor'], '2027-02-09T17:50').html), 'a Subject Advisor with no subject ticked no longer sees the lesson, so this story proves nothing');

// ---------- the links on Announcements, Resources and Timetable ----------
M = team();
begin('the links on each page', M.site);
const EDIT = id => `<a class="edit-link" href="/wp-admin/post.php?post=${id}&amp;action=edit">Edit</a>`;
const news = Object.entries(M.site.posts).filter(([, p]) => p.type === 'sxp_announcement' && p.status === 'publish').map(([id]) => Number(id));
v = visit('announcements', ['user=staff', 'get=earlier:1']);
expect(topLink(v.html) === 'Post Announcement (Post) /wp-admin/post-new.php?post_type=sxp_announcement', `Post Announcement for an administrator: "${topLink(v.html)}"`);
let shown = [...v.html.matchAll(/<article class="card post" id="a(\d+)"/g)].map(m => Number(m[1]));
expect(shown.length > 1 && shown.every(id => v.html.includes(`</div>${EDIT(id)}</div>`)), 'Edit on each announcement for an administrator');
// the team reads what is sent to parents alone too; a learner does not
expect(shown.includes(M.parents) && !new RegExp(`id="a${M.parents}"`).test(visit('announcements', ['user=learner', 'get=earlier:1']).html), 'the announcement for parents alone');
for (const who of ['tutor', 'advisor']) {
  v = visit('announcements', [`user=${who}`, 'get=earlier:1']);
  expect(topLink(v.html) === '' && !/edit-link|wp-admin/.test(v.html) && /<article class="card post"/.test(v.html), `a ${who} is offered Post Announcement or Edit`);
}
expect(news.length >= shown.length, 'more announcements shown than there are');
// Resources: Add Resource for all three; Edit on every file for an administrator, on their own for a tutor or an advisor
v = visit('resources', ['user=staff']);
let files = (v.html.match(/<li class="has-edit">/g) || []).length, all = (v.html.match(/<li[ >]/g) || []).length;
expect(topLink(v.html) === 'Add Resource (Add) /wp-admin/post-new.php?post_type=sxp_resource' && files === all && files > 5 && v.html.includes(EDIT(M.mine)), `Resources for an administrator: "${topLink(v.html)}", Edit on ${files} of ${all}`);
v = visit('resources', ['user=tutor']);
files = [...v.html.matchAll(/<li class="has-edit"><a [^>]*><span class="ft">[^<]*<\/span>([^<]*)<\/a><a class="edit-link" href="([^"]*)">Edit<\/a><\/li>/g)].map(m => `${un(m[1])} ${un(m[2])}`);
expect(topLink(v.html) === 'Add Resource (Add) /wp-admin/post-new.php?post_type=sxp_resource' && files.join() === `Sipho's worksheet /wp-admin/post.php?post=${M.mine}&action=edit` && !/CAPS Grade 11 Mathematics/.test(v.html), `Resources for a tutor: "${topLink(v.html)}", Edit on ${JSON.stringify(files)}`);
v = visit('resources', ['user=advisor']);
expect(topLink(v.html) === 'Add Resource (Add) /wp-admin/post-new.php?post_type=sxp_resource' && !/has-edit/.test(v.html) && /Sipho&#0?39;s worksheet/.test(v.html), "Resources for a Subject Advisor, who added none of these");
// Timetable: Edit Timetable for an administrator only; the team's own words under the table
v = visit('timetable', ['user=staff']);
expect(topLink(v.html) === 'Edit Timetable (Edit) /wp-admin/edit.php?post_type=sxp_registration&page=sxp-timetable' && /<caption>CAPS Grade 11 Timetable<\/caption>/.test(v.html), `Timetable for an administrator: "${topLink(v.html)}"`);
v = visit('timetable', ['user=tutor']);
expect(topLink(v.html) === '' && !/wp-admin/.test(v.html) && /<caption>CAPS Grade 11 Timetable<\/caption>/.test(v.html) && /This is the timetable for every subject in the grades you work with\./.test(v.html) && (v.html.match(/<tr class="[^"]*\bmine\b/g) || []).length > 0, 'Timetable for a tutor');
// nothing reaches a page as code: a course named with a tag is written out
M = team(X => { X.site.posts[X.ids['Life Sciences']].title = 'Life <script>alert(1)</script> Sciences'; });
begin('code in a name', M.site);
for (const page of ['dashboard', 'my-courses']) expect(!/<script>alert/.test(visit(page, ['user=tutor']).html), `a course's name reached ${page} as code`);

console.log(`team portal cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
