// What our own page for one quiz or one assignment does (/assessment/?id=…), checked with the WordPress stand-in
// (shim.php) and its stand-in for Tutor LMS (shim-quiz.php, shim-quiz-do.php). No browser is needed.
// Who gets the page and where everyone else is sent; a quiz handed in, marked by Tutor LMS and shown with its
// answers; a quiz sent with a question open, twice, without its one-time code, or by someone who may not; which
// quizzes our page cannot show (they keep Tutor LMS's own page); an assignment handed in as files, what the note for
// Tutor LMS holds, which files are refused and with which line, and that nothing is left behind when it fails;
// who may open a handed-in file; what a parent sees; the step on the course page; and the Assessments page's links.
// Each story starts with its own site. Usage: node site/tests/assess-do-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, addParentNews, sast, empty, LEARNER, PARENT } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
// each story's site is in a folder of its own, so the files it keeps (uploads) are its own too
function begin(name, site = empty()) { story = name; stories++; const dir = path.join(out, `site-${stories}`); fs.mkdirSync(dir, { recursive: true }); db = path.join(dir, 'site.json'); fs.writeFileSync(db, JSON.stringify(site)); }
const NOW = 'now=2027-02-09T14:10';   // the mock's own moment: Tuesday 9 February 2027
// a visit with Tutor LMS on, unless the options say 'no-tutor'. `sent`: what was sent straight back (a file)
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const clock = args.some(a => a.startsWith('now=')) ? [] : [NOW];
  const tutor = args.includes('no-tutor') ? [] : ['tutor'];
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...tutor, ...clock, ...args.filter(a => a !== 'no-tutor')], { encoding: 'latin1', maxBuffer: 1 << 26 });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, sent: run.stdout };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const unescape = s => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const save = s => fs.writeFileSync(db, JSON.stringify(s));
const idOf = (s, title) => +Object.keys(s.posts).find(id => s.posts[id].title === title && s.posts[id].type !== 'attachment');
const asked = v => { try { return JSON.parse((v.html.match(/^JSON (.*)$/m) || [])[1]); } catch (e) { return null; } };
const goes = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const died = v => (v.html.match(/^DIED (.*)$/m) || [])[1] || '';
// the one-time code the page's form carries for one person, as the stand-in makes it
const code = (id, user = LEARNER) => crypto.createHash('md5').update(`shim-noncesxp_assess_${id}_${user}`).digest('hex');
// a quiz's answers as the form sends them: for each question the place of the answer picked (null: left open)
const picked = (id, picks) => picks.flatMap((k, i) => k == null ? [] : [`post=sxp_q[${id * 100 + i + 1}]:${(id * 100 + i + 1) * 10 + k + 1}`]);
const sendQuiz = (id, picks, user = LEARNER) => [`get=id:${id}`, `post=sxp_assess_nonce:${code(id, user)}`, ...picked(id, picks)];
const sendWork = (id, files, user = LEARNER) => [`get=id:${id}`, `post=sxp_assess_nonce:${code(id, user)}`, ...files.map(f => `file=sxp_work[]:${f}`)];
// what the page shows
const h1 = html => unescape((html.match(/<h1>([^<]*)<\/h1>/) || [])[1] || '');
const lineBy = html => unescape((html.match(/<p class="say" id="as-say" role="status">([^<]*)<\/p>/) || [])[1] || '');
const result = html => unescape((html.match(/<div class="card as-card as-result"><div><h2>([^<]*)<\/h2><p class="m">([^<]*)<\/p>/) || []).slice(1).join(' | '));
const toast = html => unescape((html.match(/<div class="toast show" id="toast" role="status">([^<]*)<\/div>/) || [])[1] || '');
const notes = html => [...html.matchAll(/<p class="m">([^<]*)<\/p>/g)].map(m => unescape(m[1]));
const listed = html => [...html.matchAll(/<li><span>([A-Z]+)<\/span><b><a href="([^"]*)" target="_blank" rel="noopener">([^<]*)<\/a><\/b><\/li>/g)].map(m => `${m[1]} ${unescape(m[3])} ${unescape(m[2])}`);
const holdsForm = html => /<form id="as-form"/.test(html);
// the step's box on the course page: "bold | line | button | ghost? | address"
const box = html => { const m = html.match(/<div class="live assess"><div><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div><a class="btn( btn-ghost)?" href="([^"]*)">([^<]*)<\/a><\/div>/); return m ? [unescape(m[1]), unescape(m[2]), m[5], m[3] ? 'ghost' : 'full', unescape(m[4])].join(' | ') : ''; };
// the files the site keeps locked for handed-in work
const keptFiles = () => { const dir = path.join(path.dirname(db), 'uploads', 'sxp-work'); return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.bin$/.test(f)) : []; };
const withParent = S => { addParentNews(S.site, S.next, S.SXP); return S; };

