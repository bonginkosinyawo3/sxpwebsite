// What the eye does (owner, 9 Dec: "a tutor can hide/unhide a step on their dashboard"), checked with the WordPress
// stand-in (shim.php). No browser is needed. The eye sits beside each step in the topic list and in the corner of
// the step's page. This plays who is given it (the course's tutor and an administrator; a Subject Advisor sees
// which steps are hidden and changes none); a step hidden and shown again, with the lines the page says; everything
// a hidden lesson, quiz or assignment is left out of for the learner and the parent (the topic list, the counts on
// the course page, Home and My Courses, Previous and Next, Assessments); where the hidden step's own address leads;
// and that nobody else, and nothing made up, turns a step. Each story starts with its own site.
// How the eye looks, and pressing it in the browser, is checked beside the mock in compare-eye.js.
// Usage: node site/tests/eye-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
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
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${story}: ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const kept = () => JSON.parse(fs.readFileSync(db, 'utf8'));

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, LEARNER = 21, PARENT = 41, STRANGER = 62;
const LS = 'Life Sciences', MA = 'Mathematics';
const LINE = { hidden: 'This step is hidden from learners.', shown: 'Learners can see this step again.', eye: 'That did not save. Please try again.' };

// The mock's two courses. Sipho tutors Life Sciences, Kagiso Mathematics; Palesa is the Subject Advisor for Life
// Sciences; Nomsa is Thabo's parent; one more parent is linked to nobody.
let M, steps = {};
function school(more = () => {}) {
  M = siteFromMock();
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids[LS])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids[MA])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: [LS] };
  M.site.usermeta[PARENT] = Object.assign(M.site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER });
  M.site.users = { [STRANGER]: { user_login: 'busi@example.com', user_email: 'busi@example.com', display_name: 'Busi Zulu', first_name: 'Busi', last_name: 'Zulu', roles: ['sxp_parent'], registered: '2027-01-10 09:30:00' } };
  const P = M.site.posts;
  for (const name of [LS, MA]) {
    const topics = Object.keys(P).filter(i => P[i].type === 'topics' && P[i].parent === M.ids[name]).map(Number).sort((a, b) => P[a].order - P[b].order);
    steps[name] = topics.flatMap(t => Object.keys(P).filter(i => P[i].parent === t && ['lesson', 'tutor_quiz', 'tutor_assignments'].includes(P[i].type)).map(Number).sort((a, b) => P[a].order - P[b].order));
  }
  more(M);
  return M.site;
}
const hide = (...ids) => m => { for (const id of ids) (m.site.meta[id] = m.site.meta[id] || {})._sxp_hidden = '1'; };
const hiddenNow = () => Object.keys(kept().meta).filter(i => kept().meta[i]._sxp_hidden === '1').map(Number).sort((a, b) => a - b);
const named = n => steps[LS].find(i => M.site.posts[i].title === n);
const link = id => M.site.posts[id].link;
const page = (id, who, more = []) => visit(`step:${id}`, [`user=${who}`, ...more]);

