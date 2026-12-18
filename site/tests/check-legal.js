// Checks the four legal pages of the theme (WordPress stand-in, port 8771). There is no mock of these pages,
// so this looks at the pages themselves, at five screen sizes:
//   the title, and the words on the page being the words of the policy's file in the theme's content folder;
//   one column, no wider than it should be, with nothing sticking out and no sideways scrolling;
//   the table in the Privacy Policy as three columns on a laptop and stacked rows on a phone;
//   the footer leading to all four pages; and no errors from the page.
// Usage: node check-legal.js <theme folder> <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const theme = process.argv[2];
const out = process.argv[3];
const THEME = 'http://localhost:8771/';
const PAGES = {
  'terms-and-conditions': 'Terms & Conditions',
  'privacy-policy': 'Privacy Policy',
  'cancellation-policy': 'Cancellation Policy',
  'refund-policy': 'Refund Policy',
};
const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]];
const words = s => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const errors = [];
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    for (const [slug, title] of Object.entries(PAGES)) {
      const p = await ctx.newPage();
      const at = `${w} ${slug}`;
      p.on('console', m => m.type() === 'error' && errors.push(`${at} console: ${m.text()}`));
      p.on('pageerror', e => errors.push(`${at} error: ${e.message}`));
      p.on('requestfailed', r => errors.push(`${at} did not load: ${r.url()}`));
      await p.goto(THEME + slug + '.html');
      await p.waitForLoadState('networkidle');

      // the title, and the words
      const h1 = await p.locator('main h1').innerText();
      if (h1 !== title) errors.push(`${at} title is "${h1}"`);
      const file = fs.readFileSync(`${theme}/content/${slug}.html`, 'utf8');
      const want = words(title + ' ' + file);
      const got = words(await p.evaluate(() => document.querySelector('main .col').innerHTML));
      if (got !== want) errors.push(`${at} the words on the page are not the words of the file`);

      // one column, nothing sticking out, no sideways scrolling
      const m = await p.evaluate(() => {
        const col = document.querySelector('.doc .col').getBoundingClientRect();
        // on a phone the table's heading row is kept for screen readers only, clipped to one pixel: not counted
        const clipped = e => { const t = e.closest('thead'); return t && t.getBoundingClientRect().height <= 1; };
        const outside = [...document.querySelectorAll('.doc .col *')].filter(e => {
          if (clipped(e)) return false;
          const r = e.getBoundingClientRect();
          return r.width && (r.left < col.left - 1 || r.right > col.right + 1);
        }).map(e => e.tagName.toLowerCase() + ' "' + e.textContent.trim().slice(0, 30) + '"');
        const sizeOf = sel => { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
        return {
          col: [Math.round(col.left), Math.round(col.width), Math.round(innerWidth - col.right)],
          outside,
          sideways: document.documentElement.scrollWidth - innerWidth,
          text: sizeOf('.doc .col>p:not(.doc-meta)'),
          h1Top: Math.round(document.querySelector('main h1').getBoundingClientRect().top),
          headerBottom: Math.round(document.querySelector('header').getBoundingClientRect().bottom),
        };
      });
      if (m.col[1] > 760) errors.push(`${at} the column is ${m.col[1]}px wide`);
      if (Math.abs(m.col[0] - m.col[2]) > 1) errors.push(`${at} the column is not centred: ${m.col[0]}px left, ${m.col[2]}px right`);
      if (m.outside.length) errors.push(`${at} sticks out of the column: ${m.outside.slice(0, 3).join(', ')}`);
      if (m.sideways > 0) errors.push(`${at} scrolls sideways by ${m.sideways}px`);
      if (m.text < 17) errors.push(`${at} the text is ${m.text}px`);
      if (m.h1Top - m.headerBottom > 110) errors.push(`${at} the title starts ${m.h1Top - m.headerBottom}px under the header`);

      // the table: columns on a laptop, stacked on a phone
      if (slug === 'privacy-policy') {
        const t = await p.evaluate(() => {
          const rows = [...document.querySelectorAll('.doc tbody tr')];
          const first = rows[0];
          const cells = [...first.children].map(c => c.getBoundingClientRect());
          const label = getComputedStyle(first.children[1], '::before').content;
          const head = document.querySelector('.doc thead').getBoundingClientRect();
          return { rows: rows.length, sideBySide: cells[1].left > cells[0].right - 1, label, headHeight: Math.round(head.height) };
        });
        if (t.rows !== 4) errors.push(`${at} the table has ${t.rows} rows`);
        if (w > 720 && (!t.sideBySide || t.headHeight < 20)) errors.push(`${at} the table is not in columns`);
        if (w <= 720 && (t.sideBySide || t.label !== '"Why we collect it"' || t.headHeight > 1)) errors.push(`${at} the table is not stacked: ${JSON.stringify(t)}`);
        if (w === 1440 || w === 390) await p.locator('.doc table').screenshot({ path: `${out}/legal-table-${w}.png` });
      }

      // the footer leads to all four pages
      const foot = await p.evaluate(() => [...document.querySelectorAll('footer .legal a')].map(a => a.textContent + ' ' + a.getAttribute('href')));
      const wantFoot = ['Privacy Policy /privacy-policy/', 'Terms & Conditions /terms-and-conditions/', 'Cancellation Policy /cancellation-policy/', 'Refund Policy /refund-policy/'];
      if (foot.join() !== wantFoot.join()) errors.push(`${at} footer links: ${foot.join(' | ')}`);

      if (w === 1440 || w === 390) {
        await p.screenshot({ path: `${out}/legal-${slug}-${w}.png` });
        if (slug === 'cancellation-policy') await p.screenshot({ path: `${out}/legal-${slug}-${w}-full.png`, fullPage: true });
      }
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  console.log('legal errors', JSON.stringify(errors, null, 1));
})();
