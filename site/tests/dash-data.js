// A site for the dashboard checks, made from the mock's own sample data (mock/data.js): the same learner, the same
// two courses with the same topics and steps, and the same progress. The live pages drawn from it can then be laid
// beside the mock's pages. What comes out is the stand-in's "db": the records WordPress and Tutor LMS would hold.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// The mock's data, read the way a browser would run the file. `extra`: lines a comparison adds after it, as it adds them to the mock's page.
function mockData(extra = '') {
  const code = fs.readFileSync(path.join(__dirname, '..', '..', 'mock', 'data.js'), 'utf8') + '\n;' + extra;
  const store = { getItem: () => null, setItem() {}, removeItem() {} };
  const box = { localStorage: store, document: { dispatchEvent() {}, addEventListener() {} }, Event: function () {}, console };
  box.window = box;
  vm.runInNewContext(code + '\n;this.__SXP = SXP;', box);
  return box.__SXP;
}

const LEARNER = 21;   // the stand-in's learner, Thabo Nkosi
const PARENT = 41;    // the stand-in's parent, Nomsa Nkosi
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
      // a quiz's questions, and an assignment's options as the course builder saves them: its total mark and the time
      // the learner has, counted from when it was published (7 days, so that it is due at `due`)
      if (step.kind === 'tutor_quiz') site.quiz_questions[sid] = step.questions == null ? (step.paper ? step.paper.length : 5) : step.questions;
      // A quiz's questions with their answers, as Tutor LMS's quiz builder saves them (`paper`: each q, options, answer
      // (the right one's place), why, and, to try the kinds our page cannot show: type, format, more, mark, right (the
      // places of several right answers)). Numbers: the question's from the quiz's, the answer's from the question's.
      // `time`: a time limit in minutes.
      if (step.kind === 'tutor_quiz' && step.paper) {
        site.quiz_paper[sid] = step.paper.map((q, qi) => {
          const qid = sid * 100 + qi + 1;
          return { question_id: qid, question_title: q.q, question_description: q.more || '', answer_explanation: q.why ? `<p>${esc(q.why)}</p>` : '', question_type: q.type || 'single_choice', question_settings: q.settings === undefined ? '' : q.settings, question_mark: q.mark == null ? '1.00' : Number(q.mark).toFixed(2),
            answers: q.options.map((o, oi) => ({ answer_id: qid * 10 + oi + 1, answer_title: o, is_correct: (q.right ? q.right.includes(oi) : oi === q.answer) ? '1' : '0', answer_view_format: q.format || 'text' })) };
        });
        // `allowed`: the tutor switched on the quiz's limit on attempts and set it to this many ('any' is a limit of 0: no limit)
        (site.meta[sid] = site.meta[sid] || {}).tutor_quiz_option = { time_limit: { time_value: step.time || 0, time_type: 'minutes' }, attempts_allowed: step.allowed === 'any' ? 0 : step.allowed || 10, ...(step.allowed ? { limit_attempts_allowed: '1' } : {}), passing_grade: 80, max_questions_for_answer: 10, questions_order: 'rand' };
      }
      // An assignment's question paper and anything else attached: files in the media library.
      if (step.kind === 'tutor_assignments' && step.paperFiles && step.paperFiles.length) (site.meta[sid] = site.meta[sid] || {})._tutor_assignment_attachments = step.paperFiles.map(f => {
        const fid = next.id++;
        site.posts[fid] = { type: 'attachment', status: 'inherit', title: f.name, url: `/wp-content/uploads/2027/01/${f.file}` };
        return fid;
      });
      if (step.kind === 'tutor_assignments') {
        (site.meta[sid] = site.meta[sid] || {}).assignment_option = { total_mark: step.marks == null ? 10 : step.marks, pass_mark: 0, time_duration: step.due ? { value: '7', time: 'days' } : { value: '0', time: 'weeks' }, deadline_from_start: '0' };
        if (step.due) site.posts[sid].date_gmt = gmt(step.due - 7 * 86400);
      }
      const within = (topic.status || 'publish') === 'publish' && (step.status || 'publish') === 'publish' && n++ < done;
      if (step.kind === 'lesson') {
        if (within) (site.usermeta[LEARNER] = site.usermeta[LEARNER] || {})['_tutor_completed_lesson_id_' + sid] = '1';
        return;
      }
      // A quiz or an assignment the learner handed in: each try as Tutor LMS keeps it. `sent` (one try) or `tries`
      // (several) say when and with what mark; a step among the first `done` with neither was handed in once, in full marks.
      const tries = step.tries || (step.sent === false ? [] : step.sent ? [step.sent] : within ? [{}] : []);
      tries.forEach((t, k) => {
        const at = t.at || sast(new Date(2027, 0, 15, 10, k));
        if (step.kind === 'tutor_quiz') {
          const total = t.total == null ? site.quiz_questions[sid] : t.total;
          const attempt = site.attempts.length + 1;
          site.attempts.push({ attempt_id: attempt, course_id: id, quiz_id: sid, user_id: LEARNER, total_questions: site.quiz_questions[sid],
            attempt_status: t.status || 'attempt_ended', attempt_ended_at: t.status === 'attempt_started' ? null : local(at),
            earned_marks: (t.earned == null ? total : t.earned).toFixed(2), total_marks: Number(total).toFixed(2) });
          // what was picked in it (`picks`: for each question the place of the answer picked), as Tutor LMS's marking writes it
          if (site.quiz_paper[sid] && t.picks) site.quiz_paper[sid].forEach((q, qi) => {
            const a = q.answers[t.picks[qi]];
            if (a) site.attempt_answers.push({ attempt_answer_id: site.attempt_answers.length + 1, user_id: LEARNER, quiz_id: sid, question_id: q.question_id, quiz_attempt_id: attempt, given_answer: String(a.answer_id), question_mark: q.question_mark, achieved_mark: a.is_correct === '1' ? q.question_mark : '0.00', is_correct: a.is_correct });
          });
        } else {
          // `files`: the names of the files handed in on our own page, as the plugin keeps them with the note (the locked
          // files themselves are not made here). `feedback`: the tutor's words, as paragraphs.
          const meta = t.mark == null ? {} : { assignment_mark: String(t.mark), evaluate_time: t.markedAt ? local(t.markedAt) : '' };
          if (t.files) meta.sxp_work_files = t.files.map((f, fi) => { const ext = f.split('.').pop().toLowerCase(); return { file: kept(`${sid}-${k}-${fi}`), type: KINDS[ext] || '', ext, name: f }; });
          if (t.feedback) meta.instructor_note = textHtml(t.feedback);
          if (t.marked && t.mark != null) meta.sxp_marked_files = t.marked.map((f, fi) => { const ext = f.split('.').pop().toLowerCase(); return { file: kept(`${sid}-${k}-m${fi}`), type: KINDS[ext] || '', ext, name: f }; });
          site.submissions.push({ comment_ID: site.submissions.length + 1, comment_post_ID: sid, user_id: LEARNER, comment_type: 'tutor_assignment', comment_approved: t.approved || 'submitted',
            comment_date_gmt: gmt(at), meta });
        }
      });
    });
  });
  if (enrolled) site.posts[next.id++] = { type: 'tutor_enrolled', status: enrolment, title: 'Course Enrolled', parent: id, author: LEARNER };
  return id;
}

