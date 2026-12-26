// What announcements do, checked with the WordPress stand-in (shim.php). No browser is needed.
// Staff post one under WP Admin, Registrations, Announcements: this plays the box on that screen, what is saved,
// what is refused and who may save, its files included; then who reads which announcement, what Home and the
// Announcements page show (the files under the text), the words for when one was posted, the number beside
// Announcements in the menu, and what never reaches the page (code in a title, text or file's name, a button that
// leads nowhere safe, a file deleted from the Media Library).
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
  // its files, as the rows of a lesson's Resources: the address, the viewer's (or null), Excel's typing, the name it gives, the short word and the name shown
  files: [...((m[3].match(/<\/div>\s*<ul class="resources">([\s\S]*?)<\/ul>\s*(?:<div class="post-foot">|$)/) || ['', ''])[1]).matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener"(?: data-file="([^"]*)"( data-edit)? data-name="([^"]*)")?><span class="ft">([^<]*)<\/span>([^<]*)<\/a><\/li>/g)]
    .map(f => ({ url: f[1], file: f[2] || null, edit: !!f[3], given: f[4] === undefined ? null : unescape(f[4]), word: f[5], name: unescape(f[6]) })),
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

// ---------- files on an announcement ----------
S = fresh();
const filed = S.next.id++;
S.site.posts[filed] = { type: 'sxp_announcement', status: 'auto-draft', title: '' };
const media = (name, file) => { const id = S.next.id++; S.site.posts[id] = { type: 'attachment', status: 'inherit', title: name, url: `/wp-content/uploads/2027/01/${file}` }; return id; };
const table = media('Phyla comparison table', 'phyla-comparison-table.xlsx');
const slides = media('Class slides', 'body-plans-class-slides.pptx');
const odd = media('Notes <script>alert(1)</script> & "more"', 'body-plans-lesson-notes.docx');
const untitled = media('  ', 'body-plans-practice-questions.pdf');
const picture = media('A diagram', 'diagram.png');
const notFile = S.next.id++;
S.site.posts[notFile] = { type: 'page', status: 'publish', title: 'A page, not a file' };
begin('files on an announcement', S.site);
v = visit('x', [`admin-page=sxp_announcement_box:${filed}`, 'user=staff']);
const lists = () => [1, 2, 3].map(n => options(`sxp-ann-file-${n}`));
let three = lists();
const library = Object.values(S.site.posts).filter(x => x.type === 'attachment').length;
expect(three.every(l => l.length === 1 + library && l[0].key === '' && l[0].words === 'No file' && l.every(x => !x.on)) && three.every(l => JSON.stringify(l) === JSON.stringify(three[0])), `the three lists: ${three.map(l => `${l.length} choices, first "${l[0] && l[0].words}"`).join('; ')}`);
expect(three[0].some(x => x.key === String(table) && x.words === 'Phyla comparison table, phyla-comparison-table.xlsx') && three[0].some(x => x.key === String(untitled) && x.words === 'body-plans-practice-questions.pdf') && !three[0].some(x => x.key === String(notFile)), 'a file is not among the choices with its title and file name, or a page is');
expect(/<tr><th scope="row"><label for="sxp-ann-file-1">Files<\/label><\/th>/.test(v.html) && [1, 2, 3].every(n => new RegExp(`<\\/select> <button type="button" class="button sxp-media-pick" data-for="sxp-ann-file-${n}" hidden>Choose From Media Library<\\/button>`).test(v.html)) && (v.html.match(/wp\.media\(\{title:"Choose A File"/g) || []).length === 1, 'the Files row, its three Choose From Media Library buttons or their one script is missing');
expect(/Up to three files from the Media Library\. Learners open them inside the dashboard\. The name they see is the file's Title in the Media Library\. Anyone who has a file's address can open it, so put nothing private here\./.test(unescape(v.html)), 'the box does not say how files work, or that anyone with the address can open them');
expect(v.html.indexOf('id="sxp-ann-file-1"') > v.html.indexOf('name="sxp_ann_important"') && v.html.indexOf('id="sxp-ann-file-3"') < v.html.indexOf('id="sxp-ann-button"'), 'Files is not between Important and Button');
// saving: the files in order, none twice; "No file", a page or a number that is no file leaves its place empty
const filesFor = (f1, f2, f3) => kept(save(filed, { text: 'With files', for: 'all', button: '', file_1: f1, file_2: f2, file_3: f3 }), filed)._sxp_files;
for (const [chosen, want] of [
  [[slides, table, slides], [slides, table]],
  [['', notFile, odd], [odd]],
  ['99999|-3|abc'.split('|'), []],
  [[`${table}abc`, `0${table}`, ` ${table} `], [table]],   // spaces around a choice are trimmed, as WordPress does
  [[untitled, odd, table], [untitled, odd, table]],
]) {
  const got = filesFor(...chosen.map(String));
  expect(JSON.stringify(got) === JSON.stringify(want), `choosing ${JSON.stringify(chosen)} saved ${JSON.stringify(got)}`);
}
v = visit('x', [`admin-page=sxp_announcement_box:${filed}`, 'user=staff']);
three = lists();
expect(three.map(l => l.filter(x => x.on).map(x => x.key).join()).join('|') === [untitled, odd, table].join('|'), `the box shows chosen: ${three.map(l => l.filter(x => x.on).map(x => x.key).join()).join('|')}`);
// someone who may not save changes no files
for (const more of [['user=learner'], ['user=tutor'], []]) {
  v = save(filed, { text: 'With files', for: 'all', button: '', file_1: String(slides), file_2: '', file_3: '' }, more);
  expect(JSON.stringify(kept(v, filed)._sxp_files) === JSON.stringify([untitled, odd, table]), `files changed by ${more.join() || 'nobody logged in'}`);
}
// posted, the page shows them as a lesson's files, between the text and the button, in order
const site = v.site;
Object.assign(site.posts[filed], { status: 'publish', title: 'With files', at: sast(new Date(2027, 1, 9, 13, 0)) });
site.meta[filed]._sxp_button = 'link'; site.meta[filed]._sxp_button_words = 'Open The Timetable'; site.meta[filed]._sxp_button_address = '/timetable/';
fs.writeFileSync(db, JSON.stringify(site));
v = visit('announcements', ['user=learner']);
let mine = posts(v.html).find(y => y.id === filed);
const U = '/wp-content/uploads/2027/01/';
expect(mine && JSON.stringify(mine.files) === JSON.stringify([
  { url: U + 'body-plans-practice-questions.pdf', file: U + 'body-plans-practice-questions.pdf', edit: false, given: 'body-plans-practice-questions.pdf', word: 'PDF', name: 'body-plans-practice-questions.pdf' },
  { url: U + 'body-plans-lesson-notes.docx', file: U + 'body-plans-lesson-notes.docx', edit: false, given: 'Notes <script>alert(1)</script> & "more"', word: 'DOC', name: 'Notes <script>alert(1)</script> & "more"' },
  { url: U + 'phyla-comparison-table.xlsx', file: U + 'phyla-comparison-table.xlsx', edit: true, given: 'Phyla comparison table', word: 'XLS', name: 'Phyla comparison table' },
]), `the files on the page: ${JSON.stringify(mine && mine.files)}`);
expect(!/<script>alert/.test(v.html) && mine && /<\/div>\n      <ul class="resources"><li>[\s\S]*<\/li><\/ul>\n      <div class="post-foot">/.test(mine.raw) && mine.button === 'href="/timetable/" Open The Timetable', 'code in a file\'s title reached the page, or the files are not between the text and the button');
// a file deleted from the Media Library since is left out; a picture opens in a new tab, not the viewer
delete site.posts[odd];
site.meta[filed]._sxp_files = [untitled, odd, picture];
fs.writeFileSync(db, JSON.stringify(site));
v = visit('dashboard', ['user=learner']);
mine = posts(v.html).find(y => y.id === filed);
expect(mine && mine.files.map(f => `${f.word} ${f.name} ${f.file}`).join('|') === `PDF body-plans-practice-questions.pdf ${U}body-plans-practice-questions.pdf|IMG A diagram null`, `on Home, with one file deleted: ${JSON.stringify(mine && mine.files)}`);
expect([...v.html.matchAll(/<script id="([^"]*)-js"/g)].some(x => x[1] === 'sxp-viewer'), 'Home has no file viewer');
// an announcement with no files prints none, and one whose saved files are not a list does not stop the page
site.meta[filed]._sxp_files = 'nonsense';
fs.writeFileSync(db, JSON.stringify(site));
v = visit('announcements', ['user=learner']);
mine = posts(v.html).find(y => y.id === filed);
expect(mine && mine.files.length === 0 && !/<ul class="resources">/.test(mine.raw), `saved files that are not a list: ${JSON.stringify(mine && mine.files)}`);
expect(!posts(v.html).filter(y => y.id !== filed && y.title !== "Before tonight's class").some(y => /<ul class="resources">/.test(y.raw)), 'an announcement with no files prints a list');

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
expect(v.html.indexOf('id="news"') > v.html.indexOf('class="next"') && v.html.indexOf('id="news"') < v.html.indexOf('<h2>My Courses'), 'Announcements is not between the next lesson and My Courses');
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
  // its files: each opens in the viewer under the name staff gave it in the Media Library
  const files = (a.files || []).map(f => `${f.t} ${f.n} ${f.src.split('/').pop()}`).join('|');
  expect(x.files.map(f => `${f.word} ${f.name} ${f.url.split('/').pop()}`).join('|') === files && x.files.every(f => f.file === f.url && f.given === f.name && !f.edit) && (files === '' || /^\/wp-content\/uploads\/2027\/01\//.test(x.files[0].url)), `"${a.title}" files: ${JSON.stringify(x.files)}`);
});
expect(p.filter(x => x.files.length).map(x => x.title).join('|') === "Before tonight's class", `the ones with files: ${p.filter(x => x.files.length).map(x => x.title)}`);
expect(p.map(x => x.line.replace('The ScienceXperts team, ', '')).join('|') === 'today at 11:40|today at 08:15|yesterday|Sunday 7 February [Sun 7 Feb]|Friday 5 February [Fri 5 Feb]|Thursday 4 February [Thu 4 Feb]|Wednesday 3 February [Wed 3 Feb]|Monday 18 January [Mon 18 Jan]', `when each was posted: ${p.map(x => x.line.replace('The ScienceXperts team, ', '')).join('|')}`);
// Open Course leads to where the learner is in that course
const maths = (visit('dashboard', ['user=learner']).html.match(/<article class="card course has-cv" style="--sub:#3f86dc">[\s\S]*?<a class="btn btn-blue" href="([^"]*)">Continue<\/a>/) || [])[1];
expect(maths && p[3].button === `href="${maths}" Open Course` && p[4].button === `href="${maths}" Open Course`, `Open Course leads to "${p[3].button}", the course's card to "${maths}"`);
const seventh = p[6].id;
expect(new RegExp(`<div class="ann-more"><button class="quiet" type="submit" form="ann-earlier" id="ann-more">Show Earlier Announcements</button></div>`).test(v.html) && new RegExp(`<form id="ann-earlier" method="get" action="/announcements/#a${seventh}" hidden><input type="hidden" name="earlier" value="1"></form>`).test(v.html), 'the button for the earlier ones, or the form it sends');
// opening the page is reading them: no number on the page itself, and none afterwards
expect(count(v.html) === 0, `the number on the Announcements page itself: ${count(v.html)}`);
expect(v.site.usermeta[LEARNER].sxp_announcements_seen === sast(new Date(2027, 1, 9, 14, 10)), `when the page was last opened: ${v.site.usermeta[LEARNER].sxp_announcements_seen}`);
m = (v.html.match(/<aside class="side">[\s\S]*?<\/aside>/) || [''])[0];
expect(/<a data-key="announcements" href="\/announcements\/" class="active">/.test(m) && /<a class="active" href="#more" role="button" data-more /.test(v.html), 'the menu does not mark Announcements, or the phone bar does not mark More');
expect([...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join() === 'sxp-site,sxp-dash,sxp-wp' && [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join() === 'sxp-dash,sxp-announcements,sxp-viewer', `styles and scripts: ${[...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1])}`);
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
  // an administrator works with every published course, so reads what its learners read (owner, 18 Dec); a tutor listed on none reads what is for everyone
  const reads = user === 'staff' ? ['For everyone', 'For my grade', 'For my Mathematics', 'For my Life Sciences'] : ['For everyone'];
  expect(p.map(x => x.title).sort().join('|') === reads.sort().join('|'), `a ${user} reads ${JSON.stringify(p.map(x => x.title))}`);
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

// ---------- an announcement by email (22 Dec, Proposed: inc/announce-mail.php) ----------
{   // a block of its own: its names do not meet the ones above
// A site with two Grade 11 courses. Thabo (21) has Mathematics and his mother (41) is linked to him; Lindiwe (601)
// has Mathematics and no parent's account; Anele (602) has Life Sciences only, with a parent (603). A tutor (31)
// enrolled in Mathematics to look around is not in the class.
const TOPIC = [{ t: 'Algebra', steps: [{ kind: 'lesson', title: 'Factorising' }] }];
function mailSite(more = 0) {
  const site = empty(), next = { id: 200 };
  const maths = addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Mathematics', topics: TOPIC });
  const life = addCourse(site, next, { curric: 'CAPS', grade: 11, subject: 'Life Sciences', topics: TOPIC, enrolled: false });
  site.users = site.users || {};
  site.usermeta = site.usermeta || {};
  const person = (id, first, email, roles = ['subscriber']) => { site.users[id] = { user_email: email, first_name: first, display_name: `${first} Test`, roles }; };
  const enrol = (who, course, status = 'completed') => { site.posts[next.id++] = { type: 'tutor_enrolled', status, title: 'Course Enrolled', author: who, parent: course }; };
  person(601, 'Lindiwe', 'lindiwe@example.com'); enrol(601, maths);
  person(602, 'Anele', 'anele@example.com'); enrol(602, life);
  person(603, 'Busi', 'busi@example.com', ['sxp_parent']); site.usermeta[603] = { sxp_parent_of: 602 };
  site.usermeta[PARENT_ID] = Object.assign(site.usermeta[PARENT_ID] || {}, { sxp_parent_of: LEARNER });
  enrol(31, maths);                                     // a tutor who enrolled: never in the class
  person(604, 'Gone', 'gone@example.com'); enrol(604, maths, 'cancel');   // an enrolment that has ended
  for (let i = 0; i < more; i++) { person(700 + i, `Extra${i}`, `extra${i}@example.com`); enrol(700 + i, maths); }
  return { site, next, maths, life };
}
const PARENT_ID = 41;
const ann = (MX, o = {}) => addAnnouncement(MX.site, MX.next, Object.assign({ title: 'Lesson moved to 18:00', text: ['Tonight we start an hour later.', 'Bring your calculator.'], at: stamp(2027, 2, 9, 14, 0), forWhom: 'course:caps-11-mathematics', to: 'both' }, o));
const jobs = (v, id) => (v.site.cron || []).filter(j => j.hook === 'sxp_announce_mail_run' && JSON.stringify(j.args) === JSON.stringify([id]));
const mails = v => (v.site.mail || []).map(m => ({ to: [].concat(m.to).join(), subject: m.subject, text: m.message }));
const runMail = id => visit('x', [`cron=sxp_announce_mail_run:${id}`]);
const emailBox = id => { const h = visit('x', [`admin-page=sxp_announcement_box:${id}`, 'user=staff']).html; const m = h.match(/<tr><th scope="row">Email<\/th><td><label><input type="checkbox" name="sxp_ann_email" value="1"( checked="checked")?( disabled)?> Also send it by email<\/label><p class="description">([^<]*)<\/p><\/td><\/tr>/); return m ? { on: !!m[1], off: !!m[2], line: unescape(m[3]) } : null; };
const SAVE = { text: 'Tonight we start an hour later.\nBring your calculator.', for: 'course:caps-11-mathematics', to: 'both' };
const TICK_LINE = 'With the tick on, it is also emailed once to the people it is for, each in an email of their own, five minutes after it is posted. A later change is not sent again. Files are not attached: the email says they are on the dashboard.';

let MX = mailSite();
const newOne = MX.next.id++;
MX.site.posts[newOne] = { type: 'sxp_announcement', status: 'auto-draft', title: '' };
const oldOne = ann(MX, { title: 'Posted before the tick existed' });
begin('the Email tick on the screen', MX.site);
expect(JSON.stringify(emailBox(newOne)) === JSON.stringify({ on: true, off: false, line: TICK_LINE }), `a new announcement's tick: ${JSON.stringify(emailBox(newOne))}`);
expect(JSON.stringify(emailBox(oldOne)) === JSON.stringify({ on: false, off: false, line: TICK_LINE }), `one posted before the tick existed: ${JSON.stringify(emailBox(oldOne))}`);
v = runMail(oldOne);
expect(mails(v).length === 0 && !kept(v, oldOne)._sxp_email_done, `one without the tick is never emailed: ${mails(v).length}`);
v = visit('x', [`cron=publish_sxp_announcement:${oldOne}`]);
expect(jobs(v, oldOne).length === 0, 'one without the tick is not booked when it goes live');

MX = mailSite();
let aid = ann(MX, { button: 'link', words: 'Open Timetable', address: '/timetable/', files: [{ name: 'Worksheet', file: 'worksheet.pdf' }] });
begin('an announcement is emailed once, to each person on their own', MX.site);
v = save(aid, { ...SAVE, button: 'link', button_words: 'Open Timetable', button_address: '/timetable/', email: 1, file_1: Object.keys(MX.site.posts).find(i => MX.site.posts[i].type === 'attachment') });
expect(kept(v, aid)._sxp_email === '1' && jobs(v, aid).length === 1 && jobs(v, aid)[0].in >= 295 && jobs(v, aid)[0].in <= 300 && mails(v).length === 0, `posted with the tick: booked five minutes on, nothing sent yet (${JSON.stringify(jobs(v, aid))}, ${mails(v).length} emails)`);
v = save(aid, { ...SAVE, email: 1, button: 'link', button_words: 'Open Timetable', button_address: '/timetable/', file_1: Object.keys(MX.site.posts).find(i => MX.site.posts[i].type === 'attachment') });
expect(jobs(v, aid).length === 1, `saved again before it leaves: still booked once (${jobs(v, aid).length})`);
expect((emailBox(aid) || {}).line === 'It leaves by email a few minutes after it was posted. Until then you can still change it, or take the tick off and press Update.' && emailBox(aid).on && !emailBox(aid).off, `the screen while it waits: ${JSON.stringify(emailBox(aid))}`);
v = runMail(aid);
let got = mails(v);
expect(got.map(m => m.to).sort().join() === 'lindiwe@example.com,nomsa@example.com,thabo@example.com', `who was emailed: ${got.map(m => m.to)}`);
expect(got.every(m => m.subject === 'Announcement: Lesson moved to 18:00'), `the subject: ${got.map(m => m.subject)}`);
const toThabo = (got.find(m => m.to === 'thabo@example.com') || { text: '' }).text;
expect(toThabo === ['Hello Thabo,', '', 'There is a new announcement on your ScienceXperts dashboard.', '', 'Lesson moved to 18:00', '', 'Tonight we start an hour later.', '', 'Bring your calculator.', '', 'Open Timetable: /timetable/', '', 'It has a file, which you can open on your dashboard.', '', 'Read it on your dashboard: /announcements/', '', toThabo.split('\n').slice(-3)[0], '', 'ScienceXperts eTutoring'].join('\n') && /^If you have a question, WhatsApp us on \+?[\d ]+\.$/.test(toThabo.split('\n').slice(-3)[0]), `the email to the learner:\n${toThabo}`);
expect(/^Hello Nomsa,/.test((got.find(m => m.to === 'nomsa@example.com') || { text: '' }).text), 'the parent is greeted by her own name');
expect(got.every(m => !/worksheet\.pdf|wp-content\/uploads/.test(m.text)), 'no file and no file address in an email');
expect(kept(v, aid)._sxp_email_done > 0 && [...kept(v, aid)._sxp_emailed].sort().join() === '21,41,601', `kept on the announcement: ${JSON.stringify(kept(v, aid)._sxp_emailed)}, done ${kept(v, aid)._sxp_email_done}`);
v = runMail(aid);
expect(mails(v).length === 3, `the run again sends nothing more: ${mails(v).length}`);
v = save(aid, { ...SAVE, text: 'Changed afterwards.', email: 1 });
const after = jobs(v, aid).length;
v = runMail(aid);
expect(mails(v).length === 3 && after === 1 && kept(v, aid)._sxp_email === '1', `a later change is not sent again: ${mails(v).length} emails, ${after} booked`);
v = save(aid, { ...SAVE, text: 'Changed afterwards.' });
expect(kept(v, aid)._sxp_email === '1', 'once it has gone, the tick stays as it was (a greyed box is not sent by the browser)');
expect(JSON.stringify(emailBox(aid)) === JSON.stringify({ on: true, off: true, line: 'Sent by email to 3 people, the last on Tuesday 9 February 2027 at 14:10. It is not sent again.' }), `the screen afterwards: ${JSON.stringify(emailBox(aid))}`);

// ----- who gets it -----
const who = (o, f = {}) => { const Y = mailSite(); const id = ann(Y, o); db = path.join(out, `site-who-${++whoN}.json`); fs.writeFileSync(db, JSON.stringify(Y.site)); save(id, { ...SAVE, for: o.forWhom || SAVE.for, to: o.to || 'both', email: 1, ...f }); return mails(runMail(id)).map(m => m.to).sort().join(); };
let whoN = 0;
story = 'who an announcement is emailed to'; stories++;
expect(who({ to: 'learners' }) === 'lindiwe@example.com,thabo@example.com', 'Learners only: the two learners of the course');
expect(who({ to: 'parents' }) === 'nomsa@example.com', 'Parents only: the one parent with an account');
expect(who({ forWhom: 'course:caps-11-life-sciences' }) === 'anele@example.com,busi@example.com', 'the other course: its learner and her parent');
expect(who({ forWhom: 'set:caps-11' }) === 'anele@example.com,busi@example.com,lindiwe@example.com,nomsa@example.com,thabo@example.com', 'the grade: both courses, nobody twice');
expect(who({ forWhom: 'all' }) === 'anele@example.com,busi@example.com,lindiwe@example.com,nomsa@example.com,thabo@example.com', 'everyone: every learner with a course, and their parents');
expect(who({ forWhom: 'set:caps-12' }) === '', 'a grade with no course made: nobody');

MX = mailSite();
aid = ann(MX, { status: 'draft' });
const off = ann(MX);
const later = ann(MX, { status: 'future' });
begin('a draft, a tick taken off, and one set to post later', MX.site);
v = save(aid, { ...SAVE, email: 1 });
expect(jobs(v, aid).length === 0 && kept(v, aid)._sxp_email === '1', 'a draft keeps the tick and is not booked');
expect(mails(runMail(aid)).length === 0, 'a draft is never emailed, even if the run is asked for');
v = save(off, { ...SAVE, email: 1 });
v = save(off, { ...SAVE });
expect(kept(v, off)._sxp_email === '' && mails(runMail(off)).length === 0 && !kept(runMail(off), off)._sxp_email_done, 'the tick taken off before it leaves: nothing is sent, and it is not marked as sent');
v = save(off, { ...SAVE, email: 1 });
expect(mails(runMail(off)).length === 3, 'ticked again: it goes');
v = save(later, { ...SAVE, email: 1 });
expect(jobs(v, later).length === 0 && mails(runMail(later)).length === 3 - 3 + mails(v).length, 'one set to post later is not booked while it waits');
MX.site = v.site; MX.site.posts[later].status = 'publish'; fs.writeFileSync(db, JSON.stringify(MX.site));
v = visit('x', [`cron=publish_sxp_announcement:${later}`]);
expect(jobs(v, later).length === 1, `when it goes live it is booked (${jobs(v, later).length})`);
const before = mails(v).length;
expect(mails(runMail(later)).length === before + 3, 'and then it is emailed');

MX = mailSite(30);
aid = ann(MX, { to: 'learners' });
begin('a large class leaves in batches', MX.site);
save(aid, { ...SAVE, to: 'learners', email: 1 });
v = runMail(aid);
expect(mails(v).length === 25 && jobs(v, aid).length === 2 && jobs(v, aid)[1].in >= 175 && jobs(v, aid)[1].in <= 180 && !kept(v, aid)._sxp_email_done, `the first batch: ${mails(v).length} emails, ${jobs(v, aid).length} booked, done ${kept(v, aid)._sxp_email_done}`);
expect((emailBox(aid) || {}).line === 'Being sent by email, a few at a time: 25 people so far.', `the screen between two batches: ${JSON.stringify(emailBox(aid))}`);
v = runMail(aid);
expect(mails(v).length === 32 && new Set(mails(v).map(m => m.to)).size === 32 && kept(v, aid)._sxp_email_done > 0, `the second batch finishes it: ${mails(v).length} emails to ${new Set(mails(v).map(m => m.to)).size} people`);
expect((emailBox(aid) || {}).line === 'Sent by email to 32 people, the last on Tuesday 9 February 2027 at 14:10. It is not sent again.', `the screen at the end: ${JSON.stringify(emailBox(aid))}`);

MX = mailSite();
aid = ann(MX, { forWhom: 'course:caps-11-physical-sciences' });
begin('nobody to email', MX.site);
save(aid, { ...SAVE, for: 'course:caps-11-physical-sciences', email: 1 });
v = runMail(aid);
expect(mails(v).length === 0 && kept(v, aid)._sxp_email_done > 0 && (emailBox(aid) || {}).line === 'Nobody was emailed on Tuesday 9 February 2027 at 14:10: no learner had these classes yet. It is not sent again.', `a course with no learners: ${JSON.stringify(emailBox(aid))}`);

}

console.log(`announcement cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
