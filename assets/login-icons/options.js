// The option sets for the three log in icons (Parent, Learner, Team), drawn for the owner to choose from (26 Dec).
// The owner: "these icons are from another company's website, change the design to make our own - give me option
// sets first to choose from (5 or more) then i'll decide which one to take". Every drawing here is our own.
// Each option is shown enlarged, in the Log In menu at its real size, and in the log in page's switch.
//
// Usage, from the repo's root:   node assets/login-icons/options.js [out.png] [only these letters, e.g. ACE]
// It writes assets/login-icons/options.png unless told otherwise. Needs Playwright (a browser draws the sheet).
// The chosen set then replaces the icons in mock/partials/header.html (the menu and the phone drawer's choices) and
// mock/templates/login.html (the switch), and in the theme's header.php and page-log-in.php.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), fonts = path.join(ROOT, 'mock', 'fonts');
const out = path.resolve(process.argv[2] || path.join(__dirname, 'options.png')), only = process.argv[3];
// The logo's own shapes, for option C: its coloured paths in the file's order (four of the pages, then two of the cap)
const coloured = [...fs.readFileSync(path.join(ROOT, 'mock', 'img', 'logo.svg'), 'utf8').matchAll(/<path d="([^"]+)" fill="(#[0-9a-f]+)"/g)].map(m => ({ d: m[1], fill: m[2] })).filter(p => p.fill !== '#373951');
const logo = { pages: coloured.slice(0, 4), cap: coloured.slice(4, 6) };
const BLUE = '#2A72B2', DEEP = '#19578F', L_BLUE = '#3084b5', L_SKY = '#45b0e5', L_TEAL = '#25bdbe';

// A drawn line icon on a 24 grid; `w` is the line's weight
const line = (d, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const solid = d => `<svg viewBox="0 0 24 24" fill="currentColor">${d}</svg>`;
// The logo's own shapes: 'cap', 'pages' or both, in the logo's colours or (mono) in the colour of the words around them
const fromLogo = (which, box, mono) => `<svg viewBox="${box}">${which.flatMap(k => logo[k]).map(p => `<path d="${p.d}" fill="${mono ? 'currentColor' : p.fill}"/>`).join('')}</svg>`;

const D = {
  // people
  adultChild: '<circle cx="8.5" cy="6.8" r="3"/><path d="M3 20v-1.6a5.5 5.5 0 0 1 11 0V20"/><circle cx="18" cy="11.7" r="2.2"/><path d="M14.8 20v-.7a3.2 3.2 0 0 1 6.4 0V20"/>',
  group: '<circle cx="12" cy="7.4" r="2.9"/><path d="M7 19.6v-1.2a5 5 0 0 1 10 0v1.2"/><circle cx="4.9" cy="9.7" r="2"/><path d="M1.6 17.8v-.3a3.3 3.3 0 0 1 3.9-3.2"/><circle cx="19.1" cy="9.7" r="2"/><path d="M22.4 17.8v-.3a3.3 3.3 0 0 0-3.9-3.2"/>',
  personHeart: '<circle cx="9.5" cy="7.3" r="3.2"/><path d="M3.2 20v-.9a6.3 6.3 0 0 1 9-5.7"/><path d="M17.4 20.6s-3.4-2.1-3.4-4.5a1.85 1.85 0 0 1 3.4-1 1.85 1.85 0 0 1 3.4 1c0 2.4-3.4 4.5-3.4 4.5z"/>',
  // things
  book: '<path d="M12 7C10.1 5.6 7.500 4.900 3.800 4.900v12.600c3.700 0 6.300.7 8.200 2.100 1.900-1.400 4.500-2.100 8.200-2.100V4.900c-3.700 0-6.300.7-8.200 2.100z"/><path d="M12 7v12.600"/>',
  houseHeart: '<path d="M3.400 11.200L12 4l8.600 7.200"/><path d="M5.600 9.600V20h12.800V9.600"/><path d="M12 17.300s-2.900-1.800-2.900-3.900a1.600 1.600 0 0 1 2.900-1 1.600 1.600 0 0 1 2.900 1c0 2.100-2.900 3.900-2.900 3.900z"/>',
  pencil: '<path d="M4 20l1.200-4.600L16.200 4.400a2 2 0 0 1 2.800 0l.6.6a2 2 0 0 1 0 2.800L8.600 18.800z"/><path d="M14.300 6.300l3.400 3.400"/>',
  briefcase: '<rect x="3.300" y="7.600" width="17.400" height="12.200" rx="2.500"/><path d="M8.800 7.600V6.200a2 2 0 0 1 2-2h2.400a2 2 0 0 1 2 2v1.400"/><path d="M3.300 13.200h17.400"/><path d="M12 12v2.400"/>',
  backpack: '<path d="M6 10.800a6 6 0 0 1 12 0V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9.500 5.300v-.7a2.500 2.500 0 0 1 5 0v.7"/><rect x="9" y="13.600" width="6" height="4.200" rx="1.100"/><path d="M9.800 9.800h4.400"/>',
  screenPerson: '<rect x="3" y="4.300" width="18" height="12.600" rx="2.200"/><path d="M8.500 20.500h7M12 16.900v3.600"/><circle cx="12" cy="8.900" r="1.800"/><path d="M8.800 13.900a3.200 3.200 0 0 1 6.400 0"/>',
  // filled
  adultChildSolid: '<circle cx="8" cy="6.300" r="3.300"/><path d="M2 20.500v-1.700a5.800 5.800 0 0 1 11.600 0v1.700z"/><circle cx="18.200" cy="11.700" r="2.400"/><path d="M14.600 20.500v-.5a3.600 3.600 0 0 1 7.200 0v.5z"/>',
  bookSolid: '<path d="M11 6.700C9.200 5.500 6.900 4.900 3.500 4.900a.5.5 0 0 0-.5.500v11.600a.5.500 0 0 0 .5.500c3.200 0 5.500.5 7.500 1.700z"/><path d="M13 6.700c1.800-1.200 4.100-1.800 7.500-1.800a.5.500 0 0 1 .5.500v11.600a.5.500 0 0 1-.5.500c-3.200 0-5.500.5-7.500 1.700z"/>',
  groupSolid: '<circle cx="12" cy="7.200" r="3"/><path d="M6.600 20v-1.400a5.400 5.400 0 0 1 10.800 0V20z"/><circle cx="4.900" cy="9.300" r="2.100"/><path d="M1.300 18.600v-.8a3.600 3.600 0 0 1 4.900-3.400c-.8 1.100-1.200 2.400-1.200 3.800v.4z"/><circle cx="19.100" cy="9.300" r="2.100"/><path d="M22.700 18.600v-.8a3.600 3.600 0 0 0-4.900-3.400c.8 1.100 1.200 2.400 1.200 3.800v.4z"/>',
};
// The heart of option C: two strokes in the logo's two colours, like its two pages
const heart = mono => `<svg viewBox="0 0 24 24" fill="none" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round"><path d="M11.200 20.200C6.800 17 3.400 14 3.400 9.900a4.300 4.300 0 0 1 7.800-2.500" stroke="${mono ? 'currentColor' : L_BLUE}"/><path d="M12.800 20.200c4.400-3.200 7.800-6.200 7.800-10.300a4.300 4.300 0 0 0-7.800-2.500" stroke="${mono ? 'currentColor' : L_TEAL}"/></svg>`;
const CAP = '296 141 216 139', MARK = '200 141 410 234';

// Each option: how a row of the menu looks (m), and what the log in page's switch shows beside the word (t; '' = the word alone)
const tile = (svg, bg, fg, r = 11) => `<span class="tile" style="background:${bg};color:${fg};border-radius:${r}px">${svg}</span>`;
const medal = svg => `<span class="medal">${svg}</span>`;
const letter = (ch, bg) => `<span class="tile letter" style="background:${bg};border-radius:10px">${ch}</span>`;
const plain = (svg, colour = BLUE) => `<span class="plain" style="color:${colour}">${svg}</span>`;
const OPTIONS = [
  { k: 'A', name: 'Fine Line', say: 'A parent and child, an open book, a team of people. Drawn by us in one thin blue line.',
    m: [plain(line(D.adultChild)), plain(line(D.book)), plain(line(D.group))], t: [line(D.adultChild, 2), line(D.book, 2), line(D.group, 2)] },
  { k: 'B', name: 'Soft Tiles', say: 'A home with a heart, a pencil, a work bag. Each sits on a soft blue tile, like the tiles on the dashboard.',
    m: [tile(line(D.houseHeart), '#e8f1fb', BLUE), tile(line(D.pencil), '#e8f1fb', BLUE), tile(line(D.briefcase), '#e8f1fb', BLUE)], t: [line(D.houseHeart, 2), line(D.pencil, 2), line(D.briefcase, 2)] },
  { k: 'C', name: 'From Our Logo', say: 'Made from the logo itself, in its own blue and teal: a heart in the two colours of the pages, the cap, and the full cap and pages.',
    m: [plain(heart(false)), `<span class="plain wide">${fromLogo(['cap'], CAP, false)}</span>`, `<span class="plain wide">${fromLogo(['cap', 'pages'], MARK, false)}</span>`], t: [heart(true), fromLogo(['cap'], CAP, true), fromLogo(['cap', 'pages'], MARK, true)], tLogo: true },
  { k: 'D', name: 'Letter Tiles', say: 'No drawings: the first letter of each on a blue tile, the way a subject shows on a course card.',
    m: [letter('P', BLUE), letter('L', BLUE), letter('T', BLUE)], t: ['', '', ''] },
  { k: 'E', name: 'Medallions', say: 'A caring adult, a school bag, a tutor on a screen. Fine lines inside a ring, in the style of the new course banners.',
    m: [medal(line(D.personHeart, 1.5)), medal(line(D.backpack, 1.5)), medal(line(D.screenPerson, 1.5))], t: [line(D.personHeart, 2), line(D.backpack, 2), line(D.screenPerson, 2)] },
  { k: 'F', name: 'Solid', say: 'The same ideas as A, filled in deep blue instead of outlined. Bolder and easier to see when small.',
    m: [plain(solid(D.adultChildSolid), DEEP), plain(solid(D.bookSolid), DEEP), plain(solid(D.groupSolid), DEEP)], t: [solid(D.adultChildSolid), solid(D.bookSolid), solid(D.groupSolid)], tSolid: true },
  { k: 'G', name: 'Words Only', say: 'No icons at all, only the three words with a small arrow. The calmest of the seven.',
    m: ['', '', ''], t: ['', '', ''], arrow: true },
].filter(o => !only || only.includes(o.k));
const WORDS = ['Parent', 'Learner', 'Team'];

const card = o => `<section>
  <h2>Option ${o.k}: ${o.name}</h2><p>${o.say}</p>
  ${o.arrow ? '' : `<div class="big">${WORDS.map((w, i) => `<figure><div>${o.m[i]}</div><figcaption>${w}</figcaption></figure>`).join('')}</div>`}
  <div class="pair">
    <div class="menu">${WORDS.map((w, i) => `<a>${o.m[i]}<span>${w}</span>${o.arrow ? '<svg class="go" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>' : ''}</a>`).join('')}</div>
    <div class="side">
      <div class="roles${o.tSolid ? ' solid' : ''}${o.tLogo ? ' logo' : ''}">${WORDS.map((w, i) => `<button${i === 1 ? ' class="on"' : ''}>${o.t[i]}${w}</button>`).join('')}</div>
      <small>The switch on the Log In page</small>
    </div>
  </div></section>`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Atkinson;src:url("file://${fonts}/atkinson-hyperlegible-next-latin-600-normal.woff2");font-weight:600}
@font-face{font-family:Atkinson;src:url("file://${fonts}/atkinson-hyperlegible-next-latin-700-normal.woff2");font-weight:700}
*{box-sizing:border-box}body{margin:0;padding:44px 44px 30px;background:#f4f7fc;font-family:Arial,Helvetica,sans-serif;color:#373951;width:1360px}
h1{margin:0 0 6px;font-size:30px;color:${DEEP}}body>p{margin:0 0 30px;font-size:18px;color:#5f617a}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:26px}
.big{display:flex;gap:14px;margin:0 0 24px}.big figure{flex:1;margin:0;padding:20px 0 14px;background:#f7f9fd;border-radius:14px;text-align:center}.big figure>div{height:96px;display:grid;place-items:center}.big figure>div>*{zoom:2}.big figcaption{margin-top:10px;font-size:14px;color:#8a92a6}
section{background:#fff;border:1px solid #e3e9f3;border-radius:18px;padding:26px 28px 28px}
h2{margin:0 0 8px;font-size:22px;color:${DEEP}}section p{margin:0 0 22px;font-size:16px;line-height:1.45;color:#5f617a;min-height:46px}
.pair{display:flex;gap:26px;align-items:flex-start}
.menu{flex:none;width:236px;background:#fff;border:1px solid #dfe6f2;border-radius:14px;box-shadow:0 12px 40px -20px rgba(25,87,143,.24);padding:8px}
.menu a{display:flex;align-items:center;gap:12px;padding:12px 16px;min-height:52px;border-radius:10px;font-weight:500;font-size:18px}
.plain{display:grid;place-items:center;width:26px;height:26px;flex:none}.plain svg{width:24px;height:24px;display:block}.plain.wide svg{width:28px;height:26px}
.tile{display:grid;place-items:center;width:38px;height:38px;flex:none}.tile svg{width:22px;height:22px;display:block}
.tile.letter{color:#fff;font:700 18px Atkinson,Arial}
.medal{display:grid;place-items:center;width:40px;height:40px;flex:none;border-radius:50%;background:#e9f1fb;box-shadow:0 0 0 3px #fff,0 0 0 4px #c5d8ee;color:${DEEP};margin:0 2px}.medal svg{width:21px;height:21px;display:block}
.go{margin-left:auto;width:18px;height:18px;fill:none;stroke:${BLUE};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.side{flex:1;min-width:0;padding-top:6px}
.roles{display:flex;gap:6px;padding:4px;background:#e9eef7;border-radius:12px;font-family:Atkinson,Arial}
.roles button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;border:0;border-radius:9px;background:none;font:600 15px Atkinson,Arial;color:#a2abbf}
.roles button svg{width:18px;height:18px;flex:none}
.roles.logo button svg{width:20px;height:18px}
.roles button.on{background:#fff;color:${DEEP};font-weight:700;box-shadow:0 1px 8px rgba(25,87,143,.098)}
small{display:block;margin-top:12px;font-size:14px;color:#8a92a6;text-align:center}
</style><h1>Log In Icons: Options To Choose From</h1><p>Each option shows its three icons enlarged, then the Log In menu at its real size and the switch on the Log In page.</p><main>${OPTIONS.map(card).join('')}</main>`;

(async () => {
  const page = path.join(__dirname, '.options.html'); fs.writeFileSync(page, html);
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, javaScriptEnabled: false })).newPage();
  await p.goto('file://' + page); await p.waitForTimeout(500); await p.screenshot({ path: out, fullPage: true }); await b.close(); fs.unlinkSync(page);
  console.log('drawn ' + OPTIONS.map(o => o.k).join(''));
})();
