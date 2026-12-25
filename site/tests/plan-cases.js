// What Class Plans does (owner, 18 Dec: "add class plans to the site"), checked with the WordPress stand-in
// (shim.php). No browser is needed. A class plan is what a live lesson will be about, posted by its tutor before the
// lesson: the topic, what the class is about, its points, what to do before it, and files. This plays who gets the
// page and its place in the menu; the list (the next seven days, a tutor's own courses, an administrator's every
// course); the form and whose lessons it opens for; a plan saved, changed and read (by the learner, the parent and
// the team, in Class Details, Upcoming Live Lessons and the tutor's Home); every refusal with its words, and what
// was typed kept; the files (kinds, sizes, how many, one that fails, ones kept and taken off); and that nobody
// else can post one. Each story starts with its own site.
// Usage: node site/tests/plan-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockPlans } = require('./dash-data.js');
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
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const kept = () => JSON.parse(fs.readFileSync(db, 'utf8'));

// the rows of Class Plans (and of a tutor's Home): "18:00 to 19:30 | course | topic | Add Plan [btn] address"
const rows = html => [...html.matchAll(/<div class="lesson cplan"><div class="when"><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div>\s*<div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<a class="([^"]*)" href="([^"]*)">([^<]*)<\/a><\/div>/g)].map(m => `${m[1]} ${m[2]} | ${un(m[3])} | ${un(m[4])} | ${m[7]} [${m[5]}] ${un(m[6])}`);
const days = html => [...html.matchAll(/<div class="sec-head"><h2>([^<]*)<\/h2><span class="date">([^<]*)<\/span><\/div>/g)].map(m => `${m[1]}, ${m[2]}`);
const said = html => un((html.match(/<div id="days" data-said="([^"]*)"/) || [])[1] || '');
// the form: is it open, for which lesson, what its boxes hold, the files it lists, and the lines in red
const form = html => {
  const sheet = part(html, 'id="plan-sheet"', '<noscript><style>');
  if (!sheet) return null;
  return {
    when: un((sheet.match(/<p class="when">([^<]*)<\/p>/) || [])[1] || ''),
    action: un((sheet.match(/<form[^>]* action="([^"]*)"/) || [])[1] || ''),
    code: (sheet.match(/name="code" value="([^"]*)"/) || [])[1] || '',
    topic: un((sheet.match(/id="p-topic"[^>]* value="([^"]*)"/) || [])[1] || ''),
    about: un((sheet.match(/id="p-about"[^>]*>([^<]*)<\/textarea>/) || [])[1] || ''),
    outline: un((sheet.match(/id="p-outline"[^>]*>([^<]*)<\/textarea>/) || [])[1] || ''),
    prep: un((sheet.match(/id="p-prep"[^>]*>([^<]*)<\/textarea>/) || [])[1] || ''),
    files: [...sheet.matchAll(/<li><span>([^<]*)<\/span><b>([^<]*)<\/b><input type="hidden" name="keep\[\]" value="(\d+)">/g)].map(m => `${m[1]} ${un(m[2])} ${m[3]}`),
    bad: [...sheet.matchAll(/<div class="field bad"[^>]*><label for="([^"]*)"/g)].map(m => m[1]).join(),
    lines: [...sheet.matchAll(/<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => un(m[1])),
  };
};
// Class Details of one lesson on a page, as words; and the rows of Upcoming Live Lessons
const details = (html, i = 0) => text(part(html, `<template id="class-${i}">`, '</template>'));
const live = html => [...html.matchAll(/<div class="lesson" role="button"[\s\S]*?<h3>([^<]*)<\/h3><p>([^<]*)<\/p>/g)].map(m => `${un(m[1])} | ${un(m[2])}`);

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, LEARNER = 21, PARENT = 41, APPLICANT = 61, BOTH = 70;
const TUE = 'caps-11-life-sciences-20270209-1800', SAT = 'caps-11-life-sciences-20270213-1645', MON = 'caps-11-life-sciences-20270215-1950';
const FRI_MA = 'caps-11-mathematics-20270212-1950';
const HERE = '/class-plans/';
const LINE = {
  topic: 'Add the topic first.', long: 'Keep the topic under 150 characters.', about: 'Keep this under 800 characters.', points: 'Keep to 10 points, each under 160 characters.', prep: 'Keep this under 500 characters.',
  kind: 'Add PDF, Word, PowerPoint or Excel files, or JPG or PNG pictures.', big: 'A file is too big. The limit is 20 MB for each file.', many: 'A class plan takes up to 6 files.', all: 'The files are too big to send together. Add fewer files and try again.',
  again: 'Something went wrong while sending the form. Please try again.', gone: 'That lesson is no longer in the next seven days.', often: 'Too many class plans were saved from this connection. Please try again in an hour.',
};

// The mock's two courses and week. Sipho tutors Life Sciences, Kagiso Mathematics; Palesa is the Subject Advisor for
// Life Sciences; Nomsa is Thabo's parent; one person is still an applicant; one tutors Mathematics and advises Life Sciences.
function school(more = () => {}) {
  const M = siteFromMock();
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[PARENT] = Object.assign(M.site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER });
  M.site.users = {
    [APPLICANT]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['sxp_applicant'], registered: '2027-02-03 09:30:00' },
    [BOTH]: { user_login: 'zanele@example.com', user_email: 'zanele@example.com', display_name: 'Zanele Dube', first_name: 'Zanele', last_name: 'Dube', roles: ['tutor_instructor'], registered: '2027-01-10 09:30:00' },
  };
  M.site.usermeta[BOTH] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])], sxp_advisor_subjects: ['Life Sciences'] };
  more(M);
  return M;
}
const plansIn = s => Object.keys(s.posts).filter(i => s.posts[i].type === 'sxp_class_plan').map(Number);
const planOf = (s, name) => { const id = plansIn(s).find(i => (s.meta[i] || {})._sxp_plan_key === name); return id ? Object.assign({ id, title: s.posts[id].title, author: s.posts[id].author, status: s.posts[id].status }, s.meta[id]._sxp_plan) : null; };
const filesOf = (s, plan) => plan.files.map(f => s.posts[f] ? `${s.posts[f].title} ${s.posts[f].url} ${s.posts[f].parent === plan.id ? 'own' : s.posts[f].parent}` : `${f} gone`);
const open = (who, name, now) => visit('class-plans', [`user=${who}`, `get=plan:${name}`], now);
// the form sent as that person: its code is read from the form first, unless one is given
function save(who, name, boxes = {}, more = [], now, code) {
  if (code === undefined) code = (form(open(who, name, now).html) || {}).code || '';
  return visit('class-plans', [`user=${who}`, `get=plan:${name}`, 'post=sxp_plan:save', `post=code:${code}`, ...Object.entries(boxes).map(([k, v]) => `post=${k}:${v}`), ...more], now);
}
const PLAN = { topic: 'Body plans and symmetry', about: 'An overview of the six animal phyla.', outline: 'Why animals are grouped\n\n  Radial and bilateral symmetry \nBody cavities', prep: 'Bring your textbook to page 112.' };

