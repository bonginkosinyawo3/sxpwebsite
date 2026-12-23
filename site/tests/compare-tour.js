// Compares the dashboard tour on the theme's Home (WordPress stand-in, port 8771) with the tour on the mock's
// dashboard.html (port 8765) at five screen sizes: started from Show Me Around, then step by step, the ring, the
// pop-up, its arrow, its words and its look must be the same on both, and the ring must sit round the part it names.
// The two run the same script (mock/partials/dash-tour.html, copied into the theme by site/build.py), so this
// mostly proves that the theme's page gives it the same parts, in the same places, with the same styles.
// Then what the tour must do on either: end with Done, Skip Tour or Escape and hand the keyboard back; keep the
// page still under it and follow its part if the page moves all the same; keep Tab inside the pop-up; let nothing
// under the dimmed page be clicked; hold up when the screen changes size.
// The parts, in order (owner, 23 Dec, "more comprehensive"): Home's four, each page of the menu (the side menu on a
// laptop, where the pop-up sits beside it; the bottom bar on a phone), the profile circle and the tour's own button.
// Back goes to the part before.
// How it starts: by itself on a first visit (the mock: once on a device, never with ?notour; the theme: when the
// page says so, see dash-cases.js for when it does), from ?tour=1 (the Help page's link), which is then taken off
// the address, and not at all otherwise. With JavaScript off the button is hidden.
// Usage: node compare-tour.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const { NEWS_AS_BUILT } = require('./dash-data.js');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [440, 870], [390, 844], [360, 740]];
const STEP = 1100;   // the page scrolls to the part (smoothly), the words change and the ring slides: all done well inside this

