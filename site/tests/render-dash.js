// Draws, with the WordPress stand-in (shim.php), the dashboard pages the browser checks open.
// For compare-dash.js: a learner's Home and My Courses with the mock's own sample learner (dash-data.js), the same
// two pages for a learner with no courses yet, and Home with courses in every state (finished, no lessons yet, a long name).
// Every page is drawn at the mock's own moment (Tuesday 9 February 2027, 14:10) unless it names another.
// For compare-live.js: Home, Upcoming Live Lessons, My Courses and a lesson with a recording at three moments
// (before joining opens, once it is open, and during the lesson), a lesson with no Teams link saved, and no lessons.
// For compare-timetable.js: the Timetable page at the mock's moment (Tuesday 9 February 2027, 14:10), then for a
// learner with no courses, with subjects in two grades, and in a week that starts on its Thursday.
// For compare-news.js: the Announcements page for the mock's learner (as it opens, and with the earlier ones asked
// for), with nothing posted, with announcements the mock's sample does not have, and Home with one announcement.
// For compare-help.js: the Help page for the mock's learner and for a learner with no courses yet.
// For compare-account.js: Account Settings for the mock's learner (WhatsApp 071 555 0199, password last changed 15 December 2026),
// with each form open, with Edit Personal Details sent back with problems, after a save, and with long details;
// then with a profile picture (and after it was saved), with a photo that cannot be opened sent back, and Home with
// the picture in its profile circle.
// For compare-assessments.js: the Assessments page for the mock's learner, with the comparisons' extra quizzes and
// assignments (dash-data.js, ASSESS_MORE: as it opens, and with the earlier ones asked for), with none at all, with every
// one handed in, with none handed in, and with titles the mock's sample does not have.
// For compare-resources.js: the Resources page for the mock's learner with the mock's files (as it opens, and with
// ?subject=Mathematics), with one course's files cut to one group of one file, with no files at all, for a learner with
// no courses, and with names and kinds of file the mock's sample does not have.
// For compare-tour.js: Home for the mock's learner on a first visit (the tour starts by itself), and for a learner
// with no next lesson, no announcements and no courses (the tour is left with two parts).
// For compare-viewer.js: the mock's sample files in the uploads folder, so the links on Resources and on a lesson open.
// For compare-course.js: the course page on two of the mock's lessons (one of text, one with a recording and files),
// on the first and the last step of a course, on the mock's lesson that is one file, and on lessons that hold what
// the mock's do not (among them lessons that are files and nothing else).
// For compare-parent.js: the same pages for the mock's sample parent (Nomsa Nkosi, Thabo's mother) with the mock's
// announcements for parents: Home (also as joining opens, during a lesson, and with no learner linked yet), Courses,
// Upcoming Live Lessons (also as joining opens: it is not in a parent's menu, but a parent can reach it), a course page,
// Timetable, Announcements, Assessments, Resources and Help.
// For compare-assess-do.js: our own page for one quiz or one assignment (the mock's assessment.html) for the mock's
// learner and parent: a quiz to take, one taken before, one just handed in, one sent back with a question open; an
// assignment to hand in, one handed in, one marked, one just handed in, one sent back with a file that cannot be used;
// the course step that leads to each; and a quiz and an assignment that hold what the mock's sample does not.
// Usage: node site/tests/render-dash.js <theme folder> <folder the pages go to>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addParentNews, addSubscription, LEARNER, addCourse, addAnnouncement, addResource, addMockResources, sast, empty, RECORDING, TEAMS, FIRST_VISIT, PHOTO, ASSESS_MORE, ASSESS_NONE, ASSESS_ALL_SENT, ASSESS_NONE_SENT, RES_SOME, RES_NONE } = require('./dash-data.js');
const [theme, root] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const work = path.join(root, '..', 'dash-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

let failed = 0;
const NOW = 'now=2027-02-09T14:10';
// before: visits made first, on the same site (for example a profile picture sent), each a list of the stand-in's options
function draw(slug, file, site, args = [], before = []) {
  const db = path.join(work, file.replace('.html', '.json'));
  fs.writeFileSync(db, JSON.stringify(site));
  const clock = args.some(a => a.startsWith('now=')) ? [] : [NOW];
  for (const first of before) {
    const run = spawnSync('php', [shim, theme, 'named', path.join(work, 'before.html'), `slug=${slug}`, `db=${db}`, 'tutor', 'user=learner', NOW, ...first], { encoding: 'utf8' });
    if (run.status !== 0 || !/^REDIRECT /.test(fs.readFileSync(path.join(work, 'before.html'), 'utf8'))) { failed++; console.log(`errors: before ${file}: ${run.stderr.trim().slice(0, 300)}`); }
  }
  const run = spawnSync('php', [shim, theme, 'named', path.join(root, file), `slug=${slug}`, `db=${db}`, 'tutor', 'user=learner', ...clock, ...args], { encoding: 'utf8' });
  if (run.status !== 0) { failed++; console.log(`errors: ${file} gave a PHP notice or stopped: ${run.stderr.trim().slice(0, 300)}`); }
}

// the mock's "now" is a Tuesday at 14:10, so its greeting is "Good afternoon"
draw('dashboard', 'dash-home.html', siteFromMock().site);
draw('my-courses', 'dash-courses.html', siteFromMock().site);
// a course's topics (owner, 26 Dec): what a course's card opens, held against the mock's topics.html
draw('my-courses', 'dash-topics.html', siteFromMock().site, ['get=course:caps-11-mathematics']);
draw('dashboard', 'dash-home-none.html', empty(), ['hour=8']);
draw('my-courses', 'dash-courses-none.html', empty());

const odd = empty(), next = { id: 200 };
const T = (t, titles) => ({ t, steps: titles.map(x => ({ title: x, kind: 'lesson' })) });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Mathematics', done: 2, topics: [T('Sequences and series', ['Arithmetic', 'Geometric'])] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Physical Sciences', topics: [] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Life Sciences', done: 1, topics: [T('Reproduction in vertebrates and the human reproductive system', ['Strategies', 'Human reproduction', 'The menstrual cycle'])] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Economics', topics: [T('Macroeconomics', ['The circular flow'])] });
draw('dashboard', 'dash-home-odd.html', odd, ['hour=19']);
draw('my-courses', 'dash-courses-odd.html', odd);

