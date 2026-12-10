// What the learner's dashboard does with each kind of visit, checked with the WordPress stand-in (shim.php).
// No browser is needed. Home is Tutor LMS's dashboard page (/dashboard/): a learner gets this theme's page there,
// staff and tutors keep Tutor LMS's own. My Courses is a page of ours. Each story starts with its own site.
// Usage: node site/tests/dash-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, empty, LEARNER } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the page gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
// the course cards of a page: title, topic, the bar's width, the line at the foot, the button and where it leads
const cards = html => [...html.matchAll(/<article class="card course">([\s\S]*?)<\/article>/g)].map(m => ({
  title: unescape((m[1].match(/<h3>([^<]*)<\/h3>/) || [])[1] || ''),
  letter: (m[1].match(/<div class="ic" style="background:([^"]*)">([^<]*)<\/div>/) || [])[2] || '',
  grad: (m[1].match(/<div class="ic" style="background:([^"]*)">/) || [])[1] || '',
  topic: unescape((m[1].match(/Working through <b>([^<]*)<\/b>/) || [])[1] || ''),
  bar: (m[1].match(/<div class="bar" aria-label="(\d+)% complete"><i style="width:(\d+)%">/) || []).slice(1).join(','),
  foot: (m[1].match(/<div class="foot"><span>([^<]*)<\/span>/) || [])[1] || '',
  button: (m[1].match(/<a class="btn btn-blue" [^>]*>([^<]*)<\/a>/) || [])[1] || '',
  off: /<a class="btn btn-blue" aria-disabled="true">/.test(m[1]),
  link: (m[1].match(/<a class="btn btn-blue" href="([^"]*)"/) || [])[1] || '',
  head: (m[1].match(/<a class="head" href="([^"]*)"/) || [])[1] || '',
}));
const menu = (html, where) => { const part = (html.match(where === 'bar' ? /<nav class="tabbar"[\s\S]*?<\/nav>/ : /<aside class="side">[\s\S]*?<\/aside>/) || [''])[0];
  return [...part.matchAll(/<a ([^>]*)>(?:<svg[\s\S]*?<\/svg>)(?:<span>)?([^<]*)/g)].map(m => ({ name: m[2], key: (m[1].match(/data-key="([^"]*)"/) || [])[1] || '', href: (m[1].match(/href="([^"]*)"/) || [])[1] || '', off: /aria-disabled="true"/.test(m[1]), active: /class="active"/.test(m[1]) })); };
const greeting = html => unescape((html.match(/<header class="topbar">\s*<div>\s*<h1>([^<]*)<\/h1>/) || [])[1] || '');
const who = html => (html.match(/<p class="sub">([^<]*)<\/p>/) || [])[1];

// ---------- nobody logged in ----------
begin('not logged in');
let v = visit('dashboard', ['tutor']);
expect(sentTo(v) === '/log-in/?redirect_to=%2Fdashboard%2F', `Home sends a visitor to "${sentTo(v)}"`);
v = visit('my-courses', ['tutor']);
expect(sentTo(v) === '/log-in/?redirect_to=%2Fmy-courses%2F', `My Courses sends a visitor to "${sentTo(v)}"`);
v = visit('dashboard', ['tutor', 'qv=tutor_dashboard_page:retrieve-password']);
expect(/^TUTOR /.test(v.html), `Tutor LMS's own page under the dashboard is not left to it: "${v.html.slice(0, 60)}"`);

