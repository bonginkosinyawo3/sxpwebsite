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
const section = (html, title) => { const all = html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]); return all.find(s => (s.includes(`<h2>${title}</h2>`) || s.includes(`<h2>${title} <span class="tk-n">`))) || ''; };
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
expect(menu(v.html) === 'home,reviews,payments,tasklog,plans,marking,atp,observations,planner,overview,courses,live,timetable,announcements,resources' && foot(v.html) === 'help /help/ | tutorlms /wp-admin/admin.php?page=tutor | logout', `an administrator's menu: ${menu(v.html)}; ${foot(v.html)}`);
expect(/<a data-key="live" href="\/live-lessons\/"><svg[\s\S]*?<\/svg>Live Lessons<\/a>/.test(v.html), 'Live Lessons is not in an administrator\'s menu');
expect(/<a data-key="tutorlms" href="[^"]*"><svg[\s\S]*?<\/svg>Go To Tutor LMS<\/a>/.test(v.html), 'Go To Tutor LMS is not in the menu');
let r = rows(section(v.html, 'My Courses'));
expect(r.length === 3 && r[0].name === 'CAPS Grade 11 Mathematics' && /^\d+ steps\.$/.test(r[0].line) && r[0].links.join(' | ') === `Class List [edit-link] /my-courses/?class=caps-11-mathematics | Edit In Tutor LMS [edit-link] ${BUILDER(MA)} | Open Course [btn] ${firstStep(MA)}`, `an administrator's first course: ${JSON.stringify(r[0])}`);
expect(r[2] && r[2].name === 'CAPS Grade 12 Mathematics' && r[2].line === 'Not published yet. Learners cannot see it.' && r[2].links.join(' | ') === `Edit In Tutor LMS [edit-link] ${BUILDER(M.draft)} | Open Course [btn] off`, `a course that is not published yet: ${JSON.stringify(r[2])}`);
expect(/<h2>My Courses(?: <span class="tk-n">\d+<\/span>)?<\/h2><a href="\/my-courses\/">View All<\/a>/.test(v.html), 'View All beside My Courses');
let s = shortcuts(v.html);
expect(s.join(' | ') === ['Go To Tutor LMS /wp-admin/admin.php?page=tutor', 'Quiz Attempts /wp-admin/admin.php?page=tutor_quiz_attempts', 'Post Announcement /wp-admin/post-new.php?post_type=sxp_announcement', 'Add Resource /wp-admin/post-new.php?post_type=sxp_resource', 'Edit Timetable /wp-admin/edit.php?post_type=sxp_registration&page=sxp-timetable', 'Demo Reviews /demo-reviews/', 'Payments /payments/', 'Task Logs /task-log/', 'Overview /overview/', 'Registrations /wp-admin/edit.php?post_type=sxp_registration', 'Tutor Applications /wp-admin/edit.php?post_type=sxp_application', 'Settings /wp-admin/edit.php?post_type=sxp_registration&page=sxp-settings', 'WP Admin /wp-admin/'].join(' | '), `an administrator's shortcuts: ${JSON.stringify(s)}`);
// nothing of a learner's Home: no tour, no Account Settings or Subscription in the profile menu. The next live lesson
// of any course comes first, with View All and Join On Teams, which cannot be pressed yet and carries no link
// (owner, 19 Dec: administrators "see and access everything, so courses, meeting links, timetables, everything")
expect(/<div class="narrow tk-two" id="home">\s*<div class="tk-cols">\s*<div class="tk-rail">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><a href="\/live-lessons\/">View All<\/a><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p[^>]*>The next live lesson is today, 18:00 to 19:30<br>Start joining from 17:45, in 3 h 35 min<\/p><\/div>\s*<a class="btn" aria-disabled="true" title="Opens in Microsoft Teams"><svg[\s\S]*?<\/svg>Join On Teams<\/a><\/section>/.test(v.html) && !/teams\.microsoft\.com/.test(v.html) && !/<h2>Class Plans<\/h2>/.test(v.html), "the next live lesson on an administrator's Home, before joining opens");
// the profile circle: the team's own Account Settings (22 Dec), and no Subscription, which is a family's
expect(!/sxp-tour|data-tour|tour-link/.test(v.html) && !/Subscription/.test(v.html) && /<a role="menuitem" href="\/account-settings\/"><svg[^>]*>.*?<\/svg>Account Settings<\/a>/.test(v.html) && /role="menuitem" href="[^"]*logout[^"]*"/.test(v.html), "an administrator's Home has a learner's things");
// with nothing waiting, an administrator who may decide is told so. The list has no View All (23 Dec, as the mock):
// a director's rows are of more than one kind (reviews to decide, refunds to approve)
expect(/<h2>Awaiting Your Action(?: <span class="tk-n">\d+<\/span>)?<\/h2><\/div>/.test(v.html) && /<div class="card ann-none">You are all caught up\.<\/div>/.test(v.html), 'what waits, with nothing waiting');

v = visit('dashboard', ['user=tutor']);
expect(/rendered dash-team\.php/.test(v.log) && /<h1>Good afternoon, Sipho<\/h1>\s*<p class="sub">Tutor<\/p>/.test(v.html), "a tutor's Home");
expect(menu(v.html) === 'home,plans,marking,atp,observations,planner,tasklog,courses,timetable,announcements,resources' && foot(v.html) === 'help /help/ | tutorlms /dashboard/my-courses | logout', `a tutor's menu: ${menu(v.html)}; ${foot(v.html)}`);
r = rows(section(v.html, 'My Courses'));
expect(r.map(x => x.name).join() === 'CAPS Grade 11 Life Sciences,CAPS Grade 12 Mathematics' && r[0].links.join(' | ') === `Class List [edit-link] /my-courses/?class=caps-11-life-sciences | Edit In Tutor LMS [edit-link] ${BUILDER(LS)} | Open Course [btn] ${firstStep(LS)}` && r[1].links.join(' | ') === `Edit In Tutor LMS [edit-link] ${BUILDER(M.draft)} | Open Course [btn] off`, `a tutor's courses: ${JSON.stringify(r)}`);
s = shortcuts(v.html);
expect(s.join(' | ') === 'Go To Tutor LMS /dashboard/my-courses | Quiz Attempts /dashboard/quiz-attempts | Add Resource /wp-admin/post-new.php?post_type=sxp_resource', `a tutor's shortcuts: ${JSON.stringify(s)}`);
expect(!/Waiting For A Director|Demo Reviews|Waiting For The Office|Set-Up To Finish/.test(v.html), 'a tutor is shown demo reviews or the office\'s lists');

