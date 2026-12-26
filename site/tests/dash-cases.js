// What the learner's dashboard does with each kind of visit, checked with the WordPress stand-in (shim.php).
// No browser is needed. Home is Tutor LMS's dashboard page (/dashboard/): a learner gets this theme's page there,
// staff and tutors keep Tutor LMS's own. My Courses is a page of ours. A lesson keeps Tutor LMS's address: an enrolled
// learner gets this theme's course page there, and "Mark As Complete" is Tutor LMS's own form. Tutor LMS's other
// screens (its course list, a course's front page, its registration pages, its account pages, a member's public page)
// send a visitor or a learner to a page of ours. Each story starts with its own site.
// Usage: node site/tests/dash-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, empty, LEARNER, FIRST_VISIT } = require('./dash-data.js');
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
  // every visit happens at the mock's own moment (Tuesday 9 February 2027, 14:10) unless it names another
  const clock = args.some(a => a.startsWith('now=')) ? [] : ['now=2027-02-09T14:10'];
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...clock, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the page gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
// the course cards of a page (owner, 26 Dec): the picture and the subject's colour over it, the title, the topic, the line
// at the foot (how many topics; a card has no progress), the button and where it leads, and where the name leads
const cards = html => [...html.matchAll(/<article class="card course has-cv" style="--sub:([^"]*)">([\s\S]*?)<\/article>/g)].map(m => ({
  colour: m[1],
  pic: (m[2].match(/<a class="cv(?: art)?" [^>]*><img src="([^"]*)" alt="" loading="lazy"><\/a>/) || [])[1] || '',
  art: /<a class="cv art" /.test(m[2]),   // the course's own banner, shown as it is (owner, 26 Dec)
  title: unescape((m[2].match(/<h3>(?:<a href="[^"]*">)?([^<]*)/) || [])[1] || ''),
  topic: unescape((m[2].match(/Working through <b>([^<]*)<\/b>/) || [])[1] || ''),
  bar: /class="bar"/.test(m[2]),
  foot: (m[2].match(/<div class="foot"><span>([^<]*)<\/span>/) || [])[1] || '',
  button: (m[2].match(/<a class="btn btn-blue" [^>]*>([^<]*)<\/a>/) || [])[1] || '',
  off: /<a class="btn btn-blue" aria-disabled="true">/.test(m[2]),
  link: (m[2].match(/<a class="btn btn-blue" href="([^"]*)"/) || [])[1] || '',
  head: unescape((m[2].match(/<h3><a href="([^"]*)">/) || [])[1] || ''),
}));
// a course's topics, at My Courses with the course named: each topic's card, in the design the course cards had
const topicCards = html => [...html.matchAll(/<article class="card course">([\s\S]*?)<\/article>/g)].map(m => ({
  n: (m[1].match(/<div class="ic" style="background:[^"]*">(\d+)<\/div>/) || [])[1] || '',
  grad: (m[1].match(/<div class="ic" style="background:([^"]*)">/) || [])[1] || '',
  title: unescape((m[1].match(/<h3>([^<]*)<\/h3>/) || [])[1] || ''),
  holds: ((m[1].match(/<div class="fact"><svg[\s\S]*?<\/svg><span>([\s\S]*?)<\/span><\/div>/) || [])[1] || '').replace(/<\/?b>/g, ''),
  bar: (m[1].match(/<div class="bar" aria-label="(\d+)% complete"><i style="width:(\d+)%">/) || []).slice(1).join(','),
  foot: (m[1].match(/<div class="foot"><span>([^<]*)<\/span>/) || [])[1] || '',
  link: (m[1].match(/<a class="btn btn-blue" href="([^"]*)">Open Topic<\/a>/) || [])[1] || '',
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
v = visit('dashboard', ['tutor', 'qv=tutor_dashboard_page:logout']);
expect(/^TUTOR /.test(v.html), `Tutor LMS's own log out address under the dashboard is not left to it: "${v.html.slice(0, 60)}"`);

// ---------- the mock's learner ----------
const mock = siteFromMock();
const steps = s => mock.SXP.courses[s].topics.reduce((n, t) => n + t.lessons.length, 0);
const topicAt = (s, i) => { let n = 0; for (const t of mock.SXP.courses[s].topics) { n += t.lessons.length; if (i < n) return t.t; } return ''; };
// with no timetable set yet: the live lesson parts say so in the mock's own words (live-cases.js has the rest)
begin('a learner with two courses', { ...mock.site, options: { ...mock.site.options, sxp_timetable: undefined } });
v = visit('dashboard', ['tutor', 'user=learner', 'hour=15']);
expect(greeting(v.html) === 'Good afternoon, Thabo' && who(v.html) === 'CAPS Grade 11', `greeting "${greeting(v.html)}", under it "${who(v.html)}"`);
let c = cards(v.html);
expect(c.length === 2 && c[0].title === 'CAPS Grade 11 Mathematics' && c[1].title === 'CAPS Grade 11 Life Sciences', `the cards: ${JSON.stringify(c.map(x => x.title))}`);
for (const [i, s] of ['Mathematics', 'Life Sciences'].entries()) {
  const total = steps(s), done = mock.SXP.progress[s], pct = Math.round(done / total * 100);
  const n = mock.SXP.courses[s].topics.length;
  expect(c[i] && c[i].foot === `${n} topics` && !c[i].bar && !/lessons done/.test(v.html), `${s}: foot "${c[i] && c[i].foot}", a bar ${c[i] && c[i].bar}, expected "${n} topics" and no progress on the card`);
  expect(c[i] && c[i].button === 'Continue' && /\/step\/\d+\/$/.test(c[i].link) && c[i].head === `/my-courses/?course=caps-11-${s.toLowerCase().replace(/ /g, '-')}`, `${s}: Continue leads to "${c[i] && c[i].link}", the name to "${c[i] && c[i].head}"`);
  expect(c[i] && c[i].topic === topicAt(s, done), `${s}: working through "${c[i] && c[i].topic}", expected "${topicAt(s, done)}"`);
  expect(c[i] && c[i].colour === mock.SXP.courses[s].colour && c[i].pic.endsWith('/assets/' + mock.SXP.courses[s].pic) && c[i].art && /^img\/courses\/caps-11-[a-z-]+\.jpg$/.test(mock.SXP.courses[s].pic) && fs.existsSync(path.join(theme, 'assets', mock.SXP.courses[s].pic)), `${s}: the picture is "${c[i] && c[i].pic}" (a banner: ${c[i] && c[i].art}) in ${c[i] && c[i].colour}, the mock has ${mock.SXP.courses[s].pic} in ${mock.SXP.courses[s].colour}`);
  expect(c[i] && c[i].button === 'Continue' && /^\/courses\/caps-11-[a-z-]+\/step\/\d+\/$/.test(c[i].link), `${s}: the button "${c[i] && c[i].button}" leads to "${c[i] && c[i].link}"`);
}
expect(/<section class="next none" data-tour-title="[^"]*" data-tour="[^"]*"><div><h2>No Live Lessons In The Next 7 Days<\/h2><p>Check your timetable for the full term\.<\/p><\/div><\/section>/.test(v.html), 'the line for no next live lesson is missing');
expect(/<div class="card lessons"><div class="empty">No live lessons in the next 7 days\.<\/div><\/div>/.test(v.html), 'the line for no live lessons this week is missing');
expect((v.html.match(/<article class="card post"/g) || []).length === 2 && /<h2>Announcements<\/h2><a href="\/announcements\/">View All<\/a>/.test(v.html), 'the latest two announcements are not on Home (news-cases.js has the rest)');
expect(/<h2>Live Lessons This Week<\/h2><a href="\/timetable\/">Full Timetable<\/a>/.test(v.html), 'the Full Timetable link on Home does not lead to the Timetable page');
// the frame
let m = menu(v.html, 'side');
expect(m.map(x => x.name).join() === 'Home,My Courses,Live Lessons,Timetable,Announcements,Assessments,Resources,Help,Log Out', `the side menu: ${m.map(x => x.name)}`);
expect(m.filter(x => x.active).map(x => x.key).join() === 'home', `marked as the open page: ${m.filter(x => x.active).map(x => x.key)}`);
expect(m.filter(x => !x.off).map(x => `${x.key} ${x.href}`).join() === 'home /dashboard/,courses /my-courses/,live /live-lessons/,timetable /timetable/,announcements /announcements/,assessments /assessments/,resources /resources/,help /help/,logout /wp-login.php?action=logout&amp;redirect_to=%2F&amp;_wpnonce=shim', `the links that work: ${m.filter(x => !x.off).map(x => `${x.key} ${x.href}`)}`);
expect(m.filter(x => x.off).length === 0, `switched off: ${m.filter(x => x.off).map(x => x.key)}`);
m = menu(v.html, 'bar');
expect(m.map(x => x.name).join() === 'Home,Courses,Live,Timetable,More' && m[0].active && m.every(x => !x.off) && m[2].href === '/live-lessons/' && m[3].href === '/timetable/', `the phone's bar: ${JSON.stringify(m.map(x => [x.name, x.off]))}`);
expect(/<button class="avatar" type="button" aria-label="Account" aria-haspopup="true" aria-expanded="false">T<\/button>/.test(v.html) && /<div class="acct-who"><b>Thabo Nkosi<\/b><span>thabo@example\.com<\/span><\/div>/.test(v.html), 'the profile circle or its menu is not as expected');
// only this theme's styles and scripts, no copy kept, not for search engines, no WordPress toolbar
const sheets = [...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join();
const scripts = [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join();
expect(sheets === 'sxp-site,sxp-dash,sxp-wp' && scripts === 'sxp-dash,sxp-live,sxp-tour,sxp-viewer', `styles ${sheets}; scripts ${scripts}`);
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
expect(c.length === 2 && c.every(x => x.button === 'View Course' && !x.bar && x.link === x.head) && c[0].foot === `${mock.SXP.courses.Mathematics.topics.length} topics` && c[0].link === '/my-courses/?course=caps-11-mathematics', `My Courses cards: ${JSON.stringify(c.map(x => [x.title, x.button, x.foot, x.link, x.head]))}`);
// a course's topics (owner, 26 Dec): what View Course opens. One card for each topic, with the topic's own progress.
const homeLinks = cards(visit('dashboard', ['tutor', 'user=learner']).html).map(x => x.link);
for (const [i, s] of ['Mathematics', 'Life Sciences'].entries()) {
  const key = `caps-11-${s.toLowerCase().replace(/ /g, '-')}`, course = mock.SXP.courses[s], done = mock.SXP.progress[s];
  v = visit('my-courses', ['tutor', 'user=learner', `get=course:${key}`]);
  const t = topicCards(v.html);
  expect(greeting(v.html) === `CAPS Grade 11 ${s}` && /<div class="topics-top"><a class="tl-back" href="\/my-courses\/"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"\/><\/svg><span>My Courses<\/span><\/a><p>/.test(v.html) && cards(v.html).length === 0, `${s}'s topics: title "${greeting(v.html)}"`);
  expect((v.html.match(/<div class="topics-top">[\s\S]*?<p>([^<]*)<\/p>/) || [])[1] === `${course.topics.length} topics. ${done} of ${steps(s)} lessons done.`, `${s}'s topics: the line says "${(v.html.match(/<div class="topics-top">[\s\S]*?<p>([^<]*)<\/p>/) || [])[1]}"`);
  expect(t.map(x => x.title).join('|') === course.topics.map(x => x.t).join('|') && t.map(x => x.n).join() === course.topics.map((x, n) => n + 1).join() && t.every(x => x.grad === course.grad), `${s}'s topics: ${t.map(x => x.n + ' ' + x.title)}`);
  let before = 0;
  for (const [n, topic] of course.topics.entries()) {
    const all = topic.lessons.length, d = Math.max(0, Math.min(all, done - before)), pct = Math.round(d / all * 100);
    expect(t[n] && t[n].foot === `${d} of ${all} done` && t[n].bar === `${pct},${pct}`, `${s}, ${topic.t}: "${t[n] && t[n].foot}", bar ${t[n] && t[n].bar}, expected ${d} of ${all} and ${pct}%`);
    expect(t[n] && t[n].link === t[n].head && /\/step\/\d+\/$/.test(t[n].link) && (d > 0 && d < all || done === before && d === 0 ? t[n].link === homeLinks[i] : true), `${s}, ${topic.t}: Open Topic leads to "${t[n] && t[n].link}"`);
    const tests = topic.lessons.filter(l => l.assess).length;
    expect(t[n] && t[n].holds.startsWith(`${all - tests} lesson`) && (tests ? /, 1 (quiz|assignment)$/.test(t[n].holds) : !/,/.test(t[n].holds)), `${s}, ${topic.t}: holds "${t[n] && t[n].holds}"`);
    before += all;
  }
  expect(new Set(t.map(x => x.link)).size === t.length, `${s}'s topics lead to ${new Set(t.map(x => x.link)).size} different steps`);
  m = menu(v.html, 'side');
  expect(m.filter(x => x.active).map(x => x.key).join() === 'courses', `${s}'s topics mark ${m.filter(x => x.active).map(x => x.key)} as open`);
}
// a course that is not the learner's, or no course at all: the cards as always
for (const key of ['caps-12-geography', 'nothing', '']) {
  v = visit('my-courses', ['tutor', 'user=learner', `get=course:${key}`]);
  expect(greeting(v.html) === 'My Courses' && cards(v.html).length === 2 && topicCards(v.html).length === 0, `My Courses asked for "${key}": "${greeting(v.html)}", ${cards(v.html).length} cards`);
}
v = visit('my-courses', ['tutor', 'user=learner']);
m = menu(v.html, 'side');
expect(m.filter(x => x.active).map(x => x.key).join() === 'courses', `My Courses marks ${m.filter(x => x.active).map(x => x.key)} as open`);
expect(!/No Live Lessons|Good (morning|afternoon|evening)/.test(v.html), 'My Courses shows parts of Home');
// Tutor LMS's own pages under the dashboard are closed to a learner (more in the story "Tutor LMS's own screens")
v = visit('dashboard', ['tutor', 'user=learner', 'qv=tutor_dashboard_page:enrolled-courses']);
expect(sentTo(v) === '/dashboard/', `a learner on one of Tutor LMS's own pages under the dashboard is sent to "${sentTo(v) || v.html.slice(0, 60)}"`);

// ---------- staff and tutors ----------
// The team's own Home takes the place of Tutor LMS's dashboard (owner, 18 Dec); team-cases.js has the whole of it.
// An administrator works with every published course of the year; a tutor listed on no course has none.
begin('staff and tutors', siteFromMock().site);
for (const who of ['staff', 'tutor']) {
  v = visit('dashboard', ['tutor', `user=${who}`]);
  expect(/rendered dash-team\.php/.test(v.log) && /data-role="team"/.test(v.html), `${who} do not get the team's Home: "${v.html.slice(0, 60)}"`);
  v = visit('my-courses', ['tutor', `user=${who}`]);
  const none = /<div class="card empty">Your courses will show here once you are listed on a published course\.<\/div>/.test(v.html);
  expect(greeting(v.html) === 'My Courses' && (who === 'staff' ? (v.html.match(/<article class="card course has-cv"/g) || []).length === 2 && !none : none && !/<article class="card course/.test(v.html)) && !/once your package is active/.test(v.html), `${who} on My Courses: "${greeting(v.html)}", ${(v.html.match(/<article class="card course">/g) || []).length} cards`);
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
expect(c[0] && c[0].foot === '2 topics' && !c[0].bar && c[0].topic === 'Functions' && c[0].button === 'Continue' && c[0].link !== '', `all finished: ${JSON.stringify(c[0])}`);
expect(c[1] && c[1].foot === 'No lessons yet' && !c[1].bar && c[1].topic === '' && c[1].off && c[1].link === '' && c[1].head === '' && c[1].colour === '#8a63d2', `no steps yet: ${JSON.stringify(c[1])}`);
expect(c[2] && c[2].foot === '2 topics' && c[2].topic === 'DNA <b>& RNA</b>', `drafts left out: ${JSON.stringify(c[2])}`);
expect(!/<b>& RNA<\/b>/.test(v.html) && /DNA &lt;b&gt;&amp; RNA&lt;\/b&gt;/.test(v.html), 'a name with code in it is printed as code');
expect(c[3] && c[3].foot === '1 topic' && c[3].topic === 'Number patterns' && c[3].colour === '#3f86dc', `nothing started: ${JSON.stringify(c[3])}`);
// each course has its own banner, named by its curriculum, grade and subject (owner, 26 Dec)
expect(c.map(x => x.art + ' ' + x.pic.replace(/^.*\/assets\//, '')).join() === ['caps-12-mathematics', 'caps-12-physical-sciences', 'caps-12-life-sciences', 'ieb-11-mathematics'].map(k => `true img/courses/${k}.jpg`).join(), `the banners: ${c.map(x => x.art + ' ' + x.pic)}`);

// ===================== the course page: a lesson at its own address =====================
const idOf = (site, title) => Number(Object.keys(site.posts).find(id => site.posts[id].title === title && site.posts[id].type !== 'attachment'));
const rail = html => ({
  prog: (html.match(/<div class="prog"><span>([^<]*)<\/span><div class="bar"><i style="width:(\d+)%">/) || []).slice(1).join('|'),
  topics: [...html.matchAll(/<div class="topic( open)?"><button type="button"><span class="n( done)?">(?:<svg class="tick"[\s\S]*?<\/svg>|(\d+))<\/span>([^<]*)<svg/g)].map(m => ({ open: !!m[1], done: !!m[2], n: m[3] || '', name: unescape(m[4]) })),
  steps: [...html.matchAll(/<li><a href="([^"]*)"(?: class="([^"]*)")?( aria-current="page")?><svg class="(tick|kind)"[^>]*>([\s\S]*?)<\/svg>([^<]*)<\/a><\/li>/g)].map(m => ({ href: m[1], cls: m[2] || '', current: !!m[3], sign: m[4], path: m[5], title: unescape(m[6]) })),
});
const lesson = html => ({
  ours: /<body class="[^"]*\bdash cpage\b/.test(html),
  title: unescape((html.match(/<div class="lesson-head"><div><h2>([^<]*)<\/h2>/) || [])[1] || ''), where: unescape((html.match(/<p class="where">([^<]*)<\/p>/) || [])[1] || ''),
  prev: (html.match(/id="prev" href="([^"]*)"/) || [])[1] || '', next: (html.match(/id="nextl" href="([^"]*)"/) || [])[1] || '',
  prevOff: /<button class="btn btn-ghost" type="button" id="prev" disabled>/.test(html), nextOff: /<button class="btn btn-blue" type="button" id="nextl" disabled>/.test(html),
  form: (html.match(/<form method="post" class="done-form">([\s\S]*?)<\/form>/) || [])[1] || '', done: /<span class="btn done-btn is-done">/.test(html),
  frame: unescape((html.match(/<div class="player"><iframe src="([^"]*)"/) || [])[1] || ''), video: unescape((html.match(/<div class="player"><video src="([^"]*)"/) || [])[1] || ''), player: /<div class="player">/.test(html),
  prose: (html.match(/<div class="prose">([\s\S]*?)<\/div>\s*(?:<h3>Resources|<div class="lesson-nav">)/) || [])[1] || '',
  doc: (m => m ? [m[1], !!m[2], unescape(m[3])] : null)(html.match(/<div class="doc" id="doc" data-doc="([^"]*)"( data-edit)? data-name="([^"]*)"><\/div><noscript>/)),
  files: [...html.matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener"(?: data-file="([^"]*)"( data-edit)? data-name="([^"]*)")?><span class="ft">([^<]*)<\/span>([^<]*)<\/a><\/li>/g)].map(m => `${m[5]} ${unescape(m[6])} ${m[1]}${opensRight(m) ? '' : ' (opens wrongly)'}`),
});
// A file's link: a PDF, Word, PowerPoint or Excel file opens in the file viewer (data-file, its own address, and its
// name); an Excel file can be typed in there (data-edit); any other file is only a link to a new tab
function opensRight(m) {
  const ext = (m[1].split('?')[0].match(/\.([a-z0-9]+)$/i) || [])[1] || '';
  if (!['pdf', 'docx', 'pptx', 'xlsx'].includes(ext.toLowerCase())) return !m[2];
  return m[2] === m[1] && unescape(m[4] || '') === unescape(m[6]) && !!m[3] === (ext.toLowerCase() === 'xlsx');
}
const FILE_SIGN = 'M7 3.5h7l4 4V20.5H7z', VIDEO_SIGN = 'M8.5 6v12l9.5-6z', TEXT_SIGN = 'M5 7h14M5 12h14M5 17h9';

// ---------- the mock's learner on the mock's Life Sciences course ----------
const lsSite = siteFromMock().site;
const KEY = idOf(lsSite, 'Key words for body plans'), BODY = idOf(lsSite, 'Body plans'), SLIDES = idOf(lsSite, 'Body plans class slides'), QUIZ = idOf(lsSite, 'Body plans quiz');
const at = id => `/courses/caps-11-life-sciences/step/${id}/`;
begin('the course page', lsSite);
v = visit(`step:${KEY}`, ['tutor']);
expect(sentTo(v) === `/log-in/?redirect_to=${encodeURIComponent(at(KEY))}`, `not logged in, a lesson leads to "${sentTo(v) || v.html.slice(0, 60)}"`);
v = visit(`step:${KEY}`, ['tutor', 'user=learner', 'admin-bar']);
let l = lesson(v.html), r = rail(v.html);
expect(l.ours, 'an enrolled learner does not get our course page on a lesson');
expect(l.title === 'Key words for body plans' && l.where === 'Lesson 2 in Biodiversity of animals', `the lesson's top: "${l.title}", "${l.where}"`);
expect(r.prog === '6 of 27 lessons done|22', `the progress above the topics: ${r.prog}`);
expect(r.topics.length === 10 && r.topics.filter(x => x.open).map(x => x.name).join() === 'Biodiversity of animals' && r.topics.filter(x => x.done).length === 2 && r.topics.map(x => x.n).join() === ',,3,4,5,6,7,8,9,10', `the topics: ${JSON.stringify(r.topics.map(x => [x.n, x.open, x.done]))}`);
expect(r.steps.length === 27 && new Set(r.steps.map(x => x.href)).size === 27, `${r.steps.length} steps in the topic list`);
expect(r.steps.filter(x => x.current).map(x => `${x.title}|${x.cls}|${x.sign}`).join() === 'Key words for body plans|current|kind', `the open step in the list: ${JSON.stringify(r.steps.filter(x => x.current))}`);
expect(r.steps.filter(x => x.sign === 'tick').length === 6 && r.steps.filter(x => /done/.test(x.cls)).length === 6 && r.steps.slice(0, 6).every(x => x.sign === 'tick'), 'the six finished steps do not carry the tick');
expect(r.steps.find(x => x.title === 'Body plans class slides').path.includes(FILE_SIGN) && r.steps.find(x => x.title === 'Phyla overview').path.includes(VIDEO_SIGN) && r.steps.find(x => x.title === 'Key words for body plans').path.includes(TEXT_SIGN), 'the signs for a file, a recording and text');
expect(l.prev === at(BODY) && l.next === at(SLIDES), `Previous and Next lead to ${l.prev} and ${l.next}`);
expect(!l.player && l.files.length === 0 && l.prose.startsWith('<p>Learn these words before the live lesson.') && /<h3>Symmetry<\/h3><ul><li><b>Asymmetrical\.<\/b> /.test(l.prose), `the lesson's text: ${l.prose.slice(0, 80)}`);
expect(/name="tutor_action" value="tutor_complete_lesson"/.test(l.form) && new RegExp(`name="lesson_id" value="${KEY}"`).test(l.form) && /name="_tutor_nonce"/.test(l.form) && /<button class="btn done-btn" type="submit">Mark As Complete<\/button>/.test(l.form) && !l.done, `Mark As Complete is not Tutor LMS's form: ${l.form}`);
m = menu(v.html, 'side');
expect(m.filter(x => x.active).map(x => x.key).join() === 'courses' && menu(v.html, 'bar').filter(x => x.active).map(x => x.key).join() === 'courses', 'the menu does not mark My Courses on the course page');
expect(/<button class="side-close"/.test(v.html) && /<div class="menu-bg" id="menu-bg"><\/div>\s*<aside class="side">/.test(v.html), 'the menu is not printed as a drawer after the page');
expect(!/tutor-frontend|tutor-script|wp-block-library/.test(v.html) && /id="sxp-dash-css"/.test(v.html) && /dash\.js/.test(v.html) && !/site\.js/.test(v.html), "the course page loads other styles or scripts than this theme's");
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="[^"]*noindex/.test(v.html) && !/id="wpadminbar"/.test(v.html), 'the course page may be saved as a copy, listed, or shows the toolbar');
expect(/<noscript><style>/.test(v.html), 'nothing is said for a browser with JavaScript off');
// a lesson with a recording, text and files, already done
v = visit(`step:${BODY}`, ['tutor', 'user=learner']);
l = lesson(v.html); r = rail(v.html);
expect(l.where === 'Lesson 1 in Biodiversity of animals' && l.frame === 'https://www.youtube-nocookie.com/embed/SxpLesson01?rel=0', `a lesson with a recording: "${l.where}", "${l.frame}"`);
expect(l.doc === null, `a lesson with a recording and files shows a file on the page: ${JSON.stringify(l.doc)}`);
expect(l.files.join('; ') === 'DOC Lesson notes /wp-content/uploads/2027/01/body-plans-lesson-notes.docx; XLS Phyla comparison table /wp-content/uploads/2027/01/phyla-comparison-table.xlsx; PDF Practice questions /wp-content/uploads/2027/01/body-plans-practice-questions.pdf', `its files: ${l.files.join('; ')}`);
expect(l.done && l.form === '' && r.steps.filter(x => x.current).map(x => `${x.cls}|${x.sign}`).join() === 'current done|kind', `a finished lesson: done ${l.done}, form "${l.form.slice(0, 40)}", ${JSON.stringify(r.steps.filter(x => x.current))}`);
// a lesson that is one file
v = visit(`step:${SLIDES}`, ['tutor', 'user=learner']);
l = lesson(v.html);
expect(l.ours && !l.player && l.prose === '' && l.files.join() === 'PPT Body plans class slides /wp-content/uploads/2027/01/body-plans-class-slides.pptx' && l.where === 'Lesson 3 in Biodiversity of animals', `a lesson that is one file: ${JSON.stringify(l.files)}, "${l.where}"`);
// it shows on the page in the file viewer, named as the lesson; its link is there for JavaScript off
expect(JSON.stringify(l.doc) === JSON.stringify(['/wp-content/uploads/2027/01/body-plans-class-slides.pptx', false, 'Body plans class slides']) && /<noscript><h3>Resources<\/h3><ul class="resources"><li>/.test(v.html), `a lesson that is one file is not on the page: ${JSON.stringify(l.doc)}`);
// the first and the last step of the course
v = visit(`step:${idOf(lsSite, 'Viruses and bacteria')}`, ['tutor', 'user=learner']);
l = lesson(v.html);
expect(l.prevOff && l.prev === '' && l.next !== '' && rail(v.html).topics[0].open, 'the first step still has something before it');
v = visit(`step:${idOf(lsSite, 'Solid waste')}`, ['tutor', 'user=learner']);
l = lesson(v.html);
expect(l.nextOff && l.next === '' && l.prev !== '' && l.where === 'Lesson 3 in Human impact on the environment', 'the last step still has something after it');
// a quiz and an assignment are steps on our course page, each leading to our own page for doing it (assess-do-cases.js)
v = visit(`step:${QUIZ}`, ['tutor', 'user=learner']);
expect(new RegExp(`<div class="live assess"><div><b>5 multiple choice questions</b><span>Your mark shows as soon as you submit\\.</span></div><a class="btn" href="/assessment/\\?id=${QUIZ}">Start Quiz</a></div>`).test(v.html) && lesson(v.html).where === 'Quiz in Biodiversity of animals', `a quiz is not a step on our course page: "${v.html.slice(0, 60)}"`);
v = visit(`step:${idOf(lsSite, 'Comparing body plans')}`, ['tutor', 'user=learner']);
expect(/<div class="live assess"><div><b>Due Friday 12 February at 18:00<\/b>/.test(v.html) && /Open Assignment<\/a>/.test(v.html) && lesson(v.html).where === 'Assignment in Biodiversity of animals', 'an assignment is not a step on our course page');

// Mark As Complete: Tutor LMS's own form does the work, and the page follows
v = visit(`step:${KEY}`, ['tutor', 'user=learner']);
const nonce = (lesson(v.html).form.match(/name="_tutor_nonce" value="([^"]*)"/) || [])[1] || '';
v = visit(`step:${KEY}`, ['tutor', 'user=learner', 'post=tutor_action:tutor_complete_lesson', `post=lesson_id:${KEY}`, `post=_tutor_nonce:${nonce}`]);
expect(sentTo(v) === at(KEY), `after Mark As Complete the learner is sent to "${sentTo(v) || v.html.slice(0, 80)}"`);
v = visit(`step:${KEY}`, ['tutor', 'user=learner']);
l = lesson(v.html); r = rail(v.html);
expect(l.done && l.form === '' && r.prog === '7 of 27 lessons done|26', `after Mark As Complete: done ${l.done}, ${r.prog}`);
v = visit('dashboard', ['tutor', 'user=learner']);
c = cards(v.html);
expect(c[1] && c[1].link === at(SLIDES) && c[1].topic === 'Biodiversity of animals', `Home after Mark As Complete: ${JSON.stringify(c[1])}`);
v = visit('my-courses', ['tutor', 'user=learner', 'get=course:caps-11-life-sciences']);
expect(/<p>\d+ topics\. 7 of 27 lessons done\.<\/p>/.test(v.html), 'the topics page after Mark As Complete says 7 of 27');

// ---------- who is left with Tutor LMS's own page ----------
const strayTopic = next.id++, strayLesson = next.id++;
odd.posts[strayTopic] = { type: 'topics', status: 'publish', title: 'A sample topic', parent: stray, order: 1 };
odd.posts[strayLesson] = { type: 'lesson', status: 'publish', title: 'A sample lesson', parent: strayTopic, order: 1, link: '/courses/a-sample-course/lesson/a-sample-lesson/' };
begin('lessons that are not for our course page', odd);
for (const who of ['staff', 'tutor']) {
  v = visit(`step:${idOf(odd, 'Arithmetic')}`, ['tutor', `user=${who}`]);
  // an administrator works with every course of the year, so the lesson is drawn on our course page (owner, 18 Dec);
  // a tutor who is not listed on the course keeps Tutor LMS's own page
  expect(who === 'staff' ? /rendered dash-course\.php/.test(v.log) : /^TUTOR /.test(v.html), `${who} on a lesson: "${v.html.slice(0, 60)}"`);
}
for (const [title, why] of [['Mid-latitude cyclones', 'a course the learner is not enrolled in'], ['Ledgers', 'a cancelled enrolment'], ['The circular flow', 'a course that is still a draft'], ['Draft lesson', 'a lesson still being written'], ['Phases', 'a lesson in a topic still being written'], ['A sample lesson', "a course that is not one of the year's"]]) {
  v = visit(`step:${idOf(odd, title)}`, ['tutor', 'user=learner']);
  expect(/^TUTOR /.test(v.html), `${why}: the learner gets our course page ("${v.html.slice(0, 60)}")`);
}
v = visit(`step:${idOf(odd, 'A sample lesson')}`, ['tutor']);
expect(/^TUTOR /.test(v.html), "not logged in, on a lesson of a course that is not one of the year's: not left to Tutor LMS");
v = visit(`step:${idOf(odd, 'Mid-latitude cyclones')}`, ['tutor']);
expect(/^\/log-in\/\?redirect_to=/.test(sentTo(v)), "not logged in, on a lesson of one of the year's courses: not sent to Log In");
v = visit(`step:${idOf(odd, 'Arithmetic')}`, ['user=learner']);
expect(/^TUTOR /.test(v.html), 'with Tutor LMS off a lesson gets our course page');
// an enrolled learner on a lesson whose name has code in it, in a topic whose name has code in it
v = visit(`step:${idOf(odd, 'The code of life')}`, ['tutor', 'user=learner']);
l = lesson(v.html); r = rail(v.html);
expect(l.ours && l.where === 'Lesson 1 in DNA <b>& RNA</b>' && !/<b>& RNA<\/b>/.test(v.html), `a topic name with code in it: "${l.where}"`);
expect(r.steps.map(x => x.title).join() === 'The code of life,DNA assignment,Mendel' && r.topics.map(x => x.name).join() === 'DNA <b>& RNA</b>,Genetics "basics"' && r.prog === '1 of 3 lessons done|33', `drafts in the topic list: ${r.steps.map(x => x.title)}; ${r.topics.map(x => x.name)}; ${r.prog}`);

// ---------- the kinds of recording a lesson can carry ----------
const recSite = empty(), recNext = { id: 200 };
const embed = src => `<iframe width="640" height="360" src="${src}" frameborder="0" allowfullscreen></iframe>`;
const REC = [
  ['short YouTube address', { source: 'youtube', source_youtube: 'https://youtu.be/abc123XYZ_-' }, 'frame', 'https://www.youtube-nocookie.com/embed/abc123XYZ_-?rel=0'],
  ['YouTube embed address', { source: 'youtube', source_youtube: 'https://www.youtube.com/embed/abc123XYZ_-?start=3' }, 'frame', 'https://www.youtube-nocookie.com/embed/abc123XYZ_-?rel=0'],
  ['YouTube watch address', { source: 'youtube', source_youtube: 'https://www.youtube.com/watch?feature=share&v=abc123XYZ_-&t=4s' }, 'frame', 'https://www.youtube-nocookie.com/embed/abc123XYZ_-?rel=0'],
  ['not a YouTube address', { source: 'youtube', source_youtube: 'https://example.com/"><script>alert(1)</script>' }, 'none', ''],
  ['Vimeo address', { source: 'vimeo', source_vimeo: 'https://vimeo.com/123456789' }, 'frame', 'https://player.vimeo.com/video/123456789'],
  ['private Vimeo address', { source: 'vimeo', source_vimeo: 'https://vimeo.com/123456789/ab12cd34ef' }, 'frame', 'https://player.vimeo.com/video/123456789?h=ab12cd34ef'],
  ['uploaded video', { source: 'html5', source_video_id: 'VIDEO' }, 'video', '/wp-content/uploads/2027/01/recording.mp4'],
  ['uploaded video that was deleted', { source: 'html5', source_video_id: 99999 }, 'none', ''],
  ['link to a video file', { source: 'external_url', source_external_url: 'https://cdn.example.com/lesson.mp4' }, 'video', 'https://cdn.example.com/lesson.mp4'],
  ['link that is code', { source: 'external_url', source_external_url: 'javascript:alert(1)' }, 'none', ''],
  ['embed code', { source: 'embedded', source_embedded: embed('https://example.sharepoint.com/embed.aspx?UniqueId=abc&amp;x=1') }, 'frame', 'https://example.sharepoint.com/embed.aspx?UniqueId=abc&x=1'],
  ['embed code with a script beside the frame', { source: 'embedded', source_embedded: '<script>alert(1)</script>' + embed('https://player.example.com/v/1') + '<p onclick="alert(2)">x</p>' }, 'frame', 'https://player.example.com/v/1'],
  ['embed code that is only a script', { source: 'embedded', source_embedded: '<script>alert(1)</script>' }, 'none', ''],
  ['embed code whose address is code', { source: 'embedded', source_embedded: embed('javascript:alert(1)') }, 'none', ''],
  ['embed code over plain http', { source: 'embedded', source_embedded: embed('http://player.example.com/v/1') }, 'none', ''],
  ['shortcode', { source: 'shortcode', source_shortcode: '[video id="3"]' }, 'none', ''],
  ['no recording chosen', { source: '-1' }, 'none', ''],
  ['a saved detail that is not a list', 'youtube', 'none', ''],
];
addCourse(recSite, recNext, { curric: 'CAPS', grade: 10, subject: 'Mathematics', topics: [{ t: 'Recordings', steps: REC.map(x => ({ title: x[0], kind: 'lesson', video: x[1], content: '<p>Words.</p>' })) }] });
const recVideo = recNext.id++; recSite.posts[recVideo] = { type: 'attachment', status: 'inherit', title: 'recording', url: '/wp-content/uploads/2027/01/recording.mp4' };
Object.values(recSite.meta).forEach(x => { if (x._video && x._video.source_video_id === 'VIDEO') x._video.source_video_id = recVideo; });
begin('the kinds of recording', recSite);
for (const [title, , kind, src] of REC) {
  v = visit(`step:${idOf(recSite, title)}`, ['tutor', 'user=learner']);
  l = lesson(v.html);
  const got = l.frame ? 'frame' : l.video ? 'video' : l.player ? 'empty player' : 'none';
  expect(l.ours && got === kind && (l.frame || l.video) === src, `${title}: ${got} "${l.frame || l.video}", expected ${kind} "${src}"`);
  expect(!/<script>alert|onclick=|javascript:/.test(v.html), `${title}: code reached the page`);
  const sign = rail(v.html).steps.find(x => x.title === title);
  expect(sign && sign.path.includes(kind === 'none' ? TEXT_SIGN : VIDEO_SIGN), `${title}: the wrong sign in the topic list`);
}

// ===================== Tutor LMS's own screens =====================
// Where a visit ends: the address it is sent to, or TUTOR when the screen is left as Tutor LMS made it.
const ends = v => sentTo(v) || (/^TUTOR /.test(v.html) ? 'TUTOR' : `a page (${v.html.slice(0, 40).replace(/\s+/g, ' ')})`);
const closedSite = siteFromMock().site;
const MATHS = idOf(closedSite, 'CAPS Grade 11 Mathematics'), LIFE = idOf(closedSite, 'CAPS Grade 11 Life Sciences');
const PROFILE = ['profile', ['qv=tutor_profile_username:thabo']];
begin("Tutor LMS's own screens, not logged in", closedSite);
for (const [slug, more, to, what] of [
  ['list:courses', [], '/packages/', 'the list of every course'],
  ['list:course-category', [], '/packages/', 'the courses of a category'],
  ['list:course-tag', [], '/packages/', 'the courses with a tag'],
  [`step:${MATHS}`, [], '/log-in/?redirect_to=%2Fcourses%2Fcaps-11-mathematics%2F', "the front page of one of the year's courses"],
  ['student-registration', [], '/register/', "Tutor LMS's registration page for learners"],
  ['instructor-registration', [], '/join-our-team/', "Tutor LMS's registration page for tutors"],
  ['dashboard', ['qv=tutor_dashboard_page:account'], '/log-in/?redirect_to=%2Fdashboard%2Faccount%2F', "Tutor LMS's account page"],
  ['dashboard', ['qv=tutor_dashboard_page:my-courses', 'qv=tutor_dashboard_sub_page:draft'], '/log-in/?redirect_to=%2Fdashboard%2Fmy-courses%2F', "a tutor's page under the dashboard"],
  ['dashboard', ['qv=tutor_dashboard_page:a b/../"><script>'], '/log-in/?redirect_to=%2Fdashboard%2Fa%2520b%252F..%252F%2522%253E%253Cscript%253E%2F', 'a made-up page under the dashboard'],
  ['dashboard', ['qv=tutor_dashboard_page:retrieve-password'], '/log-in/?step=forgot', "Tutor LMS's page for a lost password"],
  ['dashboard', ['qv=tutor_dashboard_page:retrieve-password', 'get=reset_key:GoodKey123', 'get=user_id:21'], '/log-in/?key=GoodKey123&login=thabo', "the link in Tutor LMS's reset email"],
  ['dashboard', ['qv=tutor_dashboard_page:retrieve-password', 'get=reset_key:GoodKey123', 'get=user_id:999'], '/log-in/?step=forgot', "the link in Tutor LMS's reset email, for nobody"],
  ['dashboard', ['qv=tutor_dashboard_page:logout'], 'TUTOR', "Tutor LMS's log out address"],
  [...PROFILE, '/', "a member's public page"],
  ['author:thabo', [], '/', "WordPress's page for one person"],
  [`step:${QUIZ}`, [], '/log-in/?redirect_to=%2Fcourses%2Fcaps-11-life-sciences%2Fstep%2F' + QUIZ + '%2F', "a quiz of one of the year's courses"],
  [`step:${idOf(closedSite, 'Comparing body plans')}`, [], '/log-in/?redirect_to=%2Fcourses%2Fcaps-11-life-sciences%2Fstep%2F' + idOf(closedSite, 'Comparing body plans') + '%2F', "an assignment of one of the year's courses"],
]) {
  v = visit(slug, ['tutor', ...more]);
  expect(ends(v) === to, `${what}: ends at "${ends(v)}", expected "${to}"`);
}

begin("Tutor LMS's own screens, a learner", closedSite);
v = visit('dashboard', ['tutor', 'user=learner']);                      // Home's Continue goes on with the step the learner is at
const lifeCard = cards(v.html).find(x => x.title === 'CAPS Grade 11 Life Sciences');
for (const [slug, more, to, what] of [
  ['list:courses', [], '/my-courses/', 'the list of every course'],
  ['list:course-category', [], '/my-courses/', 'the courses of a category'],
  [`step:${LIFE}`, [], lifeCard.link, 'the front page of a course the learner is in'],
  [`step:${LIFE}`, ['get=subpage:info'], lifeCard.link, "Tutor LMS's own learning pages of that course"],
  ['student-registration', [], '/register/', "Tutor LMS's registration page for learners"],
  ['instructor-registration', [], '/join-our-team/', "Tutor LMS's registration page for tutors"],
  ...['account', 'courses', 'discussions', 'enrolled-courses', 'settings', 'wishlist', 'my-quiz-attempts', 'purchase_history', 'something-new'].map(page => ['dashboard', [`qv=tutor_dashboard_page:${page}`], '/dashboard/', `Tutor LMS's page "${page}" under the dashboard`]),
  ['dashboard', ['qv=tutor_dashboard_page:account', 'qv=tutor_dashboard_sub_page:settings'], '/dashboard/', "Tutor LMS's settings page"],
  ['dashboard', ['qv=tutor_dashboard_page:retrieve-password'], '/log-in/?step=forgot', "Tutor LMS's page for a lost password"],
  ['dashboard', ['qv=tutor_dashboard_page:retrieve-password', 'get=reset_key:GoodKey123', 'get=user_id:21'], '/log-in/?key=GoodKey123&login=thabo', "the link in Tutor LMS's reset email"],
  ['dashboard', ['qv=tutor_dashboard_page:retrieve-password', 'get=reset_key:GoodKey123', 'get=user_id:999'], '/log-in/?step=forgot', "the link in Tutor LMS's reset email, for nobody"],
  ['dashboard', ['qv=tutor_dashboard_page:logout'], 'TUTOR', "Tutor LMS's log out address"],
  [...PROFILE, '/dashboard/', "a member's public page"],
  ['author:thabo', [], '/dashboard/', "WordPress's page for one person"],
]) {
  v = visit(slug, ['tutor', 'user=learner', ...more]);
  expect(ends(v) === to, `${what}: ends at "${ends(v)}", expected "${to}"`);
}
expect(/^\/courses\/caps-11-life-sciences\/step\/\d+\/$/.test(lifeCard.link), `the learner's next lesson is at "${lifeCard.link}"`);
// Home and a lesson are still ours, and so is a quiz our own page can show
v = visit('dashboard', ['tutor', 'user=learner']);
expect(/Good (morning|afternoon|evening), Thabo/.test(v.html), 'Home is no longer drawn for a learner');
v = visit(`step:${KEY}`, ['tutor', 'user=learner']);
expect(lesson(v.html).ours, 'a lesson is no longer on our course page');
v = visit(`step:${QUIZ}`, ['tutor', 'user=learner']);
expect(/class="live assess"/.test(v.html), `a quiz ends at "${ends(v)}"`);

// courses the learner is not in, or that have nothing to open
begin("Tutor LMS's own screens, a learner and the odd courses", odd);
v = visit('dashboard', ['tutor', 'user=learner']);                      // Home's Continue goes on with the step the learner is at
const doneCard = cards(v.html).find(x => x.title === 'CAPS Grade 12 Mathematics');
for (const [title, to, what] of [
  ['CAPS Grade 12 Mathematics', doneCard.link, 'a course with every step finished'],
  ['CAPS Grade 12 Physical Sciences', '/my-courses/', 'a course with no steps yet'],
  ['CAPS Grade 12 Geography', '/my-courses/', 'a course the learner is not enrolled in'],
  ['CAPS Grade 12 Accounting', '/my-courses/', 'a course whose enrolment was cancelled'],
  ['CAPS Grade 12 Economics', '/my-courses/', 'a course that is still a draft'],
  ['A Sample Course', 'TUTOR', "a course that is not one of the year's"],
]) {
  v = visit(`step:${idOf(odd, title)}`, ['tutor', 'user=learner']);
  expect(ends(v) === to, `${what}: ends at "${ends(v)}", expected "${to}"`);
}
expect(/^\/courses\/caps-12-mathematics\/step\/\d+\/$/.test(doneCard.link), `a finished course opens at "${doneCard.link}"`);
// a course with no steps has nothing to open: its name is plain words and its button is off; asking for its topics gives the cards
v = visit('my-courses', ['tutor', 'user=learner']);
const noSteps = cards(v.html).find(x => x.title === 'CAPS Grade 12 Physical Sciences');
expect(noSteps && noSteps.head === '' && noSteps.off && noSteps.link === '', `a course with no steps: its name leads to "${noSteps && noSteps.head}", its button to "${noSteps && noSteps.link}"`);
v = visit('my-courses', ['tutor', 'user=learner', 'get=course:caps-12-physical-sciences']);
expect(greeting(v.html) === 'My Courses' && topicCards(v.html).length === 0, `the topics of a course with no steps: "${greeting(v.html)}"`);
v = visit(`step:${idOf(odd, 'A Sample Course')}`, ['tutor']);
expect(ends(v) === 'TUTOR', `not logged in, a course that is not one of the year's ends at "${ends(v)}"`);

// staff and tutors keep every screen; so does everyone when Tutor LMS is off, except people's public pages
begin("Tutor LMS's own screens, staff and tutors", closedSite);
for (const who of ['staff', 'tutor']) {
  for (const [slug, more] of [['list:courses', []], ['list:course-category', []], [`step:${LIFE}`, []], ['student-registration', []], ['instructor-registration', []], ['dashboard', ['qv=tutor_dashboard_page:account']], ['dashboard', ['qv=tutor_dashboard_page:my-courses']], PROFILE, ['author:thabo', []]]) {
    v = visit(slug, ['tutor', `user=${who}`, ...more]);
    expect(ends(v) === 'TUTOR', `${who} on ${slug} ${more.join(' ')}: ends at "${ends(v)}"`);
  }
}
for (const [slug, more, to] of [['list:courses', [], 'TUTOR'], [`step:${LIFE}`, [], 'TUTOR'], ['student-registration', [], 'TUTOR'], [...PROFILE, '/'], ['author:thabo', [], '/']]) {
  v = visit(slug, more);
  expect(ends(v) === to, `with Tutor LMS off, ${slug} ends at "${ends(v)}", expected "${to}"`);
}
// Tutor LMS's settings pointed at our own Register and Join Our Team: the pages are drawn, not sent to themselves
for (const [slug, mark] of [['register', '<form'], ['join-our-team', 'Join Our Team']]) {
  v = visit(slug, ['tutor', 'tutor-pages=ours']);
  expect(sentTo(v) === '' && v.html.includes(mark), `Tutor LMS pointed at our ${slug} page: "${sentTo(v) || v.html.slice(0, 60)}"`);
}
// WP Admin is closed to a learner and a parent: any screen of it sends them to their dashboard, except admin-post.php,
// which answers forms and file links. Staff, a tutor and a Subject Advisor keep it; someone not logged in is left to WordPress.
begin('WP Admin', siteFromMock().site);
const adminSends = (more, screen) => (visit('x', ['tutor', ...more, `ask=sxp_closed_admin_target:${screen}`]).html.match(/^JSON \["?([^"\]]*)"?\]/) || [, '?'])[1].replace(/\\\//g, '/');
for (const who of ['learner', 'parent']) {
  for (const screen of ['index.php', 'profile.php', 'edit.php', 'upload.php', 'async-upload.php']) expect(adminSends([`user=${who}`], screen) === '/dashboard/', `a ${who} who opens ${screen} in WP Admin is sent to "${adminSends([`user=${who}`], screen)}"`);
  expect(adminSends([`user=${who}`], 'admin-post.php') === '', `a ${who}'s form or file link through admin-post.php is sent to "${adminSends([`user=${who}`], 'admin-post.php')}"`);
}
for (const who of ['staff', 'tutor', 'tutor2', 'advisor']) expect(adminSends([`user=${who}`], 'index.php') === '' && adminSends([`user=${who}`], 'edit.php') === '', `${who} is sent out of WP Admin to "${adminSends([`user=${who}`], 'index.php')}"`);
expect(adminSends([], 'index.php') === '', 'someone not logged in is not left to WordPress');
// and WordPress's bar across the top, which leads there, is on no page of theirs: not on a public page either
for (const [who, want] of [['learner', false], ['parent', false], ['staff', true], ['tutor', true], ['advisor', true]]) {
  v = visit('about-us', ['tutor', `user=${who}`, 'admin-bar']);
  expect(/logged-in admin-bar/.test(v.html) === want, `WordPress's bar on About Us for ${who}: ${/logged-in admin-bar/.test(v.html)}`);
}
v = visit('about-us', ['tutor', 'admin-bar']);
expect(/logged-in admin-bar/.test(v.html), "the stand-in's bar, asked for with nobody logged in, is left out");

// "Anyone can register" stays off whatever is saved, and the lists for search engines leave courses and people out
const open = empty(); open.options.users_can_register = '1';
begin('accounts and search engines', open);
v = visit('x', ['tutor', 'ask=get_option:users_can_register', 'ask=shim_sitemap']);
expect(v.html.trim() === 'JSON ["0",{"types":["post","page"],"taxonomies":["category","post_tag"],"providers":["posts","taxonomies"]}]', `open registration and the lists for search engines: ${v.html.trim()}`);

// ---------- Help ----------
begin('the Help page', siteFromMock().site);
const asked = html => [...html.matchAll(/<details class="fold"><summary><span>([^<]*)<\/span><svg class="chev"[^>]*><path d="M6 9l6 6 6-6"\/><\/svg><\/summary><div class="ans"><p>([^<]*)<\/p><\/div><\/details>/g)].map(x => [unescape(x[1]), unescape(x[2])]);
v = visit('help', ['tutor']);
expect(sentTo(v) === '/log-in/?redirect_to=%2Fhelp%2F', `someone not logged in is sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
v = visit('help', ['tutor', 'user=learner']);
let qa = asked(v.html);
expect(/<h1>Help<\/h1>/.test(v.html) && /<h2>Common Questions<\/h2>/.test(v.html) && /<h2>Talk To Us<\/h2>/.test(v.html), 'the headings of the Help page');
// a question shows once the pages its answer leads to are built: Live Lessons, My Courses and Account Settings are
expect(qa.map(x => x[0]).join('|') === 'How do I join a live lesson?|Where do I find the recording of a lesson?|How do I hand in an assignment?|Where are the past papers and worksheets?|How do I change my details or my password?', `the questions shown: ${JSON.stringify(qa.map(x => x[0]))}`);
expect(qa[0] && qa[0][1] === 'Open Live Lessons, or look at the top of your Home page. The Join button opens 15 minutes before the lesson starts. Choose Join On Teams and the lesson opens in Microsoft Teams.', `the answer on joining: "${qa[0] && qa[0][1]}"`);
expect(qa[4] && qa[4][1] === 'Open your profile circle in the top corner and choose Account Settings. Your name, WhatsApp number, email, profile picture and password are all there.', `the answer on Account Settings: "${qa[4] && qa[4][1]}"`);
expect(qa[2] && qa[2][1] === "Open Assessments and choose the assignment. Add clear photos of each page, or one PDF or Word document, then choose Submit Assignment. Your mark and your tutor's feedback show on the same page once it is marked.", `the answer on handing in: "${qa[2] && qa[2][1]}"`);
expect(qa[3] && qa[3][1] === "They are in Resources, grouped by course. A file that belongs to one lesson is on that lesson's page." && !/Subscription tab/.test(v.html), 'the page speaks of something that is not built yet');
// Talk To Us: the site's own number and address, a WhatsApp link in a new tab and an email link
expect(/<div><dt>WhatsApp<\/dt><dd>0\d\d \d{3} \d{4}<\/dd><\/div>\s*<div><dt>Email<\/dt><dd>[^<@\s]+@[^<@\s]+<\/dd><\/div>/.test(v.html), 'the contact details in Talk To Us');
expect(/<a class="btn" href="https:\/\/wa\.me\/27\d{9}" target="_blank" rel="noopener">WhatsApp Us<\/a><a class="btn btn-ghost" href="mailto:[^"@\s]+@[^"@\s]+">Email Us<\/a>/.test(v.html), 'the two buttons in Talk To Us');
// the frame: Help is the open page, and the page carries no script for live lessons
m = menu(v.html, 'side');
expect(m.filter(x => x.active).map(x => `${x.key} ${x.href}`).join() === 'help /help/' && m.filter(x => x.off).length === 0, `the menu on Help: open ${m.filter(x => x.active).map(x => x.key)}, off ${m.filter(x => x.off).map(x => x.key)}`);
m = menu(v.html, 'bar');
expect(m.filter(x => x.active).map(x => x.name).join() === 'More' && /<a class="active" href="#more" role="button" data-more /.test(v.html), `the phone's bar while Help is open marks: ${m.filter(x => x.active).map(x => x.name)}`);
expect([...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join() === 'sxp-site,sxp-dash,sxp-wp' && [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join() === 'sxp-dash', 'the styles and scripts of the Help page');
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the Help page may be saved as a copy or listed by a search engine');
// which pages count as built
v = visit('x', ['tutor', 'user=learner', 'ask=sxp_dash_is_built:home', 'ask=sxp_dash_is_built:live', 'ask=sxp_dash_is_built:help', 'ask=sxp_dash_is_built:logout', 'ask=sxp_dash_is_built:announcements', 'ask=sxp_dash_is_built:assessments', 'ask=sxp_dash_is_built:resources', 'ask=sxp_dash_is_built:account', 'ask=sxp_dash_is_built:picture', 'ask=sxp_dash_is_built:parent', 'ask=sxp_dash_is_built:tour', 'ask=sxp_dash_is_built:assessment']);
expect(v.html.trim() === 'JSON [true,true,true,true,true,true,true,true,true,true,false,true]', `which pages count as built: ${v.html.trim()}`);
// Dashboard Tour: the mock's card, for a learner; its button leads to Home with the tour asked for
const tourCard = html => (html.match(/<section class="sec" id="help-tour"><div class="sec-head"><h2>Dashboard Tour<\/h2><\/div>\s*<div class="card help-tour"><p>([^<]*)<\/p><a class="btn btn-ghost" href="([^"]*)">([^<]*)<\/a><\/div>\s*<\/section>\s*<noscript><style>#help-tour\{display:none\}<\/style><\/noscript>/) || []).slice(1).join(' | ');
v = visit('help', ['tutor', 'user=learner']);
expect(tourCard(v.html) === 'A short tour that points out each part of your dashboard. | /dashboard/?tour=1 | Show Me Around', `the Dashboard Tour card on Help: "${tourCard(v.html)}"`);
// a learner with no courses gets the same page; a tutor and staff get the team's own questions (22 Dec), with no
// tour (team-cases.js checks which questions)
begin('the Help page, other people');
for (const user of ['learner', 'tutor', 'staff']) {
  v = visit('help', ['tutor', `user=${user}`]);
  if (user !== 'learner') { expect(/<h1>Help<\/h1>/.test(v.html) && asked(v.html).length >= 5 && !/How do I hand in an assignment\?|Dashboard Tour|help-tour/.test(v.html), `Help for a ${user}: "${sentTo(v) || asked(v.html).map(x => x[0] || x).join(' / ')}"`); continue; }
  qa = asked(v.html);
  expect(/<h1>Help<\/h1>/.test(v.html) && qa.length === 5 && /WhatsApp Us<\/a>/.test(v.html), `Help for a ${user} with no courses: ${qa.length} questions, "${sentTo(v) || v.html.slice(0, 60)}"`);
  expect((tourCard(v.html) !== '') === (user === 'learner') && /Dashboard Tour|Show Me Around|help-tour/.test(v.html) === (user === 'learner'), `the Dashboard Tour card on Help for a ${user}: "${tourCard(v.html)}"`);
}

// ---------- the dashboard tour ----------
// Home's top bar has Show Me Around; the first time a learner who has a course opens Home, the button also says
// that the tour is to start by itself, and that is kept with the learner so it happens once.
const tourButton = html => { const x = html.match(/<div class="right has-acct"><button class="tour-link" type="button"( data-first="yes")?><span class="full">Show Me Around<\/span><span class="short">Tour<\/span><\/button><button class="avatar"/); return x ? (x[1] ? 'first' : 'ask') : 'none'; };
const tourSeen = () => (JSON.parse(fs.readFileSync(db, 'utf8')).usermeta[LEARNER] || {}).sxp_tour_seen;
const tourParts = html => [...html.matchAll(/<section class="[^"]*"(?: id="[^"]*")? data-tour-title="([^"]*)" data-tour="([^"]*)">/g)].map(x => `${x[1]}: ${x[2]}`);
const scriptsOf = html => [...html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join();
const mockParts = tourParts(fs.readFileSync(path.join(__dirname, '..', '..', 'mock', 'templates', 'dashboard.html'), 'utf8'));
begin('the dashboard tour', FIRST_VISIT(siteFromMock().site));
v = visit('dashboard', ['tutor', 'user=learner']);
expect(tourButton(v.html) === 'first', `the first time Home is opened the tour button is "${tourButton(v.html)}"`);
expect(/^\d{10}$/.test(String(tourSeen())), `the first visit is not kept with the learner: ${tourSeen()}`);
expect(mockParts.length === 4 && JSON.stringify(tourParts(v.html)) === JSON.stringify(mockParts), `the parts the tour goes round and their words: ${JSON.stringify(tourParts(v.html))} | the mock's ${JSON.stringify(mockParts)}`);
expect(scriptsOf(v.html) === 'sxp-dash,sxp-live,sxp-tour,sxp-viewer', `Home's scripts: ${scriptsOf(v.html)}`);
expect(/<noscript><style>\.topbar button\.tour-link\{display:none\}<\/style><\/noscript>/.test(v.html), 'the tour button is not hidden when JavaScript is off');
const firstSeen = tourSeen();
v = visit('dashboard', ['tutor', 'user=learner']);
expect(tourButton(v.html) === 'ask' && tourSeen() === firstSeen, `the second time Home is opened the tour button is "${tourButton(v.html)}", kept ${tourSeen()} after ${firstSeen}`);
// asked for from Help: the same page, and the script takes it from there
v = visit('dashboard', ['tutor', 'user=learner', 'get=tour:1']);
expect(tourButton(v.html) === 'ask' && sentTo(v) === '', `Home with the tour asked for: "${tourButton(v.html)}" "${sentTo(v)}"`);
// no other page has the button or the script
for (const slug of ['my-courses', 'live-lessons', 'timetable', 'announcements', 'help']) {
  v = visit(slug, ['tutor', 'user=learner']);
  expect(tourButton(v.html) === 'none' && !/sxp-tour|data-tour/.test(v.html), `the tour is on ${slug}: button "${tourButton(v.html)}", scripts ${scriptsOf(v.html)}`);
}
// with no next lesson and no announcements the box for the next lesson still stands, and Announcements is not a part
begin('the dashboard tour, a quiet week', (() => { const x = FIRST_VISIT(siteFromMock().site); x.options.sxp_timetable.slots = []; Object.keys(x.posts).forEach(id => { if (x.posts[id].type === 'sxp_announcement') delete x.posts[id]; }); return x; })());
v = visit('dashboard', ['tutor', 'user=learner']);
expect(tourButton(v.html) === 'first' && JSON.stringify(tourParts(v.html)) === JSON.stringify([mockParts[0], mockParts[2], mockParts[3]]) && /<section class="next none" data-tour-title=/.test(v.html), `the tour's parts in a quiet week: "${tourButton(v.html)}" ${JSON.stringify(tourParts(v.html).map(x => x.split(':')[0]))}`);
// a learner with no courses yet: the button is there, but the tour waits for the first course before it starts by itself
begin('the dashboard tour, before the first course', FIRST_VISIT(empty()));
v = visit('dashboard', ['tutor', 'user=learner']);
expect(tourButton(v.html) === 'ask' && tourSeen() === undefined, `with no courses: the button is "${tourButton(v.html)}", kept ${tourSeen()}`);
const later = JSON.parse(fs.readFileSync(db, 'utf8'));
for (const part of ['posts', 'meta', 'options']) if (Array.isArray(later[part])) later[part] = {};   // the stand-in writes an empty set back as a list
addCourse(later, { id: 200 }, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [{ t: 'Algebra', steps: [{ title: 'Exponents', kind: 'lesson' }] }] });
fs.writeFileSync(db, JSON.stringify(later));
v = visit('dashboard', ['tutor', 'user=learner']);
expect(tourButton(v.html) === 'first' && /^\d{10}$/.test(String(tourSeen())), `once the learner has a course: the button is "${tourButton(v.html)}", kept ${tourSeen()}`);
v = visit('dashboard', ['tutor', 'user=learner']);
expect(tourButton(v.html) === 'ask', `the visit after that: "${tourButton(v.html)}"`);
// staff and tutors have the team's Home: no tour, and nothing is kept for them
for (const user of ['staff', 'tutor']) {
  v = visit('dashboard', ['tutor', `user=${user}`]);
  const kept = JSON.parse(fs.readFileSync(db, 'utf8')).usermeta;
  expect(tourButton(v.html) === 'none' && !/sxp-tour|data-tour/.test(v.html) && Object.keys(kept).filter(id => kept[id].sxp_tour_seen).join() === String(LEARNER), `the tour for a ${user}: button "${tourButton(v.html)}", kept for ${Object.keys(kept).filter(id => kept[id].sxp_tour_seen)}`);
}

// --- The site's icon (owner, 26 Dec): our logo in its blue outline wherever WordPress prints an icon ---
// With no icon chosen in WP Admin every page's head names ours by size; one chosen there comes first.
const iconOf = html => ({
  tab: (html.match(/<link rel="icon" href="([^"]*)" sizes="32x32" \/>/) || [])[1], big: (html.match(/<link rel="icon" href="([^"]*)" sizes="192x192" \/>/) || [])[1],
  touch: (html.match(/<link rel="apple-touch-icon" href="([^"]*)" \/>/) || [])[1], tile: (html.match(/<meta name="msapplication-TileImage" content="([^"]*)" \/>/) || [])[1],
});
const iconSite = siteFromMock().site;
begin('the site icon', iconSite);
for (const [slug, args] of [['dashboard', ['tutor', 'user=learner']], ['log-in', []], ['about-us', []]]) {
  const i = iconOf(visit(slug, args).html);
  const ours = [i.tab, i.big, i.touch, i.tile].map(u => (u || '').replace(/^.*\/assets\/img\/icons\//, '')).join();
  expect(ours === 'icon-32.png,icon-192.png,icon-180.png,icon-512.png' && /\/assets\/img\/icons\/icon-32\.png$/.test(i.tab || ''), `${slug}: the head's icons are ${JSON.stringify(i)}`);
}
for (const f of ['icon-32.png', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
  // each is a PNG of the side its name gives (bytes 16 to 23 of a PNG hold its width and height)
  const file = path.join(theme, 'assets', 'img', 'icons', f), side = +f.match(/\d+/)[0];
  const png = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.alloc(24);
  expect(png.readUInt32BE(16) === side && png.readUInt32BE(20) === side, `${f} is ${png.readUInt32BE(16)} by ${png.readUInt32BE(20)}`);
}
const chosen = JSON.parse(JSON.stringify(iconSite));
chosen.posts[99001] = { type: 'attachment', status: 'inherit', title: 'our-own-icon', url: '/wp-content/uploads/2027/01/our-own-icon.png' };
chosen.options.site_icon = 99001;
begin('a site icon chosen in WP Admin', chosen);
v = visit('dashboard', ['tutor', 'user=learner']);
expect(Object.values(iconOf(v.html)).every(u => u === '/wp-content/uploads/2027/01/our-own-icon.png'), `the chosen icon does not come first: ${JSON.stringify(iconOf(v.html))}`);

console.log(`dashboard cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
