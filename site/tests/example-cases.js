// The example content (owner, 19 Dec: "Set up 2 example sections on grade 10 maths caps course that utilises all
// features, quiz, assignment etc … Load example 2 sessions as a tutor for this class and caps grade 10 life sciences
// for sunday and monday both at 3pm - 4:30pm"), checked with the WordPress stand-in (shim.php). No browser is needed.
// It plays the part of Course Set-Up that offers it; loading it (the two topics and their steps as Tutor LMS keeps
// them, the questions, the files, the two live lessons, the tutor on both courses, the class plans); what a learner
// and the tutor then see on our own pages, a quiz taken and marked; loading twice; removing it, with everything
// else on the site left as it was; who may press the buttons; and the cases where part of it cannot be made.
// Usage: node site/tests/example-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { addCourse, empty, LEARNER } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
const SAT = '2026-12-19T12:00';
function visit(slug, args = [], now = SAT, tutor = true) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...(tutor ? ['tutor'] : []), `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${story}: ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const kept = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const md5 = s => crypto.createHash('md5').update(s).digest('hex');
const nonce = action => md5('shim-nonce' + action);

const STAFF = 1, TUTOR = 31;
const MA = 'caps-10-mathematics', LS = 'caps-10-life-sciences';
const LINK = 'https://teams.microsoft.com/l/meetup-join/example';
const SCREEN = '/wp-admin/edit.php?post_type=sxp_registration&page=sxp-courses&sxp_example=';
const screen = (more = [], tutor = true) => visit('x', ['admin-page=sxp_courses_page', 'user=staff', ...more], SAT, tutor);
const load = (fields = { sxp_tutor: TUTOR, sxp_link: LINK }, who = 'staff', more = [], tutor = true) => visit('x', ['admin-post=sxp_example_load', `user=${who}`, `post=_wpnonce:${nonce('sxp_example_load')}`, ...Object.entries(fields).map(([k, x]) => `post=${k}:${x}`), ...more], SAT, tutor);
const remove = (who = 'staff') => visit('x', ['admin-post=sxp_example_remove', `user=${who}`, `post=_wpnonce:${nonce('sxp_example_remove')}`]);

// A site with the two courses as drafts. Mathematics has a topic of its own already, the learner is enrolled in it and
// has one live lesson in the timetable; the tutor is already listed on Life Sciences.
function site({ slots = [{ course: MA, day: 3, join: '', start: '17:00', end: '18:00', link: 'https://teams.microsoft.com/l/meetup-join/own' }], first = '', listed = true } = {}) {
  const s = empty(), next = { id: 200 };
  const ma = addCourse(s, next, { curric: 'CAPS', grade: 10, subject: 'Mathematics', status: 'draft', topics: [{ t: 'Before', steps: [{ title: 'A lesson of the course itself', kind: 'lesson', content: '<p>Its own.</p>' }] }] });
  const ls = addCourse(s, next, { curric: 'CAPS', grade: 10, subject: 'Life Sciences', status: 'draft', topics: [], enrolled: false });
  s.options.sxp_timetable = { slots, first, last: '', breaks: [] };
  if (listed) s.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(ls)] };
  return { s, ma, ls };
}
const of = (s, parent, types) => Object.entries(s.posts).filter(([, p]) => p.parent === parent && types.includes(p.type)).sort((a, b) => a[1].order - b[1].order).map(([id, p]) => ({ id: Number(id), ...p }));
const TITLES = [
  ['Number Patterns: Arithmetic Sequences And Series', ['lesson What Is A Number Pattern?', 'lesson The General Term', 'lesson Adding The Terms: Arithmetic Series', 'lesson Practice Worksheet', 'tutor_quiz Quiz: Number Patterns', 'tutor_assignments Assignment: Arithmetic Series']],
  ['Algebra: Products And Factors', ['lesson Multiplying Out Brackets', 'lesson Factorising', 'tutor_quiz Quiz: Products And Factors', 'tutor_assignments Assignment: Products And Factors']],
];
const KINDS = ['lesson', 'tutor_quiz', 'tutor_assignments'];

// ---------- the part of Course Set-Up, before anything is loaded ----------
let S = site();
begin('the screen before', S.s);
let v = screen();
let t = text(v.html);
expect(/<h2[^>]*>Example Content<\/h2>/.test(v.html), 'no Example Content part');
expect(t.includes('CAPS Grade 10 Mathematics on Sunday, 15:00 to 16:30') && t.includes('CAPS Grade 10 Life Sciences on Monday, 15:00 to 16:30'), `the two live lessons are not named: ${t.slice(-600)}`);
same([...v.html.matchAll(/<option value="(\d+)">([^<]*)<\/option>/g)].map(m => `${m[1]} ${un(m[2])}`), ['0 No tutor yet', '31 Sipho Mokoena (sipho@example.com)', '32 Kagiso Molefe (kagiso.molefe@example.com)'], 'the tutors to choose from: tutors only, no administrator');
expect(/name="action" value="sxp_example_load"/.test(v.html) && />Load Example Content<\/button>/.test(v.html) && !/>Remove Example Content<\/button>/.test(v.html), 'the Load button');
expect(/name="sxp_link"/.test(v.html), 'no box for the Teams link');

// ---------- loading it ----------
begin('loading the example', S.s);
v = load();
same(sentTo(v), SCREEN + 'loaded', 'where loading leads');
let K = kept();
same([K.posts[S.ma].status, K.posts[S.ls].status], ['publish', 'publish'], 'the two courses are published');
let topics = of(K, S.ma, ['topics']);
same(topics.map(p => `${p.order} ${p.title} ${p.status}`), ['1 Before publish', `2 ${TITLES[0][0]} publish`, `3 ${TITLES[1][0]} publish`], 'the topics of Mathematics, in order');
same(of(K, S.ls, ['topics']).length, 0, 'topics in Life Sciences');
const steps = [of(K, topics[1].id, KINDS), of(K, topics[2].id, KINDS)];
steps.forEach((list, i) => same(list.map(p => `${p.type} ${p.title}`), TITLES[i][1], `the steps of topic ${i + 1}`));
expect(steps.flat().every(p => p.status === 'publish' && p.author === TUTOR && K.meta[p.id]._sxp_example === '1'), 'a step is not published, not the tutor\'s or not marked as the example\'s');
const [L1, L2, L3, L4, Q1, A1] = steps[0], [M1, M2, Q2, A2] = steps[1];
// the files, in the Media Library under their names
const st = K.options.sxp_example;
const files = Object.fromEntries(Object.entries(st.files).map(([name, id]) => [name, K.posts[id]]));
same(Object.entries(files).map(([name, p]) => `${name} | ${p.title} | ${p.type}`), ['example-recording.mp4 | Example Recording | attachment', 'worksheet-number-patterns.pdf | Worksheet: Number Patterns | attachment', 'assignment-arithmetic-series.pdf | Assignment: Arithmetic Series | attachment', 'worksheet-algebra.pdf | Worksheet: Products And Factors | attachment'], 'the files');
expect(Object.values(files).every(p => p.bytes > 1500), 'a file is empty');
// each kind of lesson
const rec = st.files['example-recording.mp4'];
same([K.meta[L1.id]._video.source, K.meta[L1.id]._video.source_video_id, K.meta[M1.id]._video.source_video_id], ['html5', rec, rec], 'the recordings');
expect(!K.meta[L2.id]._video && !K.meta[L2.id]._tutor_attachments && L2.content.includes('T<sub>n</sub> = a + (n − 1)d'), 'the lesson that is only text');
same([L4.content || '', K.meta[L4.id]._tutor_attachments], ['', [st.files['worksheet-number-patterns.pdf']]], 'the lesson that is only a file');
expect(M2.content.includes('x² + 7x + 12 = (x + 3)(x + 4)') && JSON.stringify(K.meta[M2.id]._tutor_attachments) === JSON.stringify([st.files['worksheet-algebra.pdf']]), 'the lesson with text and a file');
expect([L1, L2, L3, L4, M1, M2].every(p => K.meta[p.id]._tutor_course_id_for_lesson === S.ma), 'a lesson does not name its course');
// the quizzes: five questions each, one right answer each, no time limit
for (const [q, n] of [[Q1, 'first'], [Q2, 'second']]) {
  const paper = K.quiz_paper[q.id] || [];
  same(paper.map(x => `${x.question_type} ${x.answers.length} ${x.answers.filter(a => a.is_correct).length} ${x.question_order}`), ['single_choice 4 1 1', 'single_choice 4 1 2', 'single_choice 4 1 3', 'true_false 2 1 4', 'single_choice 4 1 5'].map((x, i) => (n === 'second' && i === 3 ? 'true_false 2 1 4' : x)), `the ${n} quiz's questions`);
  expect(paper.every(x => x.answer_explanation.startsWith('<p>') && x.answers.every(a => a.answer_view_format === 'text' && a.answer_title !== '')), `the ${n} quiz: an answer or an explanation is missing`);
  same([K.meta[q.id].tutor_quiz_option.time_limit.time_value, K.meta[q.id].tutor_quiz_option.questions_order], [0, 'sorting'], `the ${n} quiz's settings`);
  same(new Set(paper.flatMap(x => [x.question_id, ...x.answers.map(a => a.answer_id)])).size, 5 + 18, `the ${n} quiz: a number is used twice`);
}
same(K.quiz_paper[Q1.id][0].answers.filter(a => a.is_correct)[0].answer_title, '5', 'the right answer of the first question');
same(K.quiz_paper[Q1.id][3].answers.map(a => `${a.answer_title} ${a.is_correct} ${a.answer_two_gap_match}`), ['True 0 true', 'False 1 false'], 'the true or false question');
// the assignments
same([K.meta[A1.id].assignment_option.total_mark, K.meta[A1.id].assignment_option.pass_mark, K.meta[A1.id]._tutor_assignment_attachments, K.meta[A1.id]._tutor_course_id_for_assignments], [20, 10, [st.files['assignment-arithmetic-series.pdf']], S.ma], 'the first assignment');
expect(K.meta[A2.id].assignment_option.total_mark === 20 && !K.meta[A2.id]._tutor_assignment_attachments && A2.content.includes('(x + 1)² − (x − 1)² = 4x'), 'the second assignment');
// the timetable: the lesson that was there, and the two new ones
same(K.options.sxp_timetable.slots.map(x => `${x.course} ${x.day} ${x.join}|${x.start}-${x.end} ${x.link}`), [`${MA} 3 |17:00-18:00 https://teams.microsoft.com/l/meetup-join/own`, `${MA} 7 |15:00-16:30 ${LINK}`, `${LS} 1 |15:00-16:30 ${LINK}`], 'the timetable');
// the tutor on both courses, listed once each
same(K.usermeta[TUTOR]._tutor_instructor_course_id.map(Number).sort(), [S.ma, S.ls].sort(), 'the courses the tutor is listed on');
same(st.listed, [S.ma], 'which listing is the example\'s');
// the class plans, for tomorrow's and Monday's lesson
const plans = Object.entries(K.posts).filter(([, p]) => p.type === 'sxp_class_plan').map(([id, p]) => `${K.meta[id]._sxp_plan_key} | ${p.title} | ${p.author} | ${K.meta[id]._sxp_plan.outline.length} | ${JSON.stringify(K.meta[id]._sxp_plan.files)}`);
same(plans, [`${MA}-20261220-1500 | Number Patterns: The General Term | ${TUTOR} | 3 | [${st.files['worksheet-number-patterns.pdf']}]`, `${LS}-20261221-1500 | The Chemistry Of Life | ${TUTOR} | 3 | []`], 'the class plans');
same([st.tutor, st.missed, st.published.sort(), st.quizzes], [TUTOR, [], [S.ma, S.ls].sort(), [Q1.id, Q2.id]], 'what is kept about the example');

