// What the learner's dashboard does with each kind of visit, checked with the WordPress stand-in (shim.php).
// No browser is needed. Home is Tutor LMS's dashboard page (/dashboard/): a learner gets this theme's page there,
// staff and tutors keep Tutor LMS's own. My Courses is a page of ours. A lesson keeps Tutor LMS's address: an enrolled
// learner gets this theme's course page there, and "Mark As Complete" is Tutor LMS's own form. Each story starts with its own site.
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
  files: [...html.matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener"><span class="ft">([^<]*)<\/span>([^<]*)<\/a><\/li>/g)].map(m => `${m[2]} ${unescape(m[3])} ${m[1]}`),
});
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
expect(l.files.join('; ') === 'DOC Lesson notes /wp-content/uploads/2027/01/body-plans-lesson-notes.docx; XLS Phyla comparison table /wp-content/uploads/2027/01/phyla-comparison-table.xlsx; PDF Practice questions /wp-content/uploads/2027/01/body-plans-practice-questions.pdf', `its files: ${l.files.join('; ')}`);
expect(l.done && l.form === '' && r.steps.filter(x => x.current).map(x => `${x.cls}|${x.sign}`).join() === 'current done|kind', `a finished lesson: done ${l.done}, form "${l.form.slice(0, 40)}", ${JSON.stringify(r.steps.filter(x => x.current))}`);
// a lesson that is one file
v = visit(`step:${SLIDES}`, ['tutor', 'user=learner']);
l = lesson(v.html);
expect(l.ours && !l.player && l.prose === '' && l.files.join() === 'PPT Body plans class slides /wp-content/uploads/2027/01/body-plans-class-slides.pptx' && l.where === 'Lesson 3 in Biodiversity of animals', `a lesson that is one file: ${JSON.stringify(l.files)}, "${l.where}"`);
// the first and the last step of the course
v = visit(`step:${idOf(lsSite, 'Viruses and bacteria')}`, ['tutor', 'user=learner']);
l = lesson(v.html);
expect(l.prevOff && l.prev === '' && l.next !== '' && rail(v.html).topics[0].open, 'the first step still has something before it');
v = visit(`step:${idOf(lsSite, 'Solid waste')}`, ['tutor', 'user=learner']);
l = lesson(v.html);
expect(l.nextOff && l.next === '' && l.prev !== '' && l.where === 'Lesson 3 in Human impact on the environment', 'the last step still has something after it');
// a quiz and an assignment open on Tutor LMS's own pages for now
v = visit(`step:${QUIZ}`, ['tutor', 'user=learner']);
expect(/^TUTOR its own page for this step/.test(v.html), `a quiz is not left to Tutor LMS: "${v.html.slice(0, 60)}"`);
v = visit(`step:${idOf(lsSite, 'Comparing body plans')}`, ['tutor', 'user=learner']);
expect(/^TUTOR /.test(v.html), 'an assignment is not left to Tutor LMS');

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
expect(c[1] && c[1].foot === '7 of 27 lessons done' && c[1].link === at(SLIDES) && c[1].topic === 'Biodiversity of animals', `Home after Mark As Complete: ${JSON.stringify(c[1])}`);

// ---------- who is left with Tutor LMS's own page ----------
const strayTopic = next.id++, strayLesson = next.id++;
odd.posts[strayTopic] = { type: 'topics', status: 'publish', title: 'A sample topic', parent: stray, order: 1 };
odd.posts[strayLesson] = { type: 'lesson', status: 'publish', title: 'A sample lesson', parent: strayTopic, order: 1, link: '/courses/a-sample-course/lesson/a-sample-lesson/' };
begin('lessons that are not for our course page', odd);
for (const who of ['staff', 'tutor']) {
  v = visit(`step:${idOf(odd, 'Arithmetic')}`, ['tutor', `user=${who}`]);
  expect(/^TUTOR /.test(v.html), `${who} on a lesson do not keep Tutor LMS's own page`);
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

console.log(`dashboard cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