// A made-up name of the shape a locked file has, and the kinds of file a learner may hand in.
const kept = seed => require('crypto').createHash('md5').update(String(seed)).digest('hex') + '.bin';
const KINDS = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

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
      if (l.assess) return mockAssessment(SXP.assessments[l.assess]);
      if (l.file) return { title: l.t, kind: 'lesson', files: [{ name: l.t, file: path.basename(l.file) }] };
      return { title: l.t, kind: 'lesson',
        video: l.parts.some(p => p.video) ? RECORDING : null,
        content: textHtml(l.parts.filter(p => p.text).flatMap(p => p.text)),
        files: mockFiles(l.parts.filter(p => p.files).flatMap(p => p.files)) };
    }),
  }));
}

// A quiz or an assignment of the mock's as Tutor LMS would hold it: a quiz's questions, an assignment's due date and
// total mark, and, when the mock's learner handed it in before the mock's moment (its `done`), when and with what mark.
function mockAssessment(a) {
  const quiz = a.kind === 'quiz', at = ms => sast(new Date(ms));
  const step = { title: a.title, kind: quiz ? 'tutor_quiz' : 'tutor_assignments', content: textHtml(a.about || []) };
  // The mock's questions are ones our own page can show, so the quiz is saved with its questions and answers.
  if (quiz) Object.assign(step, { questions: a.questions.length, paper: a.questions, allowed: a.tries || 0 });
  else Object.assign(step, { due: sast(a.due), marks: a.marks, paperFiles: a.paper ? mockFiles([a.paper]) : [] });
  step.sent = !a.done ? false : quiz
    ? { at: at(a.done.at), earned: a.questions.filter((q, n) => a.done.picks[n] === q.answer).length, total: a.questions.length, picks: a.done.picks }
    : { at: at(a.done.at), mark: a.done.mark, markedAt: a.done.markedAt ? at(a.done.markedAt) : null, files: a.done.files, feedback: a.done.feedback, marked: a.done.marked };
  return step;
}