// the screen afterwards
v = screen(['get=sxp_example:loaded']);
t = text(v.html);
expect(t.includes('The example content is loaded.') && t.includes('Tutor: Sipho Mokoena.') && />Remove Example Content<\/button>/.test(v.html) && !/Load Example Content/.test(v.html), `the screen after loading: ${t.slice(-700)}`);
expect(!t.includes('No Teams link was given') && !t.includes('First Day Of Lessons') && !t.includes('could not be copied'), 'a warning that does not apply');

// ---------- what a learner sees on our own pages ----------
begin('the learner', K);
same(visit('page', ['user=learner', `ask=sxp_assess_ours:${Q1.id}`, `ask=sxp_assess_ours:${Q2.id}`, `ask=sxp_assess_ours:${A1.id}`, `ask=sxp_assess_ours:${A2.id}`]).html.trim().replace(/^JSON /, ''), JSON.stringify([true, true, true, true]), 'the quizzes and assignments are ones our page shows');
v = visit(`step:${L1.id}`, ['user=learner']);
t = text(v.html);
expect(t.includes('What Is A Number Pattern?') && t.includes('so the next three terms are 19; 23; 27') && v.html.includes('/wp-content/uploads/2027/02/example-recording.mp4'), `the first lesson on our course page: ${t.slice(0, 300)}`);
for (const title of TITLES.flatMap(x => x[1]).map(x => x.replace(/^\S+ /, ''))) expect(t.includes(title), `the course page's list misses "${title}"`);
v = visit(`step:${L4.id}`, ['user=learner']);
expect(v.html.includes('/wp-content/uploads/2027/02/worksheet-number-patterns.pdf') && text(v.html).includes('Worksheet: Number Patterns'), 'the file-only lesson does not show its file');
v = visit('assessment', ['user=learner', `get=id:${Q1.id}`]);
t = text(v.html);
expect(t.includes('Quiz: Number Patterns') && t.includes('What is the common difference of the pattern 4; 9; 14; 19; …?') && t.includes('Tn = 3n − 1') && t.includes('The pattern 1; 4; 9; 16; … is a linear pattern.'), `the quiz on our page: ${t.slice(0, 400)}`);
// taken with every right answer, as the form sends it
const paper = K.quiz_paper[Q1.id];
const right = paper.map(x => `post=sxp_q[${x.question_id}]:${x.answers.filter(a => a.is_correct)[0].answer_id}`);
v = visit('assessment', ['user=learner', `get=id:${Q1.id}`, `post=sxp_assess_nonce:${md5(`shim-noncesxp_assess_${Q1.id}_${LEARNER}`)}`, ...right], '2026-12-19T12:05');
same(sentTo(v), `/assessment/?id=${Q1.id}&did=quiz`, 'handing the quiz in');
v = visit('assessment', ['user=learner', `get=id:${Q1.id}`], '2026-12-19T12:06');
expect(text(v.html).includes('You Got 5 Out Of 5') && text(v.html).includes('Each term is 5 more than the one before it: 9 − 4 = 5.'), `the mark and the explanations: ${text(v.html).slice(0, 300)}`);
v = visit('assessment', ['user=learner', `get=id:${A1.id}`]);
t = text(v.html);
expect(t.includes('Assignment: Arithmetic Series') && t.includes('20') && v.html.includes('assignment-arithmetic-series.pdf') && t.includes('Open the question paper under this text'), `the assignment on our page: ${t.slice(0, 400)}`);
v = visit('live-lessons', ['user=learner']);
t = text(v.html);
expect(t.includes('Mathematics') && t.includes('15:00') && t.includes('Number Patterns: The General Term') && !v.html.includes(LINK), `Upcoming Live Lessons a day before: ${t.slice(0, 500)}`);
expect(!t.includes('Life Sciences'), 'a lesson of a course the learner is not in shows');
// on Sunday at 14:50 joining is open
v = visit('live-lessons', ['user=learner'], '2026-12-20T14:50');
expect(v.html.includes(LINK), 'the learner has no Teams link at 14:50 on Sunday');
const AFTER_LEARNER = kept();

