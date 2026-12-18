// The site's soft transitions (owner, 18 Dec; the end of mock/styles.css and mock/dash.css), looked at with motion
// ON, on the mock (port 8765) and on the theme's pages (port 8771): the other browser checks all ask for less motion.
// What is checked is that the motion is there, is gentle, and always ends where it should:
//   a button changes colour slowly and gives a little while it is pressed, then comes back;
//   the Sign In list, the phone's menu, the account menu and a sheet fade in, end fully shown, and are gone
//   again after they close (nothing is left half shown, and nothing closed can be clicked);
//   a menu link still leads to its page, with the fade between pages;
//   and with "less motion" asked for, none of it runs.
// Usage: node check-motion.js <folder for the screenshots>
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2];
const MOCK = 'http://localhost:8765/';
const THEME = 'http://localhost:8771/';
fs.mkdirSync(out, { recursive: true });
const errors = [];

const style = (p, sel, props) => p.evaluate(([sel, props]) => { const e = document.querySelector(sel); if (!e) return 'missing'; const s = getComputedStyle(e); return props.map(k => s[k]).join('|'); }, [sel, props]);
const moving = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.getAnimations().length : -1; }, sel);
// an element that opens: it is moving just after the click, and then fully there
async function opens(label, p, sel) {
  if (await moving(p, sel) < 1) errors.push(`${label}: ${sel} does not fade in`);
  await p.waitForTimeout(700);
  const s = await style(p, sel, ['display', 'opacity', 'translate']);
  if (!/^(block|flex|grid)\|1\|(none|0px|0px 0px)$/.test(s)) errors.push(`${label}: ${sel} ends as ${s} once open`);
}
// an element that closes: still fading just after, then not drawn at all
async function closes(label, p, sel) {
  const mid = await style(p, sel, ['display', 'pointerEvents']);
  await p.waitForTimeout(700);
  const s = await style(p, sel, ['display']);
  if (s !== 'none') errors.push(`${label}: ${sel} is still ${s} after it closed`);
  return mid;
}

(async () => {
  const b = await chromium.launch();
  for (const [where, BASE, pages] of [['mock', MOCK, { home: 'index.html', dash: 'courses.html', other: 'timetable.html', live: 'live.html' }], ['theme', THEME, { home: 'index.html', dash: 'dash-courses.html', other: '', live: 'dash-live-open.html' }]]) {
    // ----- a laptop -----
    let ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    ctx.setDefaultTimeout(8000);
    let p = await ctx.newPage();
    const quiet = [];
    p.on('pageerror', x => quiet.push(String(x)));
    await p.goto(BASE + pages.home); await p.waitForLoadState('networkidle');
    // a button: slow colour, a slight give while pressed, back again afterwards
    let s = await style(p, '.hero .btn, .btn', ['transitionDuration', 'transitionProperty']);
    if (!/^0\.3s, 0\.3s, 0\.3s, 0\.3s, 0\.3s, 0\.3s, 0\.55s\|.*scale$/.test(s)) errors.push(`${where}: a button's transitions are ${s}`);
    const btn = p.locator('.btn').first();
    const box = await btn.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down(); await p.waitForTimeout(260);
    s = await btn.evaluate(e => getComputedStyle(e).scale);
    if (s !== '0.985') errors.push(`${where}: a pressed button's scale is ${s}`);
    await p.mouse.move(2, 2); await p.mouse.up(); await p.waitForTimeout(800);
    s = await btn.evaluate(e => getComputedStyle(e).scale);
    if (s !== 'none') errors.push(`${where}: a button stays at scale ${s} after it is let go`);
    // the Sign In list
    await p.click('.signin>button');
    await opens(`${where} Sign In`, p, '.signin .menu');
    await p.screenshot({ path: `${out}/motion-${where}-signin.png` });
    await p.mouse.click(700, 600);
    await closes(`${where} Sign In`, p, '.signin .menu');

    // the dashboard: the account menu, then a sheet
    await p.goto(BASE + pages.dash); await p.waitForLoadState('networkidle');
    await p.click('.topbar .avatar');
    await opens(`${where} account menu`, p, '.acct-menu');
    await p.keyboard.press('Escape');
    let mid = await closes(`${where} account menu`, p, '.acct-menu');
    if (mid !== 'block|none' && mid !== 'none|none') errors.push(`${where}: the account menu can still be clicked while it fades out (${mid})`);
    await p.goto(BASE + pages.live); await p.waitForLoadState('networkidle');
    const row = p.locator('[data-i], .lesson[role="button"], .lesson').first();
    await row.click();
    const sheet = '#class-sheet';
    await opens(`${where} Class Details`, p, sheet);
    s = await style(p, '#class-bg', ['display', 'opacity']);
    if (s !== 'block|1') errors.push(`${where}: the page behind a sheet ends as ${s}`);
    await p.screenshot({ path: `${out}/motion-${where}-sheet.png` });
    await p.keyboard.press('Escape');
    mid = await closes(`${where} Class Details`, p, sheet);
    if (!/\|none$/.test(mid)) errors.push(`${where}: a closing sheet can still be clicked (${mid})`);
    if ((await style(p, '#class-bg', ['display'])) !== 'none') errors.push(`${where}: the page stays dimmed after the sheet closed`);
    // the menu still leads to its page (the fade between pages must not get in the way of the next click)
    if (pages.other) {
      await p.click(`.side nav a[href="${pages.other}"]`);
      await p.waitForURL(new RegExp(pages.other.replace('.', '\\.')));
      await p.click(`.side nav a[href="${pages.dash}"]`);
      await p.waitForURL(new RegExp(pages.dash.replace('.', '\\.')));
    }
    if (quiet.length) errors.push(`${where}: the browser reported ${quiet.slice(0, 2).join(' / ')}`);
    await ctx.close();

    // ----- a phone: the menu slides in a little and fades, and is gone after closing -----
    ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    ctx.setDefaultTimeout(8000);
    p = await ctx.newPage();
    await p.goto(BASE + pages.home); await p.waitForLoadState('networkidle');
    await p.click('.hamburger');
    await opens(`${where} phone menu`, p, '.drawer-panel');
    await p.screenshot({ path: `${out}/motion-${where}-drawer.png` });
    await p.click('.drawer .close');
    await p.waitForTimeout(700);
    if ((await style(p, '.drawer', ['display'])) !== 'none') errors.push(`${where}: the phone's menu is still there after closing`);
    await ctx.close();

    // ----- less motion asked for: none of it runs -----
    ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    p = await ctx.newPage();
    await p.goto(BASE + pages.home); await p.waitForLoadState('networkidle');
    s = await style(p, '.btn', ['transitionProperty']);
    if (/scale/.test(s)) errors.push(`${where}: with less motion asked for, a button still has ${s}`);
    await p.click('.signin>button');
    if (await moving(p, '.signin .menu') > 0) errors.push(`${where}: with less motion asked for, the Sign In list still fades`);
    if ((await style(p, '.signin .menu', ['display', 'opacity'])) !== 'block|1') errors.push(`${where}: with less motion asked for, the Sign In list is not simply there`);
    await ctx.close();
  }
  await b.close();
  console.log(`motion errors ${JSON.stringify(errors, null, 1)}`);
})().catch(e => { console.log(`motion errors ${JSON.stringify(errors.concat('the check stopped: ' + String(e.stack || e).split('\n').filter(l => !/node_modules/.test(l)).slice(0, 5).join(' / ')), null, 1)}`); process.exit(0); });
