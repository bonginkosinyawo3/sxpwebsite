// What the Assessments page does, checked with the WordPress stand-in (shim.php) and its stand-in for Tutor LMS.
// No browser is needed. Which quizzes and assignments a learner has (only those of courses they are enrolled in, and only
// what is published), the line under each and its mark, what counts as handed in (a quiz started and left does not, here
// or on the course page), which attempt gives a quiz's mark, the newest try of an assignment, the order of both lists,
// the earlier ones behind Show Earlier Assessments, times written on the site's own clock, and who gets the page.
// Each story starts with its own site. Usage: node site/tests/assessment-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, sast, empty, LEARNER } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
const NOW = 'now=2027-02-09T14:10';   // the mock's own moment: Tuesday 9 February 2027
// a visit with Tutor LMS on, unless the options say 'no-tutor'
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const clock = args.some(a => a.startsWith('now=')) ? [] : [NOW];
  const tutor = args.includes('no-tutor') ? [] : ['tutor'];
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...tutor, ...clock, ...args.filter(a => a !== 'no-tutor')], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const unescape = s => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// the rows of one list ('To Do' or 'Submitted'): what each shows, as "title | line | mark | button" and the rest
function rows(html, list) {
  const part = (html.split(`<h2>${list}</h2>`)[1] || '').split('</section>')[0];
  return [...part.matchAll(/<li class="as-row"( id="earlier")?( hidden)?><span class="ic" style="background:([^"]*)" aria-hidden="true">([^<]*)<\/span><div class="t"><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="act">(?:<b class="got">([^<]*)<\/b>)?<a class="btn( btn-ghost)?" href="([^"]*)">([^<]*)<\/a><\/div><\/li>/g)]
    .map(m => ({ earlier: !!m[1], hidden: !!m[2], grad: m[3], tile: m[4], title: unescape(m[5]), line: unescape(m[6]), mark: m[7] || '', ghost: !!m[8], href: m[9], button: m[10],
      text: `${unescape(m[5])} | ${unescape(m[6])} | ${m[7] || ''} | ${m[10]}` }));
}
const lone = html => (html.match(/<div class="narrow" id="asl">\s*<div class="card ann-none">([^<]*)<\/div>\s*<\/div>/) || [])[1] || '';
const none = (html, list) => ((html.split(`<h2>${list}</h2>`)[1] || '').split('</section>')[0].match(/^<\/div>\s*<div class="card ann-none">([^<]*)<\/div>\s*$/) || [])[1] || '';
const idOf = (site, title) => +Object.keys(site.posts).find(id => site.posts[id].title === title);
const asked = v => { try { return JSON.parse((v.html.match(/^JSON (.*)$/m) || [])[1]); } catch (e) { return null; } };
const at = (d, h, m = 0) => sast(new Date(2027, 1, d, h, m));        // a moment in February 2027, South African time

