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
  // as Course Set-Up writes them: the curriculum as the catalogue names it (caps, ieb)
  site.meta[id] = { _sxp_course_key: key(curric, grade, subject), _sxp_curric: curric.toLowerCase(), _sxp_grade: String(grade), _sxp_subject: subject };
  let n = 0;
  topics.forEach((topic, ti) => {
    const tid = next.id++;
    site.posts[tid] = { type: 'topics', status: topic.status || 'publish', title: topic.t, parent: id, order: ti + 1 };
    topic.steps.forEach((step, si) => {
      const sid = next.id++;
      site.posts[sid] = { type: step.kind, status: step.status || 'publish', title: step.title, parent: tid, order: si + 1, link: `/courses/${key(curric, grade, subject)}/step/${sid}/`, content: step.content || '' };
      // what a lesson holds, as Tutor LMS keeps it: the recording as one saved detail, the files as numbers of files in the media library
      if (step.video) (site.meta[sid] = site.meta[sid] || {})._video = step.video;
      if (step.files && step.files.length) (site.meta[sid] = site.meta[sid] || {})._tutor_attachments = step.files.map(f => {
        const fid = next.id++;
        site.posts[fid] = { type: 'attachment', status: 'inherit', title: f.name, url: `/wp-content/uploads/2027/01/${f.file}` };
        return fid;
      });
      if ((topic.status || 'publish') === 'publish' && (step.status || 'publish') === 'publish' && n++ < done) {
        if (step.kind === 'lesson') (site.usermeta[LEARNER] = site.usermeta[LEARNER] || {})['_tutor_completed_lesson_id_' + sid] = '1';
        else site.handed_in.push(`${LEARNER}:${sid}`);
      }
    });
  });
  if (enrolled) site.posts[next.id++] = { type: 'tutor_enrolled', status: enrolment, title: 'Course Enrolled', parent: id, author: LEARNER };
  return id;
}

// A lesson's text as the tutor's editor would save it, from the mock's own shape for text
// (a string is a paragraph, {h} a small heading, {ul} a list of a term and its meaning).
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const textHtml = list => list.map(x => typeof x === 'string' ? `<p>${esc(x)}</p>` : x.h ? `<h3>${esc(x.h)}</h3>` : `<ul>${x.ul.map(i => `<li><b>${esc(i[0])}</b> ${esc(i[1])}</li>`).join('')}</ul>`).join('');
const slug = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const RECORDING = { source: 'youtube', source_youtube: 'https://www.youtube.com/watch?v=SxpLesson01', runtime: { hours: '01', minutes: '28', seconds: '00' } };
// A file of the mock's as a file in the media library. A link (the mock's "LINK" rows) is not a file and is left out.
const mockFiles = list => list.filter(f => f.t !== 'LINK').map(f => ({ name: f.n, file: f.src ? path.basename(f.src) : `${slug(f.n)}.${f.t.toLowerCase()}` }));

// The mock's topics for a subject, with each step's name, kind and content as Tutor LMS would hold it.
// A plain name is the mock's usual lesson: a recording, a few words and its files (mock/partials/dash-scripts.html, step()).
function mockTopics(SXP, subject) {
  return SXP.courses[subject].topics.map(t => ({
    t: t.t,
    steps: t.lessons.map(l => {
      if (typeof l === 'string') return { title: l, kind: 'lesson', video: RECORDING,
        content: textHtml([{ h: 'About This Lesson' }, 'Work through the recording, then try the practice questions in the worksheet. Bring any questions to the next live lesson, or post them in the course Q&A.']),
        files: mockFiles([{ t: 'PDF', n: 'Lesson notes: ' + l }, { t: 'PDF', n: 'Worksheet with memo' }]) };
      if (l.assess) return { title: SXP.assessments[l.assess].title, kind: SXP.assessments[l.assess].kind === 'quiz' ? 'tutor_quiz' : 'tutor_assignments' };
      if (l.file) return { title: l.t, kind: 'lesson', files: [{ name: l.t, file: path.basename(l.file) }] };
      return { title: l.t, kind: 'lesson',
        video: l.parts.some(p => p.video) ? RECORDING : null,
        content: textHtml(l.parts.filter(p => p.text).flatMap(p => p.text)),
        files: mockFiles(l.parts.filter(p => p.files).flatMap(p => p.files)) };
    }),
  }));
}

// The learner has seen the dashboard tour, so that Home does not start it by itself on the pages the checks look at.
// The tour's own checks take the note away (FIRST_VISIT).
const empty = () => ({ posts: {}, meta: {}, options: {}, transients: {}, mail: [], http: [], cron: [], paid: [], usermeta: { [LEARNER]: { sxp_tour_seen: '1800000000' } }, handed_in: [] });
const FIRST_VISIT = site => { delete site.usermeta[LEARNER].sxp_tour_seen; return site; };

