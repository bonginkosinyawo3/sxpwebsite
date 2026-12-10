// Draws, with the WordPress stand-in (shim.php), the dashboard pages the browser check (compare-dash.js) opens:
// a learner's Home and My Courses with the mock's own sample learner (dash-data.js), the same two pages for a
// learner with no courses yet, and Home with courses in every state (finished, no lessons yet, a long name).
// Usage: node site/tests/render-dash.js <theme folder> <folder the pages go to>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addCourse, empty } = require('./dash-data.js');
const [theme, root] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const work = path.join(root, '..', 'dash-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

let failed = 0;
function draw(slug, file, site, args = []) {
  const db = path.join(work, file.replace('.html', '.json'));
  fs.writeFileSync(db, JSON.stringify(site));
  const run = spawnSync('php', [shim, theme, 'named', path.join(root, file), `slug=${slug}`, `db=${db}`, 'tutor', 'user=learner', ...args], { encoding: 'utf8' });
  if (run.status !== 0) { failed++; console.log(`errors: ${file} gave a PHP notice or stopped: ${run.stderr.trim().slice(0, 300)}`); }
}

// the mock's "now" is a Tuesday at 14:10, so its greeting is "Good afternoon"
draw('dashboard', 'dash-home.html', siteFromMock().site, ['hour=14']);
draw('my-courses', 'dash-courses.html', siteFromMock().site);
draw('dashboard', 'dash-home-none.html', empty(), ['hour=8']);
draw('my-courses', 'dash-courses-none.html', empty());

const odd = empty(), next = { id: 200 };
const T = (t, titles) => ({ t, steps: titles.map(x => ({ title: x, kind: 'lesson' })) });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Mathematics', done: 2, topics: [T('Sequences and series', ['Arithmetic', 'Geometric'])] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Physical Sciences', topics: [] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Life Sciences', done: 1, topics: [T('Reproduction in vertebrates and the human reproductive system', ['Strategies', 'Human reproduction', 'The menstrual cycle'])] });
addCourse(odd, next, { curric: 'CAPS', grade: 12, subject: 'Economics', topics: [T('Macroeconomics', ['The circular flow'])] });
draw('dashboard', 'dash-home-odd.html', odd, ['hour=19']);
draw('my-courses', 'dash-courses-odd.html', odd);

if (!failed) console.log('dashboard pages drawn');
process.exit(failed ? 1 : 0);
