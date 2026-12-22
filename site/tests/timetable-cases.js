// What the timetable does, checked with the WordPress stand-in (shim.php). No browser is needed.
// Staff set the week's live lessons under WP Admin, Registrations, Timetable: this plays what the screen shows,
// what is saved, what is refused and who may save; then which lessons the dashboard counts as ahead at a given
// moment (dates, breaks, a lesson in progress); then the Timetable page for each kind of visitor.
// Each story starts with its own site. Usage: node site/tests/timetable-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, empty, LEARNER, TEAMS } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(args = [], slug = 'timetable') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const nonce = crypto.createHash('md5').update('shim-nonce' + 'sxp_save_timetable').digest('hex');
const ADMIN = '/wp-admin/edit.php?post_type=sxp_registration&page=sxp-timetable';
const screen = (set, more = []) => visit(['admin-page=sxp_timetable_page', 'user=staff', ...(set ? [`get=set:${set}`] : []), ...more]);
// one row of the form: every box is sent, empty or not, as a browser sends them
const row = (day, subject, join, start, end, link) => [`post=day[]:${day}`, `post=subject[]:${subject}`, `post=join[]:${join}`, `post=start[]:${start}`, `post=end[]:${end}`, `post=link[]:${link}`];
const blank = () => row('', '', '', '', '', '');
const save = (set, rows, more = ['user=staff']) => visit(['admin-post=sxp_save_timetable', `post=_wpnonce:${nonce}`, `post=set:${set}`, ...rows.flat(), ...more]);
const slots = v => ((v.site.options.sxp_timetable || {}).slots || []);
const brief = list => list.map(s => `${s.course} ${s.day} ${s.join || '-'} ${s.start} ${s.end} ${s.link ? 'link' : '-'}`).join('; ');
// the rows of the form as drawn: what each box holds
const formRows = html => [...html.matchAll(/<tr>\s*<td><select name="day\[\]"[\s\S]*?<\/tr>/g)].map(m => ({
  day: (m[0].match(/<select name="day\[\]"[\s\S]*?<\/select>/)[0].match(/<option value="(\d)" selected/) || [])[1] || '',
  subject: unescape((m[0].match(/<select name="subject\[\]"[\s\S]*?<\/select>/)[0].match(/<option value="([^"]*)" selected/) || [])[1] || ''),
  subjects: [...m[0].match(/<select name="subject\[\]"[\s\S]*?<\/select>/)[0].matchAll(/<option value="([^"]+)"/g)].map(x => x[1]),
  join: (m[0].match(/name="join\[\]"[^>]*value="([^"]*)"/) || [])[1], start: (m[0].match(/name="start\[\]"[^>]*value="([^"]*)"/) || [])[1], end: (m[0].match(/name="end\[\]"[^>]*value="([^"]*)"/) || [])[1],
  link: unescape((m[0].match(/name="link\[\]"[^>]*value="([^"]*)"/) || [])[1] || ''), nolink: /No link yet: learners cannot join this lesson\./.test(m[0]), remove: (m[0].match(/name="remove\[\]" value="(\d+)"/) || [])[1],
}));
const problems = html => [...((html.match(/<div class="notice notice-error">[\s\S]*?<\/div>/) || [''])[0]).matchAll(/<li>([^<]*)<\/li>/g)].map(m => unescape(m[1]));
const answer = v => JSON.parse(v.html.replace(/^JSON /, ''));
const L1 = TEAMS(1), L2 = TEAMS(2);

// ---------- the screen ----------
begin('the screen');
let v = screen('');
let tabs = [...v.html.matchAll(/<a class="nav-tab( nav-tab-active)?" href="([^"]*)">([^<]*)<\/a>/g)].map(m => [m[3], unescape(m[2]), !!m[1]]);
expect(tabs.map(t => t[0]).join() === 'CAPS Grade 10,CAPS Grade 11,CAPS Grade 12,IEB Grade 10,IEB Grade 11,IEB Grade 12,Dates And Breaks,Changes For One Day', `the tabs: ${tabs.map(t => t[0])}`);
expect(tabs[0][2] && tabs.filter(t => t[2]).length === 1 && tabs[1][1] === `${ADMIN}&set=caps-11` && tabs[6][1] === `${ADMIN}&set=dates`, `the first tab is not the open one, or the tabs lead elsewhere: ${JSON.stringify(tabs.slice(0, 2))}`);
v = screen('caps-11');
let r = formRows(v.html);
expect(/<h2>CAPS Grade 11<\/h2>/.test(v.html) && r.length === 5 && r.every(x => !x.day && !x.subject && x.start === '' && x.remove === undefined), `an empty grade shows ${r.length} rows`);
expect(r[0] && r[0].subjects.join() === 'Mathematics,Physical Sciences,Life Sciences,Geography,Accounting', `the subjects offered for CAPS Grade 11: ${r[0] && r[0].subjects}`);
expect(new RegExp(`name="_wpnonce" value="${nonce}"`).test(v.html) && /name="action" value="sxp_save_timetable"/.test(v.html) && /name="set" value="caps-11"/.test(v.html) && /value="Save Timetable"/.test(v.html), 'the form is not ready to be sent');
v = screen('ieb-12');
// IEB Grade 12 has Life Sciences, not Accounting (owner, 17 Dec)
expect(formRows(v.html)[0].subjects.join() === 'Mathematics,Physical Sciences,Life Sciences', 'the subjects offered for IEB Grade 12');
v = screen('caps-99');
expect(/<h2>CAPS Grade 10<\/h2>/.test(v.html), 'a grade that does not exist does not fall back to the first');
v = visit(['admin-page=sxp_timetable_page', 'user=learner']);
expect(v.html.trim() === '', 'a learner is shown the screen');

// ---------- saving a week ----------
begin('saving a week');
v = save('caps-11', [row(7, 'Geography', '', '18:15', '20:15', L2), row(1, 'Mathematics', '17:45', '18:00', '19:30', L1), blank(), row(2, 'Life Sciences', '', '18:00', '19:30', ''), blank()]);
expect(sentTo(v) === `${ADMIN}&set=caps-11&sxp_saved=1`, `after saving: "${v.html.slice(0, 120)}"`);
expect(brief(slots(v)) === 'caps-11-geography 7 - 18:15 20:15 link; caps-11-mathematics 1 17:45 18:00 19:30 link; caps-11-life-sciences 2 - 18:00 19:30 -', `saved: ${brief(slots(v))}`);
expect(slots(v)[1].link === L1, `the Teams link was saved as ${slots(v)[1].link}`);
v = screen('caps-11', ['get=sxp_saved:1']);
r = formRows(v.html);
expect(/Saved\. Learners see the change straight away\./.test(v.html) && r.length === 8, `after saving the screen shows ${r.length} rows`);
expect(r.slice(0, 3).map(x => `${x.day} ${x.subject} ${x.join} ${x.start} ${x.end}`).join('; ') === '1 Mathematics 17:45 18:00 19:30; 2 Life Sciences  18:00 19:30; 7 Geography  18:15 20:15', `the rows, in the week's order: ${JSON.stringify(r.slice(0, 3))}`);
expect(r[0].link === L1 && !r[0].nolink && r[1].link === '' && r[1].nolink && r.slice(0, 3).map(x => x.remove).join() === '0,1,2' && r[3].remove === undefined && !r[3].nolink, 'the links, the note for a lesson with no link, or the Remove boxes');
// another grade: the first one stays
v = save('caps-12', [row(3, 'Economics', '17:45', '18:00', '19:45', L1)]);
expect(slots(v).length === 4 && slots(v).filter(s => /^caps-11-/.test(s.course)).length === 3 && slots(v).some(s => s.course === 'caps-12-economics'), `after saving a second grade: ${brief(slots(v))}`);
// change a time, take one away, add one
v = save('caps-11', [row(1, 'Mathematics', '17:40', '18:00', '19:45', L1), row(2, 'Life Sciences', '', '18:00', '19:30', ''), row(7, 'Geography', '', '18:15', '20:15', L2), row(5, 'Accounting', '', '18:00', '19:30', L2), 'post=remove[]:1']);
expect(brief(slots(v)) === 'caps-12-economics 3 17:45 18:00 19:45 link; caps-11-mathematics 1 17:40 18:00 19:45 link; caps-11-geography 7 - 18:15 20:15 link; caps-11-accounting 5 - 18:00 19:30 link', `after changing the week: ${brief(slots(v))}`);
// everything removed
v = save('caps-12', [row(3, 'Economics', '17:45', '18:00', '19:45', L1), 'post=remove[]:0']);
expect(slots(v).length === 3 && !slots(v).some(s => /^caps-12-/.test(s.course)), `after removing a grade's only lesson: ${brief(slots(v))}`);
// two lessons at the same time are allowed (two groups)
v = save('ieb-12', [row(1, 'Mathematics', '', '18:00', '19:00', L1), row(1, 'Mathematics', '', '18:00', '19:00', L2)]);
expect(slots(v).filter(s => s.course === 'ieb-12-mathematics').length === 2, 'two lessons at the same time were not both kept');

// ---------- what is refused ----------
begin('what is refused');
save('caps-11', [row(1, 'Mathematics', '17:45', '18:00', '19:30', L1)]);
const before = JSON.stringify(visit(['ask=sxp_timetable']).site.options.sxp_timetable);
for (const [what, rows, problem] of [
  ['a lesson that ends before it starts', [row(1, 'Mathematics', '', '19:30', '18:00', '')], 'Row 1 (Mathematics): the lesson must end after it starts.'],
  ['a lesson with no starting time', [row(1, 'Mathematics', '', '', '19:30', '')], 'Row 1 (Mathematics): give the time the lesson starts and the time it ends.'],
  ['a time that is not a time', [row(1, 'Mathematics', '', '25:00', '26:00', '')], 'Row 1 (Mathematics): give the time the lesson starts and the time it ends.'],
  ['joining that opens after the start', [row(1, 'Mathematics', '18:10', '18:00', '19:30', '')], 'Row 1 (Mathematics): joining must open before the lesson starts. Leave it empty for 15 minutes before.'],
  ['no day', [row('', 'Mathematics', '', '18:00', '19:30', '')], 'Row 1 (Mathematics): choose a day.'],
  ['a day that does not exist', [row(9, 'Mathematics', '', '18:00', '19:30', '')], 'Row 1 (Mathematics): choose a day.'],
  ['no subject', [row(1, '', '', '18:00', '19:30', '')], 'Row 1: choose a subject.'],
  ["a subject the grade does not have", [row(1, 'Economics', '', '18:00', '19:30', '')], 'Row 1: choose a subject.'],
  ['a link that is not https', [row(1, 'Mathematics', '', '18:00', '19:30', 'http://teams.microsoft.com/l/meetup-join/abc')], 'Row 1 (Mathematics): the Teams link must be a whole address that starts with https://'],
  ['a link that is code', [row(1, 'Mathematics', '', '18:00', '19:30', 'javascript:alert(1)')], 'Row 1 (Mathematics): the Teams link must be a whole address that starts with https://'],
  ['a link with no site in it', [row(1, 'Mathematics', '', '18:00', '19:30', 'https://')], 'Row 1 (Mathematics): the Teams link must be a whole address that starts with https://'],
  ['the second row wrong', [row(1, 'Mathematics', '', '18:00', '19:30', L1), blank(), row(2, 'Accounting', '', '20:00', '19:00', '')], 'Row 2 (Accounting): the lesson must end after it starts.'],
]) {
  v = save('caps-11', rows);
  expect(sentTo(v) === `${ADMIN}&set=caps-11&sxp_err=1`, `${what}: sent to "${v.html.slice(0, 100)}"`);
  expect(JSON.stringify(v.site.options.sxp_timetable) === before, `${what}: the timetable changed`);
  v = screen('caps-11', ['get=sxp_err:1']);
  const p = problems(v.html);
  expect(/<strong>Nothing was saved\.<\/strong>/.test(v.html) && p.length === 1 && p[0] === problem, `${what}: the screen says ${JSON.stringify(p)}`);
}
// what was typed is shown again, as text
v = save('caps-11', [row(4, 'Geography', '19:00', '18:00', '17:00', 'https://x.example/"><script>alert(1)</script>')]);
v = screen('caps-11', ['get=sxp_err:1']);
r = formRows(v.html);
expect(r.length === 6 && r[0].day === '4' && r[0].subject === 'Geography' && r[0].join === '19:00' && r[0].start === '18:00' && r[0].end === '17:00', `after a refusal the form holds ${JSON.stringify(r[0])}`);
expect(!/<script>alert/.test(v.html), 'code typed into the link box reached the screen');
// another tab does not show this tab's refusal, and it is gone once the grade is saved properly
v = screen('caps-12', ['get=sxp_err:1']);
expect(problems(v.html).length === 0 && formRows(v.html).length === 5, "another grade's tab shows this grade's refusal");
// who may save
v = save('caps-11', [row(1, 'Mathematics', '', '18:00', '19:30', '')], ['user=learner']);
expect(/^DIED You are not allowed to change the timetable\./.test(v.html), `a learner saving: "${v.html.slice(0, 80)}"`);
v = save('caps-11', [row(1, 'Mathematics', '', '18:00', '19:30', '')], ['user=tutor']);
expect(/^DIED You are not allowed to change the timetable\./.test(v.html), `a tutor saving: "${v.html.slice(0, 80)}"`);
v = save('caps-11', [row(1, 'Mathematics', '', '18:00', '19:30', '')], []);
expect(/^DIED Not signed in\./.test(v.html), `someone not logged in saving: "${v.html.slice(0, 80)}"`);
v = visit(['admin-post=sxp_save_timetable', 'post=_wpnonce:wrong', 'post=set:caps-11', ...row(1, 'Mathematics', '', '18:00', '19:30', ''), 'user=staff']);
expect(/^DIED The link you followed has expired\./.test(v.html), `a form with the wrong code: "${v.html.slice(0, 80)}"`);
v = save('caps-13', [row(1, 'Mathematics', '', '18:00', '19:30', '')]);
expect(/^DIED That grade has no timetable\./.test(v.html), `a grade that does not exist: "${v.html.slice(0, 80)}"`);
expect(JSON.stringify(v.site.options.sxp_timetable) === before, 'one of the refused saves changed the timetable');

// ---------- dates and breaks ----------
begin('dates and breaks');
save('caps-11', [row(1, 'Mathematics', '17:45', '18:00', '19:30', L1)]);
v = screen('dates');
expect(/<h2>Dates And Breaks<\/h2>/.test(v.html) && /name="first" value=""/.test(v.html) && (v.html.match(/name="break_from\[\]"/g) || []).length === 3 && /value="Save Dates"/.test(v.html), 'the dates form');
const dates = (first, last, breaks) => ['post=first:' + first, 'post=last:' + last, ...breaks.flatMap(b => [`post=break_from[]:${b[0]}`, `post=break_to[]:${b[1]}`])];
v = save('dates', [dates('2027-01-18', '2027-11-26', [['2027-03-20', '2027-04-06'], ['', ''], ['2027-06-26', '2027-07-19']])]);
let t = v.site.options.sxp_timetable;
expect(sentTo(v) === `${ADMIN}&set=dates&sxp_saved=1` && t.first === '2027-01-18' && t.last === '2027-11-26' && JSON.stringify(t.breaks) === '[{"from":"2027-03-20","to":"2027-04-06"},{"from":"2027-06-26","to":"2027-07-19"}]', `the dates saved: ${JSON.stringify(t).slice(0, 300)}`);
expect(t.slots.length === 1, 'saving the dates lost the lessons');
v = screen('dates');
expect(/name="first" value="2027-01-18"/.test(v.html) && /name="last" value="2027-11-26"/.test(v.html) && /name="break_from\[\]"[^>]*value="2027-06-26"/.test(v.html) && (v.html.match(/name="break_from\[\]"/g) || []).length === 5, 'the saved dates on the screen');
for (const [what, sent, problem] of [
  ['a last day before the first', dates('2027-02-01', '2027-01-01', []), 'The last day of lessons is before the first.'],
  ['a date that does not exist', dates('2027-02-30', '', []), 'First Day Of Lessons: that is not a date.'],
  ['a break with one date', dates('', '', [['2027-03-20', '']]), 'Break 1: give both dates.'],
  ['a break that ends before it starts', dates('', '', [['2027-03-20', '2027-03-21'], ['2027-07-10', '2027-07-01']]), 'Break 2: it ends before it starts.'],
]) {
  v = save('dates', [sent]);
  expect(sentTo(v) === `${ADMIN}&set=dates&sxp_err=1` && v.site.options.sxp_timetable.first === '2027-01-18' && v.site.options.sxp_timetable.breaks.length === 2, `${what}: "${v.html.slice(0, 80)}", ${JSON.stringify(v.site.options.sxp_timetable).slice(0, 120)}`);
  const p = problems(screen('dates', ['get=sxp_err:1']).html);
  expect(p.length === 1 && p[0] === problem, `${what}: the screen says ${JSON.stringify(p)}`);
}
// the dates emptied again: lessons run every week
v = save('dates', [dates('', '', [['', ''], ['', '']])]);
t = v.site.options.sxp_timetable;
expect(t.first === '' && t.last === '' && t.breaks.length === 0 && t.slots.length === 1, `emptied dates: ${JSON.stringify(t).slice(0, 200)}`);

// ---------- which lessons are ahead ----------
const mock = siteFromMock();
const mine = mock.SXP.learner.subjects;
// what the mock's own page would list from a moment on: the learner's lessons of the next days that have not ended
function mockAhead(nowText, days) {
  const now = new Date(nowText), outList = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(now); date.setDate(now.getDate() + d);
    for (const s of mock.SXP.timetable) {
      if (!mine.includes(s.subject) || s.day !== date.getDay()) continue;
      const at = tm => { const [h, m] = tm.split(':').map(Number); const x = new Date(date); x.setHours(h, m, 0, 0); return x; };
      if (at(s.end) > now) outList.push([at(s.start), s.subject, s.start, s.end, s.join || '']);
    }
  }
  const pad = n => String(n).padStart(2, '0');
  return outList.sort((a, b) => a[0] - b[0]).map(l => `${l[0].getFullYear()}-${pad(l[0].getMonth() + 1)}-${pad(l[0].getDate())} ${l[2]} ${l[3]} ${l[1]}`);
}
const told = list => list.map(l => `${l.start.date.slice(0, 10)} ${l.start.date.slice(11, 16)} ${l.end.date.slice(11, 16)} ${l.subject}`);
begin('which lessons are ahead', mock.site);
for (const [now, days] of [['2027-02-09T14:10', 7], ['2027-02-09T14:10', 14], ['2027-02-09T18:30', 7], ['2027-02-09T19:30', 7], ['2027-02-13T23:59', 2], ['2027-12-31T08:00', 3]]) {
  v = visit([`now=${now}`, `ask=sxp_learner_lessons:${LEARNER},${days}`]);
  const got = told(answer(v)[0]), want = mockAhead(now, days);
  expect(got.join('; ') === want.join('; '), `from ${now} for ${days} days: ${got.length} lessons (${got.slice(0, 3).join('; ')}), the mock has ${want.length} (${want.slice(0, 3).join('; ')})`);
}
v = visit(['now=2027-02-09T14:10', `ask=sxp_learner_lessons:${LEARNER},7`]);
let first = answer(v)[0][0];
expect(first.title === 'CAPS Grade 11 Life Sciences' && first.curric === 'CAPS' && first.grade === 11 && first.opens.date.slice(11, 16) === '17:45' && first.start.timezone === 'Africa/Johannesburg', `the next lesson: ${JSON.stringify(first).slice(0, 300)}`);
// a lesson with no joining time opens 15 minutes before it starts (Saturday 16:45 in the mock)
const sat = answer(v)[0].find(l => l.start.date.slice(0, 16) === '2027-02-13 16:45');
expect(sat && sat.opens.date.slice(11, 16) === '16:30', `a lesson with no joining time opens at ${sat && sat.opens.date.slice(11, 16)}`);
// someone with no courses, and staff
v = visit(['now=2027-02-09T14:10', 'ask=sxp_learner_lessons:22,7', 'ask=sxp_learner_lessons:0,7', `ask=sxp_learner_sets:${LEARNER}`, 'ask=sxp_learner_sets:22']);
expect(JSON.stringify(answer(v)) === '[[],[],[{"curric":"CAPS","grade":11,"subjects":["Mathematics","Life Sciences"]}],[]]', `someone with no courses: ${v.html.slice(0, 200)}`);

// dates and breaks decide which days count
const dated = siteFromMock().site;
dated.options.sxp_timetable.first = '2027-02-11'; dated.options.sxp_timetable.last = '2027-02-19';
dated.options.sxp_timetable.breaks = [{ from: '2027-02-13', to: '2027-02-15' }];
begin('dates and breaks decide which days count', dated);
v = visit(['now=2027-02-09T14:10', `ask=sxp_learner_lessons:${LEARNER},14`, 'ask=sxp_lessons_run_on:2027-02-10', 'ask=sxp_lessons_run_on:2027-02-11', 'ask=sxp_lessons_run_on:2027-02-13', 'ask=sxp_lessons_run_on:2027-02-15', 'ask=sxp_lessons_run_on:2027-02-16', 'ask=sxp_lessons_run_on:2027-02-19', 'ask=sxp_lessons_run_on:2027-02-20']);
let a = answer(v);
const daysKept = [...new Set(told(a[0]).map(x => x.slice(0, 10)))];
expect(daysKept.join() === '2027-02-12,2027-02-16,2027-02-19' && JSON.stringify(a.slice(1)) === '[false,true,false,false,true,true,false]', `with a first day, a last day and a break: lessons on ${daysKept}, days ${JSON.stringify(a.slice(1))}`);
// the week the Timetable page shows: this week while any day of it has lessons, else the first week ahead that has
for (const [now, monday, current] of [['2027-02-09T14:10', '2027-02-08', true], ['2027-02-01T09:00', '2027-02-08', false], ['2027-02-14T23:00', '2027-02-08', true], ['2027-02-21T10:00', '2027-02-15', true], ['2027-02-22T10:00', '2027-02-22', true]]) {
  a = answer(visit([`now=${now}`, 'ask=sxp_timetable_monday']))[0];
  expect(a.monday.date.slice(0, 10) === monday && a.current === current, `at ${now} the page shows the week of ${a.monday.date.slice(0, 10)} (this week: ${a.current}), expected ${monday} (${current})`);
}

// ---------- the Timetable page ----------
const cells = html => [...html.matchAll(/<tr class="([^"]*)">(?:<th scope="row" class="d( today)?" rowspan="(\d+)"><b>([^<]*)<\/b><span>([^<]*)<\/span><\/th>)?(?:<td class="none" colspan="2">No lessons<\/td>|<td class="t"><span>([\d:]+) to<\/span> <span>([\d:]+)<\/span><\/td>\s*<td class="s"><div><i style="background:([^"]*)"><\/i><b>([^<]*)<\/b>(<span class="sr">Your subject<\/span>)?<\/div><\/td>)<\/tr>/g)]
  .map(m => ({ cls: m[1], today: !!m[2], span: m[3], day: m[4] || '', date: m[5] || '', start: m[6] || '', end: m[7] || '', colour: m[8] || '', subject: unescape(m[9] || ''), mine: !!m[10] }));
