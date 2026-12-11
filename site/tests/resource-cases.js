// What Resources does, checked with the WordPress stand-in (shim.php). No browser is needed.
// Staff add a resource under WP Admin, Registrations, Resources: this plays the box on that screen, what is saved,
// what is refused and who may save; then what a learner's Resources page shows: their own courses only, the groups
// in order with their files, what is left out (a draft, a file gone from the Media Library, another course's files),
// the order within a group, the group asked open by ?subject=, the lines for no files and no courses, the short word
// for each kind of file, and what never reaches the page (code in a name).
// Each story starts with its own site. Usage: node site/tests/resource-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, addResource, addMockResources, sast, empty } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site = empty()) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
const NOW = 'now=2027-02-09T14:10';
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', NOW, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const unescape = s => s.replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const code = id => crypto.createHash('md5').update('shim-nonce' + 'sxp_resource_' + id).digest('hex');
// A file's link: a PDF, Word, PowerPoint or Excel file opens in the file viewer (data-file, its own address, and its
// name); an Excel file can be typed in there (data-edit); any other file is only a link to a new tab
function opensRight(m) {
  const ext = (m[1].split('?')[0].match(/\.([a-z0-9]+)$/i) || [])[1] || '';
  if (!['pdf', 'docx', 'pptx', 'xlsx'].includes(ext.toLowerCase())) return !m[2];
  return m[2] === m[1] && unescape(m[4] || '') === unescape(m[6]) && !!m[3] === (ext.toLowerCase() === 'xlsx');
}
// the page: each course's card with its groups and files ('PDF November 2025 Paper 1 /wp-content/…'), or its line
function page(html) {
  const box = (html.match(/<div id="res-box">([\s\S]*?)<\/div>\s*<p class="res-note" id="res-note">([\s\S]*?)<\/p>/) || []);
  if (!box[1]) return null;
  const sections = [...box[1].matchAll(/<section class="sec res-sec">([\s\S]*?)<\/section>/g)].map(s => {
    const head = s[1].match(/^<div class="res-head"><span class="ic" style="background:([^"]*)" aria-hidden="true">([^<]*)<\/span><h2>([^<]*)<\/h2><\/div>/);
    const groups = [...s[1].matchAll(/<details class="fold"( open)?><summary><span>([^<]*)<\/span><small>([^<]*)<\/small><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"\/><\/svg><\/summary><ul class="resources">([\s\S]*?)<\/ul><\/details>/g)].map(g => ({
      open: !!g[1], name: g[2], count: g[3],
      files: [...g[4].matchAll(/<li><a href="([^"]*)" target="_blank" rel="noopener"(?: data-file="([^"]*)"( data-edit)? data-name="([^"]*)")?><span class="ft">([^<]*)<\/span>([^<]*)<\/a><\/li>/g)].map(f => `${f[5]} ${unescape(f[6])} ${unescape(f[1])}${opensRight(f) ? '' : ' (opens wrongly)'}`),
      rows: (g[4].match(/<li>/g) || []).length,
    }));
    return { grad: head ? head[1] : '', letter: head ? head[2] : '', title: head ? unescape(head[3]) : '', none: /<div class="card ann-none">No resources yet\.<\/div>/.test(s[1]), card: /<div class="card res-card">/.test(s[1]), groups };
  });
  return { sections, note: box[2] };
}
const NOTE = 'Looking for a file from a lesson? It is on the lesson\'s page in <a href="/my-courses/">My Courses</a>.';
const names = p => p.sections.map(s => `${s.title}: ${s.none ? 'none' : s.groups.map(g => `${g.name} (${g.count})${g.open ? ' open' : ''}`).join(', ')}`).join(' | ');
// a save from the resource's screen, as the browser sends the box
const fields = f => Object.entries(f).map(([k, v]) => `post=sxp_res_${k}:${v}`);
const save = (id, f, more = ['user=staff']) => visit('x', [`cron=save_post_sxp_resource:${id}`, `post=sxp_resource_nonce:${code(id)}`, ...fields(f), ...more]);
const kept = (v, id) => v.site.meta[id] || {};
const media = (site, next, title, file, at = 0) => { const id = next.id++; site.posts[id] = { type: 'attachment', status: 'inherit', title, url: `/wp-content/uploads/2027/01/${file}`, at }; return id; };