// ---------- the mock's learner ----------
let S = siteFromMock();
begin("the mock's learner", S.site);
let v = visit('assessments', ['user=learner']);
let todo = rows(v.html, 'To Do'), done = rows(v.html, 'Submitted');
expect(JSON.stringify(todo.map(x => x.text)) === JSON.stringify([
  'Comparing body plans | Life Sciences assignment. Due Friday 12 February at 18:00, in 3 days. |  | Open Assignment',
  'Body plans quiz | Life Sciences quiz. 5 questions. |  | Start Quiz',
]), `To Do: ${JSON.stringify(todo.map(x => x.text))}`);
expect(JSON.stringify(done.map(x => x.text)) === JSON.stringify([
  "Number patterns investigation | Mathematics assignment. Submitted on Sunday 7 February at 17:05. Waiting for your tutor's mark. |  | View",
  'Quadratic equations and inequalities | Mathematics assignment. Marked on Thursday 4 February at 15:10. | 33 out of 40 | View',
  'Exponents and surds quiz | Mathematics quiz. Submitted on Thursday 21 January at 16:32. | 4 out of 5 | View',
]), `Submitted: ${JSON.stringify(done.map(x => x.text))}`);
// each opens on our own page for it (the mock's are all ones it can show), which leads back here; the subject's letter and colour; the buttons as the mock has them
expect(todo.concat(done).every(x => x.href === `/assessment/?id=${idOf(S.site, x.title)}&amp;from=assessments`), `the links: ${todo.concat(done).map(x => x.href)}`);
expect(todo.concat(done).map(x => x.tile + (x.ghost ? 'g' : '')).join() === 'L,L,Mg,Mg,Mg' && done[0].grad === 'linear-gradient(150deg,#3f86dc,#4e90df)' && todo[0].grad === 'linear-gradient(150deg,#3d9f70,#4da77b)', 'the letters, colours or plain buttons');
expect(!/as-more|as-earlier|id="earlier"|<li class="as-row"[^>]* hidden>/.test(v.html), 'with three handed in, something waits behind Show Earlier Assessments');
// the page in the menu, its title, its styles and scripts, and that no copy is kept
expect(/<h1>Assessments<\/h1>/.test(v.html) && /<a data-key="assessments" href="\/assessments\/" class="active">/.test(v.html), 'the title, or Assessments is not marked open in the menu');
expect(/<a class="active" href="#more" role="button" data-more /.test(v.html), "the phone's bar does not mark More");
expect([...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join() === 'sxp-site,sxp-dash,sxp-wp' && [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join() === 'sxp-dash,sxp-assessments', `the styles and scripts: ${[...v.html.matchAll(/ id="([^"]*)-(css|js)"/g)].map(x => x[1])}`);
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by a search engine');
// Help shows "How do I hand in an assignment?" now that our own page for doing one is built (assess-do-cases.js)
v = visit('help', ['user=learner']);
expect(/How do I hand in an assignment\?/.test(v.html), 'Help does not show how to hand in an assignment');
v = visit('x', ['user=learner', 'ask=sxp_dash_is_built:assessments', 'ask=sxp_dash_is_built:assessment']);
expect(JSON.stringify(asked(v)) === '[true,true]', `built: ${JSON.stringify(asked(v))}`);
// Each course's topics count the same steps done as before: the quiz and the two assignments handed in
// (owner, 26 Dec: the count moved from the course's card to the course's topics)
const counted = () => [...visit('my-courses', ['user=learner']).html.matchAll(/<h3><a href="\/my-courses\/\?course=([a-z0-9-]+)">/g)]
  .map(m => (visit('my-courses', ['user=learner', `get=course:${m[1]}`]).html.match(/<p>\d+ topics?\. (\d+ of \d+) lessons done\.<\/p>/) || [])[1] || '');
const counts = counted().map(x => x.split(' ')[0]);
expect(counts.join() === '14,6', `the courses' topics count: ${counts}`);

// ---------- times Tutor LMS wrote on a site that keeps GMT ----------
S = siteFromMock();
S.site.options.gmt_offset = 0;
const back2 = t => new Date(Date.parse(t.replace(' ', 'T') + 'Z') - 7200000).toISOString().slice(0, 19).replace('T', ' ');
S.site.attempts.forEach(a => { a.attempt_ended_at = back2(a.attempt_ended_at); });
S.site.submissions.forEach(n => { if (n.meta.evaluate_time) n.meta.evaluate_time = back2(n.meta.evaluate_time); });
begin('a site on GMT', S.site);
v = visit('assessments', ['user=learner']);
expect(JSON.stringify(rows(v.html, 'Submitted').map(x => x.line)) === JSON.stringify(done.map(x => x.line)), `on a site that keeps GMT the times move: ${rows(v.html, 'Submitted').map(x => x.line)}`);

// ---------- every kind of line, and the order ----------
const site = empty(), next = { id: 200 };
const A = (title, more = {}) => Object.assign({ title, kind: 'tutor_assignments' }, more);
const Q = (title, more = {}) => Object.assign({ title, kind: 'tutor_quiz' }, more);
addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [
  { t: 'Due dates', steps: [
    A('Due tonight', { due: at(9, 18) }), A('Was due this morning', { due: at(9, 9) }), A('Was due yesterday', { due: at(8, 18) }),
    A('No due date'), Q('One question', { questions: 1 }), Q('No questions yet', { questions: 0 }),
    A('Due in 35 minutes', { due: at(9, 14, 45) }), A('Due tomorrow', { due: at(10, 14, 10) }),
    Q('A draft quiz', { status: 'draft' }), A('Still being handed in', { due: at(11, 18), tries: [{ approved: 'submitting', at: at(9, 13) }] }),
  ] },
  { t: 'A draft topic', status: 'draft', steps: [Q('A quiz in a draft topic')] },
] });
addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Physical Sciences', topics: [
  { t: 'Marks', steps: [
    Q('Three tries', { tries: [{ at: at(1, 10), earned: 3, total: 5 }, { at: at(3, 10), earned: 5, total: 5 }, { at: at(5, 10), earned: 2, total: 5 }] }),
    Q('Waiting for the tutor', { tries: [{ status: 'review_required', at: at(6, 12), earned: 0, total: 5 }] }),
    Q('Started and left', { tries: [{ status: 'attempt_started' }] }),
    Q('Started again', { tries: [{ at: at(2, 10), earned: 4, total: 5 }, { status: 'attempt_started' }] }),
    Q('Out of time', { tries: [{ status: 'attempt_timeout', at: at(4, 8, 30), earned: 1, total: 5 }] }),
    A('Handed in again', { marks: 20, tries: [{ at: sast(new Date(2027, 0, 30, 9)), mark: 10, markedAt: at(1, 9) }, { at: at(7, 9) }] }),
    A('Marked, time not kept', { marks: 20, sent: { at: at(3, 15), mark: 17.5 } }),
    A('Nought <b>& code</b>', { marks: 30, sent: { at: at(2, 18), mark: 0, markedAt: at(8, 7, 45) } }),
  ] },
] });
addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Life Sciences', enrolled: false, topics: [{ t: 'Not enrolled', steps: [Q('A quiz of a course not enrolled in')] }] });
addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Geography', enrolment: 'cancel', topics: [{ t: 'Cancelled', steps: [Q('A quiz of a cancelled enrolment')] }] });
begin('every kind of line', site);
v = visit('assessments', ['user=learner']);
todo = rows(v.html, 'To Do'); done = rows(v.html, 'Submitted');
expect(JSON.stringify(todo.map(x => x.text)) === JSON.stringify([
  'Was due yesterday | Mathematics assignment. It was due Monday 8 February at 18:00. |  | Open Assignment',
  'Was due this morning | Mathematics assignment. It was due today at 09:00. |  | Open Assignment',
  'Due in 35 minutes | Mathematics assignment. Due today at 14:45, in 35 min. |  | Open Assignment',
  'Due tonight | Mathematics assignment. Due today at 18:00, in 3 h 50 min. |  | Open Assignment',
  'Due tomorrow | Mathematics assignment. Due Wednesday 10 February at 14:10, in 1 day. |  | Open Assignment',
  'Still being handed in | Mathematics assignment. Due Thursday 11 February at 18:00, in 2 days. |  | Open Assignment',
  'No due date | Mathematics assignment. |  | Open Assignment',
  'One question | Mathematics quiz. 1 question. |  | Start Quiz',
  'No questions yet | Mathematics quiz. |  | Start Quiz',
  'Started and left | Physical Sciences quiz. 5 questions. |  | Start Quiz',
]), `To Do: ${JSON.stringify(todo.map(x => x.text), null, 1)}`);
expect(JSON.stringify(done.map(x => x.text + (x.hidden ? ' (hidden)' : '') + (x.earlier ? ' (earlier)' : ''))) === JSON.stringify([
  "Handed in again | Physical Sciences assignment. Submitted on Sunday 7 February at 09:00. Waiting for your tutor's mark. |  | View",
  "Waiting for the tutor | Physical Sciences quiz. Submitted on Saturday 6 February at 12:00. Waiting for your tutor's mark. |  | View",
  'Three tries | Physical Sciences quiz. Submitted on Friday 5 February at 10:00. | 5 out of 5 | View',
  'Out of time | Physical Sciences quiz. Submitted on Thursday 4 February at 08:30. | 1 out of 5 | View',
  'Marked, time not kept | Physical Sciences assignment. Submitted on Wednesday 3 February at 15:00. | 17.5 out of 20 | View',
  'Nought <b>& code</b> | Physical Sciences assignment. Marked on Monday 8 February at 07:45. | 0 out of 30 | View',
  'Started again | Physical Sciences quiz. Submitted on Tuesday 2 February at 10:00. | 4 out of 5 | View (hidden) (earlier)',
]), `Submitted: ${JSON.stringify(done.map(x => x.text + (x.hidden ? ' (hidden)' : '')), null, 1)}`);
expect(/&lt;b&gt;&amp; code&lt;\/b&gt;/.test(v.html) && !/<b>& code/.test(v.html), 'a title with code in it is not printed as text');
expect(!/draft|not enrolled|cancelled enrolment/i.test(todo.concat(done).map(x => x.title).join()), 'a draft, or a course the learner is not enrolled in, shows');
// Show Earlier Assessments: the button and the form it sends with JavaScript off
expect(/<div class="ann-more"><button class="quiet" type="submit" form="as-earlier" id="as-more">Show Earlier Assessments<\/button><\/div>\s*<\/section>/.test(v.html), 'the Show Earlier Assessments button');
expect(/<form id="as-earlier" method="get" action="\/assessments\/#earlier" hidden><input type="hidden" name="earlier" value="1"><\/form>/.test(v.html), 'the form behind Show Earlier Assessments');
v = visit('assessments', ['user=learner', 'get=earlier:1']);
done = rows(v.html, 'Submitted');
expect(done.length === 7 && done.every(x => !x.hidden && !x.earlier) && !/as-more|as-earlier/.test(v.html), `with the earlier ones asked for: ${done.length} rows, ${done.filter(x => x.hidden).length} hidden`);
// a quiz started and left is not handed in, here or on the course page; Tutor LMS's own check says it was attempted
v = visit('x', ['user=learner', `ask=sxp_quiz_sent:${idOf(site, 'Started and left')},${LEARNER}`, `ask=sxp_quiz_sent:${idOf(site, 'Started again')},${LEARNER}`, `ask=sxp_quiz_sent:${idOf(site, 'Waiting for the tutor')},${LEARNER}`]);
expect(JSON.stringify(asked(v)) === '[false,true,true]', `handed in: ${JSON.stringify(asked(v))}`);
const steps = counted();
expect(steps.join() === '0 of 9,7 of 8', `the courses' topics count: ${steps}`);
// which attempt gives a quiz's mark follows Tutor LMS's setting
for (const [method, mark] of [['last_attempt', '2 out of 5'], ['first_attempt', '3 out of 5'], ['average_grade', '3.33 out of 5'], ['highest_grade', '5 out of 5']]) {
  const s = JSON.parse(fs.readFileSync(db, 'utf8'));
  s.options.tutor_option = { quiz_grade_method: method };
  fs.writeFileSync(db, JSON.stringify(s));
  v = visit('assessments', ['user=learner']);
  const row = rows(v.html, 'Submitted').find(x => x.title === 'Three tries') || {};
  expect(row.mark === mark && row.line === 'Physical Sciences quiz. Submitted on Friday 5 February at 10:00.', `${method}: "${row.mark}", "${row.line}"`);
}