// ----- the Timetable page -----
draw('timetable', 'dash-timetable.html', siteFromMock().site, [NOW]);
draw('timetable', 'dash-timetable-none.html', empty(), [NOW]);
const early = siteFromMock().site;
early.options.sxp_timetable.first = '2027-02-11';
draw('timetable', 'dash-timetable-early.html', early, [NOW]);
const two = empty(), nextTwo = { id: 200 };
addCourse(two, nextTwo, { curric: 'CAPS', grade: 12, subject: 'Mathematics', topics: [T('Sequences and series', ['Arithmetic'])] });
addCourse(two, nextTwo, { curric: 'CAPS', grade: 12, subject: 'Economics', topics: [T('Macroeconomics', ['The circular flow'])] });
addCourse(two, nextTwo, { curric: 'IEB', grade: 11, subject: 'Physical Sciences', topics: [T('Vectors', ['Resultants'])] });
addCourse(two, nextTwo, { curric: 'CAPS', grade: 12, subject: 'Geography', enrolled: false, topics: [T('Climate', ['Cyclones'])] });
addCourse(two, nextTwo, { curric: 'IEB', grade: 11, subject: 'Mathematics', enrolled: false, topics: [T('Number patterns', ['Quadratic sequences'])] });
const S = (course, day, start, end) => ({ course, day, join: '', start, end, link: TEAMS(day) });
two.options.sxp_timetable = { first: '', last: '', breaks: [], slots: [
  S('caps-12-mathematics', 1, '18:00', '19:30'), S('caps-12-geography', 1, '18:00', '19:30'), S('caps-12-economics', 1, '19:45', '21:00'),
  S('caps-12-economics', 3, '07:00', '08:15'), S('caps-12-mathematics', 4, '18:00', '19:30'), S('caps-12-geography', 6, '09:00', '10:30'),
  S('ieb-11-physical-sciences', 2, '18:00', '19:30'), S('ieb-11-mathematics', 2, '19:45', '21:15'), S('ieb-11-physical-sciences', 7, '16:00', '17:30'),
] };
draw('timetable', 'dash-timetable-two.html', two, [NOW]);

