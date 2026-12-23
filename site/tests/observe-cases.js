// Session observations (owner, 5 Dec: "Session observation" is among a Subject Advisor's work; 23 Dec: build "the
// observation form", properly), checked with the WordPress stand-in (shim.php). No browser is needed.
// The dashboard page /observations/ (the plugin's inc/observe.php, the theme's page-observations.php).
// This plays who gets the page; Observe A Lesson with everything it refuses and whose lessons each person may
// observe; the form saved as a draft, sent with a part missing, and submitted, with the email and the Task Log line;
// who reads a submitted observation and the note of when the tutor first did; a director observing, the follow-up
// list and Home's row; and a draft removed.
// Usage: node site/tests/observe-cases.js <theme folder> <folder for the output>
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
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', 'vas=on', `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr };
}
const site = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), `${what}: ${JSON.stringify(got)}`);
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const sub = html => un((html.match(/<p class="sub"[^>]*>([^<]*)<\/p>/) || [])[1] || '');
const h1 = html => un((html.match(/<h1[^>]*>([^<]*)<\/h1>/) || [])[1] || '');
// each list on the page: "Title: name | line | [New ]View(ghost) ?id=7", or "Title: (the words for an empty list)"
const lists = html => html.split('<section class="sec">').slice(1).flatMap(s => {
  const t = (s.match(/<h2>([^<]*)<\/h2>/) || [])[1];
  const rows = [...s.matchAll(/<li class="as-row"><div class="ic"[^>]*>[^<]*<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act">(<span class="state wait">([^<]*)<\/span>)?<a class="btn( btn-ghost)?" href="([^"]*)">([^<]*)<\/a>/g)]
    .map(m => `${t}: ${un(m[1])} | ${un(m[2])} | ${m[4] ? m[4] + ' ' : ''}${m[7]}${m[5] ? '(ghost)' : ''} ${un(m[6]).replace(/^.*\?/, '?')}`);
  const none = (s.match(/<div class="card ann-none">([^<]*)<\/div>/) || [])[1];
  return rows.length ? rows : [`${t}: (${un(none || '')})`];
});
const button = html => /<a class="btn btn-blue" id="ob-new" href="[^"]*\?new=1">Observe A Lesson<\/a>/.test(html);
const sheet = html => part(html, 'id="ob-sheet"', '</form>');
const options = html => [...part(sheet(html), '<select id="o-tutor"', '</select>').matchAll(/<option value="([^"]*)"( selected[^>]*)?>([^<]*)<\/option>/g)].map(m => `${m[1]}${m[2] ? '*' : ''} ${un(m[3])}`);
const errs = html => [...html.matchAll(/<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => un(m[1]));
const toast = html => un((html.match(/<div class="[^"]*" id="(?:ob|list)" data-said="([^"]*)"/) || [])[1] || '');
const say = html => un((html.match(/<p class="say" id="ob-say" role="status">([^<]*)<\/p>/) || [])[1] || '');
const missCard = html => (html.match(/<div class="card as-card as-q miss" id="(c\d)"/) || [])[1] || '';
const result = html => { const m = html.match(/<div class="card as-card as-result"><div><h2>([^<]*)<\/h2><p class="m">([^<]*)<\/p>(?:<p class="m ob-read">([^<]*)<\/p>)?/); return m ? un(`${m[1]} | ${m[2]}${m[3] ? ' | ' + m[3] : ''}`) : ''; };
const marks = html => [...html.matchAll(/<div class="row right"><span class="mark">.*?<\/span>([^<]*)<small>(\d) out of 5<\/small><\/div><\/div>\s*(?:<p class="why">([^<]*)<\/p>)?/g)].map(m => `${m[2]}${m[3] ? ' ' + un(m[3]) : ''}`);
const mails = () => site().mail.map(m => `${m.to.join(',')} | ${m.subject}`);
const records = () => Object.entries(site().posts).filter(([, p]) => p.type === 'sxp_observe').map(([id]) => +id);
const meta = (id, key) => site().meta[id]['_sxp_' + key];
const home = html => [...html.matchAll(/<li class="as-row"><div class="ic n">(\d+)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="btn[^"]*" href="([^"]*)">([^<]*)<\/a>/g)].map(m => `${m[1]} ${un(m[2])} | ${un(m[3])} | ${m[5]} ${un(m[4])}`);

const STAFF = 1, LEARNER = 21, TUTOR = 31, TUTOR2 = 32, PARENT = 41, ADVISOR = 51, VA = 61, PVA = 62;
const as = who => `user=${{ [STAFF]: 'staff', [PVA]: 'pva', [VA]: 'va', [TUTOR]: 'tutor', [TUTOR2]: 'tutor2', [ADVISOR]: 'advisor', [LEARNER]: 'learner', [PARENT]: 'parent' }[who]}`;
const get = o => Object.entries(o).map(([k, x]) => `get=${k}:${x}`);
const LS = 'caps-11-life-sciences', MA = 'caps-11-mathematics';
const fields = o => Object.entries(o).map(([k, x]) => `post=${k}:${x}`);
const start = (who, pair, lesson, code) => [as(who), ...get({ new: 1 }), ...fields({ sxp_observe: 'start', pair, lesson, code: code || md5(`sxp_observe_start_${who}_0`) })];
// the form as it is sent: ratings and notes by place, then the rest
const form = (who, id, wish, f = {}, code) => [as(who), ...get({ id }), ...fields({ sxp_observe: wish, id, code: code || md5(`sxp_observe_save_${who}_${id}`),
  ...Object.fromEntries((f.ratings || []).flatMap((r, i) => r ? [[`rating_${i}`, r]] : [])), ...Object.fromEntries((f.notes || []).flatMap((n, i) => n ? [[`note_${i}`, n]] : [])),
  ...(f.well ? { well: f.well } : {}), ...(f.work ? { work: f.work } : {}), ...(f.outcome != null ? { outcome: f.outcome } : {}) })];
const drop = (who, id, code) => [as(who), ...get({ id }), ...fields({ sxp_observe: 'remove', id, code: code || md5(`sxp_observe_remove_${who}_${id}`) })];
const newId = v => +((sentTo(v).match(/[?&]id=(\d+)/) || [])[1] || 0);
const WHOLE = { ratings: [4, 5, 4, 4, 3], notes: ['The class plan was posted and followed.', '', '', '', 'The lesson ran ten minutes over.'], well: 'Clear explanations of the plant groups.', work: 'Keep an eye on the time.', outcome: 0 };

// The mock's two courses, a director, a VA and a Payments VA, two tutors with a course each, and a Subject Advisor
// with Life Sciences ticked. Mathematics has no Subject Advisor.
function team(more = () => {}) {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  M.site.usermeta[STAFF] = { sxp_director: '1' };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'office@example.com', packages_on: '1', first_day: '2027-01-18' };
  more(M);
  return M;
}

// ---------- who gets the page ----------
let M = team();
begin('who gets the page', M.site);
let v;
for (const [who, line] of [[TUTOR, 'What your Subject Advisor saw in your live lessons.'], [ADVISOR, 'What you saw in the live lessons of your subject.'], [STAFF, "What the Subject Advisors saw in each tutor's live lessons."]]) {
  v = visit('observations', [as(who)]);
  expect(h1(v.html) === 'Observations' && menu(v.html).split(',').includes('observations'), `${who} does not get Observations`);
  same(sub(v.html), line, `the line under the heading for ${who}`);
  expect(button(v.html) === (who !== TUTOR), `Observe A Lesson for ${who}`);
}
same(lists(visit('observations', [as(TUTOR)]).html), ['Your Observations: (No lesson of yours has been observed yet.)'], 'a tutor with nothing yet');
same(lists(visit('observations', [as(ADVISOR)]).html), ['Submitted: (No observations submitted yet.)'], 'a Subject Advisor with nothing yet');
same(lists(visit('observations', [as(STAFF)]).html), ['Submitted: (No observations submitted yet.)'], 'a director with nothing yet');
for (const who of [VA, PVA, LEARNER, PARENT]) {
  v = visit('observations', [as(who)]);
  expect(sentTo(v) !== '' && h1(v.html) !== 'Observations', `${who} is not sent away from Observations`);
  expect(!menu(visit('dashboard', [as(who)]).html).split(',').includes('observations'), `${who} has Observations in the menu`);
}
// a tutor, a Subject Advisor and a director keep the rest of their menu
same(menu(visit('dashboard', [as(ADVISOR)]).html).split(',').filter(k => ['atp', 'observations', 'overview'].includes(k)), ['atp', 'observations'], 'where Observations sits in the menu');

// a Subject Advisor with no subject, and one whose subject has no tutor yet, are told why there is no button
M = team(m => { m.site.usermeta[ADVISOR] = {}; });
begin('nobody to observe', M.site);
v = visit('observations', [as(ADVISOR)]);
expect(!button(v.html), 'a Subject Advisor with no subject has the button');
same(lists(v.html), ['Submitted: (No subject is set on your account yet, so there is no lesson for you to observe. Please ask a director to set your subjects.)'], 'with no subject');
expect(sheet(visit('observations', [as(ADVISOR), ...get({ new: 1 })]).html) === '', 'the form opens with nobody to observe');
M = team(m => { m.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Physical Sciences'] }; });
begin('a subject with no tutor', M.site);
same(lists(visit('observations', [as(ADVISOR)]).html), ['Submitted: (No tutor is on a course of your subjects yet, so there is no lesson to observe.)'], 'with no tutor');

// ---------- Observe A Lesson ----------
M = team();
begin('starting an observation', M.site);
v = visit('observations', [as(ADVISOR), ...get({ new: 1 })]);
expect(/<h2 id="team-title">Observe A Lesson<\/h2>/.test(sheet(v.html)), 'the form does not open');
same(options(v.html), [`${TUTOR}|${LS} Sipho Mokoena, CAPS Grade 11 Life Sciences`], "whose lessons the Subject Advisor may observe");
expect(/id="o-lesson" name="lesson" type="date" value="2027-02-09" max="2027-02-09"/.test(v.html), 'the day does not start on today');
same(options(visit('observations', [as(STAFF), ...get({ new: 1 })]).html), [`${TUTOR2}|${MA} Kagiso Molefe, CAPS Grade 11 Mathematics`, `${TUTOR}|${LS} Sipho Mokoena, CAPS Grade 11 Life Sciences`], 'whose lessons a director may observe');
expect(sheet(visit('observations', [as(TUTOR), ...get({ new: 1 })]).html) === '', 'a tutor gets the form');
// everything it refuses, in the form's own words
for (const [pair, lesson, line] of [
  [`${TUTOR}|${LS}`, '', 'Choose the day of the lesson.'],
  [`${TUTOR}|${LS}`, '2027-02-30', 'Choose the day of the lesson.'],
  [`${TUTOR}|${LS}`, '2027-02-10', 'Choose a day that has been.'],
  [`${TUTOR}|${LS}`, '2026-02-01', 'Choose a day within the last year.'],
  [`${TUTOR2}|${MA}`, '2027-02-08', 'Choose the tutor and the course.'],
  [`${TUTOR}|caps-12-life-sciences`, '2027-02-08', 'Choose the tutor and the course.'],
  [`${ADVISOR}|${LS}`, '2027-02-08', 'Choose the tutor and the course.'],
]) {
  v = visit('observations', start(ADVISOR, pair, lesson));
  same(errs(v.html), [line], `refusing ${pair} on ${lesson || 'no day'}`);
  expect(sheet(v.html) !== '' && sentTo(v) === '', `the form does not stay open for ${pair} on ${lesson}`);
}
// what was chosen is kept
v = visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-10'));
expect(/name="lesson" type="date" value="2027-02-10"/.test(v.html) && options(v.html)[0].includes('*'), 'what was chosen is not kept');
same(errs(visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-08', 'wrong')).html), ['This page was open for a long time. Please try again.'], 'a code that is not right');
visit('observations', start(TUTOR, `${TUTOR}|${LS}`, '2027-02-08'));
visit('observations', start(VA, `${TUTOR}|${LS}`, '2027-02-08'));
same(records(), [], 'what the refusals kept');
// started: the form opens on it, as a draft of its writer's alone
v = visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-08'));
const A1 = newId(v);
expect(A1 > 0 && records().length === 1, `the observation was not started (${sentTo(v)})`);
same([meta(A1, 'course'), meta(A1, 'tutor'), meta(A1, 'by'), meta(A1, 'lesson'), meta(A1, 'state'), meta(A1, 'at')], [LS, String(TUTOR), String(ADVISOR), '2027-02-08', 'draft', ''], 'the draft as kept');
same(errs(visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-08')).html), ['You have an observation of this lesson already.'], 'the same lesson twice');
expect(newId(visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-09'))) > A1, 'a lesson of today cannot be observed');
v = visit('observations', [as(ADVISOR)]);
same(lists(v.html), [`Drafts: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Tuesday 9 February. Not submitted yet. | Continue ?id=${A1 + 1}`, `Drafts: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. Not submitted yet. | Continue ?id=${A1}`, 'Submitted: (No observations submitted yet.)'], "the Subject Advisor's lists");
v = visit('observations', [as(ADVISOR), ...get({ id: A1 })]);
same([h1(v.html), sub(v.html)], ['Sipho Mokoena', 'CAPS Grade 11 Life Sciences. Lesson of Monday 8 February.'], 'the heading of the form');
expect(/Fill this in after the lesson\. Sipho Mokoena is emailed when you submit it, and reads all of it\./.test(v.html), 'the line at the top of the form');
same([...v.html.matchAll(/<div class="card as-card as-q" id="c\d"(?: data-t="[^"]*")?><h2>([^<]*)<\/h2>/g)].map(m => m[1]), ['Lesson Preparation', 'Subject Knowledge', 'Communication Skills', 'Learner-Centred Approach', 'Use Of The Online Classroom', 'What Went Well', 'What To Work On', 'Outcome'], 'the parts of the form');
// a draft is its writer's alone
for (const who of [TUTOR, STAFF, TUTOR2]) {
  expect(sentTo(visit('observations', [as(who), ...get({ id: A1 })])).endsWith('/observations/'), `${who} opens a draft that is not theirs`);
  expect(!lists(visit('observations', [as(who)]).html).some(r => r.includes('Not submitted yet')), `${who} sees a draft that is not theirs`);
}
same(home(visit('dashboard', [as(TUTOR)]).html).filter(r => /Observation/.test(r)), [], 'Home for the tutor while it is a draft');

// ---------- the form: a draft, a part missing, submitted ----------
M = team();
begin('filling it in', M.site);
const B = newId(visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-08')));
v = visit('observations', form(ADVISOR, B, 'draft', { ratings: [4], notes: ['The class plan was posted.'], well: 'Calm and clear.' }));
expect(/[?&]id=\d+&did=draft$/.test(sentTo(v).replace(/&#038;|&amp;/g, '&')), `a draft does not save (${sentTo(v)})`);
v = visit('observations', [as(ADVISOR), ...get({ id: B, did: 'draft' })]);
same(toast(v.html), 'Draft saved.', 'the line after a draft');
expect(/name="rating_0" value="4" checked/.test(v.html) && />The class plan was posted\.<\/textarea>/.test(v.html) && />Calm and clear\.<\/textarea>/.test(v.html), 'the draft is not shown as it was saved');
expect(!/name="rating_1" value="\d" checked/.test(v.html), 'a rating that was not given is ticked');
// each part still missing is asked for in turn, and what is filled in is kept
const steps = [
  [{}, 'c0', 'Please rate Lesson Preparation first.'],
  [{ ratings: [4] }, 'c1', 'Please rate Subject Knowledge first.'],
  [{ ratings: [4, 5, 9, 4, 3] }, 'c2', 'Please rate Communication Skills first.'],
  [{ ratings: [4, 5, 4, 4, 3] }, 'c5', 'Please say what went well.'],
  [{ ratings: [4, 5, 4, 4, 3], well: 'Clear.' }, 'c6', 'Please say what to work on.'],
  [{ ratings: [4, 5, 4, 4, 3], well: 'Clear.', work: 'The time.' }, 'c7', 'Please choose the outcome.'],
  [{ ratings: [4, 5, 4, 4, 3], well: 'Clear.', work: 'The time.', outcome: 7 }, 'c7', 'Please choose the outcome.'],
];
for (const [f, card, line] of steps) {
  v = visit('observations', form(ADVISOR, B, 'send', f));
  expect(/did=missing$/.test(sentTo(v)), `a form with a part missing is not kept as a draft (${sentTo(v)})`);
  v = visit('observations', [as(ADVISOR), ...get({ id: B, did: 'missing' })]);
  same([missCard(v.html), say(v.html)], [card, line], 'what is asked for');
}
same([meta(B, 'state'), site().mail.length], ['draft', 0], 'after the tries');
// nobody else saves it, and a code that is not right saves nothing
visit('observations', form(STAFF, B, 'send', WHOLE));
visit('observations', form(TUTOR, B, 'send', WHOLE));
v = visit('observations', form(ADVISOR, B, 'send', WHOLE, 'wrong'));
expect(/did=again$/.test(sentTo(v)) && meta(B, 'state') === 'draft', 'a code that is not right saves the form');
same(toast(visit('observations', [as(ADVISOR), ...get({ id: B, did: 'again' })]).html), 'That did not save. Please try again.', 'the line when it did not save');
// submitted
v = visit('observations', form(ADVISOR, B, 'send', WHOLE));
expect(/did=sent$/.test(sentTo(v)), `the observation is not submitted (${sentTo(v)})`);
same([meta(B, 'state'), +meta(B, 'at') > 0, meta(B, 'read')], ['sent', true, ''], 'the observation as kept');
same(mails(), ['sipho@example.com | Your lesson was observed: CAPS Grade 11 Life Sciences'], 'who is emailed');
expect(/Palesa Khumalo observed your live lesson of Monday 8 February for CAPS Grade 11 Life Sciences\./.test(site().mail[0].message) && /Read it: \S*\/observations\/\?id=\d+/.test(site().mail[0].message), 'what the email says');
expect(!/out of 25|Keep an eye|Clear explanations|Meets the standard|@example\.com|teams\.microsoft/.test(site().mail[0].message), 'the email carries a rating, a comment or an address');
v = visit('observations', [as(ADVISOR), ...get({ id: B, did: 'sent' })]);
same(toast(v.html), 'Your observation was submitted.', 'the line after submitting');
same(result(v.html), '20 Out Of 25 | Meets the standard. Observed by Palesa Khumalo today at 14:10. | Not read by the tutor yet.', 'the result');
same(marks(v.html), ['4 The class plan was posted and followed.', '5', '4', '4', '3 The lesson ran ten minutes over.'], 'each rating with its note');
expect(/<h2>What Went Well<\/h2><p class="why">Clear explanations of the plant groups\.<\/p>/.test(v.html) && /<h2>What To Work On<\/h2><p class="why">Keep an eye on the time\.<\/p>/.test(v.html), 'the two summaries');
expect(!/id="ob-form"/.test(v.html), 'a submitted observation still has its form');
// it cannot be changed or removed
v = visit('observations', form(ADVISOR, B, 'send', { ...WHOLE, outcome: 2 }));
visit('observations', drop(ADVISOR, B));
same([meta(B, 'state'), JSON.parse(meta(B, 'form')).outcome, site().mail.length], ['sent', 0, 1], 'a submitted observation changed');
// its line in the Subject Advisor's task log, once
v = visit('task-log', [as(ADVISOR)]);
expect(un(v.html).includes('Session observation with written report: CAPS Grade 11 Life Sciences, Sipho Mokoena, lesson of Monday 8 February'), 'the Task Log has no line for the observation');
expect(/Added from Observations/.test(v.html) && (v.html.match(/Session observation with written report/g) || []).length === 1, 'the Task Log line is not marked, or is there twice');

// ---------- who reads it ----------
begin('reading it', site());
same(home(visit('dashboard', [as(TUTOR)]).html).filter(r => /Observation/.test(r)).map(r => r.replace(/https?:\/\/[^/]*/, '')), ['1 Observation To Read | Palesa Khumalo observed your lesson of Monday 8 February. | Open Observations /observations/'], 'Home for the tutor');
same(lists(visit('observations', [as(TUTOR)]).html), [`Your Observations: CAPS Grade 11 Life Sciences | Lesson of Monday 8 February. 20 out of 25. Meets the standard. Observed by Palesa Khumalo. | New View ?id=${B}`], "the tutor's list");
same(lists(visit('observations', [as(ADVISOR)]).html), [`Submitted: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 20 out of 25. Meets the standard. Not read by the tutor yet. | View(ghost) ?id=${B}`], "the Subject Advisor's list");
// the Subject Advisor and a director opening it is not the tutor reading it
visit('observations', [as(STAFF), ...get({ id: B })]);
same(meta(B, 'read'), '', 'read, before the tutor opened it');
v = visit('observations', [as(TUTOR), ...get({ id: B })], '2027-02-10T08:05');
same([h1(v.html), sub(v.html)], ['CAPS Grade 11 Life Sciences', 'Lesson of Monday 8 February.'], "the tutor's heading");
same(result(v.html), '20 Out Of 25 | Meets the standard. Observed by Palesa Khumalo on Tuesday 9 February at 14:10.', "the tutor's result");
expect(+meta(B, 'read') > 0, 'the page does not keep when the tutor opened it');
const READ = meta(B, 'read');
visit('observations', [as(TUTOR), ...get({ id: B })], '2027-02-11T09:00');
same(meta(B, 'read'), READ, 'the first time the tutor opened it');
same(home(visit('dashboard', [as(TUTOR)], '2027-02-10T08:10').html).filter(r => /Observation/.test(r)), [], 'Home once it is read');
same(lists(visit('observations', [as(TUTOR)], '2027-02-10T08:10').html), [`Your Observations: CAPS Grade 11 Life Sciences | Lesson of Monday 8 February. 20 out of 25. Meets the standard. Observed by Palesa Khumalo. | View(ghost) ?id=${B}`], "the tutor's list once read");
same(lists(visit('observations', [as(ADVISOR)], '2027-02-10T08:10').html), [`Submitted: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 20 out of 25. Meets the standard. Read by the tutor today at 08:05. | View(ghost) ?id=${B}`], "the Subject Advisor's list once read");
expect(result(visit('observations', [as(ADVISOR), ...get({ id: B })], '2027-02-10T08:10').html).endsWith('| Read by Sipho Mokoena today at 08:05.'), 'the Subject Advisor is not told the tutor read it');
same(lists(visit('observations', [as(STAFF)], '2027-02-10T08:10').html), [`Submitted: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 20 out of 25. Meets the standard. Observed by Palesa Khumalo. | View(ghost) ?id=${B}`], "a director's list");
// nobody else opens it
for (const who of [TUTOR2, VA, PVA, LEARNER, PARENT]) {
  v = visit('observations', [as(who), ...get({ id: B })]);
  expect(sentTo(v) !== '' && !/Out Of 25/.test(v.html), `${who} opens the observation`);
}

// ---------- a director observes; the follow-up list; Home's row ----------
M = team();
begin('a director observes', M.site);
const C1 = newId(visit('observations', start(STAFF, `${TUTOR2}|${MA}`, '2027-02-03')));
v = visit('observations', form(STAFF, C1, 'send', { ratings: [2, 4, 3, 2, 2], well: 'The content was correct.', work: 'Use the writing pad.', outcome: 2 }));
expect(/did=sent$/.test(sentTo(v)), `a director's observation is not submitted (${sentTo(v)})`);
same(mails(), ['kagiso.molefe@example.com | Your lesson was observed: CAPS Grade 11 Mathematics'], 'who is emailed');
expect(/^Site Owner observed your live lesson of Wednesday 3 February for CAPS Grade 11 Mathematics\./.test(site().mail[0].message), 'who the email names');
same(lists(visit('observations', [as(STAFF)]).html), [`Follow-Up Needed: Kagiso Molefe | CAPS Grade 11 Mathematics. Lesson of Wednesday 3 February. 13 out of 25. Follow-up observation needed. Observed by Site Owner. | View ?id=${C1}`, `Submitted: Kagiso Molefe | CAPS Grade 11 Mathematics. Lesson of Wednesday 3 February. 13 out of 25. Follow-up observation needed. Observed by Site Owner. | View(ghost) ?id=${C1}`], "a director's lists");
// the Life Sciences Subject Advisor has nothing of Mathematics
same(lists(visit('observations', [as(ADVISOR)]).html), ['Submitted: (No observations submitted yet.)'], 'another subject for the Subject Advisor');
expect(sentTo(visit('observations', [as(ADVISOR), ...get({ id: C1 })])) !== '', "the Subject Advisor opens another subject's observation");
// a later lesson observed: the follow-up is done
const C2 = newId(visit('observations', start(STAFF, `${TUTOR2}|${MA}`, '2027-02-08')));
same(lists(visit('observations', [as(STAFF)]).html).map(r => r.split(':')[0]), ['Drafts', 'Follow-Up Needed', 'Submitted'], 'with a draft of the follow-up');
visit('observations', form(STAFF, C2, 'send', { ratings: [4, 4, 4, 3, 4], well: 'The writing pad was used throughout.', work: 'Leave time for questions.', outcome: 0 }), '2027-02-09T15:00');
same(lists(visit('observations', [as(STAFF)], '2027-02-09T15:05').html).map(r => r.split(' | ')[0]), ['Submitted: Kagiso Molefe', 'Submitted: Kagiso Molefe'], 'once the follow-up was observed');
same(home(visit('dashboard', [as(TUTOR2)], '2027-02-09T15:05').html).filter(r => /Observation/.test(r)).map(r => r.replace(/https?:\/\/[^/]*/, '')), ['2 Observations To Read | Site Owner observed your lesson of Monday 8 February. There are more. | Open Observations /observations/'], 'Home with two to read');
// a director keeps no task log, so no line is added anywhere
expect(!JSON.stringify(site().usermeta).includes('Session observation with written report') && !JSON.stringify(site().options).includes('Session observation with written report'), 'a task log line was added for a director');
// the other tutor has none of it
same(lists(visit('observations', [as(TUTOR)]).html), ['Your Observations: (No lesson of yours has been observed yet.)'], 'the other tutor');

// ---------- a draft removed ----------
M = team();
begin('a draft removed', M.site);
const D = newId(visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-08')));
v = visit('observations', [as(ADVISOR), ...get({ id: D })]);
expect(/<button class="quiet warn" type="submit" id="ob-drop" form="ob-sure">Remove Draft<\/button>/.test(v.html), 'Remove Draft is not on the form');
v = visit('observations', [as(ADVISOR), ...get({ id: D, sure: 1 })]);
expect(/<button class="quiet warn" type="submit" id="ob-drop" form="ob-gone">Remove It For Good<\/button>/.test(v.html), 'removing does not ask once more');
visit('observations', drop(ADVISOR, D, 'wrong'));
visit('observations', drop(STAFF, D));
visit('observations', drop(TUTOR, D));
same(records(), [D], 'a draft removed by someone else, or with a code that is not right');
v = visit('observations', drop(ADVISOR, D));
expect(sentTo(v).endsWith('/observations/') && records().length === 0, `the draft is not removed (${sentTo(v)})`);
same(lists(visit('observations', [as(ADVISOR)]).html), ['Submitted: (No observations submitted yet.)'], 'the lists once it is removed');
same(site().mail.length, 0, 'emails about a draft');

console.log(`observation cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
