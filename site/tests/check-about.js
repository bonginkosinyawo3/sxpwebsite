// Checks the theme's About Us page (WordPress stand-in, port 8771). There is no mock of this page,
// so this looks at the page itself, at five screen sizes:
//   the three parts are there, with two people in the executive team and nine tutors;
//   every photo loads and is square, and a person without a photo shows the first letter of their name;
//   nothing sticks out of the page and nothing scrolls sideways; cards in a row are the same height;
//   "Our Team" in the footer leads to the team part of this page; and no errors from the page.
// Usage: node check-about.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const out = process.argv[2];
const URL = 'http://localhost:8771/about-us.html';
const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const errors = [];
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    p.on('console', m => m.type() === 'error' && errors.push(`${w} console: ${m.text()}`));
    p.on('pageerror', e => errors.push(`${w} error: ${e.message}`));
    p.on('requestfailed', r => errors.push(`${w} did not load: ${r.url()}`));
    await p.goto(URL);
    await p.waitForLoadState('networkidle');
    // photos further down load as they come near the screen: bring each one in
    for (const img of await p.locator('.person img').all()) await img.scrollIntoViewIfNeeded();
    await p.waitForLoadState('networkidle');
    await p.evaluate(() => scrollTo(0, 0));

    const m = await p.evaluate(() => {
      const box = e => e.getBoundingClientRect();
      const people = [...document.querySelectorAll('.person')].map(e => {
        const face = e.querySelector('.face'), f = box(face), c = box(e);
        return {
          name: e.querySelector('h4').textContent,
          photo: face.tagName === 'IMG',
          loaded: face.tagName !== 'IMG' || (face.complete && face.naturalWidth > 0),
          letter: face.tagName === 'IMG' ? '' : face.textContent.trim(),
          face: [Math.round(f.width), Math.round(f.height)],
          card: [Math.round(c.left), Math.round(c.top + scrollY), Math.round(c.width), Math.round(c.height)],
          textOut: [...e.querySelectorAll('h4,p')].some(t => box(t).right > c.right - 8 || box(t).bottom > c.bottom - 8),
        };
      });
      return {
        heads: [...document.querySelectorAll('main h1, main h2, main h3')].map(e => e.textContent),
        executive: document.querySelectorAll('.people.executive .person').length,
        tutors: document.querySelectorAll('.people:not(.executive) .person').length,
        people,
        sideways: document.documentElement.scrollWidth - innerWidth,
        outside: [...document.querySelectorAll('main *')].filter(e => { const r = box(e); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).length,
        teamLink: [...document.querySelectorAll('footer a')].filter(a => a.textContent === 'Our Team').map(a => a.getAttribute('href')).join(),
        hasTeam: !!document.getElementById('team'),
        h1Top: Math.round(box(document.querySelector('main h1')).top - box(document.querySelector('header')).bottom),
      };
    });
    if (m.heads.join('|') !== 'Our Story|Our Approach|Meet Our Tutors|Our Executive Team|Our Tutors') errors.push(`${w} headings: ${m.heads.join(' | ')}`);
    if (m.executive !== 2 || m.tutors !== 9) errors.push(`${w} ${m.executive} in the executive team and ${m.tutors} tutors`);
    for (const q of m.people) {
      if (!q.loaded) errors.push(`${w} the photo of ${q.name} did not load`);
      if (q.face[0] !== q.face[1]) errors.push(`${w} the picture of ${q.name} is ${q.face.join('x')}`);
      if (!q.photo && q.letter !== q.name[0]) errors.push(`${w} ${q.name} shows "${q.letter}"`);
      if (q.textOut) errors.push(`${w} text touches the edge of ${q.name}'s card`);
    }
    // cards that share a row are the same height
    const rows = {};
    for (const q of m.people) (rows[q.card[1]] = rows[q.card[1]] || []).push(q);
    for (const row of Object.values(rows)) if (new Set(row.map(q => q.card[3])).size > 1) errors.push(`${w} cards in one row differ in height: ${row.map(q => q.name + ' ' + q.card[3]).join(', ')}`);
    if (m.sideways > 0) errors.push(`${w} scrolls sideways by ${m.sideways}px`);
    if (m.outside) errors.push(`${w} ${m.outside} things stick out of the page`);
    if (m.teamLink !== '/about-us/#team' || !m.hasTeam) errors.push(`${w} "Our Team" in the footer leads to "${m.teamLink}"`);
    if (m.h1Top > 110) errors.push(`${w} the first heading starts ${m.h1Top}px under the header`);

    if (w === 1440 || w === 390) {
      await p.screenshot({ path: `${out}/about-${w}.png` });
      await p.screenshot({ path: `${out}/about-${w}-full.png`, fullPage: true });
    }
    await ctx.close();
  }
  await b.close();
  console.log('about errors', JSON.stringify(errors, null, 1));
})();