// ---------- the box on the resource's screen ----------
let S = siteFromMock();
const paper = media(S.site, S.next, 'November 2025 Paper 1', 'nov-2025-p1.pdf', sast(new Date(2027, 0, 20, 9, 0)));
const notes = media(S.site, S.next, '', 'notes.docx', sast(new Date(2027, 0, 21, 9, 0)));
const blank = S.next.id++;
S.site.posts[blank] = { type: 'sxp_resource', status: 'auto-draft', title: '' };
begin('the box in WP Admin', S.site);
let v = visit('x', [`admin-page=sxp_resource_box:${blank}`, 'user=staff']);
const options = sel => [...((v.html.match(new RegExp(`<select id="${sel}"[\\s\\S]*?</select>`)) || [''])[0]).matchAll(/<option value="([^"]*)"( selected='selected'| selected="selected"| selected)?>([^<]*)<\/option>/g)].map(m => ({ key: m[1], on: !!m[2], words: unescape(m[3]) }));
let course = options('sxp-res-course'), group = options('sxp-res-group'), file = options('sxp-res-file');
expect(course.length === 23 && course[0].key === '' && course[0].words === 'Choose a course' && course.filter(x => x.on).length === 0, `the courses: ${course.length} choices, first "${course[0] && course[0].words}", chosen ${course.filter(x => x.on).map(x => x.key)}`);
expect(course.some(x => x.key === 'caps-11-mathematics' && x.words === 'CAPS Grade 11 Mathematics') && course.some(x => x.key === 'ieb-12-physical-sciences' && x.words === 'IEB Grade 12 Physical Sciences'), 'a course is not among the choices with its name');
expect(group.map(x => `${x.key}=${x.words}`).join('|') === '=Choose a group|papers=Past Papers|worksheets=Worksheets|notes=Notes And Guides' && group.every(x => !x.on), `the groups: ${JSON.stringify(group)}`);
// the Media Library's files, the newest first, each with its name and its file's name
expect(file[0].key === '' && file[0].words === 'Choose a file' && file[1].key === String(notes) && file[1].words === 'notes.docx' && file[2].key === String(paper) && file[2].words === 'November 2025 Paper 1, nov-2025-p1.pdf', `the files to choose from start: ${JSON.stringify(file.slice(0, 3))}`);
expect(file.length === 1 + Object.values(S.site.posts).filter(p => p.type === 'attachment').length && file.every(x => !x.on), `the files to choose from: ${file.length}`);
expect(new RegExp(`name="sxp_resource_nonce" value="${code(blank)}"`).test(v.html), 'the box carries no code for its own resource');
expect(/<\/select> <button type="button" class="button sxp-media-pick" data-for="sxp-res-file" hidden>Choose From Media Library<\/button>/.test(v.html) && /wp\.media\(\{title:"Choose A File"/.test(v.html), 'Choose From Media Library is not there, or shows before its script runs');
expect(/so put nothing private here/.test(v.html) && /give it a number in the Order box \(lower numbers show first\)/.test(v.html), 'the box does not say that files can be opened by anyone with the address, or how the order works');

// ---------- saving ----------
v = save(blank, { course: 'caps-11-mathematics', group: 'papers', file: String(paper) });
let m = kept(v, blank);
expect(m._sxp_course === 'caps-11-mathematics' && m._sxp_group === 'papers' && m._sxp_file === paper, `saved: ${JSON.stringify(m)}`);
v = visit('x', [`admin-page=sxp_resource_box:${blank}`, 'user=staff']);
course = options('sxp-res-course'); group = options('sxp-res-group'); file = options('sxp-res-file');
expect(course.filter(x => x.on).map(x => x.key).join() === 'caps-11-mathematics' && group.filter(x => x.on).map(x => x.key).join() === 'papers' && file.filter(x => x.on).map(x => x.key).join() === String(paper), 'the box does not show what was saved');
// a choice that cannot be is not saved: the resource keeps what it had
const lesson = Number(Object.keys(S.site.posts).find(id => S.site.posts[id].type === 'lesson'));
for (const [what, f] of [
  ['a course that does not exist', { course: 'caps-13-magic', group: 'worksheets', file: String(notes) }],
  ['no course', { course: '', group: 'worksheets', file: String(notes) }],
]) {
  v = save(blank, f); m = kept(v, blank);
  expect(m._sxp_course === 'caps-11-mathematics' && m._sxp_group === 'worksheets' && m._sxp_file === notes, `${what}: ${JSON.stringify(m)}`);
  v = save(blank, { course: 'caps-11-mathematics', group: 'papers', file: String(paper) });
}
for (const [what, bad] of [['a group that does not exist', 'videos'], ['no group', ''], ['a group written differently', 'Papers']]) {
  v = save(blank, { course: 'ieb-12-physical-sciences', group: bad, file: String(paper) }); m = kept(v, blank);
  expect(m._sxp_course === 'ieb-12-physical-sciences' && m._sxp_group === 'papers', `${what}: ${JSON.stringify(m)}`);
}
for (const [what, bad] of [['a lesson, not a file', String(lesson)], ['the resource itself', String(blank)], ['a number with no record', '99999'], ['nothing', ''], ['a number with words', `${notes}abc`], ['nought', '0'], ['a minus number', `-${notes}`], ['a number with a point', `${notes}.0`]]) {
  v = save(blank, { course: 'caps-11-mathematics', group: 'notes', file: bad }); m = kept(v, blank);
  expect(m._sxp_file === paper && m._sxp_group === 'notes', `${what} as the file: ${JSON.stringify(m)}`);
}

// a long Media Library: the newest 300 to choose from, and the chosen file always among them, however old
S = siteFromMock();
const oldest = media(S.site, S.next, 'Oldest', 'oldest.pdf', sast(new Date(2026, 0, 1, 9, 0)));
for (let i = 0; i < 320; i++) media(S.site, S.next, `File ${i}`, `f${i}.pdf`, sast(new Date(2027, 0, 1, 9, 0)) + i * 60);
const chose = addResource(S.site, S.next, { course: 'caps-11-mathematics', group: 'papers', name: 'Old one', media: oldest });
begin('a long Media Library', S.site);
v = visit('x', [`admin-page=sxp_resource_box:${chose}`, 'user=staff']);
file = options('sxp-res-file');
expect(file.length === 302 && file[1].key === String(oldest) && file[1].on && file[2].words === 'File 319, f319.pdf' && file[301].words === 'File 20, f20.pdf', `a long Media Library: ${file.length} choices, then ${JSON.stringify(file.slice(1, 3))}, last ${JSON.stringify(file[file.length - 1])}`);

// ---------- who may save ----------
S = siteFromMock();
const keptFile = media(S.site, S.next, 'Kept', 'kept.pdf');
const otherFile = media(S.site, S.next, 'Other', 'other.pdf');
const guarded = addResource(S.site, S.next, { course: 'caps-11-mathematics', group: 'papers', name: 'Guarded', media: keptFile });
begin('who may save', S.site);
const before = JSON.stringify(S.site.meta[guarded]);
const change = { course: 'caps-11-life-sciences', group: 'notes', file: String(otherFile) };
for (const [whoIs, more] of [['a learner', ['user=learner']], ['a tutor', ['user=tutor']], ['nobody logged in', []]]) {
  v = save(guarded, change, more);
  expect(JSON.stringify(kept(v, guarded)) === before, `${whoIs} changed a resource: ${JSON.stringify(kept(v, guarded))}`);
}
v = visit('x', [`cron=save_post_sxp_resource:${guarded}`, 'post=sxp_resource_nonce:wrong', ...fields(change), 'user=staff']);
expect(JSON.stringify(kept(v, guarded)) === before, 'a save with the wrong code changed a resource');
v = visit('x', [`cron=save_post_sxp_resource:${guarded}`, `post=sxp_resource_nonce:${code(guarded + 1)}`, ...fields(change), 'user=staff']);
expect(JSON.stringify(kept(v, guarded)) === before, "a save with another resource's code changed this one");
v = visit('x', [`cron=save_post_sxp_resource:${guarded}`, ...fields(change), 'user=staff']);
expect(JSON.stringify(kept(v, guarded)) === before, 'a save with no code (Quick Edit) changed what the box holds');
v = save(guarded, change);
expect(JSON.stringify(kept(v, guarded)) === JSON.stringify({ _sxp_course: 'caps-11-life-sciences', _sxp_group: 'notes', _sxp_file: otherFile }), `an administrator could not save: ${JSON.stringify(kept(v, guarded))}`);

// ---------- the mock's learner ----------
S = siteFromMock(); addMockResources(S);
begin("the mock's learner", S.site);
v = visit('resources', []);
expect(sentTo(v) === '/log-in/?redirect_to=%2Fresources%2F', `someone not logged in is sent to "${sentTo(v) || v.html.slice(0, 60)}"`);
v = visit('resources', ['user=learner']);
let p = page(v.html);
const L = S.SXP.learner;
expect(p && p.sections.length === L.subjects.length && p.note === NOTE, `the page: ${p ? p.sections.length : 'not found'} courses, note "${p && p.note}"`);
L.subjects.forEach((s, i) => {
  const want = S.SXP.resources[s];
  const got = p.sections[i];
  expect(got.title === `${L.curric} Grade ${L.grade} ${s}` && got.letter === S.SXP.courses[s].short && got.grad === S.SXP.courses[s].grad && got.card && !got.none, `${s}: the card's head "${got.title}" ${got.letter} ${got.grad}`);
  expect(got.groups.map(g => `${g.name} ${g.count}`).join('|') === want.map(g => `${g.g} ${g.files.length} ${g.files.length === 1 ? 'file' : 'files'}`).join('|') && got.groups.every(g => !g.open), `${s}: the groups ${JSON.stringify(got.groups.map(g => [g.name, g.count, g.open]))}`);
  want.forEach((g, k) => {
    const rows = got.groups[k] ? got.groups[k].files : [];
    expect(rows.length === g.files.length && got.groups[k].rows === g.files.length && rows.every((r, n) => r.startsWith(`${g.files[n].t} ${g.files[n].n} /wp-content/uploads/2027/01/`)), `${s}, ${g.g}: the files ${JSON.stringify(rows)}`);
  });
});
// the menu: Resources is the open page, and on a phone More is
const side = (v.html.match(/<aside class="side">[\s\S]*?<\/aside>/) || [''])[0];
expect(/<a data-key="resources" href="\/resources\/" class="active"[^>]*>/.test(side) && !/aria-disabled/.test(side.replace(/<div class="acct-menu"[\s\S]*?<\/div>/, '')), 'the side menu does not mark Resources as the open page, or something in it is switched off');
expect(/<a class="active" href="#more" role="button" data-more /.test(v.html), "the phone's bar does not mark More while Resources is open");
expect(/<h1>Resources<\/h1>/.test(v.html), 'the heading of the page');
expect([...v.html.matchAll(/<link rel="stylesheet" id="([^"]*)-css"/g)].map(x => x[1]).join() === 'sxp-site,sxp-dash,sxp-wp' && [...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1]).join() === 'sxp-dash,sxp-viewer', `the styles and scripts of the page (the file viewer after dash.js): ${[...v.html.matchAll(/<script id="([^"]*)-js"/g)].map(x => x[1])}`);
expect(/not to be saved as a copy/.test(v.log) && /<meta name="robots" content="noindex, noarchive">/.test(v.html), 'the page may be saved as a copy or listed by a search engine');
// ?subject= opens that course's first group, as the mock's resources.html?subject=Mathematics does
for (const [asked, want] of [['Mathematics', `${L.curric} Grade ${L.grade} Mathematics: Past Papers (6 files) open, Worksheets (4 files), Notes And Guides (3 files)`], ['Life Sciences', 'Life Sciences: Past Papers (4 files) open,'], ['mathematics', null], ['Physical Sciences', null], ['<script>', null]]) {
  v = visit('resources', ['user=learner', `get=subject:${asked}`]);
  p = page(v.html);
  const open = p.sections.flatMap(s => s.groups.filter(g => g.open).map(g => `${s.title} ${g.name}`));
  expect(want ? names(p).includes(want) && open.length === 1 : open.length === 0, `?subject=${asked} opens ${JSON.stringify(open)}`);
}
v = visit('resources', ['user=learner', 'get=subject[]:Mathematics']);
expect(page(v.html) && page(v.html).sections.every(s => s.groups.every(g => !g.open)), 'a list given as ?subject[]= opened a group');
// Help now has the question about Resources
v = visit('help', ['user=learner']);
expect(/<summary><span>Where are the past papers and worksheets\?<\/span>/.test(v.html), 'Help does not ask where the past papers are');

// ---------- what a learner does not see ----------
S = siteFromMock();
const mine = 'caps-11-mathematics';
const add = (name, more = {}) => addResource(S.site, S.next, Object.assign({ course: mine, group: 'papers', name, file: `${name.toLowerCase().replace(/\W+/g, '-')}.pdf`, at: sast(new Date(2027, 0, 10, 9, S.next.id % 60)) }, more));
add('Shown');
add('Draft', { status: 'draft' });
add('Later', { status: 'future' });
add('Private', { status: 'private' });
add('Waiting', { status: 'pending' });
add('Binned', { status: 'trash' });
add('For Grade 12', { course: 'caps-12-mathematics' });
add('For IEB', { course: 'ieb-11-mathematics' });
add('For Physical Sciences', { course: 'caps-11-physical-sciences' });
add('No course', { course: '' });
add('Unknown course', { course: 'caps-11-magic' });
add('No group', { group: '' });
add('Unknown group', { group: 'videos' });
add('No file', { file: null });
const gone = add('File deleted'); delete S.site.posts[S.site.meta[gone]._sxp_file];
add('Not a file', { file: null, media: Object.keys(S.ids).length ? Number(Object.keys(S.site.posts).find(id => S.site.posts[id].type === 'lesson')) : 0 });
// a course the learner is not enrolled in, and one that is not published, each with files
addCourse(S.site, S.next, { curric: 'CAPS', grade: 11, subject: 'Physical Sciences', topics: [], enrolled: false });
addCourse(S.site, S.next, { curric: 'CAPS', grade: 11, subject: 'Accounting', topics: [], status: 'draft' });
add('For a draft course', { course: 'caps-11-accounting' });
begin('what a learner does not see', S.site);
v = visit('resources', ['user=learner']);
p = page(v.html);
expect(names(p) === `${L.curric} Grade ${L.grade} Mathematics: Past Papers (1 file) | ${L.curric} Grade ${L.grade} Life Sciences: none`, `the page holds ${names(p)}`);
expect(p.sections[0].groups[0].files.join() === 'PDF Shown /wp-content/uploads/2027/01/shown.pdf', `the one file: ${p.sections[0].groups[0].files}`);
expect(!/Draft|Later|Private|Waiting|Binned|For Grade 12|For IEB|For Physical|No course|Unknown|No group|No file|File deleted|Not a file|draft course/.test(v.html), 'something that should be left out is on the page');

// ---------- the order, the groups and the lines ----------
S = siteFromMock();
const at = (d, h, mi = 0) => sast(new Date(2027, 0, d, h, mi));
// added out of order: the groups still show in their own order, and within a group the Order box comes first, then the time added
addResource(S.site, S.next, { course: mine, group: 'notes', name: 'Study plan', file: 'plan.pdf', at: at(5, 9) });
addResource(S.site, S.next, { course: mine, group: 'papers', name: 'June 2025 Paper 1', file: 'j1.pdf', at: at(6, 9) });
addResource(S.site, S.next, { course: mine, group: 'papers', name: 'November 2025 Paper 1', file: 'n1.pdf', at: at(7, 9), order: -1 });
addResource(S.site, S.next, { course: mine, group: 'papers', name: 'June 2025 Paper 2', file: 'j2.pdf', at: at(6, 10) });
addResource(S.site, S.next, { course: mine, group: 'papers', name: 'Old paper', file: 'old.pdf', at: at(1, 9), order: 5 });
addResource(S.site, S.next, { course: mine, group: 'papers', name: 'Same moment, added first', file: 's1.pdf', at: at(8, 9) });
addResource(S.site, S.next, { course: mine, group: 'papers', name: 'Same moment, added second', file: 's2.pdf', at: at(8, 9) });
begin('the order and the groups', S.site);
v = visit('resources', ['user=learner']);
p = page(v.html);
expect(names(p) === `${L.curric} Grade ${L.grade} Mathematics: Past Papers (6 files), Notes And Guides (1 file) | ${L.curric} Grade ${L.grade} Life Sciences: none`, `the groups: ${names(p)}`);
expect(p.sections[0].groups[0].files.map(f => f.split(' /')[0].slice(4)).join('|') === 'November 2025 Paper 1|June 2025 Paper 1|June 2025 Paper 2|Same moment, added first|Same moment, added second|Old paper', `the order in Past Papers: ${p.sections[0].groups[0].files.map(f => f.split(' /')[0].slice(4))}`);
// a course with no files yet has the mock's line in place of its card
expect(p.sections[1].none && !p.sections[1].card && p.sections[1].groups.length === 0 && p.sections[1].title === `${L.curric} Grade ${L.grade} Life Sciences`, 'a course with no files yet does not say so');
// a learner with no courses, a tutor and staff: the mock's line alone, and the note
begin('no courses');
for (const user of ['learner', 'tutor', 'staff']) {
  v = visit('resources', [`user=${user}`]);
  p = page(v.html);
  expect(p && p.sections.length === 1 && p.sections[0].none && p.sections[0].title === '' && p.note === NOTE, `the page for a ${user} with no courses: ${p ? JSON.stringify(p.sections) : sentTo(v) || v.html.slice(0, 80)}`);
}

// ---------- the words and names on the page ----------
S = siteFromMock();
const word = [['a.PPTX', 'PPT'], ['b.csv', 'XLS'], ['c.odt', 'ODT'], ['d', 'FILE'], ['e.verylongending', 'FILE'], ['f.docx', 'DOC'], ['g.jpeg', 'IMG'], ['h.mp4', 'VID'], ['i.xlsx', 'XLS']];
word.forEach(([f], i) => addResource(S.site, S.next, { course: mine, group: 'worksheets', name: `File ${i + 1}`, file: f, at: at(10, 9, i) }));
const quietTitle = media(S.site, S.next, 'Named in the Media Library', 'named.pdf');
addResource(S.site, S.next, { course: mine, group: 'notes', name: '', media: quietTitle, at: at(11, 9) });
const noTitle = media(S.site, S.next, '', 'nameless.pdf');
addResource(S.site, S.next, { course: mine, group: 'notes', name: '   ', media: noTitle, at: at(11, 10) });
addResource(S.site, S.next, { course: mine, group: 'notes', name: 'Paper <script>alert(1)</script> & "memo"', file: 'x.pdf', at: at(11, 11) });
begin('the words and names', S.site);
v = visit('resources', ['user=learner']);
p = page(v.html);
const ws = p.sections[0].groups.find(g => g.name === 'Worksheets'), ng = p.sections[0].groups.find(g => g.name === 'Notes And Guides');
expect(ws && ws.files.map(f => f.split(' ')[0]).join() === word.map(x => x[1]).join(), `the short words: ${ws && ws.files.map(f => f.split(' ')[0])}`);
expect(ng && ng.files.map(f => f.replace(/ \/wp-content\/uploads\/2027\/01\/.*$/, '')).join('|') === 'PDF Named in the Media Library|PDF File|PDF Paper <script>alert(1)</script> & "memo"', `the names: ${ng && JSON.stringify(ng.files)}`);
expect(!/<script>alert/.test(v.html) && /Paper &lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;memo&quot;/.test(v.html), 'a name with code in it reaches the page as code');

console.log(`resource cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
process.exit(errors.length ? 1 : 0);
