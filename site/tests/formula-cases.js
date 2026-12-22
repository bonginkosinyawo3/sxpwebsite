// Formulas in a lesson's text (owner, 22 Dec: close the gaps), checked in two ways.
// With the WordPress stand-in (shim.php): a formula typed between \( and \), \[ and \], or $$ and $$ is set aside
// while the text is tidied and comes back exactly as it was typed; the script that draws formulas is on a lesson's
// page and on the assessment page, and nowhere else.
// With a browser: the lesson's page, with the theme's own files served from the site folder, draws each formula
// with KaTeX from the theme (nothing from another site), leaves what it cannot read as typed, and a lesson with no
// formula fetches nothing more.
// Usage: node site/tests/formula-cases.js <theme folder> <folder for the output>   (uses port 8793)
const { spawnSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');
const { siteFromMock } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const SITE = path.resolve(__dirname, '..');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = []) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, 'tutor', 'now=2027-02-09T14:10', ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, file };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };

// What a tutor might type: a formula in a line, one with an apostrophe and "2x3" (which WordPress's tidying would
// change), one on a line of its own typed over several lines, one between dollar signs, and one that cannot be read.
const IN_LINE = '\\( x = \\dfrac{-b \\pm \\sqrt{b^2 - 4ac}}{2a} \\)';
const PRIME = "\\( f'(x) = 2x3 \\)";
const OWN_LINE = '\\[\n\\sum_{k=1}^{n} k\n= \\frac{n(n+1)}{2}\n\\]';
const DOLLARS = '$$ a^2 + b^2 = c^2 $$';
const BROKEN = '\\( \\frac{1}{ \\)';
const TEXT = `<p>Solve with ${IN_LINE} and remember ${PRIME}.</p>\n${OWN_LINE}\n<p>Pythagoras: ${DOLLARS}</p>\n<p>Not a formula: ${BROKEN}</p>\n<p>A price is R350, and 2x3 bricks cost more.</p>`;

const M = siteFromMock();
const lessons = Object.keys(M.site.posts).filter(id => M.site.posts[id].type === 'lesson' && M.site.posts[id].status === 'publish').map(Number);
const WITH = lessons[0], WITHOUT = lessons[1];
M.site.posts[WITH].content = TEXT;