// The learner has seen the dashboard tour, so that Home does not start it by itself on the pages the checks look at.
// The tour's own checks take the note away (FIRST_VISIT).
const empty = () => ({ posts: {}, meta: {}, options: { gmt_offset: 2 }, transients: {}, mail: [], http: [], cron: [], paid: [], usermeta: { [LEARNER]: { sxp_tour_seen: '1800000000' } }, attempts: [], submissions: [], quiz_questions: {}, quiz_paper: {}, attempt_answers: [] });
const FIRST_VISIT = site => { delete site.usermeta[LEARNER].sxp_tour_seen; return site; };

// The mock's learner on the live site: enrolled in the mock's courses, as far along as the mock says.
function siteFromMock(extra = '') {
  const SXP = mockData(extra), L = SXP.learner, site = empty(), next = { id: 200 };
  const ids = {};
  L.subjects.forEach(s => { ids[s] = addCourse(site, next, { curric: L.curric, grade: L.grade, subject: s, topics: mockTopics(SXP, s), done: SXP.progress[s] || 0 }); });
  site.options.sxp_timetable = { slots: mockSlots(SXP), first: '', last: '', breaks: [] };
  addNews(site, next, SXP);
  return { site, SXP, ids, next };
}

// A moment the mock writes as a date on the visitor's own clock, as seconds: the same clock time in South Africa.
const sast = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) / 1000 - 7200;
// A moment in seconds written as WordPress keeps a date in GMT, and as Tutor LMS writes one on the site's own clock (South Africa).
const gmt = sec => new Date(sec * 1000).toISOString().slice(0, 19).replace('T', ' ');
const local = sec => gmt(sec + 7200);
// One announcement as staff post it under Registrations, Announcements. `at` is seconds; `forWhom` a key such as
// 'all', 'set:caps-11' or 'course:caps-11-mathematics'. `files`: [{name, file}], each a new file in the media library.
// Returns its number.
function addAnnouncement(site, next, { title, text = [], at, forWhom = 'all', important = false, button = '', words = '', address = '', status = 'publish', files = [], to }) {
  const id = next.id++;
  site.posts[id] = { type: 'sxp_announcement', status, title, at };
  site.meta[id] = { _sxp_text: text.join('\n'), _sxp_for: forWhom, _sxp_important: important ? '1' : '', _sxp_button: button, _sxp_button_words: words, _sxp_button_address: address };
  if (to) site.meta[id]._sxp_to = to;   // Send To: 'both', 'learners' or 'parents'; none, as saved before Send To, is learners only
  if (files.length) site.meta[id]._sxp_files = files.map(f => {
    const fid = next.id++;
    site.posts[fid] = { type: 'attachment', status: 'inherit', title: f.name, url: `/wp-content/uploads/2027/01/${f.file}` };
    return fid;
  });
  return id;
}
// The mock's announcements as staff would post them: the ones a learner reads (the one for parents alone is left
// out), oldest first, so the newest carries the highest number. Posted from WP Admin, so each is from the
// ScienceXperts team (the comparisons change the mock's page to match: NEWS_AS_BUILT). Their files are files in the media library.
// The mock counts the ones it does not mark "read" as new: here the learner last opened the Announcements page
// just after the newest of those was posted.
// Send To as the mock's sample has it: learners and parents, learners only, or parents only.
const sendTo = a => a.to.includes('learner') ? (a.to.includes('parent') ? 'both' : 'learners') : 'parents';
const mockNews = (site, next, SXP, a) => addAnnouncement(site, next, { title: a.title, text: a.body, at: sast(a.at), forWhom: a.subject ? `course:${key(SXP.learner.curric, SXP.learner.grade, a.subject)}` : 'all', important: !!a.important, button: a.link ? 'course' : '', files: mockFiles(a.files || []), to: sendTo(a) });
function addNews(site, next, SXP) {
  const mine = SXP.announcements.filter(a => a.to.includes('learner')).sort((a, b) => a.at - b.at);
  mine.forEach(a => mockNews(site, next, SXP, a));
  const read = mine.filter(a => a.read).map(a => sast(a.at));
  (site.usermeta[LEARNER] = site.usermeta[LEARNER] || {}).sxp_announcements_seen = read.length ? Math.max(...read) + 60 : 0;
}
// The mock's announcements for parents only (the learner's are in every site from the mock already), and the mock's
// parent: Nomsa's account linked to Thabo, having seen the ones the mock marks as read.
function addParentNews(site, next, SXP) {
  SXP.announcements.filter(a => !a.to.includes('learner')).sort((a, b) => a.at - b.at).forEach(a => mockNews(site, next, SXP, a));
  const read = SXP.announcements.filter(a => a.to.includes('parent') && a.read).map(a => sast(a.at));
  site.usermeta[PARENT] = Object.assign(site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER, sxp_announcements_seen: read.length ? Math.max(...read) + 60 : 0 });
}
// The mock's sample subscription (mock/data.js, SXP.billing and SXP.account) as the live site keeps it: the
// registration with its fee confirmed, the subscription for the mock's learner, held by the mock's parent (or by
// the learner, with `holder`), the card, January's payment, and February's as `pay` says: 'failed' (the mock as it
// opens), 'pending' or 'paid'. `cancelled`: the moment it was cancelled. `extra`: once-off payments for a bigger
// package, [{ what, amount, at }]. Returns the subscription's number.
function addSubscription(site, next, SXP, { pay = 'failed', cancelled = '', holder = PARENT, subjects, price, extra = [], card = SXP.billing.card } = {}) {
  const L = SXP.learner, B = SXP.billing, two = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  // `as`: the record's own number. January's payment is number 147, the number the mock's receipts carry.
  const record = (type, title, fields, as) => { const id = as || next.id++; site.posts[id] = { type, status: 'private', title }; site.meta[id] = Object.fromEntries(Object.entries(fields).map(([k, v]) => ['_sxp_' + k, String(v)])); return id; };
  const list = subjects || L.subjects, amount = price || B.due.amount, fee = B.history.find(h => h.what === 'Registration fee');
  const registration = record('sxp_registration', L.name, { learner_first: L.first, learner_last: L.name.split(' ').slice(1).join(' '), learner_email: 'thabo@example.com', parent_name: SXP.parent.name, parent_email: SXP.parent.email, year: '2027', status: 'confirmed', method: 'eft', paid_at: `${ymd(fee.date)} 10:00`, amount: fee.amount, code: 'SXP-1042' });
  const due = ymd(B.due.date), next_day = ymd(B.next), unpaid = pay !== 'paid';
  const sub = record('sxp_sub', L.name, { state: 'running', order: '', registration, learner: LEARNER, holder, year: '2027', curric: L.curric.toLowerCase(), grade: L.grade, subjects: list.join('|'), price: amount,
    day: B.day, next: unpaid ? due : next_day, paid_until: unpaid ? ymd(new Date(B.due.date.getTime() - 864e5)) : ymd(B.periodEnd), paid_level: B.due.amount, cancelled, ended: '',
    auth: 'locked-card-code', card_brand: card.brand.toLowerCase(), card_last4: card.last4, card_exp: '2028-09', card_email: SXP.parent.email, billed: due, warned: unpaid ? due : '', closed_told: '' });
  const name = `${card.brand} ending ${card.last4}`;
  const payment = (fields, as) => record('sxp_payment', fields.what, { sub, order: '', kind: 'month', period: '', status: 'paid', tried: '', open: '', reference: '', tries: '1', last_try: '', change: '', resume: '', refunded: '', extra: '', applied: '1', watch: '0', card: name, ...fields }, as);
  B.history.filter(h => h !== fee).slice().reverse().forEach(h => payment({ what: h.what, period: ymd(h.date), due: ymd(h.date), paid_at: `${ymd(h.date)} 06:00`, cents: 100 * h.amount }, 147));
  extra.forEach(x => payment({ kind: 'change', what: x.what, due: x.at, paid_at: `${x.at} 12:00`, cents: 100 * x.amount, change: list.join('|') }));
  payment({ what: B.due.what, period: due, due, cents: 100 * amount, status: pay, paid_at: pay === 'paid' ? `${due} 06:00` : '', card: pay === 'paid' ? name : '', applied: pay === 'paid' ? '1' : '0', open: pay === 'pending' ? 'sxp-pay-0-a1' : '' });
  return sub;
}
// One resource as staff add it under Registrations, Resources: its course's key, its group ('papers', 'worksheets',
// 'notes'), the name learners see, and its file as a file in the media library (`file` is the file's name; `media`
// an existing file's number instead). `at` is seconds. Returns the resource's number.
function addResource(site, next, { course, group, name, file, media, at = 0, order = 0, status = 'publish', author }) {
  let fid = media;
  if (fid == null && file != null) {
    fid = next.id++;
    site.posts[fid] = { type: 'attachment', status: 'inherit', title: name, url: `/wp-content/uploads/2027/01/${file}` };
    if (author) site.posts[fid].author = author;
  }
  const id = next.id++;
  site.posts[id] = { type: 'sxp_resource', status, title: name, at, order };
  if (author) site.posts[id].author = author;   // who added it: an account's number (none: added before people were kept)
  site.meta[id] = { _sxp_course: course, _sxp_group: group, _sxp_file: fid == null ? '' : fid };
  return id;
}
// The mock's resources (SXP.resources) as staff would add them, for the mock's learner's courses, in the mock's order.
const GROUPS = { 'Past Papers': 'papers', 'Worksheets': 'worksheets', 'Notes And Guides': 'notes' };
function addMockResources({ site, SXP, next }) {
  const L = SXP.learner;
  let at = sast(new Date(2027, 0, 4, 9, 0));
  L.subjects.forEach(s => (SXP.resources[s] || []).forEach(g => mockFiles(g.files).forEach(f => {
    addResource(site, next, { course: key(L.curric, L.grade, s), group: GROUPS[g.g], name: f.name, file: f.file, at: at += 60 });
  })));
  return site;
}
// What the Resources comparisons add to the mock's data.js: Life Sciences cut to one group of one file, and no files at all.
const RES_SOME = ";SXP.resources['Life Sciences']=[{g:'Worksheets',files:[{t:'PDF',n:'Body plans practice questions',src:'files/body-plans-practice-questions.pdf'}]}];";
const RES_NONE = ';SXP.resources={};';
// What the Assessments comparisons add to the mock's data.js (and so to the live site made from it): four more handed in,
// so that six show and one waits behind Show Earlier Assessments, and two more to do, one past its due date and one due today.
const ASSESS_MORE = `;(function(){
  var add=function(subject,topic,id,a){ SXP.assessments[id]=Object.assign({subject:subject,topic:topic,about:[]},a);
    SXP.courses[subject].topics.filter(function(t){ return t.t===topic; })[0].lessons.push({assess:id}); };
  var q=function(n){ var list=[]; for(var i=0;i<n;i++) list.push({q:'Question '+(i+1),options:['A','B','C','D'],answer:0,why:''}); return list; };
  add('Mathematics','Euclidean geometry','x-q1',{kind:'quiz',title:'Circle theorems quiz',questions:q(4),done:{at:new Date(2027,0,12,18,20).getTime(),picks:[0,0,1,0]}});
  add('Mathematics','Euclidean geometry','x-a2',{kind:'assignment',title:'Proofs practice hand-in',due:new Date(2027,1,8,18,0),marks:30});
  add('Mathematics','Finance, growth and decay','x-q2',{kind:'quiz',title:'Growth and decay quiz',questions:q(6),done:{at:new Date(2027,0,8,9,5).getTime(),picks:[0,0,0,0,0,0]}});
  add('Life Sciences','Biodiversity of plants','x-q3',{kind:'quiz',title:'Plant groups quiz',questions:q(5),done:{at:new Date(2027,0,5,16,0).getTime(),picks:[0,1,0,0,0]}});
  add('Life Sciences','Photosynthesis','x-a1',{kind:'assignment',title:'Starch test write-up',due:new Date(2027,0,20,18,0),marks:20,done:{at:new Date(2027,0,19,20,15).getTime(),files:['Starch test.pdf'],mark:17,markedAt:new Date(2027,0,25,10,0).getTime()}});
  add('Life Sciences','Photosynthesis','x-a3',{kind:'assignment',title:'Rate of photosynthesis graph',due:new Date(2027,1,9,18,0),marks:15});
})();`;
// No quizzes or assignments at all; every one handed in; none handed in.
const ASSESS_NONE = ";Object.keys(SXP.courses).forEach(function(s){ SXP.courses[s].topics.forEach(function(t){ t.lessons=t.lessons.filter(function(l){ return !l.assess; }); }); });";
const ASSESS_ALL_SENT = ";SXP.assessments['ls-q1'].done={at:new Date(2027,1,9,11,48).getTime(),picks:[0,1,2,3,0]};SXP.assessments['ls-a1'].done={at:new Date(2027,1,8,21,3).getTime(),files:['Body plans.pdf']};";
const ASSESS_NONE_SENT = ";Object.keys(SXP.assessments).forEach(function(id){ delete SXP.assessments[id].done; });";

