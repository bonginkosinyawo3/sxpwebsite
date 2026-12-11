// What announcements do, checked with the WordPress stand-in (shim.php). No browser is needed.
// Staff post one under WP Admin, Registrations, Announcements: this plays the box on that screen, what is saved,
// what is refused and who may save; then who reads which announcement, what Home and the Announcements page
// show, the words for when one was posted, the number beside Announcements in the menu, and what never reaches
// the page (code in a title or text, a button that leads nowhere safe).
// Each story starts with its own site. Usage: node site/tests/news-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, addAnnouncement, sast, empty, LEARNER } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
const NOW = 'now=2027-02-09T14:10';   // the mock's own moment, unless a visit names another
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const clock = args.some(a => a.startsWith('now=')) ? [] : [NOW];
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', ...clock, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const code = id => crypto.createHash('md5').update('shim-nonce' + 'sxp_announcement_' + id).digest('hex');
// the announcements on a page, in order: what each shows
const posts = html => [...html.matchAll(/<article class="card post" id="a(\d+)"( hidden)?>([\s\S]*?)<\/article>/g)].map(m => ({
  id: +m[1], hidden: !!m[2],
  title: unescape((m[3].match(/<h3>([^<]*)<\/h3>/) || [])[1] || ''),
  tile: /<span class="ic team">/.test(m[3]) ? 'team' : (m[3].match(/<span class="ic" style="background:[^"]*">([^<]*)<\/span>/) || [])[1] || '?',
  important: /<span class="ann-imp"><svg[^>]*>.*?<\/svg>Important<\/span>/.test(m[3]),
  line: unescape((m[3].match(/<p class="m">([\s\S]*?)<\/p>/) || [])[1] || '').replace(/<span class="wide">([^<]*)<\/span><span class="tight">([^<]*)<\/span>/, '$1 [$2]'),
  text: [...(m[3].match(/<div class="post-text">([\s\S]*?)<\/div>/) || ['', ''])[1].matchAll(/<p>([^<]*)<\/p>/g)].map(p => unescape(p[1])),
  button: (m[3].match(/<div class="post-foot"><a class="btn btn-ghost small" ([^>]*)>([^<]*)<\/a><\/div>/) || []).slice(1, 3).join(' '),
  raw: m[3],
}));
const count = html => { const side = (html.match(/<aside class="side">[\s\S]*?<\/aside>/) || [''])[0]; const m = side.match(/Announcements<span class="count" data-ann-count aria-label="(\d+) new">(\d+)<\/span><\/a>/); return m ? (m[1] === m[2] ? +m[1] : -1) : (/Announcements<\/a>/.test(side) ? 0 : -2); };
// a save from the announcement's screen, as the browser sends the box (a box left unticked is not sent)
const fields = f => Object.entries(f).map(([k, v]) => `post=sxp_ann_${k}:${v}`);
const save = (id, f, more = ['user=staff']) => visit('x', [`cron=save_post_sxp_announcement:${id}`, `post=sxp_announcement_nonce:${code(id)}`, ...fields(f), ...more]);
const kept = (v, id) => v.site.meta[id] || {};

// ---------- the box on the announcement's screen ----------
const fresh = () => { const s = siteFromMock(); return s; };
let S = fresh();
const blank = S.next.id++;
S.site.posts[blank] = { type: 'sxp_announcement', status: 'auto-draft', title: '' };
begin('the box in WP Admin', S.site);
let v = visit('x', [`admin-page=sxp_announcement_box:${blank}`, 'user=staff']);
const options = sel => [...((v.html.match(new RegExp(`<select id="${sel}"[\\s\\S]*?</select>`)) || [''])[0]).matchAll(/<option value="([^"]*)"( selected='selected'| selected="selected"| selected)?>([^<]*)<\/option>/g)].map(m => ({ key: m[1], on: !!m[2], words: unescape(m[3]) }));
let who = options('sxp-ann-for');
expect(who.length === 1 + 6 + 22 && who[0].key === 'all' && who[0].words === 'Everyone' && who[0].on && who.filter(x => x.on).length === 1, `who it can be for: ${who.length} choices, first "${who[0] && who[0].words}", chosen ${who.filter(x => x.on).map(x => x.key)}`);
expect(who.some(x => x.key === 'set:caps-11' && x.words === 'CAPS Grade 11, every subject') && who.some(x => x.key === 'course:caps-11-mathematics' && x.words === 'CAPS Grade 11 Mathematics') && who.some(x => x.key === 'set:ieb-12') && who.findIndex(x => x.key === 'set:caps-11') < who.findIndex(x => x.key === 'course:caps-11-mathematics'), 'a grade and its courses are not among the choices, the grade first');
expect(/<textarea id="sxp-ann-text" name="sxp_ann_text" rows="8" class="large-text"><\/textarea>/.test(v.html) && /<input type="checkbox" name="sxp_ann_important" value="1">/.test(v.html) && options('sxp-ann-button').map(x => x.key + (x.on ? '*' : '')).join() === '*,course,link' && /name="sxp_ann_button_words" class="regular-text" maxlength="30" value=""/.test(v.html) && /name="sxp_ann_button_address" class="large-text" value=""/.test(v.html), 'the empty box is not as expected');
expect(new RegExp(`name="sxp_announcement_nonce" value="${code(blank)}"`).test(v.html), 'the box carries no code for its own announcement');

// ---------- saving ----------
v = save(blank, { text: 'First line.\n\n  Second <b>line</b> with <script>alert(1)</script>code.  \nThird.', for: 'course:caps-11-mathematics', important: '1', button: 'course', button_words: '', button_address: '' });
let m = kept(v, blank);
// the tags are gone and the lines are kept (WordPress also drops what stood between <script> and </script>)
expect(/^First line\.\n\n ?Second line with (alert\(1\))?code\. ?\nThird\.$/.test(m._sxp_text), `the text as saved: ${JSON.stringify(m._sxp_text)}`);
expect(!/[<>]/.test(m._sxp_text) && m._sxp_for === 'course:caps-11-mathematics' && m._sxp_important === '1' && m._sxp_button === 'course', `saved: ${JSON.stringify(m)}`);
// the box shows what was saved
v = visit('x', [`admin-page=sxp_announcement_box:${blank}`, 'user=staff']);
who = options('sxp-ann-for');
expect(who.filter(x => x.on).map(x => x.key).join() === 'course:caps-11-mathematics' && /name="sxp_ann_important" value="1" checked="checked">/.test(v.html) && options('sxp-ann-button').filter(x => x.on).map(x => x.key).join() === 'course' && /<textarea[^>]*>First line\./.test(v.html), 'the box does not show what was saved');
// a box left unticked takes Important off; Open Course without one course is no button
v = save(blank, { text: 'Hello', for: 'set:caps-11', button: 'course', button_words: '', button_address: '' });
m = kept(v, blank);
expect(m._sxp_important === '' && m._sxp_for === 'set:caps-11' && m._sxp_button === '', `a grade with Open Course: ${JSON.stringify(m)}`);
// a button of your own needs its words and an address that is safe to follow
const tries = [
  ['Read More', 'https://example.org/page?a=1&b=2', 'link', 'https://example.org/page?a=1&b=2'],
  ['Read More', '/timetable/', 'link', '/timetable/'],
  ['Read More', '  /help/  ', 'link', '/help/'],
  ['', 'https://example.org/', '', 'https://example.org/'],
  ['Read More', '', '', ''],
  ['Read More', 'javascript:alert(1)', '', ''],
  ['Read More', 'JaVaScRiPt:alert(1)', '', ''],
  ['Read More', 'data:text/html,<script>alert(1)</script>', '', ''],
  ['Read More', '//evil.example/page', '', ''],
  ['Read More', '/\\evil.example', '', ''],
  ['Read More', 'ftp://example.org/file', '', ''],
  ['Read More', 'example.org/page', '', ''],
  ['Read More', 'https://example.org/"onmouseover="alert(1)', '', ''],
];
for (const [words, address, wantKind, wantAddress] of tries) {
  v = save(blank, { text: 'Hello', for: 'all', button: 'link', button_words: words, button_address: address });
  m = kept(v, blank);
  expect(m._sxp_button === wantKind && m._sxp_button_address === wantAddress, `a button "${words}" to "${address}" is saved as "${m._sxp_button}" to "${m._sxp_button_address}"`);
}
v = save(blank, { text: 'Hello', for: 'all', button: 'link', button_words: 'A'.repeat(45), button_address: '/help/' });
expect(kept(v, blank)._sxp_button_words === 'A'.repeat(30), `long words on a button are kept as ${kept(v, blank)._sxp_button_words.length} letters`);
v = save(blank, { text: 'Hello', for: 'all', button: 'nonsense', button_words: 'Go', button_address: '/help/' });
expect(kept(v, blank)._sxp_button === '', `an unknown kind of button is saved as "${kept(v, blank)._sxp_button}"`);
// someone it cannot be for is not saved: it keeps who it was for
v = save(blank, { text: 'Hello', for: 'course:caps-11-mathematics', button: '' });
v = save(blank, { text: 'Changed', for: 'course:caps-13-magic', button: '' });
expect(kept(v, blank)._sxp_for === 'course:caps-11-mathematics' && kept(v, blank)._sxp_text === 'Changed', `a course that does not exist: for "${kept(v, blank)._sxp_for}"`);

// ---------- who may save ----------
S = fresh();
const guarded = addAnnouncement(S.site, S.next, { title: 'Guarded', text: ['As it was.'], at: sast(new Date(2027, 1, 9, 9, 0)), forWhom: 'all' });
begin('who may save', S.site);
const before = JSON.stringify(S.site.meta[guarded]);
const change = { text: 'Changed by someone else', for: 'course:caps-11-mathematics', important: '1', button: 'link', button_words: 'Go', button_address: '/help/' };
for (const [whoIs, more] of [['a learner', ['user=learner']], ['a tutor', ['user=tutor']], ['nobody logged in', []]]) {
  v = save(guarded, change, more);
  expect(JSON.stringify(kept(v, guarded)) === before, `${whoIs} changed an announcement: ${JSON.stringify(kept(v, guarded))}`);
}
v = visit('x', [`cron=save_post_sxp_announcement:${guarded}`, 'post=sxp_announcement_nonce:wrong', ...fields(change), 'user=staff']);
expect(JSON.stringify(kept(v, guarded)) === before, 'a save with the wrong code changed an announcement');
v = visit('x', [`cron=save_post_sxp_announcement:${guarded}`, `post=sxp_announcement_nonce:${code(guarded + 1)}`, ...fields(change), 'user=staff']);
expect(JSON.stringify(kept(v, guarded)) === before, "a save with another announcement's code changed this one");
v = visit('x', [`cron=save_post_sxp_announcement:${guarded}`, ...fields(change), 'user=staff']);
expect(JSON.stringify(kept(v, guarded)) === before, 'a save with no code (Quick Edit) changed what the box holds');
v = save(guarded, change);
expect(kept(v, guarded)._sxp_text === 'Changed by someone else', 'an administrator could not save');

// ---------- the mock's learner ----------
const mock = siteFromMock();
const want = mock.SXP.announcements.filter(a => a.to.includes('learner') && (!a.subject || mock.SXP.learner.subjects.includes(a.subject))).sort((a, b) => b.at - a.at);
begin("the mock's learner", mock.site);
v = visit('announcements', []);
expect(sentTo(v) === '/log-in/?redirect_to=%2Fannouncements%2F', `someone not logged in is sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
// Home: the latest two in full, with View All, and the number in the menu
v = visit('dashboard', ['user=learner']);
let p = posts(v.html);
expect(/<section class="sec" id="news" data-tour-title="Announcements" data-tour="[^"]*">\s*<div class="sec-head"><h2>Announcements<\/h2><a href="\/announcements\/">View All<\/a><\/div>\s*<div class="posts two" id="news-list">/.test(v.html), 'the Announcements part of Home');
expect(p.length === 2 && p.map(x => x.title).join('|') === want.slice(0, 2).map(a => a.title).join('|') && p.every(x => !x.hidden), `Home shows ${JSON.stringify(p.map(x => x.title))}`);
expect(JSON.stringify(p[0].text) === JSON.stringify(want[0].body) && p[0].tile === 'L' && p[0].line === 'The ScienceXperts team, today at 11:40' && !p[0].important && p[0].button === '', `the first one on Home: ${JSON.stringify([p[0].text.length, p[0].tile, p[0].line, p[0].button])}`);
expect(count(v.html) === 3, `the number beside Announcements on Home: ${count(v.html)}`);
expect(!/data-ann-count/.test((v.html.match(/<nav class="tabbar"[\s\S]*?<\/nav>/) || [''])[0]), "the phone's bar carries a number");
expect(v.html.indexOf('id="news"') > v.html.indexOf('class="next"') && v.html.indexOf('id="news"') < v.html.indexOf('<h2>My Courses</h2>'), 'Announcements is not between the next lesson and My Courses');
// the number is on every dashboard page, and looking at Home does not clear it
for (const slug of ['my-courses', 'timetable', 'live-lessons', 'help', 'dashboard']) {
  v = visit(slug, ['user=learner']);
  expect(count(v.html) === 3, `the number beside Announcements on ${slug}: ${count(v.html)}`);
}
// the Announcements page: all of them, newest first, six showing and the rest behind the button
v = visit('announcements', ['user=learner']);
p = posts(v.html);
expect(/<h1>Announcements<\/h1>/.test(v.html) && p.length === want.length && want.length === 8 && p.map(x => x.title).join('|') === want.map(a => a.title).join('|'), `the page lists ${JSON.stringify(p.map(x => x.title))}`);
expect(p.map(x => x.hidden ? 'h' : 's').join('') === 'sssssshh', `showing and hidden: ${p.map(x => x.hidden ? 'h' : 's').join('')}`);
want.forEach((a, i) => {
  const x = p[i]; if (!x) return;
  const tile = a.subject ? a.subject[0] : 'team';
  expect(JSON.stringify(x.text) === JSON.stringify(a.body) && x.tile === tile && x.important === !!a.important, `"${a.title}": text ${x.text.length} paragraphs, square ${x.tile}, important ${x.important}`);
  expect((x.button !== '') === !!a.link, `"${a.title}" button: "${x.button}"`);
});
expect(p.map(x => x.line.replace('The ScienceXperts team, ', '')).join('|') === 'today at 11:40|today at 08:15|yesterday|Sunday 7 February [Sun 7 Feb]|Friday 5 February [Fri 5 Feb]|Thursday 4 February [Thu 4 Feb]|Wednesday 3 February [Wed 3 Feb]|Monday 18 January [Mon 18 Jan]', `when each was posted: ${p.map(x => x.line.replace('The ScienceXperts team, ', '')).join('|')}`);
// Open Course leads to where the learner is in that course
const maths = (visit('my-courses', ['user=learner']).html.match(/<a class="head" href="([^"]*)"><div class="ic"[^>]*>M<\/div>/) || [])[1];
expect(maths && p[3].button === `href="${maths}" Open Course` && p[4].button === `href="${maths}" Open Course`, `Open Course leads to "${p[3].button}", the course's card to "${maths}"`);
const seventh = p[6].id;
expect(new RegExp(`<div class="ann-more"><button class="quiet" type="submit" form="ann-earlier" id="ann-more">Show Earlier Announcements</button></div>`).test(v.html) && new RegExp(`<form id="ann-earlier" method="get" action="/announcements/#a${seventh}" hidden><input type="hidden" name="earlier" value="1"></form>`).test(v.html), 'the button for the earlier ones, or the form it sends');
// opening the page is reading them: no number on the page itself, and none afterwards
expect(count(v.html) === 0, `the number on the Announcements page itself: ${count(v.html)}`);
expect(v.site.usermeta[LEARNER].sxp_announcements_seen === sast(new Date(2027, 1, 9, 14, 10)), `when the page was last opened: ${v.site.usermeta[LEARNER].sxp_announcements_seen}`);
m = (v.html.match(/<aside class="side">[\s\S]*?<\/aside>/) || [''])[0];
expect(/<a data-key="announcements" href="\/announcements\/" class="active">/.test(m) && /<a class="active" href="#more" role="button" data-more /.test(v.html), 'the menu does not mark Announcements, or the phone bar does not mark More');
expect([...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join() === 'sxp-site,sxp-dash,sxp-wp' && [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join() === 'sxp-dash,sxp-announcements', `styles and scripts: ${[...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1])}`);
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the Announcements page may be saved as a copy or listed by a search engine');
v = visit('dashboard', ['user=learner']);
expect(count(v.html) === 0 && posts(v.html).length === 2, `after the page was opened, Home shows the number ${count(v.html)}`);
// with ?earlier=1 (the button with JavaScript off) every one shows and the button is gone
v = visit('announcements', ['user=learner', 'get=earlier:1']);
p = posts(v.html);
expect(p.length === 8 && p.every(x => !x.hidden) && !/ann-more|ann-earlier/.test(v.html), `with the earlier ones asked for: ${p.filter(x => !x.hidden).length} showing`);
// a new one posted after that counts as new, and only it
const later = JSON.parse(fs.readFileSync(db, 'utf8')), nx = { id: 900 };
addAnnouncement(later, nx, { title: 'Posted later', text: ['New.'], at: sast(new Date(2027, 1, 9, 16, 0)) });
fs.writeFileSync(db, JSON.stringify(later));
v = visit('dashboard', ['user=learner', 'now=2027-02-09T16:30']);
p = posts(v.html);
expect(count(v.html) === 1 && p[0].title === 'Posted later' && p[0].tile === 'team' && p[0].line === 'The ScienceXperts team, today at 16:00', `after a new one: the number ${count(v.html)}, first "${p[0] && p[0].title}"`);

// ---------- who reads which ----------
S = siteFromMock();
Object.keys(S.site.posts).forEach(id => { if (S.site.posts[id].type === 'sxp_announcement') { delete S.site.posts[id]; delete S.site.meta[id]; } });
S.site.usermeta[LEARNER].sxp_announcements_seen = 0;
const at = (d, h, mi = 0) => sast(new Date(2027, 1, d, h, mi));
const A = (title, forWhom, more = {}) => addAnnouncement(S.site, S.next, { title, text: ['Text.'], at: at(8, 9, S.next.id % 50), forWhom, ...more });
A('For everyone', 'all');
A('For my grade', 'set:caps-11');
A('For my Mathematics', 'course:caps-11-mathematics');
A('For my Life Sciences', 'course:caps-11-life-sciences');
A('For another grade', 'set:caps-12');
A('For IEB Grade 11', 'set:ieb-11');
A('For a subject I do not take', 'course:caps-11-accounting');
A('For Mathematics in another grade', 'course:caps-12-mathematics');
A('A draft', 'all', { status: 'draft' });
A('Set for later', 'all', { status: 'future' });
A('Private', 'all', { status: 'private' });
A('In the bin', 'all', { status: 'trash' });
A('For nobody yet', '');
A('For something unknown', 'course:caps-13-magic');
begin('who reads which', S.site);
v = visit('announcements', ['user=learner', 'get=earlier:1']);
p = posts(v.html);
expect(p.map(x => x.title).sort().join('|') === ['For everyone', 'For my grade', 'For my Mathematics', 'For my Life Sciences'].sort().join('|'), `a CAPS Grade 11 learner of Mathematics and Life Sciences reads ${JSON.stringify(p.map(x => x.title))}`);
expect(p.find(x => x.title === 'For my grade').tile === 'team' && p.find(x => x.title === 'For my Mathematics').tile === 'M' && p.find(x => x.title === 'For everyone').tile === 'team', 'the squares of a grade, a course and everyone');
for (const user of ['staff', 'tutor']) {
  v = visit('announcements', [`user=${user}`, 'get=earlier:1']);
  p = posts(v.html);
  expect(p.map(x => x.title).join() === 'For everyone', `a ${user} with no courses reads ${JSON.stringify(p.map(x => x.title))}`);
}
// a learner whose enrolment is not complete reads only what is for everyone
const half = empty(), hn = { id: 200 };
addCourse(half, hn, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: [], enrolment: 'pending' });
addAnnouncement(half, hn, { title: 'For everyone', text: ['T'], at: at(8, 9) });
addAnnouncement(half, hn, { title: 'For Mathematics', text: ['T'], at: at(8, 10), forWhom: 'course:caps-11-mathematics' });
addAnnouncement(half, hn, { title: 'For the grade', text: ['T'], at: at(8, 11), forWhom: 'set:caps-11' });
begin('an enrolment that is not complete', half);
v = visit('announcements', ['user=learner']);
expect(posts(v.html).map(x => x.title).join() === 'For everyone', `reads ${JSON.stringify(posts(v.html).map(x => x.title))}`);

// ---------- nothing posted ----------
begin('no announcements');
v = visit('announcements', ['user=learner']);
expect(/<div id="ann-box">\s*<div class="card ann-none">No announcements yet\.<\/div>\s*<\/div>/.test(v.html) && !/ann-more|ann-earlier|class="posts"/.test(v.html) && count(v.html) === 0, 'the page with no announcements');
v = visit('dashboard', ['user=learner']);
expect(!/id="news"|Announcements<\/h2>/.test(v.html) && count(v.html) === 0, 'Home shows an Announcements part with nothing in it');

// ---------- when it was posted, in words ----------
const W = empty(), wn = { id: 200 };
const stamp = (y, mo, d, h, mi) => sast(new Date(y, mo - 1, d, h, mi));
[['Just now', stamp(2027, 2, 9, 14, 10)], ['This morning', stamp(2027, 2, 9, 0, 0)], ['Last night', stamp(2027, 2, 8, 23, 59)], ['Yesterday morning', stamp(2027, 2, 8, 0, 0)], ['Two days ago', stamp(2027, 2, 7, 23, 59)], ['New Year', stamp(2027, 1, 1, 8, 5)], ['Last year', stamp(2026, 12, 31, 18, 30)]]
  .forEach(([title, when]) => addAnnouncement(W, wn, { title, text: ['T'], at: when }));
begin('when it was posted', W);
v = visit('announcements', ['user=learner', 'get=earlier:1']);
const said = html => posts(html).map(x => `${x.title}: ${x.line.replace('The ScienceXperts team, ', '')}`).join('; ');
expect(said(v.html) === 'Just now: today at 14:10; This morning: today at 00:00; Last night: yesterday; Yesterday morning: yesterday; Two days ago: Sunday 7 February [Sun 7 Feb]; New Year: Friday 1 January [Fri 1 Jan]; Last year: Thursday 31 December 2026 [Thu 31 Dec 2026]', `at 14:10: ${said(v.html)}`);
// a minute before midnight and a minute after: the day turns in South Africa, whatever the server's own clock
v = visit('announcements', ['user=learner', 'get=earlier:1', 'now=2027-02-09T23:59']);
expect(/^Just now: today at 14:10; This morning: today at 00:00; Last night: yesterday;/.test(said(v.html)), `at 23:59: ${said(v.html)}`);
v = visit('announcements', ['user=learner', 'get=earlier:1', 'now=2027-02-10T00:01']);
expect(/^Just now: yesterday; This morning: yesterday; Last night: Monday 8 February \[Mon 8 Feb\];/.test(said(v.html)), `at 00:01 the next day: ${said(v.html)}`);

// ---------- the number of new ones ----------
// someone who has never opened the page: the ones posted since their account was made
const N = empty(), nn = { id: 200 };
[5, 6, 7, 8].forEach(d => addAnnouncement(N, nn, { title: `Day ${d}`, text: ['T'], at: stamp(2027, 2, d, 9, 0) }));
N.users = { [LEARNER]: { registered: '2027-02-06 10:00:00' } };   // as WordPress keeps it, in UTC: noon in South Africa
begin('the number of new ones', N);
v = visit('dashboard', ['user=learner']);
expect(count(v.html) === 2, `never opened, account made on 6 February: ${count(v.html)} new`);
const N2 = JSON.parse(JSON.stringify(N)); delete N2.users;
begin('the number of new ones, no date for the account', N2);
v = visit('dashboard', ['user=learner']);
expect(count(v.html) === 4, `never opened, no date for the account: ${count(v.html)} new`);
v = visit('announcements', ['user=learner']);
v = visit('my-courses', ['user=learner']);
expect(count(v.html) === 0, `after opening the page: ${count(v.html)} new`);
// each person has their own count
v = visit('announcements', ['user=staff']);
expect(v.site.usermeta[1] && v.site.usermeta[1].sxp_announcements_seen > 0 && v.site.usermeta[LEARNER].sxp_announcements_seen > 0, 'when the page was opened is not kept per person');

// ---------- what never reaches the page ----------
const X = siteFromMock();
Object.keys(X.site.posts).forEach(id => { if (X.site.posts[id].type === 'sxp_announcement') { delete X.site.posts[id]; delete X.site.meta[id]; } });
const bad = addAnnouncement(X.site, X.next, { title: 'Title with <script>alert(1)</script> & "quotes"', text: ['A line with <img src=x onerror=alert(1)> in it.', '<b>Bold</b> & plain'], at: at(9, 9), forWhom: 'course:caps-11-mathematics', important: true, button: 'link', words: '<i>Go</i> & see', address: 'https://example.org/a?b=1&c=2' });
const quoted = addAnnouncement(X.site, X.next, { title: 'A button whose address breaks out of its quotes', text: ['T'], at: at(9, 8, 30), button: 'link', words: 'Go', address: 'https://example.org/a?b="onmouseover="alert(1)' });
const js = addAnnouncement(X.site, X.next, { title: 'A button with code for an address', text: ['T'], at: at(9, 8), button: 'link', words: 'Go', address: 'javascript:alert(1)' });
const inside = addAnnouncement(X.site, X.next, { title: 'A button to a page of ours', text: ['T'], at: at(9, 7), button: 'link', words: 'Open The Timetable', address: '/timetable/' });
const lone = addAnnouncement(X.site, X.next, { title: 'Open Course on a course I am not in', text: ['T'], at: at(9, 6), forWhom: 'all', button: 'course' });
const bare = addAnnouncement(X.site, X.next, { title: 'A title alone', text: [], at: at(9, 5) });
begin('what never reaches the page', X.site);
v = visit('announcements', ['user=learner']);
p = posts(v.html);
let x = p.find(y => y.id === bad);
expect(!/<script>alert|<img src=x|<b>Bold|<i>Go/.test(v.html) && x.title === 'Title with <script>alert(1)</script> & "quotes"' && x.text.join('|') === 'A line with <img src=x onerror=alert(1)> in it.|<b>Bold</b> & plain', `code in a title or text: ${JSON.stringify([x.title, x.text])}`);
expect(x.button === 'href="https://example.org/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer" &lt;i&gt;Go&lt;/i&gt; &amp; see', `a button to another website: ${x.button}`);
expect(p.find(y => y.id === quoted).button === '' && !/onmouseover/.test(v.html), 'an address with quotes in it reached the page');
expect(x.important && x.tile === 'M', 'Important or the course square is missing');
expect(p.find(y => y.id === js).button === '' && !/javascript:/.test(v.html), 'an address with code in it reached the page');
expect(p.find(y => y.id === inside).button === 'href="/timetable/" Open The Timetable', `a button to a page of ours: ${p.find(y => y.id === inside).button}`);
expect(p.find(y => y.id === lone).button === '', `Open Course without a course: ${p.find(y => y.id === lone).button}`);
x = p.find(y => y.id === bare);
expect(x && x.text.length === 0 && !/post-text/.test(x.raw), 'an announcement with a title alone prints an empty text part');

// ---------- more than a page holds ----------
const M = empty(), mn = { id: 200 };
for (let i = 1; i <= 70; i++) addAnnouncement(M, mn, { title: `Number ${i}`, text: ['T'], at: stamp(2027, 1, 1, 8, 0) + i * 3600 });
begin('more than a page holds', M);
v = visit('announcements', ['user=learner']);
p = posts(v.html);
expect(p.length === 60 && p[0].title === 'Number 70' && p[59].title === 'Number 11' && p.filter(y => !y.hidden).length === 6, `70 posted: ${p.length} on the page, first "${p[0] && p[0].title}", last "${p[p.length - 1] && p[p.length - 1].title}"`);
v = visit('dashboard', ['user=learner']);
expect(posts(v.html).map(y => y.title).join() === 'Number 70,Number 69', `Home with 70 posted: ${posts(v.html).map(y => y.title)}`);

console.log(`announcement cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