(async () => {
  begin('a formula comes through as it was typed', M.site);
  // the function on its own: each formula becomes a word of letters, and nothing else changes
  const asked = spawnSync('php', [shim, theme, 'named', path.join(out, 'ask.txt'), 'slug=x', `db=${db}`, 'tutor', `ask=sxp_formulas_aside:Solve ${IN_LINE} and ${PRIME} then ${DOLLARS} done`], { encoding: 'utf8' });
  const answer = (fs.readFileSync(path.join(out, 'ask.txt'), 'utf8').match(/^JSON (.*)$/m) || [])[1];
  const [[aside, kept]] = answer ? JSON.parse(answer) : [['', {}]];
  expect(asked.status === 0 && aside === 'Solve SXPFORMULAaEND and SXPFORMULAbEND then SXPFORMULAcEND done' && JSON.stringify(kept) === JSON.stringify({ SXPFORMULAaEND: IN_LINE, SXPFORMULAbEND: PRIME, SXPFORMULAcEND: DOLLARS }), `set aside: ${aside} ${JSON.stringify(kept)}`);
  const plain = spawnSync('php', [shim, theme, 'named', path.join(out, 'ask2.txt'), 'slug=x', `db=${db}`, 'tutor', 'ask=sxp_formulas_aside:A price is R350 and 2x3 bricks'], { encoding: 'utf8' });
  expect(plain.status === 0 && fs.readFileSync(path.join(out, 'ask2.txt'), 'utf8').trim() === 'JSON [["A price is R350 and 2x3 bricks",[]]]', `a text with no formula is left alone: ${fs.readFileSync(path.join(out, 'ask2.txt'), 'utf8').trim()}`);
  // the lesson's page: every formula is in the text exactly as typed, and no stand-in word is left behind
  let v = visit(`step:${WITH}`, ['user=learner']);
  for (const [name, f] of [['in a line', IN_LINE], ['with an apostrophe', PRIME], ['over several lines', OWN_LINE], ['between dollar signs', DOLLARS]]) expect(v.html.includes(f), `the formula ${name} is not in the page as typed`);
  expect(!/SXPFORMULA/.test(v.html), 'a stand-in word was left in the page');
  const withFile = v.file;
  const script = /<script[^>]*src="[^"]*\/assets\/js\/formulas\.js[^"]*"[^>]*><\/script>/;
  expect(script.test(v.html), "the script is not on a lesson's page");
  v = visit(`step:${WITHOUT}`, ['user=learner']);
  const withoutFile = v.file;
  expect(script.test(v.html), 'the script is not on a lesson without a formula');
  expect(script.test(visit('assessment', ['user=learner']).html) || /REDIRECT/.test(fs.readFileSync(path.join(out, `visit-${visits}.html`), 'utf8')), 'the script is not on the assessment page');
  for (const page of ['dashboard', 'announcements', 'timetable']) expect(!script.test(visit(page, ['user=learner']).html), `the script is on ${page}, which has no lesson text`);

  // ----- in a browser -----
  begin('the browser draws the formulas', M.site);
  const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
  const server = http.createServer((req, res) => {
    const file = path.join(SITE, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(SITE) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(ok => server.listen(8793, ok));
  const browser = await chromium.launch();
  const open = async (file, width) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
    const asked = [], outside = [], failed = [];
    page.on('request', r => { const u = new URL(r.url()); if (u.hostname !== 'localhost') outside.push(u.hostname); else asked.push(u.pathname); });
    page.on('pageerror', e => failed.push(String(e)));
    await page.route('**/*', r => (new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort()));
    await page.goto('http://localhost:8793/tests/formula-cases.js');   // any page of the server, for the address
    await page.setContent(fs.readFileSync(file, 'utf8').replace('<head>', '<head><base href="http://localhost:8793/">'), { waitUntil: 'load' });
    return { page, asked, outside, failed };
  };
  for (const width of [1440, 390]) {
    const at = `${width}:`;
    const { page, asked, outside, failed } = await open(withFile, width);
    await page.waitForSelector('main.content[data-formulas="drawn"]', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    const seen = await page.evaluate(() => {
      const main = document.querySelector('main.content');
      const tex = [...main.querySelectorAll('.katex annotation')].map(a => a.textContent.trim());
      const first = main.querySelector('.katex');
      return { drawn: main.getAttribute('data-formulas'), count: main.querySelectorAll('.katex').length, own: main.querySelectorAll('.katex-display').length, tex,
        text: main.textContent, font: first ? getComputedStyle(first).fontFamily : '', fonts: [...document.fonts].filter(f => f.status === 'loaded' && /KaTeX/.test(f.family)).length,
        wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
    });
    expect(seen.drawn === 'drawn' && seen.count === 4 && seen.own === 2, `${at} drawn ${seen.drawn}: ${seen.count} formulas, ${seen.own} on a line of their own`);
    expect(seen.tex.join(' | ') === ['x = \\dfrac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', "f'(x) = 2x3", '\\sum_{k=1}^{n} k\n= \\frac{n(n+1)}{2}', 'a^2 + b^2 = c^2'].join(' | '), `${at} what was drawn: ${JSON.stringify(seen.tex)}`);
    expect(seen.text.includes(BROKEN) || /\\frac\{1\}\{/.test(seen.text), `${at} a formula that cannot be read is not left as typed`);
    expect(/A price is R350, and 2x3 bricks cost more\./.test(seen.text), `${at} ordinary text was changed`);
    expect(/KaTeX_Main/.test(seen.font) && seen.fonts > 0, `${at} the formula's own fonts did not load (${seen.font}, ${seen.fonts} loaded)`);
    expect(!seen.wide, `${at} a formula makes the page wider than the screen`);
    expect(asked.some(a => /vendor\/katex\/katex\.min\.js$/.test(a)) && asked.some(a => /vendor\/katex\/auto-render\.min\.js$/.test(a)) && asked.some(a => /vendor\/katex\/katex\.min\.css$/.test(a)) && asked.some(a => /vendor\/katex\/fonts\/.*\.woff2$/.test(a)), `${at} KaTeX was not fetched from the theme: ${asked.filter(a => /katex/.test(a))}`);
    expect(!asked.some(a => /\.(woff|ttf)$/.test(a)), `${at} a font the theme does not keep was asked for: ${asked.filter(a => /\.(woff|ttf)$/.test(a))}`);
    expect(outside.filter(h => !/youtube|ytimg|google/.test(h)).length === 0, `${at} something was asked of another site: ${[...new Set(outside)]}`);
    expect(failed.length === 0, `${at} the page gave an error: ${failed.join(' | ').slice(0, 300)}`);
    if (width === 1440 || width === 390) await page.screenshot({ path: path.join(out, `formulas-${width}.png`), fullPage: true });
    await page.context().close();

    const none = await open(withoutFile, width);
    await none.page.waitForTimeout(900);
    expect(!none.asked.some(a => /katex/.test(a)) && await none.page.evaluate(() => !document.querySelector('.katex') && !document.querySelector('main.content').hasAttribute('data-formulas')), `${at} a lesson with no formula fetched KaTeX: ${none.asked.filter(a => /katex/.test(a))}`);
    expect(none.failed.length === 0, `${at} the page without a formula gave an error: ${none.failed.join(' | ').slice(0, 300)}`);
    await none.page.context().close();
  }
  await browser.close();
  server.close();

  console.log(`formula cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