async function settle(p) {
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
}
// The tour as it stands: where the ring, the pop-up and its arrow are, what it says, the part it names, and where the keyboard is.
const state = p => p.evaluate(() => {
  const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const pop = document.querySelector('.tour-pop'), ring = document.querySelector('.tour-ring');
  if (!pop || pop.hidden) return null;
  const part = document.querySelector('[data-tour-on]');
  const at = document.activeElement;
  return { y: Math.round(scrollY), ring: box(ring), pop: box(pop), cls: pop.className, small: ring.classList.contains('small'), title: pop.querySelector('h4').textContent, arrow: Math.round(parseFloat(pop.querySelector('.arrow').style.left)),
    words: [...pop.querySelectorAll('.step, h4, p, button')].map(e => e.textContent).join(' | '), part: part ? box(part) : null,
    focus: at === pop ? 'pop' : (at.className || at.tagName), wide: document.documentElement.scrollWidth - innerWidth };
});
const near = (a, b) => a.length === b.length && a.every((x, k) => Math.abs(x - b[k]) <= 1);
// Where the ring belongs: 8px clear of its part all round, 6px for a small part (a link of the menu, the profile circle).
const round = s => { const d = s.small ? 6 : 8; return s.part ? [s.part[0] - d, s.part[1] - d, s.part[2] + 2 * d, s.part[3] + 2 * d] : []; };
// The parts by their titles: on a laptop with the side menu, and on a phone with the bottom bar.
const HOME = ['Your Next Live Lesson', 'Announcements', 'Your Courses', 'Live Lessons This Week'];
const TITLES = wide => [...HOME, ...(wide ? ['My Courses', 'Live Lessons', 'Timetable', 'Announcements', 'Assessments', 'Resources', 'Help'] : ['My Courses', 'Live Lessons', 'Timetable', 'More']), 'Your Account', 'Take The Tour Again'];
const look = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => { const s = getComputedStyle(e); return [s.position, s.zIndex, s.color, s.backgroundColor, s.fontFamily.split(',')[0], s.fontSize, s.fontWeight, s.lineHeight, s.borderRadius, s.boxShadow, s.padding, s.textDecorationLine, s.transform].join('|'); }), sel);
const open = p => p.evaluate(() => document.querySelectorAll('.tour-bg, .tour-ring, .tour-pop').length);
// Starts the tour from the button and waits for its first step.
async function start(p) { await p.click('button.tour-link'); await p.waitForTimeout(STEP); }

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const errors = [];
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    ctx.setDefaultTimeout(6000);
    const titles = TITLES(w > 900), total = titles.length;
    // the mock's Home as compare-dash.js sets it beside the theme's: no class plans, its announcements as the live site posts them
    await ctx.route(MOCK + 'data.js', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + '\n;SXP.timetable.forEach(function(s){delete s.plan;});' + NEWS_AS_BUILT }); });
    await ctx.route(/teams\.microsoft\.com|youtube|vimeo|sharepoint|\.mp4/, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>elsewhere</title>' }));
    const m = await ctx.newPage(), t = await ctx.newPage();
    const quiet = [];
    t.on('console', x => { if (x.type() === 'error') quiet.push(x.text()); });
    t.on('pageerror', x => quiet.push(String(x)));

    await m.goto(MOCK + 'dashboard.html?notour'); await t.goto(THEME + 'dash-home.html');
    await settle(m); await settle(t);
    // neither starts by itself: the mock was told not to, and the theme's learner has seen the tour
    await t.waitForTimeout(800);
    if (await open(m) || await open(t)) errors.push(`${w} the tour started by itself: mock ${await open(m)}, theme ${await open(t)}`);
    const button = await t.evaluate(() => { const x = document.querySelector('button.tour-link'); return [...x.children].filter(c => c.getClientRects().length).map(c => c.textContent).join(); });
    if (button !== (w <= 900 ? 'Tour' : 'Show Me Around')) errors.push(`${w} the button reads "${button}"`);

    // ----- step by step, the same on both -----
    await start(m); await start(t);
    let steps = 0;
    for (let n = 1; n <= total + 1; n++) {
      const a = await state(m), c = await state(t);
      if (!a || !c) { errors.push(`${w} step ${n}: the tour is not open (mock ${!!a}, theme ${!!c})`); break; }
      steps = n;
      const label = `${w} step ${n}`;
      if (!c.words.startsWith(`Step ${n} of ${total} | ${titles[n - 1]} | `)) errors.push(`${label} reads "${c.words}"`);
      // a page of the side menu has the pop-up beside it, to its right; one in the phone's bar has it above
      const menu = n > HOME.length && n <= total - 2;
      if (menu !== c.small && n <= total - 2) errors.push(`${label} the ring is ${c.small ? 'small' : 'not small'}`);
      if (menu && (w > 900 ? !(c.cls === 'tour-pop beside' && c.pop[0] > c.ring[0] + c.ring[2]) : c.cls !== 'tour-pop above')) errors.push(`${label} the pop-up is "${c.cls}" at ${c.pop}, the ring at ${c.ring}`);
      if (a.words !== c.words || a.cls !== c.cls) errors.push(`${label} differs: mock "${a.words}" ${a.cls} | theme "${c.words}" ${c.cls}`);
      if (!near(a.ring, c.ring) || !near(a.pop, c.pop) || Math.abs(a.arrow - c.arrow) > 1 || Math.abs(a.y - c.y) > 1) errors.push(`${label} is placed differently: mock ring ${a.ring} pop ${a.pop} arrow ${a.arrow} page at ${a.y} | theme ring ${c.ring} pop ${c.pop} arrow ${c.arrow} page at ${c.y}`);
      // the ring is 8px clear of its part all round, and the pop-up is whole on the screen
      for (const [who, s] of [['mock', a], ['theme', c]]) {
        if (!s.part || !near(s.ring, round(s))) errors.push(`${label} ${who}: the ring ${s.ring} is not round its part ${s.part}`);
        if (s.pop[0] < 0 || s.pop[1] < 0 || s.pop[0] + s.pop[2] > w || s.pop[1] + s.pop[3] > h) errors.push(`${label} ${who}: the pop-up ${s.pop} is not whole on the screen`);
        if (s.focus !== 'pop') errors.push(`${label} ${who}: the keyboard is on "${s.focus}", not on the pop-up`);
        if (s.wide > 0) errors.push(`${label} ${who}: the page scrolls sideways by ${s.wide}px`);
      }
      for (const sel of ['.tour-bg', '.tour-ring', '.tour-pop', '.tour-pop .arrow', '.tour-pop .step', '.tour-pop h4', '.tour-pop p', '.tour-pop .skip', '.tour-pop .go', '.tour-pop .tour-back', '.tour-pop .tour-next']) {
        const x = await look(m, sel), y = await look(t, sel);
        // the arrow is left out when the pop-up sits over its part, at the foot of the screen
        // and there is no Back on the first step
        if (x.length !== ((sel.endsWith('.arrow') && c.cls.endsWith(' over')) || (sel.endsWith('.tour-back') && n === 1) ? 0 : 1) || JSON.stringify(x) !== JSON.stringify(y)) errors.push(`${label} the look of ${sel} differs: mock ${JSON.stringify(x[0])} | theme ${JSON.stringify(y[0])}`);
      }
      if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/tour-${w}-${n}.png` });
      const last = /\| Done$/.test(c.words);
      if (last !== (n === total)) errors.push(`${label} the button reads "${c.words.split(' | ').pop()}"`);
      await m.click('.tour-next'); await t.click('.tour-next');
      await m.waitForTimeout(STEP); await t.waitForTimeout(100);
      if (last) break;
    }
    if (steps !== total) errors.push(`${w} the tour had ${steps} steps, not ${total}`);
    // Done ends it, and the keyboard is back on the button it started from
    const after = [await open(m), await open(t), await t.evaluate(() => document.activeElement.className)];
    if (after.join() !== '0,0,tour-link') errors.push(`${w} after Done: mock ${after[0]} parts left, theme ${after[1]}, keyboard on "${after[2]}"`);

    // ----- Back goes to the part before, and the first part has no Back -----
    await t.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await start(t);
    for (let n = 0; n < HOME.length; n++) { await t.click('.tour-next'); await t.waitForTimeout(STEP); }
    const fifth = await state(t);
    await t.click('.tour-back'); await t.waitForTimeout(STEP);
    const fourth = await state(t);
    if (!fifth || !fourth || fifth.title !== titles[4] || !fourth.words.startsWith(`Step 4 of ${total} | ${titles[3]} | `) || !near(fourth.ring, round(fourth)) || fourth.focus !== 'pop') errors.push(`${w} Back from step 5: "${fifth && fifth.words}" then "${fourth && fourth.words}", ring ${fourth && fourth.ring}, part ${fourth && fourth.part}`);
    for (let n = 0; n < 3; n++) { await t.click('.tour-back'); await t.waitForTimeout(STEP); }
    const first = await state(t);
    if (!first || !first.words.startsWith(`Step 1 of ${total} | `) || await t.evaluate(() => !!document.querySelector('.tour-back')) || await t.evaluate(() => document.querySelectorAll('[data-tour-on]').length) !== 1) errors.push(`${w} back at the first step: "${first && first.words}"`);
    await t.keyboard.press('Escape');
    if (await t.evaluate(() => document.querySelectorAll('[data-tour-on]').length)) errors.push(`${w} a part is still marked after the tour ended`);

    // ----- Skip Tour and Escape end it -----
    await t.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await start(t); await t.click('.tour-pop .skip');
    if (await open(t)) errors.push(`${w} Skip Tour does not end the tour`);
    await start(t); await t.keyboard.press('Escape');
    if (await open(t)) errors.push(`${w} Escape does not end the tour`);

    // ----- the page stays still under the tour -----
    await start(t);
    const y0 = await t.evaluate(() => Math.round(scrollY));
    await t.mouse.move(w / 2, 30); await t.mouse.wheel(0, 300); await t.waitForTimeout(300);
    for (const key of ['ArrowDown', 'PageDown', 'End', 'Space']) await t.keyboard.press(key);
    await t.waitForTimeout(500);
    let s = await state(t);
    if (!s || s.y !== y0 || !s.words.startsWith(`Step 1 of ${total}`)) errors.push(`${w} the page moved under the tour, or the tour changed: from ${y0} to ${s && s.y}, "${s && s.words}"`);
    // if the page moves all the same, the ring and the pop-up go with their part
    await t.evaluate(() => scrollBy({ top: 60, behavior: 'instant' })); await t.waitForTimeout(200);
    s = await state(t);
    if (!s || s.y !== y0 + 60 || !near(s.ring, round(s))) errors.push(`${w} after the page moved by 60px the ring ${s && s.ring} is not round its part ${s && s.part}`);
    await t.evaluate(() => scrollBy({ top: -60, behavior: 'instant' })); await t.waitForTimeout(200);

    // ----- nothing under the dimmed page can be clicked, and a click there leaves the tour open -----
    const address = t.url();
    for (const [x, y] of [[w - 30, 30], [20, h - 20], [w - 20, h / 2]]) {
      const onPop = await t.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('.tour-pop'), [x, y]);
      if (!onPop) await t.mouse.click(x, y);
    }
    await t.waitForTimeout(200);
    if (t.url() !== address || !(await state(t)) || await t.evaluate(() => !document.querySelector('.acct-menu').hidden || (document.querySelector('.more-sheet') && !document.querySelector('.more-sheet').hidden))) errors.push(`${w} a click on the dimmed page got through, or ended the tour`);

    // ----- the keyboard: Tab stays between the pop-up's two buttons, Enter presses the one it is on -----
    const tabbed = [];
    for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) { await t.keyboard.press(key); tabbed.push(await t.evaluate(() => document.activeElement.className)); }
    if (tabbed.join() !== 'skip,btn btn-blue tour-next,skip,btn btn-blue tour-next,skip') errors.push(`${w} Tab and Shift+Tab went to: ${tabbed}`);
    const ringOn = await t.evaluate(() => { const c = getComputedStyle(document.activeElement); return [c.outlineStyle, c.outlineWidth].join(' '); });
    if (ringOn !== 'solid 2px') errors.push(`${w} the keyboard's place on Skip Tour does not show: ${ringOn}`);
    await t.keyboard.press('Tab'); await t.keyboard.press('Enter'); await t.waitForTimeout(STEP);
    s = await state(t);
    if (!s || !s.words.startsWith(`Step 2 of ${total}`) || s.focus !== 'pop') errors.push(`${w} Enter on Next: "${s && s.words}", keyboard on "${s && s.focus}"`);

    // ----- the screen changes size: the ring is still round its part and the pop-up whole on the screen -----
    const [w2, h2] = w > 900 ? [900, 700] : [h, w];
    await t.setViewportSize({ width: w2, height: h2 }); await t.waitForTimeout(500);
    s = await state(t);
    if (!s || !near(s.ring, round(s)) || s.pop[0] < 0 || s.pop[0] + s.pop[2] > w2 || s.pop[1] < 0) errors.push(`${w} at ${w2} by ${h2}: ring ${s && s.ring}, part ${s && s.part}, pop-up ${s && s.pop}`);
    if (w === 390) await t.screenshot({ path: `${out}/tour-${w}-sideways.png` });
    await t.setViewportSize({ width: w, height: h }); await t.waitForTimeout(300);
    await t.keyboard.press('Escape');
    if (await open(t)) errors.push(`${w} Escape does not end the tour at step 2`);

    // ----- how it starts on the live site -----
    // a first visit: the page says so, and the tour opens by itself
    await t.goto(THEME + 'dash-home-first.html'); await settle(t); await t.waitForTimeout(STEP);
    s = await state(t);
    if (!s || !s.words.startsWith(`Step 1 of ${total} | Your Next Live Lesson`)) errors.push(`${w} on a first visit the tour did not start by itself: "${s && s.words}"`);
    if (w === 1440 || w === 390) await t.screenshot({ path: `${out}/tour-first-${w}.png` });
    // asked for from Help: it opens, and ?tour=1 leaves the address
    await t.goto(THEME + 'dash-home.html?tour=1'); await settle(t); await t.waitForTimeout(STEP);
    s = await state(t);
    if (!s || !s.words.startsWith(`Step 1 of ${total}`) || /tour/.test(await t.evaluate(() => location.search))) errors.push(`${w} with ?tour=1: "${s && s.words}", the address ends "${await t.evaluate(() => location.search)}"`);
    await t.keyboard.press('Escape');
    // a learner with no next lesson, no announcements and no courses: the parts Home still has, then the menu and the rest
    await t.goto(THEME + 'dash-home-none-first.html'); await settle(t); await t.waitForTimeout(STEP);
    if (await open(t)) errors.push(`${w} with no courses yet the tour started by itself`);
    const few = await t.evaluate(() => [...document.querySelectorAll('[data-tour]')].filter(e => e.getClientRects().length).map(e => e.dataset.tourTitle));
    const fewer = few.length + total - HOME.length;
    if (few.join() !== 'Your Next Live Lesson,Your Courses,Live Lessons This Week') errors.push(`${w} with no courses yet Home's parts are: ${few}`);
    await start(t);
    s = await state(t);
    if (!s || !s.words.startsWith(`Step 1 of ${fewer} | Your Next Live Lesson`) || !near(s.ring, round(s))) errors.push(`${w} with no courses yet: "${s && s.words}", ring ${s && s.ring}, part ${s && s.part}`);
    await t.click('.tour-next'); await t.waitForTimeout(STEP);
    s = await state(t);
    if (!s || !s.words.startsWith(`Step 2 of ${fewer} | Your Courses`) || !near(s.ring, round(s)) || s.wide > 0) errors.push(`${w} with no courses yet, the second part: "${s && s.words}", ring ${s && s.ring}, part ${s && s.part}`);
    if (w === 390) await t.screenshot({ path: `${out}/tour-none-${w}.png` });
    for (let n = 2; n < fewer; n++) { await t.click('.tour-next'); await t.waitForTimeout(STEP); }
    s = await state(t);
    if (!s || !s.words.startsWith(`Step ${fewer} of ${fewer} | Take The Tour Again`) || !/\| Done$/.test(s.words)) errors.push(`${w} with no courses yet, the last part: "${s && s.words}"`);
    await t.click('.tour-next');
    if (await open(t)) errors.push(`${w} with no courses yet, Done does not end the tour`);

    if (quiet.length) errors.push(`${w} the page logged: ${quiet.slice(0, 3).join(' | ')}`);
    await ctx.close();

    // ----- how it starts on the mock: once on a device -----
    if (w === 1440 || w === 390) {
      const fresh = await b.newContext({ viewport: { width: w, height: h } });
      const p = await fresh.newPage();
      await p.goto(MOCK + 'dashboard.html'); await settle(p); await p.waitForTimeout(STEP);
      let x = await state(p);
      if (!x || !x.words.startsWith(`Step 1 of ${total}`)) errors.push(`${w} the mock's tour did not start on a first visit: "${x && x.words}"`);
      await p.click('.tour-pop .skip');
      await p.reload(); await settle(p); await p.waitForTimeout(STEP);
      if (await open(p)) errors.push(`${w} the mock's tour started again after it was skipped`);
      await p.goto(MOCK + 'dashboard.html?tour=1'); await settle(p); await p.waitForTimeout(STEP);
      x = await state(p);
      if (!x || /tour/.test(await p.evaluate(() => location.search))) errors.push(`${w} the mock with ?tour=1: open ${!!x}, the address ends "${await p.evaluate(() => location.search)}"`);
      await fresh.close();

      // with JavaScript off there is no tour, so no button
      const plain = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
      const q = await plain.newPage();
      await q.goto(THEME + 'dash-home-first.html'); await q.waitForLoadState('networkidle');
      if (await q.locator('button.tour-link').isVisible() || !(await q.locator('.avatar').isVisible())) errors.push(`${w} with JavaScript off the tour button shows, or the profile circle does not`);
      await plain.close();
    }
  }
  await b.close();
  console.log(`tour: errors ${JSON.stringify(errors, null, 1)}`);
  process.exit(errors.length ? 1 : 0);
})();
