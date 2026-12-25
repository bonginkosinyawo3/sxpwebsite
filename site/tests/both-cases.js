// Someone who is a Subject Advisor and a tutor (owner, 25 Dec: "Subject advisors can also be tutors so add a category
// where a dashboard accommodates both and you can assign a role that has both roles included"; and "some are just
// subject advisors so keep the single role one"), checked with the WordPress stand-in (shim.php). No browser is needed.
// This plays: who is both and what they are called; their Home (the next lesson, one list of what waits, class
// plans, the courses, with the ones they tutor saying so) and their menu; that the Subject Advisor and the tutor
// beside them are as before; the one Task Log with the tutor's sessions and the Subject Advisor's tasks, and its
// invoice; the Year Planner's events for both groups; Observations (nobody observes their own lesson, and their own
// are under Your Observations); Help; the directors' list of the team; and what choosing each role under Users does
// to the tutor's side in Tutor LMS. Each story starts with its own site.
// Usage: node site/tests/both-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, addMockApplications } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
// both=on: the site has Khanyi Mabaso, number 52, with the role Subject Advisor And Tutor
function visit(slug, args = [], { now = '2027-02-09T14:10', lms = true, both = true } = {}) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...(lms ? ['tutor'] : []), ...(both ? ['both=on'] : []), `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${story}: ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const asked = (who, asks, how) => { const v = visit('x', [...(who ? [`user=${who}`] : []), ...asks.map(a => `ask=${a}`)], how); const m = v.html.match(/^JSON (.*)$/m); return { got: m ? JSON.parse(m[1]) : null, site: v.site }; };
const ask = (who, ...asks) => asked(who, asks).got;
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const foot = html => [...part(html, '<div class="side-foot">', '</div>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
// the headings of a page's sections, in order
const heads = html => [...part(html, '<main', '</main>').matchAll(/<div class="sec-head"><h2>([^<]*?)(?: <span class="tk-n">\d+<\/span>)?<\/h2>/g)].map(m => un(m[1]));
const section = (html, title) => { const all = html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]); return all.find(s => (s.includes(`<h2>${title}</h2>`) || s.includes(`<h2>${title} <span class="tk-n">`))) || ''; };
const rows = sec => [...sec.matchAll(/<li class="as-row"><div class="ic[^"]*"[^>]*>([^<]*)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p>/g)].map(m => `${un(m[2])}: ${un(m[3])}`);
const faq = html => [...html.matchAll(/<summary><span>([^<]*)<\/span>/g)].map(m => un(m[1]));
const invoice = html => [...part(html, '<table class="tl-table">', '</tbody>').matchAll(/<tr><td>([^<]*)<\/td><td>([^<]*)<\/td><td class="rate">([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)].map(m => `${un(m[1])} | ${m[2]} | ${m[3]} | ${m[4]}`);

const STAFF = 1, TUTOR = 31, TUTOR2 = 32, ADVISOR = 51, BOTH = 52;
const ROLE = 'sxp_advisor_tutor', SA = 'sxp_subject_advisor', LMS = 'tutor_instructor';
const FEB = '2027-02';

// The mock's two courses (CAPS Grade 11 Life Sciences and Mathematics), and CAPS Grade 12 Life Sciences beside them.
// Khanyi is the Subject Advisor for Life Sciences and tutors the Grade 11 course. Sipho tutors the Grade 12 course,
// Kagiso Mathematics. Palesa is only a Subject Advisor, for Mathematics (the subjects' list calls it Maths).
function school(more = () => {}) {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  M.ls12 = addCourse(M.site, M.next, { curric: 'CAPS', grade: 12, subject: 'Life Sciences', topics: [{ t: 'Cells', steps: [{ kind: 'lesson', title: 'Cell structure' }] }], enrolled: false });
  M.site.usermeta[BOTH] = { sxp_advisor_subjects: ['Life Sciences'], _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ls12)] };
  M.site.usermeta[TUTOR2] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Maths'] };
  more(M);
  return M;
}
const rolesOf = (site, id, first) => ((site.users || {})[id] || {}).roles || first;
const metaOf = (site, id, key) => { const m = (site.usermeta || {})[id] || {}; return m[key] === undefined || m[key] === null ? '' : m[key]; };

// ---------- who is both, and what they are called ----------
let M = school();
const LS = M.ids['Life Sciences'], LS12 = M.ls12;
begin('who is both', M.site);
same(ask('', `sxp_is_advisor:${BOTH}`, `sxp_is_tutor:${BOTH}`, `sxp_is_both:${BOTH}`, `sxp_is_team:${BOTH}`, `sxp_has_advisor_tutor_role:${BOTH}`), [true, true, true, true, true], 'Khanyi is a Subject Advisor, a tutor, and both');
same(ask('', `sxp_is_both:${ADVISOR}`, `sxp_is_both:${TUTOR}`, `sxp_is_both:${STAFF}`, `sxp_is_tutor:${ADVISOR}`, `sxp_is_advisor:${TUTOR}`, `sxp_has_advisor_tutor_role:${ADVISOR}`), [false, false, false, false, false, false], 'the Subject Advisor, the tutor and a director are not both');
same(ask('', 'sxp_advisor_ids', 'sxp_advisor_roles'), [[ADVISOR, BOTH], [SA, ROLE]], 'the Subject Advisors are the two of them');
same(asked('', ['sxp_advisor_ids'], { both: false }).got, [[ADVISOR]], 'without her the site has the one Subject Advisor');
same(ask('', `sxp_team_title:${BOTH}`, `sxp_team_title:${ADVISOR}`, `sxp_team_title:${TUTOR}`), ['Life Sciences Subject Advisor And Tutor', 'Mathematics Subject Advisor', 'CAPS Grade 12 Life Sciences'], 'what each is called under their greeting');
same(ask('', `sxp_team_course_ids:${BOTH}`).map(l => l.slice().sort((a, b) => a - b)), [[LS, LS12].sort((a, b) => a - b)], 'her courses: the one she tutors and the other of her subject');
same(ask('', `sxp_team_teaches:${BOTH},caps-11-life-sciences`, `sxp_team_teaches:${BOTH},caps-12-life-sciences`, `sxp_team_advises:${BOTH},caps-12-life-sciences`, `sxp_team_advises:${BOTH},caps-11-life-sciences`, `sxp_team_advises:${BOTH},caps-11-mathematics`, `sxp_team_teaches:${BOTH},caps-11-mathematics`),
  [true, false, true, true, false, false], 'she tutors the Grade 11 course, advises both Life Sciences courses, and has nothing to do with Mathematics');
same(ask('', `sxp_log_kind:${BOTH}`, `sxp_log_kind:${ADVISOR}`, `sxp_log_kind:${TUTOR}`, `sxp_log_kind:${STAFF}`), ['both', 'sa', 'tutor', ''], 'which task log each keeps');
same(ask('', `sxp_planner_groups:${BOTH}`, `sxp_planner_groups:${ADVISOR}`, `sxp_planner_groups:${TUTOR}`, `sxp_planner_groups:${STAFF}`, 'sxp_planner_groups:21'), [['sas', 'tutors'], ['sas'], ['tutors'], ['admins'], []], 'the planner groups each is in');
same(ask('', `sxp_planner_may_add:${BOTH}`, `sxp_planner_may_add:${TUTOR}`), [true, false], 'she adds events to the planner, as a Subject Advisor does');
same(ask('', `sxp_log_title:${BOTH},both`, `sxp_log_what:${BOTH},both`, `sxp_log_subject:${BOTH},both`), ['Life Sciences Subject Advisor And Tutor', 'Life Sciences, Grades 10 to 12', 'Life Sciences'], 'how the task log names her and her work');
// Tutor LMS's own screens are hers as any tutor's, and WP Admin is closed to her when it is closed to the tutors
same(ask('both', 'sxp_team_in_admin'), [true], 'WP Admin is open to her');

// ---------- her Home and her menu ----------
begin('Home for someone who is both', school().site);
let v = visit('dashboard', ['user=both']);
let t = text(v.html);
expect(/Good afternoon, Khanyi/.test(t) && /Life Sciences Subject Advisor And Tutor/.test(t), `the greeting and what she is: ${t.slice(0, 200)}`);
same(heads(v.html), ['Upcoming Live Lessons', 'Awaiting Your Action', 'Class Plans', 'My Courses', 'Shortcuts'], 'the sections of her Home, in order');
expect(/<div class="tk-two" id="home">/.test(v.html), 'her Home is as wide as a tutor\'s');
let mine = rows(section(v.html, 'My Courses'));
same(mine.map(r => r.split(':')[0]), ['CAPS Grade 11 Life Sciences', 'CAPS Grade 12 Life Sciences'], 'her courses');
expect(/^CAPS Grade 11 Life Sciences: You tutor this course\. \d+ steps/.test(mine[0]) && !/You tutor/.test(mine[1]), `the one she tutors says so, the other does not: ${JSON.stringify(mine)}`);
same(menu(v.html), 'home,reviews,plans,marking,atp,observations,planner,tasklog,courses,timetable,announcements,resources', 'her menu has the tutor\'s pages and the Subject Advisor\'s');
same(foot(v.html), 'help,tutorlms,logout', 'and Help, Go To Tutor LMS and Log Out');
let short = [...section(v.html, 'Shortcuts').matchAll(/<a class="btn btn-ghost" href="[^"]*">([^<]*)<\/a>/g)].map(m => m[1]);
expect(short.includes('Go To Tutor LMS') && short.includes('Quiz Attempts') && short.includes('Demo Reviews'), `her shortcuts: ${short.join()}`);
expect(!/Registrations|Payments|Overview|WP Admin|Settings/.test(short.join()), `nothing of the office's is among them: ${short.join()}`);
// the Subject Advisor and the tutor beside her are as before
v = visit('dashboard', ['user=advisor']);
same([heads(v.html).includes('Class Plans'), /You tutor this course/.test(v.html), /<div class="narrow tk-two" id="home">/.test(v.html), menu(v.html).includes('plans'), menu(v.html).includes('reviews'), /Mathematics Subject Advisor/.test(text(v.html))],
  [false, false, true, false, true, true], 'the Subject Advisor has no class plans and the narrow Home');