// ---------- who gets the page ----------
let S = withParent(siteFromMock());
const QUIZ = idOf(S.site, 'Body plans quiz'), QUIZ_SENT = idOf(S.site, 'Exponents and surds quiz'), WORK = idOf(S.site, 'Comparing body plans'), WORK_SENT = idOf(S.site, 'Number patterns investigation'), WORK_MARKED = idOf(S.site, 'Quadratic equations and inequalities');
const STEP = id => `/courses/caps-11-${[QUIZ, WORK].includes(id) ? 'life-sciences' : 'mathematics'}/step/${id}/`;
begin('who gets the page', S.site);
let v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
expect(h1(v.html) === 'Body plans quiz' && /<p class="sub">CAPS Grade 11 Life Sciences, Biodiversity of animals<\/p>/.test(v.html), `the learner's quiz page is headed "${h1(v.html)}"`);
expect(new RegExp(`<a class="back-link" id="as-back" href="${STEP(QUIZ)}">.*Back To Course</a>`).test(v.html), 'Back does not go to the step in the course');
expect(new RegExp(`<form id="as-form" method="post" action="/assessment/\\?id=${QUIZ}" hidden><input type="hidden" name="sxp_assess_nonce" value="${code(QUIZ)}"></form>`).test(v.html), 'the quiz form or its one-time code');
expect((v.html.match(/<input type="radio" name="sxp_q\[\d+\]" value="\d+" form="as-form">/g) || []).length === 20 && !/checked/.test(v.html), 'the quiz does not hold 5 questions of 4 answers, none picked');
expect(/assets\/js\/assessment\.js/.test(v.html) && /viewer\.js/.test(v.html), 'the page does not load its script and the file viewer');
expect(/<a[^>]*class="[^"]*active[^"]*"[^>]*data-key="courses"|data-key="courses"[^>]*class="[^"]*active/.test(v.html) && !/data-key="assessments"[^>]*class="[^"]*active|class="[^"]*active[^"]*"[^>]*data-key="assessments"/.test(v.html), 'the menu does not mark Courses');
v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=from:assessments']);
expect(/<a class="back-link" id="as-back" href="\/assessments\/">.*Back To Assessments<\/a>/.test(v.html) && new RegExp(`action="/assessment/\\?id=${QUIZ}&amp;from=assessments"`).test(v.html), 'from the Assessments page: Back or the form');
expect(/data-key="assessments"[^>]*class="[^"]*active|class="[^"]*active[^"]*"[^>]*data-key="assessments"/.test(v.html), 'from the Assessments page: the menu does not mark Assessments');
// everyone else is sent somewhere that makes sense: staff, tutors and Subject Advisors to Tutor LMS's own page for the step
for (const [who, args, to] of [
  ['a visitor', [`get=id:${QUIZ}`, 'get=from:assessments'], `/log-in/?redirect_to=${encodeURIComponent(`/assessment/?id=${QUIZ}&from=assessments`)}`],
  ['a visitor after a file', [`get=id:${WORK_SENT}`, 'get=learner:21', 'get=file:1'], `/log-in/?redirect_to=${encodeURIComponent(`/assessment/?id=${WORK_SENT}&learner=21&file=1`)}`],
  ['staff', ['user=staff', `get=id:${QUIZ}`], STEP(QUIZ)],
  ['a tutor', ['user=tutor', `get=id:${WORK}`], STEP(WORK)],
  ['a Subject Advisor', ['user=advisor', `get=id:${WORK}`], STEP(WORK)],
  ['a learner with no number', ['user=learner'], '/assessments/'],
  ['a learner asking for a lesson', ['user=learner', `get=id:${idOf(S.site, 'Body plans')}`], '/assessments/'],
  ['a learner asking for a course', ['user=learner', `get=id:${S.ids['Life Sciences']}`], '/assessments/'],
  ['a learner asking for nothing real', ['user=learner', 'get=id:999999'], '/assessments/'],
  ['a learner with Tutor LMS off', ['user=learner', `get=id:${QUIZ}`, 'no-tutor'], '/assessments/'],
  ['a learner with an older Tutor LMS, a quiz', ['user=learner', `get=id:${QUIZ}`, 'tutor-quiz=old'], '/assessments/'],
]) {
  v = visit('assessment', args);
  expect(goes(v) === to, `${who} is sent to "${goes(v) || v.html.slice(0, 60)}", not ${to}`);
}
// with an older Tutor LMS an assignment is still ours; the quiz keeps Tutor LMS's own page, and Assessments links there
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'tutor-quiz=old']);
expect(h1(v.html) === 'Comparing body plans', 'with an older Tutor LMS the assignment page is not drawn');
v = visit(`step:${QUIZ}`, ['user=learner', 'tutor-quiz=old']);
expect(/^TUTOR its own page for this step/.test(v.html), `with an older Tutor LMS the quiz step is not left to Tutor LMS: "${v.html.slice(0, 60)}"`);
v = visit('assessments', ['user=learner', 'tutor-quiz=old']);
expect(v.html.includes(`href="${STEP(QUIZ)}">Start Quiz`) && v.html.includes(`href="/assessment/?id=${WORK}&amp;from=assessments">Open Assignment`), 'with an older Tutor LMS, the Assessments page links');
// a quiz or an assignment that is not published, in a topic that is not, or in a course the learner is not enrolled in
const hidden = empty(), nextH = { id: 200 };
const Q = (title, more = {}) => ({ title, kind: 'tutor_quiz', paper: [{ q: 'One?', options: ['A', 'B'], answer: 0, why: '' }], ...more });
addCourse(hidden, nextH, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [
  { t: 'Open topic', steps: [Q('Open quiz'), Q('Draft quiz', { status: 'draft' }), { title: 'Draft assignment', kind: 'tutor_assignments', status: 'draft' }, { title: 'Open assignment', kind: 'tutor_assignments' }] },
  { t: 'Draft topic', status: 'draft', steps: [Q('Quiz in a draft topic')] }] });
addCourse(hidden, nextH, { curric: 'CAPS', grade: 11, subject: 'Accounting', enrolled: false, topics: [{ t: 'Ledgers', steps: [Q('Quiz of another course'), { title: 'Assignment of another course', kind: 'tutor_assignments' }] }] });
addCourse(hidden, nextH, { curric: 'CAPS', grade: 11, subject: 'Geography', enrolment: 'cancelled', topics: [{ t: 'Maps', steps: [Q('Quiz of a cancelled course')] }] });
begin('what is not open to a learner', hidden);
for (const [title, open] of [['Open quiz', true], ['Open assignment', true], ['Draft quiz', false], ['Draft assignment', false], ['Quiz in a draft topic', false], ['Quiz of another course', false], ['Assignment of another course', false], ['Quiz of a cancelled course', false]]) {
  const id = idOf(hidden, title);
  v = visit('assessment', ['user=learner', `get=id:${id}`]);
  expect(open ? h1(v.html) === title : goes(v) === '/assessments/', `"${title}": ${open ? 'not drawn' : `not sent to Assessments ("${goes(v) || h1(v.html)}")`}`);
  // sending it changes nothing either
  if (!open) {
    v = visit('assessment', ['user=learner', ...(/quiz/i.test(title) ? sendQuiz(id, [0]) : sendWork(id, ['Page 1.jpg']))]);
    expect(goes(v) === '/assessments/', `"${title}" sent: "${goes(v) || h1(v.html)}"`);
  }
}
expect(site().attempts.length === 0 && site().submissions.length === 0 && keptFiles().length === 0, 'something was saved for a quiz or an assignment that is not open');

