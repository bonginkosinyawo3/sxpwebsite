// What the Task Log does (owner, 19 Dec), checked with the WordPress stand-in (shim.php). No browser is needed.
// A tutor and a Subject Advisor log each session or task as a line, month by month; the invoice works itself out;
// they submit the month; an administrator sees everyone's. This plays who gets the page and its place in the menu; a
// tutor's month with every category and what each line and the invoice come to; every refusal with its words, and
// what was typed kept; a line changed and removed, before and after the month is submitted, each with its mark; the
// invoice details (checked, kept locked, shown by their endings only); submitting; the months a person reaches; a
// Subject Advisor's month; the administrators' list and their view of one person; a person's own rates; the words
// the PDF is made from; and that nobody reads or changes a task log that is not theirs. Each story starts with its
// own site.
// Usage: node site/tests/task-log-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { siteFromMock } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(args = [], now = '2027-02-09T14:10', slug = 'task-log') {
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
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const kept = () => JSON.parse(fs.readFileSync(db, 'utf8'));
const change = fn => { const s = kept(); fn(s); fs.writeFileSync(db, JSON.stringify(s)); };
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const answer = v => { const m = /^JSON (.*)$/m.exec(v.html); return m ? JSON.parse(m[1]) : null; };

// ----- what the page says -----
// a line: "2 Feb Tuesday | Live lesson | what was done | 1.5 hours, R105.00 | link … | notes … | its mark | gone | edit <number>"
const lines = html => [...part(html, '<div class="card lessons">', '</section>').matchAll(/<div class="lesson tl-line( gone)?"><div class="when"><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div>\s*<div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><p class="meta">([^<]*)(?:<a href="([^"]*)" target="_blank" rel="noopener noreferrer">Evidence<\/a>)?<\/p>(?:<p>([\s\S]*?)<\/p>)?(?:<span class="state (?:off|wait)">([^<]*)<\/span>)?<\/div>\s*(?:<a class="btn btn-ghost" href="[^"]*line=(\d+)[^"]*">Edit<\/a>)?/g)]
  .map(m => [`${m[2]} ${m[3]}`, un(m[4]), un(m[5]), un(m[6]), m[7] ? 'link ' + un(m[7]) : '', m[8] ? 'notes ' + un(m[8]) : '', m[9] ? un(m[9]) : '', m[1] ? 'gone' : '', m[10] ? 'edit ' + m[10] : ''].filter(Boolean).join(' | '));
const invoice = html => [...part(html, '<table class="tl-table">', '</tbody>').matchAll(/<tr><td>([^<]*)<\/td><td>([^<]*)<\/td><td class="rate">([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)].map(m => `${un(m[1])} | ${m[2]} | ${m[3]} | ${m[4]}`);
const total = html => (part(html, '<tfoot>', '</tfoot>').match(/<td>(R[^<]*)<\/td><\/tr>/) || [])[1] || '';
const status = html => text(part(html, '<p class="tl-status">', '</p>'));
const whose = html => text(part(html, '<div class="tl-who">', '</div>'));
const said = html => un((html.match(/<div class="tl" id="log" data-said="([^"]*)"/) || [])[1] || '');
const month = html => text(part(html, '<div class="tl-month">', '</div>'));
const arrows = html => [...part(html, '<div class="tl-month">', '</div></div>').matchAll(/<(a|span) class="btn btn-ghost"(?: href="([^"]*)")?[^>]*aria-label="(Previous|Next) month"/g)].map(m => `${m[3]}: ${m[1] === 'a' ? un(m[2]) : 'off'}`);
const can = html => ['Add Line', 'Edit', 'Edit Details', 'Add Details', 'Submit Task Log', 'Download PDF', 'All Task Logs'].filter(w => new RegExp(`>(?:<svg[^>]*>.*?</svg><span>)?${w}<`).test(part(html, '<div class="tl" id="log"', '</main>')));
// the form over the page
const form = html => {
  const sheet = part(html, 'id="tl-sheet"', '</main>') || part(html, 'id="tl-sheet"', '</body>');
  if (!sheet) return null;
  const box = id => { const m = new RegExp(`id="tl-${id}"[^>]* value="([^"]*)"`).exec(sheet); return m ? un(m[1]) : ''; };
  return {
    form: (sheet.match(/data-form="([^"]*)"/) || [])[1] || '',
    title: un((sheet.match(/<h2 id="team-title">([^<]*)<\/h2>/) || [])[1] || ''),
    when: un((sheet.match(/<p class="when">([^<]*)<\/p>/) || [])[1] || ''),
    action: un((sheet.match(/<form class="sheet-form"[^>]* action="([^"]*)"/) || [])[1] || ''),
    code: (sheet.match(/name="code" value="([^"]*)"/) || [])[1] || '',
    box,
    cat: un((sheet.match(/<option selected='selected'>([^<]*)<\/option>/) || sheet.match(/<option selected="selected">([^<]*)<\/option>/) || sheet.match(/<option selected>([^<]*)<\/option>/) || [])[1] || ''),
    cats: [...part(sheet, 'id="tl-cat"', '</select>').matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(m => un(m[1])),
    notes: un((sheet.match(/id="tl-notes"[^>]*>([^<]*)<\/textarea>/) || [])[1] || ''),
    bad: [...sheet.matchAll(/<div class="field bad" data-f="([^"]*)"/g)].map(m => m[1]).join(),
    lines: [...sheet.matchAll(/<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => un(m[1])),
    words: text(sheet),
    buttons: [...sheet.matchAll(/<(?:button|a) class="(?:btn[^"]*|quiet warn)"[^>]*>([^<]*)<\/(?:button|a)>/g)].map(m => m[1]).join(),
  };
};

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, LEARNER = 21, PARENT = 41, APPLICANT = 61, NEW = 70, DIRECTOR = 71;
const HERE = '/task-log/';
const LINE = {
  desc: 'Say what was done.', hours: 'Enter the hours, for example 1.5.', whole: 'Enter a whole number.', number: 'Enter how many.', rate: 'Enter the rate that was approved.',
  link: 'Enter a link that starts with https://', approval: 'Add the link to the approval.', cat: 'Choose a category.', gone: 'That line is no longer there.',
  again: 'Something went wrong while sending the form. Please try again.', fill: 'Fill this in.', idno: 'Enter your ID or passport number.', phone: 'Enter a phone number with at least 10 digits.',
  account: 'Check the account number.', branch: 'A branch code has 6 digits.', none: 'Add a line first.', details: 'Add your invoice details first.', agree: 'Tick the box to confirm.', done: 'This task log has been submitted already.',
};
const MARKING = 'Marking (for each exam: R125 for 1 to 30 scripts, then R35 for every further 10)';
const T_DEC = 'I confirm that the sessions and tasks invoiced above were rendered as an independent contractor under the Tutor Contract; that the Session Log is accurate and evidence-linked; that the monthly Progress Report has been submitted; and that I am responsible for my own income tax (including provisional tax where applicable) on amounts received.';
const SA_DEC = 'I confirm that the services invoiced above were rendered as an independent contractor under the Subject Advisor Contract; that the Task Log is accurate and evidence-linked; that the monthly Progress Reports have been submitted; and that I am responsible for my own income tax (including provisional tax where applicable) on amounts received.';
// Made-up details: an ID number, a phone and a bank account that belong to nobody.
const DETAILS = { name: 'Sipho J Mokoena', idno: '900214 5412 08 5', address: '14 Protea Road, Rondebosch, Cape Town, 7700', phone: '076 555 0142', holder: 'Mr S Mokoena', bank: 'Capitec', account: '1000 200 030', branch: '470010', type: 'Savings' };

// The mock's two courses. Sipho tutors Life Sciences, Kagiso Mathematics; Palesa is the Subject Advisor for Life
// Sciences; one account was made on 10 January 2027 and tutors Mathematics; one administrator is a director.
function school(more = () => {}) {
  const M = siteFromMock();
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[PARENT] = Object.assign(M.site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER });
  M.site.users = {
    [APPLICANT]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['sxp_applicant'], registered: '2027-02-03 09:30:00' },
    [NEW]: { user_login: 'zanele@example.com', user_email: 'zanele@example.com', display_name: 'Zanele Dube', first_name: 'Zanele', last_name: 'Dube', roles: ['tutor_instructor'], registered: '2027-01-10 09:30:00' },
    [DIRECTOR]: { user_login: 'thandi@example.com', user_email: 'thandi@example.com', display_name: 'Thandi Director', first_name: 'Thandi', last_name: 'Director', roles: ['administrator'], registered: '2026-12-01 09:30:00' },
  };
  M.site.usermeta[NEW] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[DIRECTOR] = { sxp_director: '1' };
  more(M);
  return M;
}
const ID = { tutor: TUTOR, tutor2: TUTOR2, advisor: ADVISOR, staff: STAFF, [`made${NEW}`]: NEW, [`made${DIRECTOR}`]: DIRECTOR, learner: LEARNER, parent: PARENT };
const logsIn = s => Object.keys(s.posts).filter(i => s.posts[i].type === 'sxp_task_log').map(Number);
const logOf = (s, who, m) => { const id = logsIn(s).find(i => (s.meta[i] || {})._sxp_log_key === `${who}-${m}`); return id ? Object.assign({ id, title: s.posts[id].title, author: s.posts[id].author, month: s.meta[id]._sxp_log_month }, s.meta[id]._sxp_log) : null; };
const open = (who, m, more = [], now) => visit([`user=${who}`, `get=month:${m}`, ...more], now);
// a form sent as that person, with the month's own code unless one is given
function send(who, m, what, boxes = {}, now, code, more = []) {
  if (code === undefined) code = md5(`sxp_log_${ID[who]}_${m}`);
  return visit([`user=${who}`, `get=month:${m}`, `post=sxp_log:${what}`, `post=code:${code}`, ...Object.entries(boxes).map(([k, v]) => `post=${k}:${v}`), ...more], now);
}
const add = (who, m, boxes, now, code) => send(who, m, 'line', Object.assign({ line: 'new' }, boxes), now, code);
const details = (who, boxes, now) => send(who, '2027-02', 'details', Object.fromEntries(Object.entries(boxes).map(([k, v]) => [`d_${k}`, v])), now);
const FEB = '2027-02', JAN = '2027-01';

// ---------- who gets the Task Log ----------
let M = school();
begin('who gets the Task Log', M.site);
let v = visit(['user=tutor']);
same(menu(v.html), 'home,plans,tasklog,courses,timetable,announcements,resources', "a tutor's menu");
expect(/<h1>Task Log<\/h1>/.test(v.html) && part(v.html, 'data-key="tasklog"', '</a>').endsWith('</svg>Task Log') && /href="\/task-log\/"/.test(part(v.html, 'data-key="tasklog"', '>')), `a tutor's page and menu link: ${part(v.html, 'data-key="tasklog"', '</a>')}`);
same(month(v.html), 'February 2027', 'the month a tutor lands on');
v = visit(['user=advisor']);
same(menu(v.html), 'home,reviews,tasklog,courses,timetable,announcements,resources', "a Subject Advisor's menu");
expect(/<h1>Task Log<\/h1>/.test(v.html) && /<h2>Tasks<\/h2>/.test(v.html), "a Subject Advisor's page");
for (const who of ['staff', `made${DIRECTOR}`]) {
  v = visit([`user=${who}`]);
  same(menu(v.html), 'home,plans,reviews,tasklog,courses,live,timetable,announcements,resources', `the menu of ${who}`);
  expect(/<h1>Task Logs<\/h1>/.test(v.html) && part(v.html, 'data-key="tasklog"', '</a>').endsWith('</svg>Task Logs'), `the page and menu link of ${who}`);
}
// on a phone the Task Log is under More: it is not in the bar
v = visit(['user=tutor']);
expect(!/tasklog/.test(part(v.html, '<nav class="tabbar"', '</nav>')), 'the Task Log is in the phone\'s bar');
for (const [who, name] of [['learner', 'a learner'], ['parent', 'a parent'], [`made${APPLICANT}`, 'an applicant']]) {
  v = visit([`user=${who}`]);
  same(sentTo(v), '/dashboard/', `${name} who asks for the Task Log goes`);
  v = visit([`user=${who}`], undefined, 'dashboard');
  expect(!/tasklog|Task Log/.test(v.html), `${name} has the Task Log on Home`);
}
v = visit([]);
expect(/^\/log-in\/\?redirect_to=/.test(sentTo(v)) && /task-log/.test(sentTo(v)), `someone who is not logged in goes to ${sentTo(v)}`);
expect(logsIn(kept()).length === 0, 'looking at the page made a record');

// ---------- a tutor's month ----------
M = school();
begin("a tutor's month", M.site);
v = open('tutor', FEB);
same(status(v.html), 'Not submitted yet. Submit it by Wednesday 3 March.', 'an empty month says');
expect(/<div class="empty">No lines yet for February 2027\.<\/div>/.test(v.html), 'an empty month has no lines');
same(invoice(v.html), ['Live lessons (hours tutored) | 0 | R70.00 | R0.00', 'Facilitated lessons | 0 | R55.00 | R0.00', 'Invigilation (exam sittings) | 0 | R55.00 | R0.00', 'Test paper sets (main, supplementary or sick, and both memos) | 0 | R180.00 | R0.00', `${MARKING} | 0 scripts | Tiered | R0.00`], 'an empty invoice');
same(total(v.html), 'R0.00', 'an empty total');
same(whose(v.html), 'Add your invoice details before you submit: your ID number, address, phone and banking details.', 'with no details');
same(can(v.html), ['Add Line', 'Add Details', 'Submit Task Log', 'Download PDF'], 'what a tutor can do on an empty month');
// the form for a new line
v = open('tutor', FEB, ['get=line:new']);
let f = form(v.html);
expect(f && f.form === 'line' && f.title === 'Add Line' && f.when === 'February 2027' && f.action === `${HERE}?line=new&month=${FEB}` && f.code === md5(`sxp_log_${TUTOR}_${FEB}`), `the form for a new line: ${JSON.stringify(f)}`);
same(f.cats, ['Live lesson', 'Facilitated lesson (live)', 'Facilitated lesson (general)', 'Invigilation', 'Test paper set', 'Marking', 'Other approved task'], "a tutor's categories");
expect(f.box('date') === '2027-02-09' && /min="2027-02-01" max="2027-02-09"/.test(v.html) && f.buttons === 'Close,Save Line', `a new line starts on today, up to today, with ${f.buttons}`);
// every category, out of order
const sentLines = [
  [{ date: '2027-02-04', cat: 'Live lesson', desc: 'Gr 11 Life Sciences, Photosynthesis', qty: '1.5' }, '14:10'],
  [{ date: '2027-02-02', cat: 'Live lesson', desc: '  Gr 11 Life Sciences,   Human impact ', qty: '1,5', notes: 'Two learners were late.' }, '14:11'],
  [{ date: '2027-02-06', cat: 'Facilitated lesson (general)', desc: 'Questions from the week', qty: '1' }, '14:12'],
  [{ date: '2027-02-05', cat: 'Facilitated lesson (live)', desc: 'Practice questions', qty: '2' }, '14:12'],
  [{ date: '2027-02-06', cat: 'Invigilation', desc: 'Term 1 Test 1', qty: '1', link: 'https://drive.example.com/file/d/attendance?usp=sharing&x=1' }, '14:13'],
  [{ date: '2027-02-01', cat: 'Test paper set', desc: 'Term 1 Test 1: main, supplementary and both memos', qty: '1' }, '14:13'],
  [{ date: '2027-02-08', cat: 'Marking', desc: 'Term 1 Test 1', qty: '42' }, '14:14'],
  [{ date: '2027-02-08', cat: 'Marking', desc: 'Class test', qty: '30' }, '14:14'],
  [{ date: '2027-02-09', cat: 'Marking', desc: 'Practical write-up', qty: '61' }, '14:15'],
  [{ date: '2027-02-09', cat: 'Other approved task', desc: 'Grade 11 parents\' evening', qty: '2', rate: '150.50', link: 'https://mail.example.com/approval/77' }, '14:15'],
];
for (const [boxes, at] of sentLines) {
  v = add('tutor', FEB, boxes, `2027-02-09T${at}`);
  same(sentTo(v), `${HERE}?month=${FEB}&did=line`, `after saving "${boxes.desc.trim()}"`);
}
v = open('tutor', FEB, ['get=did:line'], '2027-02-09T14:20');
same(said(v.html), 'Line saved.', 'the line after a save');
same(lines(v.html), [
  '1 Feb Monday | Test paper set | Term 1 Test 1: main, supplementary and both memos | 1 set, R180.00 | edit 6',
  '2 Feb Tuesday | Live lesson | Gr 11 Life Sciences, Human impact | 1.5 hours, R105.00 | notes Two learners were late. | edit 2',
  '4 Feb Thursday | Live lesson | Gr 11 Life Sciences, Photosynthesis | 1.5 hours, R105.00 | edit 1',
  '5 Feb Friday | Facilitated lesson (live) | Practice questions | 2 sessions, R110.00 | edit 4',
  '6 Feb Saturday | Facilitated lesson (general) | Questions from the week | 1 session, R55.00 | edit 3',
  '6 Feb Saturday | Invigilation | Term 1 Test 1 | 1 session, R55.00 | link https://drive.example.com/file/d/attendance?usp=sharing&x=1 | edit 5',
  '8 Feb Monday | Marking | Term 1 Test 1 | 42 scripts, R160.00 | edit 7',
  '8 Feb Monday | Marking | Class test | 30 scripts, R125.00 | edit 8',
  '9 Feb Tuesday | Marking | Practical write-up | 61 scripts, R230.00 | edit 9',
  "9 Feb Tuesday | Other approved task | Grade 11 parents' evening | 2 at R150.50, R301.00 | link https://mail.example.com/approval/77 | edit 10",
], "a tutor's lines, by date");
same(invoice(v.html), ['Live lessons (hours tutored) | 3 | R70.00 | R210.00', 'Facilitated lessons | 3 | R55.00 | R165.00', 'Invigilation (exam sittings) | 1 | R55.00 | R55.00', 'Test paper sets (main, supplementary or sick, and both memos) | 1 | R180.00 | R180.00', `${MARKING} | 133 scripts | Tiered | R515.00`, "Other pre-approved task: Grade 11 parents' evening | 2 | R150.50 | R301.00"], "a tutor's invoice");
same(total(v.html), 'R1 426.00', "a tutor's total");
let log = logOf(kept(), TUTOR, FEB);
expect(log && log.title === 'Sipho Mokoena, February 2027' && log.author === TUTOR && log.month === FEB && log.kind === 'tutor' && log.lines.length === 10 && log.next === 11 && log.submitted === 0 && log.changed === 0 && log.rates === null, `the record: ${JSON.stringify(log).slice(0, 300)}`);
same(log.lines.find(l => l.id === 2), { id: 2, date: '2027-02-02', cat: 'Live lesson', desc: 'Gr 11 Life Sciences, Human impact', qty: 1.5, rate: null, link: '', notes: 'Two learners were late.', at: Date.UTC(2027, 1, 9, 12, 11) / 1000, edited: 0, late: false, removed: 0 }, 'a line as it is kept');
expect(logsIn(kept()).length === 1 && kept().options.sxp_log_first === FEB, `one record for the month, and the first month noted: ${kept().options.sxp_log_first}`);
// nothing of it shows in another month, or for another person
v = open('tutor', JAN);
expect(lines(v.html).length === 0 && total(v.html) === 'R0.00', "January shows February's lines");
v = open('tutor2', FEB);
expect(lines(v.html).length === 0 && total(v.html) === 'R0.00', "another tutor sees this tutor's lines");

// ---------- what a line is refused for ----------
M = school();
begin('what a line is refused for', M.site);
const GOOD = { date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '1.5' };
for (const [what, boxes, bad, words] of [
  ['no date', { date: '' }, 'date', ['Choose a date in February 2027, up to today.']],
  ['a date in January', { date: '2027-01-31' }, 'date', ['Choose a date in February 2027, up to today.']],
  ['a date still ahead', { date: '2027-02-10' }, 'date', ['Choose a date in February 2027, up to today.']],
  ['a date that is none', { date: '2027-02-30' }, 'date', ['Choose a date in February 2027, up to today.']],
  ['a date in words', { date: '2 Feb' }, 'date', ['Choose a date in February 2027, up to today.']],
  ['no description', { desc: '   ' }, 'desc', [LINE.desc]],
  ['a description too long', { desc: 'x'.repeat(201) }, 'desc', ['Keep the description under 200 characters.']],
  ['no hours', { qty: '' }, 'qty', [LINE.hours]],
  ['no hours at all', { qty: '0' }, 'qty', [LINE.hours]],
  ['hours in words', { qty: 'two' }, 'qty', [LINE.hours]],
  ['too many hours', { qty: '1000' }, 'qty', [LINE.hours]],
  ['hours below nought', { qty: '-2' }, 'qty', [LINE.hours]],
  ['half a session', { cat: 'Invigilation', qty: '1.5' }, 'qty', [LINE.whole]],
  ['half a script', { cat: 'Marking', qty: '30.5' }, 'qty', [LINE.whole]],
  ['a pre-approved task with nothing', { cat: 'Other approved task', qty: '' }, 'qty,rate,link', [LINE.number, LINE.rate, LINE.approval]],
  ['a pre-approved task with no rate', { cat: 'Other approved task', qty: '1', link: 'https://mail.example.com/a' }, 'rate', [LINE.rate]],
  ['a pre-approved task with a rate of nought', { cat: 'Other approved task', qty: '1', rate: '0', link: 'https://mail.example.com/a' }, 'rate', [LINE.rate]],
  ['a pre-approved task with no link', { cat: 'Other approved task', qty: '1', rate: '100' }, 'link', [LINE.approval]],
  ['a link that is not https', { link: 'http://drive.example.com/file' }, 'link', [LINE.link]],
  ['a link that is no address', { link: 'https://nowhere' }, 'link', [LINE.link]],
  ['a link that is a script', { link: 'javascript:alert(1)' }, 'link', [LINE.link]],
  ['a link too long', { link: 'https://drive.example.com/' + 'x'.repeat(300) }, 'link', [LINE.link]],
  ['notes too long', { notes: 'x'.repeat(501) }, 'notes', ['Keep the notes under 500 characters.']],
  ['a category of a Subject Advisor', { cat: 'Tutor meeting' }, 'cat', [LINE.cat]],
  ['a made-up category', { cat: 'Bonus' }, 'cat', [LINE.cat]],
  ['two things wrong', { desc: '', qty: 'x' }, 'desc,qty', [LINE.desc, LINE.hours]],
]) {
  v = add('tutor', FEB, Object.assign({}, GOOD, boxes));
  f = form(v.html);
  expect(f && f.form === 'line' && f.title === 'Add Line', `${what}: the form is not back (${sentTo(v) || v.html.slice(0, 80)})`);
  if (!f) continue;
  same(f.bad, bad, `${what}: the boxes in red`);
  same(f.lines, words, `${what}: the lines`);
  // what was typed is still there
  const typed = Object.assign({}, GOOD, boxes);
  expect(f.box('desc') === typed.desc.trim().replace(/\s+/g, ' ') && f.box('qty') === typed.qty.trim() && f.box('date') === typed.date && (f.cats.includes(typed.cat) ? f.cat === typed.cat : true), `${what}: what was typed is lost (${f.box('date')}, ${f.cat}, ${f.box('desc').slice(0, 30)}, ${f.box('qty')})`);
}
expect(logsIn(kept()).length === 0, 'a refused line made a record');
// a form that was made up, or is another month's, or carries no code
for (const [what, run] of [
  ['the wrong code', () => add('tutor', FEB, GOOD, undefined, 'abc')],
  ["another month's code", () => add('tutor', FEB, GOOD, undefined, md5(`sxp_log_${TUTOR}_${JAN}`))],
  ["another person's code", () => add('tutor', FEB, GOOD, undefined, md5(`sxp_log_${TUTOR2}_${FEB}`))],
  ['no month in the address', () => visit(['user=tutor', 'post=sxp_log:line', 'post=line:new', `post=code:${md5(`sxp_log_${TUTOR}_${FEB}`)}`, ...Object.entries(GOOD).map(([k, w]) => `post=${k}:${w}`)])],
  ['a month still ahead', () => add('tutor', '2027-03', Object.assign({}, GOOD, { date: '2027-03-01' }))],
]) {
  v = run();
  f = form(v.html);
  expect(f && f.lines[0] === LINE.again && logsIn(kept()).length === 0, `${what}: ${f ? f.lines : sentTo(v)}`);
}
// a line that is not there
v = send('tutor', FEB, 'line', Object.assign({ line: '7' }, GOOD));
expect(logsIn(kept()).length === 0 && !sentTo(v) && said(v.html) === LINE.gone && form(v.html) === null, `changing a line that is not there: ${sentTo(v)} ${said(v.html)}`);
v = send('tutor', FEB, 'remove', { line: '7' });
expect(logsIn(kept()).length === 0 && !sentTo(v) && said(v.html) === LINE.gone, `removing a line that is not there: ${sentTo(v)} ${said(v.html)}`);
// 200 lines a month
change(s => {
  const id = 9000;
  s.posts[id] = { type: 'sxp_task_log', status: 'publish', title: 'Sipho Mokoena, February 2027', author: TUTOR };
  s.meta[id] = { _sxp_log_key: `${TUTOR}-${FEB}`, _sxp_log_month: FEB, _sxp_log: { kind: 'tutor', next: 201, submitted: 0, changed: 0, rates: null, signed: '', lines: Array.from({ length: 200 }, (x, i) => ({ id: i + 1, date: '2027-02-01', cat: 'Live lesson', desc: `Lesson ${i + 1}`, qty: 1, rate: null, link: '', notes: '', at: 1, edited: 0, late: false, removed: 0 })) } };
});
v = add('tutor', FEB, GOOD);
f = form(v.html);
expect(f && f.lines[0] === 'A task log takes up to 200 lines a month.' && logOf(kept(), TUTOR, FEB).lines.length === 200, `the 201st line: ${f ? f.lines : sentTo(v)}`);
v = send('tutor', FEB, 'line', Object.assign({ line: '200' }, GOOD, { desc: 'Lesson 200, changed' }));
expect(sentTo(v) === `${HERE}?month=${FEB}&did=line` && logOf(kept(), TUTOR, FEB).lines[199].desc === 'Lesson 200, changed', 'a line of a full month can still be changed');

// ---------- a line changed and removed ----------
M = school();
begin('a line changed and removed', M.site);
add('tutor', FEB, { date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '1.5' }, '2027-02-09T14:10');
add('tutor', FEB, { date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '30', link: 'https://drive.example.com/a', notes: 'First batch.' }, '2027-02-09T14:11');
v = open('tutor', FEB, ['get=line:2'], '2027-02-09T15:00');
f = form(v.html);
expect(f && f.title === 'Edit Line' && f.action === `${HERE}?line=2&month=${FEB}` && f.box('date') === '2027-02-04' && f.cat === 'Marking' && f.box('desc') === 'Class test' && f.box('qty') === '30' && f.box('link') === 'https://drive.example.com/a' && f.notes === 'First batch.' && f.buttons === 'Remove Line,Close,Save Line', `the form of a line: ${JSON.stringify(f)}`);
// saved as it stood: it says nothing new
v = send('tutor', FEB, 'line', { line: '2', date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '30.0', link: 'https://drive.example.com/a', notes: 'First batch.' }, '2027-02-09T15:00');
same(sentTo(v), `${HERE}?month=${FEB}&did=line`, 'after saving a line as it stood');
expect(logOf(kept(), TUTOR, FEB).lines[1].edited === 0, 'a line saved as it stood is marked as edited');
// changed: it says when
v = send('tutor', FEB, 'line', { line: '2', date: '2027-02-05', cat: 'Marking', desc: 'Class test', qty: '42', link: 'https://drive.example.com/a', notes: 'First batch.' }, '2027-02-09T15:02');
v = open('tutor', FEB, [], '2027-02-09T15:05');
same(lines(v.html), ['2 Feb Tuesday | Live lesson | Human impact | 1.5 hours, R105.00 | edit 1', '5 Feb Friday | Marking | Class test | 42 scripts, R160.00 | link https://drive.example.com/a | notes First batch. | Edited on Today at 15:02 | edit 2'], 'a changed line, the same day');
same(status(v.html), 'Not submitted yet. Submit it by Wednesday 3 March.', 'a month that is not submitted has no "changed since"');
v = open('tutor', FEB, [], '2027-02-12T09:00');
expect(lines(v.html)[1].includes('Edited on Tuesday 9 February at 15:02'), `a changed line, three days on: ${lines(v.html)[1]}`);
v = open('tutor', FEB, [], '2028-01-12T09:00');
expect(lines(v.html)[1].includes('Edited on Tuesday 9 February 2027 at 15:02'), `a changed line, a year on: ${lines(v.html)[1]}`);
log = logOf(kept(), TUTOR, FEB);
expect(log.lines[1].at === Date.UTC(2027, 1, 9, 12, 11) / 1000 && log.lines[1].edited === Date.UTC(2027, 1, 9, 13, 2) / 1000 && log.lines[1].id === 2 && log.changed === 0, `the changed line as kept: ${JSON.stringify(log.lines[1])}`);
// changed again: the latest moment
send('tutor', FEB, 'line', { line: '2', date: '2027-02-05', cat: 'Live lesson', desc: 'Class test review', qty: '2' }, '2027-02-10T08:30');
v = open('tutor', FEB, [], '2027-02-10T08:31');
same(lines(v.html)[1], '5 Feb Friday | Live lesson | Class test review | 2 hours, R140.00 | Edited on Today at 08:30 | edit 2', 'a line changed again');
// a problem in a changed line: the form is back, with Remove Line
v = send('tutor', FEB, 'line', { line: '2', date: '2027-02-05', cat: 'Live lesson', desc: '', qty: '2' }, '2027-02-10T08:40');
f = form(v.html);
expect(f && f.title === 'Edit Line' && f.bad === 'desc' && f.buttons === 'Remove Line,Close,Save Line', `a changed line with no description: ${JSON.stringify(f && [f.title, f.bad, f.buttons])}`);
// removed before the month is submitted: it is gone
v = send('tutor', FEB, 'remove', { line: '1' }, '2027-02-10T09:00');
same(sentTo(v), `${HERE}?month=${FEB}&did=removed`, 'after removing a line');
v = open('tutor', FEB, ['get=did:removed'], '2027-02-10T09:01');
expect(said(v.html) === 'Line removed.' && lines(v.html).length === 1 && total(v.html) === 'R140.00', `after removing: ${said(v.html)}, ${lines(v.html)}`);
expect(logOf(kept(), TUTOR, FEB).lines.length === 1 && logOf(kept(), TUTOR, FEB).next === 3, 'the removed line is still kept');
v = add('tutor', FEB, { date: '2027-02-06', cat: 'Invigilation', desc: 'Test', qty: '1' }, '2027-02-10T09:05');
expect(logOf(kept(), TUTOR, FEB).lines[1].id === 3, 'a new line took the number of the removed one');
v = open('tutor', FEB, ['get=line:1'], '2027-02-10T09:06');
expect(form(v.html) === null, 'the form of a removed line opens');

// ---------- invoice details ----------
M = school();
begin('invoice details', M.site);
v = open('tutor', FEB, ['get=sheet:details']);
f = form(v.html);
expect(f && f.form === 'details' && f.title === 'Invoice Details' && f.when === 'They go on every invoice, so you fill them in once.' && f.box('name') === 'Sipho Mokoena' && f.box('idno') === '' && f.box('account') === '' && f.buttons === 'Close,Save Details', `the details form: ${JSON.stringify(f)}`);
expect(/Kept locked on the site\. Only you and the ScienceXperts administrators see these details\. They must match Annexure A of your contract\. For an ID number, a passport number is fine\./.test(f.words), 'the line under the details form');
for (const [what, boxes, bad, words] of [
  ['nothing filled in', { name: '', idno: '', address: '', phone: '', holder: '', bank: '', account: '', branch: '' }, 'name,idno,phone,address,holder,bank,account,branch', Array(8).fill(LINE.fill)],
  ['an ID number too short', { idno: '12345' }, 'idno', [LINE.idno]],
  ['an ID number with signs', { idno: '900214/5412/085' }, 'idno', [LINE.idno]],
  ['a short phone number', { phone: '076 555' }, 'phone', [LINE.phone]],
  ['a phone number in words', { phone: 'call me 0765550142' }, 'phone', [LINE.phone]],
  ['a short account number', { account: '12345' }, 'account', [LINE.account]],
  ['an account number with letters', { account: 'AB1000200030' }, 'account', [LINE.account]],
  ['a short branch code', { branch: '4700' }, 'branch', [LINE.branch]],
  ['a made-up account type', { type: 'Gold' }, 'type', [LINE.fill]],
  ['a name too long', { name: 'x'.repeat(151) }, 'name', ['Keep this under 150 characters.']],
]) {
  v = details('tutor', Object.assign({}, DETAILS, boxes));
  f = form(v.html);
  expect(f && f.form === 'details', `${what}: the form is not back (${sentTo(v)})`);
  if (!f) continue;
  same(f.bad, bad, `${what}: the boxes in red`);
  same(f.lines, words, `${what}: the lines`);
  expect(f.box('address') === (boxes.address === undefined ? DETAILS.address : boxes.address), `${what}: what was typed is lost`);
}
expect(!kept().usermeta[TUTOR].sxp_log_details, 'refused details were kept');
v = details('tutor', DETAILS, '2027-02-09T14:30');
same(sentTo(v), `${HERE}?month=${FEB}&did=details`, 'after saving the details');
const locked = kept().usermeta[TUTOR].sxp_log_details;
expect(typeof locked === 'string' && locked.length > 100 && !/Capitec|1000|Protea|9002/.test(locked) && !/Capitec|1000 200 030|900214/.test(Buffer.from(locked, 'base64').toString('latin1')), `the details are kept locked: ${String(locked).slice(0, 60)}`);
v = open('tutor', FEB, ['get=did:details'], '2027-02-09T14:31');
same(said(v.html), 'Details saved.', 'the line after saving the details');
same(whose(v.html), 'From: Sipho J Mokoena, 14 Protea Road, Rondebosch, Cape Town, 7700. 076 555 0142. sipho@example.com. ID number ending 085. Pay to: Mr S Mokoena, Capitec, Savings account ending 0030, branch code 470010.', 'the details on the page');
expect(!v.html.includes('1000 200 030') && !v.html.includes('1000200030') && !v.html.includes('900214') && can(v.html).includes('Edit Details'), 'the page holds the whole account or ID number');
// the form holds them for the person themself, and a passport number is taken
v = open('tutor', FEB, ['get=sheet:details'], '2027-02-09T14:32');
f = form(v.html);
expect(f.box('idno') === DETAILS.idno && f.box('account') === DETAILS.account && /<option selected(?:='selected'|="selected")?>Savings/.test(v.html), `the details form, filled in: ${f.box('idno')}, ${f.box('account')}`);
v = details('tutor', Object.assign({}, DETAILS, { idno: 'ZN123456', type: 'Cheque' }), '2027-02-09T14:40');
same(sentTo(v), `${HERE}?month=${FEB}&did=details`, 'a passport number');
v = open('tutor', FEB, [], '2027-02-09T14:41');
expect(whose(v.html).includes('ID number ending 456.') && whose(v.html).includes('Cheque account ending 0030'), `after the change: ${whose(v.html)}`);
// nobody else's page or form holds them
for (const who of ['tutor2', 'advisor']) {
  v = open(who, FEB, ['get=sheet:details', `get=who:${TUTOR}`]);
  expect(!/Protea|Capitec|0030|ZN123456/.test(v.html), `${who} reads the tutor's details`);
}
// with the wrong code nothing is saved
v = visit(['user=tutor', `get=month:${FEB}`, 'post=sxp_log:details', 'post=code:abc', ...Object.entries(DETAILS).map(([k, w]) => `post=d_${k}:${w}`)]);
f = form(v.html);
expect(f && f.lines[0] === LINE.again && kept().usermeta[TUTOR].sxp_log_details !== undefined && form(open('tutor', FEB, ['get=sheet:details']).html).box('idno') === 'ZN123456', 'details sent with the wrong code');

// ---------- submitting the month ----------
M = school();
begin('submitting the month', M.site);
v = open('tutor', FEB, ['get=sheet:submit']);
f = form(v.html);
expect(f && f.form === 'submit' && f.title === 'Submit Task Log' && f.when === 'February 2027: 0 lines, total due R0.00' && f.lines[0] === LINE.none && f.buttons === 'Close', `submitting an empty month: ${JSON.stringify(f && [f.when, f.lines, f.buttons])}`);
v = send('tutor', FEB, 'submit', { agree: '1' });
expect(form(v.html) && form(v.html).lines[0] === LINE.none && logsIn(kept()).length === 0, 'an empty month was submitted');
add('tutor', FEB, { date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '1.5' }, '2027-02-09T14:10');
add('tutor', FEB, { date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '30' }, '2027-02-09T14:11');
v = open('tutor', FEB, ['get=sheet:submit']);
f = form(v.html);
expect(f.when === 'February 2027: 2 lines, total due R230.00' && f.lines[0] === LINE.details && f.buttons === 'Close,Add Details' && /href="\/task-log\/\?sheet=details&#038;month=2027-02"|href="\/task-log\/\?sheet=details&amp;month=2027-02"/.test(v.html), `submitting with no details: ${JSON.stringify([f.when, f.lines, f.buttons])}`);
v = send('tutor', FEB, 'submit', { agree: '1' });
expect(form(v.html).lines[0] === LINE.details && logOf(kept(), TUTOR, FEB).submitted === 0, 'a month with no details was submitted');
details('tutor', DETAILS, '2027-02-09T14:20');
v = open('tutor', FEB, ['get=sheet:submit'], '2027-02-09T14:21');
f = form(v.html);
expect(f.lines.length === 0 && f.buttons === 'Close,Submit Task Log' && f.words.includes(T_DEC) && f.words.includes('I confirm this declaration.') && f.words.includes('February 2027 has not ended. A line you add after submitting is marked as added later.'), `the form to submit: ${f.words.slice(0, 300)}`);
v = send('tutor', FEB, 'submit', {}, '2027-02-09T14:22');
f = form(v.html);
expect(f && f.bad === 'agree' && f.lines[0] === LINE.agree && logOf(kept(), TUTOR, FEB).submitted === 0, `submitting without the tick: ${JSON.stringify(f && [f.bad, f.lines])}`);
v = send('tutor', FEB, 'submit', { agree: '1' }, '2027-02-09T14:22', 'abc');
expect(form(v.html).lines[0] === LINE.again && logOf(kept(), TUTOR, FEB).submitted === 0, 'submitting with the wrong code');
v = send('tutor', FEB, 'submit', { agree: '1' }, '2027-02-09T14:25');
same(sentTo(v), `${HERE}?month=${FEB}&did=submitted`, 'after submitting');
v = open('tutor', FEB, ['get=did:submitted'], '2027-02-09T14:26');
same(said(v.html), 'Task log submitted.', 'the line after submitting');
same(status(v.html), 'Submitted Submitted on Today at 14:25.', 'a submitted month says');
expect(/<span class="state ok"><svg class="tick"/.test(v.html), 'a submitted month has no blue tick');
same(can(v.html), ['Add Line', 'Edit', 'Edit Details', 'Download PDF'], 'what a tutor can do on a submitted month');
log = logOf(kept(), TUTOR, FEB);
expect(log.submitted === Date.UTC(2027, 1, 9, 12, 25) / 1000 && log.changed === 0 && log.signed === 'Sipho J Mokoena' && JSON.stringify(log.rates) === JSON.stringify({ live: 70, facilitated: 55, invigilation: 55, paper: 180 }), `the submitted record: ${JSON.stringify([log.submitted, log.changed, log.signed, log.rates])}`);
// submitted once
v = send('tutor', FEB, 'submit', { agree: '1' }, '2027-02-10T10:00');
expect(form(v.html) && form(v.html).lines[0] === LINE.done && logOf(kept(), TUTOR, FEB).submitted === log.submitted, 'a month was submitted twice');
v = open('tutor', FEB, ['get=sheet:submit'], '2027-02-10T10:00');
expect(form(v.html) === null, 'the form to submit opens for a submitted month');
// after submitting: a line changed, one added, one removed, each with its mark, and the month says it changed
send('tutor', FEB, 'line', { line: '2', date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '42' }, '2027-02-11T08:00');
add('tutor', FEB, { date: '2027-02-08', cat: 'Invigilation', desc: 'Term test', qty: '1' }, '2027-02-11T08:05');
v = send('tutor', FEB, 'remove', { line: '1' }, '2027-02-12T16:45');
same(sentTo(v), `${HERE}?month=${FEB}&did=removed`, 'after removing a line of a submitted month');
v = open('tutor', FEB, [], '2027-02-13T09:00');
same(lines(v.html), [
  '2 Feb Tuesday | Live lesson | Human impact | 1.5 hours, R105.00 | Removed on Friday 12 February at 16:45 | gone',
  '4 Feb Thursday | Marking | Class test | 42 scripts, R160.00 | Edited on Thursday 11 February at 08:00 | edit 2',
  '8 Feb Monday | Invigilation | Term test | 1 session, R55.00 | Added after submitting, on Thursday 11 February at 08:05 | edit 3',
], 'the lines of a submitted month that was changed');
same(status(v.html), 'Submitted Submitted on Tuesday 9 February at 14:25. Changed since, last on Friday 12 February at 16:45.', 'a submitted month that was changed says');
same(invoice(v.html), ['Live lessons (hours tutored) | 0 | R70.00 | R0.00', 'Facilitated lessons | 0 | R55.00 | R0.00', 'Invigilation (exam sittings) | 1 | R55.00 | R55.00', 'Test paper sets (main, supplementary or sick, and both memos) | 0 | R180.00 | R0.00', `${MARKING} | 42 scripts | Tiered | R160.00`], 'a removed line is not counted');
same(total(v.html), 'R215.00', 'the total without the removed line');
log = logOf(kept(), TUTOR, FEB);
expect(log.lines.length === 3 && log.lines.find(l => l.id === 1).removed === Date.UTC(2027, 1, 12, 14, 45) / 1000 && log.lines.find(l => l.id === 3).late === true && log.changed === Date.UTC(2027, 1, 12, 14, 45) / 1000, `the record after the changes: ${JSON.stringify(log.lines.map(l => [l.id, l.removed, l.late, l.edited]))}`);
// a removed line cannot be changed or removed again
v = send('tutor', FEB, 'remove', { line: '1' }, '2027-02-13T09:10');
expect(said(v.html) === LINE.gone && logOf(kept(), TUTOR, FEB).lines.find(l => l.id === 1).removed === Date.UTC(2027, 1, 12, 14, 45) / 1000, `a removed line was removed again: ${said(v.html)}`);
v = send('tutor', FEB, 'line', { line: '1', date: '2027-02-02', cat: 'Live lesson', desc: 'Back again', qty: '9' }, '2027-02-13T09:10');
expect(!sentTo(v) && logOf(kept(), TUTOR, FEB).lines.find(l => l.id === 1).desc === 'Human impact', 'a removed line was changed');
// the details changed after submitting count as a change of the month
details('tutor', Object.assign({}, DETAILS, { bank: 'FNB', branch: '250655' }), '2027-02-20T11:15');
v = open('tutor', FEB, [], '2027-02-21T09:00');
same(status(v.html), 'Submitted Submitted on Tuesday 9 February at 14:25. Changed since, last on Saturday 20 February at 11:15.', 'after the banking details changed');
// details saved as they stood are no change
details('tutor', Object.assign({}, DETAILS, { bank: 'FNB', branch: '250655' }), '2027-02-22T11:15');
v = open('tutor', FEB, [], '2027-02-23T09:00');
expect(status(v.html).endsWith('last on Saturday 20 February at 11:15.'), `details saved as they stood: ${status(v.html)}`);
// a month that is over and not submitted says when it was due
v = open('tutor', JAN, [], '2027-02-21T09:00');
same(status(v.html), 'Not submitted yet. It was due on Wednesday 3 February.', 'a late month says');
v = open('tutor', JAN, [], '2027-02-03T23:00');
same(status(v.html), 'Not submitted yet. Submit it by Wednesday 3 February.', 'on the day it is due');
add('tutor', JAN, { date: '2027-01-31', cat: 'Live lesson', desc: 'January lesson', qty: '1' }, '2027-02-21T09:05');
v = open('tutor', JAN, ['get=sheet:submit'], '2027-02-21T09:06');
expect(!form(v.html).words.includes('has not ended'), 'a month that is over says it has not ended');

// ---------- the months a person reaches ----------
M = school();
begin('the months a person reaches', M.site);
v = open(`made${NEW}`, FEB);
same(arrows(v.html), [`Previous: ${HERE}?month=2027-01`, 'Next: off'], 'this month, for an account made in January');
v = open(`made${NEW}`, '2026-12');
expect(month(v.html) === 'December 2026', `the month before the account was made: ${month(v.html)}`);
same(arrows(v.html), ['Previous: off', `Next: ${HERE}?month=2027-01`], 'the first month');
for (const m of ['2026-11', '2027-03', '2027-13', 'last', '']) {
  v = open(`made${NEW}`, m);
  expect(month(v.html) === 'February 2027', `asking for the month "${m}" shows ${month(v.html)}`);
}
// a line of a past month: any day of it; of this month: up to today
v = open(`made${NEW}`, '2027-01', ['get=line:new']);
expect(/min="2027-01-01" max="2027-01-31"/.test(v.html) && form(v.html).box('date') === '', 'a new line of January');
v = add(`made${NEW}`, '2027-01', { date: '2027-01-31', cat: 'Live lesson', desc: 'Last day of January', qty: '1' });
same(sentTo(v), `${HERE}?month=2027-01&did=line`, 'a line on the last day of a past month');
v = add(`made${NEW}`, '2027-01', { date: '2027-02-01', cat: 'Live lesson', desc: 'Not January', qty: '1' });
same(form(v.html).lines, ['Choose a date in January 2027.'], "a February date in January's log");
v = add(`made${NEW}`, '2026-11', { date: '2026-11-30', cat: 'Live lesson', desc: 'Too far back', qty: '1' });
expect(form(v.html) && form(v.html).lines[0] === LINE.again && !logOf(kept(), NEW, '2026-11'), 'a line for a month before the first');
expect(kept().options.sxp_log_first === '2027-01', `the first month noted: ${kept().options.sxp_log_first}`);
add(`made${NEW}`, '2026-12', { date: '2026-12-15', cat: 'Live lesson', desc: 'December', qty: '1' });
expect(kept().options.sxp_log_first === '2026-12', `the first month noted after an earlier one: ${kept().options.sxp_log_first}`);
// a new month starts empty and the old ones stay
v = open(`made${NEW}`, '2027-03', [], '2027-03-02T10:00');
expect(month(v.html) === 'March 2027' && lines(v.html).length === 0 && status(v.html) === 'Not submitted yet. Submit it by Saturday 3 April.', `a new month: ${month(v.html)}, ${status(v.html)}`);
v = open(`made${NEW}`, '2027-01', [], '2027-03-02T10:00');
expect(lines(v.html).length === 1 && can(v.html).includes('Add Line') && can(v.html).includes('Edit'), 'a past month can still be changed');

// ---------- a Subject Advisor's month ----------
M = school();
begin("a Subject Advisor's month", M.site);
v = open('advisor', FEB, ['get=line:new']);
f = form(v.html);
same(f.cats, ['Tutor meeting', 'Management meeting', 'Session observation', 'Material QA', 'Lesson plan review', 'ATP / curriculum work', 'Assessment', 'Marking', 'Test paper set', 'Recruitment (demo review)', 'Parent communication', 'Escalation', 'Admin / other', 'Pre-approved additional work'], "a Subject Advisor's categories");
for (const boxes of [
  { date: '2027-02-01', cat: 'Tutor meeting', desc: 'Term 1 planning', qty: '3' },
  { date: '2027-02-03', cat: 'Session observation', desc: 'Observed the Gr 11 live lesson', notes: 'To suggest diagrams.' },
  { date: '2027-02-04', cat: 'Test paper set', desc: 'Gr 12 Term 1 Test 1', qty: '1', link: 'https://drive.example.com/t1' },
  { date: '2027-02-05', cat: 'Recruitment (demo review)', desc: 'Two applicants', qty: '2' },
  { date: '2027-02-08', cat: 'Marking', desc: 'Gr 12 Term 1 Test 1', qty: '55' },
  { date: '2027-02-09', cat: 'Pre-approved additional work', desc: 'Winter school planning', qty: '3', rate: '200', link: 'https://mail.example.com/ok' },
  { date: '2027-02-09', cat: 'ATP / curriculum work', desc: 'Term 2 ATP' },
]) {
  v = add('advisor', FEB, boxes);
  same(sentTo(v), `${HERE}?month=${FEB}&did=line`, `after saving "${boxes.desc}"`);
}
v = open('advisor', FEB);
same(lines(v.html), [
  '1 Feb Monday | Tutor meeting | Term 1 planning | Covered by the monthly base fee | edit 1',
  '3 Feb Wednesday | Session observation | Observed the Gr 11 live lesson | Covered by the monthly base fee | notes To suggest diagrams. | edit 2',
  '4 Feb Thursday | Test paper set | Gr 12 Term 1 Test 1 | 1 set, R180.00 | link https://drive.example.com/t1 | edit 3',
  '5 Feb Friday | Recruitment (demo review) | Two applicants | 2 videos, R70.00 | edit 4',
  '8 Feb Monday | Marking | Gr 12 Term 1 Test 1 | 55 scripts, R195.00 | edit 5',
  '9 Feb Tuesday | Pre-approved additional work | Winter school planning | 3 at R200.00, R600.00 | link https://mail.example.com/ok | edit 6',
  '9 Feb Tuesday | ATP / curriculum work | Term 2 ATP | Covered by the monthly base fee | edit 7',
], "a Subject Advisor's lines");
same(invoice(v.html), ['Monthly base fee: Subject Advisor services for the period (meetings, observations, reviews, ATP and curriculum work, reports) | 1 | R2 184.00 | R2 184.00', 'Term test paper sets (main, supplementary or sick, and memoranda) | 1 | R180.00 | R180.00', 'Demo video reviews with written report | 2 | R35.00 | R70.00', `${MARKING} | 55 scripts | Tiered | R195.00`, 'Pre-approved additional work: Winter school planning | 3 | R200.00 | R600.00'], "a Subject Advisor's invoice");
same(total(v.html), 'R3 229.00', "a Subject Advisor's total");
log = logOf(kept(), ADVISOR, FEB);
expect(log.kind === 'sa' && log.lines[0].qty === null && log.lines[6].qty === null, `a line the base fee covers keeps no quantity: ${JSON.stringify(log.lines[0])}`);
v = add('advisor', FEB, { date: '2027-02-02', cat: 'Live lesson', desc: 'A tutor\'s category', qty: '1' });
same(form(v.html).lines, [LINE.cat], "a tutor's category in a Subject Advisor's log");
details('advisor', Object.assign({}, DETAILS, { name: 'Palesa Khumalo', holder: 'Ms P Khumalo' }));
v = open('advisor', FEB, ['get=sheet:submit']);
expect(form(v.html).words.includes(SA_DEC) && form(v.html).when === 'February 2027: 7 lines, total due R3 229.00', `a Subject Advisor's declaration: ${form(v.html).when}`);

// ---------- what the administrators see ----------
M = school();
begin('what the administrators see', M.site);
add('tutor', FEB, { date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '1.5' }, '2027-02-09T14:10');
add('tutor', FEB, { date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '30' }, '2027-02-09T14:11');
details('tutor', DETAILS, '2027-02-09T14:12');
send('tutor', FEB, 'submit', { agree: '1' }, '2027-02-09T14:25');
send('tutor', FEB, 'line', { line: '2', date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '42' }, '2027-02-11T08:00');
add('advisor', FEB, { date: '2027-02-05', cat: 'Recruitment (demo review)', desc: 'One applicant', qty: '1' }, '2027-02-09T15:00');
add('tutor2', JAN, { date: '2027-01-20', cat: 'Live lesson', desc: 'January', qty: '2' }, '2027-02-09T15:00');
// the list: "name | what they are, lines, where it stands | total | the address behind View | how the button looks"
const list = (html, head) => [...part(html, `<h2>${head}</h2>`, '</section>').matchAll(/<li class="as-row"><div class="ic" style="background:([^"]*)">([^<]*)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div><div class="act"><span class="got">([^<]*)<\/span><a class="(btn[^"]*)" href="([^"]*)">View<\/a>/g)].map(m => `${m[2]} ${un(m[3])} | ${un(m[4])} | ${m[5]} | ${un(m[7])} | ${m[6]}`);
for (const who of ['staff', `made${DIRECTOR}`]) {
  v = open(who, FEB, [], '2027-02-12T10:00');
  same(list(v.html, 'Submitted'), [`S Sipho Mokoena | CAPS Grade 11 Life Sciences Tutor. 2 lines. Submitted on Tuesday 9 February at 14:25. Changed since, last on Thursday 11 February at 08:00. | R265.00 | ${HERE}?who=${TUTOR}&month=${FEB} | btn`], `Submitted, for ${who}`);
  same(list(v.html, 'Not Submitted Yet'), [
    `K Kagiso Molefe | CAPS Grade 11 Mathematics Tutor. 0 lines. Nothing logged yet. | R0.00 | ${HERE}?who=${TUTOR2}&month=${FEB} | btn btn-ghost`,
    `P Palesa Khumalo | Life Sciences Subject Advisor. 1 line. Not submitted yet. | R2 219.00 | ${HERE}?who=${ADVISOR}&month=${FEB} | btn btn-ghost`,
    `Z Zanele Dube | CAPS Grade 11 Mathematics Tutor. 0 lines. Nothing logged yet. | R0.00 | ${HERE}?who=${NEW}&month=${FEB} | btn btn-ghost`,
  ], `Not Submitted Yet, for ${who}`);
  same(can(v.html), [], `what ${who} can do on the list`);
  same(arrows(v.html), [`Previous: ${HERE}?month=2027-01`, 'Next: off'], `the list's months, for ${who}`);
}
// the squares take the subject's colour
expect(/<div class="ic" style="background:linear-gradient\(150deg,#3d9f70,#4da77b\)">S<\/div>/.test(v.html) && /<div class="ic" style="background:linear-gradient\(150deg,#3f86dc,#4e90df\)">K<\/div>/.test(v.html), 'the colours of the squares');
v = open('staff', JAN, [], '2027-02-12T10:00');
expect(/No task logs have been submitted for January 2027 yet\./.test(v.html) && list(v.html, 'Not Submitted Yet')[0].startsWith('K Kagiso Molefe | CAPS Grade 11 Mathematics Tutor. 1 line. Not submitted yet. | R140.00') && arrows(v.html)[0] === 'Previous: off', `January's list: ${list(v.html, 'Not Submitted Yet')[0]}, ${arrows(v.html)}`);
v = open('staff', '2026-12', [], '2027-02-12T10:00');
expect(month(v.html) === 'February 2027', `the list before anyone logged: ${month(v.html)}`);
// one person's month: read, not changed
v = open('staff', FEB, [`get=who:${TUTOR}`], '2027-02-12T10:00');
expect(/<h1>Task Log<\/h1>/.test(v.html) && /<p class="sub">Sipho Mokoena, CAPS Grade 11 Life Sciences Tutor<\/p>/.test(v.html) && new RegExp(`<a class="tl-back" href="/task-log/\\?month=${FEB}">All Task Logs</a>`).test(v.html), `an administrator on a tutor's month: ${text(part(v.html, '<header class="topbar">', '</header>'))}`);
same(can(v.html), ['Download PDF', 'All Task Logs'], "what an administrator can do on a tutor's month");
same(lines(v.html), ['2 Feb Tuesday | Live lesson | Human impact | 1.5 hours, R105.00', '4 Feb Thursday | Marking | Class test | 42 scripts, R160.00 | Edited on Thursday 11 February at 08:00'], "the tutor's lines, for an administrator");
same(whose(v.html), 'From: Sipho J Mokoena, 14 Protea Road, Rondebosch, Cape Town, 7700. 076 555 0142. sipho@example.com. ID number ending 085. Pay to: Mr S Mokoena, Capitec, Savings account ending 0030, branch code 470010.', "the tutor's details, for an administrator");
expect(!v.html.includes('1000 200 030') && !v.html.includes('900214'), "an administrator's page holds the whole account or ID number");
same(arrows(v.html), [`Previous: ${HERE}?who=${TUTOR}&month=2027-01`, 'Next: off'], "a tutor's months, for an administrator");
v = open('staff', FEB, [`get=who:${TUTOR2}`], '2027-02-12T10:00');
same(whose(v.html), 'Kagiso Molefe has not added invoice details yet.', 'a tutor with no details, for an administrator');
// a form's address opens nothing for an administrator, and a form sent changes nothing
for (const more of [['get=line:new'], ['get=line:2'], ['get=sheet:details'], ['get=sheet:submit']]) {
  v = open('staff', FEB, [`get=who:${TUTOR}`, ...more]);
  expect(form(v.html) === null, `an administrator opens the form of ${more}`);
}
const before = JSON.stringify(logOf(kept(), TUTOR, FEB));
for (const [what, run] of [
  ['a line', () => visit(['user=staff', `get=month:${FEB}`, `get=who:${TUTOR}`, 'post=sxp_log:line', 'post=line:new', `post=code:${md5(`sxp_log_${TUTOR}_${FEB}`)}`, 'post=date:2027-02-03', 'post=cat:Live lesson', 'post=desc:By an administrator', 'post=qty:9'])],
  ['a line with their own code', () => visit(['user=staff', `get=month:${FEB}`, `get=who:${TUTOR}`, 'post=sxp_log:line', 'post=line:new', `post=code:${md5(`sxp_log_${STAFF}_${FEB}`)}`, 'post=date:2027-02-03', 'post=cat:Live lesson', 'post=desc:By an administrator', 'post=qty:9'])],
  ['a removal', () => visit(['user=staff', `get=month:${FEB}`, `get=who:${TUTOR}`, 'post=sxp_log:remove', 'post=line:2', `post=code:${md5(`sxp_log_${TUTOR}_${FEB}`)}`])],
  ['details', () => visit(['user=staff', `get=month:${FEB}`, `get=who:${TUTOR}`, 'post=sxp_log:details', `post=code:${md5(`sxp_log_${STAFF}_${FEB}`)}`, ...Object.entries(DETAILS).map(([k, w]) => `post=d_${k}:${w}`)])],
]) {
  v = run();
  expect(!sentTo(v) && JSON.stringify(logOf(kept(), TUTOR, FEB)) === before && logsIn(kept()).length === 3 && !kept().usermeta[STAFF]?.sxp_log_details, `an administrator sent ${what}: ${sentTo(v)}`);
}
// someone who keeps no task log, or nobody: the list
for (const who of [STAFF, LEARNER, 999]) {
  v = open('staff', FEB, [`get=who:${who}`]);
  expect(/<h1>Task Logs<\/h1>/.test(v.html), `an administrator asking for account ${who} gets ${text(part(v.html, '<h1>', '</h1>'))}`);
}
// a tutor sees their own, whoever the address names
v = open('tutor2', FEB, [`get=who:${TUTOR}`], '2027-02-12T10:00');
expect(lines(v.html).length === 0 && !/Sipho|Human impact|All Task Logs/.test(part(v.html, '<main', '</main>')) && can(v.html).includes('Add Line'), "a tutor reads another tutor's month");
v = visit(['user=tutor2', `get=month:${FEB}`, `get=who:${TUTOR}`, 'post=sxp_log:remove', 'post=line:2', `post=code:${md5(`sxp_log_${TUTOR2}_${FEB}`)}`]);
expect(JSON.stringify(logOf(kept(), TUTOR, FEB)) === before, "a tutor removed another tutor's line");
// someone who left the team stays in the months they logged for
change(s => { s.users = Object.assign(s.users || {}, { [TUTOR2]: Object.assign({}, (s.users || {})[TUTOR2], { roles: ['subscriber'] }) }); });
v = open('staff', JAN, [], '2027-02-12T10:00');
expect(list(v.html, 'Not Submitted Yet').some(r => r.startsWith('K Kagiso Molefe | Tutor. 1 line.')), `someone who left, in the month they logged for: ${list(v.html, 'Not Submitted Yet')}`);
v = open('staff', FEB, [], '2027-02-12T10:00');
expect(!list(v.html, 'Not Submitted Yet').some(r => r.includes('Kagiso')), 'someone who left, in a month they logged nothing for');
v = open('staff', JAN, [`get=who:${TUTOR2}`], '2027-02-12T10:00');
expect(lines(v.html).length === 1 && /<p class="sub">Kagiso Molefe, Tutor<\/p>/.test(v.html), "the month of someone who left, for an administrator");

// ---------- a person's own rates ----------
M = school();
begin("a person's own rates", M.site);
v = visit(['user=staff', `admin-page=sxp_log_profile_box:user${TUTOR}`]);
const rateBoxes = html => [...html.matchAll(/<label for="sxp-rate-([a-z]+)">([^<]*)<\/label><\/th><td><input type="text" inputmode="decimal" class="small-text" style="width:8em" id="sxp-rate-[a-z]+" name="sxp_log_rate_([a-z]+)" value="([^"]*)" placeholder="([^"]*)">/g)].map(m => `${m[3]}: ${m[2]} [${m[4]}] (${m[5]})`);
same(rateBoxes(v.html), ['live: Live lesson (per hour) [] (70)', 'facilitated: Facilitated lesson (per session) [] (55)', 'invigilation: Invigilation (per sitting) [] (55)', 'paper: Test paper set (per set) [] (180)'], "the rates on a tutor's screen");
expect(/<h2>Task Log Rates<\/h2>/.test(v.html) && /A month that was submitted keeps the rates it was submitted with\./.test(v.html) && v.html.includes(md5(`sxp_log_rates_${TUTOR}`)), "the box on a tutor's screen");
v = visit(['user=staff', `admin-page=sxp_log_profile_box:user${ADVISOR}`]);
same(rateBoxes(v.html), ['base: Monthly base fee [] (2184)', 'paper: Test paper set (per set) [] (180)', 'review: Demo video review with written report (per video) [] (35)'], "the rates on a Subject Advisor's screen");
for (const [who, id] of [['staff', LEARNER], ['staff', STAFF], ['tutor', TUTOR], ['advisor', ADVISOR]]) {
  v = visit([`user=${who}`, `admin-page=sxp_log_profile_box:user${id}`]);
  expect(v.html.trim() === '', `${who} sees the rates on the screen of account ${id}`);
}
add('tutor', JAN, { date: '2027-01-20', cat: 'Live lesson', desc: 'January', qty: '2' }, '2027-02-01T10:00');
details('tutor', DETAILS, '2027-02-01T10:01');
send('tutor', JAN, 'submit', { agree: '1' }, '2027-02-01T10:02');
add('tutor', FEB, { date: '2027-02-02', cat: 'Live lesson', desc: 'February', qty: '2' }, '2027-02-02T20:00');
add('tutor', FEB, { date: '2027-02-02', cat: 'Test paper set', desc: 'Set', qty: '1' }, '2027-02-02T20:00');
// only an administrator saves them
visit([`cron=edit_user_profile_update:${TUTOR}`, 'user=tutor', `post=sxp_log_rates_nonce:${md5(`sxp_log_rates_${TUTOR}`)}`, 'post=sxp_log_rate_live:500']);
expect(!kept().usermeta[TUTOR].sxp_log_rates, 'a tutor set their own rate');
visit([`cron=edit_user_profile_update:${TUTOR}`, 'user=staff', 'post=sxp_log_rates_nonce:abc', 'post=sxp_log_rate_live:500']);
expect(!kept().usermeta[TUTOR].sxp_log_rates, 'a rate was saved with the wrong code');
visit([`cron=edit_user_profile_update:${TUTOR}`, 'user=staff', `post=sxp_log_rates_nonce:${md5(`sxp_log_rates_${TUTOR}`)}`, 'post=sxp_log_rate_live:85,50', 'post=sxp_log_rate_paper:', 'post=sxp_log_rate_facilitated:lots', 'post=sxp_log_rate_invigilation:-5', 'post=sxp_log_rate_base:9999']);
same(kept().usermeta[TUTOR].sxp_log_rates, { live: 85.5 }, "the tutor's rates as kept");
v = visit(['user=staff', `admin-page=sxp_log_profile_box:user${TUTOR}`]);
expect(rateBoxes(v.html)[0] === 'live: Live lesson (per hour) [85.5] (70)', `the screen after saving: ${rateBoxes(v.html)[0]}`);
// the month that is open counts with the new rate; the submitted one keeps its own
v = open('tutor', FEB, [], '2027-02-09T14:10');
same(invoice(v.html).slice(0, 4), ['Live lessons (hours tutored) | 2 | R85.50 | R171.00', 'Facilitated lessons | 0 | R55.00 | R0.00', 'Invigilation (exam sittings) | 0 | R55.00 | R0.00', 'Test paper sets (main, supplementary or sick, and both memos) | 1 | R180.00 | R180.00'], 'the open month with the new rate');
expect(lines(v.html)[0].includes('2 hours, R171.00') && total(v.html) === 'R351.00', `the open month's line and total: ${lines(v.html)[0]}, ${total(v.html)}`);
v = open('tutor', JAN, [], '2027-02-09T14:10');
expect(invoice(v.html)[0] === 'Live lessons (hours tutored) | 2 | R70.00 | R140.00' && total(v.html) === 'R140.00', `the submitted month keeps its rate: ${invoice(v.html)[0]}`);
// a line added to the submitted month counts with that month's rates too
add('tutor', JAN, { date: '2027-01-21', cat: 'Live lesson', desc: 'One more', qty: '1' }, '2027-02-09T14:12');
v = open('tutor', JAN, [], '2027-02-09T14:13');
expect(total(v.html) === 'R210.00', `the submitted month after a late line: ${total(v.html)}`);
// emptied again: the standard rates
visit([`cron=edit_user_profile_update:${TUTOR}`, 'user=staff', `post=sxp_log_rates_nonce:${md5(`sxp_log_rates_${TUTOR}`)}`, 'post=sxp_log_rate_live:']);
expect(!kept().usermeta[TUTOR].sxp_log_rates && total(open('tutor', FEB).html) === 'R320.00', 'the rates after emptying the box');

// ---------- the words the PDF is made from ----------
M = school();
begin('the words the PDF is made from', M.site);
add('tutor', FEB, { date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '1.5', notes: 'Two learners were late.' }, '2027-02-09T14:10');
add('tutor', FEB, { date: '2027-02-04', cat: 'Marking', desc: 'Class test', qty: '42', link: 'https://drive.example.com/a' }, '2027-02-09T14:11');
add('tutor', FEB, { date: '2027-02-05', cat: 'Other approved task', desc: "Parents' evening", qty: '1', rate: '150', link: 'https://mail.example.com/ok' }, '2027-02-09T14:12');
const pdfCode = (viewer, owner, m) => md5(`sxp_log_pdf_${viewer}_${owner}_${m}`);
v = open('tutor', FEB);
expect(new RegExp(`id="tl-pdf" data-src="/task-log/\\?pdf=${pdfCode(TUTOR, TUTOR, FEB)}&(?:#038;|amp;)month=${FEB}" data-libs="[^"|]*jspdf\\.umd\\.min\\.js\\|[^"|]*logo-print\\.js\\|[^"|]*task-log-pdf\\.js[^"|]*"`).test(v.html), `the Download PDF button: ${part(v.html, 'id="tl-pdf"', '>')}`);
let got = answer(open('tutor', FEB, [`get=pdf:${pdfCode(TUTOR, TUTOR, FEB)}`], '2027-02-09T14:30'));
expect(got && got.ok === true, `the PDF's words for the tutor: ${JSON.stringify(got).slice(0, 200)}`);
let P = got.data;
same(P.file, 'ScienceXperts-Task-Log-Sipho-Mokoena-2027-02.pdf', "the file's name");
same(P.footer, 'Downloaded on 9 February 2027 from the ScienceXperts dashboard.', "the file's foot");
same([P.log.title, P.log.who, P.log.what, P.log.month, P.log.heads], ['Tutor Session And Task Log', ['Tutor', 'Sipho Mokoena'], ['Subject And Grades', 'CAPS Grade 11 Life Sciences'], ['Month', 'February 2027'], ['Date', 'Category', 'Description', 'Qty', 'Unit', 'Fee', 'Evidence', 'Notes']], "the log's head");
same(P.log.rows, [
  { date: '2 Feb', category: 'Live lesson', description: 'Human impact', qty: '1.5', unit: 'hours', fee: 'R105.00', evidence: '', notes: 'Two learners were late.', mark: '', removed: false },
  { date: '4 Feb', category: 'Marking', description: 'Class test', qty: '42', unit: 'scripts', fee: 'R160.00', evidence: 'https://drive.example.com/a', notes: '', mark: '', removed: false },
  { date: '5 Feb', category: 'Other approved task', description: "Parents' evening", qty: '1', unit: '', fee: 'R150.00', evidence: 'https://mail.example.com/ok', notes: '', mark: '', removed: false },
], "the log's rows");
expect(P.log.guide.startsWith('Category guide. Live lesson: your standard tutoring session, logged in hours.'), "the log's guide");
let I = P.invoice;
same([I.title, I.draft, I.status, I.signed], ['Pro Forma Tutor Invoice', true, 'Pro forma: not submitted yet.', 'Not confirmed yet: the declaration is confirmed when the task log is submitted.'], 'the invoice before it is submitted');
same(I.facts, [['Invoice no.', 'TUT-2027-02-031'], ['Invoice date', '9 February 2027'], ['Service period', '1 February 2027 to 28 February 2027']], "the invoice's number, date and period");
same(I.from, [['Full name', 'Sipho Mokoena'], ['ID number', ''], ['Address', ''], ['Email', 'sipho@example.com'], ['Phone', '']], 'From, with no details yet');
same(I.to, ['ScienceXperts (Pty) Ltd', 'Registration number 2026/599294/07', 'sciencexpertstutoring@gmail.com', '129 Main Rd, Observatory, Cape Town, 7925'], 'To');
same(I.services, [
  { d: 'Live lessons (hours tutored)', qty: '1.5', rate: 'R70.00', amount: 'R105.00' }, { d: 'Facilitated lessons', qty: '0', rate: 'R55.00', amount: 'R0.00' }, { d: 'Invigilation (exam sittings)', qty: '0', rate: 'R55.00', amount: 'R0.00' },
  { d: 'Test paper sets (main, supplementary or sick, and both memos)', qty: '0', rate: 'R180.00', amount: 'R0.00' }, { d: MARKING, qty: '42 scripts', rate: 'Tiered', amount: 'R160.00' }, { d: "Other pre-approved task: Parents' evening", qty: '1', rate: 'R150.00', amount: 'R150.00' },
], "the invoice's rows");
same([I.total, I.declaration, I.notes.length, I.notes[0], I.notes[2], I.from_title, I.to_title, I.services_title, I.bank_title, I.declaration_title], [['Total Due', 'R415.00'], T_DEC, 5, 'Submit with your Session Log and Progress Report by the 3rd of the month.', 'This is not a tax invoice; the Tutor is not registered for VAT.', 'From (Tutor)', 'To', 'Services Rendered This Period', 'Banking Details For EFT', 'Declaration'], "the invoice's total, declaration and notes");
// submitted, then changed: the invoice says so, with the whole details
details('tutor', DETAILS, '2027-02-09T14:40');
send('tutor', FEB, 'submit', { agree: '1' }, '2027-02-09T14:45');
send('tutor', FEB, 'line', { line: '1', date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '2' }, '2027-02-11T08:00');
send('tutor', FEB, 'remove', { line: '3' }, '2027-02-11T08:01');
add('tutor', FEB, { date: '2027-02-08', cat: 'Invigilation', desc: 'Term test', qty: '1' }, '2027-02-11T08:05');
P = answer(open('tutor', FEB, [`get=pdf:${pdfCode(TUTOR, TUTOR, FEB)}`], '2027-03-01T09:00')).data;
I = P.invoice;
same(P.log.rows.map(r => [r.date, r.fee, r.mark, r.removed]), [['2 Feb', 'R140.00', 'Edited on Thursday 11 February 2027 at 08:00', false], ['4 Feb', 'R160.00', '', false], ['5 Feb', '', 'Removed on Thursday 11 February 2027 at 08:01', true], ['8 Feb', 'R55.00', 'Added after submitting, on Thursday 11 February 2027 at 08:05', false]], "the log's rows after the changes");
same([I.title, I.draft, I.status, I.signed], ['Tutor Invoice', false, 'Submitted on Tuesday 9 February 2027 at 14:45. Changed since, last on Thursday 11 February 2027 at 08:05.', 'Confirmed on the ScienceXperts dashboard by Sipho J Mokoena on Tuesday 9 February 2027 at 14:45.'], 'the invoice once submitted');
same([I.facts[1], I.total, P.footer], [['Invoice date', '9 February 2027'], ['Total Due', 'R355.00'], 'Downloaded on 1 March 2027 from the ScienceXperts dashboard.'], "the submitted invoice's date, total and foot");
same(I.from, [['Full name', 'Sipho J Mokoena'], ['ID number', '900214 5412 08 5'], ['Address', '14 Protea Road, Rondebosch, Cape Town, 7700'], ['Email', 'sipho@example.com'], ['Phone', '076 555 0142']], 'From, with the details');
same(I.bank, [['Account holder', 'Mr S Mokoena'], ['Bank', 'Capitec'], ['Account number', '1000 200 030'], ['Branch code', '470010'], ['Account type', 'Savings']], 'the banking details');
same(P.file, 'ScienceXperts-Task-Log-Sipho-J-Mokoena-2027-02.pdf', "the file's name, from the name on the invoice");
// an administrator and a director get the same; a Subject Advisor's own reads as a Subject Advisor's
for (const [who, id] of [['staff', STAFF], [`made${DIRECTOR}`, DIRECTOR]]) {
  v = open(who, FEB, [`get=who:${TUTOR}`], '2027-03-01T09:00');
  expect(new RegExp(`data-src="/task-log/\\?who=${TUTOR}&(?:#038;|amp;)pdf=${pdfCode(id, TUTOR, FEB)}&(?:#038;|amp;)month=${FEB}"`).test(v.html), `the button of ${who}: ${part(v.html, 'id="tl-pdf"', ' data-libs')}`);
  got = answer(open(who, FEB, [`get=who:${TUTOR}`, `get=pdf:${pdfCode(id, TUTOR, FEB)}`], '2027-03-01T09:00'));
  expect(got && got.ok && JSON.stringify(got.data) === JSON.stringify(P), `the PDF's words for ${who}`);
}
add('advisor', FEB, { date: '2027-02-05', cat: 'Recruitment (demo review)', desc: 'One applicant', qty: '1' });
add('advisor', FEB, { date: '2027-02-06', cat: 'Tutor meeting', desc: 'Planning' });
P = answer(open('advisor', FEB, [`get=pdf:${pdfCode(ADVISOR, ADVISOR, FEB)}`])).data;
same([P.log.title, P.log.who, P.log.what, P.invoice.title, P.invoice.facts[0], P.invoice.from_title, P.invoice.total, P.invoice.declaration, P.invoice.notes[4]], ['Subject Advisor Task Log', ['Subject Advisor', 'Palesa Khumalo'], ['Subject And Grades', 'Life Sciences, Grades 10 to 12'], 'Pro Forma Subject Advisor Invoice', ['Invoice no.', 'SA-2027-02-051'], 'From (Subject Advisor)', ['Total Due', 'R2 219.00'], SA_DEC, 'Meetings, observations, reviews, ATP work and reports are covered by the monthly base fee and are not billed per item.'], "a Subject Advisor's PDF");
same(P.log.rows.map(r => [r.category, r.qty, r.unit, r.fee]), [['Recruitment (demo review)', '1', 'videos', 'R35.00'], ['Tutor meeting', '', '', '']], "a Subject Advisor's rows");
// an empty month still makes a pro forma
P = answer(open('tutor2', FEB, [`get=pdf:${pdfCode(TUTOR2, TUTOR2, FEB)}`])).data;
expect(P.log.rows.length === 0 && P.log.none === 'No lines were logged for February 2027.' && P.invoice.total[1] === 'R0.00' && P.log.what[1] === 'CAPS Grade 11 Mathematics', `an empty month's PDF: ${JSON.stringify([P.log.none, P.invoice.total, P.log.what])}`);
// who is refused: the wrong code, another person's month, a month still ahead, and anyone who keeps no task log
for (const [what, args] of [
  ['the wrong code', ['user=tutor', `get=month:${FEB}`, 'get=pdf:abc']],
  ["another month's code", ['user=tutor', `get=month:${JAN}`, `get=pdf:${pdfCode(TUTOR, TUTOR, FEB)}`]],
  ["a tutor asking for another tutor's, with their own code", ['user=tutor2', `get=month:${FEB}`, `get=who:${TUTOR}`, `get=pdf:${pdfCode(TUTOR2, TUTOR, FEB)}`]],
  ["a tutor with the other tutor's code", ['user=tutor2', `get=month:${FEB}`, `get=who:${TUTOR}`, `get=pdf:${pdfCode(TUTOR, TUTOR, FEB)}`]],
  ["a Subject Advisor asking for a tutor's", ['user=advisor', `get=month:${FEB}`, `get=who:${TUTOR}`, `get=pdf:${pdfCode(ADVISOR, TUTOR, FEB)}`]],
  ['a month still ahead', ['user=tutor', 'get=month:2027-03', `get=pdf:${pdfCode(TUTOR, TUTOR, '2027-03')}`]],
  ['a month that is none', ['user=tutor', 'get=month:2027-13', `get=pdf:${pdfCode(TUTOR, TUTOR, '2027-13')}`]],
  ['an administrator asking for a learner', ['user=staff', `get=month:${FEB}`, `get=who:${LEARNER}`, `get=pdf:${pdfCode(STAFF, LEARNER, FEB)}`]],
  ['an administrator asking for nobody', ['user=staff', `get=month:${FEB}`, `get=pdf:${pdfCode(STAFF, 0, FEB)}`]],
  ['a learner', ['user=learner', `get=month:${FEB}`, `get=who:${TUTOR}`, `get=pdf:${pdfCode(LEARNER, TUTOR, FEB)}`]],
  ['a parent', ['user=parent', `get=month:${FEB}`, `get=pdf:${pdfCode(PARENT, PARENT, FEB)}`]],
]) {
  v = visit(args);
  got = answer(v);
  expect(got && got.ok === false && !/Capitec|1000 200 030|900214|Mokoena/.test(v.html), `${what}: ${v.html.slice(0, 120)}`);
}
v = visit([`get=month:${FEB}`, `get=pdf:${pdfCode(0, 0, FEB)}`]);
expect(!answer(v) && /^\/log-in\//.test(sentTo(v)) && !/Capitec|Mokoena/.test(v.html), `someone not logged in asking for the PDF's words: ${v.html.slice(0, 100)}`);

console.log(`task log: ${stories} stories, ${visits} visits`);
console.log('errors', JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
