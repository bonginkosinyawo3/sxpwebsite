// Marking (owner, 5 Dec: "Marking: tutor views scripts, marks them, returns the marked script and mark. Option to
// return all at once or individually."; 23 Dec: build it properly), checked with the WordPress stand-in (shim.php).
// No browser is needed. The dashboard page /marking/ (the plugin's inc/marking.php, the theme's page-marking.php)
// and what the learner sees on /assessment/.
// This plays who gets the page and whose scripts each person marks; one assignment's scripts; a mark with
// everything the form refuses, saved and held where the learner does not see it; a script returned on its own,
// with the emails and who opens the marked script's files; Return All Marked; a returned mark corrected; Home's
// row for a tutor; and the edges (a mark given on Tutor LMS's own screen, work handed in again, no total marks).
// Usage: node site/tests/mark-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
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
// each story's site is in a folder of its own, so the files it keeps (uploads) are its own too
function begin(name, site) { story = name; stories++; const dir = path.join(out, `site-${stories}`); fs.mkdirSync(dir, { recursive: true }); db = path.join(dir, 'site.json'); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', 'vas=on', `now=${now}`, ...args], { encoding: 'latin1', maxBuffer: 1 << 26 });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, sent: run.stdout };
}
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const save = s => fs.writeFileSync(db, JSON.stringify(s));
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: ${JSON.stringify(got)}`);
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const died = v => (v.html.match(/^DIED (.*)$/m) || [])[1] || '';
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const sub = html => un((html.match(/<p class="sub"[^>]*>([^<]*)<\/p>/) || [])[1] || '');
const h1 = html => un((html.match(/<h1[^>]*>([^<]*)<\/h1>/) || [])[1] || '');
// each list on the page: "Title: name | line | Button(ghost)+Button", or "Title: (the words for an empty list)"
const lists = html => html.split('<section class="sec">').slice(1).flatMap(s => {
  const t = (s.match(/<h2>([^<]*)<\/h2>/) || [])[1];
  const rows = [...s.matchAll(/<li class="as-row[^"]*">(?:<div class="ic"[^>]*>[^<]*<\/div>)?<div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act[^"]*">(.*?)<\/div><\/li>/g)]
    .map(m => `${t}: ${un(m[1])} | ${un(m[2])} | ${[...m[3].matchAll(/<(?:a|button) class="btn( btn-ghost)?"[^>]*>([^<]*)</g)].map(b => b[2] + (b[1] ? '(ghost)' : '')).join('+')}`);
  const none = (s.match(/<div class="card ann-none">([^<]*)<\/div>/) || [])[1];
  return rows.length ? rows : [`${t}: (${un(none || '')})`];
});
const said = html => un((html.match(/<p class="atp-said">([^<]*)<\/p>/) || [])[1] || '');
const all = html => (/<button class="btn btn-blue" type="submit" id="mk-all" form="mk-all-form"( disabled[^>]*)?>Return All Marked<\/button>/.exec(html) || [''])[0] ? (/id="mk-all" form="mk-all-form" disabled/.test(html) ? 'off' : 'on') : 'none';
const toast = html => un((html.match(/<div class="narrow" id="list" data-said="([^"]*)"/) || [])[1] || '');
const errs = html => [...html.matchAll(/<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => un(m[1]));
// the script's form: "Title | name | handed in | the learner's files | mark | comment | the marked script's files | buttons | hint"
const sheet = html => {
  const s = part(html, 'id="mk-sheet"', '</form>');
  if (!s) return '';
  const work = [...part(s, '<dl class="pl-facts">', '</dl>').matchAll(/<li><span>([A-Z]+)<\/span><b><a href="([^"]*)"[^>]*>([^<]*)<\/a><\/b><\/li>/g)].map(m => `${m[1]} ${un(m[3])} ${un(m[2])}`);
  const had = [...part(s, 'id="mk-files"', '</ul>').matchAll(/<li><span>([A-Z]+)<\/span><b><a href="([^"]*)"[^>]*>([^<]*)<\/a><\/b><input type="hidden" name="keep\[\]" value="[a-f0-9]{32}\.bin">/g)].map(m => `${m[1]} ${un(m[3])} ${un(m[2]).replace(/^.*&/, '')}`);
  return [(s.match(/<h2 id="team-title">([^<]*)</) || [])[1], un((s.match(/<p class="when">([^<]*)</) || [])[1] || ''), un((s.match(/<dt>Handed In<\/dt><dd>([^<]*)</) || [])[1] || ''), work.join(' + '),
    un((s.match(/id="mk-mark"[^>]* value="([^"]*)"/) || [])[1] || ''), un((s.match(/<textarea id="mk-note"[^>]*>([^<]*)</) || [])[1] || ''), had.join(' + '),
    [...part(s, '<div class="sheet-foot">', '</div>').matchAll(/>([^<]+)<\/(?:a|button)>/g)].map(m => m[1]).join('+'), un((s.match(/<p class="f-hint">([^<]*)</) || [])[1] || '')].join(' | ');
};
const mails = () => site().mail.map(m => `${m.to.join(',')} | ${m.subject}`);
const note = id => site().submissions.find(s => s.comment_ID === id);
const keptFiles = () => { const dir = path.join(path.dirname(db), 'uploads', 'sxp-work'); return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.bin$/.test(f)) : []; };
// the learner's own page for the assignment: "the result | each heading | the marked script's files"
const learnerPage = html => [un((html.match(/<div class="card as-card as-result"><div><h2>([^<]*)<\/h2><p class="m">([^<]*)<\/p>/) || []).slice(1).join(' / ')),
  [...html.matchAll(/<div class="card as-card[^"]*">(?:<div>)?<h2>([^<]*)<\/h2>/g)].map(m => un(m[1])).join(' + '),
  [...part(html, 'Marked Script</h2>', '</ul>').matchAll(/<li><span>([A-Z]+)<\/span><b><a href="([^"]*)"[^>]*>([^<]*)<\/a><\/b><\/li>/g)].map(m => `${m[1]} ${un(m[3])} ${un(m[2]).replace(/^.*&/, '')}`).join(' + ')].join(' | ');
const notes = html => [...html.matchAll(/<p class="m">([^<]*)<\/p>/g)].map(m => un(m[1]));
const home = html => [...html.matchAll(/<li class="as-row"><div class="ic n">(\d+)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="btn[^"]*" href="([^"]*)">([^<]*)<\/a>/g)].map(m => `${m[1]} ${un(m[2])} | ${un(m[3])} | ${m[5]} ${un(m[4])}`).filter(r => /Mark/.test(r));

const STAFF = 1, LEARNER = 21, TUTOR = 31, TUTOR2 = 32, PARENT = 41, ADVISOR = 51, VA = 61, PVA = 62, AISHA = 71, KABELO = 72, OTHER = 73;
const as = who => `user=${{ [STAFF]: 'staff', [PVA]: 'pva', [VA]: 'va', [TUTOR]: 'tutor', [TUTOR2]: 'tutor2', [ADVISOR]: 'advisor', [LEARNER]: 'learner', [PARENT]: 'parent' }[who] || 'made' + who}`;
const get = o => Object.entries(o).map(([k, x]) => `get=${k}:${x}`);
const fields = o => Object.entries(o).map(([k, x]) => `post=${k}:${x}`);
// a moment on South Africa's clock, as WordPress keeps a note's date (GMT)
const gmt = (d, h, m) => new Date(Date.UTC(2027, 1, d, h - 2, m)).toISOString().slice(0, 19).replace('T', ' ');
const fake = (seed, name) => { const ext = name.split('.').pop().toLowerCase(); return { file: crypto.createHash('md5').update(seed).digest('hex') + '.bin', type: ext === 'pdf' ? 'application/pdf' : 'image/jpeg', ext, name }; };
// a script as a learner handed it in on our page (the files themselves are not made)
function handIn(M, assignment, user, at, files, meta = {}) {
  const id = Math.max(0, ...M.site.submissions.map(s => s.comment_ID)) + 1;
  M.site.submissions.push({ comment_ID: id, comment_post_ID: assignment, user_id: user, comment_type: 'tutor_assignment', comment_approved: 'submitted', comment_date_gmt: at,
    meta: { sxp_work_files: files.map((f, i) => fake(`${id}-${i}`, f)), ...meta } });
  return id;
}
// the form as it is sent: Save Mark (keep) or Save And Return (give)
const mark = (who, a, script, wish, f = {}, files = [], code) => [as(who), ...get({ id: a, script }), ...fields({ sxp_marking: wish, id: a, script, code: code || md5(`sxp_marking_save_${who}_${script}`), ...(f.mark != null ? { mark: f.mark } : {}), ...(f.comment ? { comment: f.comment } : {}) }),
  ...(f.keep || []).map(k => `post=keep[]:${k}`), ...files.map(n => `file=marked[]:${n}`)];
const giveBack = (who, a, script, code) => [as(who), ...get({ id: a }), ...fields({ sxp_marking: 'back', id: a, script, code: code || md5(`sxp_marking_back_${who}_${script}`) })];
const giveAll = (who, a, code) => [as(who), ...get({ id: a }), ...fields({ sxp_marking: 'all', id: a, code: code || md5(`sxp_marking_all_${who}_${a}`) })];
const marked = (a, n, learner = LEARNER) => get({ id: a, learner, marked: n });

// The mock's two courses, a director, a VA and a Payments VA, two tutors with a course each, and a Subject Advisor
// with Life Sciences ticked. Three learners handed in Comparing body plans (Life Sciences, out of 30); the mock's
// own learner has a marked Mathematics assignment and one waiting.
let WORK = 0, QUADS = 0, PATTERNS = 0, S = {};
function team(more = () => {}) {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  const idOf = title => +Object.keys(M.site.posts).find(id => M.site.posts[id].title === title && M.site.posts[id].type === 'tutor_assignments');
  WORK = idOf('Comparing body plans'); QUADS = idOf('Quadratic equations and inequalities'); PATTERNS = idOf('Number patterns investigation');
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[PARENT] = Object.assign(M.site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER });
  M.site.users = { [AISHA]: { user_login: 'aisha', user_email: 'aisha@example.com', display_name: 'Aisha Patel', first_name: 'Aisha', last_name: 'Patel', roles: ['subscriber'] },
    [KABELO]: { user_login: 'kabelo', user_email: 'kabelo@example.com', display_name: 'Kabelo Dlamini', first_name: 'Kabelo', last_name: 'Dlamini', roles: ['subscriber'] },
    [OTHER]: { user_login: 'liam', user_email: 'liam@example.com', display_name: 'Liam Naidoo', first_name: 'Liam', last_name: 'Naidoo', roles: ['subscriber'] } };
  M.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' };
  S = { thabo: handIn(M, WORK, LEARNER, gmt(8, 19, 42), ['Body plans page 1.jpg', 'Body plans page 2.jpg']), aisha: handIn(M, WORK, AISHA, gmt(8, 17, 15), ['Comparing body plans.pdf']), kabelo: handIn(M, WORK, KABELO, gmt(7, 20, 5), ['Body plans assignment.pdf']) };
  more(M);
  return M;
}
const LS = 'CAPS Grade 11 Life Sciences', MA = 'CAPS Grade 11 Mathematics';
const TODO = ['To Mark: Kabelo Dlamini | Handed in on Sunday 7 February at 20:05. 1 file. | Mark', 'To Mark: Aisha Patel | Handed in on Monday 8 February at 17:15. 1 file. | Mark', 'To Mark: Thabo Nkosi | Handed in on Monday 8 February at 19:42. 2 files. | Mark'];

// ---------- who gets the page ----------
let M = team();
begin('who gets the page', M.site);
let v = visit('marking', [as(TUTOR)]);
expect(menu(v.html).includes('marking,atp,observations,planner'), `a tutor's menu: ${menu(v.html)}`);
same([h1(v.html), sub(v.html)], ['Marking', 'The assignments your learners handed in.'], "a tutor's page");
same(lists(v.html), [`To Mark: Comparing body plans | ${LS}. 3 to mark. | Mark`, 'Returned: (No marked scripts returned yet.)'], "a tutor's lists");
expect(v.html.includes(`href="/marking/?id=${WORK}"`), 'the row does not lead to the assignment');
v = visit('marking', [as(TUTOR2)]);
same(lists(v.html), [`To Mark: Number patterns investigation | ${MA}. 1 to mark. | Mark`, `Returned: Quadratic equations and inequalities | ${MA}. 1 returned. | View(ghost)`], "the other tutor's lists");
v = visit('marking', [as(ADVISOR)]);
expect(menu(v.html).includes('marking,atp,observations,planner'), `a Subject Advisor's menu: ${menu(v.html)}`);
same(lists(v.html), [`To Mark: Comparing body plans | ${LS}. 3 to mark. | Mark`, 'Returned: (No marked scripts returned yet.)'], "a Subject Advisor's lists");
v = visit('marking', [as(STAFF)]);
expect(menu(v.html).includes('marking,atp,observations,planner'), `a director's menu: ${menu(v.html)}`);
same(sub(v.html), 'The assignments learners handed in, in every course.', "a director's page");
// the assignment waiting longest first
same(lists(v.html), [`To Mark: Number patterns investigation | ${MA}. 1 to mark. | Mark`, `To Mark: Comparing body plans | ${LS}. 3 to mark. | Mark`, `Returned: Quadratic equations and inequalities | ${MA}. 1 returned. | View(ghost)`], "a director's lists");
for (const who of [VA, PVA]) {
  v = visit('marking', [as(who)]);
  expect(sentTo(v) === '/dashboard/', `a VA (${who}) is not sent Home: "${sentTo(v)}"`);
  expect(!menu(visit('dashboard', [as(who)]).html).includes('marking'), `a VA (${who}) has Marking in the menu`);
  expect(sentTo(visit('marking', [as(who), ...get({ id: WORK })])) === '/dashboard/', `a VA (${who}) opens an assignment's scripts`);
}
for (const who of [LEARNER, PARENT]) expect(sentTo(visit('marking', [as(who)])) !== '' && !/id="list"/.test(visit('marking', [as(who)]).html), `${who} gets the Marking page`);
// a Subject Advisor of another subject, and a tutor with no course
save(Object.assign(site(), { usermeta: Object.assign(site().usermeta, { [ADVISOR]: { sxp_advisor_subjects: ['Physical Sciences'] }, [TUTOR]: {} }) }));
same(lists(visit('marking', [as(ADVISOR)]).html), ['To Mark: (You are all caught up.)', 'Returned: (No marked scripts returned yet.)'], 'a Subject Advisor of another subject');
same(lists(visit('marking', [as(TUTOR)]).html), ['To Mark: (You are all caught up.)', 'Returned: (No marked scripts returned yet.)'], 'a tutor with no course');
expect(sentTo(visit('marking', [as(ADVISOR), ...get({ id: WORK })])) === '/marking/', 'a Subject Advisor of another subject opens the assignment');

