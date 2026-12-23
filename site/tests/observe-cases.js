// Lesson observations, after the owner's Lesson Observation form (23 Dec: "the report is mostly to us directors from
// the subject advisor"), checked with the WordPress stand-in (shim.php). No browser is needed.
// The dashboard page /observations/ (the plugin's inc/observe.php, the theme's page-observations.php).
// This plays who gets the page; Observe A Lesson with everything it refuses and whose lessons each person may
// observe; the form saved as a draft, sent with a part missing, and submitted, with the email to the directors and
// the Task Log line; who reads a submitted report and the note of when a director first did; a director sharing it
// with the tutor, and the tutor reading it; a director observing; a Subject Advisor who is observed; and a draft
// removed.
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
// the top of a report: "14 Of 16 Ticked | Observed by … | Read by … | Shared with …"
const result = html => { const m = html.match(/<div class="card as-card as-result"><div><h2>([^<]*)<\/h2><p class="m">([^<]*)<\/p>((?:<p class="m ob-read"[^>]*>[^<]*<\/p>)*)/); return m ? un([m[1], m[2], ...[...m[3].matchAll(/>([^<]+)<\/p>/g)].map(x => x[1])].join(' | ')) : ''; };
const facts = html => [...html.matchAll(/<div><dt>([^<]*)<\/dt><dd>([^<]*)<\/dd><\/div>/g)].map(m => un(`${m[1]}: ${m[2]}`));
// each list of the report: "Slide Material: 8 of 9 ticked. 111111110"
const groups = html => html.split('<div class="card as-card as-q"><h2>').slice(1).filter(c => c.includes('<ul class="ob-ticks">')).map(c => `${c.match(/^([^<]*)<\/h2><p class="m">([^<]*)<\/p>/).slice(1).join(': ')} ${[...c.matchAll(/<li( class="on")?><span class="mark">/g)].map(m => (m[1] ? 1 : 0)).join('')}`);
const shareBtn = html => { const m = html.match(/<button class="btn( btn-ghost)?" type="submit" id="ob-share" form="([^"]*)"[^>]*>([^<]*)<\/button>/); return m ? `${m[3]}${m[1] ? '(ghost)' : ''} ${m[2]}` : ''; };
const mails = () => site().mail.map(m => `${m.to.join(',')} | ${m.subject}`);
const records = () => Object.entries(site().posts).filter(([, p]) => p.type === 'sxp_observe').map(([id]) => +id);
const meta = (id, key) => site().meta[id]['_sxp_' + key];
const home = html => [...html.matchAll(/<li class="as-row"><div class="ic n">(\d+)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="btn[^"]*" href="([^"]*)">([^<]*)<\/a>/g)].map(m => `${m[1]} ${un(m[2])} | ${un(m[3])} | ${m[5]} ${un(m[4])}`);

const STAFF = 1, LEARNER = 21, TUTOR = 31, TUTOR2 = 32, PARENT = 41, ADVISOR = 51, VA = 61, PVA = 62;
const as = who => `user=${{ [STAFF]: 'staff', [PVA]: 'pva', [VA]: 'va', [TUTOR]: 'tutor', [TUTOR2]: 'tutor2', [ADVISOR]: 'advisor', [LEARNER]: 'learner', [PARENT]: 'parent' }[who]}`;
const get = o => Object.entries(o).map(([k, x]) => `get=${k}:${x}`);
const LS = 'caps-11-life-sciences', MA = 'caps-11-mathematics';
const DIRECTOR = 'owner@example.com'; // the one administrator ticked as a director
const fields = o => Object.entries(o).map(([k, x]) => `post=${k}:${x}`);
const start = (who, pair, lesson, code) => [as(who), ...get({ new: 1 }), ...fields({ sxp_observe: 'start', pair, lesson, code: code || md5(`sxp_observe_start_${who}_0`) })];
// the form as it is sent: the lesson's details, a 1 for each line that is ticked, and the comments
const form = (who, id, wish, f = {}, code) => [as(who), ...get({ id }), ...fields({ sxp_observe: wish, id, code: code || md5(`sxp_observe_save_${who}_${id}`),
  ...Object.fromEntries(['topic', 'number', 'hours', 'time', 'comments'].flatMap(k => f[k] != null ? [[k, f[k]]] : [])),
  ...Object.fromEntries((f.ticks || []).flatMap((g, i) => g.flatMap((t, k) => t ? [[`tick_${i}_${k}`, 1]] : []))) })];
const drop = (who, id, code) => [as(who), ...get({ id }), ...fields({ sxp_observe: 'remove', id, code: code || md5(`sxp_observe_remove_${who}_${id}`) })];
const share = (who, id, code) => [as(who), ...get({ id }), ...fields({ sxp_observe: 'share', id, code: code || md5(`sxp_observe_share_${who}_${id}`) })];
const newId = v => +((sentTo(v).match(/[?&]id=(\d+)/) || [])[1] || 0);
const WHOLE = { topic: 'Biodiversity of plants', number: 5, hours: 1, time: '17:00', ticks: [[1, 1, 1, 1, 1, 1, 1, 1, 0], [1, 1, 1, 1, 1, 1, 0]], comments: 'A well prepared lesson. It ran ten minutes over, with no break.' };
const PRIVATE = /ticked|well prepared|ten minutes|slide template|@example\.com|teams\.microsoft/i;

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
for (const [who, line] of [[TUTOR, 'The lesson observations the directors shared with you.'], [ADVISOR, 'Your reports to the directors on the live lessons of your subject.'], [STAFF, "The Subject Advisors' reports on each tutor's live lessons."]]) {
  v = visit('observations', [as(who)]);
  expect(h1(v.html) === 'Observations' && menu(v.html).split(',').includes('observations'), `${who} does not get Observations`);
  same(sub(v.html), line, `the line under the heading for ${who}`);
  expect(button(v.html) === (who !== TUTOR), `Observe A Lesson for ${who}`);
}
same(lists(visit('observations', [as(TUTOR)]).html), ['Your Observations: (No observation has been shared with you yet.)'], 'a tutor with nothing yet');
same(lists(visit('observations', [as(ADVISOR)]).html), ['Submitted: (No observations submitted yet.)'], 'a Subject Advisor with nothing yet');
same(lists(visit('observations', [as(STAFF)]).html), ['Reports: (No observations submitted yet.)'], 'a director with nothing yet');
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
expect(/Fill this in as you watch the lesson, or straight after\. Your report goes to the directors when you submit it\./.test(v.html), 'the line at the top of the form');
// the owner's form: the lesson's details, the two lists to tick, the comments
same([...v.html.matchAll(/<div class="card as-card as-q" id="c\d"><h2>([^<]*)<\/h2>/g)].map(m => m[1]), ['Lesson Details', 'Slide Material', 'Lesson Proceeding', 'Comments'], 'the parts of the form');
same([...part(v.html, 'id="c0"', 'id="c1"').matchAll(/<label for="[^"]*">([^<]*)<\/label>|<p class="ob-lab"[^>]*>([^<]*)<\/p>|<label><input type="radio" name="hours" value="(\d)">([^<]*)<\/label>/g)].map(m => m[1] || m[2] || `${m[3]} ${m[4]}`), ['Topic', 'Lesson Number', 'Time Of The Observation', 'Lesson Duration', '1 1 Hour', '2 2 Hours'], 'what Lesson Details asks');
const boxes = [...v.html.matchAll(/<label><input type="checkbox" name="(tick_\d_\d)" value="1">([^<]*)<\/label>/g)].map(m => [m[1], un(m[2])]);
same([boxes.filter(b => b[0].startsWith('tick_0_')).length, boxes.filter(b => b[0].startsWith('tick_1_')).length], [9, 7], 'how many lines each list has');
same([boxes[0][1], boxes[6][1], boxes[9][1], boxes[15][1]], ['SXP slide template is used', 'Text is adequate and not distracting, and learners can easily follow', 'Tutor warmly invites learners to the lesson, for example with a greeting, an ice-breaker or small talk', 'Tutor gives learners a break of at least 5 minutes'], "the owner's lines");
expect((v.html.match(/<p class="m">Tick all that apply\.<\/p>/g) || []).length === 2 && /Your name and the time are added as your signature when you submit\./.test(v.html), 'the lines under the lists and the comments');
// a draft is its writer's alone
for (const who of [TUTOR, STAFF, TUTOR2]) {
  expect(sentTo(visit('observations', [as(who), ...get({ id: A1 })])).endsWith('/observations/'), `${who} opens a draft that is not theirs`);
  expect(!lists(visit('observations', [as(who)]).html).some(r => r.includes('Not submitted yet')), `${who} sees a draft that is not theirs`);
}
same(home(visit('dashboard', [as(TUTOR)]).html).filter(r => /Observation/.test(r)), [], 'Home for the tutor while it is a draft');
same(home(visit('dashboard', [as(STAFF)]).html).filter(r => /Observation/.test(r)), [], 'Home for a director while it is a draft');

// ---------- the form: a draft, a part missing, submitted ----------
M = team();
begin('filling it in', M.site);
const B = newId(visit('observations', start(ADVISOR, `${TUTOR}|${LS}`, '2027-02-08')));
v = visit('observations', form(ADVISOR, B, 'draft', { topic: 'Biodiversity', ticks: [[1, 0, 1], [0, 1]] }));
expect(/[?&]id=\d+&did=draft$/.test(sentTo(v).replace(/&#038;|&amp;/g, '&')), `a draft does not save (${sentTo(v)})`);
v = visit('observations', [as(ADVISOR), ...get({ id: B, did: 'draft' })]);
same(toast(v.html), 'Draft saved.', 'the line after a draft');
same([...v.html.matchAll(/name="(tick_\d_\d)" value="1" checked/g)].map(m => m[1]), ['tick_0_0', 'tick_0_2', 'tick_1_1'], 'the ticks of the draft');
expect(/name="topic" type="text" maxlength="200" value="Biodiversity"/.test(v.html) && !/name="hours" value="\d" checked/.test(v.html) && /name="number"[^>]* value=""/.test(v.html), 'the draft is not shown as it was saved');
// each part still missing is asked for in turn, and what is filled in is kept; no tick is ever needed
const steps = [
  [{}, 'c0', 'Please add the topic of the lesson.'],
  [{ topic: 'Biodiversity' }, 'c0', 'Please add the lesson number.'],
  [{ topic: 'Biodiversity', number: 1000 }, 'c0', 'Please add the lesson number.'],
  [{ topic: 'Biodiversity', number: 5 }, 'c0', 'Please add the time of the observation.'],
  [{ topic: 'Biodiversity', number: 5, time: '25:00' }, 'c0', 'Please add the time of the observation.'],
  [{ topic: 'Biodiversity', number: 5, time: '17:00' }, 'c0', 'Please choose the lesson duration.'],
  [{ topic: 'Biodiversity', number: 5, time: '17:00', hours: 3 }, 'c0', 'Please choose the lesson duration.'],
  [{ topic: 'Biodiversity', number: 5, time: '17:00', hours: 1 }, 'c3', 'Please add your comments.'],
];
for (const [f, card, line] of steps) {
  v = visit('observations', form(ADVISOR, B, 'send', f));
  expect(/did=missing$/.test(sentTo(v)), `a form with a part missing is not kept as a draft (${sentTo(v)})`);
  v = visit('observations', [as(ADVISOR), ...get({ id: B, did: 'missing' })]);
  same([missCard(v.html), say(v.html)], [card, line], 'what is asked for');
}
expect(/name="number"[^>]* value="5"/.test(v.html) && /name="time" type="time" value="17:00"/.test(v.html) && /name="hours" value="1" checked/.test(v.html), 'what was filled in is not kept');
same([meta(B, 'state'), site().mail.length], ['draft', 0], 'after the tries');
// nobody else saves it, and a code that is not right saves nothing
visit('observations', form(STAFF, B, 'send', WHOLE));
visit('observations', form(TUTOR, B, 'send', WHOLE));
v = visit('observations', form(ADVISOR, B, 'send', WHOLE, 'wrong'));
expect(/did=again$/.test(sentTo(v)) && meta(B, 'state') === 'draft', 'a code that is not right saves the form');
same(toast(visit('observations', [as(ADVISOR), ...get({ id: B, did: 'again' })]).html), 'That did not save. Please try again.', 'the line when it did not save');
// submitted: the report goes to the directors, and the tutor is told nothing
v = visit('observations', form(ADVISOR, B, 'send', WHOLE));
expect(/did=sent$/.test(sentTo(v)), `the observation is not submitted (${sentTo(v)})`);
same([meta(B, 'state'), +meta(B, 'at') > 0, meta(B, 'seen'), meta(B, 'shared'), meta(B, 'read')], ['sent', true, '', '', ''], 'the report as kept');
same(mails(), [`${DIRECTOR} | Lesson observation report: CAPS Grade 11 Life Sciences`], 'who is emailed');
expect(/^Palesa Khumalo observed Sipho Mokoena's live lesson of Monday 8 February for CAPS Grade 11 Life Sciences, and submitted the report\./.test(site().mail[0].message) && /Read it: \S*\/observations\/\?id=\d+/.test(site().mail[0].message), `what the email says (${site().mail[0].message})`);
expect(!PRIVATE.test(site().mail[0].message), 'the email carries a tick, a comment or an address');
v = visit('observations', [as(ADVISOR), ...get({ id: B, did: 'sent' })]);
same(toast(v.html), 'Your report was sent to the directors.', 'the line after submitting');
same(result(v.html), '14 Of 16 Ticked | Observed by Palesa Khumalo. Submitted today at 14:10. | Not read by a director yet. | Not shared with the tutor.', 'the top of the report');
same(facts(v.html), ['Tutor: Sipho Mokoena', 'Subject And Grade: CAPS Grade 11 Life Sciences', 'Topic: Biodiversity of plants', 'Lesson Number: 5', 'Lesson Duration: 1 hour', 'Observed: Monday 8 February at 17:00'], 'the lesson details');
same(groups(v.html), ['Slide Material: 8 of 9 ticked. 111111110', 'Lesson Proceeding: 6 of 7 ticked. 1111110'], 'each line ticked or not');
expect(/<h2>Comments<\/h2><p class="why">A well prepared lesson\. It ran ten minutes over, with no break\.<\/p><p class="m ob-sign">Signed by Palesa Khumalo today at 14:10\.<\/p>/.test(v.html), 'the comments and the signature');
expect(!/id="ob-form"/.test(v.html) && shareBtn(v.html) === '', 'a submitted report still has its form, or a Subject Advisor may share it');
// it cannot be changed or removed
v = visit('observations', form(ADVISOR, B, 'send', { ...WHOLE, comments: 'Changed.' }));
visit('observations', drop(ADVISOR, B));
same([meta(B, 'state'), JSON.parse(meta(B, 'form')).comments, site().mail.length], ['sent', WHOLE.comments, 1], 'a submitted report changed');
// its line in the Subject Advisor's task log, once
v = visit('task-log', [as(ADVISOR)]);
expect(un(v.html).includes('Session observation with written report: CAPS Grade 11 Life Sciences, Sipho Mokoena, lesson of Monday 8 February'), 'the Task Log has no line for the observation');
expect(/Added from Observations/.test(v.html) && (v.html.match(/Session observation with written report/g) || []).length === 1, 'the Task Log line is not marked, or is there twice');

// ---------- who reads it: the directors first ----------
begin('reading it', site());
const flat = rows => rows.filter(r => /Observation/.test(r)).map(r => r.replace(/https?:\/\/[^/]*/, ''));
same(flat(home(visit('dashboard', [as(STAFF)]).html)), ["1 Observation Report To Read | Palesa Khumalo observed Sipho Mokoena's lesson of Monday 8 February. | Open Observations /observations/"], 'Home for a director');
same(flat(home(visit('dashboard', [as(TUTOR)]).html)), [], 'Home for the tutor before it is shared');
same(lists(visit('observations', [as(TUTOR)]).html), ['Your Observations: (No observation has been shared with you yet.)'], "the tutor's list before it is shared");
expect(sentTo(visit('observations', [as(TUTOR), ...get({ id: B })])).endsWith('/observations/'), 'the tutor opens a report that was not shared');
same(lists(visit('observations', [as(ADVISOR)]).html), [`Submitted: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 14 of 16 ticked. Not read by a director yet. | View(ghost) ?id=${B}`], "the Subject Advisor's list");
same(lists(visit('observations', [as(STAFF)]).html), [`Reports To Read: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 14 of 16 ticked. Observed by Palesa Khumalo. | Read Report ?id=${B}`], "a director's list");
// the Subject Advisor opening it is not a director reading it
visit('observations', [as(ADVISOR), ...get({ id: B })]);
same(meta(B, 'seen'), '', 'read by a director, before one opened it');
v = visit('observations', [as(STAFF), ...get({ id: B })], '2027-02-10T08:05');
same([h1(v.html), sub(v.html)], ['Sipho Mokoena', 'CAPS Grade 11 Life Sciences. Lesson of Monday 8 February.'], "a director's heading");
same(result(v.html), '14 Of 16 Ticked | Observed by Palesa Khumalo. Submitted on Tuesday 9 February at 14:10. | Read by Site Owner today at 08:05. | Not shared with the tutor.', "the top of a director's report");
same([+meta(B, 'seen') > 0, meta(B, 'seen_by')], [true, String(STAFF)], 'the page does not keep when a director opened it');
same(shareBtn(v.html), 'Share With The Tutor(ghost) ob-share-sure', 'Share With The Tutor');
const SEEN = meta(B, 'seen');
visit('observations', [as(STAFF), ...get({ id: B })], '2027-02-11T09:00');
same(meta(B, 'seen'), SEEN, 'the first time a director opened it');
same(flat(home(visit('dashboard', [as(STAFF)], '2027-02-10T08:10').html)), [], 'Home for a director once it is read');
same(lists(visit('observations', [as(STAFF)], '2027-02-10T08:10').html), [`Reports: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 14 of 16 ticked. Observed by Palesa Khumalo. | View(ghost) ?id=${B}`], "a director's list once read");
same(lists(visit('observations', [as(ADVISOR)], '2027-02-10T08:10').html), [`Submitted: Sipho Mokoena | CAPS Grade 11 Life Sciences. Lesson of Monday 8 February. 14 of 16 ticked. Read by a director today at 08:05. | View(ghost) ?id=${B}`], "the Subject Advisor's list once read");

// ---------- a director shares it with the tutor ----------
begin('sharing it', site());
// it asks once more
v = visit('observations', [as(STAFF), ...get({ id: B, share: 1 })], '2027-02-10T08:15');
same(shareBtn(v.html), 'Share It Now ob-share-go', 'sharing does not ask once more');
expect(result(v.html).endsWith('| Sipho Mokoena is emailed, and reads all of it, the comments too.'), `what sharing says first (${result(v.html)})`);
// only a director shares, and not with a code that is not right
visit('observations', share(ADVISOR, B), '2027-02-10T08:16');
visit('observations', share(TUTOR, B), '2027-02-10T08:16');
v = visit('observations', share(STAFF, B, 'wrong'), '2027-02-10T08:16');
same([meta(B, 'shared'), site().mail.length, /did=again$/.test(sentTo(v))], ['', 1, true], 'shared by someone else, or with a code that is not right');
v = visit('observations', share(STAFF, B), '2027-02-10T08:20');
expect(/did=shared$/.test(sentTo(v)), `the report is not shared (${sentTo(v)})`);
same([+meta(B, 'shared') > 0, meta(B, 'shared_by'), meta(B, 'read')], [true, String(STAFF), ''], 'the sharing as kept');
same(mails().slice(1), ['sipho@example.com | Your lesson was observed: CAPS Grade 11 Life Sciences'], 'who is emailed when it is shared');
expect(/^Palesa Khumalo observed your live lesson of Monday 8 February for CAPS Grade 11 Life Sciences, and the directors have shared the report with you\./.test(site().mail[1].message) && /Read it: \S*\/observations\/\?id=\d+/.test(site().mail[1].message), `what the tutor's email says (${site().mail[1].message})`);
expect(!PRIVATE.test(site().mail[1].message), "the tutor's email carries a tick, a comment or an address");
v = visit('observations', [as(STAFF), ...get({ id: B, did: 'shared' })], '2027-02-10T08:21');
same(toast(v.html), 'Shared with Sipho Mokoena.', 'the line after sharing');
expect(result(v.html).endsWith('| Shared with Sipho Mokoena today at 08:20. Not read by the tutor yet.') && shareBtn(v.html) === '', `a shared report on a director's page (${result(v.html)})`);
// shared once
visit('observations', share(STAFF, B), '2027-02-10T08:30');
same(site().mail.length, 2, 'shared twice');
// the tutor reads it
same(flat(home(visit('dashboard', [as(TUTOR)], '2027-02-10T08:30').html)), ['1 Observation To Read | Palesa Khumalo observed your lesson of Monday 8 February. | Open Observations /observations/'], 'Home for the tutor');
same(lists(visit('observations', [as(TUTOR)], '2027-02-10T08:30').html), [`Your Observations: CAPS Grade 11 Life Sciences | Lesson of Monday 8 February. 14 of 16 ticked. Observed by Palesa Khumalo. | New View ?id=${B}`], "the tutor's list");
v = visit('observations', [as(TUTOR), ...get({ id: B })], '2027-02-10T09:00');
same([h1(v.html), sub(v.html)], ['CAPS Grade 11 Life Sciences', 'Lesson of Monday 8 February.'], "the tutor's heading");
same(result(v.html), '14 Of 16 Ticked | Observed by Palesa Khumalo. Submitted on Tuesday 9 February at 14:10.', "the top of the tutor's report");
expect(groups(v.html).length === 2 && /Signed by Palesa Khumalo/.test(v.html) && shareBtn(v.html) === '', 'what the tutor reads');
expect(+meta(B, 'read') > 0, 'the page does not keep when the tutor opened it');
const READ = meta(B, 'read');
visit('observations', [as(TUTOR), ...get({ id: B })], '2027-02-11T09:00');
same(meta(B, 'read'), READ, 'the first time the tutor opened it');
same(flat(home(visit('dashboard', [as(TUTOR)], '2027-02-10T09:10').html)), [], 'Home once it is read');
same(lists(visit('observations', [as(TUTOR)], '2027-02-10T09:10').html), [`Your Observations: CAPS Grade 11 Life Sciences | Lesson of Monday 8 February. 14 of 16 ticked. Observed by Palesa Khumalo. | View(ghost) ?id=${B}`], "the tutor's list once read");
expect(result(visit('observations', [as(ADVISOR), ...get({ id: B })], '2027-02-10T09:10').html).endsWith('| Shared with Sipho Mokoena today at 08:20. Read today at 09:00.'), 'the Subject Advisor is not told the tutor read it');
// nobody else opens it
for (const who of [TUTOR2, VA, PVA, LEARNER, PARENT]) {
  v = visit('observations', [as(who), ...get({ id: B })]);
  expect(sentTo(v) !== '' && !/Of 16 Ticked/.test(v.html), `${who} opens the report`);
}

// ---------- a director observes ----------
M = team();
begin('a director observes', M.site);
const C1 = newId(visit('observations', start(STAFF, `${TUTOR2}|${MA}`, '2027-02-03')));
// nothing ticked is a report too
v = visit('observations', form(STAFF, C1, 'send', { topic: 'Number patterns', number: 4, hours: 2, time: '18:00', comments: 'The slides were not on the template.' }));
expect(/did=sent$/.test(sentTo(v)), `a director's report is not submitted (${sentTo(v)})`);
// a director's own report is the directors' already, and nobody is emailed their own
same([mails(), meta(C1, 'seen') === meta(C1, 'at'), meta(C1, 'seen_by')], [[], true, String(STAFF)], "a director's own report");
same(lists(visit('observations', [as(STAFF)]).html), [`Reports: Kagiso Molefe | CAPS Grade 11 Mathematics. Lesson of Wednesday 3 February. 0 of 16 ticked. Observed by Site Owner. | View(ghost) ?id=${C1}`], "a director's lists");
same(flat(home(visit('dashboard', [as(STAFF)]).html)), [], "Home for a director after their own report");
v = visit('observations', [as(STAFF), ...get({ id: C1 })]);
same([facts(v.html)[4], groups(v.html)], ['Lesson Duration: 2 hours', ['Slide Material: 0 of 9 ticked. 000000000', 'Lesson Proceeding: 0 of 7 ticked. 0000000']], 'a report with nothing ticked');
// the Life Sciences Subject Advisor has nothing of Mathematics
same(lists(visit('observations', [as(ADVISOR)]).html), ['Submitted: (No observations submitted yet.)'], 'another subject for the Subject Advisor');
expect(sentTo(visit('observations', [as(ADVISOR), ...get({ id: C1 })])) !== '', "the Subject Advisor opens another subject's report");
// a director keeps no task log, so no line is added anywhere
expect(!JSON.stringify(site().usermeta).includes('Session observation with written report') && !JSON.stringify(site().options).includes('Session observation with written report'), 'a task log line was added for a director');
// two shared with the tutor: Home counts both, and names the one shared last
visit('observations', share(STAFF, C1), '2027-02-09T15:00');
const C2 = newId(visit('observations', start(STAFF, `${TUTOR2}|${MA}`, '2027-02-08')));
same(lists(visit('observations', [as(STAFF)]).html).map(r => r.split(':')[0]), ['Drafts', 'Reports'], 'with a draft');
visit('observations', form(STAFF, C2, 'send', { ...WHOLE, topic: 'Number patterns' }), '2027-02-09T15:05');
visit('observations', share(STAFF, C2), '2027-02-09T15:10');
same(mails(), ['kagiso.molefe@example.com | Your lesson was observed: CAPS Grade 11 Mathematics', 'kagiso.molefe@example.com | Your lesson was observed: CAPS Grade 11 Mathematics'], 'who is emailed');
expect(/^Site Owner observed your live lesson of Wednesday 3 February for CAPS Grade 11 Mathematics, and the directors have shared/.test(site().mail[0].message), 'who the email names');
same(flat(home(visit('dashboard', [as(TUTOR2)], '2027-02-09T15:15').html)), ['2 Observations To Read | Site Owner observed your lesson of Monday 8 February. There are more. | Open Observations /observations/'], 'Home with two to read');
// the other tutor has none of it
same(lists(visit('observations', [as(TUTOR)]).html), ['Your Observations: (No observation has been shared with you yet.)'], 'the other tutor');

// ---------- a Subject Advisor who is observed ----------
// The stand-in has no account that both advises and tutors, so a director's observation is made to be about the
// Subject Advisor of the same subject.
M = team();
begin('a Subject Advisor observed', M.site);
const E = newId(visit('observations', start(STAFF, `${TUTOR}|${LS}`, '2027-02-08')));
const kept = site(); kept.meta[E]._sxp_tutor = String(ADVISOR); fs.writeFileSync(db, JSON.stringify(kept));
visit('observations', form(STAFF, E, 'send', WHOLE));
same(meta(E, 'state'), 'sent', 'the report about the Subject Advisor');
// the report about them is not theirs to read as the subject's Subject Advisor
expect(!lists(visit('observations', [as(ADVISOR)]).html).some(r => r.includes(`?id=${E}`)), 'a Subject Advisor sees the report about their own lesson before it is shared');
expect(sentTo(visit('observations', [as(ADVISOR), ...get({ id: E })])).endsWith('/observations/'), 'a Subject Advisor opens the report about their own lesson before it is shared');
visit('observations', share(STAFF, E), '2027-02-09T15:00');
expect(lists(visit('observations', [as(ADVISOR)], '2027-02-09T15:05').html).some(r => r.startsWith('Your Observations: CAPS Grade 11 Life Sciences |') && r.endsWith(`New View ?id=${E}`)), `the shared report is not under Your Observations (${lists(visit('observations', [as(ADVISOR)], '2027-02-09T15:05').html).join(' / ')})`);
v = visit('observations', [as(ADVISOR), ...get({ id: E })], '2027-02-09T15:06');
expect(/Of 16 Ticked/.test(v.html) && !/ob-read/.test(v.html) && +meta(E, 'read') > 0, 'the Subject Advisor reading the report about their own lesson');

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