// ---------- what the tutor sees ----------
begin('the tutor', AFTER_LEARNER);
v = visit('dashboard', ['user=tutor']);
t = text(v.html);
expect(t.includes('CAPS Grade 10 Mathematics') && t.includes('CAPS Grade 10 Life Sciences') && t.includes('15:00'), `the tutor's Home: ${t.slice(0, 600)}`);
v = visit('class-plans', ['user=tutor']);
t = text(v.html);
expect(t.includes('Number Patterns: The General Term') && t.includes('The Chemistry Of Life'), `Class Plans: ${t.slice(0, 600)}`);
v = visit('dashboard', ['user=tutor'], '2026-12-20T14:50');
expect(v.html.includes(LINK), 'the tutor has no Teams link at 14:50 on Sunday');
v = visit('dashboard', ['user=tutor'], '2026-12-21T14:50');
expect(v.html.includes(LINK) && text(v.html).includes('Life Sciences'), 'the tutor has no Teams link at 14:50 on Monday');
v = visit('dashboard', ['user=tutor2'], '2026-12-20T14:50');
expect(v.html.includes(LINK), 'another tutor has no Teams link for the example lesson (owner, 19 Dec: the whole team joins them)');

// ---------- what the rest of the team sees ----------
// While the example is loaded every tutor and Subject Advisor sees its two courses (owner, 19 Dec: "so that it can be
// seen by the entire team"). They look only: no Edit In Tutor LMS, no Edit Step, no eye and no class plan to post.
// They may join the example's two live lessons (owner, 19 Dec: "The whole team should be able to join them too"),
// while joining is open, and no other lesson of the two courses. A Subject Advisor of another subject is one of them.
const ask = (more, ...asks) => JSON.parse(visit('page', [...more, ...asks.map(a => `ask=${a}`)]).html.trim().replace(/^JSON /, ''));
const TEAM_SITE = JSON.parse(JSON.stringify(AFTER_LEARNER));
TEAM_SITE.usermeta[51] = { ...(TEAM_SITE.usermeta[51] || {}), sxp_advisor_subjects: ['Accounting'] };
begin('the rest of the team', TEAM_SITE);
for (const who of ['tutor2', 'advisor']) {
  v = visit('dashboard', [`user=${who}`]);
  t = text(v.html);
  expect(/rendered dash-team\.php/.test(v.log) && t.includes('CAPS Grade 10 Mathematics') && t.includes('CAPS Grade 10 Life Sciences') && t.includes('Open Course') && !t.includes('Edit In Tutor LMS'), `Home for ${who}: ${t.slice(0, 500)}`);
  v = visit('my-courses', [`user=${who}`]);
  t = text(v.html);
  expect(t.includes('CAPS Grade 10 Mathematics') && t.includes('CAPS Grade 10 Life Sciences') && t.includes('Next live lesson') && !t.includes('Edit In Tutor LMS'), `My Courses for ${who}: ${t.slice(0, 500)}`);
  v = visit(`step:${L1.id}`, [`user=${who}`]);
  t = text(v.html);
  expect(t.includes('What Is A Number Pattern?') && t.includes('Quiz: Number Patterns') && t.includes('Assignment: Arithmetic Series') && !/Edit Step|Add Step|class="eye/.test(v.html) && !sentTo(v), `an example lesson for ${who}: ${t.slice(0, 400)}`);
  v = visit(`step:${Q1.id}`, [`user=${who}`]);
  expect(text(v.html).includes('Learners take it on the quiz page and see their mark at once.') && !sentTo(v), `an example quiz for ${who}`);
  v = visit('timetable', [`user=${who}`]);
  expect(/<caption>CAPS Grade 10 Timetable<\/caption>/.test(v.html) && text(v.html).includes('15:00'), `the timetable for ${who}`);
  for (const [day, name] of [['2026-12-20T14:50', 'Mathematics'], ['2026-12-21T14:50', 'Life Sciences']]) {
    v = visit('live-lessons', [`user=${who}`], day);
    expect(text(v.html).includes(`CAPS Grade 10 ${name}`) && v.html.includes(`href="${LINK}"`) && !v.html.includes('meetup-join/own'), `Upcoming Live Lessons for ${who} on ${day}`);
    v = visit('dashboard', [`user=${who}`], day);
    expect(v.html.includes(`href="${LINK}"`) && text(v.html).includes(`CAPS Grade 10 ${name}`) && text(v.html).includes('Join On Teams'), `${who} has no Teams link on Home on ${day}`);
  }
  // before joining opens the link is on no page, as for everyone
  for (const page of ['dashboard', 'live-lessons', 'my-courses']) expect(!visit(page, [`user=${who}`]).html.includes('teams.microsoft.com'), `${who} has a Teams link on ${page} before joining opens`);
  // the course's own lesson, on Wednesday at 17:00, is not the example's: they see it and are given no link
  v = visit('live-lessons', [`user=${who}`], '2026-12-23T16:50');
  expect(text(v.html).includes('CAPS Grade 10 Mathematics') && !v.html.includes('teams.microsoft.com'), `${who} is given the link of a lesson that is not the example's`);
}
// a parent is still given none
expect(!visit('dashboard', ['user=parent'], '2026-12-20T14:50').html.includes('teams.microsoft.com'), 'a parent has a Teams link');
v = visit('class-plans', ['user=tutor2']);
expect(!/Add Plan|Edit Plan/.test(v.html), "another tutor may post an example lesson's class plan");
same(ask(['user=staff'], 'sxp_team_may_edit:32,' + S.ma)[0], false, 'another tutor may change the example course');
same(ask(['user=staff'], 'sxp_team_course_keys:32')[0], [MA, LS], "another tutor's courses while the example is loaded");
same(ask(['user=staff'], 'sxp_team_course_keys:51')[0].filter(k => !/accounting/.test(k)), [MA, LS], "another subject's Subject Advisor's courses while the example is loaded");
// a learner who is not enrolled and a parent are shown nothing more
same(ask(['user=staff'], 'sxp_learner_course_ids:21')[0], [S.ma], "the learner's courses");
// once it is removed, the two courses leave the dashboards of those who do not work with them
remove();
same(ask(['user=staff'], 'sxp_team_course_keys:32')[0], [], "another tutor's courses after the example is removed");
same(ask(['user=staff'], 'sxp_team_course_keys:51')[0].filter(k => !/accounting/.test(k)), [], "another subject's Subject Advisor's courses after the example is removed");
same(ask(['user=staff'], 'sxp_team_course_keys:31')[0], [LS], "the example's tutor keeps the course they were on before");
t = text(visit('dashboard', ['user=tutor2']).html);
expect(!t.includes('CAPS Grade 10'), `another tutor's Home after the example is removed: ${t.slice(0, 300)}`);

// ---------- loading it a second time changes nothing ----------
begin('loading twice', AFTER_LEARNER);
v = load({ sxp_tutor: 32, sxp_link: LINK });
same(sentTo(v), SCREEN + 'failed', 'where a second load leads');
let K2 = kept();
same([Object.keys(K2.posts).length, K2.options.sxp_timetable.slots.length, K2.options.sxp_example.tutor], [Object.keys(AFTER_LEARNER.posts).length, 3, TUTOR], 'a second load added something');
expect(text(screen(['get=sxp_example:failed']).html).includes('The example content is already loaded.'), 'the line after a second load');

// ---------- removing it ----------
// the learner has a tick on an example lesson by now
AFTER_LEARNER.usermeta[LEARNER][`_tutor_completed_lesson_id_${L1.id}`] = '1800000000';
begin('removing the example', AFTER_LEARNER);
expect(AFTER_LEARNER.attempts.some(a => a.quiz_id === Q1.id) && AFTER_LEARNER.attempt_answers.some(a => a.quiz_id === Q1.id), 'the story has no attempt to remove');
v = remove();
same(sentTo(v), SCREEN + 'removed', 'where removing leads');
K2 = kept();
same(Object.entries(K2.posts).map(([id, p]) => `${id} ${p.type} ${p.status} ${p.title}`), Object.entries(S.s.posts).map(([id, p]) => `${id} ${p.type} ${['courses'].includes(p.type) ? 'publish' : p.status} ${p.title}`), 'the records left');
same([Object.keys(K2.quiz_paper).length, K2.attempts.length, K2.attempt_answers.length], [0, 0, 0], 'questions, attempts and answers left');
same(K2.options.sxp_timetable.slots.map(x => `${x.course} ${x.day} ${x.start}`), [`${MA} 3 17:00`], 'the timetable after removing');
same(K2.usermeta[TUTOR]._tutor_instructor_course_id.map(Number), [S.ls], 'the tutor keeps the course they were on before');
expect(K2.options.sxp_example === undefined && K2.usermeta[LEARNER][`_tutor_completed_lesson_id_${L1.id}`] === undefined, 'the record of the example, or the learner\'s tick, is still there');
expect(Object.keys(K2.meta).every(id => K2.posts[id]), 'details of a deleted record are left');
t = text(screen(['get=sxp_example:removed']).html);
expect(t.includes('The example content is removed.') && t.includes('Load Example Content'), 'the screen after removing');
// and it loads again
same(sentTo(load()), SCREEN + 'loaded', 'loading again after removing');
same(of(kept(), S.ma, ['topics']).length, 3, 'the topics after loading again');

// ---------- who may press the buttons ----------
S = site();
begin('who may load and remove', S.s);
for (const who of ['tutor', 'advisor', 'learner']) {
  v = load(undefined, who);
  expect(/^DIED You are not allowed to load the example content\./.test(v.html), `${who} may load: ${v.html.slice(0, 80)}`);
  v = remove(who);
  expect(/^DIED You are not allowed to remove the example content\./.test(v.html), `${who} may remove: ${v.html.slice(0, 80)}`);
}
v = visit('x', ['admin-post=sxp_example_load', 'user=staff', 'post=_wpnonce:made-up', `post=sxp_tutor:${TUTOR}`]);
expect(/^DIED The link you followed has expired\./.test(v.html), 'a form without its code is taken');
same(Object.keys(kept().posts).length, Object.keys(S.s.posts).length, 'something was made');
// removing when nothing is loaded changes nothing
v = remove();
same([sentTo(v), JSON.stringify(kept().options.sxp_timetable)], [SCREEN + 'removed', JSON.stringify(S.s.options.sxp_timetable)], 'removing with nothing loaded');

// ---------- no tutor, no link ----------
begin('no tutor and no link', S.s);
// an administrator, or someone who is not a tutor, cannot be the example's tutor
for (const who of [0, STAFF, LEARNER]) {
  begin(`no tutor and no link (${who})`, S.s);
  same(sentTo(load({ sxp_tutor: who, sxp_link: 'teams.microsoft.com/no-https' })), SCREEN + 'loaded', 'loading without a tutor');
  K = kept();
  same([K.options.sxp_example.tutor, K.options.sxp_example.listed, K.usermeta[TUTOR]._tutor_instructor_course_id.map(Number)], [0, [], [S.ls]], 'nobody is listed');
  same(K.options.sxp_timetable.slots.slice(1).map(x => x.link), ['', ''], 'a link that is not a whole https address is left out');
  expect(Object.values(K.posts).filter(p => p.type === 'sxp_class_plan').every(p => p.author === STAFF), 'the class plans are not the administrator\'s');
  t = text(screen().html);
  expect(t.includes('No tutor was chosen.') && t.includes('No Teams link was given'), `the screen says who and which link: ${t.slice(-500)}`);
}

// ---------- a lesson already in the timetable at that time, and lessons that start later ----------
S = site({ slots: [{ course: MA, day: 7, join: '14:30', start: '15:00', end: '16:00', link: 'https://teams.microsoft.com/l/meetup-join/own' }], first: '2027-01-18' });
begin('a lesson already there', S.s);
load();
K = kept();
same(K.options.sxp_timetable.slots.map(x => `${x.course} ${x.day} ${x.start}-${x.end}`), [`${MA} 7 15:00-16:00`, `${LS} 1 15:00-16:30`], 'the timetable keeps the lesson that was there');
same(K.options.sxp_example.slots.length, 1, 'how many live lessons are the example\'s');
expect(text(screen().html).includes("The timetable's First Day Of Lessons is 2027-01-18, so no live lesson shows before that day."), 'no word that lessons start later');
remove();
same(kept().options.sxp_timetable.slots.map(x => `${x.course} ${x.day} ${x.start}-${x.end}`), [`${MA} 7 15:00-16:00`], 'removing leaves the lesson that was there');

// ---------- the files cannot be copied ----------
S = site();
begin('the files cannot be copied', S.s);
same(sentTo(load(undefined, 'staff', ['nomedia'])), SCREEN + 'loaded', 'loading without the files');
K = kept();
same(K.options.sxp_example.missed, ['Example Recording', 'Worksheet: Number Patterns', 'Assignment: Arithmetic Series', 'Worksheet: Products And Factors'], 'the files that are missed');
expect(Object.values(K.posts).every(p => p.type !== 'attachment') && Object.values(K.meta).every(m => !m._video && !m._tutor_attachments && !m._tutor_assignment_attachments), 'a step names a file that is not there');
same(of(K, S.ma, ['topics']).length, 3, 'the topics without the files');
expect(text(screen().html).includes('These files could not be copied into the Media Library'), 'no word about the files');
v = visit(`step:${of(K, of(K, S.ma, ['topics'])[1].id, KINDS)[0].id}`, ['user=learner']);
expect(text(v.html).includes('What Is A Number Pattern?') && !/<video/.test(v.html), 'the first lesson without its recording');

// ---------- the two courses are not made yet ----------
const bare = empty();
bare.options.sxp_timetable = { slots: [], first: '', last: '', breaks: [] };
begin('the courses are not made yet', bare);
same(sentTo(load()), SCREEN + 'loaded', 'loading with no courses');
K = kept();
const made = Object.entries(K.posts).filter(([id, p]) => p.type === 'courses' && [MA, LS].includes(K.meta[id]._sxp_course_key)).map(([, p]) => `${p.title} ${p.status}`);
same(made.sort(), ['CAPS Grade 10 Life Sciences publish', 'CAPS Grade 10 Mathematics publish'], 'the two courses are made and published');
expect(Object.values(K.posts).filter(p => p.type === 'courses').length > 2 && Object.values(K.posts).filter(p => p.type === 'courses' && p.status === 'draft').length === Object.values(K.posts).filter(p => p.type === 'courses').length - 2, 'the other courses are not left as drafts');

// ---------- Tutor LMS is off ----------
S = site();
begin('Tutor LMS is off', S.s);
t = text(screen([], false).html);
expect(t.includes('Switch Tutor LMS on to load the example content.') && !t.includes('Load Example Content'), `the screen with Tutor LMS off: ${t.slice(-300)}`);
same(sentTo(load(undefined, 'staff', [], false)), SCREEN + 'failed', 'loading with Tutor LMS off');
same(Object.keys(kept().posts).length, Object.keys(S.s.posts).length, 'something was made with Tutor LMS off');

console.log(`example content cases: ${stories} stories, ${visits} visits, errors`, errors);
process.exit(errors.length ? 1 : 0);