// ---------- a quiz handed in ----------
begin('a quiz handed in', withParent(siteFromMock()).site);
// question 3 left open: the page comes back with the answers kept and the question marked; nothing is saved
v = visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 1, null, 3, 1])]);
expect(lineBy(v.html) === 'Please answer question 3 first.' && /<div class="card as-card as-q miss" id="q2"/.test(v.html) && (v.html.match(/ checked/g) || []).length === 4, `a question left open: "${lineBy(v.html)}", ${(v.html.match(/ checked/g) || []).length} answers kept`);
// an answer that belongs to another question does not count as an answer
v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, `post=sxp_assess_nonce:${code(QUIZ)}`, ...picked(QUIZ, [0, 1, 0, 3]), `post=sxp_q[${QUIZ * 100 + 5}]:${(QUIZ * 100 + 1) * 10 + 1}`]);
expect(lineBy(v.html) === 'Please answer question 5 first.', `an answer of another question: "${lineBy(v.html)}"`);
// without the one-time code, or with someone else's
for (const args of [[`get=id:${QUIZ}`, ...picked(QUIZ, [0, 1, 0, 3, 1])], [`get=id:${QUIZ}`, `post=sxp_assess_nonce:${code(QUIZ, PARENT)}`, ...picked(QUIZ, [0, 1, 0, 3, 1])]]) {
  v = visit('assessment', ['user=learner', ...args]);
  expect(lineBy(v.html) === 'Something went wrong while sending the form. Please try again.' && (v.html.match(/ checked/g) || []).length === 5, `without the right one-time code: "${lineBy(v.html)}"`);
}
expect(site().attempts.length === 1 && site().attempt_answers.length === 5, 'a quiz that was not taken was saved');
// a parent cannot take it for the learner
v = visit('assessment', ['user=parent', ...sendQuiz(QUIZ, [0, 1, 0, 3, 1], PARENT)]);
expect(notes(v.html).join() === '5 multiple choice questions. Thabo has not started this quiz yet.' && site().attempts.length === 1, `a parent sending the quiz: ${notes(v.html).join()}`);
// handed in: Tutor LMS marks it, and the page is sent on to itself with the short line
v = visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 1, 0, 3, 1])]);
expect(goes(v) === `/assessment/?id=${QUIZ}&did=quiz`, `after the quiz: "${goes(v)}"`);
let A = site().attempts.filter(a => a.quiz_id === QUIZ);
expect(A.length === 1 && A[0].user_id === LEARNER && A[0].attempt_status === 'attempt_ended' && Number(A[0].earned_marks) === 4 && Number(A[0].total_marks) === 5 && A[0].attempt_ended_at === '2027-02-09 14:10:00', `the attempt Tutor LMS holds: ${JSON.stringify(A)}`);
expect(site().attempt_answers.filter(a => a.quiz_id === QUIZ).map(a => `${a.question_id % 100}:${a.given_answer % 10}:${a.is_correct}`).join() === '1:1:1,2:2:1,3:1:0,4:4:1,5:2:1', `the answers Tutor LMS holds: ${JSON.stringify(site().attempt_answers.filter(a => a.quiz_id === QUIZ))}`);
v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=did:quiz']);
// (the mock gives this quiz three tries, so the line about tries and Try Again follow the mark: the story further down)
expect(result(v.html) === 'You Got 4 Out Of 5 | Submitted today at 14:10. You have used 1 of 3 tries. Your best mark counts.' && toast(v.html) === 'Your quiz was submitted.' && !holdsForm(v.html) && !/<input/.test(v.html.split('id="as-box"')[1]), `the page after the quiz: "${result(v.html)}", "${toast(v.html)}"`);
const rowsOf = html => [...html.matchAll(/<div class="row( right| wrong)?"><span class="mark">(<svg[^>]*>.*?<\/svg>)?<\/span>([^<]*)(?:<small>([^<]*)<\/small>)?<\/div>/g)].map(m => `${(m[1] || '').trim()}:${unescape(m[3])}:${unescape(m[4] || '')}`);
expect(rowsOf(v.html).slice(8, 12).join(' / ') === 'wrong:Diploblastic:Your answer / :Acoelomate: / right:Triploblastic:Correct answer / :Asymmetrical:' && rowsOf(v.html).slice(0, 2).join(' / ') === 'right:Porifera:Your answer / :Cnidaria:', `the answers shown: ${rowsOf(v.html).slice(0, 12).join(' / ')}`);
expect((v.html.match(/<p class="why">[^<]+<\/p>/g) || []).length === 5 && v.html.includes('<p class="why">Triploblastic animals have an ectoderm, a mesoderm and an endoderm.</p>'), 'the line under each question');
// the short line shows only for work that was handed in
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'get=did:assignment']);
expect(toast(v.html) === '' && holdsForm(v.html), 'the short line shows for an assignment that was not handed in');
// sent again (the form twice, or an old copy of the page): nothing new, and the page shows what was handed in
v = visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 0, 0, 0, 0])]);
expect(goes(v) === `/assessment/?id=${QUIZ}` && site().attempts.filter(a => a.quiz_id === QUIZ).length === 1 && site().attempt_answers.length === 10, `the quiz sent a second time: "${goes(v)}", ${site().attempts.length} attempts`);
// it shows on Assessments, on the course page and for the parent
v = visit('assessments', ['user=learner']);
expect(new RegExp(`<h3>Body plans quiz</h3><p>Life Sciences quiz\\. Submitted today at 14:10\\.</p></div><div class="act"><b class="got">4 out of 5</b><a class="btn btn-ghost" href="/assessment/\\?id=${QUIZ}&amp;from=assessments">View</a>`).test(v.html), 'the quiz on the Assessments page');
v = visit(`step:${QUIZ}`, ['user=learner']);
expect(box(v.html) === `You got 4 out of 5 | Submitted today at 14:10. | View Your Answers | ghost | /assessment/?id=${QUIZ}`, `the step after the quiz: "${box(v.html)}"`);
v = visit('assessment', ['user=parent', `get=id:${QUIZ}`]);
expect(result(v.html) === 'Thabo Got 4 Out Of 5 | Submitted today at 14:10.' && rowsOf(v.html)[8] === "wrong:Diploblastic:Thabo's answer", `the parent's page after the quiz: "${result(v.html)}", ${rowsOf(v.html)[8]}`);

// a quiz started on Tutor LMS's own page and left is carried on, not started again
S = siteFromMock();
S.site.attempts.push({ attempt_id: 55, course_id: S.ids['Life Sciences'], quiz_id: QUIZ, user_id: LEARNER, total_questions: 5, attempt_status: 'attempt_started', attempt_ended_at: null, earned_marks: '0.00', total_marks: '0.00' });
begin('a quiz started on Tutor LMS and left', S.site);
v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
expect(holdsForm(v.html) && result(v.html) === '', 'a quiz that was started and left does not show as to take');
v = visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 1, 2, 3, 1])]);
A = site().attempts.filter(a => a.quiz_id === QUIZ);
expect(goes(v) === `/assessment/?id=${QUIZ}&did=quiz` && A.length === 1 && A[0].attempt_id === 55 && A[0].attempt_status === 'attempt_ended' && Number(A[0].earned_marks) === 5, `the attempt carried on: ${JSON.stringify(A)}`);
v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
expect(result(v.html) === 'You Got 5 Out Of 5 | Submitted today at 14:10. You have used 1 of 3 tries. Your best mark counts.', `full marks: "${result(v.html)}"`);