// ----- live lessons -----
const idIn = (site, title) => Number(Object.keys(site.posts).find(id => site.posts[id].title === title && site.posts[id].type !== 'attachment'));
for (const [name, now] of [['', '14:10'], ['-open', '17:50'], ['-now', '18:30']]) {
  const site = siteFromMock().site, at = [`now=2027-02-09T${now}`];
  if (name) draw('dashboard', `dash-home${name}.html`, site, at);
  if (name) draw('my-courses', `dash-courses${name}.html`, site, at);
  if (name) draw(`step:${idIn(site, 'Body plans')}`, `dash-lesson-video${name}.html`, site, at);
  draw('live-lessons', `dash-live${name}.html`, site, at);
}
draw('live-lessons', 'dash-live-none.html', empty());
// joining is open and staff have not saved the lesson's Teams link yet
const bare = siteFromMock().site;
bare.options.sxp_timetable.slots.find(x => x.course === 'caps-11-life-sciences' && x.day === 2).link = '';
draw('dashboard', 'dash-home-nolink.html', bare, ['now=2027-02-09T17:50']);
draw('live-lessons', 'dash-live-nolink.html', bare, ['now=2027-02-09T17:50']);
draw(`step:${idIn(bare, 'Body plans')}`, 'dash-lesson-video-nolink.html', bare, ['now=2027-02-09T17:50']);
// a page that is about to change: joining opens in a minute
draw('dashboard', 'dash-home-soon.html', siteFromMock().site, ['now=2027-02-09T17:44']);

// ----- Announcements -----
draw('announcements', 'dash-news.html', siteFromMock().site);
draw('announcements', 'dash-news-all.html', siteFromMock().site, ['get=earlier:1']);
draw('announcements', 'dash-news-none.html', empty());
// what the mock's sample does not have: a long title, a word too long for its line, Important on a long title,
// a button of the sender's own, a button to another website, a title alone
const news = siteFromMock();
Object.keys(news.site.posts).forEach(id => { if (news.site.posts[id].type === 'sxp_announcement') { delete news.site.posts[id]; delete news.site.meta[id]; } });
const WORD = 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(3);
addAnnouncement(news.site, news.next, { title: 'A title alone', at: sast(new Date(2027, 1, 6, 9, 0)) });
addAnnouncement(news.site, news.next, { title: 'A button to another website', text: ['The form is on the Department of Basic Education website.'], at: sast(new Date(2027, 1, 7, 9, 0)), forWhom: 'set:caps-11', button: 'link', words: 'Open The Department Website', address: 'https://example.org/forms' });
addAnnouncement(news.site, news.next, { title: `A word that is too long for one line: ${WORD}`, text: [`It is in the text too: ${WORD}`, 'Second paragraph.'], at: sast(new Date(2027, 1, 8, 9, 0)), forWhom: 'course:caps-11-life-sciences', button: 'course' });
addAnnouncement(news.site, news.next, { title: 'Term 1 test dates, the test timetable for each grade, and what to do if you will miss a test', text: ['One paragraph.', 'Another.', 'A third, with enough words to run over more than one line on any screen that this page is likely to be read on, phone or laptop.'], at: sast(new Date(2027, 1, 9, 9, 0)), important: true, button: 'link', words: 'Open The Timetable', address: '/timetable/' });
draw('announcements', 'dash-news-odd.html', news.site);
draw('dashboard', 'dash-home-news-odd.html', news.site);
// one announcement alone on Home takes the whole row
const one = siteFromMock();
Object.keys(one.site.posts).filter(id => one.site.posts[id].type === 'sxp_announcement').slice(1).forEach(id => { delete one.site.posts[id]; delete one.site.meta[id]; });
draw('dashboard', 'dash-home-news-one.html', one.site);

// ----- the dashboard tour -----
draw('dashboard', 'dash-home-first.html', FIRST_VISIT(siteFromMock().site));
draw('dashboard', 'dash-home-none-first.html', FIRST_VISIT(empty()));

