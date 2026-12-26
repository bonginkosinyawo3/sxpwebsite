// Draws the course banners: the picture on top of a course's card (owner, 26 Dec: "redesign the images to look more
// opulent subtle but clear - eloquent and etiquette for a banner for a course").
//
// Usage, from the repo's root:
//   node assets/programme-pictures/banners.js <serif font file, woff2> mock/img/courses [only: a key or "sample"]
// then python3 site/build.py, which copies the banners into the theme. Needs Playwright (a browser draws them).
// The serif is Playfair Display 600 (SIL Open Font License; "npm pack @fontsource/playfair-display" holds the file,
// files/playfair-display-latin-600-normal.woff2). It is used to draw the pictures only and is not kept in the repo.
//
// One banner for each of the owner's class programme pictures in assets/programme-pictures/2027, named by the
// course's key (caps-11-mathematics.jpg). Every colour comes from the subject's colour in context/brand.md.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const SUBJECTS = {            // the owner's word for the subject: [the site's name for it, its colour]
  'Maths': ['Mathematics', '#3f86dc'],
  'Physical Sciences': ['Physical Sciences', '#8a63d2'],
  'Life Sciences': ['Life Sciences', '#3d9f70'],
  'Accounting': ['Accounting', '#d85a5a'],
  'Geography': ['Geography', '#b98a2e'],
  'Economics': ['Economics', '#d9619e'],
};