// ---------- the quizzes our page cannot show keep Tutor LMS's own page ----------
const kinds = empty(), nextK = { id: 200 };
const one = { q: 'One?', options: ['A', 'B'], answer: 0, why: '' };
const KINDS = [
  ['Single choice and true or false', { paper: [one, { q: 'True?', type: 'true_false', options: ['True', 'False'], answer: 1, why: '' }] }, true],
  ['With a time limit', { paper: [one], time: 20 }, false],
  ['With a tick-several question', { paper: [one, { q: 'Several?', type: 'multiple_choice', options: ['A', 'B', 'C'], right: [0, 1], why: '' }] }, false],
  // Tutor LMS's builder now keeps a single choice question as multiple_choice with "several right answers" off
  ['Single choice as the builder keeps it now', { paper: [one, { q: 'Pick one?', type: 'multiple_choice', settings: { question_type: 'multiple_choice', has_multiple_correct_answer: '' }, options: ['A', 'B', 'C'], answer: 2, why: '' }] }, true],
  ['Single choice as the builder keeps it, its settings as saved text', { paper: [{ q: 'Pick one?', type: 'multiple_choice', settings: 'a:1:{s:27:"has_multiple_correct_answer";b:0;}', options: ['A', 'B'], answer: 0, why: '' }] }, true],
  ['Tick several, with one right answer for now', { paper: [{ q: 'Several?', type: 'multiple_choice', settings: { has_multiple_correct_answer: '1' }, options: ['A', 'B', 'C'], answer: 1, why: '' }] }, false],
  ['Tick several, its settings as saved text', { paper: [{ q: 'Several?', type: 'multiple_choice', settings: 'a:1:{s:27:"has_multiple_correct_answer";b:1;}', options: ['A', 'B'], answer: 1, why: '' }] }, false],
  ['With a written answer', { paper: [one, { q: 'Explain.', type: 'open_ended', options: [], why: '' }] }, false],
  ['With two right answers', { paper: [{ q: 'Two?', options: ['A', 'B', 'C'], right: [0, 2], why: '' }] }, false],
  ['With no right answer', { paper: [{ q: 'None?', options: ['A', 'B'], right: [], why: '' }] }, false],
  ['With one answer only', { paper: [{ q: 'One?', options: ['A'], answer: 0, why: '' }] }, false],
  ['With a picture answer', { paper: [{ q: 'Which?', options: ['A', 'B'], answer: 0, format: 'text_image', why: '' }] }, false],
  ['With an answer of no words', { paper: [{ q: 'Which?', options: ['A', '<img src="x.png">'], answer: 0, why: '' }] }, false],
  ['With no questions yet', { paper: [] }, false],
  ['Made before its questions were kept', { questions: 5 }, false],
];
addCourse(kinds, nextK, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [{ t: 'Kinds of quiz', steps: KINDS.map(([title, more]) => ({ title, kind: 'tutor_quiz', ...more })) }] });
kinds.usermeta[PARENT] = { sxp_parent_of: LEARNER };
begin('the quizzes our page cannot show', kinds);
const list = visit('assessments', ['user=learner']).html, plist = visit('assessments', ['user=parent']).html;
for (const [title, , ours] of KINDS) {
  const id = idOf(kinds, title), own = `/courses/caps-11-mathematics/step/${id}/`;
  expect(JSON.stringify(asked(visit('page', ['user=learner', `ask=sxp_assess_ours:${id}`]))) === JSON.stringify([ours]), `"${title}" is ${ours ? 'not ' : ''}ours`);
  v = visit('assessment', ['user=learner', `get=id:${id}`]);
  expect(ours ? h1(v.html) === title : goes(v) === '/assessments/', `"${title}": our page ${ours ? 'is not drawn' : `is drawn or sent to "${goes(v)}"`}`);
  v = visit(`step:${id}`, ['user=learner']);
  expect(ours ? /class="live assess"/.test(v.html) : /^TUTOR its own page for this step/.test(v.html), `"${title}": the step ${ours ? 'is not on our course page' : 'is not left to Tutor LMS'}`);
  expect(list.includes(`href="${ours ? `/assessment/?id=${id}&amp;from=assessments` : own}">Start Quiz`), `"${title}": the Assessments page's link`);
  // a parent opens the ones our page shows; the others have nowhere to open
  expect(ours ? plist.includes(`<a class="btn btn-ghost" href="/assessment/?id=${id}&amp;from=assessments">View</a>`) : !plist.includes(`/step/${id}/`) && !plist.includes(`?id=${id}&`), `"${title}": the parent's View`);
  v = visit(`step:${id}`, ['user=parent']);
  expect(ours ? /class="live assess"/.test(v.html) : goes(v) === '/assessments/', `"${title}": a parent on the step: "${goes(v) || 'drawn'}"`);
}
// the first one is taken on our page: a question worth 1 and a true-or-false question
const KQ = idOf(kinds, 'Single choice and true or false');
v = visit('assessment', ['user=learner', `get=id:${KQ}`]);
expect(notes(v.html)[0] === '2 multiple choice questions. Your mark shows as soon as you submit.' && !/class="prose"/.test(v.html.split('id="as-box"')[1].split('as-q')[0]), `a quiz with no text of its own: ${notes(v.html)[0]}`);
v = visit('assessment', ['user=learner', ...sendQuiz(KQ, [0, 1])]);
expect(goes(v) === `/assessment/?id=${KQ}&did=quiz`, `the two-question quiz: "${goes(v)}"`);
expect(result(visit('assessment', ['user=learner', `get=id:${KQ}`]).html) === 'You Got 2 Out Of 2 | Submitted today at 14:10.', 'the two-question quiz was not marked 2 out of 2');
// the builder's single choice is taken on our page too: its answer goes to Tutor LMS as a list of one, and is read back
const BQ = idOf(kinds, 'Single choice as the builder keeps it now');
v = visit('assessment', ['user=learner', ...sendQuiz(BQ, [0, 2])]);
expect(goes(v) === `/assessment/?id=${BQ}&did=quiz`, `the builder's single choice: "${goes(v)}"`);
expect(result(visit('assessment', ['user=learner', `get=id:${BQ}`]).html) === 'You Got 2 Out Of 2 | Submitted today at 14:10.', 'the builder\'s single choice was not marked 2 out of 2');
const BA = site().attempt_answers.filter(a => a.quiz_id === BQ).map(a => String(a.given_answer));
expect(BA.length === 2 && /^\d+$/.test(BA[0]) && /^a:1:\{i:0;i:\d+;\}$/.test(BA[1]), `the answers as kept: ${JSON.stringify(BA)}`);
const BW = idOf(kinds, 'Single choice as the builder keeps it, its settings as saved text');
v = visit('assessment', ['user=learner', ...sendQuiz(BW, [1])]);
expect(goes(v) === `/assessment/?id=${BW}&did=quiz`, `the builder's single choice, a wrong answer: "${goes(v)}"`);
v = visit('assessment', ['user=learner', `get=id:${BW}`]);
expect(result(v.html) === 'You Got 0 Out Of 1 | Submitted today at 14:10.', `a wrong answer on the builder's single choice: "${result(v.html)}"`);
// one question says "1 multiple choice question"
const single = empty(), nextS = { id: 200 };
addCourse(single, nextS, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [{ t: 'One', steps: [{ title: 'One question', kind: 'tutor_quiz', paper: [one] }] }] });
begin('a quiz of one question', single);
v = visit('assessment', ['user=learner', `get=id:${idOf(single, 'One question')}`]);
expect(notes(v.html)[0] === '1 multiple choice question. Your mark shows as soon as you submit.', `one question: ${notes(v.html)[0]}`);
expect(box(visit(`step:${idOf(single, 'One question')}`, ['user=learner']).html).startsWith('1 multiple choice question | Your mark shows as soon as you submit. | Start Quiz | full'), 'one question, on the step');

