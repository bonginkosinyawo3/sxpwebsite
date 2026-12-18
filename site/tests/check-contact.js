// Checks the theme's Contact Us page (WordPress stand-in, port 8771). There is no mock of this page,
// so this looks at the page itself, at five screen sizes:
//   the heading, the three ways to reach us with the right links, and the form with its three boxes;
//   two columns on a laptop and one on a phone; nothing sticks out and nothing scrolls sideways;
//   the page after a problem shows a line under each box, in the soft red; the page after sending says so;
//   "Contact Us" in the footer leads here; and no errors from the page.
// What happens once the form reaches the server is checked in register-cases.js.
// Usage: node check-contact.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const out = process.argv[2];
const BASE = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const errors = [];
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    for (const [file, name] of [['contact-us.html', 'contact'], ['contact-errors.html', 'contact-lines'], ['contact-sent.html', 'contact-sent']]) {
      const p = await ctx.newPage();
      p.on('console', m => m.type() === 'error' && errors.push(`${w} ${name} console: ${m.text()}`));
      p.on('pageerror', e => errors.push(`${w} ${name} error: ${e.message}`));
      p.on('requestfailed', r => errors.push(`${w} ${name} did not load: ${r.url()}`));
      await p.goto(BASE + file);
      await p.waitForLoadState('networkidle');
      const m = await p.evaluate(() => {
        const box = e => e.getBoundingClientRect();
        const left = document.querySelector('.contact .row > div'), panel = document.querySelector('.contact .panel');
        return {
          h1: document.querySelector('main h1').textContent,
          ways: [...document.querySelectorAll('.ways > *')].map(e => (e.getAttribute('href') || '-') + ' ' + e.textContent.trim()),
          boxes: [...document.querySelectorAll('.contact form [name]:not([type="hidden"])')].filter(e => !e.closest('.hp')).map(e => e.name).join(),
          button: (document.querySelector('.contact form button') || { textContent: '' }).textContent.trim(),
          lines: [...document.querySelectorAll('.contact .err')].filter(e => !e.hidden).map(e => e.textContent + ' ' + getComputedStyle(e).color),
          sent: (document.querySelector('.contact .panel.done h2') || { textContent: '' }).textContent,
          side: Math.round(box(panel).left - box(left).right),
          below: Math.round(box(panel).top - box(left).bottom),
          panelWidth: Math.round(box(panel).width),
          sideways: document.documentElement.scrollWidth - innerWidth,
          outside: [...document.querySelectorAll('main *')].filter(e => { const r = box(e); return r.width && !e.closest('.hp') && (r.left < -1 || r.right > innerWidth + 1); }).length,
          font: getComputedStyle(document.querySelector('.contact textarea, .contact .panel h2')).fontFamily.split(',')[0],
          footerLink: [...document.querySelectorAll('footer a')].filter(a => a.textContent === 'Contact Us').map(a => a.getAttribute('href')).join(),
          h1Top: Math.round(box(document.querySelector('main h1')).top - box(document.querySelector('header')).bottom),
          hpSeen: (() => { const r = box(document.querySelector('.hp') || document.body); return document.querySelector('.hp') ? r.right > 0 : false; })(),
        };
      });
      if (m.h1 !== 'Contact Us') errors.push(`${w} ${name} heading: ${m.h1}`);
      if (m.ways.join(' | ') !== 'https://wa.me/27638818244 063 881 8244 | mailto:sciencexpertstutoring@gmail.com sciencexpertstutoring@gmail.com | - Observatory, Cape Town') errors.push(`${w} ${name} ways to reach us: ${m.ways.join(' | ')}`);
      if (name !== 'contact-sent' && (m.boxes !== 'name,email,message' || m.button !== 'Send Message')) errors.push(`${w} ${name} form: ${m.boxes}, button "${m.button}"`);
      if (name === 'contact' && m.lines.length) errors.push(`${w} lines show on a fresh page: ${m.lines.join(' | ')}`);
      if (name === 'contact-lines' && m.lines.join(' | ') !== 'Enter your name. rgb(184, 67, 58) | This email address does not look right. rgb(184, 67, 58) | Write your message. rgb(184, 67, 58)') errors.push(`${w} lines after a problem: ${m.lines.join(' | ')}`);
      if (name === 'contact-sent' && (m.sent !== 'Message Sent' || m.boxes)) errors.push(`${w} after sending: "${m.sent}", boxes ${m.boxes}`);
      if (w >= 1024 ? m.side < 24 : m.below < 24) errors.push(`${w} ${name} layout: panel ${m.side}px to the side, ${m.below}px below`);
      if (m.panelWidth < Math.min(w - 2 * 72, 300)) errors.push(`${w} ${name} the panel is ${m.panelWidth}px wide`);
      if (m.sideways > 0) errors.push(`${w} ${name} scrolls sideways by ${m.sideways}px`);
      if (m.outside) errors.push(`${w} ${name} ${m.outside} things stick out of the page`);
      if (m.font !== 'Arial') errors.push(`${w} ${name} font: ${m.font}`);
      if (m.footerLink !== '/contact-us/') errors.push(`${w} "Contact Us" in the footer leads to "${m.footerLink}"`);
      if (m.h1Top > 110) errors.push(`${w} ${name} the heading starts ${m.h1Top}px under the header`);
      if (m.hpSeen) errors.push(`${w} ${name} the box for programs can be seen`);
      if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/${name}-${w}.png`, fullPage: name === 'contact' });
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  console.log('contact errors', JSON.stringify(errors, null, 1));
})();