// Colour: every shade is the subject's own hue at a chosen lightness and strength (OKLCH), kept inside what a screen shows.
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const unlin = v => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)));
function hueOf(hex) {
  const [r, g, b] = hex.match(/[0-9a-f]{2}/gi).map(h => lin(parseInt(h, 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [Math.atan2(bb, a), Math.hypot(a, bb)];
}
function shade(L, C, h) {
  const rgb = c => { const a = c * Math.cos(h), b = c * Math.sin(h); const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
  const ok = v => v.every(x => x >= -0.0005 && x <= 1.0005);
  let c = C; if (!ok(rgb(c))) { let lo = 0, hi = C; for (let n = 0; n < 14; n++) { const mid = (lo + hi) / 2; ok(rgb(mid)) ? lo = mid : hi = mid; } c = lo; }
  return '#' + rgb(c).map(v => unlin(v).toString(16).padStart(2, '0')).join('');
}

// The subject's emblem: fine lines inside the round field on the right. cx, cy is the field's centre.
const cx = 1238, cy = 450;
const P = n => Math.round(n * 10) / 10;
const EMBLEMS = {
  // the golden rectangle and its spiral
  'Mathematics': () => {
    const u = 33, x0 = cx - 6.5 * u, y0 = cy - 4 * u, X = n => P(x0 + n * u), Y = n => P(y0 + n * u);
    return `<g class="fine"><rect x="${X(0)}" y="${Y(0)}" width="${13 * u}" height="${8 * u}"/><path d="M${X(8)} ${Y(0)}V${Y(8)}M${X(8)} ${Y(5)}H${X(13)}M${X(10)} ${Y(5)}V${Y(8)}M${X(8)} ${Y(6)}H${X(10)}M${X(9)} ${Y(5)}V${Y(6)}"/></g>
      <path class="line" d="M${X(0)} ${Y(8)}A${8 * u} ${8 * u} 0 0 1 ${X(8)} ${Y(0)}A${5 * u} ${5 * u} 0 0 1 ${X(13)} ${Y(5)}A${3 * u} ${3 * u} 0 0 1 ${X(10)} ${Y(8)}A${2 * u} ${2 * u} 0 0 1 ${X(8)} ${Y(6)}A${u} ${u} 0 0 1 ${X(9)} ${Y(5)}A${u} ${u} 0 0 1 ${X(10)} ${Y(6)}"/>`;
  },
  // an atom: three orbits, a nucleus and three electrons
  'Physical Sciences': () => {
    const rx = 214, ry = 80, dot = (rot, t) => { const a = rot * Math.PI / 180, x = rx * Math.cos(t), y = ry * Math.sin(t); return `<circle class="dot" cx="${P(cx + x * Math.cos(a) - y * Math.sin(a))}" cy="${P(cy + x * Math.sin(a) + y * Math.cos(a))}" r="9"/>`; };
    return [-30, 30, 90].map(r => `<ellipse class="line" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${cx} ${cy})"/>`).join('')
      + `<circle class="dot" cx="${cx}" cy="${cy}" r="17"/>` + dot(-30, 0.5) + dot(30, 2.7) + dot(90, 4.4);
  },
  // the double helix
  'Life Sciences': () => {
    const amp = 66, len = 484, turns = 2, n = 120, y0 = cy - len / 2; let a = '', b = '', rungs = '';
    for (let i = 0; i <= n; i++) { const t = i / n, y = y0 + t * len, x = amp * Math.sin(t * turns * 2 * Math.PI); a += (i ? 'L' : 'M') + P(cx + x) + ' ' + P(y); b += (i ? 'L' : 'M') + P(cx - x) + ' ' + P(y); }
    for (let k = 0; k < turns * 2; k++) for (const f of [0.26, 0.42, 0.58, 0.74]) { const t = (k + f) / (turns * 2), y = y0 + t * len, x = amp * Math.sin(t * turns * 2 * Math.PI); rungs += `M${P(cx - x)} ${P(y)}H${P(cx + x)}`; }
    return `<g transform="rotate(24 ${cx} ${cy})"><path class="fine" d="${rungs}"/><path class="line" d="${a}"/><path class="line" d="${b}"/></g>`;
  },
  // columns that rise, and the line that follows them
  'Accounting': () => {
    const hs = [92, 150, 128, 206, 262], w = 46, gap = 34, x0 = cx - (5 * w + 4 * gap) / 2, base = cy + 150; let bars = '', pts = [];
    hs.forEach((h, i) => { const x = x0 + i * (w + gap); bars += `<path class="line" d="M${P(x)} ${base}V${base - h + 8}a8 8 0 0 1 8 -8h${w - 16}a8 8 0 0 1 8 8V${base}"/>`; pts.push([x + w / 2, base - h - 46]); });
    return `<path class="fine" d="M${P(x0 - 34)} ${base}H${P(x0 + 5 * w + 4 * gap + 34)}"/>${bars}<path class="fine" d="M${pts.map(p => P(p[0]) + ' ' + P(p[1])).join('L')}"/>${pts.map(p => `<circle class="dot" cx="${P(p[0])}" cy="${P(p[1])}" r="7"/>`).join('')}`;
  },
  // a globe, leaning on its axis
  'Geography': () => {
    const r = 204; let par = '';
    for (const dy of [-136, -68, 0, 68, 136]) { const half = Math.sqrt(r * r - dy * dy); par += `M${P(cx - half)} ${cy + dy}H${P(cx + half)}`; }
    return `<g transform="rotate(-18 ${cx} ${cy})"><path class="fine" d="${par}M${cx} ${cy - r}V${cy + r}"/><ellipse class="fine" cx="${cx}" cy="${cy}" rx="${P(r * 0.36)}" ry="${r}"/><ellipse class="fine" cx="${cx}" cy="${cy}" rx="${P(r * 0.74)}" ry="${r}"/><circle class="line" cx="${cx}" cy="${cy}" r="${r}"/></g>`;
  },
  // supply and demand, and where they meet
  'Economics': () => {
    const x0 = cx - 196, y0 = cy + 176, x1 = cx + 204, y1 = cy - 190, ex = cx + 2, ey = cy - 4;
    return `<path class="line" d="M${x0} ${y1}V${y0}H${x1}"/>
      <path class="line" d="M${x0 + 44} ${y1 + 42}Q${cx - 50} ${cy + 40} ${x1 - 34} ${y0 - 58}"/><path class="line" d="M${x0 + 44} ${y0 - 50}Q${cx + 50} ${cy + 46} ${x1 - 40} ${y1 + 38}"/>
      <path class="fine dash" d="M${x0} ${ey}H${ex}V${y0}"/><circle class="dot" cx="${ex}" cy="${ey}" r="10"/>`;
  },
};

function page(subject, colour, grade, curric, serif) {
  const [h, c] = hueOf(colour), s = (L, k) => shade(L, c * k, h);
  const url = f => 'file://' + path.join(ROOT, f);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Banner Serif";src:url("file://${serif}") format("woff2");font-weight:600}
@font-face{font-family:"Banner Sans";src:url("${url('mock/fonts/inter-latin-600-normal.woff2')}") format("woff2");font-weight:600}
*{box-sizing:border-box;margin:0}
html,body{width:1600px;height:900px}
.b{position:relative;width:1600px;height:900px;overflow:hidden;background:linear-gradient(168deg,${s(0.985, 0.07)} 0%,${s(0.957, 0.17)} 100%)}
svg{position:absolute;inset:0;width:1600px;height:900px}
.field{fill:${s(0.925, 0.3)};opacity:.62}
.ring{fill:none;stroke:${s(0.62, 0.8)};stroke-width:2;opacity:.38}
.frame{fill:none;stroke:${s(0.62, 0.8)};stroke-width:2;opacity:.3}
.line{fill:none;stroke:${s(0.52, 0.95)};stroke-width:3.8;stroke-linecap:round;stroke-linejoin:round;opacity:.78}
.fine{fill:none;stroke:${s(0.52, 0.95)};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;opacity:.46}
.dash{stroke-dasharray:3 11}
.dot{fill:${s(0.52, 0.95)};opacity:.85}
.logo{position:absolute;left:112px;top:92px;height:130px}
.words{position:absolute;left:116px;bottom:104px;width:790px}
h1{font:600 122px/1.04 "Banner Serif",serif;letter-spacing:-.012em;color:${s(0.27, 0.32)}}
.rule{display:block;width:92px;height:4px;border-radius:2px;background:${colour};margin:38px 0 34px}
.meta{display:flex;align-items:center;gap:26px;font:600 43px/1 "Banner Sans",sans-serif;letter-spacing:.01em;color:${s(0.43, 0.9)}}
.meta i{width:2px;height:38px;background:${s(0.62, 0.8)};opacity:.5}
</style></head><body><div class="b">
<svg viewBox="0 0 1600 900" aria-hidden="true"><rect class="frame" x="44" y="44" width="1512" height="812" rx="20"/><circle class="field" cx="${cx}" cy="${cy}" r="276"/><circle class="ring" cx="${cx}" cy="${cy}" r="298"/>${EMBLEMS[subject]()}</svg>
<img class="logo" src="${url('mock/img/logo.svg')}" alt="">
<div class="words"><h1>${subject}</h1><span class="rule"></span><p class="meta"><span>Grade ${grade}</span><i></i><span>${curric}</span><i></i><span>2027</span></p></div>
</div></body></html>`;
}

(async () => {
  const [serif, out, only] = process.argv.slice(2);
  if (!serif || !out) { console.error('Usage: node banners.js <serif font file> <folder for the banners> [a key | sample]'); process.exit(1); }
  const src = path.join(__dirname, '2027');
  let jobs = fs.readdirSync(src).map(f => /^2027 (CAPS|IEB) Grade (\d+) (.+)\.jpg$/.exec(f)).filter(Boolean).map(m => {
    const sub = SUBJECTS[m[3]]; if (!sub) throw new Error('no subject for ' + m[0]);
    return { key: `${m[1].toLowerCase()}-${m[2]}-${sub[0].toLowerCase().replace(/ /g, '-')}`, curric: m[1], grade: m[2], subject: sub[0], colour: sub[1] };
  }).sort((a, b) => a.key < b.key ? -1 : 1);
  if (only === 'sample') jobs = jobs.filter(j => /^caps-12-/.test(j.key)); else if (only) jobs = jobs.filter(j => j.key === only);
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 0.75, javaScriptEnabled: false })).newPage();
  const tmp = path.join(out, '.banner.html');
  for (const j of jobs) {
    fs.writeFileSync(tmp, page(j.subject, j.colour, j.grade, j.curric, path.resolve(serif)));
    await p.goto('file://' + path.resolve(tmp)); await p.evaluate(() => document.fonts.ready).catch(() => {}); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(out, j.key + '.jpg'), type: 'jpeg', quality: 90 });
  }
  fs.unlinkSync(tmp); await b.close(); console.log(jobs.length + ' banners drawn');
})();