// ---------- an assignment handed in ----------
S = withParent(siteFromMock());
// the stand-in's first tutor teaches Life Sciences; its second teaches nothing here
S.site.usermeta[31] = { _tutor_instructor_course_id: [String(S.ids['Life Sciences'])] };
// a second family: another learner in the same course, with a parent of their own
S.site.users = { 71: { user_login: 'lerato', user_email: 'lerato@example.com', display_name: 'Lerato Dube', first_name: 'Lerato', last_name: 'Dube', roles: ['subscriber'] }, 72: { user_login: 'dube', user_email: 'dube@example.com', display_name: 'Mr Dube', first_name: 'Sam', last_name: 'Dube', roles: ['sxp_parent'] } };
S.site.posts[S.next.id++] = { type: 'tutor_enrolled', status: 'completed', title: 'Course Enrolled', parent: S.ids['Life Sciences'], author: 71 };
S.site.usermeta[72] = { sxp_parent_of: 71 };
begin('an assignment handed in', S.site);
v = visit('assessment', ['user=learner', `get=id:${WORK}`]);
expect(notes(v.html).join(' / ') === 'Due Friday 12 February at 18:00. 30 marks. / Add clear photos of each page, or one PDF or Word document.' && /<input type="file" id="as-pick" name="sxp_work\[\]" accept="image\/\*,\.pdf,\.docx" multiple form="as-form" data-max="10" hidden>/.test(v.html) && new RegExp(`<form id="as-form" method="post" action="/assessment/\\?id=${WORK}" enctype="multipart/form-data" hidden><input type="hidden" name="sxp_assess_nonce" value="${code(WORK)}"></form>`).test(v.html), `the assignment page: ${notes(v.html).join(' / ')}`);
expect(/<ul class="resources">\s*<li><a href="\/wp-content\/uploads\/2027\/01\/comparing-body-plans-assignment\.pdf"[^>]*data-file="[^"]*"[^>]*data-name="Question paper">/.test(v.html), 'the question paper does not open in the file viewer');
// what is refused, each with its line; nothing is kept
const TEN = Array.from({ length: 11 }, (_, i) => `Page ${i + 1}.jpg`);
for (const [what, files, line] of [
  ['no files', [], 'Add your files first.'],
  ['eleven files', TEN, 'You can hand in up to 10 files. Please put your pages into one PDF, or send fewer photos.'],
  ['a web page named as a photo', ['Page 1.jpg', 'Page 2.jpg::fake'], '"Page 2.jpg" could not be used. Add photos (JPG or PNG), a PDF or a Word document.'],
  ['a file over 8 MB', ['Page 1.jpg', 'Scan of everything.pdf:9000000'], '"Scan of everything.pdf" is too big. The limit is 8 MB for each file.'],
  ['an old Word document', ['Essay.doc'], '"Essay.doc" could not be used. Add photos (JPG or PNG), a PDF or a Word document.'],
  ['a text file', ['notes.txt'], '"notes.txt" could not be used. Add photos (JPG or PNG), a PDF or a Word document.'],
  ['a zip', ['everything.zip'], '"everything.zip" could not be used. Add photos (JPG or PNG), a PDF or a Word document.'],
  ['a web page named as a PDF', ['run.pdf::fake'], '"run.pdf" could not be used. Add photos (JPG or PNG), a PDF or a Word document.'],
  // WordPress's own check lets a plain zip pass for a PDF; ours looks at how the file starts
  ['a zip named as a PDF', ['Page 1.jpg', 'everything.pdf::zip'], '"everything.pdf" could not be used. Add photos (JPG or PNG), a PDF or a Word document.'],
]) {
  v = visit('assessment', ['user=learner', ...sendWork(WORK, files)]);
  expect(lineBy(v.html) === line && holdsForm(v.html), `${what}: "${lineBy(v.html) || goes(v)}"`);
  expect(keptFiles().length === 0 && site().submissions.every(s => s.comment_post_ID !== WORK), `${what}: something was kept`);
}
// the server took nothing because the files together were too big; no one-time code; the note cannot be saved
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'too-big']);
expect(lineBy(v.html) === 'The files are too big to send together. Please send fewer files, or smaller ones.', `files too big for the server: "${lineBy(v.html)}"`);
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'file=sxp_work[]:Page 1.jpg']);
expect(lineBy(v.html) === 'Something went wrong while sending the form. Please try again.' && keptFiles().length === 0, `without the one-time code: "${lineBy(v.html)}"`);
v = visit('assessment', ['user=learner', ...sendWork(WORK, ['Page 1.jpg', 'Page 2.jpg']), 'notes=down']);
expect(lineBy(v.html) === 'We could not hand in your work just now. Please try again in a few minutes.' && keptFiles().length === 0, `the note could not be saved: "${lineBy(v.html)}", ${keptFiles().length} files left`);
// a parent cannot hand in for the learner
v = visit('assessment', ['user=parent', ...sendWork(WORK, ['Page 1.jpg'], PARENT)]);
expect(notes(v.html).includes('Thabo has not handed it in yet.') && !holdsForm(v.html) && keptFiles().length === 0, 'a parent handing in');
// handed in: four files, one with a name that is not safe
v = visit('assessment', ['user=learner', ...sendWork(WORK, ['Page 1.jpg', 'My answers.PDF', 'Essay.docx', '..\\..\\evil<script>.PNG'])]);
expect(goes(v) === `/assessment/?id=${WORK}&did=assignment`, `after handing in: "${goes(v) || lineBy(v.html)}"`);
let N = site().submissions.filter(s => s.comment_post_ID === WORK);
expect(N.length === 1 && N[0].user_id === LEARNER && N[0].comment_approved === 'submitted' && N[0].comment_type === 'tutor_assignment' && N[0].comment_agent === 'TutorLMSPlugin' && N[0].comment_parent === S.ids['Life Sciences'] && N[0].comment_author === 'thabo' && N[0].comment_date === '2027-02-09 14:10:00' && N[0].comment_date_gmt === '2027-02-09 12:10:00', `the note for Tutor LMS: ${JSON.stringify(N).slice(0, 500)}`);
expect(N[0].comment_content === `<p>Handed in on the dashboard: 4 files.</p><p>${['Page 1.jpg', 'My answers.pdf', 'Essay.docx', 'evil.png'].map((n, i) => `<a href="/assessment/?id=${WORK}&amp;learner=21&amp;file=${i + 1}">${n}</a>`).join('<br>')}</p>`, `what the tutor reads: ${N[0].comment_content}`);
const K = N[0].meta.sxp_work_files;
expect(K.length === 4 && K.every(f => /^[a-f0-9]{32}\.bin$/.test(f.file)) && K.map(f => `${f.name}:${f.ext}`).join() === 'Page 1.jpg:jpg,My answers.pdf:pdf,Essay.docx:docx,evil.png:png' && keptFiles().length === 4, `the files kept: ${JSON.stringify(K)}`);
// locked: what is on the disk is not the file as it was sent
expect(keptFiles().every(f => !fs.readFileSync(path.join(path.dirname(db), 'uploads', 'sxp-work', f)).includes('stand-in for')), 'a handed-in file lies on the disk unlocked');
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'get=did:assignment']);
expect(toast(v.html) === 'Your assignment was submitted.' && notes(v.html)[1] === 'Submitted today at 14:10. Your tutor will mark it and return it here.' && !holdsForm(v.html) && !/id="as-pick"/.test(v.html), `the page after handing in: ${notes(v.html).join(' / ')}`);
expect(listed(v.html).join(' / ') === ['IMG Page 1.jpg', 'PDF My answers.pdf', 'DOC Essay.docx', 'IMG evil.png'].map((x, i) => `${x} /assessment/?id=${WORK}&learner=21&file=${i + 1}`).join(' / '), `the files listed: ${listed(v.html).join(' / ')}`);
// handed in once: a second send changes nothing
v = visit('assessment', ['user=learner', ...sendWork(WORK, ['Other.jpg'])]);
expect(goes(v) === `/assessment/?id=${WORK}` && keptFiles().length === 4 && site().submissions.filter(s => s.comment_post_ID === WORK).length === 1, `handed in a second time: "${goes(v)}"`);
// who may open a handed-in file
const FILE = n => [`get=id:${WORK}`, 'get=learner:21', `get=file:${n}`];
for (const [who, args, n, ok] of [
  ['the learner', ['user=learner', `get=id:${WORK}`, 'get=file:1'], 1, true], ['the learner, by their number', ['user=learner', ...FILE(2)], 2, true],
  ["the learner's parent", ['user=parent', `get=id:${WORK}`, 'get=file:3'], 3, true], ['staff', ['user=staff', ...FILE(4)], 4, true],
  ['a Subject Advisor', ['user=advisor', ...FILE(1)], 1, true], ["the course's tutor", ['user=tutor', ...FILE(2)], 2, true],
  ['a tutor of other courses', ['user=tutor2', ...FILE(1)], 1, false], ['another learner of the course', ['user=made71', ...FILE(1)], 1, false], ["another learner's parent", ['user=made72', ...FILE(1)], 1, false],
]) {
  v = visit('assessment', args);
  const want = ['stand-in for Page 1.jpg', 'stand-in for My answers.PDF', 'stand-in for Essay.docx', 'stand-in for ..\\..\\evil<script>.PNG'][n - 1];
  expect(ok ? v.sent.includes(want) && died(v) === '' : died(v) === 'This file is not yours to open.' && !v.sent.includes('stand-in'), `${who} opening file ${n}: ${ok ? 'not sent' : 'sent'} ("${died(v) || goes(v) || v.sent.slice(0, 40)}")`);
}
// another learner asking with their own number gets their own (none), never Thabo's
v = visit('assessment', ['user=made71', `get=id:${WORK}`, 'get=file:1']);
expect(died(v) === 'This file is no longer on the site.' && !v.sent.includes('stand-in'), `another learner asking for their own file 1: "${died(v)}"`);
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'get=file:9']);
expect(died(v) === 'This file is no longer on the site.', `a file that is not there: "${died(v)}"`);
v = visit('assessment', ['user=staff', `get=id:${QUIZ}`, 'get=learner:21', 'get=file:1']);
expect(died(v) === 'This file is not yours to open.', `a file asked for on a quiz: "${died(v)}"`);
// the parent sees the work; Assessments and the step show it handed in
v = visit('assessment', ['user=parent', `get=id:${WORK}`]);
expect(notes(v.html)[1] === "Submitted today at 14:10. Thabo's tutor will mark it and return it here." && listed(v.html).length === 4 && /<h2>Thabo&#039;s Work<\/h2>/.test(v.html), `the parent's page: ${notes(v.html).join(' / ')}`);
v = visit(`step:${WORK}`, ['user=learner']);
expect(box(v.html) === `Submitted today at 14:10 | Your tutor will mark it and return it here. | View Your Work | ghost | /assessment/?id=${WORK}`, `the step after handing in: "${box(v.html)}"`);
// the tutor marks it in Tutor LMS, with a note
let M = site();
Object.assign(M.submissions.find(s => s.comment_post_ID === WORK).meta, { assignment_mark: '25', evaluate_time: '2027-02-10 09:30:00', instructor_note: 'Good work.\n<script>alert(1)</script><p onclick="x()">See question 4 again.</p>' });
save(M);
v = visit('assessment', ['user=learner', `get=id:${WORK}`, 'now=2027-02-10T12:00']);
expect(result(v.html) === 'You Got 25 Out Of 30 | Marked today at 09:30.' && notes(v.html).join(' / ') === 'Marked today at 09:30. / It was due Friday 12 February at 18:00. 30 marks. / Submitted on Tuesday 9 February at 14:10.', `marked: "${result(v.html)}" ${notes(v.html).join(' / ')}`);
expect(/<h2>Feedback From Your Tutor<\/h2><div class="prose fb">Good work\.\n<p>See question 4 again\.<\/p><\/div>/.test(v.html) && !/alert\(1\)|onclick/.test(v.html), `the tutor's note: ${(v.html.match(/<div class="prose fb">[\s\S]*?<\/div>/) || [''])[0]}`);
expect(box(visit(`step:${WORK}`, ['user=learner', 'now=2027-02-10T12:00']).html) === `You got 25 out of 30 | Marked today at 09:30. | View Feedback | ghost | /assessment/?id=${WORK}`, 'the step after marking');
v = visit('assessment', ['user=parent', `get=id:${WORK}`, 'now=2027-02-10T12:00']);
expect(result(v.html) === 'Thabo Got 25 Out Of 30 | Marked today at 09:30.' && /<h2>Feedback From Thabo&#039;s Tutor<\/h2>/.test(v.html), `marked, for the parent: "${result(v.html)}"`);
// the note deleted in Tutor LMS takes the locked files with it
v = visit('page', ['user=staff', `ask=do_action:delete_comment,${N[0].comment_ID}`]);
expect(keptFiles().length === 0, `after the note was deleted, ${keptFiles().length} files are left`);

// an account that is deleted takes its handed-in work with it; other people's stays
S = siteFromMock();
S.site.users = { 71: { user_login: 'lerato', user_email: 'lerato@example.com', display_name: 'Lerato Dube', first_name: 'Lerato', last_name: 'Dube', roles: ['subscriber'] } };
S.site.posts[S.next.id++] = { type: 'tutor_enrolled', status: 'completed', title: 'Course Enrolled', parent: S.ids['Life Sciences'], author: 71 };
begin('an account deleted', S.site);
visit('assessment', ['user=learner', ...sendWork(WORK, ['Page 1.jpg', 'Page 2.jpg'])]);
v = visit('assessment', ['user=made71', ...sendWork(WORK, ['Hers.pdf'], 71)]);
expect(goes(v) === `/assessment/?id=${WORK}&did=assignment` && keptFiles().length === 3, `two learners handed in: ${keptFiles().length} files`);
visit('page', ['user=staff', `ask=do_action:delete_user,${LEARNER}`]);
const left = site().submissions.filter(s => s.meta && s.meta.sxp_work_files);
expect(keptFiles().length === 1 && left.length === 1 && left[0].user_id === 71 && keptFiles()[0] === left[0].meta.sxp_work_files[0].file, `after one account was deleted: ${keptFiles().length} files, ${left.length} notes with files`);

// too many tries in an hour
begin('too many tries', siteFromMock().site);
for (let i = 0; i < 20; i++) v = visit('assessment', ['user=learner', ...sendWork(WORK, [])]);
expect(lineBy(v.html) === 'Add your files first.', `the twentieth try: "${lineBy(v.html)}"`);
v = visit('assessment', ['user=learner', ...sendWork(WORK, ['Page 1.jpg'])]);
expect(lineBy(v.html) === 'Too many tries. Please try again in an hour.' && keptFiles().length === 0, `the twenty-first try: "${lineBy(v.html) || goes(v)}"`);
v = visit('assessment', ['user=learner', ...sendWork(WORK, ['Page 1.jpg']), 'now=2027-02-09T15:11']);
expect(goes(v) === `/assessment/?id=${WORK}&did=assignment`, `an hour later: "${goes(v) || lineBy(v.html)}"`);

// ---------- the mock's own sample, for the learner and the parent ----------
begin("the mock's sample", withParent(siteFromMock()).site);
for (const [id, user, want] of [
  [QUIZ_SENT, 'learner', 'You Got 4 Out Of 5 | Submitted on Thursday 21 January at 16:32.'], [QUIZ_SENT, 'parent', 'Thabo Got 4 Out Of 5 | Submitted on Thursday 21 January at 16:32.'],
  [WORK_MARKED, 'learner', 'You Got 33 Out Of 40 | Marked on Thursday 4 February at 15:10.'], [WORK_MARKED, 'parent', 'Thabo Got 33 Out Of 40 | Marked on Thursday 4 February at 15:10.'],
]) {
  v = visit('assessment', [`user=${user}`, `get=id:${id}`]);
  expect(result(v.html) === want && !holdsForm(v.html), `${user}, ${id}: "${result(v.html)}"`);
}
v = visit('assessment', ['user=learner', `get=id:${WORK_SENT}`]);
expect(notes(v.html).join(' / ') === 'Due Monday 8 February at 18:00. 25 marks. / Submitted on Sunday 7 February at 17:05. Your tutor will mark it and return it here.' && listed(v.html).length === 2, `handed in before: ${notes(v.html).join(' / ')}`);
// the step for each, for the learner and for the parent
for (const [id, mine, theirs] of [
  [QUIZ, '5 multiple choice questions | Your mark shows as soon as you submit. | Start Quiz | full', '5 multiple choice questions | Thabo has not started this quiz yet. | View | ghost'],
  [QUIZ_SENT, 'You got 4 out of 5 | Submitted on Thursday 21 January at 16:32. | View Your Answers | ghost', 'Thabo got 4 out of 5 | Submitted on Thursday 21 January at 16:32. | View | ghost'],
  [WORK, 'Due Friday 12 February at 18:00 | 30 marks. Hand in clear photos or one PDF of your written work. | Open Assignment | full', 'Due Friday 12 February at 18:00 | 30 marks. Thabo has not handed it in yet. | View | ghost'],
  [WORK_SENT, 'Submitted on Sunday 7 February at 17:05 | Your tutor will mark it and return it here. | View Your Work | ghost', "Submitted on Sunday 7 February at 17:05 | Thabo's tutor will mark it and return it here. | View | ghost"],
  [WORK_MARKED, 'You got 33 out of 40 | Marked on Thursday 4 February at 15:10. | View Feedback | ghost', 'Thabo got 33 out of 40 | Marked on Thursday 4 February at 15:10. | View | ghost'],
]) {
  for (const [user, want] of [['learner', mine], ['parent', theirs]]) {
    v = visit(`step:${id}`, [`user=${user}`]);
    expect(box(v.html) === `${want} | /assessment/?id=${id}`, `the step ${id} for the ${user}: "${box(v.html)}"`);
    expect(!/data-done|done-btn|Mark As Complete/.test(v.html), `the step ${id} for the ${user} holds Mark As Complete`);
    expect(new RegExp(`<p class="where">${[QUIZ, QUIZ_SENT].includes(id) ? 'Quiz' : 'Assignment'} in [^<]+</p>`).test(v.html), `the step ${id}: the line under its name`);
  }
}
// the team (owner, 18 Dec): an administrator works with every course, so the step is described on our course page,
// with no button to do it and with the way into Tutor LMS; a tutor who is not listed on the course keeps Tutor LMS's own page
for (const user of ['staff', 'tutor']) {
  v = visit(`step:${WORK}`, [`user=${user}`]);
  if (user === 'staff') expect(/rendered dash-course\.php/.test(v.log) && /Learners hand in photos or a PDF on the assignment page\./.test(v.html) && !/\/assessment\/\?id=/.test(v.html) && /class="btn done-btn edit-step"[^>]*>Edit Step</.test(v.html), `staff on an assignment step: "${v.html.slice(0, 60)}"`);
  else expect(/^TUTOR its own page for this step/.test(v.html), `${user} on an assignment step: "${v.html.slice(0, 60)}"`);
}
// the Assessments page links every one of the mock's to our page; a parent's View is a link too
v = visit('assessments', ['user=learner']);
expect([QUIZ, QUIZ_SENT, WORK, WORK_SENT, WORK_MARKED].every(id => v.html.includes(`href="/assessment/?id=${id}&amp;from=assessments"`)) && !/\/step\/\d+\/">(Start Quiz|Open Assignment|View)</.test(v.html), "the Assessments page's links for the learner");
v = visit('assessments', ['user=parent']);
expect([QUIZ, QUIZ_SENT, WORK, WORK_SENT, WORK_MARKED].every(id => v.html.includes(`<a class="btn btn-ghost" href="/assessment/?id=${id}&amp;from=assessments">View</a>`)), "the Assessments page's links for the parent");

// ---------- an assignment with nothing set, and one handed in on Tutor LMS's own page ----------
const bare = empty(), nextB = { id: 200 };
addCourse(bare, nextB, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [{ t: 'Bare', steps: [
  { title: 'Nothing set', kind: 'tutor_assignments', marks: 0 },
  { title: 'Handed in on Tutor LMS', kind: 'tutor_assignments', marks: 10, sent: { at: sast(new Date(2027, 1, 8, 8, 0)) } },
] }] });
begin('an assignment with nothing set', bare);
v = visit('assessment', ['user=learner', `get=id:${idOf(bare, 'Nothing set')}`]);
expect(notes(v.html).join(' / ') === 'Add clear photos of each page, or one PDF or Word document.' && (v.html.match(/class="card as-card"/g) || []).length === 1, `nothing set: ${notes(v.html).join(' / ')}`);
expect(box(visit(`step:${idOf(bare, 'Nothing set')}`, ['user=learner']).html) === `No due date | Hand in clear photos or one PDF of your written work. | Open Assignment | full | /assessment/?id=${idOf(bare, 'Nothing set')}`, `nothing set, on the step: "${box(visit(`step:${idOf(bare, 'Nothing set')}`, ['user=learner']).html)}"`);
v = visit('assessment', ['user=learner', `get=id:${idOf(bare, 'Handed in on Tutor LMS')}`]);
expect(notes(v.html).join(' / ') === '10 marks. / Submitted on Monday 8 February at 08:00. Your tutor will mark it and return it here.' && listed(v.html).length === 0 && !holdsForm(v.html), `handed in on Tutor LMS's own page: ${notes(v.html).join(' / ')}`);

// ---------- a quiz the tutor gave more tries (owner, 22 Dec: close the gaps) ----------
// Tutor LMS's own rule: a quiz is taken once unless the tutor switched on its limit on attempts. Then our page
// offers Try Again until the tries are used, and the mark that counts is Tutor LMS's (the highest by default).
{
  const tryAgain = html => (html.match(/<div class="as-acts"><a class="btn btn-ghost" id="as-again" href="([^"]*)">Try Again<\/a><a class="btn" href="[^"]*">Back To Course<\/a><\/div>/) || [])[1] || '';
  const taken = () => site().attempts.filter(a => a.quiz_id === QUIZ);
  begin('a quiz with three tries', withParent(siteFromMock()).site);
  // before the first try the page is the usual one, and again=1 in the address changes nothing
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=again:1']);
  expect(notes(v.html).join() === '5 multiple choice questions. Your mark shows as soon as you submit.' && holdsForm(v.html) && tryAgain(v.html) === '', `before the first try: ${notes(v.html).join()}`);
  visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 0, 0, 0, 0])]);
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
  expect(result(v.html) === 'You Got 1 Out Of 5 | Submitted today at 14:10. You have used 1 of 3 tries. Your best mark counts.' && unescape(tryAgain(v.html)) === `/assessment/?id=${QUIZ}&again=1` && !holdsForm(v.html), `after the first try: "${result(v.html)}", Try Again to "${tryAgain(v.html)}"`);
  // Try Again: the questions again, with nothing picked
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=again:1']);
  expect(notes(v.html).join() === '5 multiple choice questions. Your mark shows as soon as you submit. This is try 2 of 3.' && holdsForm(v.html) && !/ checked/.test(v.html) && new RegExp(`<form id="as-form" method="post" action="/assessment/\\?id=${QUIZ}&amp;again=1"`).test(v.html), `the second try's page: ${notes(v.html).join()}`);
  // a question left open on the second try: the page stays on the try, with the answers kept
  v = visit('assessment', ['user=learner', 'get=again:1', ...sendQuiz(QUIZ, [0, 1, null, 3, 1])]);
  expect(lineBy(v.html) === 'Please answer question 3 first.' && (v.html.match(/ checked/g) || []).length === 4 && taken().length === 1, `a question left open on the second try: "${lineBy(v.html)}"`);
  // without again=1 a second sending changes nothing, as before
  v = visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 1, 0, 3, 1])]);
  expect(goes(v) === `/assessment/?id=${QUIZ}` && taken().length === 1, `a second sending without Try Again: "${goes(v)}", ${taken().length} tries`);
  // the second try, better: its mark and its answers show
  v = visit('assessment', ['user=learner', 'get=again:1', ...sendQuiz(QUIZ, [0, 1, 0, 3, 1])]);
  expect(goes(v) === `/assessment/?id=${QUIZ}&did=quiz` && taken().length === 2 && taken().every(a => a.attempt_status === 'attempt_ended'), `after the second try: "${goes(v)}", ${taken().length} tries`);
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=did:quiz']);
  expect(result(v.html) === 'You Got 4 Out Of 5 | Submitted today at 14:10. You have used 2 of 3 tries. Your best mark counts.' && tryAgain(v.html) !== '' && toast(v.html) === 'Your quiz was submitted.', `the page after the second try: "${result(v.html)}"`);
  // the third try, worse: the best mark stays, the tries are used, and Try Again goes
  visit('assessment', ['user=learner', 'get=again:1', ...sendQuiz(QUIZ, [1, 0, 1, 0, 0])]);
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
  expect(result(v.html) === 'You Got 4 Out Of 5 | Submitted today at 14:10. You have used all 3 tries. Your best mark counts.' && tryAgain(v.html) === '' && /<a class="btn" href="[^"]*">Back To Course<\/a><\/div>/.test(v.html) && taken().length === 3, `after the third try: "${result(v.html)}", ${taken().length} tries`);
  // no fourth try: the address alone opens nothing, and a sending is not taken
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=again:1']);
  expect(!holdsForm(v.html) && result(v.html).startsWith('You Got 4 Out Of 5'), 'again=1 opens a fourth try');
  v = visit('assessment', ['user=learner', 'get=again:1', ...sendQuiz(QUIZ, [0, 1, 2, 3, 1])]);
  expect(goes(v) === `/assessment/?id=${QUIZ}` && taken().length === 3, `a fourth sending: "${goes(v)}", ${taken().length} tries`);
  // the parent sees the mark that counts, without the line about tries or Try Again
  v = visit('assessment', ['user=parent', `get=id:${QUIZ}`, 'get=again:1']);
  expect(result(v.html) === 'Thabo Got 4 Out Of 5 | Submitted today at 14:10.' && tryAgain(v.html) === '' && !holdsForm(v.html), `the parent's page: "${result(v.html)}"`);
  // a quiz without the tutor's limit is taken once: no line, no Try Again, and again=1 opens nothing
  v = visit('assessment', ['user=learner', `get=id:${QUIZ_SENT}`, 'get=again:1']);
  expect(/^You Got \d Out Of 5 \| Submitted on [^.]*\.$/.test(result(v.html)) && tryAgain(v.html) === '' && !holdsForm(v.html), `a quiz that is taken once: "${result(v.html)}"`);

  // as many tries as the learner likes (the tutor's limit is on, and set to 0)
  S = withParent(siteFromMock());
  S.site.meta[QUIZ].tutor_quiz_option.attempts_allowed = 0;
  begin('a quiz with as many tries as you like', S.site);
  visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 0, 0, 0, 0])]);
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
  expect(result(v.html) === 'You Got 1 Out Of 5 | Submitted today at 14:10. You can take this quiz again. Your best mark counts.' && tryAgain(v.html) !== '', `no limit: "${result(v.html)}"`);
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`, 'get=again:1']);
  expect(notes(v.html).join() === '5 multiple choice questions. Your mark shows as soon as you submit. This is try 2.', `no limit, the second try's page: ${notes(v.html).join()}`);
  // the latest mark counts when staff set Tutor LMS that way
  S = withParent(siteFromMock());
  S.site.options = { ...(S.site.options || {}), tutor_option: { ...((S.site.options || {}).tutor_option || {}), quiz_grade_method: 'last_attempt' } };
  begin('a quiz where the latest mark counts', S.site);
  visit('assessment', ['user=learner', ...sendQuiz(QUIZ, [0, 1, 0, 3, 1])]);
  visit('assessment', ['user=learner', 'get=again:1', ...sendQuiz(QUIZ, [0, 0, 0, 0, 0])]);
  v = visit('assessment', ['user=learner', `get=id:${QUIZ}`]);
  expect(result(v.html) === 'You Got 1 Out Of 5 | Submitted today at 14:10. You have used 2 of 3 tries. Your latest mark counts.', `the latest mark counts: "${result(v.html)}"`);
}

console.log(`quiz and assignment cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
