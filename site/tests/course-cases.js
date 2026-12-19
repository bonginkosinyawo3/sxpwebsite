// What Course Set-Up does (WP Admin, Registrations, Course Set-Up), checked with the WordPress stand-in
// (shim.php): which courses the year needs, making the missing ones in Tutor LMS as drafts, never making one
// twice, who may press the button, and who may be enrolled in one of our courses.
// The stand-in for Tutor LMS only knows its kind of course; real Tutor LMS is tried on the staging site.
// Usage: node site/tests/course-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name) { story = name; stories++; db = path.join(out, `site-${stories}.json`); }
function visit(args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, 'slug=about-us', `db=${db}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const nonce = crypto.createHash('md5').update('shim-nonce' + 'sxp_create_courses').digest('hex');
const screen = (more = []) => visit(['admin-page=sxp_courses_page', 'user=staff', ...more]);
const press = (more = ['user=staff', 'tutor']) => visit(['admin-post=sxp_create_courses', `post=_wpnonce:${nonce}`, ...more]);
const courses = v => Object.keys(v.site.posts).filter(id => v.site.posts[id].type === 'courses').map(id => ({ id, ...v.site.posts[id], ...Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, val]) => [k.replace(/^_sxp_/, ''), val])) }));
const rows = html => [...html.matchAll(/<tr>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>\s*<td>(.*?)<\/td>\s*<\/tr>/gs)].map(m => [m[1], m[2], (m[3].match(/href="([^"]*)"/) || [])[1] || '']);
const answer = v => JSON.parse(v.html.replace(/^JSON /, ''));

begin('Tutor LMS is not switched on');
let v = screen();
expect(/Tutor LMS is not switched on, so courses cannot be made yet\./.test(v.html) && !/<button/.test(v.html), 'the screen should say Tutor LMS is off, with no button');
let r = rows(v.html);
expect(r.length === 22 && r.every(x => x[1] === 'Not made yet' && !x[2]), `the screen lists ${r.length} courses`);
expect(r[0] && r[0][0] === 'CAPS Grade 10 Mathematics' && r.some(x => x[0] === 'CAPS Grade 12 Economics') && r.some(x => x[0] === 'IEB Grade 12 Life Sciences') && !r.some(x => x[0] === 'IEB Grade 12 Accounting' || x[0] === 'IEB Grade 11 Accounting' || x[0] === 'CAPS Grade 10 Geography'), `the courses are not the catalogue's: ${r.slice(0, 3).map(x => x[0])}`);
v = press(['user=staff']);
expect(/^REDIRECT \/wp-admin\/edit\.php\?post_type=sxp_registration&page=sxp-courses&sxp_made=0/.test(v.html) && courses(v).length === 0, `without Tutor LMS the button made something: ${v.html.slice(0, 80)}`);

begin('making the courses');
v = screen(['tutor']);
expect(/<button type="submit" class="button button-primary">Create the 22 Missing Courses<\/button>/.test(v.html) && new RegExp(`name="_wpnonce" value="${nonce}"`).test(v.html) && /name="action" value="sxp_create_courses"/.test(v.html), 'the button to make the 22 courses is not there');
v = press();
expect(/sxp_made=22$/m.test(v.html.trim()), `after the button: ${v.html.slice(0, 120)}`);
let c = courses(v);
expect(c.length === 22 && c.every(x => x.status === 'draft'), `${c.length} courses were made, ${c.filter(x => x.status !== 'draft').length} of them not as drafts`);
expect(new Set(c.map(x => x.course_key)).size === 22 && c.every(x => /^(caps|ieb)-1[0-2]-[a-z-]+$/.test(x.course_key)), 'the keys are not one per course');
const maths = c.find(x => x.course_key === 'caps-11-mathematics') || {};
expect(maths.title === 'CAPS Grade 11 Mathematics' && maths.curric === 'caps' && maths.grade === '11' && maths.subject === 'Mathematics' && maths._tutor_course_price_type === 'free', `CAPS Grade 11 Mathematics was saved as ${JSON.stringify(maths)}`);
expect(c.some(x => x.course_key === 'caps-12-physical-sciences' && x.subject === 'Physical Sciences') && c.some(x => x.course_key === 'ieb-12-life-sciences' && x.title === 'IEB Grade 12 Life Sciences') && !c.some(x => x.course_key === 'ieb-12-accounting'), 'a course with a two-word subject, or an IEB one, is missing');
expect(!/No Longer Offered/.test(v.html), 'No Longer Offered shows with nothing in it');
expect(v.site.mail.length === 0, 'making courses sent an email');
v = screen(['tutor', 'get=sxp_made:22']);
r = rows(v.html);
expect(/22 courses were made, as drafts\./.test(v.html) && /All 22 courses are made\./.test(v.html) && !/sxp_create_courses|Create the/.test(v.html), 'after making them the screen should say so, with no button to make more');
expect(r.length === 22 && r.every(x => x[1] === 'Draft' && /^\/wp-admin\/admin\.php\?page=create-course&(amp;)?course_id=\d+$/.test(x[2])), `the rows after making: ${JSON.stringify(r[0])}`);
// pressed again (an old tab): nothing is made twice
v = press();
expect(/sxp_made=0$/m.test(v.html.trim()) && courses(v).length === 22, `pressed twice: ${v.html.slice(0, 100)}, ${courses(v).length} courses`);
// a course staff published stays as it is; one that was deleted is made again, alone
let site = JSON.parse(fs.readFileSync(db, 'utf8'));
site.posts[maths.id].status = 'publish';
const gone = c.find(x => x.course_key === 'ieb-10-mathematics').id;
delete site.posts[gone]; delete site.meta[gone];
fs.writeFileSync(db, JSON.stringify(site));
v = screen(['tutor']);
r = rows(v.html);
expect(/Create the 1 Missing Course</.test(v.html) && r.find(x => x[0] === 'CAPS Grade 11 Mathematics')[1] === 'Published' && r.find(x => x[0] === 'IEB Grade 10 Mathematics')[1] === 'Not made yet', 'a published course or a missing one is not shown as such');
v = press();
c = courses(v);
expect(/sxp_made=1$/m.test(v.html.trim()) && c.length === 22 && c.filter(x => x.course_key === 'ieb-10-mathematics').length === 1 && c.find(x => x.course_key === 'caps-11-mathematics').status === 'publish', 'the missing course was not made alone');
v = screen(['tutor', 'get=sxp_made:1']);
expect(/1 course was made, as a draft\./.test(v.html), 'the line after making one course');
v = screen(['tutor', 'get=sxp_made:<script>alert(1)</script>']);
expect(!/<script>alert/.test(v.html) && !/were made/.test(v.html), 'a made-up number in the address is printed');

// IEB Grade 12 has Life Sciences, not Accounting (owner, 17 Dec). A site where the button was pressed before then
// has an IEB Grade 12 Accounting draft: the screen makes the Life Sciences course, leaves the old one alone and
// lists it under No Longer Offered until staff move it to the bin.
begin('a course no longer offered');
v = press();
site = JSON.parse(fs.readFileSync(db, 'utf8'));
const old = Object.keys(site.posts).find(id => (site.meta[id] || {})._sxp_course_key === 'ieb-12-life-sciences');
Object.assign(site.posts[old], { title: 'IEB Grade 12 Accounting' });
Object.assign(site.meta[old], { _sxp_course_key: 'ieb-12-accounting', _sxp_subject: 'Accounting' });
fs.writeFileSync(db, JSON.stringify(site));
v = screen(['tutor']);
r = rows(v.html);
const before = v.html.split('No Longer Offered')[0];
expect(/Create the 1 Missing Course</.test(v.html) && rows(before).find(x => x[0] === 'IEB Grade 12 Life Sciences')[1] === 'Not made yet' && !rows(before).some(x => x[0] === 'IEB Grade 12 Accounting'), 'the year\'s list with the old course in it');
const gone12 = rows(v.html.split('No Longer Offered')[1] || '');
expect(/<h2[^>]*>No Longer Offered<\/h2>/.test(v.html) && /Learners and parents never see them\./.test(v.html) && JSON.stringify(gone12.map(x => x.slice(0, 2))) === '[["IEB Grade 12 Accounting","Draft"]]' && /course_id=\d+$/.test(gone12[0] && gone12[0][2]), `No Longer Offered lists ${JSON.stringify(gone12)}`);
v = press();
c = courses(v);
expect(/sxp_made=1$/m.test(v.html.trim()) && c.length === 23 && c.filter(x => x.course_key === 'ieb-12-life-sciences').length === 1 && c.find(x => x.course_key === 'ieb-12-accounting').status === 'draft', 'pressing the button made the wrong courses, or touched the old one');
v = screen(['tutor']);
expect(/All 22 courses are made\./.test(v.html) && /No Longer Offered/.test(v.html), 'after the button: all made, the old one still listed');
site = JSON.parse(fs.readFileSync(db, 'utf8'));
site.posts[old].status = 'trash';
fs.writeFileSync(db, JSON.stringify(site));
v = screen(['tutor']);
expect(!/No Longer Offered/.test(v.html) && rows(v.html).length === 22, 'a course in the bin is still listed');

begin('who may press the button');
v = press(['user=learner', 'tutor']);
expect(/^DIED You are not allowed to make courses\./.test(v.html) && courses(v).length === 0, `a learner: ${v.html.slice(0, 80)}`);
v = press(['tutor']);
expect(/^DIED Not signed in\./.test(v.html) && courses(v).length === 0, `nobody logged in: ${v.html.slice(0, 80)}`);
v = visit(['admin-post=sxp_create_courses', 'post=_wpnonce:made-up', 'user=staff', 'tutor']);
expect(/^DIED The link you followed has expired\./.test(v.html) && courses(v).length === 0, `a made-up form: ${v.html.slice(0, 80)}`);
v = visit(['admin-page=sxp_courses_page', 'user=learner', 'tutor']);
expect(v.html.trim() === '', 'a learner sees the screen');

begin('who may be enrolled');
v = press();
const id = courses(v)[0].id;
// Tutor LMS asks before every enrolment: true or false, then the course
const ask = (more, ...asks) => answer(visit(['tutor', ...more, ...asks.map(a => `ask=${a}`)]));
expect(ask(['user=learner'], `sxp_allow_enrolment:true,${id}`)[0] === false, 'a learner can enrol themselves in one of our courses');
expect(ask([], `sxp_allow_enrolment:true,${id}`)[0] === false, 'someone not logged in can be enrolled in one of our courses');
expect(ask(['user=staff'], `sxp_allow_enrolment:true,${id}`)[0] === true, 'staff cannot enrol a learner by hand');
expect(ask(['user=learner'], 'sxp_enrolling:true', `sxp_allow_enrolment:true,${id}`)[1] === true, 'the plugin cannot enrol a learner after a package is paid');
expect(ask(['user=learner'], 'sxp_enrolling:true', 'sxp_enrolling:false', `sxp_allow_enrolment:true,${id}`)[2] === false, 'enrolling stays open after the plugin is done');
expect(ask(['user=staff'], `sxp_allow_enrolment:false,${id}`)[0] === false, 'a refusal by Tutor LMS itself is overturned');
expect(ask(['user=learner'], 'sxp_allow_enrolment:true,999')[0] === true, 'a course that is not ours is closed too');
expect(JSON.stringify(ask([], 'sxp_course_key:caps,11,Physical Sciences', `sxp_course_id:${courses(v)[0].course_key}`, 'sxp_course_id:nonsense')) === JSON.stringify(['caps-11-physical-sciences', Number(id), 0]), 'a course is not found by its key');

console.log(`course cases: ${stories} stories, ${visits} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
