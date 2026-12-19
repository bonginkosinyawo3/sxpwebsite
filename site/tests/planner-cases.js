// What the Year Planner does (owner, 19 Dec), checked with the WordPress stand-in (shim.php). No browser is needed.
// One calendar for the whole team: Subject Advisors and administrators add events, everyone on the team reads them,
// and a task is ticked off by the person it was given to. This plays who gets the page and its place in the menu;
// the views (a month, 3 months, the year, any months from and to) with their addresses; what shows by itself (the
// day the task logs are due, the school breaks); an event added, with every refusal and what was typed kept; its
// links, files (kept locked, opened only by those who see the event) and tasks; the emails; an event that repeats;
// who sees which event; who changes and removes which; tasks ticked and unticked; the calendar file; and the form
// as it is without JavaScript. Each story starts with its own site.
// Usage: node site/tests/planner-cases.js <theme folder> <folder for the output>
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
function visit(args = [], now = '2027-02-09T14:10', slug = 'planner') {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, sent: run.stdout };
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

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, LEARNER = 21, PARENT = 41, APPLICANT = 61, ADVISOR2 = 70, DIRECTOR = 71;
const ID = { tutor: TUTOR, tutor2: TUTOR2, advisor: ADVISOR, staff: STAFF, [`made${ADVISOR2}`]: ADVISOR2, [`made${DIRECTOR}`]: DIRECTOR, learner: LEARNER, parent: PARENT };
// The school the stories play in: two tutors, two Subject Advisors, an administrator and a director; a learner, a
// parent and an applicant, who are not on the team; and two school breaks in the timetable's dates.
function school(more = () => {}) {
  const M = siteFromMock();
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[PARENT] = Object.assign(M.site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER });
  M.site.users = {
    [APPLICANT]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['sxp_applicant'], registered: '2027-02-03 09:30:00' },
    [ADVISOR2]: { user_login: 'bongi@example.com', user_email: 'bongi@example.com', display_name: 'Bongi Advisor', first_name: 'Bongi', last_name: 'Advisor', roles: ['sxp_subject_advisor'], registered: '2026-12-01 09:30:00' },
    [DIRECTOR]: { user_login: 'thandi@example.com', user_email: 'thandi@example.com', display_name: 'Thandi Director', first_name: 'Thandi', last_name: 'Director', roles: ['administrator'], registered: '2026-12-01 09:30:00' },
  };
  M.site.usermeta[ADVISOR2] = { sxp_advisor_subjects: ['Mathematics'] };
  M.site.usermeta[DIRECTOR] = { sxp_director: '1' };
  M.site.options.sxp_timetable.breaks = [{ from: '2027-03-20', to: '2027-04-06' }, { from: '2027-06-26', to: '2027-07-19' }];
  more(M);
  return M;
}
const PEOPLE = ['Bongi Advisor', 'Kagiso Molefe', 'Palesa Khumalo', 'Sipho Mokoena', 'Site Owner', 'Thandi Director'];   // the team, by name
const eventsIn = s => Object.keys(s.posts).filter(i => s.posts[i].type === 'sxp_event').map(Number).sort((a, b) => a - b);
const eventOf = (s, id) => (s.posts[id] && s.posts[id].type === 'sxp_event') ? Object.assign({ id, postTitle: s.posts[id].title, author: s.posts[id].author, month: s.meta[id]._sxp_event_month, long: s.meta[id]._sxp_event_long || '', open: s.meta[id]._sxp_event_open || '' }, s.meta[id]._sxp_event) : null;
const open = (who, gets = {}, now) => visit([`user=${who}`, ...Object.entries(gets).map(([k, v]) => `get=${k}:${v}`)], now);
// a form sent as that person, with the event's own code unless one is given
function send(who, what, event, boxes = {}, more = [], gets = {}, now, code) {
  if (code === undefined) code = md5(what === 'tick' ? `sxp_planner_tick_${ID[who]}_${event}` : `sxp_planner_${ID[who]}_${event}`);
  const posts = Object.entries(boxes).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);
  return visit([`user=${who}`, ...Object.entries(gets).map(([k, v]) => `get=${k}:${v}`), `post=sxp_planner:${what}`, `post=event:${event}`, `post=code:${code}`, ...posts, ...more], now);
}
const mailOf = () => (kept().mail || []).map(m => Object.assign({}, m, { to: [].concat(m.to).join() }));
let disk0 = [];
const onDisk = () => { const d = path.join(path.dirname(db), 'uploads', 'sxp-planner'); return (fs.existsSync(d) ? fs.readdirSync(d) : []).filter(x => !disk0.includes(x)); };       // the files this story added
const fresh = () => { disk0 = []; disk0 = onDisk(); };