// ----- Account Settings -----
const acct = () => { const x = siteFromMock().site; Object.assign(x.usermeta[21], { sxp_password_changed: Date.UTC(2026, 11, 15, 8, 0) / 1000, sxp_phone: '071 555 0199' }); return x; };
draw('account-settings', 'dash-account.html', acct());
draw('account-settings', 'dash-account-details.html', acct(), ['get=edit:details']);
draw('account-settings', 'dash-account-password.html', acct(), ['get=edit:password']);
draw('account-settings', 'dash-account-wrong.html', acct(), ['post=sxp_form:details', `post=sxp_account_nonce:${require('crypto').createHash('md5').update('shim-nonce' + 'sxp_account_21').digest('hex')}`, 'post=sxp_name:', 'post=sxp_phone:082 555', 'post=sxp_email:thabo-at-example']);
draw('account-settings', 'dash-account-saved.html', acct(), ['get=saved:details']);
const longOne = acct(); longOne.users = { 21: { display_name: 'Thabo Sibusiso Nkosinathi Mahlangu-Dlamini-Nkosi', first_name: 'Thabo', last_name: 'Sibusiso Nkosinathi Mahlangu-Dlamini-Nkosi', user_email: 'thabo.sibusiso.nkosinathi.mahlangu.dlamini@longschoolname.example.org' } };
longOne.usermeta[21].sxp_phone = '+27 (0) 82 555 0101 0202';
draw('account-settings', 'dash-account-long.html', longOne, ['get=edit:details']);
// the profile picture: made from the same made-up photo the browser check chooses in the mock
const ACCT_NONCE = `post=sxp_account_nonce:${require('crypto').createHash('md5').update('shim-nonce' + 'sxp_account_21').digest('hex')}`;
const sendPhoto = ['post=sxp_form:picture', ACCT_NONCE, `photo=sxp_picture:photo.jpg:${PHOTO(path.join(work, 'photo.jpg'))}`];
fs.writeFileSync(path.join(work, 'broken.jpg'), Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('JFIF and nothing a picture needs')]));
draw('account-settings', 'dash-account-picture.html', acct(), ['get=edit:picture']);
draw('account-settings', 'dash-account-pic.html', acct(), [], [sendPhoto]);
draw('account-settings', 'dash-account-pic-saved.html', acct(), ['get=saved:picture'], [sendPhoto]);
draw('account-settings', 'dash-account-pic-wrong.html', acct(), ['post=sxp_form:picture', ACCT_NONCE, `photo=sxp_picture:photo.jpg:${path.join(work, 'broken.jpg')}`]);
draw('dashboard', 'dash-home-pic.html', siteFromMock().site, [], [sendPhoto.concat(['slug=account-settings'])]);

// ----- Help -----
draw('help', 'dash-help.html', siteFromMock().site);
draw('help', 'dash-help-none.html', empty());

// ----- Assessments -----
draw('assessments', 'dash-assess.html', siteFromMock().site);
draw('assessments', 'dash-assess-more.html', siteFromMock(ASSESS_MORE).site);
draw('assessments', 'dash-assess-all.html', siteFromMock(ASSESS_MORE).site, ['get=earlier:1']);
draw('assessments', 'dash-assess-none.html', siteFromMock(ASSESS_NONE).site);
draw('assessments', 'dash-assess-all-sent.html', siteFromMock(ASSESS_ALL_SENT).site);
draw('assessments', 'dash-assess-none-sent.html', siteFromMock(ASSESS_NONE_SENT).site);
const oddAssess = empty(), nextAssess = { id: 200 };
addCourse(oddAssess, nextAssess, { curric: 'CAPS', grade: 12, subject: 'Physical Sciences', topics: [{ t: 'Momentum', steps: [
  { title: 'Momentum, impulse and Newton\'s second law in one longer assignment with a title that runs onto a second line', kind: 'tutor_assignments', due: sast(new Date(2027, 1, 23, 23, 59)), marks: 100 },
  { title: 'Supercalifragilisticexpialidocious-and-a-word-too-long-for-its-line quiz', kind: 'tutor_quiz', questions: 12, sent: { at: sast(new Date(2027, 1, 9, 9, 15)), earned: 9.5, total: 12 } },
  { title: 'Projectile motion <b>& graphs</b>', kind: 'tutor_assignments', due: sast(new Date(2027, 1, 5, 18, 0)), marks: 50, sent: { at: sast(new Date(2027, 1, 5, 17, 59)), mark: 0, markedAt: sast(new Date(2027, 1, 9, 13, 2)) } },
] }] });
draw('assessments', 'dash-assess-odd.html', oddAssess);

// ----- Resources -----
const withRes = (extra = '') => { const R = siteFromMock(extra); addMockResources(R); return R.site; };
draw('resources', 'dash-res.html', withRes());
draw('resources', 'dash-res-open.html', withRes(), ['get=subject:Mathematics']);
draw('resources', 'dash-res-some.html', withRes(RES_SOME));
draw('resources', 'dash-res-none.html', withRes(RES_NONE));
draw('resources', 'dash-res-nocourse.html', empty());
const oddRes = empty(), nextRes = { id: 200 };
addCourse(oddRes, nextRes, { curric: 'CAPS', grade: 12, subject: 'Physical Sciences', topics: [] });
[['papers', 'Physical Sciences November 2025 Paper 2 (Chemistry) with the marking guidelines and the data sheets for both papers', 'p2.pdf'],
 ['papers', 'Supercalifragilisticexpialidocious-and-a-word-too-long-for-its-line', 'long.pdf'],
 ['worksheets', 'Momentum <b>& impulse</b> "practice"', 'momentum.odt'],
 ['notes', 'Data sheet', 'data-sheet'],
].forEach(([group, name, file], i) => addResource(oddRes, nextRes, { course: 'caps-12-physical-sciences', group, name, file, at: sast(new Date(2027, 0, 5, 9, i)) }));
draw('resources', 'dash-res-odd.html', oddRes, ['get=subject:Physical Sciences']);