// What the comparisons add to the mock's data.js so that its announcements are the ones the live site can post today.
const NEWS_AS_BUILT = ";SXP.announcements.forEach(function(a){a.by='admin';});";

// The mock's weekly timetable as staff would save it under Registrations, Timetable: every subject of the mock
// learner's grade, each lesson under its course's key, the day numbered Monday 1 to Sunday 7, and a made-up Teams link.
const TEAMS = n => `https://teams.microsoft.com/l/meetup-join/19%3ameeting_sxp${n}%40thread.v2/0?context=%7b%22Tid%22%3a%22sxp%22%7d`;
// The mock's sample class plans on the live site, as the Class Plans form saves them: one record for each live lesson
// of the mock's timetable over `days` days from `from` (a Date), posted by `by` (an account's number, or subject =>
// number). A material the mock has a sample file for is that file in the media library; any other is a made-up
// address of its kind; a link is left out, since the form takes files only (MATERIALS_AS_BUILT does the same on the mock).
// Returns the records' numbers, by the lesson's name (caps-11-life-sciences-20270209-1800).
const MATERIALS_AS_BUILT = "SXP.timetable.forEach(function(s){ if(s.plan&&s.plan.materials) s.plan.materials=s.plan.materials.filter(function(m){ return m.t!=='LINK'; }); });";
function addMockPlans({ site, SXP, next, ids }, { from = new Date(2027, 1, 8), days = 16, by = 31 } = {}) {
  const L = SXP.learner, two = n => String(n).padStart(2, '0'), made = {};
  for (let i = 0; i < days; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    SXP.timetable.filter(s => s.plan && ids[s.subject] && s.day === d.getDay()).forEach(s => {
      const id = next.id++, name = `${key(L.curric, L.grade, s.subject)}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${s.start.replace(':', '')}`;
      site.posts[id] = { type: 'sxp_class_plan', status: 'publish', title: s.plan.topic, author: typeof by === 'object' ? by[s.subject] : by };
      const files = (s.plan.materials || []).filter(m => m.t !== 'LINK').map(m => {
        const fid = next.id++, end = { PDF: 'pdf', DOC: 'docx', PPT: 'pptx', XLS: 'xlsx', JPG: 'jpg', PNG: 'png' }[m.t] || 'pdf';
        site.posts[fid] = { type: 'attachment', status: 'inherit', title: m.n, parent: id, url: m.src ? `/wp-content/uploads/2027/01/${m.src.split('/').pop()}` : `/wp-content/uploads/2027/02/${m.n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${fid}.${end}` };
        return fid;
      });
      site.meta[id] = { _sxp_plan_key: name, _sxp_plan: { about: s.plan.about || '', outline: s.plan.outline || [], prep: s.plan.prep || '', files } };
      made[name] = id;
    });
  }
  return made;
}