// ---------- one assignment ----------
M = team();
begin("one assignment's scripts", M.site);
v = visit('marking', [as(TUTOR), ...get({ id: WORK })]);
same([h1(v.html), sub(v.html), said(v.html), all(v.html)], ['Comparing body plans', `${LS}. 30 marks.`, '3 to mark.', 'off'], 'the page');
same(lists(v.html), TODO, 'the scripts, the one waiting longest first');
expect(/<a class="back-link" href="\/marking\/">/.test(v.html) && v.html.includes('Back To Marking'), 'the way back');
expect(sentTo(visit('marking', [as(TUTOR2), ...get({ id: WORK })])) === '/marking/', "a tutor of another course opens the assignment's scripts");
const QUIZ = +Object.keys(M.site.posts).find(id => M.site.posts[id].type === 'tutor_quiz');
expect(sentTo(visit('marking', [as(TUTOR), ...get({ id: QUIZ })])) === '/marking/' && sentTo(visit('marking', [as(STAFF), ...get({ id: 999999 })])) === '/marking/', 'a quiz or a number that is nothing opens');
same(lists(visit('marking', [as(STAFF), ...get({ id: WORK })]).html), TODO, 'a director sees the same scripts');
same(lists(visit('marking', [as(ADVISOR), ...get({ id: WORK })]).html), TODO, 'a Subject Advisor sees the same scripts');
// the script's form
v = visit('marking', [as(TUTOR), ...get({ id: WORK, script: S.thabo })]);
same(sheet(v.html), `Mark Script | Thabo Nkosi | Monday 8 February at 19:42 | IMG Body plans page 1.jpg /assessment/?id=${WORK}&learner=21&file=1 + IMG Body plans page 2.jpg /assessment/?id=${WORK}&learner=21&file=2 |  |  |  | Close+Save Mark+Save And Return | Out of 30.`, 'the form');
expect(/<form class="sheet-form" id="mk-form" method="post" enctype="multipart\/form-data"/.test(v.html) && /name="marked\[\]" multiple hidden accept="\.pdf,\.jpg,\.jpeg,\.png"/.test(v.html), 'the form cannot send files');
// a script of another assignment, or one that is not there, opens no form
expect(sheet(visit('marking', [as(TUTOR2), ...get({ id: PATTERNS, script: S.thabo })]).html) === '' && sheet(visit('marking', [as(TUTOR), ...get({ id: WORK, script: 999 })]).html) === '', "another assignment's script opens");
// an assignment nobody handed in
save((s => { s.submissions = s.submissions.filter(n => n.comment_post_ID !== WORK); return s; })(site()));
v = visit('marking', [as(TUTOR), ...get({ id: WORK })]);
expect(said(v.html) === 'Nothing has been handed in yet.' && all(v.html) === 'off' && v.html.includes('<div class="card ann-none">No learner has handed this assignment in yet.</div>') && lists(v.html).length === 0, 'an assignment nobody handed in');