// ----- the course page -----
const mock = siteFromMock().site;
const idOf = (site, title) => Number(Object.keys(site.posts).find(id => site.posts[id].title === title && site.posts[id].type !== 'attachment'));
draw(`step:${idOf(mock, 'Key words for body plans')}`, 'dash-lesson-text.html', mock);      // the mock's ?subject=Life Sciences&l=6
draw(`step:${idOf(mock, 'Body plans')}`, 'dash-lesson-video.html', mock);                   // l=5, done
draw(`step:${idOf(mock, 'Viruses and bacteria')}`, 'dash-lesson-first.html', mock);         // nothing before it
draw(`step:${idOf(mock, 'Solid waste')}`, 'dash-lesson-last.html', mock);                   // nothing after it
draw(`step:${idOf(mock, 'Body plans class slides')}`, 'dash-lesson-file.html', mock);       // l=7, a lesson that is one file

// what a tutor's editor can put in a lesson beyond the mock's paragraphs, small headings and lists; and the other kinds of recording
const rich = empty(), nextRich = { id: 200 };
const LONG = 'Reproduction in vertebrates and the human reproductive system, with the hormonal control of the menstrual cycle';
addCourse(rich, nextRich, { curric: 'CAPS', grade: 12, subject: 'Life Sciences', done: 1, topics: [
  { t: 'Reproduction in vertebrates and the human reproductive system', steps: [
    { title: 'Strategies', kind: 'lesson', content: '<p>One line.</p>' },
    { title: LONG, kind: 'lesson', video: { source: 'html5', source_video_id: 'poster-less' },
      content: '<h2>A Bigger Heading</h2><p>A paragraph with <a href="https://www.siyavula.com/">a link to the textbook</a>, <strong>bold words</strong> and <em>slanted words</em>.</p>'
        + '<ol><li>First, read the question twice.</li><li>Then underline the instruction word.</li><li>Then plan the answer before writing.</li></ol>'
        + '<h4>A Smaller Heading</h4><ul><li>A plain point in a list.</li><li>Another plain point, a little longer than the first so that it wraps on a phone screen.</li></ul>'
        + '<blockquote><p>Words quoted from the exam guidelines.</p></blockquote>'
        + '<table><thead><tr><th>Hormone</th><th>Made By</th><th>What It Does</th></tr></thead><tbody><tr><td>FSH</td><td>Pituitary gland</td><td>Starts the growth of a follicle in the ovary</td></tr><tr><td>LH</td><td>Pituitary gland</td><td>Triggers ovulation</td></tr><tr><td>Oestrogen</td><td>Follicle</td><td>Thickens the lining of the uterus</td></tr></tbody></table>'
        + '<p><img src="/wp-content/themes/sciencexperts/assets/img/logo.svg" alt="A picture in a lesson" width="1200" height="400"></p>',
      files: [{ name: 'A file with a very long name that a tutor did not shorten before uploading it to the lesson', file: 'long-name.pdf' }, { name: 'Marks sheet', file: 'marks.csv' }, { name: 'Diagram', file: 'diagram.png' }, { name: 'Something else', file: 'thing.odt' }] },
    { title: 'A recording from Microsoft Stream', kind: 'lesson', video: { source: 'embedded', source_embedded: '<iframe width="640" height="360" src="https://example.sharepoint.com/embed.aspx?UniqueId=abc&amp;embed=%7B%22ust%22%3Atrue%7D" frameborder="0" allowfullscreen></iframe>' } },
    { title: 'A lesson with nothing in it yet', kind: 'lesson' },
    { title: 'Hormones quiz', kind: 'tutor_quiz' },
    // lessons that are files and nothing else: one the viewer shows on the page, one it cannot show, two, and one gone
    { title: 'Phyla table to fill in', kind: 'lesson', files: [{ name: 'phyla-comparison-table', file: 'phyla-comparison-table.xlsx' }] },
    { title: 'A diagram on its own', kind: 'lesson', files: [{ name: 'Diagram', file: 'diagram.png' }] },
    { title: 'Two worksheets', kind: 'lesson', files: [{ name: 'Worksheet 1', file: 'worksheet-1.pdf' }, { name: 'Worksheet 2', file: 'worksheet-2.pdf' }] },
    { title: 'A file that has gone', kind: 'lesson', files: [{ name: 'Gone', file: 'gone.pdf' }] },
  ] } ] });