// The mock's tutor applications that reached the demo video (SXP.applications), as the live site keeps them: each a
// shortlisted application with its video, its review and its outcome. `advisor` and `director` are the accounts
// that reviewed and decided.
const VIDEO_KEPT = JSON.stringify({ dir: 'ab'.repeat(16), pieces: 1, piece: 1024, size: 2048, ext: 'mp4', type: 'video/mp4' });
function addMockApplications({ site, SXP }, { advisor = 51, director = 1 } = {}) {
  const OUT = { 'Approved': 'approved', 'Not Approved': 'not_approved', 'Resubmit Video': 'resubmit' };
  SXP.applications.forEach(a => {
    site.posts[a.id] = { type: 'sxp_application', status: 'private', title: a.name, at: sast(a.applied) };
    const m = { job: 'x', job_title: a.position, full_name: a.name, personal_email: `${a.name.split(' ')[0].toLowerCase()}@example.com`, year: '2027', status: 'shortlisted', shortlisted_at: String(sast(a.shortlisted)) };
    if (a.video) { m.video = VIDEO_KEPT; m.video_at = String(sast(a.video)); }
    if (a.review) m.review = JSON.stringify({ ratings: a.review.ratings, notes: a.review.notes, rec: a.review.rec, comment: a.review.comment, at: sast(a.review.at), by: advisor, name: a.review.by });
    if (a.outcome) { m.outcome = OUT[a.outcome.what]; m.outcome_at = String(sast(a.outcome.at)); m.outcome_by = String(director); }
    site.meta[a.id] = Object.fromEntries(Object.entries(m).map(([k, v]) => ['_sxp_' + k, v]));
  });
}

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

