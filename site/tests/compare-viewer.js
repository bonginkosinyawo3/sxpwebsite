// Compares the file viewer on the theme's Resources page (WordPress stand-in, port 8771) with the mock's resources.html
// (port 8765), box by box and word by word, at five screen sizes. The viewer is one script for both
// (mock/partials/dash-viewer.html, copied to the theme as assets/js/viewer.js by site/build.py), so this checks that the
// theme's pages give it what it needs. Both open the same four files: the mock's samples, which render-dash.js puts in
// the stand-in's uploads folder. Compared: each file as it opens, then one step zoomed in.
// Then a file on an announcement, on Home and on the Announcements page, against the mock's. Then what only the theme
// has: a file opened from a lesson; Back and Escape closing the viewer and giving the focus back to the link; Download
// saving the file under its own name; the readers loading from the theme's own folder, and only when a file of their
// kind is opened; a link opened with Ctrl or Cmd left to the browser; a file that has gone offering a new tab instead;
// a file of another kind being an ordinary link; the viewer only on a lesson, on Resources, on Home and on
// Announcements; and with JavaScript off, every file a link that opens in a new tab.
// Usage: node compare-viewer.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const HIDE = '.mock-tools{display:none!important}';
const FILES = [
  ['pdf', 'body-plans-practice-questions.pdf'],
  ['docx', 'body-plans-lesson-notes.docx'],
  ['pptx', 'body-plans-class-slides.pptx'],
  ['xlsx', 'phyla-comparison-table.xlsx'],
];
const VENDOR = '/wp-content/themes/sciencexperts/assets/js/vendor/';

const boxes = p => p.evaluate(() => [...document.querySelectorAll('#fv, #fv *')]
  .filter(e => e.getClientRects().length && (!e.closest('svg') || e.tagName === 'svg'))
  .map(e => {
    const r = e.getBoundingClientRect();
    const cls = e.className && typeof e.className === 'string' ? e.className.trim().split(/\s+/).join('.') : '';
    return [e.tagName.toLowerCase() + (cls ? '.' + cls : ''), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  }));
const words = p => p.evaluate(() => document.getElementById('fv').innerText.replace(/\s+/g, ' ').trim());
function diff(errors, label, A, B) {
  if (A.length !== B.length) errors.push(`${label} box count ${A.length} against ${B.length}`);
  let n = 0;
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const a = A[i], c = B[i];
    if (a[0] !== c[0] || [1, 2, 3, 4].some(k => Math.abs(a[k] - c[k]) > 1)) { if (n++ < 6) errors.push(`${label} differs: ${a.join(' ')} | ${c.join(' ')}`); }
  }
  if (n > 6) errors.push(`${label} ${n} boxes differ in all`);
}
// Opened: the reader has drawn the file (the zoom buttons show) or said it cannot
const opened = p => p.waitForFunction(() => { const z = document.getElementById('fv-zoom'), b = document.getElementById('fv-body');
  return z && b && (!z.hidden || /could not|cannot/.test(b.textContent)); }, null, { timeout: 30000 });