// what a course page says about the eye: the eyes in the topic list (each "hide:ID" or "show:ID"), the one in the
// corner, the steps drawn as hidden, the note under the step's name, the line over the topics, the form and its code
const eyes = html => ({
  list: [...part(html, '<div id="topic-list">', '</aside>').matchAll(/<button class="eye" type="submit" form="eye-form" name="sxp_eye" value="([^"]*)" aria-pressed="(true|false)"/g)].map(m => m[1] + (m[2] === 'true' ? ' on' : '')),
  corner: ((html.match(/<button class="icon-btn eye-btn" type="submit" form="eye-form" name="sxp_eye" value="([^"]*)"/) || [])[1] || ''),
  off: [...part(html, '<div id="topic-list">', '</aside>').matchAll(/<li class="off"><a href="[^"]*"[^>]*>(?:<svg[\s\S]*?<\/svg>)?\s*(?:<span[^>]*>)?([^<]+)/g)].map(m => un(m[1]).trim()),
  note: /<p class="hid"><span class="state off"><svg[\s\S]*?<\/svg>Hidden From Learners<\/span><\/p>/.test(html),
  line: text(part(html, '<div class="prog', '</div>')),
  code: (part(html, '<form id="eye-form"', '</form>').match(/name="code" value="([^"]*)"/) || [])[1] || '',
  action: un((html.match(/<form id="eye-form" method="post" action="([^"]*)" hidden>/) || [])[1] || ''),
  said: un((html.match(/<div id="main" data-said="([^"]*)"/) || [])[1] || ''),
});
const none = html => !/sxp_eye|eye-form|eye-btn|class="eye"|class="off"|class="hid"|Hidden From Learners|hidden from learners|None hidden/.test(html);
// the names in the topic list, and the topics
const list = html => [...part(html, '<div id="topic-list">', '</aside>').matchAll(/<li[^>]*><a href="([^"]*)"/g)].map(m => un(m[1]));
const topics = html => [...part(html, '<div id="topic-list">', '</aside>').matchAll(/<div class="topic[^"]*"><button type="button"><span class="n[^"]*">[\s\S]*?<\/span><b>([^<]*)<\/b>/g)].map(m => un(m[1]));
const around = html => [(html.match(/<a class="btn btn-ghost" id="prev" href="([^"]*)"/) || [])[1] || '', (html.match(/<a class="btn btn-blue" id="nextl" href="([^"]*)"/) || [])[1] || ''].map(un);
// the eye pressed: the form sent to the page of the open step, as that person, with their own code unless one is given
function press(who, open, wish, code) {
  if (code === undefined) code = eyes(page(open, who).html).code;
  return page(open, who, [`post=sxp_eye:${wish}`, `post=code:${code}`]);
}

// ---------- 1. who is given the eye ----------
begin('who is given the eye', school());
{
  const ls = steps[LS], ma = steps[MA], at = named('Key words for body plans');
  let v = page(at, 'tutor'), e = eyes(v.html);
  expect(/rendered dash-course\.php/.test(v.log), `a tutor's own lesson: ${v.log.slice(0, 80)}`);
  same(e.list, ls.map(i => `hide:${i}`), 'an eye beside each step of a tutor\'s own course');
  same([e.corner, e.off, e.note, e.line, e.action, e.code !== '', e.said], [`hide:${at}`, [], false, `${ls.length} lessons. None hidden. Add Step`, link(at), true, ''], 'the corner eye, the line and the form');
  expect(v.html.includes(`aria-pressed="false" aria-label="Hide Key words for body plans from learners" title="Hide from learners"`), 'what the eye is called');
  // the same on a quiz and an assignment of the course
  for (const n of ['Body plans quiz', 'Comparing body plans']) {
    v = page(named(n), 'tutor'); e = eyes(v.html);
    same([/rendered dash-course\.php/.test(v.log), e.corner, e.list.length], [true, `hide:${named(n)}`, ls.length], `the eye on ${n}`);
  }
  // an administrator: any course
  for (const [name, all] of [[LS, ls], [MA, ma]]) {
    v = page(all[0], 'staff'); e = eyes(v.html);
    same([e.corner, e.list.length, e.code !== ''], [`hide:${all[0]}`, all.length, true], `an administrator on ${name}`);
  }
  const mine = e.code;
  // one code for each person and course
  expect(eyes(page(ls[0], 'staff').html).code !== mine && eyes(page(ls[0], 'staff').html).code !== eyes(page(ls[0], 'tutor').html).code, 'the code is the same for two people or two courses');
  // a Subject Advisor sees the line, and no eye
  v = page(at, 'advisor'); e = eyes(v.html);
  same([/rendered dash-course\.php/.test(v.log), e.list, e.corner, e.code, e.line, /sxp_eye|eye-form/.test(v.html)], [true, [], '', '', `${ls.length} lessons. None hidden.`, false], 'a Subject Advisor');
  // the learner and the parent: nothing of it
  for (const who of ['learner', 'parent']) {
    v = page(at, who);
    expect(/rendered dash-course\.php/.test(v.log) && none(v.html), `${who}: the page says something about hiding`);
  }
  // a tutor on another tutor's course keeps Tutor LMS's own page
  expect(/^TUTOR its own page for this step/.test(page(ma[0], 'tutor').html), "a tutor on another tutor's lesson");
}

// ---------- 2. a step hidden, and shown again ----------
begin('a step hidden and shown again', school());
{
  const ls = steps[LS], at = named('Key words for body plans'), next = named('Body plans class slides'), quiz = named('Body plans quiz');
  // from the topic list: the step after the open one
  let v = press('tutor', at, `hide:${next}`);
  same([sentTo(v), hiddenNow()], [`${link(at)}?did=hidden`, [next]], 'a tutor hides a step from the list');
  v = page(at, 'tutor', ['get=did:hidden']);
  let e = eyes(v.html);
  same([e.said, e.line, e.off, e.note, e.corner, e.list.filter(x => / on$/.test(x))], [LINE.hidden, `${ls.length} lessons. 1 hidden from learners. Add Step`, ['Body plans class slides'], false, `hide:${at}`, [`show:${next} on`]], 'the page after a step is hidden');
  expect(v.html.includes(`value="show:${next}" aria-pressed="true" aria-label="Hide Body plans class slides from learners" title="Hidden from learners. Show it again."`), 'what the eye of a hidden step is called');
  expect(/<noscript><div class="toast show" role="status">This step is hidden from learners\.<\/div><\/noscript>/.test(v.html), 'the line with JavaScript off');
  // the line is said once: the page without the word says nothing
  v = page(at, 'tutor'); e = eyes(v.html);
  same([e.said, /<noscript><div class="toast show" role="status" hidden><\/div><\/noscript>/.test(v.html)], ['', true], 'the page says the line again');
  // from the corner: the open step itself, a quiz
  v = press('tutor', quiz, `hide:${quiz}`);
  same([sentTo(v), hiddenNow()], [`${link(quiz)}?did=hidden`, [next, quiz].sort((a, b) => a - b)], 'a tutor hides the open step');
  v = page(quiz, 'tutor'); e = eyes(v.html);
  same([/rendered dash-course\.php/.test(v.log), e.note, e.corner, e.line, e.off], [true, true, `show:${quiz}`, `${ls.length} lessons. 2 hidden from learners. Add Step`, ['Body plans class slides', 'Body plans quiz']], 'the hidden step as its tutor sees it');
  // the tutor still moves through every step, hidden or not
  same(list(v.html).length, ls.length, 'the tutor\'s topic list');
  // the Subject Advisor and the administrator see which steps are hidden
  v = page(quiz, 'advisor'); e = eyes(v.html);
  same([e.note, e.off, e.line, e.list, e.corner], [true, ['Body plans class slides', 'Body plans quiz'], `${ls.length} lessons. 2 hidden from learners.`, [], ''], 'a Subject Advisor on a hidden step');
  v = page(quiz, 'staff'); e = eyes(v.html);
  same([e.note, e.corner], [true, `show:${quiz}`], 'an administrator on a hidden step');
  // hidden twice is still hidden; then shown again, by the administrator and by the tutor
  v = press('tutor', at, `hide:${next}`);
  same([sentTo(v), hiddenNow().length], [`${link(at)}?did=hidden`, 2], 'a hidden step hidden again');
  v = press('staff', at, `show:${next}`);
  same([sentTo(v), hiddenNow()], [`${link(at)}?did=shown`, [quiz]], 'an administrator shows a step again');
  v = page(at, 'staff', ['get=did:shown']);
  same(eyes(v.html).said, LINE.shown, 'the line after a step is shown again');
  v = press('tutor', quiz, `show:${quiz}`);
  same([sentTo(v), hiddenNow(), '_sxp_hidden' in (kept().meta[quiz] || {})], [`${link(quiz)}?did=shown`, [], false], 'the tutor shows the open step again');
  v = page(quiz, 'tutor'); e = eyes(v.html);
  same([e.note, e.off, e.line], [false, [], `${ls.length} lessons. None hidden. Add Step`], 'the page after every step is shown again');
  // a step that was never hidden, shown: nothing to do, and nothing breaks
  v = press('tutor', at, `show:${at}`);
  same([sentTo(v), hiddenNow()], [`${link(at)}?did=shown`, []], 'a step that is not hidden, shown');
  // the team's Home and My Courses count them
  press('tutor', at, `hide:${next}`);
  v = visit('dashboard', ['user=tutor']);
  expect(text(v.html).includes(`${ls.length} steps, 1 hidden from learners.`), `a tutor's Home: ${(text(v.html).match(/\d+ steps[^.]*\./) || [])[0]}`);
  v = visit('my-courses', ['user=tutor']);
  expect(new RegExp(`<span><b>${ls.length - 1}</b> lessons for learners</span>`).test(v.html), `a tutor's My Courses card: ${(text(v.html).match(/\d+ lessons? for learners/) || [])[0]}`);
  v = visit('dashboard', ['user=tutor2']);
  expect(/\d+ steps\./.test(text(v.html)) && !/hidden from learners/.test(v.html), "another tutor's Home counts it");
}

// ---------- 3. what a hidden step is left out of ----------
{
  school();
  const ls = steps[LS], at = named('Key words for body plans'), slides = named('Body plans class slides'), over = named('Phyla overview'), quiz = named('Body plans quiz'), task = named('Comparing body plans'), after = ls[ls.indexOf(task) + 1];
  // as it is before anything is hidden
  begin('before anything is hidden', school());
  let v = page(at, 'learner');
  const was = { list: list(v.html), count: text(part(v.html, '<div class="prog', '</div>')), topics: topics(v.html) };
  same([was.list.length, was.count, around(page(over, 'learner').html)[1]], [ls.length, `6 of ${ls.length} lessons done`, link(quiz)], 'the learner\'s course page before');
  const marks = who => text(visit('assessments', [`user=${who}`]).html);
  expect(marks('learner').includes('Body plans quiz') && marks('learner').includes('Comparing body plans') && marks('parent').includes('Body plans quiz'), 'Assessments before');

  begin('what a hidden step is left out of', school(hide(slides, quiz, task)));
  for (const who of ['learner', 'parent']) {
    v = page(at, who);
    expect(/rendered dash-course\.php/.test(v.log) && none(v.html), `${who}: the course page says something about hiding`);
    same(list(v.html), was.list.filter(l => ![slides, quiz, task].map(link).includes(l)), `${who}: the topic list`);
    same(text(part(v.html, '<div class="prog', '</div>')), `6 of ${ls.length - 3} lessons done`, `${who}: the count on the course page`);
    same(around(v.html), [link(named('Body plans')), link(over)], `${who}: Previous and Next around the open step`);
    same(around(page(over, who).html), [link(at), link(after)], `${who}: Previous and Next pass over hidden steps`);
    expect(!text(v.html).includes('Body plans class slides') && !text(v.html).includes('Body plans quiz'), `${who}: a hidden step is named on the course page`);
    // the course's topics (owner, 26 Dec: the count moved there from the course's card): the hidden steps are not counted or named
    const tp = text(visit('my-courses', [`user=${who}`, 'get=course:caps-11-life-sciences']).html);
    expect(tp.includes(`6 of ${ls.length - 3} lessons done`) && !tp.includes(`of ${ls.length} lessons`), `${who}: the count on the course's topics: ${(tp.match(/\d+ of \d+ lessons done/g) || []).join()}`);
    const t = marks(who);
    expect(!t.includes('Body plans quiz') && !t.includes('Comparing body plans'), `${who}: a hidden quiz or assignment is on Assessments`);
  }
  // a hidden quiz or assignment takes no answers, and a hidden lesson cannot be marked as complete
  same([visit('dashboard', [`ask=sxp_assess_is_open:${quiz},${LEARNER}`]).html.trim(), visit('dashboard', [`ask=sxp_assess_is_open:${task},${LEARNER}`]).html.trim(), visit('dashboard', [`ask=sxp_lesson_is_open:${slides},${LEARNER}`]).html.trim(), visit('dashboard', [`ask=sxp_lesson_is_open:${over},${LEARNER}`]).html.trim()], ['JSON [false]', 'JSON [false]', 'JSON [false]', 'JSON [true]'], 'what is open to the learner');

  // a step the learner had finished, then hidden: it is no longer counted, on either side
  const first = ls[0];
  begin('a finished step hidden', school(hide(first)));
  v = page(at, 'learner');
  same([text(part(v.html, '<div class="prog', '</div>')), list(v.html).includes(link(first))], [`5 of ${ls.length - 1} lessons done`, false], 'the count after a finished step is hidden');
  // and it comes back as finished when it is shown again
  press('tutor', at, `show:${first}`);
  same(text(part(page(at, 'learner').html, '<div class="prog', '</div>')), `6 of ${ls.length} lessons done`, 'the count after it is shown again');

  // a topic whose every step is hidden is not shown to learners; the team still sees it
  const topicOne = ls.filter(i => M.site.posts[i].parent === M.site.posts[first].parent);
  begin('a topic with every step hidden', school(hide(...topicOne)));
  v = page(at, 'learner');
  same([topics(v.html), list(v.html).length], [was.topics.slice(1), ls.length - topicOne.length], 'the learner\'s topics');
  v = page(at, 'tutor');
  same([topics(v.html).length, eyes(v.html).off.length, eyes(v.html).line], [was.topics.length, topicOne.length, `${ls.length} lessons. ${topicOne.length} hidden from learners. Add Step`], 'the tutor\'s topics');

  // the step the learner is at, hidden: they are at the one after it
  begin('the step the learner is at, hidden', school(hide(at)));
  v = visit('dashboard', ['user=learner']);
  expect(v.html.includes(`href="${link(slides)}"`) && !v.html.includes(`href="${link(at)}"`), 'where Continue leads when the step the learner is at is hidden');
  v = visit('my-courses', ['user=learner', 'get=course:caps-11-life-sciences']);
  expect(v.html.includes(`href="${link(slides)}"`) && !v.html.includes(`href="${link(at)}"`), 'where the topic leads when the step the learner is at is hidden');

  // every step hidden: the course has nothing for learners yet
  begin('every step hidden', school(hide(...ls)));
  v = visit('my-courses', ['user=learner']);
  expect(/No lessons yet/.test(text(v.html)), `a course with every step hidden: ${(text(v.html).match(/Life Sciences.{0,80}/) || [])[0]}`);
  v = visit('my-courses', ['user=tutor']);
  expect(/<span><b>0<\/b> lessons for learners<\/span>/.test(v.html), `the tutor's card when every step is hidden: ${(text(v.html).match(/\d+ lessons? for learners/) || [])[0]}`);
  same(eyes(page(at, 'tutor').html).line, `${ls.length} lessons. ${ls.length} hidden from learners. Add Step`, 'the tutor still opens the course');
}

// ---------- 4. where a hidden step's own address leads ----------
{
  school();
  const at = named('Key words for body plans'), slides = named('Body plans class slides'), quiz = named('Body plans quiz'), task = named('Comparing body plans');
  begin("a hidden step's own address", school(hide(slides, quiz, task)));
  for (const id of [slides, quiz, task]) {
    same(sentTo(page(id, 'learner')), link(at), `the learner asks for hidden step ${id}`);
    same(sentTo(page(id, 'parent')), link(at), `the parent asks for hidden step ${id}`);
    same(sentTo(page(id, `made${STRANGER}`)), '/my-courses/', `a parent linked to nobody asks for hidden step ${id}`);
  }
  // sending an answer, or Mark As Complete, to a hidden step's address changes nothing
  const before = JSON.stringify(kept().usermeta[LEARNER] || {});
  let v = page(slides, 'learner', ['post=sxp_done:1', 'post=tutor_action:tutor_complete_lesson']);
  same([sentTo(v), JSON.stringify(kept().usermeta[LEARNER] || {}) === before], [link(at), true], 'a form sent to a hidden lesson');
  // the team is shown it
  for (const who of ['tutor', 'staff', 'advisor']) {
    v = page(slides, who);
    expect(/rendered dash-course\.php/.test(v.log) && eyes(v.html).note, `${who} is not shown the hidden step`);
  }
  // a tutor of another course keeps Tutor LMS's own page, and nobody logged out is shown it
  expect(/^TUTOR its own page for this step/.test(page(slides, 'tutor2').html), 'a tutor of another course on a hidden step');
  v = visit(`step:${slides}`, []);
  expect(!/Body plans class slides/.test(text(v.html)) || /^REDIRECT/m.test(v.html), 'a person who is not logged in is shown a hidden step');
}

// ---------- 5. nobody else, and nothing made up ----------
begin('nobody else and nothing made up', school());
{
  const ls = steps[LS], ma = steps[MA], at = named('Key words for body plans'), next = named('Body plans class slides');
  const tutorCode = eyes(page(at, 'tutor').html).code, staffCode = eyes(page(at, 'staff').html).code;
  const topic = M.site.posts[at].parent, course = M.ids[LS];
  const tries = [
    ['the learner, with the tutor\'s code', 'learner', at, `hide:${next}`, tutorCode],
    ['the learner, with no code', 'learner', at, `hide:${next}`, ''],
    ['the parent', 'parent', at, `hide:${next}`, tutorCode],
    ['a Subject Advisor', 'advisor', at, `hide:${next}`, tutorCode],
    ['a Subject Advisor, with the administrator\'s code', 'advisor', at, `hide:${next}`, staffCode],
    ['a tutor of another course', 'tutor2', at, `hide:${next}`, tutorCode],
    ['the tutor, with no code', 'tutor', at, `hide:${next}`, ''],
    ['the tutor, with a wrong code', 'tutor', at, `hide:${next}`, 'nonsense'],
    ['the tutor, with the administrator\'s code', 'tutor', at, `hide:${next}`, staffCode],
    ['the tutor, a step of another course', 'tutor', at, `hide:${ma[0]}`, tutorCode],
    ['the tutor, a topic', 'tutor', at, `hide:${topic}`, tutorCode],
    ['the tutor, the course itself', 'tutor', at, `hide:${course}`, tutorCode],
    ['the tutor, a step that does not exist', 'tutor', at, 'hide:999999', tutorCode],
    ['the tutor, no step', 'tutor', at, 'hide:', tutorCode],
    ['the tutor, a made-up wish', 'tutor', at, `remove:${next}`, tutorCode],
    ['the tutor, a wish with no step', 'tutor', at, 'hide', tutorCode],
    ['the tutor, words for a step', 'tutor', at, 'hide:abc', tutorCode],
  ];
  const posts = JSON.stringify(kept().posts);
  for (const [what, who, open, wish, code] of tries) {
    const v = press(who, open, wish, code);
    same([hiddenNow(), JSON.stringify(kept().posts) === posts], [[], true], `${what}: something changed`);
    if (who === 'tutor') same(sentTo(v), `${link(at)}?did=eye`, `${what}: where the page goes`);
  }
  // the line when it did not save, for the person who has the eye; nobody else is told anything
  same(eyes(page(at, 'tutor', ['get=did:eye']).html).said, LINE.eye, 'the line when it did not save');
  expect(none(page(at, 'learner', ['get=did:hidden']).html), 'the learner is told a line about hiding');
  same(eyes(page(at, 'advisor', ['get=did:hidden']).html).said, '', 'a Subject Advisor is told a line');
  // a tutor on a step of a course that is not theirs, with their own code for their own course: nothing
  const own = eyes(page(ma[0], 'tutor2').html).code;
  press('tutor2', ls[0], `hide:${ls[0]}`, own);
  same(hiddenNow(), [], 'a tutor hid a step of another tutor\'s course');
  // the eye asked for with the address alone (a link somebody was sent) changes nothing
  page(at, 'tutor', [`get=sxp_eye:hide:${next}`, `get=code:${tutorCode}`]);
  same(hiddenNow(), [], 'the eye worked from an address alone');
  // and with all of it right, it works
  same([sentTo(press('tutor', at, `hide:${next}`, tutorCode)), hiddenNow()], [`${link(at)}?did=hidden`, [next]], 'the eye with everything right');
}

// ---------- a recording tied to its live lesson (owner, 22 Dec: close the gaps) ----------
// On a lesson with a recording, someone who may change the course chooses which live lesson it is the recording
// of, from the course's live lessons of the last 14 days; learners and parents read it under the lesson's name.
{
  const MON = 'caps-11-life-sciences-20270208-1950', SAT = 'caps-11-life-sciences-20270206-1645';
  const rec = html => ({
    form: /<form class="rec-of" method="post"/.test(html),
    options: [...part(html, '<form class="rec-of"', '</form>').matchAll(/<option value="([^"]*)"( selected=['"]selected['"])?>([^<]*)<\/option>/g)].map(m => `${m[3]}${m[2] ? ' (chosen)' : ''}`),
    values: [...part(html, '<form class="rec-of"', '</form>').matchAll(/<option value="([^"]*)"/g)].map(m => m[1]),
    code: (part(html, '<form class="rec-of"', '</form>').match(/name="code" value="([^"]*)"/) || [])[1] || '',
    step: (part(html, '<form class="rec-of"', '</form>').match(/name="sxp_rec_step" value="(\d+)"/) || [])[1] || '',
    line: un((html.match(/<p class="where rec">([^<]*)<\/p>/) || [])[1] || ''),
    said: un((html.match(/<div id="main" data-said="([^"]*)"/) || [])[1] || ''),
  });
  const tied = () => Object.fromEntries(Object.entries(kept().meta).filter(([, m]) => m && m._sxp_live_key).map(([i, m]) => [i, m._sxp_live_key]));
  // two lessons of Life Sciences with a recording, and one step without
  let A, B, QUIZ;
  const withTwo = m => {
    const ls = steps[LS].filter(i => m.site.posts[i].type === 'lesson');
    A = ls.find(i => (m.site.meta[i] || {})._video);
    B = ls.find(i => i !== A);
    m.site.meta[B] = Object.assign(m.site.meta[B] || {}, { _video: m.site.meta[A]._video });
    QUIZ = steps[LS].find(i => m.site.posts[i].type === 'tutor_quiz');
  };
  const choose = (who, open, wish, more = {}) => {
    const r = rec(page(open, who).html);
    return page(open, who, [`post=sxp_rec:${wish}`, `post=sxp_rec_step:${more.step || open}`, `post=code:${more.code === undefined ? r.code : more.code}`]);
  };

  begin('a recording tied to its live lesson', school(withTwo));
  let v = page(A, 'tutor'), r = rec(v.html);
  same([r.form, r.options, r.step, r.line], [true, ['No live lesson', 'Monday 8 February, 19:50 to 21:30', 'Saturday 6 February, 16:45 to 18:15', 'Tuesday 2 February, 18:00 to 19:30', 'Monday 1 February, 19:50 to 21:30', 'Saturday 30 January, 16:45 to 18:15'], String(A), ''], 'what the tutor is offered on a lesson with a recording');
  expect(r.values[1] === MON && r.values[2] === SAT && /<label for="rec-of">Recording Of<\/label><select id="rec-of" name="sxp_rec" data-submit>/.test(v.html) && /<noscript><button class="btn btn-ghost" type="submit">Save<\/button><\/noscript><\/form>/.test(v.html), `the control: ${r.values.slice(0, 3)}`);
  expect(rec(page(A, 'staff').html).form, 'an administrator is not offered the choice');
  for (const who of ['learner', 'parent', 'tutor2']) expect(!/rec-of|sxp_rec/.test(page(A, who).html), `${who} is offered the choice`);
  expect(!/rec-of|sxp_rec/.test(page(QUIZ, 'tutor').html), 'the choice is offered on a quiz');
  // the tutor chooses Monday's lesson
  v = choose('tutor', A, MON);
  same([sentTo(v), tied()], [`${link(A)}?did=tied`, { [A]: MON }], 'a recording is tied');
  v = page(A, 'tutor', ['get=did:tied']); r = rec(v.html);
  same([r.said, r.options[1], r.options[0], r.line], ['Learners now see which live lesson this is the recording of.', 'Monday 8 February, 19:50 to 21:30 (chosen)', 'No live lesson', 'Recording of the live lesson on Monday 8 February at 19:50'], 'the page after a recording is tied');
  for (const who of ['learner', 'parent']) same(rec(page(A, who).html).line, 'Recording of the live lesson on Monday 8 February at 19:50', `what ${who} reads under the lesson's name`);
  expect(rec(page(B, 'learner').html).line === '', 'another lesson says it is a recording too');
  // one live lesson has one recording: tying another step to it moves the tie
  v = choose('staff', B, MON);
  same([sentTo(v), tied()], [`${link(B)}?did=tied`, { [B]: MON }], 'the tie moves to the other step');
  choose('tutor', A, SAT);
  same(tied(), { [A]: SAT, [B]: MON }, 'two recordings of two lessons');
  // and it can be taken off
  v = choose('tutor', A, '');
  same([sentTo(v), tied(), rec(page(A, 'tutor', ['get=did:untied']).html).said], [`${link(A)}?did=untied`, { [B]: MON }, 'This recording is no longer tied to a live lesson.'], 'a tie taken off');

  begin('a tie that is refused', school(withTwo));
  for (const [why, who, open, wish, more] of [
    ['a wrong code', 'tutor', A, MON, { code: 'wrong' }],
    ['a lesson that has not been given yet', 'tutor', A, 'caps-11-life-sciences-20270209-1800', {}],
    ['a lesson of another course', 'tutor', A, 'caps-11-mathematics-20270208-1800', {}],
    ['a made-up lesson', 'tutor', A, 'caps-11-life-sciences-<script>', {}],
    ['another step than the open one', 'tutor', A, MON, { step: 0 }],
    ['a quiz', 'tutor', QUIZ, MON, { code: '' }],
    ['the tutor of another course', 'tutor2', A, MON, { code: '' }],
    ['a learner', 'learner', A, MON, { code: '' }],
    ['a parent', 'parent', A, MON, { code: '' }],
  ]) {
    if (more.step === 0) more.step = B;
    v = choose(who, open, wish, more);
    same([sentTo(v), tied()], [`${link(open)}?did=eye`, {}], `${why}`);
  }
  expect(rec(page(A, 'tutor', ['get=did:eye']).html).said === 'That did not save. Please try again.', 'the line after a tie that did not save');
  expect(sentTo(page(A, 'tutor', [`post=sxp_rec_step:${A}`, `post=sxp_rec:${MON}`])) === `${link(A)}?did=eye`, 'a form without its code was saved');
  // an old tie stays among the choices; a tie that is not a lesson's name says nothing
  const olds = school(m => { withTwo(m); m.site.meta[A]._sxp_live_key = 'caps-11-life-sciences-20270105-1800'; m.site.meta[B]._sxp_live_key = '<b>x</b>'; });
  begin('an old tie and a broken one', olds);
  r = rec(page(A, 'tutor').html);
  same([r.options.length, r.options[6], r.line, rec(page(A, 'learner').html).line], [7, 'Tuesday 5 January at 18:00 (chosen)', 'Recording of the live lesson on Tuesday 5 January at 18:00', 'Recording of the live lesson on Tuesday 5 January at 18:00'], 'a tie older than 14 days');
  r = rec(page(B, 'tutor').html);
  same([r.line, r.options[0], r.options.length], ['', 'No live lesson', 6], 'a broken tie');
}

console.log(`the eye: ${stories} stories, ${visits} visits; errors`, JSON.stringify(errors, null, 1));
if (errors.length) process.exit(1);