// ----- what the page says -----
const said = html => un((html.match(/<div class="pl" id="planner" data-said="([^"]*)"/) || [])[1] || '');
const title = html => text(part(html, '<div class="pl-nav">', '</div>').replace(/<a class="pl-today"[\s\S]*$/, ''));
const views = html => [...part(html, '<div class="pl-seg"', '</div>').matchAll(/<a href="([^"]*)"( aria-current="true")?>([^<]*)<\/a>/g)].map(m => `${m[3]}${m[2] ? ' (on)' : ''}: ${un(m[1])}`);
const arrows = html => [...part(html, '<div class="pl-nav">', '</div>').matchAll(/<a class="btn btn-ghost" href="([^"]*)" aria-label="([^"]*)"/g)].map(m => `${m[2]}: ${un(m[1])}`);
const today = html => un((part(html, '<div class="pl-nav">', '</div>').match(/<a class="pl-today" href="([^"]*)">Today<\/a>/) || [])[1] || '');
const grids = html => [...html.matchAll(/<div class="card pl-month( big)?">(?:<h3><a href="([^"]*)">([^<]*)<\/a><\/h3>)?/g)].map(m => m[1] ? 'big' : `${m[3]}: ${un(m[2])}`);
// a day of a grid: "10 has | 18:00 Tutors' Meeting | meeting | address" (its marks, its events by name, its dots, where it leads)
const cells = (html, n = 0) => {
  const g = html.split('<div class="card pl-month')[n + 1] || '';
  return [...g.matchAll(/<(a|span) class="pl-cell([^"]*)"(?: href="([^"]*)")?(?: aria-label="([^"]*)")?><b>(\d+)<\/b>(.*?)<span class="pl-dots">(.*?)<\/span><\/\1>/g)].map(m => ({
    day: +m[5], marks: m[2].trim(), href: un(m[3] || ''), label: un(m[4] || ''),
    chips: [...m[6].matchAll(/<span class="pl-(chip k-\w+|more)">([^<]*)<\/span>/g)].map(c => un(c[2])),
    dots: [...m[7].matchAll(/k-(\w+)/g)].map(d => d[1]).join(),
  }));
};
const cell = (html, day, n = 0) => { const c = cells(html, n).find(x => x.day === day); return c ? [c.marks, c.chips.join('; '), c.dots, c.href].join(' | ') : ''; };
const ROW = /<div class="lesson pl-row"><div class="when"><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div><div><h3>([^<]*)<\/h3><p class="meta"><i class="pl-dot k-(\w+)"><\/i>([^<]*)<\/p>(?:<p>([^<]*)<\/p>)?<\/div><a class="btn btn-ghost" href="([^"]*)">View<\/a><\/div>/g;
const rowsIn = html => [...html.matchAll(ROW)].map(m => [`${m[1]} ${m[2]}`, un(m[3]), un(m[5]), m[6] ? un(m[6]) : '', un(m[7])].filter(Boolean).join(' | '));
const events = html => rowsIn(part(html, '<h2>Events</h2>', '</section>'));
const subs = html => [...part(html, '<h2>Events</h2>', '</section>').matchAll(/<h3 class="pl-sub">([^<]*)<\/h3>/g)].map(m => m[1]);
const none = html => text(part(part(html, '<h2>Events</h2>', '</section>'), '<div class="card ann-none">', '</div>'));
const keys = html => [...part(html, '<div class="pl-keys"', '</div>').matchAll(/<a class="pl-key( off)?" href="([^"]*)" role="button" aria-pressed="(true|false)"><i class="pl-dot k-(\w+)"><\/i>([^<]*)<\/a>/g)].map(m => `${m[5]}${m[1] ? ' (off)' : ''}: ${un(m[2])}`);
// a task with its tick: "[x] what | words | who may tick it (the form's event, task and where it is)"
const TASK = /<div class="pl-task( is-done)?">(?:<form class="pl-tick-form" method="post" action="([^"]*)">([\s\S]*?)<button class="pl-tick( on)?" type="submit" aria-label="([^"]*)"><\/button><\/form>|<span class="pl-tick( on)?"><\/span>)<div><b>([^<]*)<\/b><p>([^<]*)<\/p><\/div>(?:<a class="btn btn-ghost" href="([^"]*)">View<\/a>)?<\/div>/g;
const tasksIn = html => [...html.matchAll(TASK)].map(m => {
  const box = n => ((m[3] || '').match(new RegExp(`name="${n}" value="([^"]*)"`)) || [])[1] || '';
  return [`[${m[4] || m[6] ? 'x' : ' '}] ${un(m[7])}`, un(m[8]), m[3] ? `tick ${box('event')}/${box('task')} ${box('on')}` : 'no tick', m[9] ? un(m[9]) : ''].filter(Boolean).join(' | ');
});
const mine = html => tasksIn(part(html, '<h2>Your Tasks</h2>', '</section>'));
const adds = html => /<a class="btn btn-blue" href="[^"]*">Add Event<\/a>/.test(part(html, '<div class="pl-tools">', '<div class="pl-nav">'));
// the sheet over the page
const sheetOf = html => part(html, 'id="pl-sheet"', '</body>');
const sheet = html => {
  const s = sheetOf(html);
  if (!s) return null;
  return {
    open: (s.match(/data-open="([^"]*)"/) || [])[1] || '',
    back: un((s.match(/data-back="([^"]*)"/) || [])[1] || ''),
    title: un((s.match(/<h2 id="team-title">([^<]*)<\/h2>/) || [])[1] || ''),
    when: un((s.match(/<p class="when">([^<]*)<\/p>/) || [])[1] || ''),
    kind: text(part(s, '<p class="pl-kind">', '</p>')),
    join: un((s.match(/<a class="btn btn-blue pl-join" href="([^"]*)"/) || [])[1] || ''),
    desc: un((s.match(/<p class="pl-desc">([\s\S]*?)<\/p>/) || [])[1] || ''),
    facts: [...part(s, '<dl class="pl-facts">', '</dl>').matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map(m => `${m[1]}: ${un(m[2])}`),
    links: [...part(s, '<h3 class="tl-sub">Links</h3>', '</ul>').matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener noreferrer">([^<]*)<\/a><\/li>/g)].map(m => `${un(m[2])} ${un(m[1])}`),
    files: [...part(s, '<h3 class="tl-sub">Files</h3>', '</ul>').matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener">([^<]*)<\/a> <span>([^<]*)<\/span><\/li>/g)].map(m => `${un(m[2])} ${m[3]} ${un(m[1])}`),
    tasks: tasksIn(part(s, '<h3 class="tl-sub">Tasks</h3>', '<div class="sheet-foot">')),
    rows: rowsIn(part(s, '<div class="lessons pl-day-list">', '<div class="sheet-foot">')),
    foot: [...part(s, '<div class="sheet-foot">', '</div>').matchAll(/<(?:a|button) class="(?:btn btn-ghost|btn btn-blue|quiet warn)"(?: type="submit")?(?: form="pl-remove")?(?: href="([^"]*)")?[^>]*>([^<]*)</g)].map(m => m[1] ? `${m[2]}: ${un(m[1])}` : m[2]),
  };
};
// the form: what each box holds, its rows, and what it says is not right
const form = html => {
  const s = sheetOf(html);
  if (!s || !/id="pl-form"/.test(s)) return null;
  const box = id => { const m = new RegExp(`id="pl-${id}"[^>]* value="([^"]*)"`).exec(s); return m ? un(m[1]) : ''; };
  const picked = id => un((part(s, `id="pl-${id}"`, '</select>').match(/<option value="([^"]*)" selected>/) || [])[1] || '');
  const options = id => [...part(s, `id="pl-${id}"`, '</select>').matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(m => un(m[1]));
  return {
    title: un((s.match(/<h2 id="team-title">([^<]*)<\/h2>/) || [])[1] || ''),
    action: un((s.match(/<form class="sheet-form pl-form"[^>]* action="([^"]*)"/) || [])[1] || ''),
    event: (s.match(/name="event" value="([^"]*)"/) || [])[1] || '',
    code: (s.match(/name="code" value="([^"]*)"/) || [])[1] || '',
    box, picked, options,
    allday: /id="pl-allday" name="allday" value="1" checked/.test(s),
    desc: un((s.match(/<textarea id="pl-desc"[^>]*>([\s\S]*?)<\/textarea>/) || [])[1] || ''),
    links: [...part(s, 'id="pl-links"', 'id="pl-link-add"').matchAll(/<div class="pl-line"( hidden)?><input name="link_name\[\]"[^>]* value="([^"]*)"><input name="link_url\[\]"[^>]* value="([^"]*)">/g)].map(m => m[1] ? 'spare' : `${un(m[2])} ${un(m[3])}`),
    files: [...part(s, 'id="pl-files"', '</ul>').matchAll(/<li><span>([^<]*)<\/span><b>([^<]*)<\/b><input type="hidden" name="keep\[\]" value="([^"]*)">/g)].map(m => `${m[1]} ${un(m[2])}`),
    tasks: [...part(s, 'id="pl-tasks"', 'id="pl-task-add"').matchAll(/<div class="pl-line task"( hidden)?><input type="hidden" name="task_id\[\]" value="([^"]*)"><input name="task_what\[\]"[^>]* value="([^"]*)"><select name="task_who\[\]"[^>]*>([\s\S]*?)<\/select><input name="task_due\[\]"[^>]* value="([^"]*)">/g)]
      .map(m => m[1] ? 'spare' : `${+m[2] ? m[2] : 'new'} ${un(m[3])} | ${un((m[4].match(/<option value="\d+" selected>([^<]*)</) || [])[1] || '')} | ${m[5]}`),
    errors: Object.fromEntries([...s.matchAll(/<div class="field bad" data-f="([^"]*)"[\s\S]*?<small class="f-err" role="alert">([^<]*)<\/small>/g)].map(m => [m[1], un(m[2])])),
    whole: un((s.match(/novalidate[^>]*>\s*<input[^\n]*\n\s*<small class="f-err" role="alert">([^<]*)<\/small>/) || [])[1] || ''),
    repeat: /id="pl-repeat"/.test(s), remove: /form="pl-remove">Remove Event</.test(s),
  };
};

// ---------- who gets the Year Planner ----------
let M = school();
begin('who gets the Year Planner', M.site);
let v = open('tutor');
same(menu(v.html), 'home,plans,tasklog,planner,courses,timetable,announcements,resources', "a tutor's menu");
expect(/<h1>Year Planner<\/h1>/.test(v.html) && /<a data-key="planner" href="\/planner\/" class="active"[^>]*>(?:<svg[^>]*>.*?<\/svg>)?Planner<\/a>/.test(v.html), "a tutor's page has its heading, and Planner is the menu's active link");
expect(!adds(v.html), 'a tutor has no Add Event');
v = open('advisor');
same(menu(v.html), 'home,reviews,tasklog,planner,courses,timetable,announcements,resources', "a Subject Advisor's menu");
expect(adds(v.html), 'a Subject Advisor has Add Event');
v = open('staff');
same(menu(v.html), 'home,plans,reviews,tasklog,planner,courses,live,timetable,announcements,resources', "an administrator's menu");
expect(adds(v.html), 'an administrator has Add Event');
v = open(`made${DIRECTOR}`);
expect(adds(v.html) && /<h1>Year Planner<\/h1>/.test(v.html), 'a director has the page, with Add Event');
for (const who of ['learner', 'parent', `made${APPLICANT}`]) {
  v = open(who);
  expect(/^REDIRECT /m.test(v.html) && !/Year Planner<\/h1>/.test(v.html), `${who} is sent away from the planner (${sentTo(v)})`);
  v = send(who, 'save', 'new', { title: 'Not mine to add', kind: 'event', for: 'all', date: '2027-02-12', allday: '1' });
  same(eventsIn(kept()).length, 0, `${who} adds nothing`);
}
v = visit([]);
expect(/^REDIRECT .*log-in/m.test(v.html), `someone logged out is sent to log in (${sentTo(v)})`);

// ---------- the views, and what shows by itself ----------
begin('the views', M.site);
v = open('tutor');
same(title(v.html), 'February 2027', 'the month on show');
same(views(v.html), ['Month (on): /planner/', '3 Months: /planner/?view=3', 'Year: /planner/?view=year', 'Custom: /planner/?view=custom&from=2027-02&to=2027-07'], 'the views, each a link');
same(arrows(v.html), ['Previous month: /planner/?at=2027-01', 'Next month: /planner/?at=2027-03'], "the month's arrows");
same(today(v.html), '', 'no Today link while today is on show');
same(grids(v.html), ['big'], 'one big month');
same(cells(v.html).length, 28, 'February has 28 days');
same(cell(v.html, 9), 'today |  |  | ', 'today is marked, and an empty day leads nowhere for a tutor');
same(cell(v.html, 3), 'has | Task Log Due For January 2027 | deadline | /planner/?event=due-2027-02', "the day the task log is due, for a tutor: straight to it");
same(events(v.html), ['3 Feb Wednesday | Task Log Due For January 2027 | Deadline | /planner/?event=due-2027-02'], 'the month, listed');
same(keys(v.html), ['Online Meeting: /planner/?off=meeting', 'Event: /planner/?off=event', 'Deadline: /planner/?off=deadline', 'Other: /planner/?off=other', 'School Break: /planner/?off=break'], 'the kinds, each a switch');
same(mine(v.html), [], 'no tasks yet, and no Your Tasks');
expect(!/Your Tasks/.test(v.html), 'Your Tasks is not there without tasks');
let s = sheet(open('tutor', { event: 'due-2027-02' }).html);
same([s.open, s.title, s.when, s.kind, s.desc, s.facts, s.foot], ['event', 'Task Log Due For January 2027', 'Wednesday 3 February', 'Deadline', "The last day to submit the month's task log and invoice.", [], ['Task Log: /task-log/', 'Close: /planner/']], "the due day's sheet, for a tutor");
v = open('staff');
same(cell(v.html, 3), 'has | Task Logs Due For January 2027 | deadline | /planner/?day=2027-02-03', 'the due day for an administrator: the day, where an event can be added too');
same(cell(v.html, 9), 'today |  |  | /planner/?sheet=add&date=2027-02-09', 'an empty day leads an administrator to the form for that day');
s = sheet(open('staff', { day: '2027-02-03' }).html);
same([s.open, s.title, s.rows, s.foot], ['day', 'Wednesday 3 February', ['3 Feb Wednesday | Task Logs Due For January 2027 | Deadline | /planner/?event=due-2027-02'], ['Add Event: /planner/?sheet=add&date=2027-02-03', 'Close: /planner/']], "a day's sheet");
s = sheet(open('staff', { event: 'due-2027-02' }).html);
same([s.desc, s.foot], ["The last day for tutors and Subject Advisors to submit the month's task log and invoice.", ['Task Logs: /task-log/', 'Close: /planner/']], "the due day's sheet, for an administrator");
// 3 months, with a school break
v = open('tutor', { view: '3' });
same(title(v.html), 'February to April 2027', '3 months on show');
same(grids(v.html), ['February 2027: /planner/', 'March 2027: /planner/?at=2027-03', 'April 2027: /planner/?at=2027-04'], 'three small months, each a way to its month');
same(arrows(v.html), ['Previous 3 months: /planner/?view=3&at=2026-11', 'Next 3 months: /planner/?view=3&at=2027-05'], 'the arrows move 3 months');
same(cell(v.html, 20, 1), 'brk |  |  | /planner/?view=3&event=break-0', 'the first day of the break is shaded, and leads to it');
same(cell(v.html, 19, 1), ' |  |  | ', 'the day before the break is not');
same(cell(v.html, 6, 2), 'brk |  |  | /planner/?view=3&event=break-0', 'the last day of the break is shaded');
same(cell(v.html, 7, 2), ' |  |  | ', 'the day after is not');
same(cell(v.html, 3, 2), 'brk has |  | deadline | /planner/?view=3&day=2027-04-03', 'a due day inside the break: the day, with both');
same(subs(v.html), ['February 2027', 'March 2027', 'April 2027'], 'the list goes month by month');
same(events(v.html), ['3 Feb Wednesday | Task Log Due For January 2027 | Deadline | /planner/?view=3&event=due-2027-02', '3 Mar Wednesday | Task Log Due For February 2027 | Deadline | /planner/?view=3&event=due-2027-03',
  '20 Mar Saturday | School Break | School Break, to Tuesday 6 April | /planner/?view=3&event=break-0', '3 Apr Saturday | Task Log Due For March 2027 | Deadline | /planner/?view=3&event=due-2027-04'], 'three months, listed: the break once, where it starts');
s = sheet(open('tutor', { view: '3', event: 'break-0' }).html);
same([s.title, s.when, s.kind, s.desc, s.foot], ['School Break', 'Saturday 20 March to Tuesday 6 April', 'School Break', 'No live lessons from Saturday 20 March to Tuesday 6 April.', ['Close: /planner/?view=3']], "the break's sheet");
// a month the break runs into: it is listed in the first month on show
v = open('tutor', { at: '2027-04' });
same(events(v.html), ['20 Mar Saturday | School Break | School Break, to Tuesday 6 April | /planner/?at=2027-04&event=break-0', '3 Apr Saturday | Task Log Due For March 2027 | Deadline | /planner/?at=2027-04&event=due-2027-04'], 'April lists the break that began in March');
same(today(v.html), '/planner/', 'Today leads back');
same(views(v.html)[1], '3 Months: /planner/?view=3&at=2027-04', 'another view starts from the month on show');
// the kinds as switches
v = open('tutor', { view: '3', off: 'break,deadline' });
same(keys(v.html), ['Online Meeting: /planner/?view=3&off=deadline,break,meeting', 'Event: /planner/?view=3&off=deadline,break,event', 'Deadline (off): /planner/?view=3&off=break', 'Other: /planner/?view=3&off=deadline,break,other', 'School Break (off): /planner/?view=3&off=deadline'], 'two kinds switched off');
same([events(v.html), none(v.html), cell(v.html, 20, 1)], [[], 'Nothing to show for the kinds chosen.', ' |  |  | '], 'nothing of those kinds shows');
// the year
v = open('tutor', { view: 'year' });
same(title(v.html), '2027', 'the year on show');
same(grids(v.html).length, 12, 'twelve months');
same([grids(v.html)[0], grids(v.html)[11]], ['January 2027: /planner/?at=2027-01', 'December 2027: /planner/?at=2027-12'], 'January to December');
same(arrows(v.html), ['Previous year: /planner/?view=year&at=2026-01', 'Next year: /planner/?view=year&at=2028-01'], 'the arrows move a year');
same(subs(v.html).length, 12, 'every month has something: its due day');
same(events(v.html).filter(r => /School Break/.test(r)).length, 2, 'both breaks are listed');
v = open('tutor', { view: 'year', at: '2028-06' });
same([title(v.html), today(v.html), views(v.html)[0]], ['2028', '/planner/?view=year', 'Month: /planner/?at=2028-01'], 'another year, with the way back to today');
same(none(open('tutor', { view: 'year', at: '2028-01', off: 'deadline' }).html), 'Nothing to show for the kinds chosen.', 'a year with its only kind switched off');
// any months
v = open('tutor', { view: 'custom', from: '2027-11', to: '2028-02' });
same([title(v.html), grids(v.html).length, arrows(v.html), today(v.html)], ['November 2027 to February 2028', 4, [], ''], 'any months from and to, with no arrows');
expect(/<form class="pl-custom" method="get" action="\/planner\/"><input type="hidden" name="view" value="custom"><div class="field"><label for="pl-from">From<\/label><input id="pl-from" name="from" type="month" value="2027-11"><\/div><div class="field"><label for="pl-to">To<\/label><input id="pl-to" name="to" type="month" value="2028-02"><\/div><button class="btn btn-ghost" type="submit">Show<\/button><\/form>/.test(v.html), 'the two months are a form that works by itself');
same(title(open('tutor', { view: 'custom', from: '2027-06', to: '2027-03' }).html), 'March to June 2027', 'months given the wrong way round are turned');
same(grids(open('tutor', { view: 'custom', from: '2027-01', to: '2031-12' }).html).length, 24, 'at most 24 months at a time');
same(title(open('tutor', { view: 'custom', from: 'soon', to: '2027-13' }).html), 'February to July 2027', 'months that are not months: this month and the five after');
same(title(open('tutor', { view: 'week', at: '27-02' }).html), 'February 2027', 'a view and a month that are not known: this month');

// ---------- an event added ----------
M = school();
begin('an event added', M.site);
fresh();
let f = form(open('advisor', { sheet: 'add' }).html);
same([f.title, f.action, f.event, f.code === md5(`sxp_planner_${ADVISOR}_new`), f.box('date'), f.picked('kind'), f.picked('for'), f.picked('lead'), f.allday, f.repeat, f.remove],
  ['Add Event', '/planner/?sheet=add', 'new', true, '2027-02-09', 'meeting', 'all', String(ADVISOR), false, true, false], 'the empty form: today, an online meeting for everyone, and the person adding it responsible');
same([f.options('kind'), f.options('for'), f.options('lead'), f.options('repeat')], [['Online Meeting', 'Event', 'Deadline', 'Other'], ['Everyone On The Team', 'Tutors', 'Subject Advisors', 'Administrators'], ['Nobody yet', ...PEOPLE], ['Does Not Repeat', 'Every Week', 'Every 2 Weeks', 'Every Month']], 'what can be chosen: the team by name, without the learner, the parent and the applicant');
same([f.links, f.tasks.length, f.tasks[0], f.files], [['spare', 'spare', 'spare', 'spare', 'spare'], 12, 'spare', []], 'five rows for links and twelve for tasks wait out of sight');
same(form(open('advisor', { sheet: 'add', date: '2027-03-15' }).html).box('date'), '2027-03-15', 'a day picked on the calendar is the form\'s date');
expect(form(open('tutor', { sheet: 'add' }).html) === null, 'a tutor gets no form');
// every refusal, with what was typed kept
const GOOD = { title: 'Life Sciences Team Meeting', kind: 'meeting', for: 'tutors', date: '2027-02-17', end: '', start: '17:30', finish: '18:15', place: 'Microsoft Teams', link: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc%40thread.v2/0?context=%7b%22Tid%22%3a%221%22%7d', desc: 'Pacing for the rest of Term 1.', lead: String(ADVISOR) };
const refused = (boxes, more = []) => { const r = send('advisor', 'save', 'new', Object.assign({}, GOOD, boxes), more, { sheet: 'add' }); return form(r.html); };
for (const [boxes, where, line] of [
  [{ title: '' }, 'title', 'Give the event a title.'],
  [{ title: 'x'.repeat(121) }, 'title', 'Keep the title under 120 characters.'],
  [{ kind: 'party' }, 'kind', 'Choose the kind of event.'],
  [{ for: 'learners' }, 'for', 'Choose who it is for.'],
  [{ date: '2027-02-30' }, 'date', 'Choose the date.'],
  [{ date: '' }, 'date', 'Choose the date.'],
  [{ end: '2027-02-16' }, 'end', 'Choose a day on or after the date.'],
  [{ end: '2028-02-18' }, 'end', 'An event can run for up to a year.'],
  [{ start: '' }, 'start', 'Enter the time it starts, or tick All day.'],
  [{ start: '25:00' }, 'start', 'Enter the time it starts, or tick All day.'],
  [{ finish: '17:30' }, 'finish', 'Enter a time after it starts.'],
  [{ place: 'x'.repeat(121) }, 'place', 'Keep the place under 120 characters.'],
  [{ link: 'teams.microsoft.com/abc' }, 'link', 'Enter a link that starts with https://'],
  [{ link: 'http://teams.microsoft.com/abc' }, 'link', 'Enter a link that starts with https://'],
  [{ desc: 'x'.repeat(2001) }, 'desc', 'Keep the description under 2000 characters.'],
  [{ lead: String(LEARNER) }, 'lead', 'Choose someone on the team.'],
  [{ link_name: ['Agenda'], link_url: [''] }, 'links', 'Each link needs an address that starts with https://'],
  [{ link_name: [''], link_url: ['docs.example.com/agenda'] }, 'links', 'Each link needs an address that starts with https://'],
  [{ task_id: [''], task_what: ['Bring the pacing sheet'], task_who: [String(LEARNER)], task_due: [''] }, 'tasks', 'Choose who does each task.'],
  [{ task_id: [''], task_what: ['Bring the pacing sheet'], task_who: [String(TUTOR)], task_due: ['2027-02-31'] }, 'tasks', 'Check the dates of the tasks.'],
  [{ task_id: [''], task_what: ['x'.repeat(161)], task_who: [String(TUTOR)], task_due: [''] }, 'tasks', 'Keep each task under 160 characters.'],
  [{ repeat: 'week', until: '' }, 'until', 'Choose the last day it repeats, after the date.'],
  [{ repeat: 'week', until: '2027-02-17' }, 'until', 'Choose the last day it repeats, after the date.'],
]) {
  f = refused(boxes);
  same(f && f.errors, { [where]: line }, `refused: ${JSON.stringify(boxes).slice(0, 60)}`);
}
same(eventsIn(kept()).length, 0, 'nothing was kept from a refused form');
f = refused({ title: '', link_name: ['Agenda', ''], link_url: ['https://docs.example.com/agenda', ''], task_id: ['', ''], task_what: ['Bring the pacing sheet', ''], task_who: [String(TUTOR), String(ADVISOR)], task_due: ['2027-02-16', ''], repeat: 'two', until: '2027-03-31' });
same([f.title, f.action, f.box('title'), f.picked('kind'), f.picked('for'), f.box('date'), f.box('start'), f.box('finish'), f.box('place'), f.box('link'), f.desc, f.picked('lead'), f.links.slice(0, 2), f.tasks.slice(0, 2), f.picked('repeat'), f.box('until')],
  ['Add Event', '/planner/?sheet=add', '', 'meeting', 'tutors', '2027-02-17', '17:30', '18:15', 'Microsoft Teams', GOOD.link, 'Pacing for the rest of Term 1.', String(ADVISOR), ['Agenda https://docs.example.com/agenda', 'spare'], ['new Bring the pacing sheet | Sipho Mokoena | 2027-02-16', 'spare'], 'two', '2027-03-31'], 'what was typed is kept, the Teams link with its percent signs');
v = send('advisor', 'save', 'new', GOOD, [], { sheet: 'add' }, undefined, 'wrong');
same(form(v.html).whole, 'Something went wrong while sending the form. Please try again.', 'a form with the wrong code is refused');
change(st => { for (const id of eventsIn(st)) { delete st.posts[id]; delete st.meta[id]; } st.mail = []; });
// more than 5 files, a file of another kind, a file too big
const five = ['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf', 'e.pdf', 'f.pdf'].map(n => `file=files[]:${n}`);
same(refused({}, five).errors, { files: 'Add up to 5 files.' }, 'a sixth file is refused');
same(refused({}, ['file=files[]:Notes.txt']).errors, { files: '"Notes.txt" could not be used. Add a PDF, a JPG, a PNG, or a Word, PowerPoint or Excel file.' }, 'a text file is refused');
same(refused({}, ['file=files[]:Slides.pptx:22000000']).errors, { files: '"Slides.pptx" is too big. The limit is 20 MB for each file.' }, 'a file over 20 MB is refused');
same(refused({}, ['file=files[]:Slides.pptx:900:fake']).errors, { files: '"Slides.pptx" could not be used. Add a PDF, a JPG, a PNG, or a Word, PowerPoint or Excel file.' }, 'a file that is not what its name says is refused');
same([eventsIn(kept()).length, onDisk().length], [0, 0], 'nothing was kept, and no file was left behind');
// a good one: a link, two files, three tasks (one the Subject Advisor's own)
v = send('advisor', 'save', 'new', Object.assign({}, GOOD, { link_name: ['Annual teaching plan', ''], link_url: ['https://docs.example.com/life-sciences-atp', 'https://docs.example.com/agenda'],
  task_id: ['', '', ''], task_what: ['Share your class progress', 'Bring the Term 1 test dates', 'Send the agenda'], task_who: [String(TUTOR), String(TUTOR), String(ADVISOR)], task_due: ['2027-02-16', '', '2027-02-15'] }),
  ['file=files[]:Term 1 pacing.pptx', 'file=files[]:Moderation notes.pdf'], { sheet: 'add' });
same(sentTo(v), '/planner/?did=added', 'saved, and back to the month');
let ids = eventsIn(kept());
let e = eventOf(kept(), ids[0]);
same([ids.length, e.postTitle, e.author, e.month, e.long, e.open], [1, 'Life Sciences Team Meeting', ADVISOR, '2027-02', '', '1'], 'one record: its title, who added it, its month, and that a task is open');
same([e.title, e.kind, e.date, e.end, e.allday, e.start, e.finish, e.place, e.link, e.desc, e.for, e.by, e.lead], ['Life Sciences Team Meeting', 'meeting', '2027-02-17', '', false, '17:30', '18:15', 'Microsoft Teams', GOOD.link, 'Pacing for the rest of Term 1.', 'tutors', ADVISOR, ADVISOR], 'the event as kept');
same(e.links, [{ name: 'Annual teaching plan', url: 'https://docs.example.com/life-sciences-atp' }, { name: '', url: 'https://docs.example.com/agenda' }], 'its links');
same(e.tasks, [{ id: 1, what: 'Share your class progress', who: TUTOR, due: '2027-02-16', done: 0 }, { id: 2, what: 'Bring the Term 1 test dates', who: TUTOR, due: '', done: 0 }, { id: 3, what: 'Send the agenda', who: ADVISOR, due: '2027-02-15', done: 0 }], 'its tasks, numbered');
same([e.files.map(x => `${x.name}.${x.ext}`), e.files.every(x => /^[0-9a-f]{32}\.bin$/.test(x.file)), onDisk().length], [['Term 1 pacing.pptx', 'Moderation notes.pdf'], true, 2], 'its files, kept locked under made-up names');
expect(onDisk().every(n => !fs.readFileSync(path.join(path.dirname(db), 'uploads', 'sxp-planner', n)).includes('stand-in for')), 'a kept file cannot be read on the disk');
let mails = mailOf();
same(mails.map(m => [m.to, m.subject]), [['sipho@example.com', '2 tasks for you: Life Sciences Team Meeting']], 'one email, to the tutor with tasks: none to the person who added it');
same(mails[0].message, ['Hello Sipho,', '', 'Palesa Khumalo gave you 2 tasks for Life Sciences Team Meeting, Wednesday 17 February, 17:30 to 18:15.', '', '- Share your class progress (by Tuesday 16 February)', '- Bring the Term 1 test dates', '', 'Tick each one off on the Year Planner when it is done:', `/planner/?event=${ids[0]}`, '', 'ScienceXperts eTutoring'].join('\n'), 'the email, whole');
expect(!/teams\.microsoft|docs\.example/.test(mails[0].message), 'the email carries no meeting link');
// on the page
v = open('advisor', { did: 'added' });
same(said(v.html), 'Event added.', 'the page says so');
same(cell(v.html, 17), `has | 17:30 Life Sciences Team Meeting | meeting | /planner/?day=2027-02-17`, 'the day shows it by name');
same(events(v.html)[1], `17 Feb Wednesday | Life Sciences Team Meeting | Online Meeting, 17:30 to 18:15, Microsoft Teams | Responsible: Palesa Khumalo. 0 of 3 tasks done. | /planner/?event=${ids[0]}`, 'and it is listed');
same(mine(v.html), [`[ ] Send the agenda | Life Sciences Team Meeting, Wednesday 17 February. Due Monday 15 February. | tick ${ids[0]}/3 page | /planner/?event=${ids[0]}`], "the Subject Advisor's own task");
s = sheet(open('advisor', { event: String(ids[0]) }).html);
same([s.open, s.title, s.when, s.kind, s.join, s.desc, s.facts], ['event', 'Life Sciences Team Meeting', 'Wednesday 17 February, 17:30 to 18:15', 'Online Meeting, Microsoft Teams', GOOD.link, 'Pacing for the rest of Term 1.', ['For: Tutors', 'Responsible: Palesa Khumalo', 'Added By: Palesa Khumalo']], "the event's sheet");
same(s.links, ['Annual teaching plan https://docs.example.com/life-sciences-atp', 'https://docs.example.com/agenda https://docs.example.com/agenda'], 'its links, one by its address');
same(s.files, [`Term 1 pacing PPTX /planner/?file=${ids[0]}-1`, `Moderation notes PDF /planner/?file=${ids[0]}-2`], 'its files');
same(s.tasks, [`[ ] Share your class progress | Sipho Mokoena, by Tuesday 16 February. | tick ${ids[0]}/1 sheet`, `[ ] Bring the Term 1 test dates | Sipho Mokoena. | tick ${ids[0]}/2 sheet`, `[ ] Send the agenda | Palesa Khumalo, by Monday 15 February. | tick ${ids[0]}/3 sheet`], 'its tasks: whoever added the event may tick each');
same(s.foot, [`Edit Event: /planner/?event=${ids[0]}&sheet=edit`, `Add To Calendar: /planner/?ics=${ids[0]}`, 'Close: /planner/'], 'what can be done with it');
// a tutor sees it, opens its files and takes it into a calendar; a learner does not
s = sheet(open('tutor', { event: String(ids[0]) }).html);
same([s.tasks, s.foot], [[`[ ] Share your class progress | Sipho Mokoena, by Tuesday 16 February. | tick ${ids[0]}/1 sheet`, `[ ] Bring the Term 1 test dates | Sipho Mokoena. | tick ${ids[0]}/2 sheet`, '[ ] Send the agenda | Palesa Khumalo, by Monday 15 February. | no tick'], [`Add To Calendar: /planner/?ics=${ids[0]}`, 'Close: /planner/']], 'a tutor ticks their own tasks only, and cannot edit');
v = open('tutor', { file: `${ids[0]}-2` });
expect(/stand-in for Moderation notes\.pdf/.test(v.sent), 'a tutor opens a file of an event they see');
v = open('tutor', { file: `${ids[0]}-3` });
expect(/^DIED This file is no longer on the site\./m.test(v.html), 'a file that is not there');
v = open('learner', { file: `${ids[0]}-2` });
expect(!/stand-in for/.test(v.sent), 'a learner opens no file');
v = open('tutor', { ics: String(ids[0]) });
same(v.sent.split('\r\n'), ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ScienceXperts eTutoring//Year Planner//EN', 'BEGIN:VEVENT', `UID:planner-${ids[0]}@sciencexperts.co.za`, 'DTSTAMP:20270209T121000Z', 'DTSTART;TZID=Africa/Johannesburg:20270217T173000', 'DTEND;TZID=Africa/Johannesburg:20270217T181500',
  'SUMMARY:Life Sciences Team Meeting', 'LOCATION:Microsoft Teams', `DESCRIPTION:Pacing for the rest of Term 1.\\n${GOOD.link}`, `URL:${GOOD.link}`, 'END:VEVENT', 'END:VCALENDAR', ''], 'the calendar file');
expect(/^DIED This event is no longer on the planner\./m.test(open('tutor', { ics: 'due-2027-02' }).html) && /^DIED /m.test(open('tutor', { ics: '9999' }).html), 'no calendar file for what shows by itself, or for nothing');
// an all-day event of more than one day, in a calendar
v = send('staff', 'save', 'new', { title: 'Autumn Revision Week; Grade 12, all subjects', kind: 'event', for: 'all', date: '2027-03-29', end: '2027-04-02', allday: '1', start: '09:00', finish: '10:00', place: '', link: '', desc: 'One subject a day.\nBring last year\'s papers.', lead: '' }, [], { sheet: 'add' });
same(sentTo(v), '/planner/?at=2027-03&did=added', 'saved: the page goes to the month it is in');
ids = eventsIn(kept());
e = eventOf(kept(), ids[1]);
same([e.date, e.end, e.allday, e.start, e.finish, e.lead, e.by, e.long, e.open, e.month], ['2027-03-29', '2027-04-02', true, '', '', 0, STAFF, '1', '', '2027-03'], 'an all-day event keeps no times, and is noted as a long one with no open task');
v = open('tutor', { at: '2027-04' });
same(events(v.html)[1], `29 Mar Monday | Autumn Revision Week; Grade 12, all subjects | Event, to Friday 2 April | /planner/?at=2027-04&event=${ids[1]}`, 'April lists the week that began in March');
same([cell(v.html, 1), cell(v.html, 3)], [`brk has | Autumn Revision Week; Grade 12, all subjects | event | /planner/?at=2027-04&day=2027-04-01`, 'brk has | Task Log Due For March 2027 | deadline | /planner/?at=2027-04&day=2027-04-03'], 'each of its days shows it');
v = open('tutor', { ics: String(ids[1]) });
same(v.sent.split('\r\n').slice(6, 10), ['DTSTART;VALUE=DATE:20270329', 'DTEND;VALUE=DATE:20270403', 'SUMMARY:Autumn Revision Week\\; Grade 12\\, all subjects', "DESCRIPTION:One subject a day.\\nBring last year's papers."], 'whole days in the calendar file, to the day after the last');
same(mailOf().length, 1, 'no email for an event with no tasks and nobody responsible');

// ---------- an event that repeats ----------
M = school();
begin('an event that repeats', M.site);
fresh();
const MEET = { title: "Tutors' Monthly Meeting", kind: 'meeting', for: 'tutors', date: '2027-02-10', end: '', start: '18:00', finish: '19:00', place: 'Microsoft Teams', link: '', desc: '', lead: String(DIRECTOR) };
v = send('staff', 'save', 'new', Object.assign({}, MEET, { repeat: 'two', until: '2027-03-24', task_id: [''], task_what: ['Bring your test dates'], task_who: [String(TUTOR)], task_due: ['2027-02-09'] }), ['file=files[]:Agenda.docx'], { sheet: 'add' });
same(sentTo(v), '/planner/?did=added&n=4', 'four events were made');
same(said(open('staff', { did: 'added', n: '4' }).html), '4 events added.', 'the page says how many');
let all = eventsIn(kept()).map(i => eventOf(kept(), i));
same(all.map(x => [x.date, x.tasks[0].due, x.files.length, x.lead, x.by]), [['2027-02-10', '2027-02-09', 1, DIRECTOR, STAFF], ['2027-02-24', '2027-02-23', 0, DIRECTOR, STAFF], ['2027-03-10', '2027-03-09', 0, DIRECTOR, STAFF], ['2027-03-24', '2027-03-23', 0, DIRECTOR, STAFF]], 'every 2 weeks to the last day: each its own event, its task due the day before, the file with the first');
same(onDisk().length, 1, 'one file is kept');
mails = mailOf();
same(mails.map(m => [m.to, m.subject]), [['sipho@example.com', "A task for you: Tutors' Monthly Meeting"], ['thandi@example.com', "You are responsible for Tutors' Monthly Meeting"]], 'one email to the tutor and one to the director, not one for each date');
same(mails[0].message.split('\n').slice(2, 7), ["Site Owner gave you a task for Tutors' Monthly Meeting, Wednesday 10 February, 18:00 to 19:00.", '', 'Bring your test dates (by Tuesday 9 February)', '', 'The event repeats: the task is on each of its 4 dates.'], "the tutor's email says it repeats");
same(mails[1].message, ['Hello Thandi,', '', "Site Owner made you responsible for Tutors' Monthly Meeting, Wednesday 10 February, 18:00 to 19:00.", '', 'The event repeats: you are responsible for each of its 4 dates.', '', 'See it on the Year Planner:', `/planner/?event=${all[0].id}`, '', 'ScienceXperts eTutoring'].join('\n'), "the director's email, whole");
same(mine(open('tutor').html).length, 4, 'the tutor has four tasks');
// every week
change(st => { for (const id of eventsIn(st)) { delete st.posts[id]; delete st.meta[id]; } st.mail = []; });
v = send('staff', 'save', 'new', Object.assign({}, MEET, { lead: '', repeat: 'week', until: '2027-03-03' }), [], { sheet: 'add' });
same([sentTo(v), eventsIn(kept()).map(i => eventOf(kept(), i).date)], ['/planner/?did=added&n=4', ['2027-02-10', '2027-02-17', '2027-02-24', '2027-03-03']], 'every week, the last day included');
// every month on the 31st: the months without one are passed over
change(st => { for (const id of eventsIn(st)) { delete st.posts[id]; delete st.meta[id]; } });
v = send('staff', 'save', 'new', Object.assign({}, MEET, { lead: '', date: '2027-01-31', end: '2027-02-01', repeat: 'month', until: '2027-08-30' }), [], { sheet: 'add', view: 'year' });
all = eventsIn(kept()).map(i => eventOf(kept(), i));
same([sentTo(v), all.map(x => `${x.date} to ${x.end}`)], ['/planner/?view=year&did=added&n=4', ['2027-01-31 to 2027-02-01', '2027-03-31 to 2027-04-01', '2027-05-31 to 2027-06-01', '2027-07-31 to 2027-08-01']], 'every month on the 31st, each with its second day');
// never more than 52
change(st => { for (const id of eventsIn(st)) { delete st.posts[id]; delete st.meta[id]; } });
v = send('staff', 'save', 'new', Object.assign({}, MEET, { lead: '', repeat: 'week', until: '2029-12-31' }), [], { sheet: 'add' });
same([sentTo(v), eventsIn(kept()).length], ['/planner/?did=added&n=52', 52], 'a repeat stops at 52 events');
// an event that is being changed does not repeat
f = form(open('staff', { event: String(eventsIn(kept())[0]), sheet: 'edit' }).html);
same([f.title, f.repeat, f.remove], ['Edit Event', false, true], 'the form for an event that is there has no Repeat, and has Remove Event');

// ---------- who sees which event ----------
M = school();
begin('who sees which event', M.site);
const quick = (who, boxes) => { send(who, 'save', 'new', Object.assign({ title: 'x', kind: 'event', for: 'all', date: '2027-02-12', end: '', allday: '1', start: '', finish: '', place: '', link: '', desc: '', lead: '' }, boxes), [], { sheet: 'add' }); return Math.max(...eventsIn(kept())); };
const forAll = quick('staff', { title: 'For Everyone' });
const forTutors = quick('staff', { title: 'For Tutors', for: 'tutors' });
const forSas = quick('advisor', { title: 'For Subject Advisors', for: 'sas' });
const forAdmins = quick('staff', { title: 'For Administrators', for: 'admins' });
const withTask = quick('staff', { title: 'For Administrators, With A Task', for: 'admins', task_id: [''], task_what: ['Send the numbers'], task_who: [String(TUTOR2)], task_due: [''] });
const withLead = quick('staff', { title: 'For Administrators, Led By A Tutor', for: 'admins', lead: String(TUTOR) });
const byAdvisor = quick('advisor', { title: 'For Administrators, By A Subject Advisor', for: 'admins' });
const seen = who => events(open(who).html).map(r => r.split(' | ')[1]).filter(t => !/^Task Logs? Due/.test(t));
same(seen('staff'), ['For Everyone', 'For Tutors', 'For Subject Advisors', 'For Administrators', 'For Administrators, With A Task', 'For Administrators, Led By A Tutor', 'For Administrators, By A Subject Advisor'], 'an administrator sees every event');
same(seen(`made${DIRECTOR}`).length, 7, 'and so does a director');
same(seen('tutor'), ['For Everyone', 'For Tutors', 'For Administrators, Led By A Tutor'], 'a tutor: everyone\'s, the tutors\', and the one they are responsible for');
same(seen('tutor2'), ['For Everyone', 'For Tutors', 'For Administrators, With A Task'], 'another tutor: the one with their task');
same(seen('advisor'), ['For Everyone', 'For Subject Advisors', 'For Administrators, By A Subject Advisor'], 'a Subject Advisor: everyone\'s, the Subject Advisors\', and the one they added');
same(seen(`made${ADVISOR2}`), ['For Everyone', 'For Subject Advisors'], 'another Subject Advisor');
v = open('tutor', { event: String(forAdmins) });
same([sheet(v.html), said(v.html)], [null, 'That event is no longer there.'], 'an event that is not theirs to see is not there for them');
expect(/^DIED /m.test(open('tutor', { ics: String(forAdmins) }).html), 'nor is its calendar file');
same(sheet(open('tutor', { event: String(withLead) }).html).facts, ['For: Administrators', 'Responsible: Sipho Mokoena', 'Added By: Site Owner'], 'the tutor who is responsible opens theirs');
same(cell(open('tutor').html, 12), 'has | For Everyone; For Tutors; For Administrators, Led By A Tutor | event | /planner/?day=2027-02-12', 'the day shows three by name');
same(cells(open('staff').html).find(c => c.day === 12).chips, ['For Everyone', 'For Tutors', 'For Subject Advisors', '4 more'], 'and for an administrator three, and how many more');
same(sheet(open('staff', { day: '2027-02-12' }).html).rows.length, 7, "the day's sheet lists them all");

// ---------- an event changed and removed ----------
M = school();
begin('an event changed and removed', M.site);
fresh();
send('advisor', 'save', 'new', Object.assign({}, GOOD, { task_id: ['', ''], task_what: ['Share your class progress', 'Send the agenda'], task_who: [String(TUTOR), String(ADVISOR)], task_due: ['2027-02-16', ''] }), ['file=files[]:Term 1 pacing.pptx', 'file=files[]:Moderation notes.pdf'], { sheet: 'add' });
const mineId = eventsIn(kept())[0];
send('staff', 'save', 'new', Object.assign({}, MEET, { lead: '' }), [], { sheet: 'add' });
const theirs = eventsIn(kept())[1];
send('tutor', 'tick', mineId, { task: '1', on: 'page' });
same(eventOf(kept(), mineId).tasks[0].done > 0, true, "the tutor's task is ticked");
change(st => { st.mail = []; });
f = form(open('advisor', { event: String(mineId), sheet: 'edit' }).html);
same([f.title, f.action, f.event, f.code === md5(`sxp_planner_${ADVISOR}_${mineId}`), f.box('title'), f.picked('kind'), f.picked('for'), f.box('date'), f.box('end'), f.allday, f.box('start'), f.box('finish'), f.picked('lead')],
  ['Edit Event', `/planner/?event=${mineId}&sheet=edit`, String(mineId), true, 'Life Sciences Team Meeting', 'meeting', 'tutors', '2027-02-17', '', false, '17:30', '18:15', String(ADVISOR)], 'the form holds the event');
same([f.files, f.tasks.slice(0, 3), f.links[0]], [['PPTX Term 1 pacing', 'PDF Moderation notes'], ['1 Share your class progress | Sipho Mokoena | 2027-02-16', '2 Send the agenda | Palesa Khumalo | ', 'spare'], 'spare'], 'with its files and tasks');
// changed: a new day, one file out and one in, the first task to another tutor, a third task, another person responsible
let was = eventOf(kept(), mineId);
v = send('advisor', 'save', mineId, Object.assign({}, GOOD, { title: 'Life Sciences Team Meeting, Moved', date: '2027-02-18', lead: String(TUTOR2), keep: [was.files[1].file],
  task_id: ['1', '2', ''], task_what: ['Share your class progress', 'Send the agenda', 'Take the minutes'], task_who: [String(TUTOR2), String(ADVISOR), String(TUTOR)], task_due: ['2027-02-16', '', ''] }), ['file=files[]:New slides.pdf'], { event: String(mineId), sheet: 'edit' });
same(sentTo(v), '/planner/?did=saved', 'saved, and back to the month');
e = eventOf(kept(), mineId);
same([eventsIn(kept()).length, e.postTitle, e.title, e.date, e.month, e.by, e.lead], [2, 'Life Sciences Team Meeting, Moved', 'Life Sciences Team Meeting, Moved', '2027-02-18', '2027-02', ADVISOR, TUTOR2], 'the same record, changed');
same(e.tasks, [{ id: 1, what: 'Share your class progress', who: TUTOR2, due: '2027-02-16', done: 0 }, { id: 2, what: 'Send the agenda', who: ADVISOR, due: '', done: 0 }, { id: 3, what: 'Take the minutes', who: TUTOR, due: '', done: 0 }], 'the task given to someone else is open again; the new one is numbered on');
same([e.files.map(x => x.name), onDisk().length, onDisk().includes(was.files[0].file)], [['Moderation notes', 'New slides'], 2, false], 'the file taken out is gone from the disk, the new one is kept');
same(mailOf().map(m => [m.to, m.subject]).sort(), [['kagiso.molefe@example.com', 'A task for you: Life Sciences Team Meeting, Moved'], ['kagiso.molefe@example.com', 'You are responsible for Life Sciences Team Meeting, Moved'], ['sipho@example.com', 'A task for you: Life Sciences Team Meeting, Moved']].sort(), 'emails to those given a task now and to the person now responsible');
same(said(open('advisor', { did: 'saved' }).html), 'Event saved.', 'the page says so');
// saved as it stands: no one is told again, and a ticked task stays ticked
send('tutor', 'tick', mineId, { task: '3', on: 'page' });
change(st => { st.mail = []; });
e = eventOf(kept(), mineId);
v = send('advisor', 'save', mineId, Object.assign({}, GOOD, { title: e.title, date: e.date, lead: String(TUTOR2), keep: e.files.map(x => x.file), task_id: ['1', '2', '3'], task_what: e.tasks.map(t => t.what), task_who: e.tasks.map(t => String(t.who)), task_due: e.tasks.map(t => t.due) }), [], { event: String(mineId), sheet: 'edit' });
same([sentTo(v), mailOf().length, eventOf(kept(), mineId).tasks[2].done > 0, eventOf(kept(), mineId).files.length, onDisk().length], ['/planner/?did=saved', 0, true, 2, 2], 'saved as it stands: no emails, the tick and the files stay');
// a refusal keeps what was typed, on the form for that event
v = send('advisor', 'save', mineId, Object.assign({}, GOOD, { title: '', keep: [e.files[0].file], task_id: ['1'], task_what: ['Share your class progress'], task_who: [String(TUTOR2)], task_due: [''] }), [], { event: String(mineId), sheet: 'edit' });
f = form(v.html);
same([f.title, f.action, f.errors, f.files, f.tasks.slice(0, 2)], ['Edit Event', `/planner/?event=${mineId}&sheet=edit`, { title: 'Give the event a title.' }, ['PDF Moderation notes'], ['1 Share your class progress | Kagiso Molefe | ', 'spare']], 'a refused change comes back as it was typed');
same(eventOf(kept(), mineId).files.length, 2, 'and nothing was changed');
// who may change what
same(sheet(open('advisor', { event: String(theirs) }).html), null, 'the tutors\' meeting an administrator added is not a Subject Advisor\'s to see');
change(st => { st.meta[theirs]._sxp_event.for = 'all'; });
same(sheet(open('advisor', { event: String(theirs) }).html).foot, [`Add To Calendar: /planner/?ics=${theirs}`, 'Close: /planner/'], 'a Subject Advisor reads an event an administrator added, with no Edit Event');
expect(form(open('advisor', { event: String(theirs), sheet: 'edit' }).html) === null, 'and gets no form for it');
v = send('advisor', 'save', theirs, Object.assign({}, MEET, { title: 'Taken Over' }), [], { event: String(theirs), sheet: 'edit' });
same(eventOf(kept(), theirs).title, "Tutors' Monthly Meeting", 'a Subject Advisor changes no event an administrator added');
v = send('advisor', 'remove', theirs, {});
same(eventsIn(kept()).length, 2, 'and removes none');
v = send(`made${ADVISOR2}`, 'save', mineId, Object.assign({}, GOOD, { title: 'Taken Over' }), [], { event: String(mineId), sheet: 'edit' });
same(eventOf(kept(), mineId).title, 'Life Sciences Team Meeting, Moved', 'nor does one Subject Advisor change another\'s');
v = send('tutor', 'save', mineId, Object.assign({}, GOOD, { title: 'Taken Over' }), [], { event: String(mineId), sheet: 'edit' });
v = send('tutor', 'remove', mineId, {});
same([eventOf(kept(), mineId).title, eventsIn(kept()).length], ['Life Sciences Team Meeting, Moved', 2], 'a tutor changes and removes nothing');
// an administrator changes any event
same(sheet(open('staff', { event: String(mineId) }).html).foot[0], `Edit Event: /planner/?event=${mineId}&sheet=edit`, 'an administrator has Edit Event on a Subject Advisor\'s event');
e = eventOf(kept(), mineId);
v = send('staff', 'save', mineId, Object.assign({}, GOOD, { title: 'Life Sciences Team Meeting', date: e.date, lead: String(TUTOR2), allday: '1', keep: e.files.map(x => x.file), task_id: ['1', '2', '3'], task_what: e.tasks.map(t => t.what), task_who: e.tasks.map(t => String(t.who)), task_due: e.tasks.map(t => t.due) }), [], { event: String(mineId), sheet: 'edit' });
e = eventOf(kept(), mineId);
same([sentTo(v), e.title, e.by, e.allday, e.start], ['/planner/?did=saved', 'Life Sciences Team Meeting', ADVISOR, true, ''], 'changed by an administrator: it stays the Subject Advisor\'s');
// removed, with its files
v = send('advisor', 'remove', mineId, {}, [], {}, undefined, 'wrong');
same(eventsIn(kept()).length, 2, 'a removal with the wrong code removes nothing');
v = send('advisor', 'remove', mineId, {}, [], { view: '3' });
same([sentTo(v), eventsIn(kept()), onDisk().length], ['/planner/?view=3&did=removed', [theirs], 0], 'removed: the record and its files are gone');
same(said(open('advisor', { did: 'removed' }).html), 'Event removed.', 'the page says so');
v = open('advisor', { event: String(mineId) });
same([sheet(v.html), said(v.html)], [null, 'That event is no longer there.'], 'its old address says it is no longer there');

// ---------- tasks ticked ----------
M = school();
begin('tasks ticked', M.site);
send('advisor', 'save', 'new', Object.assign({}, GOOD, { for: 'all', task_id: ['', '', ''], task_what: ['Share your class progress', 'Bring the Term 1 test dates', 'Send the agenda'], task_who: [String(TUTOR), String(TUTOR2), String(ADVISOR)], task_due: ['2027-02-16', '2027-02-10', ''] }), [], { sheet: 'add' });
send('staff', 'save', 'new', Object.assign({}, MEET, { lead: '', task_id: [''], task_what: ['Bring your test dates'], task_who: [String(TUTOR)], task_due: [''] }), [], { sheet: 'add' });
const [ev, ev2] = eventsIn(kept());
v = open('tutor');
same(mine(v.html), [`[ ] Bring your test dates | Tutors' Monthly Meeting, Wednesday 10 February. | tick ${ev2}/1 page | /planner/?event=${ev2}`, `[ ] Share your class progress | Life Sciences Team Meeting, Wednesday 17 February. Due Tuesday 16 February. | tick ${ev}/1 page | /planner/?event=${ev}`], "a tutor's tasks, the soonest first: one with no day of its own goes by its event's");
v = send('tutor', 'tick', ev, { task: '1', on: 'page' }, [], { view: '3' }, '2027-02-09T15:00');
same(sentTo(v), '/planner/?view=3&did=ticked', 'ticked on the page: back where it was');
e = eventOf(kept(), ev);
same([e.tasks.map(t => t.done > 0), e.open], [[true, false, false], '1'], 'the task is done, the event still has open tasks');
v = open('tutor', { did: 'ticked' }, '2027-02-09T15:01');
same([said(v.html), mine(v.html).length, events(v.html).find(r => /Life Sciences/.test(r)).split(' | ')[3]], ['Task done.', 1, 'Responsible: Palesa Khumalo. 1 of 3 tasks done.'], 'it leaves Your Tasks, and the event counts it');
s = sheet(open('tutor', { event: String(ev) }, '2027-02-09T15:01').html);
same(s.tasks, [`[x] Share your class progress | Sipho Mokoena, by Tuesday 16 February. Done today at 15:00. | tick ${ev}/1 sheet`, '[ ] Bring the Term 1 test dates | Kagiso Molefe, by Wednesday 10 February. | no tick', '[ ] Send the agenda | Palesa Khumalo. | no tick'], 'the sheet says when, and a tutor ticks only their own');
same(sheet(open('tutor', { event: String(ev) }, '2027-02-11T09:00').html).tasks[0], `[x] Share your class progress | Sipho Mokoena, by Tuesday 16 February. Done on Tuesday 9 February at 15:00. | tick ${ev}/1 sheet`, 'two days on, the day is named');
// the tick taken off again, from the sheet
v = send('tutor', 'tick', ev, { task: '1', on: 'sheet' }, [], {}, '2027-02-09T15:05');
same([sentTo(v), eventOf(kept(), ev).tasks[0].done], [`/planner/?event=${ev}&did=unticked`, 0], 'unticked in the sheet: back to the sheet');
same(said(open('tutor', { event: String(ev), did: 'unticked' }).html), 'Task not done.', 'the page says so');
// not someone else's task; whoever may change the event ticks any
v = send('tutor', 'tick', ev, { task: '2', on: 'page' });
same([/^REDIRECT/m.test(v.html), eventOf(kept(), ev).tasks[1].done], [false, 0], "a tutor does not tick another tutor's task");
v = send('tutor', 'tick', ev, { task: '1', on: 'page' }, [], {}, undefined, 'wrong');
same(eventOf(kept(), ev).tasks[0].done, 0, 'a tick with the wrong code is not taken');
v = send('advisor', 'tick', ev, { task: '2', on: 'sheet' });
same([sentTo(v), eventOf(kept(), ev).tasks[1].done > 0], [`/planner/?event=${ev}&did=ticked`, true], 'the Subject Advisor who added the event ticks any of its tasks');
v = send(`made${ADVISOR2}`, 'tick', ev, { task: '3', on: 'page' });
same(eventOf(kept(), ev).tasks[2].done, 0, 'another Subject Advisor does not');
v = send('staff', 'tick', ev, { task: '3', on: 'page' });
same(eventOf(kept(), ev).tasks[2].done > 0, true, 'an administrator does');
send('tutor', 'tick', ev, { task: '1', on: 'page' });
e = eventOf(kept(), ev);
same([e.tasks.every(t => t.done > 0), e.open], [true, ''], 'with every task done the event has no open task');
same(events(open('tutor').html).find(r => /Life Sciences/.test(r)).split(' | ')[3], 'Responsible: Palesa Khumalo. 3 of 3 tasks done.', 'and says so');
v = send('learner', 'tick', ev2, { task: '1', on: 'page' });
same(eventOf(kept(), ev2).tasks[0].done, 0, 'a learner ticks nothing');

// ---------- the form without JavaScript ----------
begin('the form without JavaScript', M.site);
v = open('advisor', { sheet: 'add' });
let sh = sheetOf(v.html);
same([(sh.match(/name="link_name\[\]"/g) || []).length, (sh.match(/name="link_url\[\]"/g) || []).length, (sh.match(/name="task_what\[\]"/g) || []).length, (sh.match(/name="task_who\[\]"/g) || []).length, (sh.match(/name="task_due\[\]"/g) || []).length, (sh.match(/name="task_id\[\]"/g) || []).length], [5, 5, 12, 12, 12, 12], 'every row for a link and a task is in the page');
expect(/<noscript><style>#pl-pick\{display:block;margin-top:12px\}#pl-add,#pl-link-add,#pl-task-add,\.pl-form \[data-drop\],\.pl-form \[data-unrow\]\{display:none\}\.pl-form \.pl-line\[hidden\]\{display:grid\}<\/style><\/noscript>/.test(v.html), 'without JavaScript the rows and the plain file box show, and the buttons that need the script do not');
expect(/<form class="sheet-form pl-form" id="pl-form" method="post" enctype="multipart\/form-data" action="\/planner\/\?sheet=add" novalidate/.test(sh) && /<input type="file" id="pl-pick" name="files\[\]" multiple hidden accept="\.pdf,\.jpg,\.jpeg,\.png,\.docx,\.pptx,\.xlsx">/.test(sh), 'the form sends files, of the kinds the planner takes');
expect(/<a class="sheet-close" href="\/planner\/" data-close aria-label="Close">/.test(sh) && /<a class="btn btn-ghost" href="\/planner\/" data-close>Close<\/a><button class="btn btn-blue" type="submit" id="pl-save" data-busy="Saving">Save Event<\/button>/.test(sh), 'Close is a link back, and Save Event sends the form');
expect(/<noscript><div class="toast show" role="status">Event added\.<\/div><\/noscript>/.test(open('advisor', { did: 'added' }).html), 'the line after a save shows without JavaScript too');

console.log(`planner cases: ${stories} stories, ${visits} visits`);
console.log('errors', JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