// ---------- the mock's learner ----------
const mock = siteFromMock();
const steps = s => mock.SXP.courses[s].topics.reduce((n, t) => n + t.lessons.length, 0);
const topicAt = (s, i) => { let n = 0; for (const t of mock.SXP.courses[s].topics) { n += t.lessons.length; if (i < n) return t.t; } return ''; };
begin('a learner with two courses', mock.site);
v = visit('dashboard', ['tutor', 'user=learner', 'hour=15']);
expect(greeting(v.html) === 'Good afternoon, Thabo' && who(v.html) === 'CAPS Grade 11', `greeting "${greeting(v.html)}", under it "${who(v.html)}"`);
let c = cards(v.html);
expect(c.length === 2 && c[0].title === 'CAPS Grade 11 Mathematics' && c[1].title === 'CAPS Grade 11 Life Sciences', `the cards: ${JSON.stringify(c.map(x => x.title))}`);
for (const [i, s] of ['Mathematics', 'Life Sciences'].entries()) {
  const total = steps(s), done = mock.SXP.progress[s], pct = Math.round(done / total * 100);
  expect(c[i] && c[i].foot === `${done} of ${total} lessons done` && c[i].bar === `${pct},${pct}`, `${s}: foot "${c[i] && c[i].foot}", bar ${c[i] && c[i].bar}, expected ${done} of ${total} and ${pct}%`);
  expect(c[i] && c[i].topic === topicAt(s, done), `${s}: working through "${c[i] && c[i].topic}", expected "${topicAt(s, done)}"`);
  expect(c[i] && c[i].letter === mock.SXP.courses[s].short && c[i].grad === mock.SXP.courses[s].grad, `${s}: the square shows "${c[i] && c[i].letter}" on ${c[i] && c[i].grad}, the mock has "${mock.SXP.courses[s].short}" on ${mock.SXP.courses[s].grad}`);
  expect(c[i] && c[i].button === 'Continue' && /^\/courses\/caps-11-[a-z-]+\/step\/\d+\/$/.test(c[i].link) && c[i].head === c[i].link, `${s}: the button "${c[i] && c[i].button}" leads to "${c[i] && c[i].link}", the heading to "${c[i] && c[i].head}"`);
}
expect(/<section class="next none"><div><h2>No Live Lessons In The Next 7 Days<\/h2><p>Check your timetable for the full term\.<\/p><\/div><\/section>/.test(v.html), 'the line for no next live lesson is missing');
expect(/<div class="card lessons"><div class="empty">No live lessons in the next 7 days\.<\/div><\/div>/.test(v.html), 'the line for no live lessons this week is missing');
expect(!/Announcements<\/h2>/.test(v.html), 'Announcements shows with nothing in it');
// the frame
let m = menu(v.html, 'side');
expect(m.map(x => x.name).join() === 'Home,My Courses,Live Lessons,Timetable,Announcements,Assessments,Resources,Help,Log Out', `the side menu: ${m.map(x => x.name)}`);
expect(m.filter(x => x.active).map(x => x.key).join() === 'home', `marked as the open page: ${m.filter(x => x.active).map(x => x.key)}`);
expect(m.filter(x => !x.off).map(x => `${x.key} ${x.href}`).join() === 'home /dashboard/,courses /my-courses/,logout /wp-login.php?action=logout&amp;redirect_to=%2F&amp;_wpnonce=shim', `the links that work: ${m.filter(x => !x.off).map(x => `${x.key} ${x.href}`)}`);
expect(m.filter(x => x.off).every(x => x.href === '') && m.filter(x => x.off).map(x => x.key).join() === 'live,timetable,announcements,assessments,resources,help', `switched off: ${m.filter(x => x.off).map(x => x.key)}`);
m = menu(v.html, 'bar');
expect(m.map(x => x.name).join() === 'Home,Courses,Live,Timetable,More' && m[0].active && m[2].off && m[3].off, `the phone's bar: ${JSON.stringify(m.map(x => [x.name, x.off]))}`);
expect(/<button class="avatar" type="button" aria-label="Account" aria-haspopup="true" aria-expanded="false">T<\/button>/.test(v.html) && /<div class="acct-who"><b>Thabo Nkosi<\/b><span>thabo@example\.com<\/span><\/div>/.test(v.html), 'the profile circle or its menu is not as expected');
// only this theme's styles and scripts, no copy kept, not for search engines, no WordPress toolbar
const sheets = [...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join();
const scripts = [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join();
expect(sheets === 'sxp-site,sxp-dash,sxp-wp' && scripts === 'sxp-dash', `styles ${sheets}; scripts ${scripts}`);
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by a search engine');
v = visit('dashboard', ['tutor', 'user=learner', 'admin-bar']);
expect(!/wpadminbar/.test(v.html), "WordPress's toolbar shows on the dashboard");
// the greeting follows the hour
for (const [hour, words] of [[0, 'Good morning'], [11, 'Good morning'], [12, 'Good afternoon'], [17, 'Good afternoon'], [18, 'Good evening'], [23, 'Good evening']]) {
  v = visit('dashboard', ['tutor', 'user=learner', `hour=${hour}`]);
  expect(greeting(v.html) === `${words}, Thabo`, `at ${hour}:00 the greeting is "${greeting(v.html)}"`);
}
// My Courses
v = visit('my-courses', ['tutor', 'user=learner']);
c = cards(v.html);
expect(greeting(v.html) === 'My Courses' && who(v.html) === undefined && /<div class="courses big">/.test(v.html), `My Courses: title "${greeting(v.html)}"`);
expect(c.length === 2 && c.every(x => x.button === 'View Course') && c[0].foot === `${mock.SXP.progress.Mathematics} of ${steps('Mathematics')} lessons done`, `My Courses cards: ${JSON.stringify(c.map(x => [x.title, x.button, x.foot]))}`);
m = menu(v.html, 'side');
expect(m.filter(x => x.active).map(x => x.key).join() === 'courses', `My Courses marks ${m.filter(x => x.active).map(x => x.key)} as open`);
expect(!/No Live Lessons|Good (morning|afternoon|evening)/.test(v.html), 'My Courses shows parts of Home');
// Tutor LMS's own pages under the dashboard are left to it for now
v = visit('dashboard', ['tutor', 'user=learner', 'qv=tutor_dashboard_page:enrolled-courses']);
expect(/^TUTOR /.test(v.html), "a learner on one of Tutor LMS's own pages under the dashboard does not get Tutor LMS's page");

// ---------- staff and tutors ----------
begin('staff and tutors', siteFromMock().site);
for (const who of ['staff', 'tutor']) {
  v = visit('dashboard', ['tutor', `user=${who}`]);
  expect(/^TUTOR /.test(v.html), `${who} do not keep Tutor LMS's own dashboard: "${v.html.slice(0, 60)}"`);
  v = visit('my-courses', ['tutor', `user=${who}`]);
  expect(greeting(v.html) === 'My Courses' && cards(v.html).length === 0 && /<div class="card empty">Your courses will show here once your package is active\.<\/div>/.test(v.html), `${who} on My Courses: "${greeting(v.html)}", ${cards(v.html).length} cards`);
}

// ---------- a learner with nothing yet ----------
begin('a learner with no courses');
v = visit('dashboard', ['tutor', 'user=learner', 'hour=9']);
expect(greeting(v.html) === 'Good morning, Thabo' && who(v.html) === undefined, `greeting "${greeting(v.html)}", under it "${who(v.html)}"`);
expect(cards(v.html).length === 0 && /<div class="courses">\s*<div class="card empty">Your courses will show here once your package is active\.<\/div>/.test(v.html), 'the line for no courses is missing');
v = visit('my-courses', ['tutor', 'user=learner']);
expect(/<div class="courses big">\s*<div class="card empty">Your courses will show here once your package is active\.<\/div>/.test(v.html), 'My Courses: the line for no courses is missing');
v = visit('my-courses', ['user=learner']);
expect(greeting(v.html) === 'My Courses' && cards(v.html).length === 0, 'with Tutor LMS off, My Courses does not hold up');

// ---------- what counts and what does not ----------
const odd = empty(), next = { id: 200 };
const T = (t, titles, more = {}) => ({ t, ...more, steps: titles.map(x => (typeof x === 'string' ? { title: x, kind: 'lesson' } : x)) });
// every step finished
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Mathematics', done: 3, topics: [T('Sequences', ['Arithmetic', 'Geometric']), T('Functions', [{ title: 'Inverse functions quiz', kind: 'tutor_quiz' }])] });
// no steps yet
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Physical Sciences', topics: [] });
// a step and a topic still being written, and names with code in them
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Life Sciences', done: 1, topics: [T('DNA <b>& RNA</b>', ['The code of life', { title: 'Draft lesson', kind: 'lesson', status: 'draft' }, { title: 'DNA assignment', kind: 'tutor_assignments' }]), T('Meiosis', ['Phases'], { status: 'draft' }), T('Genetics "basics"', ['Mendel'])] });
// a course the learner is not enrolled in, one whose enrolment was cancelled, and one that is still a draft
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Geography', enrolled: false, topics: [T('Climate', ['Mid-latitude cyclones'])] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Accounting', enrolment: 'cancel', topics: [T('Companies', ['Ledgers'])] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Economics', status: 'draft', topics: [T('Macroeconomics', ['The circular flow'])] });
// a course in another grade: the line under the greeting then names neither
addCourse(odd, next, { curric: 'IEB', grade: 11, subject: 'Mathematics', topics: [T('Number patterns', ['Quadratic sequences'])] });
// a course that is not one of the year's (no key): not shown
const stray = next.id++; odd.posts[stray] = { type: 'courses', status: 'publish', title: 'A Sample Course' }; odd.posts[next.id++] = { type: 'tutor_enrolled', status: 'completed', title: 'Course Enrolled', parent: stray, author: LEARNER };
begin('what counts and what does not', odd);
v = visit('dashboard', ['tutor', 'user=learner', 'hour=20']);
c = cards(v.html);
expect(c.map(x => x.title).join() === 'CAPS Grade 12 Mathematics,CAPS Grade 12 Physical Sciences,CAPS Grade 12 Life Sciences,IEB Grade 11 Mathematics', `the cards: ${c.map(x => x.title)}`);
expect(who(v.html) === undefined, `two grades, and the line under the greeting says "${who(v.html)}"`);
expect(c[0] && c[0].foot === '3 of 3 lessons done' && c[0].bar === '100,100' && c[0].topic === 'Functions' && c[0].button === 'Continue' && c[0].link !== '', `all finished: ${JSON.stringify(c[0])}`);
expect(c[1] && c[1].foot === 'No lessons yet' && c[1].bar === '0,0' && c[1].topic === '' && c[1].off && c[1].link === '' && c[1].letter === 'P', `no steps yet: ${JSON.stringify(c[1])}`);
expect(c[2] && c[2].foot === '1 of 3 lessons done' && c[2].bar === '33,33' && c[2].topic === 'DNA <b>& RNA</b>', `drafts left out: ${JSON.stringify(c[2])}`);
expect(!/<b>& RNA<\/b>/.test(v.html) && /DNA &lt;b&gt;&amp; RNA&lt;\/b&gt;/.test(v.html), 'a name with code in it is printed as code');
expect(c[3] && c[3].foot === '0 of 1 lessons done' && c[3].topic === 'Number patterns' && c[3].letter === 'M', `nothing started: ${JSON.stringify(c[3])}`);

console.log(`dashboard cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
