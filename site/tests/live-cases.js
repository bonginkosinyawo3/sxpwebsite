// What the dashboard says about live lessons, checked with the WordPress stand-in (shim.php). No browser is needed.
// One evening on Home, minute by minute around a lesson: what the box, the list and Class Details say, and from
// when to when the Microsoft Teams link is on the page at all. Then who gets the link (a learner enrolled in the
// lesson's course, and an administrator; a tutor's and a Subject Advisor's own are in team-cases.js), a lesson with no link saved, Upcoming Live Lessons, My Courses, the course page, and the
// counting words at their edges ("59 min", "1 h", "1 h 1 min", "1 day").
// The lessons are the mock's own timetable (dash-data.js). The look is compared with the mock in compare-live.js.
// Usage: node site/tests/live-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, empty, TEAMS } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, now, args = ['user=learner']) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit at ${now} gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return html;
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const unescape = s => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const plain = s => unescape(s.replace(/<br>/g, ' | ').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
// seconds since 1970 of a moment in South Africa (two hours ahead of UTC all year)
const at = text => Date.parse(text + ':00+02:00') / 1000;

// what Home's box says
function box(html) {
  const m = html.match(/<section class="next( none)?"(?: data-tour[a-z-]*="[^"]*")*>([\s\S]*?)<\/section>/);
  if (!m) return null;
  const a = m[2].match(/<a class="btn"([^>]*)>([\s\S]*?)<\/a>/);
  return { none: !!m[1], title: plain((m[2].match(/<h2>([\s\S]*?)<\/h2>/) || ['', ''])[1]), words: plain((m[2].match(/<p[^>]*>([\s\S]*?)<\/p>/) || ['', ''])[1]),
    count: (m[2].match(/<p( data-count="[^"]*" data-at="\d+" data-say="[^"]*")?>/) || ['', ''])[1] || '',
    href: a ? unescape((a[1].match(/href="([^"]*)"/) || ['', ''])[1]) : '', off: a ? /aria-disabled="true"/.test(a[1]) : null, button: a ? plain(a[2]) : '', title2: a ? (a[1].match(/title="([^"]*)"/) || ['', ''])[1] : '' };
}
// the rows of a lesson list
const rows = html => [...html.matchAll(/<div class="lesson" role="button" tabindex="0" data-i="(\d+)" data-key="([^"]*)"><div class="when"><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div>\s*<div><h3>([^<]*)<\/h3><p([^>]*)>([^<]*)<\/p><span class="details">Class Details<\/span><\/div>\s*<a class="btn (soon|later)"([^>]*)>([^<]*)<\/a><\/div>/g)]
  .map(m => ({ i: Number(m[1]), key: m[2], time: m[3], under: m[4], name: unescape(m[5]), count: m[6].trim(), words: unescape(m[7]), kind: m[8], href: unescape((m[9].match(/href="([^"]*)"/) || ['', ''])[1]), off: /aria-disabled="true"/.test(m[9]), button: m[10], blank: /target="_blank" rel="noopener noreferrer"/.test(m[9]) }));
// each row's Class Details
const sheets = html => [...html.matchAll(/<template id="class-(\d+)">([\s\S]*?)<\/template>/g)].map(m => {
  const a = m[2].match(/<a class="btn btn-blue"([^>]*)>([^<]*)<\/a>/);
  return { i: Number(m[1]), title: plain((m[2].match(/<h2 id="class-title">([\s\S]*?)<\/h2>/) || ['', ''])[1]), when: plain((m[2].match(/<p class="when">([\s\S]*?)<\/p>/) || ['', ''])[1]), chip: /<span class="live-chip">Live now<\/span>/.test(m[2]),
    topic: plain((m[2].match(/<h3 class="topic">([\s\S]*?)<\/h3>/) || ['', ''])[1]), status: plain((m[2].match(/<span class="status"[^>]*>([\s\S]*?)<\/span>/) || ['', ''])[1]), count: (m[2].match(/<span class="status"( data-count[^>]*)?>/) || ['', ''])[1] || '',
    letter: plain((m[2].match(/<div class="ic"[^>]*>([^<]*)<\/div>/) || ['', ''])[1]), href: a ? unescape((a[1].match(/href="([^"]*)"/) || ['', ''])[1]) : '', off: a ? /aria-disabled="true"/.test(a[1]) : null, button: a ? a[2] : '' };
});
const clock = html => { const m = html.match(/<script type="application\/json" id="live-clock">([^<]*)<\/script>/); return m ? JSON.parse(m[1]) : null; };
const links = html => [...new Set(html.match(/https:\/\/teams\.microsoft\.com[^"'<\s]*/g) || [])].map(unescape);
const menu = html => [...((html.match(/<aside class="side">[\s\S]*?<\/aside>/) || [''])[0]).matchAll(/<a ([^>]*)>/g)].map(m => ({ key: (m[1].match(/data-key="([^"]*)"/) || [])[1] || '', href: (m[1].match(/href="([^"]*)"/) || [])[1] || '', active: /class="active"/.test(m[1]) })).filter(x => x.key);

const mock = siteFromMock();
const slot = (subject, day) => mock.site.options.sxp_timetable.slots.find(s => s.course === `caps-11-${subject}` && s.day === day);
const LS = slot('life-sciences', 2).link;        // Tuesday 18:00 to 19:30, joining from 17:45

// ---------- one evening on Home ----------
begin('one evening on Home', mock.site);
let h = visit('dashboard', '2027-02-09T14:10');
let b = box(h), r = rows(h), s = sheets(h);
expect(b && !b.none && b.title === 'Life Sciences' && b.words === 'Your next live lesson is today, 18:00 to 19:30 | Start joining from 17:45, in 3 h 35 min', `at 14:10 the box says "${b && b.title}", "${b && b.words}"`);
expect(b && b.off && b.href === '' && b.button === 'Join On Teams' && b.title2 === 'Opens in Microsoft Teams', `at 14:10 the box's button: ${JSON.stringify(b)}`);
expect(b && b.count === ` data-count="until" data-at="${at('2027-02-09T17:45')}" data-say="Start joining from 17:45, in {}"`, `at 14:10 the box counts with "${b && b.count}"`);
expect(links(h).length === 0, `at 14:10 a Teams link is on the page: ${links(h)}`);
expect(r.map(x => `${x.time} ${x.under} ${x.name} [${x.words}] ${x.button} ${x.kind}`).join('; ') === '18:00 Today Life Sciences [18:00 to 19:30, in 4 hours] Join later; 19:50 Fri 12 Feb Mathematics [19:50 to 21:30, in 3 days] Join later; 16:45 Sat 13 Feb Life Sciences [16:45 to 18:15, in 4 days] Join later; 20:30 Sat 13 Feb Mathematics [20:30 to 22:30, in 4 days] Join later; 18:00 Mon 15 Feb Mathematics [18:00 to 19:30, in 6 days] Join later; 19:50 Mon 15 Feb Life Sciences [19:50 to 21:30, in 6 days] Join later', `at 14:10 the list: ${r.map(x => `${x.time} ${x.under} ${x.name} [${x.words}] ${x.button} ${x.kind}`).join('; ')}`);
expect(r.every(x => x.off && x.href === '') && r[0].count === `data-count="relative" data-at="${at('2027-02-09T18:00')}" data-say="18:00 to 19:30, {}"` && r[0].key === `caps-11-life-sciences@${at('2027-02-09T18:00')}`, `at 14:10 the rows: ${JSON.stringify(r[0])}`);
expect(s.length === 6 && s[0].title === 'CAPS Grade 11 Life Sciences' && s[0].when === 'Tuesday 9 February, 18:00 to 19:30' && !s[0].chip && s[0].topic === 'Topic To Be Confirmed' && s[0].status === 'Start joining from 17:45, in 3 h 35 min' && s[0].off && s[0].button === 'Join On Teams' && s[0].letter === 'L' && /data-count="until"/.test(s[0].count), `at 14:10 Class Details: ${JSON.stringify(s[0])}`);
expect(s[1] && s[1].when === 'Friday 12 February, 19:50 to 21:30' && s[1].status === 'Start joining from 19:30, in 3 days' && s[1].letter === 'M', `at 14:10 the second lesson's Class Details: ${JSON.stringify(s[1])}`);
expect(!/Posted by your tutor|In This Class|Before Class|Materials/.test(h), 'Class Details holds parts of a class plan, which tutors cannot post yet');
expect(/<div class="sheet" id="class-sheet" role="dialog" aria-modal="true" aria-labelledby="class-title" hidden>/.test(h) && /<noscript><style>\.lesson \.details\{display:none\}/.test(h), 'the sheet Class Details opens in, or the line for JavaScript off, is missing');
let c = clock(h);
expect(c && c.now === at('2027-02-09T14:10') && c.change === at('2027-02-09T17:45'), `at 14:10 the clock: ${JSON.stringify(c)}`);

h = visit('dashboard', '2027-02-09T17:44'); b = box(h);
expect(b.words === 'Your next live lesson is today, 18:00 to 19:30 | Start joining from 17:45, in 1 min' && b.off && links(h).length === 0 && rows(h)[0].words === '18:00 to 19:30, in 16 min', `at 17:44: "${b.words}", links ${links(h).length}, the row "${rows(h)[0].words}"`);

h = visit('dashboard', '2027-02-09T17:45'); b = box(h); r = rows(h); s = sheets(h); c = clock(h);
expect(b.words === 'Your next live lesson is today, 18:00 to 19:30 | You can join now' && !b.off && b.href === LS && b.button === 'Join On Teams' && b.count === '', `at 17:45 the box: ${JSON.stringify(b)}`);
expect(r[0].kind === 'soon' && r[0].href === LS && r[0].button === 'Join On Teams' && r[0].blank && !r[0].off && r[0].words === '18:00 to 19:30, in 15 min' && r.slice(1).every(x => x.off && x.kind === 'later' && x.button === 'Join'), `at 17:45 the rows: ${JSON.stringify(r.slice(0, 2))}`);
expect(s[0].status === 'You can join now on Microsoft Teams' && s[0].href === LS && !s[0].off && !s[0].chip && s[0].count === '' && s[1].off, `at 17:45 Class Details: ${JSON.stringify(s[0])}`);
expect(links(h).join() === LS, `at 17:45 the Teams links on the page: ${links(h)}`);
expect(c.change === at('2027-02-09T18:00'), `at 17:45 the page is asked for again at ${c.change}, expected the start`);

h = visit('dashboard', '2027-02-09T18:00'); b = box(h); r = rows(h); s = sheets(h);
expect(b.words === 'Live now, until 19:30 | You can join now' && b.href === LS && r[0].words === '18:00 to 19:30, Happening now' && r[0].count === '' && s[0].chip && s[0].when === 'Tuesday 9 February, 18:00 to 19:30Live now' && clock(h).change === at('2027-02-09T19:30'), `at 18:00: "${b.words}", "${r[0].words}", ${JSON.stringify(s[0])}`);
h = visit('dashboard', '2027-02-09T19:29'); b = box(h);
expect(b.words === 'Live now, until 19:30 | You can join now' && links(h).join() === LS, `at 19:29: "${b.words}", ${links(h)}`);

h = visit('dashboard', '2027-02-09T19:30'); b = box(h); r = rows(h); c = clock(h);
expect(b.title === 'Mathematics' && b.words === 'Your next live lesson is on Fri 12 Feb, 19:50 to 21:30 | Start joining from 19:30, in 3 days' && b.off && links(h).length === 0, `at 19:30 the lesson is over: "${b.title}", "${b.words}", ${links(h)}`);
expect(r.length === 5 && r[0].name === 'Mathematics' && r[0].under === 'Fri 12 Feb' && c.change === at('2027-02-10T00:00'), `at 19:30 the list has ${r.length} rows and the page is asked for again at ${c.change}`);
// the evening before: "tomorrow"; and after midnight the 7 days reach one day further
h = visit('dashboard', '2027-02-08T23:00'); b = box(h); r = rows(h);
expect(b.words === 'Your next live lesson is tomorrow, 18:00 to 19:30 | Start joining from 17:45, in 18 h 45 min' && r[0].under === 'Tomorrow' && r[0].words === '18:00 to 19:30, in 19 hours' && r.length === 4 && clock(h).change === at('2027-02-09T00:00'), `the evening before: "${b.words}", "${r[0].under}", "${r[0].words}", ${r.length} rows`);
h = visit('dashboard', '2027-02-09T00:00'); r = rows(h);
expect(r.length === 6 && r[0].under === 'Today' && r[5].under === 'Mon 15 Feb', `after midnight: ${r.length} rows, "${r[0].under}" to "${r[5] && r[5].under}"`);
// only six lessons in the list, however many the week has
h = visit('dashboard', '2027-02-12T08:00');
expect(rows(h).length === 6 && sheets(h).length === 6, `on a Friday morning the list has ${rows(h).length} rows`);

// ---------- the counting words at their edges ----------
begin('the counting words', mock.site);
for (const [now, until, rel] of [
  ['2027-02-09T16:46', 'in 59 min', 'in 1 hour'], ['2027-02-09T16:45', 'in 1 h', 'in 1 hour'], ['2027-02-09T16:44', 'in 1 h 1 min', 'in 1 hour'],
  ['2027-02-09T16:30', 'in 1 h 15 min', 'in 2 hours'], ['2027-02-09T17:01', 'in 44 min', 'in 59 min'], ['2027-02-09T17:00', 'in 45 min', 'in 1 hour'],
  ['2027-02-08T21:30', 'in 20 h 15 min', 'in 21 hours'], ['2027-02-09T17:59', '', 'in 1 min'],
  // after Tuesday's lesson the next is Friday 19:50, joining from 19:30
  ['2027-02-11T19:31', 'in 23 h 59 min', 'in 1 day'], ['2027-02-11T19:30', 'in 1 day', 'in 1 day'], ['2027-02-11T19:50', 'in 23 h 40 min', 'in 1 day'], ['2027-02-11T19:51', 'in 23 h 39 min', 'in 24 hours'],
  ['2027-02-11T07:29', 'in 2 days', 'in 2 days'], ['2027-02-11T07:31', 'in 1 day', 'in 2 days'], ['2027-02-10T19:30', 'in 2 days', 'in 2 days'],
]) {
  h = visit('dashboard', now); b = box(h); r = rows(h);
  const got = [(b.words.match(/, (in .*)$/) || ['', ''])[1], (r[0].words.match(/, (in .*)$/) || ['', ''])[1]];
  expect(got[0] === until && got[1] === rel, `at ${now}: "${got[0]}" and "${got[1]}", expected "${until}" and "${rel}"`);
}

// ---------- who gets the link ----------
const T = (t, titles) => ({ t, steps: titles.map(x => ({ title: x, kind: 'lesson' })) });
const lesson = (course, link = TEAMS(course.length)) => ({ course, day: 2, join: '17:45', start: '18:00', end: '19:30', link });
function family(how) {
  const site = empty(), next = { id: 200 };
  addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [T('Functions', ['Parabolas'])] });
  addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Life Sciences', topics: [T('Cells', ['Mitosis'])], ...how });
  site.options.sxp_timetable = { first: '', last: '', breaks: [], slots: [lesson('caps-11-mathematics'), lesson('caps-11-life-sciences'), lesson('caps-11-accounting'), lesson('caps-12-mathematics')] };
  return site;
}
const MATHS = TEAMS('caps-11-mathematics'.length), LIFE = TEAMS('caps-11-life-sciences'.length);
begin('who gets the link: a learner in both courses', family({}));
h = visit('dashboard', '2027-02-09T17:50');
expect(links(h).sort().join() === [MATHS, LIFE].sort().join() && rows(h).map(x => x.name).join() === 'Life Sciences,Mathematics', `in both courses: ${rows(h).map(x => x.name)}, ${links(h).length} links`);
for (const [what, how] of [['not enrolled in the second course', { enrolled: false }], ['whose enrolment in the second course is not complete', { enrolment: 'pending' }], ['whose second course is still a draft', { status: 'draft' }]]) {
  begin(`who gets the link: a learner ${what}`, family(how));
  for (const page of ['dashboard', 'live-lessons', 'my-courses', 'timetable']) {
    h = visit(page, '2027-02-09T17:50');
    const want = page === 'dashboard' || page === 'live-lessons' ? MATHS : '';
    expect(links(h).join() === want, `a learner ${what}, on ${page}: the Teams links are ${JSON.stringify(links(h))}`);
    if (want) expect(rows(h).length && rows(h).every(x => x.name.endsWith('Mathematics')), `a learner ${what}, on ${page}: lessons of ${[...new Set(rows(h).map(x => x.name))]}`);
  }
}
begin('who gets the link: staff, tutors and people not logged in', family({}));
for (const who of ['staff', 'tutor']) {
  h = visit('live-lessons', '2027-02-09T17:50', [`user=${who}`]);
  // the team sees the lessons of the courses they work with. An administrator works with every published course and
  // is given the link of each (owner, 19 Dec: "see and access everything, so courses, meeting links, timetables,
  // everything"); a tutor listed on no course has no lessons and no link
  const lessons = (h.match(/<div class="lesson[ "]/g) || []).length;
  expect(who === 'staff' ? lessons > 0 && [...new Set(links(h))].sort().join() === [MATHS, LIFE].sort().join() && clock(h) : links(h).length === 0 && !/teams\.microsoft\.com|Join On Teams|>Join</.test(h) && lessons === 0 && /<div class="card empty">No Live Lessons In The Next Two Weeks<\/div>/.test(h) && !clock(h), `${who} on Upcoming Live Lessons: ${lessons} lessons, ${links(h).length} links`);
}
h = visit('live-lessons', '2027-02-09T17:50', []);
expect(/^REDIRECT \/log-in\/\?redirect_to=%2Flive-lessons%2F$/m.test(h), `someone not logged in is sent to "${h.slice(0, 80)}"`);

// ---------- a lesson with no link saved ----------
const bare = siteFromMock().site;
bare.options.sxp_timetable.slots.find(x => x.course === 'caps-11-life-sciences' && x.day === 2).link = '';
begin('a lesson with no link saved', bare);
h = visit('dashboard', '2027-02-09T17:50'); b = box(h); r = rows(h); s = sheets(h); c = clock(h);
const WAIT = 'The link to join is not ready yet. Please check again in a few minutes.';
expect(b.words === `Your next live lesson is today, 18:00 to 19:30 | ${WAIT}` && b.off && b.href === '' && b.button === 'Join On Teams', `the box: ${JSON.stringify(b)}`);
expect(r[0].kind === 'later' && r[0].off && r[0].button === 'Join' && s[0].status === WAIT && s[0].off && links(h).length === 0, `the row and Class Details: ${JSON.stringify([r[0], s[0]])}`);
expect(c.change === c.now + 60, `the page is asked for again after ${c.change - c.now} seconds, expected 60`);
h = visit('dashboard', '2027-02-09T14:10');
expect(box(h).words === 'Your next live lesson is today, 18:00 to 19:30 | Start joining from 17:45, in 3 h 35 min' && clock(h).change === at('2027-02-09T17:45'), 'before joining opens a lesson with no link reads differently from any other');

// ---------- Upcoming Live Lessons ----------
begin('Upcoming Live Lessons', mock.site);
const days = html => [...html.matchAll(/<section class="sec"><div class="sec-head"><h2>([^<]*)<\/h2><span class="date">([^<]*)<\/span><\/div><div class="card lessons">([\s\S]*?)<\/div><\/section>/g)].map(m => ({ name: m[1], date: m[2], rows: rows(m[3] + '</div>') }));
h = visit('live-lessons', '2027-02-09T14:10');
let d = days(h);
expect(/<h1>Upcoming Live Lessons<\/h1>/.test(h) && /<a class="tour-link" href="\/timetable\/">Full Timetable<\/a>/.test(h), 'the heading or the Full Timetable link');
expect(d.map(x => `${x.name} (${x.date}) ${x.rows.length}`).join('; ') === 'Today (Tuesday 9 February) 1; Friday (Friday 12 February) 1; Saturday (Saturday 13 February) 2; Monday (Monday 15 February) 2; Tuesday (Tuesday 16 February) 1; Friday (Friday 19 February) 1; Saturday (Saturday 20 February) 2; Monday (Monday 22 February) 2', `the days: ${d.map(x => `${x.name} (${x.date}) ${x.rows.length}`).join('; ')}`);
r = rows(h);
expect(r.length === 12 && r[0].time === '18:00' && r[0].under === 'to 19:30' && r[0].name === 'CAPS Grade 11 Life Sciences' && r[0].words === 'Topic to be posted by your tutor' && r[0].count === '' && r.every((x, i) => x.i === i && x.off), `the rows: ${r.length}, ${JSON.stringify(r[0])}`);
expect(sheets(h).length === 12 && links(h).length === 0 && clock(h).change === at('2027-02-09T17:45'), `Class Details for ${sheets(h).length} rows, ${links(h).length} links`);
let m = menu(h);
expect(m.find(x => x.key === 'live').href === '/live-lessons/' && m.filter(x => x.active).map(x => x.key).join() === 'live', `the menu marks ${m.filter(x => x.active).map(x => x.key)}`);
expect(/id="sxp-live-js"/.test(h) && /<meta name="robots" content="noindex, noarchive">/.test(h), 'the page lacks its script, or may be listed by a search engine');
h = visit('live-lessons', '2027-02-09T17:50'); r = rows(h);
expect(r[0].kind === 'soon' && r[0].href === LS && r[0].button === 'Join On Teams' && links(h).join() === LS && sheets(h)[0].href === LS, `at 17:50: ${JSON.stringify(r[0])}`);
h = visit('live-lessons', '2027-02-08T23:00'); d = days(h);
expect(d[0].name === 'Tomorrow' && d[0].date === 'Tuesday 9 February' && d[1].name === 'Friday', `the evening before, the first day is "${d[0] && d[0].name}"`);
// two lessons at the same moment keep their own Class Details
const twin = family({});
begin('Upcoming Live Lessons, two lessons at once', twin);
h = visit('live-lessons', '2027-02-09T17:50'); r = rows(h); s = sheets(h);
expect(r.length === 4 && r[0].name === 'CAPS Grade 11 Life Sciences' && r[0].href === LIFE && s[0].href === LIFE && r[1].href === MATHS && s[1].href === MATHS && s[1].title === 'CAPS Grade 11 Mathematics' && r[0].key !== r[1].key, `two lessons at once: ${JSON.stringify(r.slice(0, 2).map(x => [x.name, x.href === LIFE, x.href === MATHS]))}`);
// nothing in the two weeks: a break, and a learner with no courses
const away = siteFromMock().site;
away.options.sxp_timetable.breaks = [{ from: '2027-02-09', to: '2027-02-19' }];
begin('Upcoming Live Lessons around a break', away);
d = days(visit('live-lessons', '2027-02-09T14:10'));
expect(d.map(x => x.date).join() === 'Saturday 20 February,Monday 22 February', `with a break, lessons on ${d.map(x => x.date)}`);
h = visit('dashboard', '2027-02-09T14:10');
expect(box(h).none && /<div class="card lessons"><div class="empty">No live lessons in the next 7 days\.<\/div><\/div>/.test(h) && !clock(h) && !/class-sheet/.test(h), 'Home in a break does not say there are no live lessons');
away.options.sxp_timetable.breaks = [{ from: '2027-02-09', to: '2027-03-31' }];
begin('Upcoming Live Lessons with nothing ahead', away);
h = visit('live-lessons', '2027-02-09T14:10');
expect(/<div id="days">\s*<div class="card empty">No Live Lessons In The Next Two Weeks<\/div>/.test(h) && rows(h).length === 0, 'the line for no lessons in two weeks');
begin('Upcoming Live Lessons, a learner with no courses', empty());
h = visit('live-lessons', '2027-02-09T14:10');
expect(/<div class="card empty">No Live Lessons In The Next Two Weeks<\/div>/.test(h), 'a learner with no courses');

// ---------- My Courses ----------
begin('My Courses', mock.site);
const facts = html => [...html.matchAll(/<article class="card course has-cv"[^>]*>([\s\S]*?)<\/article>/g)].map(a => ({ title: plain((a[1].match(/<h3>(?:<a [^>]*>)?([^<]*)/) || ['', ''])[1]), facts: [...a[1].matchAll(/<div class="fact">([\s\S]*?)<\/div>/g)].map(f => plain(f[1])) }));
let f = facts(visit('my-courses', '2027-02-09T14:10'));
expect(f.map(x => `${x.title}: ${x.facts[1] || 'none'}`).join('; ') === 'CAPS Grade 11 Mathematics: Next live lesson on Fri 12 Feb at 19:50; CAPS Grade 11 Life Sciences: Next live lesson today at 18:00', `the cards: ${f.map(x => `${x.title}: ${x.facts[1] || 'none'}`).join('; ')}`);
h = visit('my-courses', '2027-02-09T17:50');
expect(links(h).length === 0 && clock(h).change === at('2027-02-09T18:00') && !/class-sheet/.test(h), 'My Courses holds a Teams link, or is not asked for again when the lesson starts');
f = facts(visit('my-courses', '2027-02-08T23:00'));
expect(f[1].facts[1] === 'Next live lesson tomorrow at 18:00', `the evening before: "${f[1].facts[1]}"`);
f = facts(visit('dashboard', '2027-02-09T14:10'));
expect(f.length === 2 && f.every(x => x.facts.length === 1), 'Home\'s cards say when the next live lesson is; the mock\'s do not');
begin('My Courses around a break', away);
f = facts(visit('my-courses', '2027-02-09T14:10'));
expect(f.length === 2 && f.every(x => x.facts.length === 1 && /^Working through/.test(x.facts[0])), `with no lesson in the next 7 days: ${JSON.stringify(f.map(x => x.facts))}`);

// ---------- the course page ----------
begin('the course page', mock.site);
const idOf = title => Object.keys(mock.site.posts).find(id => mock.site.posts[id].title === title && mock.site.posts[id].type !== 'attachment');
const live = html => { const m = html.match(/<div class="live"><div><b>([^<]*)<\/b><span([^>]*)>([^<]*)<\/span><\/div><a class="btn"([^>]*)>([^<]*)<\/a><\/div>/); return m ? { head: m[1], count: m[2], status: m[3], href: unescape((m[4].match(/href="([^"]*)"/) || ['', ''])[1]), off: /aria-disabled="true"/.test(m[4]), button: m[5] } : null; };
h = visit(`step:${idOf('Body plans')}`, '2027-02-09T14:10');
let l = live(h);
expect(l && l.head === 'Next Live Lesson: Today at 18:00' && l.status === 'Start joining from 17:45, in 3 h 35 min' && /data-count="until"/.test(l.count) && l.off && l.button === 'Join' && links(h).length === 0, `under a recording at 14:10: ${JSON.stringify(l)}`);
expect(h.indexOf('<div class="live">') > h.indexOf('<div class="player">') && h.indexOf('<div class="live">') < h.indexOf('<div class="prose">') && clock(h).change === at('2027-02-09T17:45') && !/class-sheet/.test(h), 'the box is not between the recording and the text');
h = visit(`step:${idOf('Body plans')}`, '2027-02-09T17:50'); l = live(h);
expect(l && l.status === 'You can join now on Microsoft Teams' && l.href === LS && !l.off && l.button === 'Join On Teams' && l.count === '' && links(h).join() === LS, `under a recording at 17:50: ${JSON.stringify(l)}`);
h = visit(`step:${idOf('Body plans')}`, '2027-02-10T09:00'); l = live(h);
expect(l && l.head === 'Next Live Lesson: Sat 13 Feb at 16:45' && l.status === 'Start joining from 16:30, in 3 days', `the day after: ${JSON.stringify(l)}`);
// a lesson with no recording has no box, as in the mock; and a Mathematics lesson never shows the Life Sciences link
h = visit(`step:${idOf('Key words for body plans')}`, '2027-02-09T17:50');
expect(!live(h) && links(h).length === 0 && !clock(h), 'a lesson with no recording shows the next live lesson');
begin('the course page around a break', away);
h = visit(`step:${idOf('Body plans')}`, '2027-02-09T14:10');
expect(!live(h) && /<div class="player">/.test(h), 'with no lesson in the next 7 days the box still shows');

// ---------- who pressed Join (owner, 22 Dec: close the gaps) ----------
// A learner's Join button carries the lesson's name, and a press is told to the site in the background. The
// button stays the Teams link; the note is kept against the learner and read by the team's Class List.
{
  const crypto = require('crypto');
  const CODE = crypto.createHash('md5').update('shim-nonce' + 'sxp_joined').digest('hex');
  const LSKEY = `caps-11-life-sciences@${at('2027-02-09T18:00')}`;
  const said = (now, args) => { const h = visit('x', now, ['ajax=sxp_joined', ...args]); return { answer: h.trim(), site: JSON.parse(fs.readFileSync(db, 'utf8')) }; };
  const noted = r => ((r.site.usermeta || {})[21] || {}).sxp_joined || {};
  const clockOf = h => JSON.parse((h.match(/<script type="application\/json" id="live-clock">([\s\S]*?)<\/script>/) || ['', '{}'])[1]);
  const joinLinks = h => [...h.matchAll(/<a class="[^"]*" href="https:\/\/teams[^"]*" target="_blank" rel="noopener noreferrer"([^>]*)>/g)].map(m => (m[1].match(/data-joined="([^"]*)"/) || [])[1] || '');

  begin('who pressed Join: the button', mock.site);
  let h = visit('dashboard', '2027-02-09T17:50');
  expect(joinLinks(h).length > 0 && joinLinks(h).every(x => x === LSKEY), `a learner's open Join buttons carry: ${JSON.stringify(joinLinks(h))}`);
  expect(clockOf(h).joined && /\/wp-admin\/admin-ajax\.php$/.test(clockOf(h).joined.to) && clockOf(h).joined.code === CODE, `the page's clock for a learner: ${JSON.stringify(clockOf(h))}`);
  h = visit('live-lessons', '2027-02-09T17:50');
  expect(joinLinks(h).length > 0 && joinLinks(h).every(x => x === LSKEY), `Upcoming Live Lessons: ${JSON.stringify(joinLinks(h))}`);
  h = visit('dashboard', '2027-02-09T14:10');
  expect(joinLinks(h).length === 0 && !/data-joined/.test(h), 'a button that is not open yet carries the lesson');
  // the team joins too, and is not noted; a parent has no button
  h = visit('live-lessons', '2027-02-09T17:50', ['user=staff']);
  expect(joinLinks(h).length > 0 && joinLinks(h).every(x => x === '') && !clockOf(h).joined, `an administrator's buttons: ${JSON.stringify(joinLinks(h))}, clock ${JSON.stringify(clockOf(h))}`);
  h = visit('dashboard', '2027-02-09T17:50', ['user=parent']);
  expect(!/data-joined/.test(h) && !clockOf(h).joined, 'a parent is given a way to be noted');

  begin('who pressed Join: the note', mock.site);
  let r = said('2027-02-09T17:50', ['user=learner', `post=code:${CODE}`, `post=lesson:${LSKEY}`]);
  const first = noted(r)['caps-11-life-sciences-20270209-1800'];
  expect(r.answer === 'JSON {"noted":true}' && Object.keys(noted(r)).length === 1 && Number.isInteger(first) && first > 1700000000, `a press during the lesson's joining time: ${r.answer}, ${JSON.stringify(noted(r))}`);
  // a second press keeps the first moment
  fs.writeFileSync(db, JSON.stringify({ ...r.site, usermeta: { ...r.site.usermeta, 21: { ...r.site.usermeta[21], sxp_joined: { 'caps-11-life-sciences-20270209-1800': 1800000000 } } } }));
  r = said('2027-02-09T18:40', ['user=learner', `post=code:${CODE}`, `post=lesson:${LSKEY}`]);
  expect(r.answer === 'JSON {"noted":true}' && noted(r)['caps-11-life-sciences-20270209-1800'] === 1800000000 && Object.keys(noted(r)).length === 1, `a second press: ${r.answer}, ${JSON.stringify(noted(r))}`);
  // what is not noted: before joining opens, after the lesson, a wrong code, a lesson that is not theirs or not real, the team, a parent, nobody
  begin('who pressed Join: what is not noted', mock.site);
  for (const [why, now, args] of [
    ['before joining opens', '2027-02-09T17:30', ['user=learner', `post=code:${CODE}`, `post=lesson:${LSKEY}`]],
    ['after the lesson', '2027-02-09T19:31', ['user=learner', `post=code:${CODE}`, `post=lesson:${LSKEY}`]],
    ['a wrong code', '2027-02-09T17:50', ['user=learner', 'post=code:wrong', `post=lesson:${LSKEY}`]],
    ['no code', '2027-02-09T17:50', ['user=learner', `post=lesson:${LSKEY}`]],
    ['a lesson that is not on', '2027-02-09T17:50', ['user=learner', `post=code:${CODE}`, `post=lesson:caps-11-life-sciences@${at('2027-02-09T18:01')}`]],
    ['another grade\'s lesson', '2027-02-09T17:50', ['user=learner', `post=code:${CODE}`, `post=lesson:caps-12-mathematics@${at('2027-02-09T18:00')}`]],
    ['an administrator', '2027-02-09T17:50', ['user=staff', `post=code:${CODE}`, `post=lesson:${LSKEY}`]],
    ['a tutor', '2027-02-09T17:50', ['user=tutor', `post=code:${CODE}`, `post=lesson:${LSKEY}`]],
    ['a parent', '2027-02-09T17:50', ['user=parent', `post=code:${CODE}`, `post=lesson:${LSKEY}`]],
  ]) {
    r = said(now, args);
    expect(r.answer === 'JSON {"noted":false}' && !Object.values(r.site.usermeta || {}).some(m => m && m.sxp_joined), `${why}: ${r.answer}, ${JSON.stringify(Object.entries(r.site.usermeta || {}).filter(([, m]) => m && m.sxp_joined))}`);
  }
  r = said('2027-02-09T17:50', [`post=code:${CODE}`, `post=lesson:${LSKEY}`]);
  expect(r.answer === '0' && !Object.values(r.site.usermeta || {}).some(m => m && m.sxp_joined), `nobody logged in: ${r.answer}`);

  // the Class List's sentence: the course's live lessons of the last 14 days, since presses were first noted
  const counted = (since, joined, now = '2027-02-09T19:40') => {
    const site = JSON.parse(JSON.stringify(mock.site));
    if (since) site.options.sxp_joined_since = since;
    site.usermeta = { ...(site.usermeta || {}), 21: { ...((site.usermeta || {})[21] || {}), sxp_joined: joined } };
    begin(`who pressed Join: the Class List since ${since}`, site);
    const page = visit('my-courses', now, ['user=staff', 'get=class:caps-11-life-sciences']);
    return plain((page.match(/<li class="as-row"><div class="ic n">TN<\/div><div><h3>Thabo Nkosi<\/h3><p>([\s\S]*?)<\/p>/) || ['', page.slice(0, 80)])[1]);
  };
  const ONE = { 'caps-11-life-sciences-20270209-1800': 1802188000, 'caps-11-mathematics-20270208-1800': 1802100000, 'caps-11-life-sciences-20261101-1800': 1790000000, junk: 'x' };
  let line = counted(0, ONE);
  expect(/ Pressed Join for 1 of the 6 live lessons in the last 14 days\.$/.test(line), `six lessons in 14 days, one joined: "${line}"`);
  line = counted(at('2027-02-08T00:00'), ONE);
  expect(/ Pressed Join for 1 of the 2 live lessons in the last 14 days\.$/.test(line), `noting began on Monday: "${line}"`);
  line = counted(at('2027-02-09T17:00'), ONE);
  expect(/ Pressed Join for the live lesson in the last 14 days\.$/.test(line), `noting began this afternoon: "${line}"`);
  line = counted(at('2027-02-09T17:00'), {});
  expect(/ Did not press Join for the live lesson in the last 14 days\.$/.test(line), `one lesson, not joined: "${line}"`);
  line = counted(at('2027-02-09T19:00'), ONE);
  expect(/steps? (is )?done\.$|steps (in this course )?yet\.$/.test(line) && !/Join/.test(line), `no lesson to count yet: "${line}"`);
  line = counted(at('2027-02-08T00:00'), { 'caps-11-life-sciences-20270209-1800': 1, 'caps-11-life-sciences-20270208-1950': 2 });
  expect(/ Pressed Join for all 2 live lessons in the last 14 days\.$/.test(line), `both joined: "${line}"`);
  line = counted(at('2027-02-08T00:00'), {});
  expect(/ Pressed Join for none of the 2 live lessons in the last 14 days\.$/.test(line), `none joined: "${line}"`);
}

console.log(`live lesson cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