async function settle(p) { await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); }
// A tap on the link that names the file, with its group opened first
async function tapFile(p, file, how = {}) {
  const a = p.locator(`a[href$="${file}"], a[data-file$="${file}"]`).first();
  await a.evaluate(e => { const d = e.closest('details'); if (d) d.open = true; });
  await a.scrollIntoViewIfNeeded();
  await a.click(how);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  const page = async (w, h, js = true) => {
    const p = await browser.newPage({ viewport: { width: w, height: h }, javaScriptEnabled: js, acceptDownloads: true });
    p.on('pageerror', e => errors.push(`${w} script error: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/404 \(File not found\)|status of 404/.test(m.text())) errors.push(`${w} console: ${m.text()}`); });
    return p;
  };

  // ----- the same four files in both, at five sizes -----
  for (const [w, h] of sizes) {
    const m = await page(w, h), t = await page(w, h);
    for (const [kind, file] of FILES) {
      await m.goto(MOCK + 'resources.html'); await m.addStyleTag({ content: HIDE });
      await t.goto(THEME + 'dash-res.html');
      for (const [p, f] of [[m, 'files/' + file], [t, file]]) { await tapFile(p, f); await opened(p); await settle(p); }
      const label = `${w} ${kind}`;
      diff(errors, `${label} mock|theme`, await boxes(m), await boxes(t));
      const wm = await words(m), wt = await words(t);
      if (wm !== wt) errors.push(`${label} words differ: mock "${wm.slice(0, 120)}" | theme "${wt.slice(0, 120)}"`);
      if (!wt.startsWith(w > 900 ? 'Back ' : '')) errors.push(`${label} has no Back: ${wt.slice(0, 60)}`);
      if (w === 1440 || w === 390) { await m.screenshot({ path: `${out}/viewer-${kind}-${w}-mock.png` }); await t.screenshot({ path: `${out}/viewer-${kind}-${w}.png` }); }
      // one step zoomed in
      for (const p of [m, t]) { await p.click('#fv-zoom [data-z="1"]'); await p.waitForTimeout(400); }
      diff(errors, `${label} zoomed mock|theme`, await boxes(m), await boxes(t));
      const zm = await m.textContent('#fv-pct'), zt = await t.textContent('#fv-pct');
      if (zm !== zt) errors.push(`${label} zoom shows ${zt}, the mock ${zm}`);
    }
    await m.close(); await t.close();
  }

  // ----- what only the theme has -----
  const t = await page(1440, 900);
  const loaded = () => t.evaluate(() => [...document.scripts].map(s => s.src ? new URL(s.src).pathname : '').filter(s => s.includes('/vendor/')));
  await t.goto(THEME + 'dash-res.html');
  if ((await loaded()).length) errors.push('readers loaded before a file was opened: ' + (await loaded()).join(' '));
  if (!(await t.evaluate(() => document.getElementById('fv').hidden))) errors.push('the viewer shows before a file is opened');

  // a tap opens the file with the link's own name; the page behind does not scroll; Back closes and gives the focus back
  await tapFile(t, 'body-plans-practice-questions.pdf'); await opened(t);
  if (t.url() !== THEME + 'dash-res.html') errors.push(`the tap left the page: ${t.url()}`);
  if ((await t.textContent('#fv-name')) !== 'Body plans practice questions') errors.push(`the viewer's name is ${await t.textContent('#fv-name')}`);
  if ((await t.textContent('#fv-meta')) !== 'PDF, 2 pages') errors.push(`the viewer says ${await t.textContent('#fv-meta')}`);
  if ((await t.evaluate(() => document.body.style.overflow)) !== 'hidden') errors.push('the page behind the viewer still scrolls');
  const pdfLibs = await loaded();
  if (pdfLibs.join() !== VENDOR + 'pdf.min.js') errors.push('a PDF loaded these readers: ' + pdfLibs.join(' '));
  const worker = await t.evaluate(() => window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions.workerSrc);
  if (worker !== THEME.replace(/\/$/, '') + VENDOR + 'pdf.worker.min.js') errors.push('the PDF reader works from ' + worker);
  await t.click('#fv-back');
  if (!(await t.evaluate(() => document.getElementById('fv').hidden))) errors.push('Back did not close the viewer');
  if (!(await t.evaluate(() => (document.activeElement.getAttribute('href') || '').endsWith('body-plans-practice-questions.pdf')))) errors.push('after Back the focus is not on the file\'s link');
  if ((await t.evaluate(() => document.body.style.overflow)) !== '') errors.push('after Back the page does not scroll');

  // Escape closes; a Word file loads its two readers and no others
  await tapFile(t, 'body-plans-lesson-notes.docx'); await opened(t);
  const docLibs = (await loaded()).filter(s => !pdfLibs.includes(s));
  if (docLibs.join() !== [VENDOR + 'jszip.min.js', VENDOR + 'docx-preview.min.js'].join()) errors.push('a Word file loaded these readers: ' + docLibs.join(' '));
  await t.keyboard.press('Escape');
  if (!(await t.evaluate(() => document.getElementById('fv').hidden))) errors.push('Escape did not close the viewer');
  if (!(await t.evaluate(() => (document.activeElement.getAttribute('href') || '').endsWith('body-plans-lesson-notes.docx')))) errors.push('after Escape the focus is not on the file\'s link');

  // Download saves the file under its own name, with the same bytes
  for (const [, file] of FILES) {
    await tapFile(t, file); await opened(t);
    const [dl] = await Promise.all([t.waitForEvent('download'), t.click('#fv-dl')]);
    const saved = await dl.path();
    if (dl.suggestedFilename() !== file) errors.push(`Download saved ${dl.suggestedFilename()}, not ${file}`);
    else if (!fs.readFileSync(saved).equals(fs.readFileSync(`${__dirname}/../../mock/files/${file}`))) errors.push(`Download of ${file} is not the same file`);
    await t.waitForTimeout(150);
    const said = await t.evaluate(() => (document.getElementById('toast') || {}).textContent);
    if (said !== 'Your file is downloading.') errors.push(`after Download of ${file} the page says ${said}`);
    await t.click('#fv-back');
  }

  // Ctrl or Cmd with a tap leaves the link to the browser: the file opens in a new tab, not in the viewer
  const asked = t.context().waitForEvent('request', r => r.url().endsWith('/wp-content/uploads/2027/01/body-plans-class-slides.pptx'));
  const [tab] = await Promise.all([t.context().waitForEvent('page'), tapFile(t, 'body-plans-class-slides.pptx', { modifiers: ['ControlOrMeta'] })]);
  const req = await asked.catch(() => null);
  if (!req || req.frame().page() !== tab) errors.push('Ctrl and a tap did not open the file in a new tab');
  await tab.close();
  if (!(await t.evaluate(() => document.getElementById('fv').hidden))) errors.push('Ctrl and a tap also opened the viewer');

  // A file that has gone: the viewer says so and offers the file in a new tab
  await tapFile(t, 'exam-guidelines.pdf'); await opened(t);
  const gone = await t.evaluate(() => { const p = document.querySelector('#fv-body .fv-msg'), a = p && p.querySelector('a');
    return p && [p.textContent, a && a.getAttribute('href'), a && a.target, a && a.rel]; });
  if (!gone || gone[0] !== 'This file could not be opened here. Open it in a new tab.' || gone[1] !== '/wp-content/uploads/2027/01/exam-guidelines.pdf' || gone[2] !== '_blank' || gone[3] !== 'noopener') errors.push('a file that has gone shows ' + JSON.stringify(gone));
  if (!(await t.isDisabled('#fv-dl'))) errors.push('Download is not switched off for a file that has gone');
  await t.screenshot({ path: `${out}/viewer-gone-1440.png` });
  await t.click('#fv-back');

  // An Excel file can be typed in, as in the mock: what is typed is kept in this browser and goes into the download
  await tapFile(t, 'phyla-comparison-table.xlsx'); await opened(t);
  const cell = t.locator('#fv-body td[contenteditable="true"]').first();
  if (!(await cell.count())) errors.push('an Excel file cannot be typed in');
  else {
    await cell.click(); await t.keyboard.type('Typed here'); await t.keyboard.press('Tab');
    const [dl] = await Promise.all([t.waitForEvent('download'), t.click('#fv-dl')]);
    if (fs.readFileSync(await dl.path()).equals(fs.readFileSync(`${__dirname}/../../mock/files/phyla-comparison-table.xlsx`))) errors.push('the download of a typed-in sheet is the file as it was');
    await t.click('#fv-back'); await tapFile(t, 'phyla-comparison-table.xlsx'); await opened(t);
    if (!(await t.textContent('#fv-body')).includes('Typed here')) errors.push('what was typed in a sheet is not there when it is opened again');
    await t.evaluate(() => localStorage.clear()); await t.click('#fv-back');
  }

  // A file of another kind is an ordinary link to a new tab
  await t.goto(THEME + 'dash-res-odd.html');
  const odt = await t.evaluate(() => { const a = [...document.querySelectorAll('.resources a')].find(a => a.getAttribute('href').endsWith('.odt'));
    return a && [a.hasAttribute('data-file'), a.target, a.rel]; });
  if (!odt || odt[0] || odt[1] !== '_blank' || odt[2] !== 'noopener') errors.push('an .odt file is not an ordinary link: ' + JSON.stringify(odt));
  if (await t.locator('[data-edit]:not([data-file$=".xlsx"])').count()) errors.push('a file that is not an Excel file can be typed in');
  const named = await t.evaluate(() => [...document.querySelectorAll('[data-file]')].map(a => a.dataset.name));
  if (!named.includes('Momentum <b>& impulse</b> "practice"') && !named.some(n => n.includes('Paper 2 (Chemistry)'))) errors.push('names with odd characters are not kept: ' + JSON.stringify(named));
  await t.close();

  // ----- a lesson, on a phone: the file opens over the lesson, and Back returns to it -----
  const l = await page(390, 844);
  await l.goto(THEME + 'dash-lesson-video-nolink.html');
  await tapFile(l, 'body-plans-lesson-notes.docx'); await opened(l); await settle(l);
  if ((await l.textContent('#fv-name')) !== 'Lesson notes' || (await l.textContent('#fv-meta')) !== 'Word document') errors.push(`a lesson's notes show as ${await l.textContent('#fv-name')}, ${await l.textContent('#fv-meta')}`);
  const cover = await l.evaluate(() => { const r = document.getElementById('fv').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
  if (cover !== '0,0,390,844') errors.push('on a lesson the viewer covers ' + cover);
  await l.screenshot({ path: `${out}/viewer-lesson-390.png` });
  await l.click('#fv-back');
  if (!(await l.evaluate(() => document.getElementById('fv').hidden && !document.body.classList.contains('nav-open')))) errors.push('Back on a lesson did not return to the lesson');
  await l.close();

  // ----- an announcement's file: on Home and on the Announcements page it opens as the mock's does -----
  for (const [w, h, mockPage, themePage] of [[1440, 900, 'dashboard.html?notour', 'dash-home.html'], [390, 844, 'announcements.html', 'dash-news.html']]) {
    const m = await page(w, h), a = await page(w, h);
    await m.goto(MOCK + mockPage); await m.addStyleTag({ content: HIDE });
    await a.goto(THEME + themePage);
    for (const [p, f] of [[m, 'files/body-plans-practice-questions.pdf'], [a, 'body-plans-practice-questions.pdf']]) { await tapFile(p, f); await opened(p); await settle(p); }
    const label = `${w} an announcement's file on ${themePage}`;
    diff(errors, `${label} mock|theme`, await boxes(m), await boxes(a));
    const wm = await words(m), wa = await words(a);
    if (wm !== wa) errors.push(`${label} words differ: mock "${wm.slice(0, 120)}" | theme "${wa.slice(0, 120)}"`);
    if ((await a.textContent('#fv-name')) !== 'Practice questions') errors.push(`${label} is named ${await a.textContent('#fv-name')}`);
    await a.screenshot({ path: `${out}/viewer-announcement-${w}.png` });
    await a.click('#fv-back');
    const back = await a.evaluate(() => document.getElementById('fv').hidden && !!document.activeElement.closest('.post .resources'));
    if (!back) errors.push(`${label}: Back did not return to the announcement`);
    await m.close(); await a.close();
  }

  // ----- the viewer is only where files are listed -----
  for (const [file, want] of [['dash-res.html', true], ['dash-lesson-text.html', true], ['dash-home.html', true], ['dash-news.html', true], ['dash-courses.html', false], ['dash-assess.html', false], ['dash-timetable.html', false]]) {
    if (!fs.existsSync(`${out}/../root/${file}`)) { errors.push(`${file} was not drawn`); continue; }
    const has = fs.readFileSync(`${out}/../root/${file}`, 'utf8').includes('/assets/js/viewer.js');
    if (has !== want) errors.push(`${file} ${want ? 'has no' : 'has the'} viewer`);
  }

  // ----- JavaScript off: every file is a link that opens in a new tab -----
  const n = await page(390, 844, false);
  for (const file of ['dash-res.html', 'dash-lesson-video-nolink.html']) {
    await n.goto(THEME + file);
    const links = await n.evaluate(() => [...document.querySelectorAll('.resources a')].map(a => [a.getAttribute('href'), a.target, a.rel]));
    if (!links.length || links.some(([href, target, rel]) => !/^\/wp-content\/uploads\//.test(href) || target !== '_blank' || rel !== 'noopener')) errors.push(`${file} without JavaScript: ${JSON.stringify(links.slice(0, 3))}`);
    if (await n.locator('#fv').count()) errors.push(`${file} without JavaScript has the viewer in it`);
  }
  await n.close();

  console.log('file viewer errors', JSON.stringify(errors, null, 1));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