v = visit('dashboard', ['user=tutor']);
same([heads(v.html).includes('Class Plans'), /You tutor this course/.test(v.html), menu(v.html).includes('reviews'), menu(v.html).includes('plans')], [true, false, false, true], 'the tutor has class plans and no demo reviews');
// her pages open
for (const [slug, has] of [['class-plans', 'Class Plans'], ['demo-reviews', 'Demo Reviews'], ['planner', 'Planner'], ['marking', 'Marking'], ['atp', 'ATPs'], ['observations', 'Observations'], ['help', 'Help']]) {
  v = visit(slug, ['user=both']);
  expect(!sentTo(v) && text(v.html).includes(has), `${slug} opens for her${sentTo(v) ? ': sent to ' + sentTo(v) : ''}`);
}

// ---------- one Task Log ----------
begin('one task log for both', school().site);
v = visit('task-log', ['user=both', `get=month:${FEB}`, 'get=line:new']);
t = text(v.html);
expect(/Sessions And Tasks/.test(t), 'the lines are headed Sessions And Tasks');
let cats = [...part(v.html, '<select id="tl-cat"', '</select>').matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(m => un(m[1])).filter(c => c && !/^Choose/.test(c));
expect(['Live lesson', 'Facilitated lesson (live)', 'Invigilation', 'Marking', 'Tutor meeting', 'Session observation', 'Recruitment (demo review)', 'Pre-approved additional work'].every(c => cats.includes(c)), `the categories of both are offered: ${cats.join(' / ')}`);
expect(!cats.includes('Other approved task') && new Set(cats).size === cats.length, `each once, and one category for other work: ${cats.join(' / ')}`);
const add = boxes => visit('task-log', ['user=both', `get=month:${FEB}`, 'post=sxp_log:line', 'post=line:new', `post=code:${md5(`sxp_log_${BOTH}_${FEB}`)}`, ...Object.entries(boxes).map(([k, w]) => `post=${k}:${w}`)]);
v = add({ date: '2027-02-02', cat: 'Live lesson', desc: 'Human impact', qty: '1.5' });
expect(/^\/task-log\/\?/.test(sentTo(v)), `a tutor's line is taken: ${sentTo(v) || text(v.html).slice(0, 160)}`);
v = add({ date: '2027-02-03', cat: 'Tutor meeting', desc: 'Term 1 planning' });
expect(/^\/task-log\/\?/.test(sentTo(v)), `a Subject Advisor's line is taken: ${sentTo(v) || text(v.html).slice(0, 160)}`);
v = add({ date: '2027-02-04', cat: 'Recruitment (demo review)', desc: 'Demo video review', qty: '2' });
let logs = Object.keys(v.site.posts).filter(i => v.site.posts[i].type === 'sxp_task_log').map(i => ({ key: v.site.meta[i]._sxp_log_key, ...v.site.meta[i]._sxp_log }));
same([logs.length, logs[0] && logs[0].key, logs[0] && logs[0].kind, logs[0] && logs[0].lines.map(l => l.cat)], [1, `${BOTH}-${FEB}`, 'both', ['Live lesson', 'Tutor meeting', 'Recruitment (demo review)']], 'one record for the month, of the kind for both, with the three lines');
v = visit('task-log', ['user=both', `get=month:${FEB}`]);
let inv = invoice(v.html);
expect(inv.some(r => /^Monthly base fee/.test(r) && / \| 1 \| /.test(r)), `the invoice has the Subject Advisor's monthly base fee: ${JSON.stringify(inv)}`);
expect(inv.some(r => /live/i.test(r) && / \| 1\.5 \| /.test(r)) && inv.some(r => /demo/i.test(r) && / \| 2 \| /.test(r)), `and the tutor's lessons and the demo reviews, each on its row: ${JSON.stringify(inv)}`);
let kind = ask('', 'sxp_log_kinds')[0].both;
same([kind.word, kind.log, kind.invoice, kind.prefix, Object.keys(kind.rates).sort()], ['Subject Advisor And Tutor', 'Subject Advisor And Tutor Task Log', 'Subject Advisor And Tutor Invoice', 'SAT', ['base', 'facilitated', 'invigilation', 'live', 'paper', 'review']], 'the log and the invoice are named for both, with the rates of both');
// the Subject Advisor's and the tutor's own logs are as before
same(asked('', [`sxp_log_cat:sa,Live lesson`, `sxp_log_cat:tutor,Tutor meeting`]).got, [null, null], 'a Subject Advisor has no tutor\'s category, and a tutor none of a Subject Advisor\'s');
// the directors' list names her once, with what she is
v = visit('task-log', ['user=staff', `get=month:${FEB}`]);
t = text(v.html);
expect((t.match(/Khanyi Mabaso/g) || []).length === 1 && /Life Sciences Subject Advisor And Tutor/.test(t), 'the list of everyone\'s months has her once, as a Subject Advisor And Tutor');

// ---------- a demo review that she submits adds its own line ----------
// The mock's applications: number 104 waits for a Life Sciences review.
M = school(X => { X.site.options.sxp_settings = { notify_email: 'admin@example.com', agreement: '' }; addMockApplications(X, { advisor: BOTH, director: STAFF }); });
begin('a demo review adds its line', M.site);
v = visit('demo-reviews', ['user=both', 'get=id:104', 'post=sxp_review:send', `post=code:${md5(`sxp_review_${BOTH}_104`)}`,
  ...[4, 5, 4, 3, 5].map((r, i) => `post=rating_${i}:${r}`), ...['Neat.', 'Clear.', 'Accurate.', 'Checked in often.', 'Ready.'].map((n, i) => `post=note_${i}:${n}`), 'post=rec:0', 'post=comment:A good candidate.']);
same(sentTo(v), '/demo-reviews/?id=104&did=reviewed', 'her review is taken');
logs = Object.keys(v.site.posts).filter(i => v.site.posts[i].type === 'sxp_task_log').map(i => ({ key: v.site.meta[i]._sxp_log_key, ...v.site.meta[i]._sxp_log }));
same([logs.length, logs[0] && logs[0].key, logs[0] && logs[0].kind, logs[0] && logs[0].lines.map(l => `${l.cat} | ${l.qty}`)], [1, `${BOTH}-${FEB}`, 'both', ['Recruitment (demo review) | 1']], 'and her task log has the line, in the log for both');

// ---------- a month that is not submitted follows the person ----------
// Palesa logged a Subject Advisor's line this month and is then made a Subject Advisor And Tutor.
begin('a month in progress follows the person', school().site);
v = visit('task-log', ['user=advisor', `get=month:${FEB}`, 'post=sxp_log:line', 'post=line:new', `post=code:${md5(`sxp_log_${ADVISOR}_${FEB}`)}`, 'post=date:2027-02-03', 'post=cat:Tutor meeting', 'post=desc:Planning']);
same(Object.values(v.site.meta).filter(m => m._sxp_log).map(m => m._sxp_log.kind), ['sa'], 'her month starts as a Subject Advisor\'s');
v = visit('x', ['user=staff', `ask=shim_user_screen_save:${ADVISOR}`, `post=role:${ROLE}`]);
v = visit('task-log', ['user=advisor', `get=month:${FEB}`]);
expect(/Sessions And Tasks/.test(text(v.html)) && /Tutor meeting/.test(text(v.html)), 'the same month now takes both kinds of line, and keeps her line');
// Sipho logged a lesson in January and one in February, as a tutor, and is given the role in February: February's
// month is for both from then on; January's stays a tutor's, with no monthly base fee.
const tutorLine = (m, day) => visit('task-log', ['user=tutor', `get=month:${m}`, 'post=sxp_log:line', 'post=line:new', `post=code:${md5(`sxp_log_${TUTOR}_${m}`)}`, `post=date:${day}`, 'post=cat:Live lesson', 'post=desc:A lesson', 'post=qty:1']);
tutorLine('2027-01', '2027-01-20');
tutorLine(FEB, '2027-02-02');
v = visit('x', ['user=staff', `ask=shim_user_screen_save:${TUTOR}`, `post=role:${ROLE}`]);
same(metaOf(v.site, TUTOR, 'sxp_both_since'), FEB, 'the month the role was given is noted');
let months = ask('', `sxp_log_read:${TUTOR},2027-01`, `sxp_log_read:${TUTOR},${FEB}`, `sxp_log_read:${TUTOR},2027-03`).map(m => m.kind);
same(months, ['tutor', 'both', 'both'], 'January stays a tutor\'s month; February and the months after are for both');
expect(!invoice(visit('task-log', ['user=tutor', 'get=month:2027-01']).html).some(r => /^Monthly base fee/.test(r)), 'January\'s invoice has no monthly base fee');
expect(invoice(visit('task-log', ['user=tutor', `get=month:${FEB}`]).html).some(r => /^Monthly base fee/.test(r)), 'February\'s has it');

// ---------- the planner ----------
begin('the planner for both groups', school().site);
const quick = (who, boxes) => visit('planner', [`user=${who}`, 'get=sheet:add', 'post=sxp_planner:save', 'post=event:new', `post=code:${md5(`sxp_planner_${{ staff: STAFF, advisor: ADVISOR, both: BOTH }[who]}_new`)}`,
  ...Object.entries(Object.assign({ title: 'x', kind: 'event', for: 'all', date: '2027-02-12', end: '', allday: '1', start: '', finish: '', place: '', link: '', desc: '', lead: '', tell: '1' }, boxes)).map(([k, w]) => `post=${k}:${w}`)]);
v = quick('staff', { title: 'For Tutors', for: 'tutors' });
expect(/^\/planner\/\?did=added/.test(sentTo(v)), `an event is added: ${sentTo(v) || text(v.html).slice(0, 200)}`);
quick('staff', { title: 'For Subject Advisors', for: 'sas' });
quick('staff', { title: 'For Administrators', for: 'admins' });
const seen = who => { const h = visit('planner', [`user=${who}`]).html; return ['For Tutors', 'For Subject Advisors', 'For Administrators'].filter(n => h.includes(n)); };
same(seen('both'), ['For Tutors', 'For Subject Advisors'], 'she sees the tutors\' events and the Subject Advisors\'');
same([seen('advisor'), seen('tutor')], [['For Subject Advisors'], ['For Tutors']], 'the Subject Advisor and the tutor each see their own');
let mail = (JSON.parse(fs.readFileSync(db, 'utf8')).mail || []).map(m => `${[].concat(m.to).join()} | ${m.subject}`);
expect(mail.filter(m => /^khanyi\.mabaso@example\.com/.test(m)).length === 2, `she is told of both events, and not of the administrators': ${JSON.stringify(mail.filter(m => /khanyi/.test(m)))}`);
v = quick('both', { title: 'Life Sciences Moderation', for: 'tutors' });
expect(/^\/planner\/\?did=added/.test(sentTo(v)), `she adds an event herself: ${sentTo(v) || text(v.html).slice(0, 200)}`);

// ---------- observations ----------
begin('observations', school().site);
let pairs = ask('', `sxp_observe_pairs:${BOTH}`)[0].map(p => `${p.name} | ${p.title}`);
same(pairs, ['Sipho Mokoena | CAPS Grade 12 Life Sciences'], 'she may observe the other tutor of her subject, and not herself');
same(ask('', `sxp_observe_may_write:${BOTH},caps-11-life-sciences`, `sxp_observe_may_write:${BOTH},caps-11-mathematics`), [true, false], 'the lessons of her subject are hers to observe; another subject\'s are not');
v = visit('observations', ['user=both']);
t = text(v.html);
expect(/Your reports to the directors on the live lessons of your subject, and the observations of your own lessons\./.test(t), 'the page says it holds both');
expect(heads(v.html).includes('Your Observations') && /No observation has been shared with you yet\./.test(t) && /Observe A Lesson/.test(t), `her own observations have their place, and she can observe a lesson: ${heads(v.html).join()}`);
v = visit('observations', ['user=advisor']);
expect(!heads(v.html).includes('Your Observations') && /Your reports to the directors on the live lessons of your subject\./.test(text(v.html)), 'the Subject Advisor\'s page is as before');

// ---------- Help ----------
begin('Help', school().site);
let q = faq(visit('help', ['user=both']).html);
same([q[0], q[1], q.includes('How do I post a class plan?'), q.includes('How do I log my work and get paid?'), q.includes('How do I add an event to the planner?'), q[q.length - 1]],
  ['How do I join a live lesson?', 'How do I review a demo video?', true, true, true, 'How do I change my details or my password?'], `her questions are both lists as one: ${JSON.stringify(q)}`);
expect(new Set(q).size === q.length && !q.includes('How do I join my live lesson?') && !q.includes('How do I log my hours and get paid?') && !q.includes('How do I log my tasks and get paid?'), `each thing is asked once: ${JSON.stringify(q)}`);
q = faq(visit('help', ['user=staff']).html);
expect(q.includes('How do I make someone a Subject Advisor and a tutor?'), 'a director is told how to give the role');
q = faq(visit('help', ['user=advisor']).html);
expect(q.includes('How do I log my tasks and get paid?') && !q.includes('How do I post a class plan?'), 'the Subject Advisor\'s questions are as before');

// ---------- the directors' list of the team ----------
begin('the team list', school().site);
let team = ask('staff', 'sxp_oversight_team')[0].map(r => `${r.name} | ${r.is} | ${r.can}`);
same(team.filter(r => /^Khanyi/.test(r)), ['Khanyi Mabaso | Subject Advisor And Tutor | Life Sciences. Tutors CAPS Grade 11 Life Sciences'], 'she is listed once, with her subject and the course she tutors');
expect(team.includes('Palesa Khumalo | Subject Advisor | Maths') && team.includes('Sipho Mokoena | Tutor | CAPS Grade 12 Life Sciences'), `the Subject Advisor and the tutor are listed as before: ${JSON.stringify(team)}`);

// ---------- choosing the role under Users ----------
// A director saves an account's screen with a role chosen; WordPress then leaves that one role on the account.
const give = (id, role, how) => visit('x', ['user=staff', `ask=shim_user_screen_save:${id}`, `post=role:${role}`], how);
const is = (id, how) => asked('', [`sxp_is_advisor:${id}`, `sxp_is_tutor:${id}`, `sxp_is_both:${id}`], how).got;
begin('a Subject Advisor is given the role', school().site);
v = give(ADVISOR, ROLE);
same([rolesOf(v.site, ADVISOR), metaOf(v.site, ADVISOR, '_tutor_instructor_status'), !!metaOf(v.site, ADVISOR, '_is_tutor_instructor'), is(ADVISOR)], [[ROLE, LMS], 'approved', true, [true, true, true]], 'she is a tutor in Tutor LMS as well, with our role first');
same(metaOf(v.site, ADVISOR, 'sxp_advisor_subjects'), ['Maths'], 'her subjects stay ticked');
v = give(ADVISOR, ROLE);
same([rolesOf(v.site, ADVISOR), is(ADVISOR)], [[ROLE, LMS], [true, true, true]], 'saving her account again changes nothing');
v = give(ADVISOR, SA);
same([rolesOf(v.site, ADVISOR), metaOf(v.site, ADVISOR, '_tutor_instructor_status'), metaOf(v.site, ADVISOR, '_is_tutor_instructor'), is(ADVISOR)], [[SA], '', '', [true, false, false]], 'given Subject Advisor again, she is only that');

begin('a tutor is given the role', school().site);
v = give(TUTOR, ROLE);
same([rolesOf(v.site, TUTOR), is(TUTOR), metaOf(v.site, TUTOR, '_tutor_instructor_course_id')], [[ROLE, LMS], [true, true, true], [String(LS12)]], 'he is a Subject Advisor as well, and keeps his course');
v = give(TUTOR, LMS);
same([rolesOf(v.site, TUTOR), is(TUTOR)], [[LMS], [false, true, false]], 'given Tutor LMS\'s role again, he is a tutor and nothing more');
v = give(TUTOR, SA);
same([rolesOf(v.site, TUTOR), is(TUTOR)], [[SA], [true, false, false]], 'a tutor changed to Subject Advisor is only a Subject Advisor');
v = give(TUTOR, ROLE);
same([rolesOf(v.site, TUTOR), is(TUTOR), ask('', `sxp_team_teaches:${TUTOR},caps-12-life-sciences`)], [[ROLE, LMS], [true, true, true], [true]], 'given the role for both, his course is his again');

begin('someone who is both is given another role', school().site);
v = give(BOTH, 'subscriber');
same([rolesOf(v.site, BOTH), is(BOTH)], [['subscriber'], [false, false, false]], 'taken off the team, neither side is left');

// Made one of Tutor LMS's instructors on its own screen while a Subject Advisor: the account has both roles, and
// saving its screen with Subject Advisor still chosen leaves it so.
M = school();
M.site.users = Object.assign(M.site.users || {}, { [ADVISOR]: { roles: [SA, LMS] } });
begin('a Subject Advisor made a tutor in Tutor LMS', M.site);
same(is(ADVISOR), [true, true, true], 'is both, whichever way they came to be');
v = give(ADVISOR, SA);
same([rolesOf(v.site, ADVISOR), is(ADVISOR)], [[SA, LMS], [true, true, true]], 'and stays both when the account is saved again');
same(ask('', `sxp_log_kind:${ADVISOR}`, `sxp_team_title:${ADVISOR}`), ['both', 'Mathematics Subject Advisor And Tutor'], 'with the task log and the title of someone who is both');

// Tutor LMS switched off when the role is given: nothing breaks, and the tutor's side comes the first time the
// person is logged in with Tutor LMS on. A tutor Tutor LMS has blocked is left blocked.
begin('the role given while Tutor LMS is off', school().site);
v = give(ADVISOR, ROLE, { lms: false });
same(rolesOf(v.site, ADVISOR), [ROLE], 'the role is kept');
v = visit('dashboard', ['user=advisor']);
same([rolesOf(v.site, ADVISOR), metaOf(v.site, ADVISOR, '_tutor_instructor_status'), is(ADVISOR)], [[ROLE, LMS], 'approved', [true, true, true]], 'her first visit with Tutor LMS on makes her a tutor there');
M = school();
M.site.users = Object.assign(M.site.users || {}, { [ADVISOR]: { roles: [ROLE] } });
M.site.usermeta[ADVISOR]._tutor_instructor_status = 'blocked';
begin('a tutor Tutor LMS has blocked', M.site);
v = visit('dashboard', ['user=advisor']);
same([rolesOf(v.site, ADVISOR), metaOf(v.site, ADVISOR, '_tutor_instructor_status'), is(ADVISOR)], [[ROLE], 'blocked', [true, false, false]], 'stays blocked: a visit does not make them a tutor again');

console.log(`both cases: ${stories} stories, ${visits} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