// ---------- a mark saved and held ----------
M = team();
begin('a mark saved and held', M.site);
const LONG = 'x'.repeat(2001);
for (const [what, f, files, line, code] of [
  ['no mark', {}, [], 'Add the mark first.'],
  ['a mark above the total', { mark: '31' }, [], 'The mark is a number from 0 to 30.'],
  ['a mark in words', { mark: 'ten' }, [], 'The mark is a number from 0 to 30.'],
  ['a mark below nought', { mark: '-1' }, [], 'The mark is a number from 0 to 30.'],
  ['a mark with three places', { mark: '22.555' }, [], 'The mark is a number from 0 to 30.'],
  ['a comment that is too long', { mark: '20', comment: LONG }, [], 'Please keep the comment to 2 000 characters or fewer.'],
  ['a Word document as the marked script', { mark: '20' }, ['Marked.docx'], 'Add photos (JPG or PNG) or a PDF.'],
  ['a web page named as a PDF', { mark: '20' }, ['Marked.pdf::fake'], 'Add photos (JPG or PNG) or a PDF.'],
  ['a file that is too big', { mark: '20' }, ['Marked.pdf:9000000'], 'The file is too big. The limit is 8 MB for each file.'],
  ['six files', { mark: '20' }, ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg'], 'Add up to 5 files.'],
  ['a one-time code that is not right', { mark: '20' }, [], 'This page was open for a long time. Please try again.', 'nothing'],
]) {
  v = visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', f, files, code));
  same(errs(v.html), [line], what);
  expect(sheet(v.html).startsWith('Mark Script | Thabo Nkosi') && !note(S.thabo).meta.sxp_mark_held && keptFiles().length === 0, `${what}: something was kept`);
}
// what was typed stays in the form
v = visit('marking', mark(TUTOR, WORK, S.thabo, 'give', { mark: '45', comment: 'Good work.' }));
expect(sheet(v.html).includes('| 45 | Good work. |'), `what was typed is lost: ${sheet(v.html)}`);
// someone who may not mark this assignment saves nothing
v = visit('marking', mark(TUTOR2, WORK, S.thabo, 'keep', { mark: '20' }));
expect(sentTo(v) === '/marking/' && !note(S.thabo).meta.sxp_mark_held, `a tutor of another course marks the script: "${sentTo(v)}"`);
v = visit('marking', mark(VA, WORK, S.thabo, 'keep', { mark: '20' }));
expect(sentTo(v) === '/marking/' && !note(S.thabo).meta.sxp_mark_held, `a VA marks the script: "${sentTo(v)}"`);
// saved: a comma for the point, two files
v = visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', { mark: '22,5', comment: 'Good work.\nSee question 4.' }, ['Marked page 1.jpg', 'Marked.PDF']));
same(sentTo(v), `/marking/?id=${WORK}&did=kept`, 'after Save Mark');
let H = note(S.thabo).meta.sxp_mark_held || {};
expect(H.mark === '22.5' && H.comment === 'Good work.\nSee question 4.' && H.by === TUTOR && H.at > 0 && (H.files || []).map(f => `${f.name}:${f.ext}`).join() === 'Marked page 1.jpg:jpg,Marked.pdf:pdf' && keptFiles().length === 2, `what is held: ${JSON.stringify(H)}`);
expect(note(S.thabo).meta.assignment_mark === undefined && note(S.thabo).meta.instructor_note === undefined, 'a held mark was written where the learner reads it');
expect(keptFiles().every(f => !fs.readFileSync(path.join(path.dirname(db), 'uploads', 'sxp-work', f)).includes('stand-in for')), 'a marked script lies on the disk unlocked');
v = visit('marking', [as(TUTOR), ...get({ id: WORK, did: 'kept' })]);
same([toast(v.html), said(v.html), all(v.html)], ['Mark saved. It is not returned yet.', '2 to mark. 1 marked and not returned.', 'on'], 'the page after Save Mark');
same(lists(v.html), [TODO[0], TODO[1], 'Marked, Not Returned: Thabo Nkosi | 22.5 out of 30. Not returned yet. | Edit(ghost)+Return'], 'the scripts after Save Mark');
same(lists(visit('marking', [as(TUTOR)]).html)[0], `To Mark: Comparing body plans | ${LS}. 2 to mark, 1 marked and not returned. | Mark`, 'the lists after Save Mark');
// the learner and the parent see no mark yet, and nobody was emailed
v = visit('assessment', [as(LEARNER), ...get({ id: WORK })]);
expect(learnerPage(v.html).startsWith(' | ') && !v.html.includes('Marked Script') && !v.html.includes('22.5') && notes(v.html).some(n => n.includes('Your tutor will mark it and return it here.')), `the learner's page while the mark is held: ${learnerPage(v.html)}`);
expect(!visit('assessment', [as(PARENT), ...get({ id: WORK })]).html.includes('22.5') && !visit('assessments', [as(LEARNER)]).html.includes('22.5'), 'a held mark shows to the family');
same(mails(), [], 'emails about a held mark');
// the held marked script opens for the people who mark, and for nobody else
for (const [who, ok] of [[TUTOR, true], [ADVISOR, true], [STAFF, true], [LEARNER, false], [PARENT, false], [TUTOR2, false], [AISHA, false], [VA, false]]) {
  v = visit('assessment', [as(who), ...marked(WORK, 1)]);
  expect(ok ? v.sent.includes('stand-in for Marked page 1.jpg') && died(v) === '' : !v.sent.includes('stand-in') && (died(v) === 'This file is not yours to open.' || sentTo(v) !== ''), `${who} opening the held marked script: ${ok ? 'not sent' : 'sent'} ("${died(v) || sentTo(v) || v.sent.slice(0, 40)}")`);
}
// the form again: what is held is in it
v = visit('marking', [as(TUTOR), ...get({ id: WORK, script: S.thabo })]);
expect(sheet(v.html).startsWith('Edit Mark | Thabo Nkosi | Monday 8 February at 19:42 |') && sheet(v.html).endsWith('| 22.5 | Good work.\nSee question 4. | IMG Marked page 1.jpg marked=1 + PDF Marked.pdf marked=2 | Close+Save Mark+Save And Return | Out of 30.'), `the form of a held mark: ${sheet(v.html)}`);
// saved again: one file taken away, one added
v = visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', { mark: '23', comment: 'Good work.', keep: [H.files[1].file] }, ['Marked page 2.png']));
H = note(S.thabo).meta.sxp_mark_held;
expect(sentTo(v) === `/marking/?id=${WORK}&did=kept` && H.mark === '23' && H.files.map(f => f.name).join() === 'Marked.pdf,Marked page 2.png' && keptFiles().length === 2, `a held mark saved again: ${JSON.stringify(H)}, ${keptFiles().length} files`);

// ---------- returned on its own ----------
M = team();
begin('a script returned on its own', M.site);
visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', { mark: '22.5', comment: 'Good work.\nSee question 4.' }, ['Marked page 1.jpg', 'Marked.pdf']));
// not with a wrong code, and not by someone who may not mark it
expect(sentTo(visit('marking', giveBack(TUTOR, WORK, S.thabo, 'nothing'))) === `/marking/?id=${WORK}&did=again` && sentTo(visit('marking', giveBack(TUTOR2, WORK, S.thabo))) === '/marking/' && note(S.thabo).meta.assignment_mark === undefined, 'a script returned without the right to');
// a script with no mark cannot be returned
expect(sentTo(visit('marking', giveBack(TUTOR, WORK, S.aisha))) === `/marking/?id=${WORK}&did=again` && note(S.aisha).meta.assignment_mark === undefined, 'a script with no mark was returned');
v = visit('marking', giveBack(TUTOR, WORK, S.thabo));
same(sentTo(v), `/marking/?id=${WORK}&did=returned`, 'after Return');
let N = note(S.thabo).meta;
expect(N.assignment_mark === '22.5' && N.instructor_note === 'Good work.\nSee question 4.' && N.evaluate_time === '2027-02-09 14:10:00' && N.sxp_marked_files.map(f => f.name).join() === 'Marked page 1.jpg,Marked.pdf' && N.sxp_mark_returned > 0 && N.sxp_mark_by === TUTOR && N.sxp_mark_held === undefined, `what is written when it is returned: ${JSON.stringify(N)}`);
same(mails(), ['thabo@example.com | Your marked assignment: Comparing body plans', "nomsa@example.com | Thabo's marked assignment: Comparing body plans"].map(m => m), 'the emails');
const BODY = site().mail.map(m => m.message).join('\n');
expect(!/22\.5|Good work|Marked\.pdf|question 4/.test(BODY) && BODY.includes('Your tutor has marked Comparing body plans and returned it.') && BODY.includes("Thabo's tutor has marked Comparing body plans and returned it.") && BODY.includes(`See it: /assessment/?id=${WORK}&from=assessments`), `the emails carry the mark, the comment or a file: ${BODY}`);
expect(site().mail.every(m => m.to.length === 1), 'an email went to more than one person');
v = visit('marking', [as(TUTOR), ...get({ id: WORK, did: 'returned' })]);
same([toast(v.html), said(v.html), all(v.html)], ['The marked script was returned. The learner was emailed.', '2 to mark. 1 returned.', 'off'], 'the page after Return');
same(lists(v.html), [TODO[0], TODO[1], 'Returned: Thabo Nkosi | 22.5 out of 30. Returned today at 14:10. | Edit(ghost)'], 'the scripts after Return');
// returned a second time: nothing more, nobody emailed again
expect(sentTo(visit('marking', giveBack(TUTOR, WORK, S.thabo))) === `/marking/?id=${WORK}&did=again` && site().mail.length === 2, 'returned twice');
// the learner's page: the mark, the comment and the marked script
v = visit('assessment', [as(LEARNER), ...get({ id: WORK })]);
same(learnerPage(v.html), 'You Got 22.5 Out Of 30 / Marked today at 14:10. | You Got 22.5 Out Of 30 + Feedback From Your Tutor + Your Marked Script + Your Work | IMG Marked page 1.jpg marked=1 + PDF Marked.pdf marked=2', "the learner's page");
expect(v.html.includes('<p class="m">As your tutor marked it.</p>') && v.html.includes('<p>Good work.<br />\nSee question 4.</p>') || v.html.includes('Good work.'), 'the comment or the line under Your Marked Script');
v = visit('assessment', [as(PARENT), ...get({ id: WORK })]);
expect(v.html.includes("<h2>Thabo&#039;s Marked Script</h2><p class=\"m\">As Thabo&#039;s tutor marked it.</p>") || un(v.html).includes("<h2>Thabo's Marked Script</h2><p class=\"m\">As Thabo's tutor marked it.</p>"), "the parent's page has no marked script");
// who opens the returned marked script
for (const [who, ok] of [[LEARNER, true], [PARENT, true], [TUTOR, true], [ADVISOR, true], [STAFF, true], [TUTOR2, false], [AISHA, false]]) {
  v = visit('assessment', [as(who), ...(who === LEARNER || who === PARENT ? get({ id: WORK, marked: 2 }) : marked(WORK, 2))]);
  expect(ok ? v.sent.includes('stand-in for Marked.pdf') && died(v) === '' : !v.sent.includes('stand-in') && (died(v) === 'This file is not yours to open.' || sentTo(v) !== ''), `${who} opening the returned marked script: ${ok ? 'not sent' : 'sent'} ("${died(v) || sentTo(v) || v.sent.slice(0, 40)}")`);
}
// a file that is not there
v = visit('assessment', [as(LEARNER), ...get({ id: WORK, marked: 3 })]);
expect(!v.sent.includes('stand-in'), 'a third file was sent');
// Save And Return in one go, for a learner with no parent on the site
v = visit('marking', mark(TUTOR, WORK, S.aisha, 'give', { mark: '18' }));
same(sentTo(v), `/marking/?id=${WORK}&did=returned`, 'after Save And Return');
N = note(S.aisha).meta;
expect(N.assignment_mark === '18' && N.instructor_note === '' && N.sxp_marked_files.length === 0 && N.sxp_mark_held === undefined, `Save And Return: ${JSON.stringify(N)}`);
same(mails().slice(2), ['aisha@example.com | Your marked assignment: Comparing body plans'], 'the email after Save And Return');
same(lists(visit('marking', [as(TUTOR), ...get({ id: WORK })]).html), [TODO[0], 'Returned: Thabo Nkosi | 22.5 out of 30. Returned today at 14:10. | Edit(ghost)', 'Returned: Aisha Patel | 18 out of 30. Returned today at 14:10. | Edit(ghost)'], 'the scripts after both');

// ---------- Return All Marked ----------
M = team();
begin('Return All Marked', M.site);
expect(sentTo(visit('marking', giveAll(TUTOR, WORK))) === `/marking/?id=${WORK}&did=again`, 'Return All Marked with nothing marked');
visit('marking', mark(TUTOR, WORK, S.kabelo, 'keep', { mark: '25', comment: 'Well done.' }, ['Kabelo marked.pdf']));
visit('marking', mark(ADVISOR, WORK, S.aisha, 'keep', { mark: '18' }));
same(lists(visit('marking', [as(TUTOR), ...get({ id: WORK })]).html), [TODO[2], 'Marked, Not Returned: Kabelo Dlamini | 25 out of 30. Not returned yet. | Edit(ghost)+Return', 'Marked, Not Returned: Aisha Patel | 18 out of 30. Not returned yet. | Edit(ghost)+Return'], 'two marks held');
expect(sentTo(visit('marking', giveAll(TUTOR, WORK, 'nothing'))) === `/marking/?id=${WORK}&did=again` && sentTo(visit('marking', giveAll(TUTOR2, WORK))) === '/marking/' && site().mail.length === 0, 'Return All Marked without the right to');
v = visit('marking', giveAll(TUTOR, WORK));
same(sentTo(v), `/marking/?id=${WORK}&did=all&n=2`, 'after Return All Marked');
expect(note(S.kabelo).meta.assignment_mark === '25' && note(S.kabelo).meta.sxp_marked_files.length === 1 && note(S.aisha).meta.assignment_mark === '18' && note(S.aisha).meta.sxp_mark_by === TUTOR && note(S.thabo).meta.assignment_mark === undefined, 'what Return All Marked wrote');
same(mails().sort(), ['aisha@example.com | Your marked assignment: Comparing body plans', 'kabelo@example.com | Your marked assignment: Comparing body plans'], 'the emails');
v = visit('marking', [as(TUTOR), ...get({ id: WORK, did: 'all', n: 2 })]);
same([toast(v.html), said(v.html), all(v.html)], ['2 marked scripts were returned. The learners were emailed.', '1 to mark. 2 returned.', 'off'], 'the page after Return All Marked');
same(toast(visit('marking', [as(TUTOR), ...get({ id: WORK, did: 'all', n: 1 })]).html), 'The marked script was returned. The learner was emailed.', 'the line for one script');
// every script returned: the assignment moves to Returned
visit('marking', mark(TUTOR, WORK, S.thabo, 'give', { mark: '30' }));
same(lists(visit('marking', [as(TUTOR)]).html), ['To Mark: (You are all caught up.)', `Returned: Comparing body plans | ${LS}. 3 returned. | View(ghost)`], 'the lists once every script is returned');

// ---------- a returned mark corrected ----------
M = team();
begin('a returned mark corrected', M.site);
visit('marking', mark(TUTOR, WORK, S.thabo, 'give', { mark: '22.5', comment: 'Good work.' }, ['Marked page 1.jpg', 'Marked.pdf']));
const FIRST = note(S.thabo).meta;
v = visit('marking', [as(STAFF), ...get({ id: WORK, script: S.thabo })]);
expect(sheet(v.html).startsWith('Edit Mark | Thabo Nkosi |') && sheet(v.html).endsWith('| 22.5 | Good work. | IMG Marked page 1.jpg marked=1 + PDF Marked.pdf marked=2 | Close+Save Changes | Out of 30.'), `the form of a returned mark: ${sheet(v.html)}`);
v = visit('marking', mark(STAFF, WORK, S.thabo, 'keep', { mark: '24', comment: 'Good work. Question 4 was right after all.', keep: [FIRST.sxp_marked_files[0].file] }, ['Marked again.pdf']), '2027-02-10T09:00');
same(sentTo(v), `/marking/?id=${WORK}&did=changed`, 'after Save Changes');
N = note(S.thabo).meta;
expect(N.assignment_mark === '24' && N.instructor_note === 'Good work. Question 4 was right after all.' && N.sxp_marked_files.map(f => f.name).join() === 'Marked page 1.jpg,Marked again.pdf' && N.evaluate_time === FIRST.evaluate_time && N.sxp_mark_returned === FIRST.sxp_mark_returned && N.sxp_mark_changed > N.sxp_mark_returned && N.sxp_mark_held === undefined, `a corrected mark: ${JSON.stringify(N)}`);
expect(keptFiles().length === 2 && !keptFiles().includes(FIRST.sxp_marked_files[1].file), 'the file taken away is still on the disk');
same(site().mail.length, 2, 'emails after a correction (the two from when it was returned)');
same(toast(visit('marking', [as(STAFF), ...get({ id: WORK, did: 'changed' })]).html), 'Changes saved.', 'the line after Save Changes');
same(learnerPage(visit('assessment', [as(LEARNER), ...get({ id: WORK })], '2027-02-10T09:05').html), 'You Got 24 Out Of 30 / Marked on Tuesday 9 February at 14:10. | You Got 24 Out Of 30 + Feedback From Your Tutor + Your Marked Script + Your Work | IMG Marked page 1.jpg marked=1 + PDF Marked again.pdf marked=2', "the learner's page after the correction");
// every file taken away: the learner's page has no Marked Script card
visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', { mark: '24' }));
expect(note(S.thabo).meta.sxp_marked_files.length === 0 && keptFiles().length === 0 && !visit('assessment', [as(LEARNER), ...get({ id: WORK })]).html.includes('Marked Script'), 'a marked script with every file taken away');

// ---------- Home ----------
M = team();
begin("Home's row for a tutor", M.site);
same(home(visit('dashboard', [as(TUTOR)]).html), ['3 Scripts To Mark | Handed in for Comparing body plans. | Open Marking /marking/'], "the tutor's Home");
same(home(visit('dashboard', [as(TUTOR2)]).html), ['1 Script To Mark | Handed in for Number patterns investigation. | Open Marking /marking/'], "the other tutor's Home");
same(home(visit('dashboard', [as(ADVISOR)]).html), [], "a Subject Advisor's Home");
same(home(visit('dashboard', [as(STAFF)]).html), [], "a director's Home");
visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', { mark: '20' }));
visit('marking', mark(TUTOR, WORK, S.aisha, 'give', { mark: '20' }));
same(home(visit('dashboard', [as(TUTOR)]).html), ['1 Script To Mark | Handed in for Comparing body plans. | Open Marking /marking/'], 'Home once two are marked');
visit('marking', mark(TUTOR, WORK, S.kabelo, 'keep', { mark: '20' }));
same(home(visit('dashboard', [as(TUTOR)]).html), [], 'Home once every script has a mark');
// a tutor of both courses, with scripts waiting in two assignments
save((s => { s.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics']), String(M.ids['Life Sciences'])] }; s.submissions.find(n => n.comment_ID === S.kabelo).meta.sxp_mark_held = undefined; delete s.submissions.find(n => n.comment_ID === S.kabelo).meta.sxp_mark_held; return s; })(site()));
same(home(visit('dashboard', [as(TUTOR2)]).html), ['2 Scripts To Mark | Handed in for your assignments. | Open Marking /marking/'], 'Home with two assignments waiting');

// ---------- the edges ----------
M = team(m => {
  // handed in again after the first try: the newer note is the script
  S.again = handIn(m, WORK, KABELO, gmt(9, 8, 30), ['Body plans second try.pdf']);
});
begin('the edges', M.site);
v = visit('marking', [as(TUTOR), ...get({ id: WORK })]);
same(lists(v.html), [TODO[1], TODO[2], 'To Mark: Kabelo Dlamini | Handed in today at 08:30. 1 file. | Mark'], 'work handed in again');
expect(sheet(visit('marking', [as(TUTOR), ...get({ id: WORK, script: S.kabelo })]).html) === '' && sentTo(visit('marking', mark(TUTOR, WORK, S.kabelo, 'keep', { mark: '20' }))) === `/marking/?id=${WORK}&did=again`, 'the older try can still be marked');
// a mark given on Tutor LMS's own screen counts as returned; its words are plain text in the form
v = visit('marking', [as(TUTOR2), ...get({ id: QUADS })]);
same(lists(v.html), ['Returned: Thabo Nkosi | 33 out of 40. Returned on Thursday 4 February at 15:10. | Edit(ghost)'], "a mark given on Tutor LMS's own screen");
const OLD = M.site.submissions.find(n => n.comment_post_ID === QUADS).comment_ID;
v = visit('marking', [as(TUTOR2), ...get({ id: QUADS, script: OLD })]);
expect(sheet(v.html).includes('| 33 | Well done, Thabo. Your factorising is accurate') && !/&lt;p&gt;|<p>Well done/.test(part(v.html, '<textarea id="mk-note"', '</textarea>')) && sheet(v.html).includes('Close+Save Changes | Out of 40.'), `the form of a mark given on Tutor LMS: ${sheet(v.html)}`);
// an assignment with no total marks: it says so, and a mark is refused
save((s => { s.meta[WORK].assignment_option = Object.assign({}, s.meta[WORK].assignment_option, { total_mark: 0 }); return s; })(site()));
v = visit('marking', [as(TUTOR), ...get({ id: WORK })]);
same(sub(v.html), `${LS}. No total marks set yet.`, 'an assignment with no total marks');
v = visit('marking', mark(TUTOR, WORK, S.thabo, 'keep', { mark: '20' }));
same(errs(v.html), ['This assignment has no total marks yet. Set them in Tutor LMS first.'], 'a mark for an assignment with no total');
expect(sheet(v.html).endsWith('| This assignment has no total marks yet.'), `the hint with no total: ${sheet(v.html)}`);

console.log(`marking cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