const chip = html => (html.match(/<div class="chips"><span class="chip">([^<]*)<\/span><\/div>/) || [])[1] || '';
const pdf = html => { const m = html.match(/<script type="application\/json" id="tt-data">([\s\S]*?)<\/script>/); return m ? JSON.parse(m[1]) : null; };
const menu = html => [...((html.match(/<aside class="side">[\s\S]*?<\/aside>/) || [''])[0]).matchAll(/<a ([^>]*)>/g)].map(m => ({ key: (m[1].match(/data-key="([^"]*)"/) || [])[1] || '', href: (m[1].match(/href="([^"]*)"/) || [])[1] || '', active: /class="active"/.test(m[1]) })).filter(x => x.key);
begin('the Timetable page', siteFromMock().site);
v = visit([]);
expect(sentTo(v) === '/log-in/?redirect_to=%2Ftimetable%2F', `someone not logged in is sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
v = visit(['user=learner', 'now=2027-02-09T14:10']);
let c = cells(v.html);
expect(/<h1>Timetable For The Week<\/h1>/.test(v.html) && chip(v.html) === 'Week of 8 Feb to 14 Feb 2027' && /<caption>CAPS Grade 11 Timetable<\/caption>/.test(v.html) && /<p>Your subjects are in bold\.<\/p>/.test(v.html), `the page's heading, week and caption: "${chip(v.html)}"`);
// the same lessons as the mock's table, in its order
const week = [1, 2, 3, 4, 5, 6, 0].map(dow => mock.SXP.timetable.filter(s => s.day === dow).sort((x, y) => x.start.localeCompare(y.start)));
const want = week.flatMap(d => d.map(s => `${s.start} ${s.end} ${s.subject} ${mine.includes(s.subject)} ${mock.SXP.courses[s.subject].colour}`));
expect(c.map(x => `${x.start} ${x.end} ${x.subject} ${x.mine} ${x.colour}`).join('; ') === want.join('; '), `the rows: ${c.length}, the mock has ${want.length}; first "${c[0] && c[0].start} ${c[0] && c[0].subject}"`);
expect(c.filter(x => x.day).map(x => `${x.day} ${x.date} ${x.span}`).join('; ') === 'Monday 8 Feb 2; Tuesday Today, 9 Feb 2; Wednesday 10 Feb 1; Thursday 11 Feb 2; Friday 12 Feb 2; Saturday 13 Feb 2; Sunday 14 Feb 3', `the days: ${c.filter(x => x.day).map(x => `${x.day} ${x.date} ${x.span}`).join('; ')}`);
expect(c.filter(x => x.today).map(x => x.day).join() === 'Tuesday' && c.filter(x => / past/.test(x.cls)).length === 2 && c.every(x => /^(first )?(mine|other)( past)?$/.test(x.cls) && x.mine === /mine/.test(x.cls)), `today, what is over, and whose lessons: ${JSON.stringify(c.slice(0, 3).map(x => x.cls))}`);
let d = pdf(v.html);
expect(d && d.file === 'ScienceXperts-CAPS-Grade-11-Timetable.pdf' && d.pages.length === 1 && d.pages[0].title === 'CAPS Grade 11 Timetable' && d.pages[0].week.map(x => `${x.name} ${x.slots.length}`).join() === 'Monday 2,Tuesday 2,Wednesday 1,Thursday 2,Friday 2,Saturday 2,Sunday 3', `what the PDF is given: ${JSON.stringify(d).slice(0, 200)}`);
expect(d && JSON.stringify(d.pages[0].week[0].slots[0]) === '{"times":"18:00 to 19:30","subject":"Mathematics","mine":true}' && d.notes.join('|') === "Thabo Nkosi's subjects are in bold: Mathematics and Life Sciences.|Lessons run on Microsoft Teams. Learners can join 15 to 20 minutes before a lesson starts.|Downloaded on 9 February 2027. The latest timetable is always on your dashboard.", `the PDF's rows and notes: ${JSON.stringify(d && d.notes)}`);
expect(d && d.libs.join() === '/wp-content/themes/sciencexperts/assets/js/vendor/jspdf.umd.min.js,/wp-content/themes/sciencexperts/assets/js/vendor/logo-print.js', `the PDF's scripts: ${d && d.libs}`);
// the page is the table only: no joining link is on it, for anyone
expect(!/teams\.microsoft|meetup-join/.test(v.html), 'a Teams link is on the Timetable page');
let m = menu(v.html);
expect(m.find(x => x.key === 'timetable').href === '/timetable/' && m.filter(x => x.active).map(x => x.key).join() === 'timetable', `the menu: ${JSON.stringify(m.filter(x => x.key === 'timetable' || x.active))}`);
const loaded = [...v.html.matchAll(/<(?:link rel="stylesheet"|script) id="([^"]*)"/g)].map(x => x[1]);
expect(loaded.join() === 'sxp-site-css,sxp-dash-css,sxp-wp-css,tt-data,sxp-dash-js,sxp-timetable-js'.replace('tt-data,', ''), `the styles and scripts of the page: ${loaded}`);
// on a Sunday night every lesson but the last is over; nothing is "today" but Sunday
v = visit(['user=learner', 'now=2027-02-14T21:00']);
c = cells(v.html);
expect(c.filter(x => / past/.test(x.cls)).length === 13 && c.filter(x => x.today).map(x => x.day).join() === 'Sunday', `on Sunday night: ${c.filter(x => / past/.test(x.cls)).length} over, today is ${c.filter(x => x.today).map(x => x.day)}`);
// the team (owner, 18 Dec): an administrator works with every published course, so sees its grade's timetable, with
// Edit Timetable beside the profile circle; a tutor listed on no course has the team's line for no timetable yet
for (const who of ['staff', 'tutor']) {
  v = visit([`user=${who}`, 'now=2027-02-09T14:10']);
  if (who === 'staff') expect(/<table class="tt">/.test(v.html) && /<a class="tour-link" href="[^"]*page=sxp-timetable"><span class="full">Edit Timetable<\/span><span class="short">Edit<\/span><\/a>/.test(v.html) && /every subject in the grades you work with/.test(v.html), 'staff on the Timetable page');
  else expect(/<div class="card empty">The timetable will show here once your courses are published\.<\/div>/.test(v.html) && !/<table/.test(v.html) && !/tt-pdf|tt-data|tt-note|Edit Timetable/.test(v.html), 'tutor on the Timetable page');
}
begin('the Timetable page, a learner with no courses');
v = visit(['user=learner', 'now=2027-02-09T14:10']);
expect(/<div class="card empty">Your timetable will show here once your package is active\.<\/div>/.test(v.html) && !/<table/.test(v.html) && chip(v.html) === 'Week of 8 Feb to 14 Feb 2027', 'a learner with no courses');

// before the first day of lessons, part of a week, and a break
const early = siteFromMock().site;
early.options.sxp_timetable.first = '2027-02-11';
early.options.sxp_timetable.breaks = [{ from: '2027-02-15', to: '2027-02-28' }];
begin('the Timetable page around the dates', early);
v = visit(['user=learner', 'now=2027-02-09T14:10']);
c = cells(v.html);
expect(c.filter(x => x.day).map(x => `${x.day} ${x.span}`).join('; ') === 'Monday 1; Tuesday 1; Wednesday 1; Thursday 2; Friday 2; Saturday 2; Sunday 3' && c.slice(0, 3).every(x => x.start === '' && x.cls === 'first') && c.filter(x => x.today).map(x => x.day).join() === 'Tuesday', `a week that starts on its Thursday: ${c.filter(x => x.day).map(x => `${x.day} ${x.span}`).join('; ')}`);
expect(pdf(v.html).pages[0].week[0].slots.length === 2, 'the PDF does not hold the whole standing week');
v = visit(['user=learner', 'now=2027-02-03T10:00']);
c = cells(v.html);
expect(chip(v.html) === 'Week of 8 Feb to 14 Feb 2027' && !c.some(x => x.today) && !c.some(x => / past/.test(x.cls)) && c.filter(x => x.day)[3].date === '11 Feb', `the week before lessons start shows "${chip(v.html)}", today ${c.filter(x => x.today).length}`);
v = visit(['user=learner', 'now=2027-02-17T10:00']);
c = cells(v.html);
expect(chip(v.html) === 'Week of 1 Mar to 7 Mar 2027' && c.length === 14 && !c.some(x => x.today), `during a break the page shows "${chip(v.html)}" with ${c.length} rows`);

// two grades, a grade with nothing set, and saved junk
const two = empty(), next = { id: 200 };
const T = (t, titles) => ({ t, steps: titles.map(x => ({ title: x, kind: 'lesson' })) });
addCourse(two, next, { curric: 'CAPS', grade: 12, subject: 'Mathematics', topics: [T('Sequences', ['Arithmetic'])] });
addCourse(two, next, { curric: 'CAPS', grade: 12, subject: 'Economics', topics: [T('Macroeconomics', ['The circular flow'])] });
addCourse(two, next, { curric: 'IEB', grade: 11, subject: 'Mathematics', topics: [T('Number patterns', ['Quadratic sequences'])] });
addCourse(two, next, { curric: 'CAPS', grade: 12, subject: 'Geography', enrolled: false, topics: [T('Climate', ['Cyclones'])] });
two.options.sxp_timetable = { first: 'soon', last: '2027-13-45', breaks: [{ from: '2027-03-01' }, 'x', { from: '2027-04-02', to: '2027-04-01' }], slots: [
  { course: 'caps-12-mathematics', day: 1, join: '17:45', start: '18:00', end: '19:30', link: TEAMS(1) },
  { course: 'caps-12-geography', day: 1, join: '', start: '19:50', end: '21:30', link: '' },
  { course: 'caps-12-economics', day: 3, join: '19:00', start: '18:00', end: '19:45', link: 'javascript:alert(1)' },   // a joining time after the start: the 15 minutes apply
  { course: 'caps-12-history', day: 2, join: '', start: '18:00', end: '19:30', link: '' },                                // not a course
  { course: 'caps-12-mathematics', day: 8, join: '', start: '18:00', end: '19:30', link: '' },                            // not a day
  { course: 'caps-12-mathematics', day: 2, join: '', start: '18:00', end: '17:30', link: '' },                            // ends before it starts
  { course: 'caps-12-mathematics', day: 2, start: '<script>alert(1)</script>', end: '19:30' },                            // not a time
  'nonsense', { course: ['x'], day: 1, start: '18:00', end: '19:00' },
] };
begin('the Timetable page with two grades and saved junk', two);
v = visit(['user=learner', 'now=2027-02-09T14:10']);
c = cells(v.html);
const caps = [...v.html.matchAll(/<caption>([^<]*)<\/caption>/g)].map(x => x[1]);
expect(caps.join() === 'CAPS Grade 12 Timetable,IEB Grade 11 Timetable' && c.length === 3 + 5 + 7, `two grades: ${caps}, ${c.length} rows`);
expect(c.slice(0, 2).map(x => `${x.subject} ${x.mine}`).join() === 'Mathematics true,Geography false' && c.filter(x => x.subject === 'Economics').length === 1 && c.slice(-7).every(x => x.start === ''), `the rows of two grades: ${JSON.stringify(c.slice(0, 3).map(x => [x.subject, x.mine]))}`);
d = pdf(v.html);
expect(d.file === 'ScienceXperts-Timetable.pdf' && d.pages.map(x => x.title).join() === 'CAPS Grade 12 Timetable,IEB Grade 11 Timetable' && d.notes[0] === "Thabo Nkosi's subjects are in bold: Mathematics and Economics.", `the PDF for two grades: ${d.file}, ${d.notes[0]}`);
expect(!/<script>alert|javascript:/.test(v.html), 'saved junk reached the page');
a = answer(visit(['now=2027-02-09T14:10', 'ask=sxp_timetable', `ask=sxp_learner_lessons:${LEARNER},7`]));
expect(a[0].slots.length === 3 && a[0].first === '' && a[0].last === '' && a[0].breaks.length === 0 && a[0].slots[2].join === '' && a[0].slots[2].link === '', `what is kept of saved junk: ${JSON.stringify(a[0]).slice(0, 300)}`);
expect(a[1].map(l => `${l.subject} ${l.start.date.slice(5, 16)} opens ${l.opens.date.slice(11, 16)}`).join('; ') === 'Economics 02-10 18:00 opens 17:45; Mathematics 02-15 18:00 opens 17:45', `the learner's lessons ahead: ${a[1].map(l => `${l.subject} ${l.start.date.slice(5, 16)} opens ${l.opens.date.slice(11, 16)}`).join('; ')}`);

// ---------- changes for one day (owner, 22 Dec: close the gaps) ----------
// A lesson cancelled, added once or moved, set under the screen's last tab; the standing week stays as it is.
{
  const NOW = 'now=2027-02-09T14:10';
  const code = action => crypto.createHash('md5').update('shim-nonce' + action).digest('hex');
  const add = (boxes, more = ['user=staff']) => visit(['admin-post=sxp_add_change', `post=_wpnonce:${code('sxp_add_change')}`, NOW, ...Object.entries({ kind: '', course: '', date: '', to: '', start: '', end: '', link: '', ...boxes }).map(([k, val]) => `post=${k}:${val}`), ...more]);
  const remove = (id, more = ['user=staff']) => visit(['admin-post=sxp_remove_change', `post=_wpnonce:${code('sxp_remove_change')}`, `post=id:${id}`, NOW, ...more]);
  const kept = v2 => v2.site.options.sxp_timetable_changes || [];
  // the announcements a change posted: the ones the site did not start with
  const HAD = Object.keys(siteFromMock().site.posts);
  const news = v2 => Object.entries(v2.site.posts).filter(([id, p]) => p.type === 'sxp_announcement' && !HAD.includes(id)).map(([id, p]) => ({ id: Number(id), ...p, ...(v2.site.meta[id] || {}) }));
  const ahead = (days = 7) => told(answer(visit([NOW, `ask=sxp_learner_lessons:${LEARNER},${days}`]))[0]);
  const listed = html => [...html.matchAll(/<tr>\s*<td>([^<]*)<\/td>\s*<td style="width:110px">\s*<form[^>]*>\s*<input type="hidden" name="action" value="sxp_remove_change">\s*<input type="hidden" name="id" value="([^"]*)">/g)].map(m => [unescape(m[1]), m[2]]);
  const LS = 'caps-11-life-sciences', MA = 'caps-11-mathematics';

  begin('changes for one day: the screen', siteFromMock().site);
  v = screen('changes', [NOW]);
  expect(/<a class="nav-tab nav-tab-active" href="[^"]*set=changes">Changes For One Day<\/a>/.test(v.html) && /<h2>Changes Ahead<\/h2>\s*<p>None\. Every lesson runs as the week says\.<\/p>/.test(v.html) && !/name="day\[\]"/.test(v.html), 'the tab with no change does not say so, or shows a week');
  expect([...v.html.matchAll(/<option value="(off|extra|moved)"( selected='selected'| selected="selected")?>([^<]*)<\/option>/g)].map(m => m[3]).join('; ') === 'No lesson on this day; An extra lesson on this day; The lesson of this day moves', 'the kinds of change offered');
  expect(/<option value="caps-11-life-sciences">CAPS Grade 11 Life Sciences<\/option>/.test(v.html) && /name="date"/.test(v.html) && /name="to"/.test(v.html) && /name="start"/.test(v.html) && /name="end"/.test(v.html) && /name="link"/.test(v.html), 'a box of the form is missing');
  expect(/<input type="checkbox" name="tell" value="1" checked=['"]checked['"]> Post an announcement about it/.test(v.html), 'Tell The Class is not ticked to begin with');

  begin('a lesson cancelled, added once and moved', siteFromMock().site);
  const before = ahead();
  const pdfBefore = JSON.stringify(pdf(visit(['user=learner', NOW]).html).pages);
  expect(before.includes('2027-02-09 18:00 19:30 Life Sciences') && before.includes('2027-02-12 19:50 21:30 Mathematics') && !before.some(l => /^2027-02-10 16:00/.test(l)), `the week before any change: ${before.slice(0, 4).join('; ')}`);
  // 1. no Life Sciences today, and the class is told
  v = add({ kind: 'off', course: LS, date: '2027-02-09', tell: '1' });
  expect(sentTo(v) === `${ADMIN}&set=changes&sxp_saved=told` && kept(v).length === 1 && kept(v)[0].kind === 'off' && kept(v)[0].course === LS && kept(v)[0].date === '2027-02-09' && /^[0-9a-f]{10}$/.test(kept(v)[0].id), `a cancelled lesson: sent to ${sentTo(v) || v.html.slice(0, 80)}, kept ${JSON.stringify(kept(v))}`);
  let n = news(v);
  expect(n.length === 1 && n[0].status === 'publish' && n[0].title === 'No Life Sciences Lesson On Tuesday 9 February' && n[0]._sxp_for === `course:${LS}` && n[0]._sxp_to === 'both' && n[0]._sxp_email === '1'
    && n[0]._sxp_text === 'The CAPS Grade 11 Life Sciences live lesson on Tuesday 9 February, 18:00 to 19:30, will not take place.\nThe lessons after it go on as the timetable says.', `the announcement of a cancelled lesson: ${JSON.stringify(n)}`);
  expect((v.site.cron || []).filter(j => j.hook === 'sxp_announce_mail_run' && j.args[0] === n[0].id).length === 1, `its email is not booked once: ${JSON.stringify(v.site.cron || [])}`);
  let now2 = ahead();
  expect(!now2.includes('2027-02-09 18:00 19:30 Life Sciences') && now2.includes('2027-02-13 16:45 18:15 Life Sciences') && now2.length === before.length - 1, `after the cancellation: ${now2.slice(0, 4).join('; ')}`);
  // 2. an extra Mathematics lesson tomorrow, with the course's usual link, and nobody told
  v = add({ kind: 'extra', course: MA, date: '2027-02-10', start: '16:00', end: '17:00' });
  expect(sentTo(v) === `${ADMIN}&set=changes&sxp_saved=change` && kept(v).length === 2 && news(v).length === 1, `an extra lesson: sent to ${sentTo(v) || v.html.slice(0, 80)}, ${kept(v).length} kept, ${news(v).length} announcements`);
  let got = answer(visit([NOW, `ask=sxp_learner_lessons:${LEARNER},7`]))[0];
  const extra = got.find(l => l.start.date.slice(0, 16) === '2027-02-10 16:00');
  const usual = mock.site.options.sxp_timetable.slots.find(x => x.course === MA).link;
  expect(extra && extra.subject === 'Mathematics' && extra.end.date.slice(11, 16) === '17:00' && extra.opens.date.slice(11, 16) === '15:45' && extra.once === true && extra.from === '' && extra.link === usual && usual !== '', `the extra lesson: ${JSON.stringify(extra).slice(0, 400)}`);
  // 3. Friday's Mathematics moves to Sunday morning, with a link of its own, and the class is told
  v = add({ kind: 'moved', course: MA, date: '2027-02-12', to: '2027-02-14', start: '10:00', end: '11:30', link: L2, tell: '1' });
  n = news(v);
  expect(sentTo(v) === `${ADMIN}&set=changes&sxp_saved=told` && kept(v).length === 3 && n.length === 2 && n[1].title === 'Mathematics Lesson Moved To Sunday 14 February'
    && n[1]._sxp_text === 'The CAPS Grade 11 Mathematics live lesson of Friday 12 February has moved to Sunday 14 February, from 10:00 to 11:30.\nJoin it from your dashboard, as you join every lesson.', `a moved lesson: ${sentTo(v)}, ${JSON.stringify(n[1])}`);
  got = answer(visit([NOW, `ask=sxp_learner_lessons:${LEARNER},7`]))[0];
  const moved = got.find(l => l.start.date.slice(0, 16) === '2027-02-14 10:00');
  expect(moved && moved.subject === 'Mathematics' && moved.from === '2027-02-12' && moved.link === L2 && !told(got).includes('2027-02-12 19:50 21:30 Mathematics') && told(got).length === before.length, `the moved lesson: ${JSON.stringify(moved).slice(0, 300)}; ${told(got).length} lessons ahead, ${before.length} before`);
  expect(told(got).join() === [...told(got)].sort().join(), `the lessons ahead are not in time order: ${told(got).join('; ')}`);
  // the screen lists them by date, each with Remove
  v = screen('changes', [NOW, 'get=sxp_saved:told']);
  let rows2 = listed(v.html);
  expect(rows2.map(x => x[0]).join(' | ') === 'No CAPS Grade 11 Life Sciences lesson on Tuesday 9 February. | An extra CAPS Grade 11 Mathematics lesson on Wednesday 10 February, 16:00 to 17:00. | The CAPS Grade 11 Mathematics lesson of Friday 12 February has moved to Sunday 14 February, 10:00 to 11:30.', `the changes ahead: ${rows2.map(x => x[0]).join(' | ')}`);
  expect(/<div class="notice notice-success"><p>Change added\. It is on the dashboard now, and an announcement was posted to the class: it leaves by email in five minutes\.<\/p><\/div>/.test(v.html), 'the notice after telling the class');
  // the Timetable page is the week as it runs; its PDF stays the standing week
  v = visit(['user=learner', NOW]);
  c = cells(v.html);
  const day = name => { const i = c.findIndex(x => x.day === name); return c.slice(i, i + Number(c[i].span)).map(x => `${x.start} ${x.subject}`).join(', '); };
  expect(day('Tuesday') === '19:50 Physical Sciences' && day('Wednesday') === '16:00 Mathematics, 19:50 Physical Sciences' && day('Friday') === '18:00 Accounting' && day('Sunday').startsWith('10:00 Mathematics, 16:45 Accounting'), `the changed days: Tue ${day('Tuesday')}; Wed ${day('Wednesday')}; Fri ${day('Friday')}; Sun ${day('Sunday')}`);
  const note = (v.html.match(/<p class="tt-note tt-changes"><svg[\s\S]*?<\/svg><span><b>This week is different\.<\/b> ([^<]*)<\/span><\/p>/) || [])[1] || '';
  expect(note === 'No Life Sciences lesson on Tuesday 9 February. An extra Mathematics lesson on Wednesday 10 February, 16:00 to 17:00. The Mathematics lesson of Friday 12 February has moved to Sunday 14 February, 10:00 to 11:30.', `the sentence above the week: "${note}"`);
  expect(v.html.indexOf('tt-changes') < v.html.indexOf('tt-card') && JSON.stringify(pdf(v.html).pages) === pdfBefore, 'the sentence is not above the table, or the PDF changed');
  // the week after has no change
  v = visit(['user=learner', 'now=2027-02-16T14:10']);
  expect(!/tt-changes/.test(v.html) && cells(v.html).length === 14, `the week after: ${cells(v.html).length} rows${/tt-changes/.test(v.html) ? ', and a sentence about changes' : ''}`);
  // a parent and the team read the same week
  for (const who of ['advisor', 'staff']) { const seen = visit([`user=${who}`, NOW]).html; expect(/This week is different\./.test(seen), `${who} does not see the changed week: ${(seen.match(/<caption>[^<]*|class="card empty">[^<]*|^REDIRECT.*/m) || [seen.slice(0, 80)])[0]}`); }
  // removing the cancellation brings the lesson back
  v = remove(rows2[0][1]);
  expect(sentTo(v) === `${ADMIN}&set=changes&sxp_saved=removed` && kept(v).length === 2 && ahead().includes('2027-02-09 18:00 19:30 Life Sciences'), `removing a change: ${sentTo(v)}, ${kept(v).length} kept`);
  v = remove('nothing');
  expect(kept(v).length === 2, 'removing a change that is not there took one away');

  begin('a change that is refused', siteFromMock().site);
  const refused = (boxes, want, had = 0) => {
    const r2 = add(boxes);
    const said = problems(screen('changes', [NOW, 'get=sxp_err:1']).html);
    expect(sentTo(r2) === `${ADMIN}&set=changes&sxp_err=1` && kept(r2).length === had && said.join(' | ') === want.join(' | '), `${JSON.stringify(boxes)}: sent to ${sentTo(r2) || r2.html.slice(0, 60)}, said "${said.join(' | ')}"`);
  };
  refused({}, ['Choose what changes.', 'Choose the course.', 'Choose the date.']);
  refused({ kind: 'off', course: 'caps-11-history', date: '2027-02-09' }, ['Choose the course.']);
  refused({ kind: 'off', course: MA, date: '2027-02-08' }, ['The date has passed. Choose today or a later day.']);
  refused({ kind: 'off', course: MA, date: '2027-02-31' }, ['Choose the date.']);
  refused({ kind: 'off', course: MA, date: '2027-02-10' }, ['CAPS Grade 11 Mathematics has no lesson on Wednesday 10 February.']);
  refused({ kind: 'moved', course: MA, date: '2027-02-10', to: '2027-02-11', start: '16:00', end: '17:00' }, ['CAPS Grade 11 Mathematics has no lesson on Wednesday 10 February.']);
  refused({ kind: 'moved', course: MA, date: '2027-02-12', start: '16:00', end: '17:00' }, ['Choose the date the lesson moves to.']);
  refused({ kind: 'moved', course: MA, date: '2027-02-12', to: '2027-02-01', start: '16:00', end: '17:00' }, ['The date the lesson moves to has passed.']);
  refused({ kind: 'extra', course: MA, date: '2027-02-10' }, ['Give the time the lesson starts and the time it ends.']);
  refused({ kind: 'extra', course: MA, date: '2027-02-10', start: '17:00', end: '16:00' }, ['The lesson ends before it starts. Check the two times.']);
  refused({ kind: 'extra', course: MA, date: '2027-02-10', start: '16:00', end: '17:00', link: 'javascript:alert(1)' }, ['The Microsoft Teams link must be a whole address that starts with https://']);
  // what was typed is shown again
  v = screen('changes', [NOW, 'get=sxp_err:1']);
  expect(/<strong>Nothing was saved\.<\/strong>/.test(v.html) && /<option value="extra" selected=['"]selected['"]>/.test(v.html) && /<option value="caps-11-mathematics" selected=['"]selected['"]>/.test(v.html) && /name="date" value="2027-02-10"/.test(v.html) && /name="start" value="16:00"/.test(v.html) && !/javascript:alert\(1\)"?>/.test(v.html.replace(/value="javascript:alert\(1\)"/, '')), 'the form does not show what was typed');
  expect(!/name="tell" value="1" checked/.test(v.html), 'Tell The Class came back ticked though it was not');
  // who may add or remove, and a form without its code
  v = add({ kind: 'off', course: LS, date: '2027-02-09' }, ['user=tutor']);
  expect(/^DIED You are not allowed to change the timetable\./.test(v.html) && kept(v).length === 0, `a tutor adding a change: ${v.html.slice(0, 80)}`);
  v = remove('x', ['user=advisor']);
  expect(/^DIED You are not allowed to change the timetable\./.test(v.html), `a Subject Advisor removing a change: ${v.html.slice(0, 80)}`);
  v = visit(['admin-post=sxp_add_change', 'post=_wpnonce:wrong', 'post=kind:off', `post=course:${LS}`, 'post=date:2027-02-09', NOW, 'user=staff']);
  expect(/^DIED/.test(v.html) && kept(v).length === 0, `a form without its code: ${v.html.slice(0, 80)}`);
  // one lesson takes one change, and the same change is not kept twice
  v = add({ kind: 'off', course: LS, date: '2027-02-09' });
  expect(sentTo(v) === `${ADMIN}&set=changes&sxp_saved=change` && kept(v).length === 1 && news(v).length === 0, `a change without telling the class: ${sentTo(v)}, ${news(v).length} announcements`);
  add({ kind: 'moved', course: LS, date: '2027-02-09', to: '2027-02-10', start: '16:00', end: '17:00' });
  expect(problems(screen('changes', [NOW, 'get=sxp_err:1']).html).join() === 'The CAPS Grade 11 Life Sciences lesson of Tuesday 9 February already has a change. Remove that one first.', 'a second change to one lesson was not refused');
  add({ kind: 'extra', course: MA, date: '2027-02-10', start: '16:00', end: '17:00' });
  v = add({ kind: 'extra', course: MA, date: '2027-02-10', start: '16:00', end: '17:00' });
  expect(kept(v).length === 2 && problems(screen('changes', [NOW, 'get=sxp_err:1']).html).join() === 'That change is saved already.', `the same change twice: ${kept(v).length} kept`);

  // saved junk is left out, a break keeps its days free, and old changes are let go
  const old = siteFromMock().site;
  old.options.sxp_timetable.breaks = [{ from: '2027-02-12', to: '2027-02-12' }];
  old.options.sxp_timetable_changes = ['x', { id: 'a', kind: 'sideways', course: MA, date: '2027-02-10' }, { id: 'b', kind: 'off', course: 'caps-11-history', date: '2027-02-10' }, { id: 'c', kind: 'extra', course: MA, date: '2027-02-10', start: '<script>', end: '17:00' },
    { id: 'd', kind: 'moved', course: MA, date: '2027-02-12', start: '16:00', end: '17:00' }, { id: 'e', kind: 'off', course: MA, date: '2026-11-02' }, { id: 'f', kind: 'extra', course: MA, date: '2027-01-20', start: '16:00', end: '17:00', link: 'http://plain.example.com' },
    { id: 'g', kind: 'extra', course: MA, date: '2027-02-12', start: '09:00', end: '10:00', link: '' }];
  begin('saved junk, a break and old changes', old);
  got = answer(visit([NOW, 'ask=sxp_timetable_changes', `ask=sxp_learner_lessons:${LEARNER},7`]));
  expect(got[0].map(x => x.id).join() === 'e,f,g' && got[0][1].link === '', `what is kept of saved junk: ${JSON.stringify(got[0])}`);
  // in a break the standing lessons do not run, and an extra lesson on that day still does
  expect(told(got[1]).filter(l => /^2027-02-12/.test(l)).join() === '2027-02-12 09:00 10:00 Mathematics', `the break's day: ${told(got[1]).filter(l => /^2027-02-12/.test(l))}`);
  refused({ kind: 'off', course: MA, date: '2027-02-12' }, ['CAPS Grade 11 Mathematics has no lesson on Friday 12 February.'], 8);
  v = screen('changes', [NOW]);
  expect(listed(v.html).map(x => x[1]).join() === 'g', `only the changes ahead are listed: ${listed(v.html).map(x => x[1])}`);
  v = add({ kind: 'off', course: MA, date: '2027-02-15' });
  expect(kept(v).map(x => x.id).slice(0, 2).join() === 'f,g' && kept(v).length === 3, `after adding one, the changes kept: ${kept(v).map(x => x.id)}`);
}

console.log(`timetable cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