// the uploaded video is a file in the media library
const vid = nextRich.id++; rich.posts[vid] = { type: 'attachment', status: 'inherit', title: 'lesson-recording', url: '/wp-content/uploads/2027/01/lesson-recording.mp4' };
Object.values(rich.meta).forEach(m => { if (m._video && m._video.source_video_id === 'poster-less') m._video.source_video_id = vid; });
draw(`step:${idOf(rich, LONG)}`, 'dash-lesson-rich.html', rich);
draw(`step:${idOf(rich, 'A recording from Microsoft Stream')}`, 'dash-lesson-embed.html', rich);
draw(`step:${idOf(rich, 'A lesson with nothing in it yet')}`, 'dash-lesson-empty.html', rich);
draw(`step:${idOf(rich, 'Phyla table to fill in')}`, 'dash-lesson-sheet.html', rich);
draw(`step:${idOf(rich, 'A diagram on its own')}`, 'dash-lesson-picture.html', rich);
draw(`step:${idOf(rich, 'Two worksheets')}`, 'dash-lesson-twofiles.html', rich);
draw(`step:${idOf(rich, 'A file that has gone')}`, 'dash-lesson-gone.html', rich);

// ----- the subscription: the mock's sample, for compare-sub.js -----
// The mock's sample has no days of grace: February's payment failed on the 1st and on the 9th, the mock's
// moment, the classes are still open. The live site closes them after 7 days (Proposed), so these pages are
// drawn with 14, and the two say the same. What the live site says once the classes are closed is in billing-cases.js.
const GRACE = 'grace=14';
const subSite = (opts = {}) => { const P = siteFromMock(); addParentNews(P.site, P.next, P.SXP); addSubscription(P.site, P.next, P.SXP, opts); return P.site; };
const SUB_TAB = ['get=tab:subscription', GRACE], SUB_PARENT = ['user=parent', GRACE];
for (const pay of ['failed', 'pending', 'paid']) {
  draw('subscription', `sub-parent-${pay}.html`, subSite({ pay }), SUB_PARENT);
  draw('account-settings', `sub-learner-${pay}.html`, subSite({ pay }), SUB_TAB);
  draw('account-settings', `sub-own-${pay}.html`, subSite({ pay, holder: LEARNER }), SUB_TAB);
  draw('subscription', `sub-parent-cancelled-${pay}.html`, subSite({ pay, cancelled: '2027-02-09 14:00' }), SUB_PARENT);
  draw('account-settings', `sub-learner-cancelled-${pay}.html`, subSite({ pay, cancelled: '2027-02-09 14:00' }), SUB_TAB);
  draw('dashboard', `sub-home-${pay}.html`, subSite({ pay }), SUB_PARENT);
}
draw('dashboard', 'sub-home-cancelled.html', subSite({ pay: 'paid', cancelled: '2027-02-09 14:00' }), SUB_PARENT);
// each sheet asked for in the address, as the buttons do with JavaScript off, and each short line after a form
for (const sheet of ['change', 'cancel', 'card', 'receipt-1']) draw('subscription', `sub-parent-sheet-${sheet}.html`, subSite({ pay: 'paid' }), SUB_PARENT.concat([`get=sheet:${sheet}`]));
draw('subscription', 'sub-parent-sheet-cancel-failed.html', subSite({ pay: 'failed' }), SUB_PARENT.concat(['get=sheet:cancel']));
draw('account-settings', 'sub-learner-sheet-card.html', subSite({ pay: 'paid' }), SUB_TAB.concat(['get=sheet:card']));
for (const word of ['paid', 'cancelled', 'resumed', 'changed', 'card', 'cardno', 'notpaid', 'busy', 'wait', 'unavailable', 'again']) draw('subscription', `sub-parent-did-${word}.html`, subSite({ pay: 'paid' }), SUB_PARENT.concat([`get=did:${word}`]));
draw('account-settings', 'sub-learner-did-card.html', subSite({ pay: 'paid' }), SUB_TAB.concat(['get=did:card']));
// with no package at all, and with packages and names the mock's sample does not have
draw('subscription', 'sub-parent-none.html', (() => { const P = siteFromMock(); addParentNews(P.site, P.next, P.SXP); return P.site; })(), SUB_PARENT);
draw('account-settings', 'sub-learner-none.html', siteFromMock().site, SUB_TAB);
draw('subscription', 'sub-parent-four.html', subSite({ pay: 'paid', subjects: ['Mathematics', 'Physical Sciences', 'Life Sciences', 'Accounting'], price: 850, extra: [{ what: 'Change to CAPS 4 Subjects', amount: 350, at: '2027-02-03' }], card: { brand: 'American Express', last4: '0005' } }), SUB_PARENT);

