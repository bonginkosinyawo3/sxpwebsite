// Draws the site's icon (owner, 26 Dec): the logo with our name inside a blue outline with slightly curved corners.
// It is what a browser tab, a bookmark and a phone's home screen show for the site, in place of WordPress's own icon.
//
// Usage, from the repo's root:   node assets/site-icon.js
// It writes the icon's sizes into the theme (assets/img/icons). Needs Playwright (a browser draws them).
//   icon-192.png, icon-512.png   the whole logo, name included; clear outside the outline (bookmarks, Android, WP Admin)
//   icon-32.png                  what a browser tab shows, 16 pixels wide: the cap and pages alone (see TAB below)
//   icon-180.png                 the whole logo, white to the edge with the outline set in: an iPhone or iPad cuts
//                                its own corners and paints anything clear black
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'site', 'wp-content', 'themes', 'sciencexperts', 'assets', 'img', 'icons');
const BLUE = '#2A72B2';                         // the site's main blue (context/brand.md)
const MARK = [206.4, 146.8, 397.2, 222.1];      // where the cap and pages sit inside the logo file, without the words

const file = fs.readFileSync(path.join(ROOT, 'mock', 'img', 'logo.svg'), 'utf8');
const WHOLE = file.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);   // the cap, the pages and the name under them
const inner = file.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
// A part of the logo, `width` wide, in the middle of the 512 square (`down` moves it lower)
const part = (box, width, down = 0) => { const h = width * box[3] / box[2]; return `<svg x="${(512 - width) / 2}" y="${(512 - h) / 2 + down}" width="${width}" height="${h}" viewBox="${box.join(' ')}">${inner}</svg>`; };
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">${body}</svg>`;
const clear = (line, logo) => svg(`<rect x="${line / 2}" y="${line / 2}" width="${512 - line}" height="${512 - line}" rx="${46 + line / 2}" fill="#fff" stroke="${BLUE}" stroke-width="${line}"/>${logo}`);
const solid = svg(`<rect width="512" height="512" fill="#fff"/><rect x="54" y="54" width="404" height="404" rx="44" fill="none" stroke="${BLUE}" stroke-width="20"/>${part(WHOLE, 330, 6)}`);
// TAB: a browser tab shows the icon 16 pixels wide, where the name is a grey smudge. So that one size is the cap and
// pages alone, larger, with a heavier outline. `node assets/site-icon.js name` draws it with the name instead, to compare.
const TAB = process.argv[2] === 'name' ? clear(36, part(WHOLE, 408, 6)) : clear(40, part(MARK, 384, 4));
const BIG = clear(24, part(WHOLE, 400, 6));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = path.join(OUT, '.icon.html');
  const b = await chromium.launch();
  for (const [name, size, doc, see] of [['icon-32.png', 32, TAB, true], ['icon-192.png', 192, BIG, true], ['icon-512.png', 512, BIG, true], ['icon-180.png', 180, solid, false]]) {
    const p = await (await b.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1, javaScriptEnabled: false })).newPage();
    fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:${size}px;height:${size}px;background:transparent}svg{display:block}</style>${doc}`);
    await p.goto('file://' + tmp); await p.waitForTimeout(120);
    await p.screenshot({ path: path.join(OUT, name), omitBackground: see });
    await p.context().close();
  }
  fs.unlinkSync(tmp); await b.close(); console.log('4 icon sizes drawn in ' + path.relative(ROOT, OUT));
})();