// The mock's learner on the live site: enrolled in the mock's courses, as far along as the mock says.
function siteFromMock() {
  const SXP = mockData(), L = SXP.learner, site = empty(), next = { id: 200 };
  const ids = {};
  L.subjects.forEach(s => { ids[s] = addCourse(site, next, { curric: L.curric, grade: L.grade, subject: s, topics: mockTopics(SXP, s), done: SXP.progress[s] || 0 }); });
  site.options.sxp_timetable = { slots: mockSlots(SXP), first: '', last: '', breaks: [] };
  addNews(site, next, SXP);
  return { site, SXP, ids, next };
}

// A moment the mock writes as a date on the visitor's own clock, as seconds: the same clock time in South Africa.
const sast = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) / 1000 - 7200;
// One announcement as staff post it under Registrations, Announcements. `at` is seconds; `forWhom` a key such as
// 'all', 'set:caps-11' or 'course:caps-11-mathematics'. Returns its number.
function addAnnouncement(site, next, { title, text = [], at, forWhom = 'all', important = false, button = '', words = '', address = '', status = 'publish' }) {
  const id = next.id++;
  site.posts[id] = { type: 'sxp_announcement', status, title, at };
  site.meta[id] = { _sxp_text: text.join('\n'), _sxp_for: forWhom, _sxp_important: important ? '1' : '', _sxp_button: button, _sxp_button_words: words, _sxp_button_address: address };
  return id;
}
// The mock's announcements as staff would post them: the ones a learner reads (the one for parents alone is left
// out), oldest first, so the newest carries the highest number. Posted from WP Admin, so each is from the
// ScienceXperts team, and the mock's files are left out (the comparisons change the mock's page to match: NEWS_AS_BUILT).
// The mock counts the ones it does not mark "read" as new: here the learner last opened the Announcements page
// just after the newest of those was posted.
function addNews(site, next, SXP) {
  const L = SXP.learner, mine = SXP.announcements.filter(a => a.to.includes('learner')).sort((a, b) => a.at - b.at);
  mine.forEach(a => addAnnouncement(site, next, { title: a.title, text: a.body, at: sast(a.at), forWhom: a.subject ? `course:${key(L.curric, L.grade, a.subject)}` : 'all', important: !!a.important, button: a.link ? 'course' : '' }));
  const read = mine.filter(a => a.read).map(a => sast(a.at));
  (site.usermeta[LEARNER] = site.usermeta[LEARNER] || {}).sxp_announcements_seen = read.length ? Math.max(...read) + 60 : 0;
}
// What the comparisons add to the mock's data.js so that its announcements are the ones the live site can post today.
const NEWS_AS_BUILT = ";SXP.announcements.forEach(function(a){a.by='admin';delete a.files;});";

// The mock's weekly timetable as staff would save it under Registrations, Timetable: every subject of the mock
// learner's grade, each lesson under its course's key, the day numbered Monday 1 to Sunday 7, and a made-up Teams link.
const TEAMS = n => `https://teams.microsoft.com/l/meetup-join/19%3ameeting_sxp${n}%40thread.v2/0?context=%7b%22Tid%22%3a%22sxp%22%7d`;
function mockSlots(SXP) {
  const L = SXP.learner;
  return SXP.timetable.map((s, n) => ({ course: key(L.curric, L.grade, s.subject), day: s.day === 0 ? 7 : s.day, join: s.join || '', start: s.start, end: s.end, link: TEAMS(n + 1) }));
}

// A made-up photo for the profile picture, drawn with PHP's own image library: 900 by 600, a soft blue to green
// background with a warm circle in the middle, so the square cut from its middle holds the whole circle.
// Written once to the path given, which is returned.
function PHOTO(file) {
  if (!require('fs').existsSync(file)) {
    require('child_process').spawnSync('php', ['-r', `$i=imagecreatetruecolor(900,600); for($x=0;$x<900;$x++){ $c=imagecolorallocate($i,200-intdiv($x,12),220,240-intdiv($x,9)); imageline($i,$x,0,$x,599,$c); } imagefilledellipse($i,450,300,330,330,imagecolorallocate($i,232,160,96)); imagefilledellipse($i,450,250,150,150,imagecolorallocate($i,250,214,170)); imagejpeg($i,'${file}',90);`]);
  }
  return file;
}

module.exports = { mockData, siteFromMock, addCourse, addAnnouncement, sast, NEWS_AS_BUILT, FIRST_VISIT, mockTopics, mockSlots, TEAMS, empty, LEARNER, key, textHtml, RECORDING, PHOTO };