// ----- a parent's pages: the mock's sample parent, linked to its sample learner -----
const parentSite = (extra = '', files = false) => { const P = siteFromMock(extra); addParentNews(P.site, P.next, P.SXP); if (files) addMockResources(P); return P.site; };
const asParent = ['user=parent'];
draw('dashboard', 'parent-home.html', parentSite(), asParent);
draw('dashboard', 'parent-home-open.html', parentSite(), asParent.concat(['now=2027-02-09T17:50']));
draw('dashboard', 'parent-home-now.html', parentSite(), asParent.concat(['now=2027-02-09T18:30']));
const alone = parentSite(); delete alone.usermeta[41].sxp_parent_of;
draw('dashboard', 'parent-home-none.html', alone, asParent);
draw('my-courses', 'parent-courses.html', parentSite(), asParent);
draw('live-lessons', 'parent-live.html', parentSite(), asParent);
draw('live-lessons', 'parent-live-open.html', parentSite(), asParent.concat(['now=2027-02-09T17:50']));
draw('timetable', 'parent-timetable.html', parentSite(), asParent);
draw('announcements', 'parent-news.html', parentSite(), asParent);
draw('assessments', 'parent-assess.html', parentSite(), asParent);
draw('resources', 'parent-res.html', parentSite('', true), asParent);
draw('help', 'parent-help.html', parentSite(), asParent);
const pm = parentSite();
draw(`step:${idOf(pm, 'Key words for body plans')}`, 'parent-lesson-text.html', pm, asParent);
draw(`step:${idOf(pm, 'Body plans')}`, 'parent-lesson-video.html', pm, asParent);