v = visit('dashboard', ['user=advisor']);
expect(/<h1>Good afternoon, Palesa<\/h1>\s*<p class="sub">Life Sciences Subject Advisor<\/p>/.test(v.html), "a Subject Advisor's Home");
// a Subject Advisor has no way into Tutor LMS: no Go To Tutor LMS, and nothing to edit a course with
expect(foot(v.html) === 'help /help/ | logout' && !/Tutor LMS/.test(text(v.html)), `a Subject Advisor's menu: ${foot(v.html)}`);
r = rows(section(v.html, 'My Courses'));
expect(r.length === 1 && r[0].name === 'CAPS Grade 11 Life Sciences' && r[0].links.join(' | ') === `Class List [edit-link] /my-courses/?class=caps-11-life-sciences | Open Course [btn] ${firstStep(LS)}`, `a Subject Advisor's courses: ${JSON.stringify(r)}`);
s = shortcuts(v.html);
expect(s.join(' | ') === 'Add Resource /wp-admin/post-new.php?post_type=sxp_resource | Demo Reviews /demo-reviews/', `a Subject Advisor's shortcuts: ${JSON.stringify(s)}`);
expect(/<h2>Awaiting Your Action(?: <span class="tk-n">\d+<\/span>)?<\/h2>/.test(v.html) && /You are all caught up\./.test(v.html), "a Subject Advisor's list of what waits");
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
    // (the address a learner's press of Join is told to, admin-ajax.php, is not a screen of WP Admin: inc/joined.php)
    const found = (text(v.html).match(PORTAL) || v.html.replace(/\\\/wp-admin\\\/admin-ajax\.php/g, '').match(/edit-link|edit-step|wp-admin|data-role="team"/) || [''])[0];
    expect(v.html.length > 2000 && !found, `a ${who} on ${page} is shown "${found}"`);
  }
}
// Assessments is not the team's, and sends them Home. Help is theirs since 22 Dec, with each role's own questions,
// no tour, and Account Settings without the Subscription tab.
for (const who of ['staff', 'tutor', 'advisor']) expect(sentTo(visit('assessments', [`user=${who}`])) === '/dashboard/', `${who} on assessments was not sent Home`);
const asked = html => [...html.matchAll(/<details class="fold"><summary><span>([^<]*)<\/span>/g)].map(m => un(m[1]));
const HELP = {
  staff: ['How does an applicant become a tutor?', 'Where do I change the timetable or a Teams link?', 'How do I cancel, move or add one lesson?', 'Where do I post an announcement?', 'How do I see who is in a class?', 'Where do I check a Proof of Payment?', 'What happens when a package payment fails?', 'How does a refund work?', 'How do I approve a task log?', 'How do I make someone a VA?', 'How do I make someone a Subject Advisor and a tutor?', 'Where do I see what the VAs did?', 'Where are the totals?', 'How do I change my details or my password?'],
  tutor: ['How do I join my live lesson?', 'How do I post a class plan?', 'Who is in my class?', 'How do I send an announcement to my class?', 'Where do I add or change lessons, quizzes and assignments?', 'How do I type a formula?', 'What if one of my lessons must move or be cancelled?', 'How do I say which live lesson a recording is of?', 'Where do I mark work?', 'How do I log my hours and get paid?', 'How do I change my details or my password?'],
  advisor: ['How do I review a demo video?', 'How do I join a live lesson of my subject?', 'How do I see who is in a class?', 'How do I log my tasks and get paid?', 'How do I add an event to the planner?', 'How do I change my details or my password?'],
};
for (const who of ['staff', 'tutor', 'advisor']) {
  v = visit('help', [`user=${who}`]);
  expect(JSON.stringify(asked(v.html)) === JSON.stringify(HELP[who]) && /<h1>Help<\/h1>/.test(v.html) && /WhatsApp Us<\/a>/.test(v.html) && !/Dashboard Tour|help-tour|My Courses and choose the course|parent or guardian/.test(text(v.html).replace(/My Courses/, '')), `Help for ${who}: ${JSON.stringify(asked(v.html))}`);
  expect(/<a data-key="help" href="\/help\/" class="active">/.test(v.html), `Help is not marked in the menu for ${who}`);
  v = visit('account-settings', [`user=${who}`]);
  expect(/<h1>Account Settings<\/h1>/.test(v.html) && /Change Password|Password/.test(v.html) && !/Subscription/.test(v.html), `Account Settings for ${who} has a Subscription tab, or did not draw`);
}
// a tutor with Tutor LMS off is not told about Tutor LMS
v = visit('help', ['user=tutor'], undefined, false);
expect(!/Tutor LMS/.test(asked(v.html).join()) && !/Go To Tutor LMS/.test(text(v.html)), `Help for a tutor with Tutor LMS off: ${JSON.stringify(asked(v.html))}`);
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
expect(r[0] && r[0].links[1] === `Edit In Tutor LMS [edit-link] /dashboard/create-course?course_id=${M.ids['Life Sciences']}`, `the builder for a tutor kept out: ${JSON.stringify(r[0])}`);
expect(shortcuts(v.html).join(' | ') === 'Go To Tutor LMS /dashboard/my-courses | Quiz Attempts /dashboard/quiz-attempts' && !/wp-admin/.test(v.html), `a kept-out tutor's shortcuts: ${JSON.stringify(shortcuts(v.html))}`);
v = visit('resources', ['user=tutor']);
expect(topLink(v.html) === '' && !/edit-link|wp-admin/.test(v.html), 'a kept-out tutor is offered Add Resource or Edit');
v = visit('dashboard', ['user=staff']);
expect(rows(section(v.html, 'My Courses'))[0].links[1] === `Edit In Tutor LMS [edit-link] ${BUILDER(M.ids['Mathematics'])}` && shortcuts(v.html).length === 13, 'an administrator is kept out too');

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
let cards = [...v.html.matchAll(/<article class="card course has-cv" style="--sub:#3d9f70">([\s\S]*?)<\/article>/g)].map(m => m[1]);
expect(cards.length === 1 && /<h3><a href="\/my-courses\/\?course=caps-11-life-sciences">CAPS Grade 11 Life Sciences<\/a><\/h3>/.test(cards[0]) && /<a class="cv art" href="\/my-courses\/\?course=caps-11-life-sciences" tabindex="-1" aria-hidden="true"><img src="[^"]*\/assets\/img\/courses\/caps-11-life-sciences\.jpg" alt="" loading="lazy"><\/a>/.test(cards[0]) && new RegExp(`<span><b>${lsLessons.length + stepsOf(M, 'tutor_quiz', M.ids['Life Sciences']).length + stepsOf(M, 'tutor_assignments', M.ids['Life Sciences']).length}</b> lessons for learners</span>`).test(cards[0]), `a tutor's card: ${text(cards[0] || '')}`);
expect(cards[0] && cards[0].includes(`<div class="foot team"><a class="edit-link" href="/my-courses/?class=caps-11-life-sciences">Class List</a><a class="edit-link" href="${BUILDER(M.ids['Life Sciences']).replace(/&/g, '&amp;')}">Edit In Tutor LMS</a><a class="btn btn-blue" href="/my-courses/?course=caps-11-life-sciences">View Course</a></div>`) && /">View Course<\/a><\/div>\s*<\/div>\s*$/.test(cards[0]) && !/class="bar"|lessons done|Working through/.test(cards[0]), `the card's foot: ${(cards[0] || '').slice(-260)}`);
v = visit('my-courses', ['user=advisor']);
cards = [...v.html.matchAll(/<article class="card course has-cv" style="--sub:#3d9f70">([\s\S]*?)<\/article>/g)].map(m => m[1]);
expect(cards.length === 1 && !/Tutor LMS/.test(cards[0]) && /<div class="foot team"><a class="edit-link" href="\/my-courses\/\?class=caps-11-life-sciences">Class List<\/a><a class="btn btn-blue"/.test(cards[0]), "a Subject Advisor's card offers Edit In Tutor LMS");
// the course's topics for its tutor (owner, 26 Dec): what each topic holds, with no progress of their own
v = visit('my-courses', ['user=tutor', 'get=course:caps-11-life-sciences']);
const topicsPart = (v.html.split('<div class="courses topics" id="topics">')[1] || '').split('</main>')[0];
expect(/<div class="topics-top"><a class="tl-back" href="\/my-courses\/"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"\/><\/svg><span>My Courses<\/span><\/a><p>\d+ topics\. \d+ lessons\. None hidden\.<\/p><\/div>/.test(v.html) && (topicsPart.match(/>Open Topic<\/a>/g) || []).length > 1 && !/class="bar"| done</.test(topicsPart) && /<body class="[^"]*\btk\b/.test(v.html), `the tutor's topics: ${text((v.html.match(/<div class="topics-top">[\s\S]*?<\/div>/) || [''])[0])}, ${(topicsPart.match(/>Open Topic<\/a>/g) || []).length} topics`);
// a course that is not the tutor's: the cards as always
v = visit('my-courses', ['user=tutor', 'get=course:caps-11-mathematics']);
expect(!/class="courses topics"/.test(v.html) && /<article class="card course has-cv"/.test(v.html), "another tutor's course shows its topics to this tutor");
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
expect(/<div class="tk-two" id="home">\s*<div class="tk-cols">\s*<div class="tk-rail">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>Your next live lesson is today, 18:00 to 19:30<br>You can join now<\/p><\/div>/.test(v.html) && links(v.html) === 1 && /title="Opens in Microsoft Teams"/.test(v.html), "a tutor's Home while the lesson can be joined");
expect(rows(section(v.html, 'My Courses')).length === 2 && shortcuts(v.html).length === 3, "a tutor's Home lost its courses or shortcuts");
v = visit('dashboard', ['user=tutor']);
expect(/<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p[^>]*>Your next live lesson is today, 18:00 to 19:30<br>Start joining from 17:45, in 3 h 35 min<\/p><\/div>\s*<a class="btn" aria-disabled="true" title="Opens in Microsoft Teams"><svg[\s\S]*?<\/svg>Join On Teams<\/a><\/section>/.test(v.html) && !/teams\.microsoft\.com/.test(v.html), "a tutor's Home before joining opens");
v = visit('live-lessons', ['user=tutor'], '2027-02-09T17:50');
expect(lessonRows(v.html)[0] === 'caps-11-life-sciences link' && links(v.html) === 2, `Upcoming Live Lessons for the lesson's tutor: ${JSON.stringify(lessonRows(v.html))}, ${links(v.html)} links`);
v = visit(`step:${video}`, ['user=tutor'], '2027-02-09T17:50');
expect(/<div class="live"><div><b>Next Live Lesson: [^<]+<\/b><span[^>]*>[^<]*<\/span><\/div>/.test(v.html) && links(v.html) === 1, 'the next live lesson under a recording, for its tutor');
// the subject's Subject Advisor: the same, with no class plans
v = visit('dashboard', ['user=advisor'], '2027-02-09T17:50');
expect(/<div class="narrow tk-two" id="home">\s*<div class="tk-cols">\s*<div class="tk-rail">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>Your next live lesson is today, 18:00 to 19:30<br>You can join now<\/p><\/div>/.test(v.html) && links(v.html) === 1 && !/<h2>Class Plans<\/h2>/.test(v.html), "a Subject Advisor's Home while the lesson can be joined");
v = visit('dashboard', ['user=advisor']);
expect(/<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p[^>]*>Your next live lesson is today, 18:00 to 19:30<br>Start joining from 17:45, in 3 h 35 min<\/p><\/div>\s*<a class="btn" aria-disabled="true" title="Opens in Microsoft Teams"><svg[\s\S]*?<\/svg>Join On Teams<\/a><\/section>/.test(v.html) && !/teams\.microsoft\.com/.test(v.html), "a Subject Advisor's Home before joining opens");
v = visit('live-lessons', ['user=advisor'], '2027-02-09T17:50');
expect(lessonRows(v.html)[0] === 'caps-11-life-sciences link' && links(v.html) === 2, `Upcoming Live Lessons for the subject's advisor: ${JSON.stringify(lessonRows(v.html))}, ${links(v.html)} links`);
v = visit(`step:${video}`, ['user=advisor'], '2027-02-09T17:50');
expect(links(v.html) === 1, 'the next live lesson under a recording, for the Subject Advisor');
// an administrator: the same on every course's lessons, with View All on Home and Live Lessons in the menu
v = visit('dashboard', ['user=staff'], '2027-02-09T17:50');
expect(/<div class="narrow tk-two" id="home">\s*<div class="tk-cols">\s*<div class="tk-rail">\s*<div class="sec-head"><h2>Upcoming Live Lessons<\/h2><a href="\/live-lessons\/">View All<\/a><\/div>\s*<section class="next"><div><h2>CAPS Grade 11 Life Sciences<\/h2>\s*<p>The next live lesson is today, 18:00 to 19:30<br>You can join now<\/p><\/div>/.test(v.html) && links(v.html) === 1 && /title="Opens in Microsoft Teams"/.test(v.html) && !/<h2>Class Plans<\/h2>/.test(v.html), "an administrator's Home at 17:50");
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

// ---------- what waits, on Home (owner, 22 Dec: close the gaps) ----------
// A row of a waiting list: its count (or - for a set-up row), heading, line and button.
const waits = sec => [...sec.matchAll(/<li class="as-row(?: no-ic)?">(?:<div class="ic n">(\d+)<\/div>)?<div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="([^"]*)" href="([^"]*)">([^<]*)<\/a><\/div><\/li>/g)].map(m => `${m[1] || '-'} | ${un(m[2])} | ${un(m[3])} | ${m[6]} [${m[4]}] ${un(m[5])}`);
const record = (X, id, type, fields, more = {}) => { X.site.posts[id] = { type, status: 'private', title: `${type} ${id}`, ...more }; X.site.meta[id] = Object.fromEntries(Object.entries(fields).map(([k, x]) => ['_sxp_' + k, x])); };
const logged = (X, id, who, name, month, log) => { X.site.posts[id] = { type: 'sxp_task_log', status: 'publish', title: `${name}, ${month}`, author: who }; X.site.meta[id] = { _sxp_log_key: `${who}-${month}`, _sxp_log_month: month, _sxp_log: { kind: 'tutor', next: 2, changed: 0, rates: null, signed: name, lines: [{ id: 1, date: `${month}-12`, cat: 'Live lesson', desc: 'A lesson', qty: 1, rate: null, link: '', notes: '', at: 1, edited: 0, late: false, files: [] }], ...log } }; };
const T = (d, h, mi = 0) => sast(new Date(2027, 1, d, h, mi));
const busy = X => {
  X.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1' };
  X.site.options.sxp_log_first = '2027-01';
  // two proofs to check and one confirmed registration
  record(X, 701, 'sxp_registration', { status: 'proof_uploaded', learner_first: 'Ayanda', email: 'ayanda@example.com', year: '2027' }, { at: T(6, 10) });
  record(X, 702, 'sxp_registration', { status: 'proof_uploaded', learner_first: 'Bongani', email: 'bongani@example.com', year: '2027' }, { at: T(8, 10) });
  record(X, 703, 'sxp_registration', { status: 'confirmed', learner_first: 'Cebo', email: 'cebo@example.com', year: '2027', package: '1' });
  // a new application, one that is shortlisted, and one approved and signed whose dashboard is not open
  record(X, 711, 'sxp_application', { status: 'received', full_name: 'Dineo Radebe', job_title: 'Gr. 11 CAPS Mathematics Tutor' }, { at: T(9, 8) });
  record(X, 712, 'sxp_application', { status: 'shortlisted', full_name: 'Elias Nkuna', job_title: 'Gr. 11 CAPS Mathematics Tutor' });
  record(X, 713, 'sxp_application', { status: 'shortlisted', outcome: 'approved', signed_at: String(T(8, 9)), signed_name: 'Nandi Mthembu', full_name: 'Nandi Mthembu', job_title: 'Gr. 11 CAPS Life Sciences Tutor' });
  // January's task logs: Sipho's waits, Kagiso's is approved and not paid
  logged(X, 721, TUTOR, 'Sipho Mokoena', '2027-01', { submitted: T(1, 18) });
  logged(X, 722, TUTOR2, 'Kagiso Molefe', '2027-01', { submitted: T(1, 19), decisions: [{ what: 'approved', at: T(3, 9), by: STAFF, name: 'Site Owner', comment: '', files: [] }] });
  // a payment that failed on a running subscription, and a paid one whose classes were not opened two hours ago
  record(X, 731, 'sxp_sub', { state: 'running', learner: String(LEARNER), holder: '41', ended: '', cancelled: '', year: '2027', curric: 'caps', grade: '11', subjects: 'Life Sciences|Mathematics', price: '500', day: '7', next: '2027-02-07', paid_until: '2027-02-06' });
  record(X, 732, 'sxp_payment', { status: 'failed', sub: '731', kind: 'month', what: 'February 2027', period: '2027-02-07', due: '2027-02-07', cents: '50000', fee: '', tries: '1', last_try: String(T(7, 6)), open: '' });
  record(X, 733, 'sxp_payment', { status: 'paid', sub: '731', what: 'first', watch: '1', applied: '', paid_at: '2027-02-09 12:00' });
};
M = team(busy);
begin('what waits for the office', M.site);
v = visit('dashboard', ['user=staff']);
const SETTINGS = '/wp-admin/edit.php?post_type=sxp_registration&page=sxp-settings';
const OFFICE = [
  '2 | Proofs Of Payment To Check | Check each against the bank account, then choose Confirm Payment. Waiting for 3 days. | Open Payments [btn] /payments/',
  '1 | New Tutor Application | Read it, then choose Shortlisted or Not Shortlisted. New today. | Open Applications [btn] /wp-admin/edit.php?post_type=sxp_application',
  '1 | Tutor Dashboard To Open | Nandi Mthembu has signed the tutor agreement. Waiting since yesterday. | Open Demo Reviews [btn] /demo-reviews/?id=713',
  '1 | Task Log To Approve | A submitted month waits to be approved or rejected. | Open Task Log [btn] /task-log/?month=2027-01',
  '1 | Task Log To Pay | An approved month is not marked as paid yet. Choose Mark As Paid once the payment is made. | Open Task Log [btn] /task-log/?month=2027-01',
  '1 | Paid Package Not Set Up | The money is in and the classes are not open. Open the payment to see whose it is. New today. | Open Package Payments [btn] /wp-admin/edit.php?post_type=sxp_payment',
  '1 | Package Payment Failed | The card is tried again by itself and the family has been emailed. Classes close when the days of grace end. Waiting for 2 days. | Open Payments [btn btn-ghost] /payments/?tab=behind',
  '2 | Registered With No Package | Each family is reminded twice by email. A call or a WhatsApp may help. Waiting for 3 days. | Open The List [btn btn-ghost] /wp-admin/edit.php?post_type=sxp_registration&sxp_mark=no_package',
];
expect(JSON.stringify(waits(section(v.html, 'Waiting For The Office'))) === JSON.stringify(OFFICE), `what waits for the office: ${JSON.stringify(waits(section(v.html, 'Waiting For The Office')), null, 1)}`);
// what is not set up: no Paystack key in this visit, no agreement, and only two of the year's courses published
const SETUP = [
  `- | Package Payments Are Switched Off | Families can register and choose a package, and cannot pay for it on the website. | Open Settings [btn btn-ghost] ${SETTINGS}`,
  `- | The Tutor Agreement Is Not Uploaded | An approved applicant cannot sign it, so their tutor dashboard stays closed. | Open Settings [btn btn-ghost] ${SETTINGS}`,
  '- | 20 Courses Are Not Published | CAPS Grade 10 Mathematics, CAPS Grade 10 Physical Sciences, CAPS Grade 10 Life Sciences and 17 more. A learner enrolled in one of them sees nothing. | Open Course Set-Up [btn btn-ghost] /wp-admin/edit.php?post_type=sxp_registration&page=sxp-courses',
];
expect(JSON.stringify(waits(section(v.html, 'Set-Up To Finish'))) === JSON.stringify(SETUP), `what is not set up: ${JSON.stringify(waits(section(v.html, 'Set-Up To Finish')), null, 1)}`);
// the sections sit after the reviews and before My Courses
expect(v.html.indexOf('<h2>Awaiting Your Action') < v.html.indexOf('<h2>Waiting For The Office') && v.html.indexOf('<h2>Waiting For The Office') < v.html.indexOf('<h2>Set-Up To Finish') && v.html.indexOf('<h2>Set-Up To Finish') < v.html.indexOf('<h2>My Courses'), 'the order of the sections on an administrator\'s Home');
// with the Paystack key saved, package payments are on; in January the first day of lessons is asked for
v = visit('dashboard', ['user=staff', 'key=test'], '2027-01-20T10:00');
a = waits(section(v.html, 'Set-Up To Finish')).map(x => x.split(' | ')[1]);
expect(JSON.stringify(a) === JSON.stringify(['First Day Of Lessons Is Not Set', 'The Tutor Agreement Is Not Uploaded', '20 Courses Are Not Published']), `what is not set up in January, with the key saved: ${JSON.stringify(a)}`);
// nobody else is shown the office's lists
for (const who of ['tutor', 'advisor', 'learner']) expect(!/Waiting For The Office|Set-Up To Finish|Proofs Of Payment|Registered With No Package/.test(visit('dashboard', [`user=${who}`]).html), `a ${who} is shown the office's lists`);
// the list in WP Admin that the first row opens holds the two proofs
a = ask('staff', 'sxp_bill_record_find:sxp_registration,status,proof_uploaded');
expect(JSON.stringify(a) === '[[701,702]]', `the registrations with a proof to check: ${JSON.stringify(a)}`);

// nothing waiting, and everything set up that this site can show: the office's list says so, and Set-Up To Finish is left out
M = team(X => { X.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' }; });
begin('nothing waits for the office', M.site);
v = visit('dashboard', ['user=staff', 'key=test']);
expect(/<h2>Waiting For The Office(?: <span class="tk-n">\d+<\/span>)?<\/h2><\/div>\s*<div class="card ann-none">Nothing is waiting for the office\.<\/div>/.test(v.html), 'the office\'s list with nothing waiting');
a = waits(section(v.html, 'Set-Up To Finish')).map(x => x.split(' | ')[1]);
expect(JSON.stringify(a) === JSON.stringify(['The Tutor Agreement Is Not Uploaded', '20 Courses Are Not Published']), `what is left to set up: ${JSON.stringify(a)}`);

// ---------- what waits for a tutor and a Subject Advisor ----------
M = team(X => {
  X.site.options.sxp_log_first = '2027-01';
  // Sipho's January was sent back; Kagiso's has a line and was never submitted; the Subject Advisor's too
  logged(X, 721, TUTOR, 'Sipho Mokoena', '2027-01', { submitted: T(1, 18), decisions: [{ what: 'rejected', at: T(3, 9), by: STAFF, name: 'Site Owner', comment: 'One line is missing.', files: [] }] });
  logged(X, 722, TUTOR2, 'Kagiso Molefe', '2027-01', { submitted: 0 });
  logged(X, 723, ADVISOR, 'Palesa Khumalo', '2027-01', { kind: 'sa', submitted: 0, lines: [{ id: 1, date: '2027-01-12', cat: 'Tutor meeting', desc: 'Planning', qty: 0, rate: null, link: '', notes: '', at: 1, edited: 0, late: false, files: [] }] });
});
begin('what waits for a tutor', M.site);
v = visit('dashboard', ['user=tutor']);
r = waits(section(v.html, 'Awaiting Your Action'));
const plansToPost = (section(v.html, 'Class Plans').match(/>Add Plan</g) || []).length;
expect(plansToPost === 3 && JSON.stringify(r) === JSON.stringify([
  '3 | Class Plans To Post | For your live lessons of the next seven days. The first is on Tuesday 9 February at 18:00. | Open Class Plans [btn] /class-plans/',
  '1 | Task Log Sent Back | Your task log for January 2027 was not approved. Read the comment, change it, and submit it again. | Open Task Log [btn] /task-log/?month=2027-01',
]), `what waits for a tutor (${plansToPost} plans to post): ${JSON.stringify(r, null, 1)}`);
expect(v.html.indexOf('<h2>Awaiting Your Action') < v.html.indexOf('<h2>Class Plans</h2>'), 'what waits is not above Class Plans');
// the row opens the month it is about
expect(/<h2[^>]*>January 2027<\/h2>|>January 2027</.test(visit('task-log', ['user=tutor', 'get=month:2027-01']).html), 'the Task Log did not open on January');
v = visit('dashboard', ['user=tutor2']);
r = waits(section(v.html, 'Awaiting Your Action'));
// and the script a learner of theirs handed in, to mark (23 Dec, inc/marking.php)
expect(r.length === 3 && /Class Plans? To Post/.test(r[0]) && r[1] === '1 | Task Log To Submit | Your task log for January 2027 was due on Wednesday 3 February and is not submitted yet. | Open Task Log [btn] /task-log/?month=2027-01' && r[2] === '1 | Script To Mark | Handed in for Number patterns investigation. | Open Marking [btn] /marking/', `what waits for a tutor with a month not submitted: ${JSON.stringify(r, null, 1)}`);
// before the day it is due, the row says when
v = visit('dashboard', ['user=tutor2'], '2027-02-02T09:00');
expect(waits(section(v.html, 'Awaiting Your Action')).some(x => x.includes('| Task Log To Submit | Your task log for January 2027 is due on Wednesday 3 February. |')), 'the row before the due day');
// a Subject Advisor's row sits with their reviews, in one list
v = visit('dashboard', ['user=advisor']);
r = waits(section(v.html, 'Awaiting Your Action'));
expect(JSON.stringify(r) === JSON.stringify(['1 | Task Log To Submit | Your task log for January 2027 was due on Wednesday 3 February and is not submitted yet. | Open Task Log [btn] /task-log/?month=2027-01']) && !/You are all caught up/.test(section(v.html, 'Awaiting Your Action')), `what waits for a Subject Advisor: ${JSON.stringify(r, null, 1)}`);
// a tutor with every plan posted and nothing else waiting is told so
M = team();
begin('nothing waits for a tutor', M.site);
// (in the middle of the year's break in lessons there is no plan to post)
const none = visit('dashboard', ['user=tutor'], '2027-06-30T14:10');
expect(/<h2>Awaiting Your Action(?: <span class="tk-n">\d+<\/span>)?<\/h2><\/div>\s*(<ul|<div class="card ann-none">You are all caught up\.<\/div>)/.test(none.html), 'the tutor\'s list did not draw');

// ---------- a tutor's courses, ticked on their profile in WP Admin (22 Dec) ----------
M = team();
begin("a tutor's courses on their profile", M.site);
const md5 = x => require('crypto').createHash('md5').update(x).digest('hex');
const boxOf = html => [...html.matchAll(/<input type="checkbox" name="sxp_office_courses\[\]" value="(\d+)"( checked)?( disabled)?> ([^<]*)<\/label>/g)].map(m => `${m[4]}${m[2] ? ' ticked' : ''}${m[3] ? ' fixed' : ''}`);
v = visit('x', ['user=staff', `admin-page=sxp_office_profile_box:user${TUTOR2}`]);
expect(/<h2>Courses This Tutor Teaches<\/h2>/.test(v.html) && JSON.stringify(boxOf(v.html).filter(x => /ticked/.test(x))) === JSON.stringify(['CAPS Grade 11 Mathematics ticked']) && boxOf(v.html).includes('CAPS Grade 11 Life Sciences'), `the box for a tutor: ${JSON.stringify(boxOf(v.html))}`);
// nobody but an administrator is shown it, and it is not there for someone who is not a tutor
expect(!/Courses This Tutor Teaches/.test(visit('x', ['user=tutor', `admin-page=sxp_office_profile_box:user${TUTOR2}`]).html) && !/Courses This Tutor Teaches/.test(visit('x', ['user=staff', `admin-page=sxp_office_profile_box:user${LEARNER}`]).html), 'the box is shown to a tutor, or for a learner');
// ticking Life Sciences adds it; a save without the code, or by a tutor, changes nothing
const tick = (who, ids, code) => visit('x', [`user=${who}`, `cron=edit_user_profile_update:${TUTOR2}`, `post=sxp_office_profile_nonce:${code === undefined ? md5('shim-nonce' + 'sxp_office_profile_' + TUTOR2) : code}`, ...ids.map(i => `post=sxp_office_courses[]:${i}`)]);
const listed = () => (JSON.parse(fs.readFileSync(db, 'utf8')).usermeta[TUTOR2]._tutor_instructor_course_id || []).map(Number).sort((x, y) => x - y);
tick('tutor', [MA, LS]); tick('staff', [MA, LS], 'wrong');
expect(JSON.stringify(listed()) === JSON.stringify([MA]), `a save by a tutor or without the code changed the courses: ${JSON.stringify(listed())}`);
tick('staff', [MA, LS]);
expect(JSON.stringify(listed()) === JSON.stringify([MA, LS].sort((x, y) => x - y)), `the courses after ticking Life Sciences: ${JSON.stringify(listed())}`);
r = rows(section(visit('dashboard', ['user=tutor2']).html, 'My Courses'));
expect(r.map(x => x.name).sort().join() === 'CAPS Grade 11 Life Sciences,CAPS Grade 11 Mathematics', `the tutor's Home after the tick: ${JSON.stringify(r.map(x => x.name))}`);
// unticking takes a course away, and leaves the other
tick('staff', [LS]);
expect(JSON.stringify(listed()) === JSON.stringify([LS]), `the courses after unticking Mathematics: ${JSON.stringify(listed())}`);

// ---------- the class list (22 Dec, Proposed: the plugin's inc/class-list.php) ----------
// Life Sciences has Thabo (the mock's learner, with some steps done), Zanele and Bongani; the second tutor enrolled
// in it to look around; one enrolment has ended. Mathematics has Thabo alone.
M = team(X => {
  const person = (id, name, email) => { X.site.users = X.site.users || {}; X.site.users[id] = { user_email: email, first_name: name.split(' ')[0], display_name: name, roles: ['subscriber'] }; };
  const enrol = (who, course, status = 'completed') => { X.site.posts[X.next.id++] = { type: 'tutor_enrolled', status, title: 'Course Enrolled', author: who, parent: course }; };
  person(611, 'zanele Dube', 'zanele@example.com'); enrol(611, X.ids['Life Sciences']);
  person(612, 'Bongani <b>Cele</b>', 'bongani@example.com'); enrol(612, X.ids['Life Sciences']);
  person(613, 'Left Already', 'left@example.com'); enrol(613, X.ids['Life Sciences'], 'cancel');
  enrol(TUTOR2, X.ids['Life Sciences']);
  // Zanele has finished every lesson of the course; quizzes and assignments stay open
  X.site.usermeta[611] = Object.fromEntries(stepsOf(X, 'lesson', X.ids['Life Sciences']).map(id => [`_tutor_completed_lesson_id_${id}`, '1']));
});
begin('the class list', M.site);
const listOf = html => [...part(html, '<div class="narrow" id="class-list">', '</section>').matchAll(/<li class="as-row"><div class="ic n">([^<]*)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><\/li>/g)].map(m => `${m[1]} | ${un(m[2])} | ${m[3]}`);
const lsAll = stepsOf(M, 'lesson', M.ids['Life Sciences']).length + stepsOf(M, 'tutor_quiz', M.ids['Life Sciences']).length + stepsOf(M, 'tutor_assignments', M.ids['Life Sciences']).length;
v = visit('my-courses', ['user=tutor', 'get=class:caps-11-life-sciences']);
let cl = listOf(v.html);
expect(/<h1>Class List<\/h1>/.test(v.html) && /CAPS Grade 11 Life Sciences/.test(part(v.html, '<header class="topbar">', '</header>')) && /<a class="tl-back" href="\/my-courses\/"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"\/><\/svg>My Courses<\/a>/.test(v.html) && /<h2>3 Learners<\/h2>/.test(v.html), `a tutor's class list: the page (${text(part(v.html, '<header class="topbar">', '</ul>')).slice(0, 200)})`);
// each with the sentence about live lessons too (who pressed Join: inc/joined.php, told in live-cases.js)
const JOINED = ' Pressed Join for none of the 5 live lessons in the last 14 days.';
expect(cl.length === 3 && cl[0] === 'B&lt; | Bongani &lt;b&gt;Cele&lt;/b&gt; | No steps done yet.' + JOINED && /^TN \| Thabo Nkosi \| \d+ of \d+ steps done\. /.test(cl[1]) && cl[1].endsWith(JOINED) && /^ZD \| zanele Dube \| \d+ of \d+ steps done\. /.test(cl[2]) && cl[2].endsWith(JOINED), `the learners by name, each with how far they are: ${JSON.stringify(cl)}`);
expect(!/<b>Cele<\/b>/.test(v.html), 'code in a name is shown as text');
const zan = (cl[2] || '').match(/(\d+) of (\d+)/) || [];
expect(+zan[1] === stepsOf(M, 'lesson', M.ids['Life Sciences']).length && +zan[2] >= +zan[1], `a learner who finished every lesson: ${zan[1]} of ${zan[2]} (the course has ${lsAll} steps)`);
expect(!/example\.com|@/.test(part(v.html, '<div class="narrow" id="class-list">', '</section>')) && !/Kagiso|Left Already/.test(part(v.html, '<div class="narrow" id="class-list">', '</section>')), 'no email address, nobody from the team, and nobody whose enrolment ended');
expect(menu(v.html).length > 0 && /class="active"[^>]*data-key="courses"|data-key="courses"[^>]*class="active"|data-key="courses" href="[^"]*" class="active"/.test(v.html), 'Courses is marked in the menu');
// who else reads it
v = visit('my-courses', ['user=advisor', 'get=class:caps-11-life-sciences']);
expect(listOf(v.html).length === 3, "a Subject Advisor reads the list of her subject's course");
v = visit('my-courses', ['user=staff', 'get=class:caps-11-mathematics']);
expect(listOf(v.html).join() === 'TN | Thabo Nkosi | ' + (listOf(v.html)[0] || '').split(' | ')[2] && /<h2>1 Learner<\/h2>/.test(v.html), `an administrator reads any course's: ${JSON.stringify(listOf(v.html))}`);
// who does not: each gets the Courses page as always
for (const [who, key, why] of [['tutor', 'caps-11-mathematics', "another tutor's course"], ['advisor', 'caps-11-mathematics', 'a course of another subject'], ['learner', 'caps-11-life-sciences', 'a learner'], ['parent', 'caps-11-life-sciences', 'a parent'], ['tutor', 'no-such-course', 'a course that does not exist'], ['tutor', 'caps-12-mathematics', 'a course that is still a draft']]) {
  v = visit('my-courses', [`user=${who}`, `get=class:${key}`]);
  expect(!/id="class-list"|Class List<\/h1>|zanele|Bongani/.test(v.html) && /<div class="courses big">/.test(v.html), `${why}: no class list (${who})`);
}
// an empty class
M = team(X => { Object.keys(X.site.posts).forEach(id => { if (X.site.posts[id].type === 'tutor_enrolled') delete X.site.posts[id]; }); });
begin('a class with no learners', M.site);
v = visit('my-courses', ['user=tutor', 'get=class:caps-11-life-sciences']);
expect(/<h2>0 Learners<\/h2>/.test(v.html) && /<div class="card ann-none">No learner is in this class yet\.<\/div>/.test(v.html) && listOf(v.html).length === 0, 'an empty class says so');

// ---------- the team's look (owner, 25 Dec: "Put the trial look on the website") ----------
M = team();
begin("the team's look", M.site);
const tk = html => /<body class="[^"]*\bdash tk"/.test(html);
// the links that start a group of the menu
const gaps = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"[^>]*>/g)].filter(m => /class="[^"]*\bnav-gap\b/.test(m[0])).map(m => m[1]).join();
// a list's count beside its heading, and what its rows add up to: the number in a row's square, or one
const counted = (html, title) => { const sec = section(html, title), n = (sec.match(/<h2>[^<]* <span class="tk-n">(\d+)<\/span><\/h2>/) || [])[1];
  const sum = [...sec.matchAll(/<li class="as-row[^"]*">(?:<div class="ic n">(\d+)<\/div>)?/g)].reduce((t, m) => t + (+m[1] > 0 ? +m[1] : 1), 0);
  return [n === undefined ? null : +n, sum]; };
// who has it: the team on every page but the course page; a learner and a parent never
for (const [who, page, has] of [['staff', 'dashboard', true], ['tutor', 'dashboard', true], ['advisor', 'dashboard', true], ['tutor', 'my-courses', true], ['tutor', 'timetable', true], ['tutor', 'announcements', true],
  ['tutor', 'resources', true], ['tutor', 'account-settings', true], ['tutor', 'help', true], ['tutor', `step:${stepsOf(M, 'lesson', M.ids['Life Sciences'])[0]}`, false], ['learner', 'dashboard', false], ['parent', 'dashboard', false]]) {
  const h = visit(page, [`user=${who}`]).html;
  expect(/<body /.test(h) && tk(h) === has, `${who} on ${page}: the look is ${tk(h) ? 'on' : 'off'}`);
  if (!has) expect(gaps(h) === '' || /cpage/.test(h), `${who} on ${page}: a menu with no groups has no gaps: ${gaps(h)}`);
}
// the menu's groups: Home; the people and the money; teaching; the year; the classroom
v = visit('dashboard', ['user=staff']);
expect(gaps(v.html) === 'reviews,plans,planner,courses', `a director's groups start at: ${gaps(v.html)}`);
expect(gaps(visit('dashboard', ['user=tutor']).html) === 'plans,planner,courses', "a tutor's groups");
expect(gaps(visit('dashboard', ['user=advisor']).html) === 'reviews,marking,planner,courses', "a Subject Advisor's groups: Demo Reviews stands alone once");
// a group of one joins the group of one before it: a VA's Demo Reviews, ATPs and Planner are one group
expect(gaps(visit('dashboard', ['user=va', 'vas=on']).html) === 'reviews,courses' && menu(visit('dashboard', ['user=va', 'vas=on']).html).startsWith('home,reviews,atp,planner,courses'), `a VA's groups: ${gaps(visit('dashboard', ['user=va', 'vas=on']).html)}`);
expect(gaps(visit('dashboard', ['user=pva', 'vas=on']).html) === 'reviews,atp,courses', `a Payments VA's groups: ${gaps(visit('dashboard', ['user=pva', 'vas=on']).html)}`);
expect(/<a data-key="home" href="[^"]*" class="active">/.test(v.html), 'the open page is marked, and Home starts no group');
// Home is written in the order a phone reads it: the next lesson, the lists, then the month's numbers and the shortcuts
const order = ['<div class="narrow tk-two" id="home">', '<div class="tk-cols">', '<div class="tk-rail">', '<section class="next', '<div class="tk-main">', 'Set-Up To Finish', '<h2>My Courses', '<div class="tk-rail">', 'View Overview', '<h2>Shortcuts</h2>'];
let at = -1;
expect(order.every(x => { at = v.html.indexOf(x, at + 1); return at >= 0; }), "a director's Home: the next lesson, the lists, then the month and the shortcuts");
expect(v.html.split('<div class="tk-rail">').length === 3 && v.html.split('<div class="tk-main">').length === 2, 'two boxes beside one');
const tHome = visit('dashboard', ['user=tutor']).html;
expect(/<div class="tk-two" id="home">/.test(tHome) && tHome.indexOf('<h2>Class Plans</h2>') > tHome.indexOf('<div class="tk-main">') && tHome.indexOf('<h2>Class Plans</h2>') < tHome.lastIndexOf('<div class="tk-rail">'), "a tutor's class plans are among the lists");
// each list's heading says how much is in it; an empty list's says nothing
for (const title of ['Awaiting Your Action', 'Waiting For The Office', 'Set-Up To Finish', 'My Courses']) {
  const [n, sum] = counted(v.html, title);
  expect(sum > 0 ? n === sum : n === null, `the count beside ${title}: ${n}, and its rows add up to ${sum}`);
}
expect(counted(v.html, 'My Courses')[0] === rows(section(v.html, 'My Courses')).length && !/tk-n/.test(section(v.html, 'Shortcuts')), 'one for each course, and no count beside Shortcuts');
const [tn, tsum] = counted(tHome, 'Awaiting Your Action');
expect(tsum > 0 ? tn === tsum : tn === null && /<h2>Awaiting Your Action<\/h2><\/div>\s*<div class="card ann-none">/.test(tHome), `a tutor's count: ${tn}, and the rows add up to ${tsum}`);
expect(!/tk-cols|tk-n|nav-gap/.test(visit('dashboard', ['user=learner']).html), "a learner's Home has none of it");

console.log(`team portal cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