// ---------- nothing to do, nothing handed in, nothing at all ----------
const one = (steps) => { const s = empty(); addCourse(s, { id: 200 }, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [{ t: 'One topic', steps }] }); return s; };
begin('all handed in', one([Q('A quiz', { sent: { at: at(9, 11), earned: 5 } }), { title: 'A lesson', kind: 'lesson' }]));
v = visit('assessments', ['user=learner']);
expect(none(v.html, 'To Do') === 'Nothing to do right now.' && rows(v.html, 'Submitted').map(x => x.line).join() === 'Mathematics quiz. Submitted today at 11:00.', `all handed in: "${none(v.html, 'To Do')}"`);
begin('none handed in', one([A('An assignment', { due: at(20, 18) })]));
v = visit('assessments', ['user=learner']);
expect(none(v.html, 'Submitted') === 'Nothing submitted yet.' && rows(v.html, 'To Do').length === 1, `none handed in: "${none(v.html, 'Submitted')}"`);
begin('lessons only', one([{ title: 'A lesson', kind: 'lesson' }]));
v = visit('assessments', ['user=learner']);
expect(lone(v.html) === 'No quizzes or assignments yet.' && !/<h2>To Do<\/h2>/.test(v.html), 'a course with lessons only');

// ---------- who gets the page ----------
begin('who gets the page', siteFromMock().site);
v = visit('assessments', []);
expect(/^REDIRECT \/log-in\/\?redirect_to=%2Fassessments%2F$/m.test(v.html), `someone not logged in: ${v.html.slice(0, 80)}`);
for (const user of ['tutor', 'staff']) {
  // the team marks in Tutor LMS: the learner's Assessments page sends them to their own Home (owner, 18 Dec)
  v = visit('assessments', [`user=${user}`]);
  expect(/^REDIRECT \/dashboard\/$/m.test(v.html), `${user}: "${v.html.slice(0, 60)}"`);
}
v = visit('assessments', ['user=learner', 'no-tutor']);
expect(lone(v.html) === 'No quizzes or assignments yet.', `with Tutor LMS switched off: "${lone(v.html)}"`);
begin('a learner with no courses', empty());
v = visit('assessments', ['user=learner']);
expect(lone(v.html) === 'No quizzes or assignments yet.', `no courses: "${lone(v.html)}"`);

console.log(`assessment cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
