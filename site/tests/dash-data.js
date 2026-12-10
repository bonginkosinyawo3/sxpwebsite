// A site for the dashboard checks, made from the mock's own sample data (mock/data.js): the same learner, the same
// two courses with the same topics and steps, and the same progress. The live pages drawn from it can then be laid
// beside the mock's pages. What comes out is the stand-in's "db": the records WordPress and Tutor LMS would hold.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// The mock's data, read the way a browser would run the file.
function mockData() {
  const code = fs.readFileSync(path.join(__dirname, '..', '..', 'mock', 'data.js'), 'utf8');
  const store = { getItem: () => null, setItem() {}, removeItem() {} };
  const box = { localStorage: store, document: { dispatchEvent() {}, addEventListener() {} }, Event: function () {}, console };
  box.window = box;
  vm.runInNewContext(code + '\n;this.__SXP = SXP;', box);
  return box.__SXP;
}

const LEARNER = 21;   // the stand-in's learner, Thabo Nkosi
const key = (curric, grade, subject) => `${curric}-${grade}-${subject}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// One course with its topics and steps. `done` steps from the start are finished by the learner.
// Returns the course's number. `next` is the counter the records' numbers come from.
function addCourse(site, next, { curric, grade, subject, topics, status = 'publish', done = 0, enrolled = true, enrolment = 'completed' }) {
  const id = next.id++;
  site.posts[id] = { type: 'courses', status, title: `${curric} Grade ${grade} ${subject}`, link: `/courses/${key(curric, grade, subject)}/` };
  site.meta[id] = { _sxp_course_key: key(curric, grade, subject), _sxp_curric: curric, _sxp_grade: String(grade), _sxp_subject: subject };
  let n = 0;
  topics.forEach((topic, ti) => {
    const tid = next.id++;
    site.posts[tid] = { type: 'topics', status: topic.status || 'publish', title: topic.t, parent: id, order: ti + 1 };
    topic.steps.forEach((step, si) => {
      const sid = next.id++;
      site.posts[sid] = { type: step.kind, status: step.status || 'publish', title: step.title, parent: tid, order: si + 1, link: `/courses/${key(curric, grade, subject)}/step/${sid}/` };
      if ((topic.status || 'publish') === 'publish' && (step.status || 'publish') === 'publish' && n++ < done) {
        if (step.kind === 'lesson') (site.usermeta[LEARNER] = site.usermeta[LEARNER] || {})['_tutor_completed_lesson_id_' + sid] = '1';
        else site.handed_in.push(`${LEARNER}:${sid}`);
      }
    });
  });
  if (enrolled) site.posts[next.id++] = { type: 'tutor_enrolled', status: enrolment, title: 'Course Enrolled', parent: id, author: LEARNER };
  return id;
}

// The mock's topics for a subject, with each step's name and kind as Tutor LMS would hold it.
function mockTopics(SXP, subject) {
  return SXP.courses[subject].topics.map(t => ({
    t: t.t,
    steps: t.lessons.map(l => {
      if (typeof l === 'string') return { title: l, kind: 'lesson' };
      if (l.assess) return { title: SXP.assessments[l.assess].title, kind: SXP.assessments[l.assess].kind === 'quiz' ? 'tutor_quiz' : 'tutor_assignments' };
      return { title: l.t, kind: 'lesson' };
    }),
  }));
}

const empty = () => ({ posts: {}, meta: {}, options: {}, transients: {}, mail: [], http: [], cron: [], paid: [], usermeta: {}, handed_in: [] });

// The mock's learner on the live site: enrolled in the mock's courses, as far along as the mock says.
function siteFromMock() {
  const SXP = mockData(), L = SXP.learner, site = empty(), next = { id: 200 };
  const ids = {};
  L.subjects.forEach(s => { ids[s] = addCourse(site, next, { curric: L.curric, grade: L.grade, subject: s, topics: mockTopics(SXP, s), done: SXP.progress[s] || 0 }); });
  return { site, SXP, ids, next };
}

module.exports = { mockData, siteFromMock, addCourse, mockTopics, empty, LEARNER, key };