// The mock's office (mock/data.js, SXP.office) as the live site keeps it, for the Payments page: the proofs as
// registrations, the families that are behind as subscriptions whose payment failed, the latest payments, and the
// refunds. The learners' and parents' accounts are made here, numbered from 400. `by` maps the mock's office people
// (SXP.office.people) to accounts on the site; `now` is the mock's moment, in milliseconds.
function addMockOffice({ site, SXP }, { by = {}, now }) {
  const O = SXP.office, SUBJECTS = ['Life Sciences', 'Mathematics', 'Physical Sciences', 'Accounting'];
  let uid = 400, pid = 3000;
  site.users = site.users || {};
  const people = {}, subs = {}, keys = {};
  const acct = (name, roles) => { if (people[name]) return people[name]; const id = uid++, login = name.toLowerCase().replace(/[^a-z]+/g, '.'); site.users[id] = { user_login: `${login}@example.com`, user_email: `${login}@example.com`, display_name: name, first_name: name.split(' ')[0], last_name: name.split(' ').slice(1).join(' '), roles, registered: '2026-12-01 08:00:00' }; return people[name] = id; };
  const rec = (id, type, title, fields, at) => { site.posts[id] = { type, status: 'private', title, ...(at ? { at } : {}) }; site.meta[id] = Object.fromEntries(Object.entries(fields).map(([k, v]) => ['_sxp_' + k, String(v)])); return id; };
  const sec = ms => sast(new Date(ms)), written = ms => local(sec(ms)).slice(0, 16), dayOf = ms => written(ms).slice(0, 10);
  const month = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const names = full => ({ learner_first: full.split(' ')[0], learner_last: full.split(' ').slice(1).join(' ') });
  for (const p of O.proofs) {
    const pdf = p.file === 'pdf', look = { flag: pdf ? 'fine' : 'eye', kind: pdf ? 'pdf' : 'picture', found: pdf ? ['amount', 'account', 'reference'] : [], missing: [], fee: 'R' + O.regFee, code: p.ref, n: 1 };
    rec(p.id, 'sxp_registration', p.learner, { status: 'proof_uploaded', ...names(p.learner), learner_email: '', parent_name: p.parent, parent_email: '', year: p.year, method: 'eft', code: p.ref, proof_url: '', proof_at: sec(p.at), proof_file: JSON.stringify([{ file: kept('proof' + p.id), ext: p.file, type: KINDS[p.file] }]), proof_check: JSON.stringify(look), proof_flag: look.flag, confirm_told: '', amount: '', paid_at: '' }, sec(p.at));
  }
  const subOf = (learner, parent, pack, price, next) => {
    if (subs[learner]) return subs[learner];
    const m = /^(\w+) (\d)/.exec(pack), l = acct(learner, ['subscriber']), h = parent ? acct(parent, ['sxp_parent']) : l;
    return subs[learner] = rec(pid++, 'sxp_sub', learner, { state: 'running', learner: l, holder: h, year: '2027', curric: m[1].toLowerCase(), grade: '11', subjects: SUBJECTS.slice(0, +m[2]).join('|'), price, day: +next.slice(8), next, paid_until: '', cancelled: '', ended: '', stopped: '', auth: 'locked-card-code' });
  };
  for (const b of O.behind) {
    const due = dayOf(b.failed), fee = now >= b.failed + 86400000 ? O.lateFee : 0, last = b.tried.length ? b.tried[b.tried.length - 1] : b.failed;
    rec(pid++, 'sxp_payment', b.learner, { sub: subOf(b.learner, b.parent, b.pack, b.amount, due), kind: 'month', what: month(due), period: due, cents: 100 * (b.amount + fee), fee: fee ? 100 * fee : '', status: 'failed', due, tries: 1 + b.tried.length, last_try: sec(last), open: '', tried: '', applied: '', watch: '' });
  }
  for (const p of O.payments.filter(x => ['paid', 'refund', 'refunded'].includes(x.state))) {
    if (p.what === 'Registration fee') {
      const id = rec(pid++, 'sxp_registration', p.learner, { status: 'paid', ...names(p.learner), learner_email: '', parent_name: '', parent_email: '', year: '2027', method: 'card', code: '', proof_url: '', proof_file: '', proof_at: '', confirm_told: '', amount: 100 * p.amount, paid_at: new Date(1000 * sec(p.at)).toISOString() }, sec(p.at));
      keys[`${p.learner}|${p.at}`] = 'r' + id;
    } else {
      const day = dayOf(p.at), next = `2027-03-${day.slice(8)}`;
      const id = rec(pid++, 'sxp_payment', p.learner, { sub: subOf(p.learner, '', p.what.split(', ')[0], p.amount, next), kind: 'month', what: p.what.split(', ')[1], period: day, cents: 100 * p.amount, fee: '', status: 'paid', due: day, paid_at: written(p.at), reference: 'SXP-' + pid, tries: 1, last_try: sec(p.at), open: '', applied: '1', watch: '' });
      keys[`${p.learner}|${p.at}`] = 'p' + id;
    }
  }
  const ids = {};
  for (const r of O.refunds) {
    ids[r.id] = rec(4000 + r.id, 'sxp_refund', `${r.learner}, R${r.amount}`, { state: r.state, source: keys[`${r.learner}|${r.paid}`] || '', sub: subs[r.learner] || 0, learner: r.learner, parent: r.parent, emails: '', what: r.what, paid_at: sec(r.paid), of: 100 * r.of, cents: 100 * r.amount, why: r.why, note: r.note, how: r.how, end: r.end ? '1' : '', by: by[r.by] || 0, at: sec(r.at),
      decided_by: r.decided ? by[r.decided.by] || 0 : '', decided_at: r.decided ? sec(r.decided.at) : '', decided_note: r.decided ? r.decided.note : '', back_by: r.back ? by[r.back.by] || 0 : '', back_at: r.back ? sec(r.back.at) : '', back_ref: r.back ? r.back.ref : '' });
  }
  return { refunds: ids, keys, subs, people };
}
module.exports = { addMockOffice, addMockApplications, VIDEO_KEPT, addMockPlans, MATERIALS_AS_BUILT, PARENT, addParentNews, addSubscription, RES_SOME, RES_NONE, addResource, addMockResources, ASSESS_MORE, ASSESS_NONE, ASSESS_ALL_SENT, ASSESS_NONE_SENT, mockData, siteFromMock, addCourse, addAnnouncement, sast, gmt, local, mockAssessment, NEWS_AS_BUILT, FIRST_VISIT, mockTopics, mockSlots, TEAMS, empty, LEARNER, key, textHtml, RECORDING, PHOTO };