// ---------- who gets Class Plans ----------
let M = school();
begin('who gets Class Plans', M.site);
let v = visit('class-plans', ['user=tutor']);
same(menu(v.html), 'home,plans,marking,atp,observations,planner,tasklog,courses,timetable,announcements,resources', "a tutor's menu");
expect(/<h1>Class Plans<\/h1>/.test(v.html) && /Learners see the plan in Class Details before the lesson\./.test(v.html) && /<a data-key="plans" href="\/class-plans\/"[^>]*class="[^"]*active/.test(v.html.replace(/class="([^"]*)" (data-key="plans" href="\/class-plans\/")/, '$2 class="$1"')) , "a tutor's Class Plans page and its place in the menu");
v = visit('class-plans', ['user=staff']);
expect(menu(v.html).includes(',plans,marking,') && /<h1>Class Plans<\/h1>/.test(v.html), `an administrator's menu: ${menu(v.html)}`);
for (const [who, name] of [['advisor', 'a Subject Advisor'], ['learner', 'a learner'], ['parent', 'a parent'], [`made${APPLICANT}`, 'an applicant']]) {
  v = visit('class-plans', [`user=${who}`]);
  same(sentTo(v), '/dashboard/', `${name} who asks for Class Plans is sent`);
  v = visit('dashboard', [`user=${who}`]);
  expect(!/data-key="plans"/.test(v.html) && !/class-plans/.test(v.html), `${name} is shown the way to Class Plans`);
  // and the form sent all the same saves nothing
  v = save(who, TUE, PLAN, [], undefined, 'made-up');
  expect(sentTo(v) === '/dashboard/' && !plansIn(kept()).length, `${name} sent the form: sent to "${sentTo(v)}", ${plansIn(kept()).length} plans kept`);
}
v = visit('class-plans', []);
expect(/^\/log-in\//.test(sentTo(v)) && !/Class Plans<\/h1>/.test(v.html), `someone not logged in is sent to "${sentTo(v)}"`);
v = visit('class-plans', ['post=sxp_plan:save', 'post=code:x', 'post=topic:Hello', `get=plan:${TUE}`]);
expect(!plansIn(kept()).length, 'someone not logged in saved a plan');

// ---------- the list ----------
begin('the list', school().site);
v = visit('class-plans', ['user=tutor']);
same(days(v.html), ['Today, Tuesday 9 February', 'Saturday, Saturday 13 February', 'Monday, Monday 15 February'], "a tutor's days");
same(rows(v.html), [`18:00 to 19:30 | CAPS Grade 11 Life Sciences | No class plan yet | Add Plan [btn] ${HERE}?plan=${TUE}`, `16:45 to 18:15 | CAPS Grade 11 Life Sciences | No class plan yet | Add Plan [btn] ${HERE}?plan=${SAT}`, `19:50 to 21:30 | CAPS Grade 11 Life Sciences | No class plan yet | Add Plan [btn] ${HERE}?plan=${MON}`], "a tutor's lessons");
expect(!form(v.html) && said(v.html) === '' && !/Mathematics/.test(part(v.html, '<div id="days"', '<noscript>')), 'the list alone: no form, no line, no other course');
v = visit('class-plans', ['user=tutor2']);
same(rows(v.html).map(r => r.split(' | ').slice(0, 2).join(' | ')), ['19:50 to 21:30 | CAPS Grade 11 Mathematics', '20:30 to 22:30 | CAPS Grade 11 Mathematics', '18:00 to 19:30 | CAPS Grade 11 Mathematics'], "the other tutor's lessons");
same(days(v.html), ['Friday, Friday 12 February', 'Saturday, Saturday 13 February', 'Monday, Monday 15 February'], "the other tutor's days");
v = visit('class-plans', ['user=staff']);
same(rows(v.html).map(r => r.split(' | ').slice(0, 2).join(' | ')), ['18:00 to 19:30 | CAPS Grade 11 Life Sciences', '19:50 to 21:30 | CAPS Grade 11 Mathematics', '16:45 to 18:15 | CAPS Grade 11 Life Sciences', '20:30 to 22:30 | CAPS Grade 11 Mathematics', '18:00 to 19:30 | CAPS Grade 11 Mathematics', '19:50 to 21:30 | CAPS Grade 11 Life Sciences'], "an administrator's lessons: every course");
same(days(v.html), ['Today, Tuesday 9 February', 'Friday, Friday 12 February', 'Saturday, Saturday 13 February', 'Monday, Monday 15 February'], "an administrator's days");
// a tutor who is also a Subject Advisor posts for the course they tutor only
v = visit('class-plans', [`user=made${BOTH}`]);
expect(rows(v.html).length === 3 && rows(v.html).every(r => / \| CAPS Grade 11 Mathematics \| /.test(r)), `a tutor who also advises another subject: ${rows(v.html).join(' / ')}`);
// the day after: tomorrow's name; while the lesson is on it is still listed, once it has ended it is not
v = visit('class-plans', ['user=tutor'], '2027-02-12T09:00');
same(days(v.html), ['Tomorrow, Saturday 13 February', 'Monday, Monday 15 February', 'Tuesday, Tuesday 16 February'], 'the days on Friday');
same(rows(visit('class-plans', ['user=tutor'], '2027-02-09T18:40').html).length, 3, 'the lessons while the first is on');
same(rows(visit('class-plans', ['user=tutor'], '2027-02-09T19:31').html).map(r => r.split(' | ')[0]), ['16:45 to 18:15', '19:50 to 21:30'], 'the lessons once the first has ended: seven days are today and the six after it');
// no lessons ahead
M = school(X => { X.site.options.sxp_timetable.slots = X.site.options.sxp_timetable.slots.filter(s => s.course !== 'caps-11-life-sciences'); });
begin('no lessons ahead', M.site);
v = visit('class-plans', ['user=tutor']);
expect(/<div class="card empty">No Live Lessons In The Next 7 Days<\/div>/.test(v.html) && !rows(v.html).length && !days(v.html).length, 'a tutor with no lessons ahead');
expect(!form(open('tutor', TUE).html), 'the form opened for a lesson that is not on the timetable');

// ---------- the form ----------
begin('the form', school().site);
v = open('tutor', TUE);
let f = form(v.html);
same(f && [f.when, f.action, f.topic, f.about, f.outline, f.prep, f.files, f.bad, f.lines, f.code.length > 5], ['CAPS Grade 11 Life Sciences, Tuesday 9 February, 18:00 to 19:30', `${HERE}?plan=${TUE}`, '', '', '', '', [], '', [], true], 'the empty form of a lesson');
expect(rows(v.html).length === 3 && /<h2 id="team-title">Class Plan<\/h2>/.test(v.html) && /<label for="p-topic">Topic<\/label>/.test(v.html) && /<label for="p-about">About This Class<\/label>/.test(v.html) && /<label for="p-outline">In This Class<\/label>/.test(v.html) && /One point on each line\./.test(v.html) && /<label for="p-prep">Before Class<\/label>/.test(v.html) && /What learners should do or bring\./.test(v.html) && /<label for="p-add">Materials<\/label>/.test(v.html) && />Add Files<\/button>/.test(v.html) && />Save Class Plan<\/button>/.test(v.html), 'the form over the list, with the mock\'s labels');
expect(/data-kinds="pdf,doc,docx,ppt,pptx,xls,xlsx,jpg,jpeg,png"/.test(v.html) && /data-max="20971520"/.test(v.html) && /data-most="6"/.test(v.html) && /accept="\.pdf,\.doc,\.docx,\.ppt,\.pptx,\.xls,\.xlsx,\.jpg,\.jpeg,\.png"/.test(v.html), 'what the form tells its script about files');
// whose lessons it opens for
expect(!form(open('tutor', FRI_MA).html) && rows(open('tutor', FRI_MA).html).length === 3, "another tutor's lesson opened a form");
expect(!!form(open('tutor2', FRI_MA).html) && !!form(open('staff', FRI_MA).html) && !!form(open('staff', TUE).html), 'the form for the lesson\'s own tutor and for an administrator');
expect(!form(open(`made${BOTH}`, TUE).html), 'a Subject Advisor who tutors another course opened the form of the course they advise');
for (const odd of ['caps-11-life-sciences-20270208-1950', 'caps-11-life-sciences-20270216-1800', 'caps-11-life-sciences-20270209-1801', 'nonsense', '../../etc', 'caps-12-mathematics-20270209-1800']) expect(!form(open('tutor', odd).html), `a form opened for "${odd}"`);
same(codeOk(), true, 'each person and each lesson has a code of its own');
function codeOk() { const a = form(open('tutor', TUE).html).code, b = form(open('tutor', SAT).html).code, c = form(open('staff', TUE).html).code; return a !== b && a !== c && b !== c; }

// ---------- a plan saved, read and changed ----------
begin('a plan saved, read and changed', school().site);
v = save('tutor', TUE, PLAN);
same(sentTo(v), `${HERE}?did=saved`, 'after a save the tutor is sent');
let s = kept(), p = planOf(s, TUE);
same(p && [p.title, p.author, p.status, p.about, p.outline, p.prep, p.files], [PLAN.topic, TUTOR, 'publish', PLAN.about, ['Why animals are grouped', 'Radial and bilateral symmetry', 'Body cavities'], PLAN.prep, []], 'the plan kept');
same(s.mail.length, 0, 'emails sent for a class plan');
v = visit('class-plans', ['user=tutor', 'get=did:saved']);
same([said(v.html), rows(v.html)[0]], ['Class plan saved.', `18:00 to 19:30 | CAPS Grade 11 Life Sciences | ${PLAN.topic} | Edit Plan [btn btn-ghost] ${HERE}?plan=${TUE}`], 'the list after the save');
expect(said(visit('class-plans', ['user=tutor', 'get=did:nonsense']).html) === '', 'a made-up word in the address says something');
f = form(open('tutor', TUE).html);
same(f && [f.topic, f.about, f.outline, f.prep], [PLAN.topic, PLAN.about, 'Why animals are grouped\nRadial and bilateral symmetry\nBody cavities', PLAN.prep], 'the saved plan in its form');
// the tutor's Home: the next three lessons with their plans
v = visit('dashboard', ['user=tutor']);
same(rows(v.html), [`18:00 Today | CAPS Grade 11 Life Sciences | ${PLAN.topic} | Edit Plan [btn btn-ghost] ${HERE}?plan=${TUE}`, `16:45 Sat 13 Feb | CAPS Grade 11 Life Sciences | No class plan yet | Add Plan [btn] ${HERE}?plan=${SAT}`, `19:50 Mon 15 Feb | CAPS Grade 11 Life Sciences | No class plan yet | Add Plan [btn] ${HERE}?plan=${MON}`], "the tutor's Home");
expect(/<h2>Class Plans<\/h2><a href="\/class-plans\/">View All<\/a>/.test(v.html), "Class Plans on the tutor's Home");
expect(!rows(visit('dashboard', ['user=staff']).html).length && !rows(visit('dashboard', ['user=advisor']).html).length, 'class plans on the Home of someone who is not a tutor');
// the learner: the topic in Upcoming Live Lessons, the plan in Class Details; a lesson without one as before
v = visit('live-lessons', ['user=learner']);
same(live(v.html).slice(0, 2), [`CAPS Grade 11 Life Sciences | ${PLAN.topic}`, 'CAPS Grade 11 Mathematics | Topic to be posted by your tutor'], "the learner's Upcoming Live Lessons");
const READ = `${PLAN.topic} Posted by your tutor ${PLAN.about} In This Class Why animals are grouped Radial and bilateral symmetry Body cavities Before Class ${PLAN.prep}`;
expect(details(v.html, 0).includes(`CAPS Grade 11 Life Sciences Tuesday 9 February, 18:00 to 19:30 ${READ} Start joining from 17:45`) && !/Materials/.test(details(v.html, 0)), `the learner's Class Details: ${details(v.html, 0)}`);
expect(details(v.html, 1).includes('Topic To Be Confirmed') && !/Posted by|In This Class|Before Class/.test(details(v.html, 1)), `Class Details of a lesson without a plan: ${details(v.html, 1)}`);
expect(details(visit('dashboard', ['user=learner']).html, 0).includes(READ), "the learner's Home shows the plan in Class Details");
// the parent reads the same; the team read who posted it
v = visit('live-lessons', ['user=parent']);
expect(details(v.html, 0).includes(READ) && !/teams\.microsoft/.test(v.html), `the parent's Class Details: ${details(v.html, 0)}`);
for (const who of ['staff', 'advisor', 'tutor']) expect(details(visit('live-lessons', [`user=${who}`]).html, 0).includes(`${PLAN.topic} Posted by Sipho Mokoena ${PLAN.about}`), `Class Details for ${who}: ${details(visit('live-lessons', [`user=${who}`]).html, 0).slice(0, 200)}`);
// changed by an administrator: the same record, still the tutor's
v = save('staff', TUE, { topic: 'Body plans, symmetry and cavities', about: '', outline: '', prep: '' });
s = kept(); p = planOf(s, TUE);
same([sentTo(v), plansIn(s).length, p.title, p.author, p.about, p.outline, p.prep], [`${HERE}?did=saved`, 1, 'Body plans, symmetry and cavities', TUTOR, '', [], ''], 'the plan after an administrator changed it');
v = visit('live-lessons', ['user=learner']);
expect(details(v.html, 0).includes('Body plans, symmetry and cavities Posted by your tutor Start joining') && !/In This Class|Before Class|Materials/.test(details(v.html, 0)), `a plan with a topic only: ${details(v.html, 0)}`);
// an administrator posts one for another course; its tutor reads it as theirs to change
v = save('staff', FRI_MA, { topic: 'Distance and midpoint' });
s = kept();
same([sentTo(v), plansIn(s).length, planOf(s, FRI_MA).author], [`${HERE}?did=saved`, 2, STAFF], 'a plan an administrator posted');
same(form(open('tutor2', FRI_MA).html).topic, 'Distance and midpoint', "the tutor's form of a plan an administrator posted");
// the next week's lesson at the same time has no plan: a plan is for one date
v = visit('class-plans', ['user=tutor'], '2027-02-16T08:00');
same(rows(v.html)[0], `18:00 to 19:30 | CAPS Grade 11 Life Sciences | No class plan yet | Add Plan [btn] ${HERE}?plan=caps-11-life-sciences-20270216-1800`, "next week's lesson");
// code in a topic is written out as text
v = save('tutor', SAT, { topic: 'Sponges <script>alert(1)</script> & <b>jellyfish</b>', about: '<img src=x onerror=alert(1)> Two phyla', outline: '<i>Porifera</i>', prep: '"Quotes" & more' });
p = planOf(kept(), SAT);
for (const [who, page] of [['tutor', 'class-plans'], ['tutor', 'dashboard'], ['learner', 'live-lessons'], ['learner', 'dashboard'], ['parent', 'live-lessons'], ['staff', 'live-lessons']]) { const h = visit(page, [`user=${who}`]).html + open('tutor', SAT).html; expect(!/<script>alert|<img src=x|onerror=alert\(1\)>|<b>jellyfish|<i>Porifera/.test(h), `code in a plan reached ${page} for ${who}`); }
expect(p && !/[<>]/.test(p.title + p.about + p.outline.join('')) && p.prep === '"Quotes" & more', `the plan kept with code in it: ${JSON.stringify(p)}`);

// ---------- what the form refuses ----------
begin('what the form refuses', school().site);
const refused = (label, boxes, more, want, who = 'tutor', name = TUE) => {
  const r = save(who, name, boxes, more), g = form(r.html);
  same([sentTo(r), g && g.bad, g && g.lines, !!planOf(kept(), name)], ['', want[0], [want[1]], false], label);
  return g;
};
f = refused('no topic', { topic: '   ', about: 'Typed already', outline: 'One\nTwo', prep: 'Bring a pen' }, [], ['p-topic', LINE.topic]);
same(f && [f.topic, f.about, f.outline, f.prep], ['', 'Typed already', 'One\nTwo', 'Bring a pen'], 'what was typed is kept when the topic is missing');
refused('a topic of 151 characters', { topic: 'a'.repeat(151) }, [], ['p-topic', LINE.long]);
refused('800 characters and one more about the class', { topic: 'T', about: 'a'.repeat(801) }, [], ['p-about', LINE.about]);
refused('eleven points', { topic: 'T', outline: Array.from({ length: 11 }, (_, i) => `Point ${i + 1}`).join('\n') }, [], ['p-outline', LINE.points]);
refused('a point of 161 characters', { topic: 'T', outline: 'a'.repeat(161) }, [], ['p-outline', LINE.points]);
refused('501 characters before class', { topic: 'T', prep: 'a'.repeat(501) }, [], ['p-prep', LINE.prep]);
// a line is counted in characters, not bytes: 150 accented letters are a topic
v = save('tutor', MON, { topic: 'é'.repeat(150), about: 'ü'.repeat(800), outline: 'ö'.repeat(160), prep: 'ñ'.repeat(500) });
same([sentTo(v), (planOf(kept(), MON) || {}).title], [`${HERE}?did=saved`, 'é'.repeat(150)], 'a topic of 150 accented letters');
// the files: another kind, a web page under a PDF's name, a zip under a PDF's name, one too big, too many
for (const [label, files, line] of [['a program', ['file=materials[]:run.exe'], LINE.kind], ['a text file', ['file=materials[]:notes.txt'], LINE.kind], ['a web page named as a PDF', ['file=materials[]:slides.pdf::fake'], LINE.kind], ['a zip named as a PDF', ['file=materials[]:slides.pdf::zip'], LINE.kind],
  ['a web page named as a Word file', ['file=materials[]:notes.docx::fake'], LINE.kind], ['a file of 21 MB', ['file=materials[]:slides.pdf:22020096'], LINE.big], ['a good file and a bad one', ['file=materials[]:slides.pdf', 'file=materials[]:virus.exe'], LINE.kind],
  ['seven files', [1, 2, 3, 4, 5, 6, 7].map(n => `file=materials[]:sheet-${n}.pdf`), LINE.many]]) {
  f = refused(label, { topic: 'Kept topic' }, files, ['', line]);
  expect(f && f.topic === 'Kept topic' && !Object.values(kept().posts).some(x => x.type === 'attachment' && /uploads\/2027\/02/.test(x.url || '')), `${label}: the topic is kept and no file is`);
}
// a form whose files are more than the site takes arrives empty: said in the form, which is still open
v = visit('class-plans', ['user=tutor', `get=plan:${TUE}`, 'too-big']);
f = form(v.html);
same([sentTo(v), f && f.lines, plansIn(kept()).length], ['', [LINE.all], 1], 'a form too big for the site');
v = visit('class-plans', ['user=tutor', 'too-big']);
same([said(v.html), !!form(v.html)], [LINE.all, false], 'a form too big for the site, with no lesson in the address');
// the code: a wrong one, none, another person's, another lesson's (one plan is kept by now: Monday's, from above)
const mine = form(open('tutor', TUE).html).code, other = form(open('tutor', SAT).html).code, theirs = form(open('staff', TUE).html).code;
for (const [label, code] of [['a wrong code', 'made-up'], ['no code', ''], ["another lesson's code", other], ["another person's code", theirs]]) {
  v = save('tutor', TUE, PLAN, [], undefined, code); f = form(v.html);
  same([sentTo(v), f && f.lines, f && f.topic, f && f.about, plansIn(kept()).length], ['', [LINE.again], PLAN.topic, PLAN.about, 1], label);
}
// someone else's lesson, a lesson not ahead, and a lesson that is not one
for (const [label, who, name, line] of [["another tutor's lesson", 'tutor', FRI_MA, LINE.gone], ['yesterday\'s lesson', 'tutor', 'caps-11-life-sciences-20270208-1950', LINE.gone], ['a lesson eight days off', 'tutor', 'caps-11-life-sciences-20270217-1800', LINE.gone], ['a made-up lesson', 'tutor', 'nonsense', LINE.gone],
  ['the course a tutor only advises', `made${BOTH}`, TUE, LINE.gone]]) {
  v = save(who, name, PLAN, [], undefined, mine);
  same([sentTo(v), said(v.html), !!form(v.html), plansIn(kept()).length], ['', line, false, 1], label);
}
// a lesson that ended while the form was open
v = save('tutor', TUE, PLAN, [], '2027-02-09T19:31', form(open('tutor', TUE, '2027-02-09T19:20').html).code);
same([sentTo(v), said(v.html), plansIn(kept()).length], ['', LINE.gone, 1], 'a lesson that ended while the form was open');
// and the right code still saves, as a last check that the refusals above were the form's and not the story's
same(sentTo(save('tutor', TUE, PLAN, [], undefined, mine)), `${HERE}?did=saved`, 'the right code');

// ---------- the files ----------
begin('the files', school().site);
v = save('tutor', TUE, { topic: 'With files' }, ['file=materials[]:Class slides.pptx', 'file=materials[]:Lesson notes.docx', 'file=materials[]:table.xlsx', 'file=materials[]:Practice questions.pdf', 'file=materials[]:diagram.jpg', 'file=materials[]:photo.png']);
s = kept(); p = planOf(s, TUE);
same([sentTo(v), filesOf(s, p)], [`${HERE}?did=saved`, ['Class slides /wp-content/uploads/2027/02/Class-slides.pptx own', 'Lesson notes /wp-content/uploads/2027/02/Lesson-notes.docx own', 'table /wp-content/uploads/2027/02/table.xlsx own', 'Practice questions /wp-content/uploads/2027/02/Practice-questions.pdf own', 'diagram /wp-content/uploads/2027/02/diagram.jpg own', 'photo /wp-content/uploads/2027/02/photo.png own']], 'six files of the kinds a plan takes');
f = form(open('tutor', TUE).html);
same(f.files.map(x => x.replace(/ \d+$/, '')), ['PPT Class slides', 'DOC Lesson notes', 'XLS table', 'PDF Practice questions', 'JPG diagram', 'PNG photo'], 'the files in the form');
v = visit('live-lessons', ['user=learner']);
expect(details(v.html, 0).includes('With files Posted by your tutor Materials PPT Class slides DOC Lesson notes XLS table PDF Practice questions JPG diagram PNG photo Start joining'), `the materials in Class Details: ${details(v.html, 0)}`);
const links = [...part(v.html, '<template id="class-0">', '</template>').matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener"( data-file="[^"]*")?( data-edit)?/g)].map(m => `${m[1].split('/').pop()}${m[2] ? ' viewer' : ''}${m[3] ? ' edit' : ''}`);
same(links, ['Class-slides.pptx viewer', 'Lesson-notes.docx viewer', 'table.xlsx viewer edit', 'Practice-questions.pdf viewer', 'diagram.jpg', 'photo.png'], 'which materials open in the file viewer');
// a seventh is refused, counted with the ones already there
const ids = p.files.map(String);
v = save('tutor', TUE, { topic: 'With files' }, [...ids.map(i => `post=keep[]:${i}`), 'file=materials[]:one-more.pdf']);
same([sentTo(v), form(v.html).lines, form(v.html).files.length], ['', [LINE.many], 6], 'a seventh file');
// two taken off, one added: the two go from the media library, the rest stay in their order
v = save('tutor', TUE, { topic: 'With files' }, [`post=keep[]:${ids[0]}`, `post=keep[]:${ids[3]}`, `post=keep[]:${ids[2]}`, `post=keep[]:${ids[5]}`, 'file=materials[]:New sheet.pdf']);
s = kept(); p = planOf(s, TUE);
same([sentTo(v), filesOf(s, p).map(x => x.split(' /')[0]), [ids[1], ids[4]].map(i => !!s.posts[i])], [`${HERE}?did=saved`, ['Class slides', 'table', 'Practice questions', 'photo', 'New sheet'], [false, false]], 'two files taken off and one added');
// a file that is not this plan's cannot be added by its number, and is not deleted for being left out
const news = Object.keys(s.posts).find(i => s.posts[i].type === 'attachment' && s.posts[i].parent !== p.id);
v = save('tutor', TUE, { topic: 'With files' }, [`post=keep[]:${p.files[0]}`, `post=keep[]:${news}`, 'post=keep[]:999999', 'post=keep[]:abc']);
s = kept(); p = planOf(s, TUE);
same([filesOf(s, p).map(x => x.split(' /')[0]), !!s.posts[news]], [['Class slides'], true], "someone else's file named in the form");
// a file the site fails to keep: the plan is saved without it, and the line says so
v = save('tutor', SAT, { topic: 'One file lost' }, ['file=materials[]:good.pdf', 'file=materials[]:unlucky.pdf']);
s = kept(); p = planOf(s, SAT);
same([sentTo(v), filesOf(s, p).map(x => x.split(' /')[0])], [`${HERE}?did=some`, ['good']], 'a file the site could not keep');
same(said(visit('class-plans', ['user=tutor', 'get=did:some']).html), 'Class plan saved, but a file did not upload. Open the plan and add it again.', 'the line after it');
// when the form comes back with something wrong, the files still listed are the ones that were still listed
p = planOf(kept(), TUE);
v = save('tutor', TUE, { topic: '' }, [`post=keep[]:${p.files[0]}`]);
same(form(v.html).files.map(x => x.replace(/ \d+$/, '')), ['PPT Class slides'], 'the files listed when the form comes back');
// the mock's sample plans, as a second way in: every material is read by the form
M = school(); addMockPlans(M, { by: { 'Life Sciences': TUTOR, Mathematics: TUTOR2 } });
begin("the mock's plans", M.site);
same(form(open('tutor', TUE).html).files.map(x => x.replace(/ \d+$/, '')), ['PPT Class slides', 'DOC Lesson notes', 'XLS Phyla comparison table', 'PDF Practice questions'], "the mock's materials in the form");
same(rows(visit('class-plans', ['user=staff']).html).map(r => r.split(' | ')[3].split(' [')[0]), ['Edit Plan', 'Edit Plan', 'Edit Plan', 'Edit Plan', 'Edit Plan', 'Edit Plan'], "every lesson of the mock's week has its plan");
same(live(visit('live-lessons', ['user=learner']).html).slice(0, 2), ['CAPS Grade 11 Life Sciences | Biodiversity of animals: body plans and symmetry', 'CAPS Grade 11 Mathematics | Analytical geometry: distance and midpoint'], "the mock's topics in Upcoming Live Lessons");

// ---------- too many saves ----------
begin('too many saves', school().site);
const code = form(open('tutor', TUE).html).code;
let last = '';
for (let n = 0; n < 60; n++) last = sentTo(save('tutor', TUE, { topic: `Save ${n + 1}` }, [], undefined, code));
v = save('tutor', TUE, { topic: 'Save 61', about: 'Typed' }, [], undefined, code);
f = form(v.html);
same([last, sentTo(v), f && f.lines, f && f.about, planOf(kept(), TUE).title, plansIn(kept()).length], [`${HERE}?did=saved`, '', [LINE.often], 'Typed', 'Save 60', 1], 'the sixty-first save in an hour');

console.log(`class plan cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