// ----- our own page for one quiz or one assignment, and the course step that leads to it: for compare-assess-do.js -----
// The one-time code the page's form carries, as the stand-in makes it.
const code = (id, user = LEARNER) => require('crypto').createHash('md5').update(`shim-noncesxp_assess_${id}_${user}`).digest('hex');
const AS = siteFromMock().site;
const QUIZ = idOf(AS, 'Body plans quiz'), QUIZ_SENT = idOf(AS, 'Exponents and surds quiz'), WORK = idOf(AS, 'Comparing body plans'), WORK_SENT = idOf(AS, 'Number patterns investigation'), WORK_MARKED = idOf(AS, 'Quadratic equations and inequalities');
// a quiz's answers as the form sends them: for each question the place of the answer picked (none: left open)
const picked = (id, picks) => picks.flatMap((k, i) => k == null ? [] : [`post=sxp_q[${id * 100 + i + 1}]:${(id * 100 + i + 1) * 10 + k + 1}`]);
const sendQuiz = (id, picks) => [`get=id:${id}`, `post=sxp_assess_nonce:${code(id)}`, ...picked(id, picks)];
const sendWork = (id, files) => [`get=id:${id}`, `post=sxp_assess_nonce:${code(id)}`, ...files.map(f => `file=sxp_work[]:${f}`)];
const asPage = (file, id, args = [], before = [], site = siteFromMock().site) => draw('assessment', file, site, [`get=id:${id}`, ...args], before);
asPage('dash-as-quiz.html', QUIZ);
asPage('dash-as-quiz-list.html', QUIZ, ['get=from:assessments']);
asPage('dash-as-quiz-sent.html', QUIZ_SENT);
asPage('dash-as-quiz-now.html', QUIZ, ['get=did:quiz'], [sendQuiz(QUIZ, [0, 1, 0, 3, 1])]);          // handed in at the mock's moment: 4 out of 5
asPage('dash-as-quiz-open.html', QUIZ, sendQuiz(QUIZ, [0, 1, null, 3, 1]).slice(1));                 // sent with question 3 open (JavaScript off)
asPage('dash-as-work.html', WORK);
asPage('dash-as-work-sent.html', WORK_SENT);
asPage('dash-as-work-marked.html', WORK_MARKED);
asPage('dash-as-work-now.html', WORK, ['get=did:assignment'], [sendWork(WORK, ['Body plans page 1.jpg', 'Body plans page 2.jpg'])]);
asPage('dash-as-work-bad.html', WORK, sendWork(WORK, ['Body plans page 1.jpg', 'notes.txt']).slice(1));  // sent with a file that cannot be used
draw(`step:${QUIZ}`, 'dash-step-quiz.html', siteFromMock().site);
draw(`step:${QUIZ_SENT}`, 'dash-step-quiz-sent.html', siteFromMock().site);
draw(`step:${WORK}`, 'dash-step-work.html', siteFromMock().site);
draw(`step:${WORK_SENT}`, 'dash-step-work-sent.html', siteFromMock().site);
draw(`step:${WORK_MARKED}`, 'dash-step-work-marked.html', siteFromMock().site);
// the same for the mock's parent, who reads and hands nothing in
asPage('parent-as-quiz.html', QUIZ, asParent, [], parentSite());
asPage('parent-as-quiz-sent.html', QUIZ_SENT, asParent, [], parentSite());
asPage('parent-as-work.html', WORK, asParent, [], parentSite());
asPage('parent-as-work-sent.html', WORK_SENT, asParent, [], parentSite());
asPage('parent-as-work-marked.html', WORK_MARKED, asParent.concat(['get=from:assessments']), [], parentSite());
draw(`step:${QUIZ}`, 'parent-step-quiz.html', parentSite(), asParent);
draw(`step:${QUIZ_SENT}`, 'parent-step-quiz-sent.html', parentSite(), asParent);
draw(`step:${WORK}`, 'parent-step-work.html', parentSite(), asParent);
draw(`step:${WORK_SENT}`, 'parent-step-work-sent.html', parentSite(), asParent);
draw(`step:${WORK_MARKED}`, 'parent-step-work-marked.html', parentSite(), asParent);
// What the mock's sample does not have: long words, text under a question, a true-or-false question, a question
// worth more than one mark, an assignment with no due date, no total and no question paper, a Word document handed in
// under a very long name, and feedback with a list in it.
const oddDo = empty(), nextDo = { id: 200 };
const LONGWORD = 'Supercalifragilisticexpialidocious'.repeat(3);
addCourse(oddDo, nextDo, { curric: 'CAPS', grade: 12, subject: 'Physical Sciences', topics: [{ t: 'Momentum and impulse', steps: [
  { title: `Momentum, impulse and Newton's laws: ${LONGWORD}`, kind: 'tutor_quiz', content: `<p>A long word: ${LONGWORD}</p>`, paper: [
    { q: `A question with a very long word in it: ${LONGWORD}?`, more: '<p>Read the <strong>whole</strong> question first.</p><ul><li>A point under the question.</li></ul>', options: [`An answer with a long word: ${LONGWORD}`, 'A short answer'], answer: 1, why: '' },
    { q: 'Momentum is a vector.', type: 'true_false', options: ['True', 'False'], answer: 0, why: 'It has a size and a direction.', mark: 2.5 },
    { q: 'Which unit measures impulse? <b>Bold</b> & why', options: ['N', 'N s', 'kg', 'J', 'W', 'm/s'], answer: 1, why: 'Impulse is force multiplied by time.' },
  ], sent: { at: sast(new Date(2027, 1, 9, 9, 15)), earned: 2.5, total: 4.5, picks: [0, 0, 5] } },
  { title: 'Projectile motion <b>& gravity</b> write-up', kind: 'tutor_assignments', marks: 50, content: '',
    sent: { at: sast(new Date(2027, 1, 8, 21, 3)), mark: 0, markedAt: sast(new Date(2027, 1, 9, 13, 2)), files: [`${LONGWORD} my work for the write-up.docx`, 'Page 1.png', 'Answers.pdf'], feedback: ['Please hand in the second page too.', { ul: [['Question 2:', 'the units are missing.'], ['Question 3:', 'draw the diagram.']] }] } },
  { title: 'An assignment with nothing set', kind: 'tutor_assignments', marks: 0, content: '' },
] }] });
asPage('dash-as-odd-quiz.html', idOf(oddDo, `Momentum, impulse and Newton's laws: ${LONGWORD}`), [], [], oddDo);
asPage('dash-as-odd-work.html', idOf(oddDo, 'Projectile motion <b>& gravity</b> write-up'), [], [], oddDo);
asPage('dash-as-odd-bare.html', idOf(oddDo, 'An assignment with nothing set'), [], [], oddDo);

// The mock's sample files, where the pages' file links point, for compare-viewer.js. The other files the links name are
// not there, as a file that has gone would not be.
const uploads = path.join(root, 'wp-content', 'uploads', '2027', '01');
fs.mkdirSync(uploads, { recursive: true });
const samples = path.join(__dirname, '..', '..', 'mock', 'files');
fs.readdirSync(samples).filter(f => /\.(pdf|docx|pptx|xlsx)$/.test(f)).forEach(f => fs.copyFileSync(path.join(samples, f), path.join(uploads, f)));

if (!failed) console.log('dashboard pages drawn');
process.exit(failed ? 1 : 0);
