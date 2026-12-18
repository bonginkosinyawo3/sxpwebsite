// Checks Join Our Team and the tutor application form in the browser (WordPress stand-in, port 8771).
// There is no mock of these pages, so this looks at the pages themselves, at five screen sizes:
//   the positions under the CAPS and IEB switch, the count, where each card leads, and both lists without JavaScript;
//   a position's page: its title, the two "Apply Now" buttons, Back, the three headings;
//   the form: one part on a screen, each part within one laptop screen and the footer off the first screen;
//   each part checks its questions before the next (lines in the soft red, the cursor on the first one);
//   the three file boxes (wrong kind, too big, the chosen file's name); Back, the browser's Back and Forward;
//   the form is sent once, from the last part, with its three files, and the button waits;
//   the pages the server draws after a problem and after sending; the form without JavaScript;
//   nothing sticks out, nothing scrolls sideways, and no errors from the pages.
// What happens once the form reaches the server is checked in join-cases.js.
// Usage: node check-join.js <folder for the screenshots>
const { chromium } = require('playwright');
require('./calm.js'); // less motion while boxes are measured
const fs = require('fs');
const path = require('path');
const out = process.argv[2];
const BASE = 'http://localhost:8771/';
const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 740]];
const RED = 'rgb(184, 67, 58)';

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // files to attach: three that are right, one of the wrong kind, one that is too big
  const files = path.join(out, 'join-files');
  fs.mkdirSync(files, { recursive: true });
  const file = (name, bytes) => { const f = path.join(files, name); fs.writeFileSync(f, bytes); return f; };
  const ID = file('my-id.pdf', '%PDF-1.4 test'), PHOTO = file('me.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])), CERT = file('matric.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]));
  const DOC = file('my-id.docx', 'not a pdf'), BIG = file('big.pdf', Buffer.alloc(8 * 1024 * 1024 + 10, 1));

  const errors = [];
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const posted = [];
    await ctx.route(u => u.pathname === '/tutor-application/', route => {
      const r = route.request();
      posted.push({ method: r.method(), type: r.headers()['content-type'] || '', body: (r.postDataBuffer() || Buffer.alloc(0)).toString('latin1') });
      // the answer comes after a moment, so the waiting button can be seen
      setTimeout(() => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>sent</title>sent' }), 400);
    });
    const watch = (p, label) => {
      p.on('pageerror', e => errors.push(`${w} ${label} pageerror ${e.message}`));
      p.on('console', x => x.type() === 'error' && errors.push(`${w} ${label} console ${x.text()}`));
      p.on('response', r => r.status() >= 400 && errors.push(`${w} ${label} ${r.status()} ${r.url()}`));
    };
    const open = async (address, label) => { const p = await ctx.newPage(); watch(p, label); await p.goto(BASE + address); await p.waitForLoadState('networkidle'); return p; };
    // what every page is asked: nothing sticks out, nothing scrolls sideways, the public font
    const sound = async (p, label) => {
      const m = await p.evaluate(() => ({
        sideways: document.documentElement.scrollWidth - innerWidth,
        outside: [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.hp') && getComputedStyle(e).position !== 'absolute' && (r.left < -1 || r.right > innerWidth + 1); }).length,
        font: getComputedStyle(document.querySelector('main h1, main h2')).fontFamily.split(',')[0],
      }));
      if (m.sideways > 0) errors.push(`${w} ${label} scrolls sideways by ${m.sideways}px`);
      if (m.outside) errors.push(`${w} ${label} ${m.outside} things stick out of the page`);
      if (m.font !== 'Arial') errors.push(`${w} ${label} font: ${m.font}`);
    };

    // ---------- the positions ----------
    let p = await open('join-our-team.html', 'positions');
    const list = () => p.evaluate(() => {
      const seen = e => !!e.getClientRects().length;
      const cards = [...document.querySelectorAll('a.job')].filter(seen);
      const tops = [...new Set(cards.map(c => Math.round(c.getBoundingClientRect().top)))];
      return {
        h1: document.querySelector('main h1').textContent,
        lead: document.querySelector('.jobs-page .lead').textContent.trim(),
        pressed: [...document.querySelectorAll('.jobs-page .toggle button')].filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.textContent.trim()).join(),
        count: [...document.querySelectorAll('.jobs-set .count')].filter(seen).map(e => e.textContent).join(' | '),
        cards: cards.length,
        first: cards[0] ? cards[0].getAttribute('href') + ' ' + cards[0].querySelector('h2').textContent + ' ' + cards[0].querySelector('span').textContent.trim() : '',
        across: cards.filter(c => Math.round(c.getBoundingClientRect().top) === tops[0]).length,
        cut: cards.filter(c => { const t = c.querySelector('h2'); return t.scrollWidth > t.clientWidth + 1; }).length,
        uneven: new Set(cards.map(c => Math.round(c.getBoundingClientRect().width))).size > 1,
        where: location.search,
        menu: [...document.querySelectorAll('header a, .menu a, nav a')].filter(a => a.textContent.trim() === 'Join Our Team').map(a => a.getAttribute('href'))[0] || '',
        footer: [...document.querySelectorAll('footer a')].filter(a => a.textContent.trim() === 'Become A Tutor').map(a => a.getAttribute('href')).join(),
      };
    });
    let m = await list();
    if (m.h1 !== 'Become Part Of The ScienceXperts Team' || m.lead !== "Want to make a positive impact while earning a few bucks? Join our team! We're just uni students who would love to get more helping hands to make the dream work!") errors.push(`${w} positions heading or sentence: "${m.h1}" "${m.lead}"`);
    if (m.pressed !== 'CAPS' || m.cards !== 10 || m.count !== '10 positions available for CAPS.') errors.push(`${w} positions open on ${m.pressed} with ${m.cards} cards, "${m.count}"`);
    if (m.first !== '/join-our-team/?job=caps-12-maths Gr. 12 CAPS Maths Tutor View Job') errors.push(`${w} the first card: ${m.first}`);
    if (m.across !== (w > 980 ? 3 : w > 640 ? 2 : 1)) errors.push(`${w} ${m.across} cards across`);
    if (m.cut || m.uneven) errors.push(`${w} positions: ${m.cut} titles are cut off${m.uneven ? ', the cards are not one width' : ''}`);
    if (m.menu !== '/join-our-team/' || m.footer !== '/join-our-team/') errors.push(`${w} "Join Our Team" in the menu leads to "${m.menu}", "Become A Tutor" in the footer to "${m.footer}"`);
    await sound(p, 'positions');
    if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/join-positions-${w}.png`, fullPage: true });
    await p.click('.jobs-page .toggle button[data-curric="ieb"]');
    m = await list();
    if (m.pressed !== 'IEB' || m.cards !== 5 || m.count !== '5 positions available for IEB.' || m.where !== '?curric=IEB') errors.push(`${w} after IEB: ${m.pressed}, ${m.cards} cards, "${m.count}", address ${m.where}`);
    if (!m.first.startsWith('/join-our-team/?job=ieb-12-life-sciences Gr. 12 IEB Life Sciences Tutor')) errors.push(`${w} the first IEB card: ${m.first}`);
    await p.click('.jobs-page .toggle button[data-curric="caps"]');
    m = await list();
    if (m.pressed !== 'CAPS' || m.cards !== 10 || m.where !== '?curric=CAPS') errors.push(`${w} back on CAPS: ${m.pressed}, ${m.cards} cards, address ${m.where}`);
    await p.close();
    p = await open('join-our-team-ieb.html', 'positions ieb');
    m = await list();
    if (m.pressed !== 'IEB' || m.cards !== 5) errors.push(`${w} a link to the IEB positions opens on ${m.pressed} with ${m.cards} cards`);
    await sound(p, 'positions ieb');
    await p.close();

    // ---------- a position ----------
    for (const [address, label, title, key, back] of [['join-position.html', 'position', 'Gr. 12 IEB Life Sciences Tutor', 'ieb-12-life-sciences', '/join-our-team/?curric=IEB'], ['join-position-long.html', 'position long', 'Gr. 10/11 CAPS Physical Sciences Tutor', 'caps-10-11-physical-sciences', '/join-our-team/']]) {
      p = await open(address, label);
      m = await p.evaluate(() => ({
        h1: document.querySelector('main h1').textContent,
        back: document.querySelector('main a.back').getAttribute('href') + ' ' + document.querySelector('main a.back').textContent,
        apply: [...document.querySelectorAll('main a.btn')].map(a => a.getAttribute('href') + ' ' + a.textContent.trim()),
        h2: [...document.querySelectorAll('main h2')].map(e => e.textContent).join(' | '),
        points: document.querySelectorAll('main ol > li').length + ' ' + document.querySelectorAll('.doc-summary li').length,
        box: getComputedStyle(document.querySelector('.doc-summary')).backgroundColor,
        section: getComputedStyle(document.querySelector('main section')).borderTopWidth,
        cut: (() => { const t = document.querySelector('main h1'); return t.scrollWidth > t.clientWidth + 1; })(),
        title: document.title,
      }));
      if (m.h1 !== title || m.title !== title + ' - ScienceXperts eTutoring') errors.push(`${w} ${label} title: "${m.h1}", tab "${m.title}"`);
      if (m.back !== back + ' Back') errors.push(`${w} ${label} Back: ${m.back}`);
      if (m.apply.join(' | ') !== `/tutor-application/?job=${key} Apply Now | /tutor-application/?job=${key} Apply Now`) errors.push(`${w} ${label} buttons: ${m.apply.join(' | ')}`);
      if (m.h2 !== 'About the Role | Requirements | A Bit About the Programme' || m.points !== '3 5') errors.push(`${w} ${label} headings "${m.h2}", points ${m.points}`);
      if (m.box !== 'rgb(255, 255, 255)' || m.section !== '0px' || m.cut) errors.push(`${w} ${label} look: requirements box ${m.box}, a border of ${m.section} round the page${m.cut ? ', the title is cut off' : ''}`);
      await sound(p, label);
      if ((w === 1440 || w === 390) && label === 'position') await p.screenshot({ path: `${out}/join-position-${w}.png`, fullPage: true });
      await p.close();
    }

    // ---------- the form ----------
    p = await open('tutor-application.html', 'form');
    const at = () => p.evaluate(() => {
      const seen = e => !!e.getClientRects().length;
      const on = [...document.querySelectorAll('.fstep')].filter(seen);
      const panel = on[0] ? on[0].querySelector('.panel').getBoundingClientRect() : { bottom: 0 };
      return {
        step: on.map(e => e.dataset.step).join(),
        bar: on[0] ? on[0].querySelector('.stepbar').textContent + ' ' + on[0].querySelector('h2').textContent : '',
        lines: [...document.querySelectorAll('#apply .err, #apply .msg')].filter(e => seen(e) && e.textContent).map(e => e.textContent),
        colours: [...new Set([...document.querySelectorAll('#apply .err, #apply .msg')].filter(e => seen(e) && e.textContent).map(e => getComputedStyle(e).color))].join(),
        focus: document.activeElement ? (document.activeElement.name || document.activeElement.id || document.activeElement.tagName) : '',
        over: Math.round(panel.bottom + scrollY - innerHeight),
        footer: Math.round(document.querySelector('footer').getBoundingClientRect().top + scrollY - innerHeight),
        where: location.search,
        buttons: on[0] ? [...on[0].querySelectorAll('.actions .btn')].map(x => x.textContent.trim()).join() : '',
      };
    });
    const press = async () => { await p.click('.fstep.on .actions .btn-blue'); await p.waitForTimeout(60); };
    const lineOf = name => p.evaluate(n => { const e = document.querySelector(`#apply [name="${n}"]`); const l = (e.closest('.field') || e.closest('.ticks')).querySelector('.err'); return l.hidden ? '' : l.textContent; }, name);
    // a part within one laptop screen, the footer never on the first screen
    const fits = async name => {
      const s = await at();
      if (w >= 1024 && s.over > 0) errors.push(`${w} "${name}" is ${s.over}px taller than one screen`);
      if (s.footer < 0) errors.push(`${w} "${name}": the footer shows on the first screen (${-s.footer}px of it)`);
      if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/join-form-${name}-${w}.png`, fullPage: w === 390 });
      await sound(p, `form ${name}`);
    };

    let s = await at();
    if (s.step !== 'personal' || s.bar !== 'Application, step 1 of 5 Personal Details' || s.buttons !== 'Continue' || s.lines.length) errors.push(`${w} the form opens on "${s.step}" "${s.bar}" buttons "${s.buttons}" lines ${s.lines}`);
    const backTo = await p.evaluate(() => document.querySelector('main a.back').getAttribute('href') + ' ' + document.querySelector('main a.back').textContent);
    if (backTo !== '/join-our-team/?curric=IEB Back to positions') errors.push(`${w} form Back: ${backTo}`);
    await fits('personal');

    // Continue with nothing filled in: a line under each question, the cursor on the first
    await press();
    s = await at();
    const EMPTY1 = ['Enter your name and surname.', 'Enter your birthday.', 'Enter your gender.', 'Enter your pronouns.', 'Enter your WhatsApp number.', 'Enter your email address.', 'Choose Yes or No.', 'Attach a copy of your ID or passport. A PDF, JPG or PNG file.', 'Attach a photo of yourself. A JPG or PNG file.'];
    if (s.step !== 'personal' || s.lines.join('|') !== EMPTY1.join('|') || s.colours !== RED || s.focus !== 'full_name') errors.push(`${w} an empty first part: on "${s.step}", cursor on ${s.focus}, colour ${s.colours}, lines ${s.lines.join(' | ')}`);
    if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/join-form-lines-${w}.png`, fullPage: true });
    await sound(p, 'form lines');
    // a line goes as soon as its box is typed in
    await p.fill('#a-name', 'Zanele Mokoena');
    if (await lineOf('full_name')) errors.push(`${w} the line under the name stays while typing`);
    // answers that are not right
    await p.fill('#a-day', '31'); await p.selectOption('[name="birth_month"]', '2'); await p.fill('[name="birth_year"]', '2004');
    await p.fill('#a-gender', 'Female'); await p.fill('#a-pronouns', 'she/her');
    await p.fill('#a-whatsapp', '082 555'); await p.fill('#a-cell', '12345'); await p.fill('#a-email', 'zanele-at-example');
    await p.selectOption('#a-citizen', 'yes');
    await p.setInputFiles('#a-id', DOC); await p.setInputFiles('#a-photo', ID);
    if (await lineOf('id_copy') !== 'Upload a PDF, JPG or PNG file.' || await lineOf('photo') !== 'Upload a JPG or PNG file.') errors.push(`${w} files of the wrong kind: "${await lineOf('id_copy')}" "${await lineOf('photo')}"`);
    await press();
    s = await at();
    const WRONG1 = ['This date does not look right.', 'Enter the full number, with at least 10 digits.', 'Enter the full number, with at least 10 digits.', 'This email address does not look right.', 'Upload a PDF, JPG or PNG file.', 'Upload a JPG or PNG file.'];
    if (s.step !== 'personal' || s.lines.join('|') !== WRONG1.join('|') || s.focus !== 'whatsapp_phone') errors.push(`${w} wrong answers in the first part: on "${s.step}", cursor on ${s.focus}, lines ${s.lines.join(' | ')}`);
    await p.setInputFiles('#a-id', BIG);
    if (await lineOf('id_copy') !== 'The file is too big. The limit is 8 MB.') errors.push(`${w} a file that is too big: "${await lineOf('id_copy')}"`);
    // right answers
    await p.selectOption('[name="birth_month"]', '3'); await p.fill('#a-day', '14');
    await p.fill('#a-whatsapp', '082 555 0199'); await p.fill('#a-cell', ''); await p.fill('#a-email', 'zanele@example.com');
    await p.setInputFiles('#a-id', ID); await p.setInputFiles('#a-photo', PHOTO);
    const boxes = await p.evaluate(() => [...document.querySelectorAll('.fstep.on .upload span')].map(e => e.innerText.replace(/\n/g, ' / ')).join(' | '));
    if (boxes !== 'my-id.pdf / Choose another file | me.jpg / Choose another file') errors.push(`${w} the file boxes after choosing: ${boxes}`);
    await fits('personal-filled');
    // Enter in a box counts as Continue
    await p.focus('#a-name'); await p.keyboard.press('Enter'); await p.waitForTimeout(60);
    s = await at();
    if (s.step !== 'university' || s.bar !== 'Application, step 2 of 5 University Details' || s.where !== '?step=university' || s.buttons !== 'Back,Continue' || s.lines.length) errors.push(`${w} after the first part: "${s.step}" "${s.bar}" address ${s.where} buttons "${s.buttons}" lines ${s.lines}`);
    if (posted.length) errors.push(`${w} the form was sent from the first part`);
    await fits('university');
    const labels = await p.evaluate(() => [...document.querySelectorAll('.fstep.on label[for]')].map(e => e.textContent).join(' | '));
    if (labels !== 'Current University Enrolled at for 2027 | Course/Degree of Study for 2027 | Current Year of Study for 2027 | Place of Residence for Academic Year 2027 | School Email') errors.push(`${w} the university questions: ${labels}`);

    // Back keeps what was typed; the browser's Back and Forward follow the parts, and Forward cannot pass the last part reached
    await p.click('.fstep.on .actions .btn-ghost'); await p.waitForTimeout(60);
    s = await at();
    if (s.step !== 'personal' || await p.inputValue('#a-name') !== 'Zanele Mokoena') errors.push(`${w} Back from the second part: "${s.step}", name "${await p.inputValue('#a-name')}"`);
    await press();
    await p.goBack(); await p.waitForTimeout(60);
    if ((await at()).step !== 'personal') errors.push(`${w} the browser's Back does not go back one part`);
    await p.goForward(); await p.waitForTimeout(60);
    if ((await at()).step !== 'university') errors.push(`${w} the browser's Forward does not go on one part`);

    await press();
    s = await at();
    if (s.step !== 'university' || s.lines.join('|') !== 'Enter your university.|Enter your course or degree.|Choose your year of study.|Enter your place of residence.|Enter the email you use at university.' || s.focus !== 'university') errors.push(`${w} an empty second part: on "${s.step}", cursor on ${s.focus}, lines ${s.lines.join(' | ')}`);
    await p.fill('#a-university', 'University of Cape Town'); await p.fill('#a-degree', 'MBChB'); await p.selectOption('#a-study-year', '3rd Year');
    await p.fill('#a-residence', 'Rondebosch'); await p.fill('#a-school-email', 'mknzan001@myuct.ac.za');
    await press();
    s = await at();
    if (s.step !== 'school' || s.bar !== 'Application, step 3 of 5 High School Details') errors.push(`${w} after the second part: "${s.step}" "${s.bar}" ${s.lines}`);
    await fits('school');
    await p.fill('#a-mark', '101'); await p.fill('#a-average', 'ninety');
    await press();
    s = await at();
    if (s.step !== 'school' || s.lines.join('|') !== 'Choose your curriculum.|Enter a number from 0 to 100.|Enter a number from 0 to 100.|Attach your Grade 12 certificate or statement. A PDF, JPG or PNG file.') errors.push(`${w} a third part that is not right: on "${s.step}", lines ${s.lines.join(' | ')}`);
    await p.selectOption('#a-curriculum', 'ieb'); await p.fill('#a-mark', '92%'); await p.fill('#a-average', '88,5'); await p.setInputFiles('#a-certificate', CERT);
    await press();
    s = await at();
    if (s.step !== 'tutoring' || s.bar !== 'Application, step 4 of 5 Tutoring Details') errors.push(`${w} after the third part: "${s.step}" "${s.bar}" ${s.lines}`);
    await fits('tutoring');
    const chosen = await p.evaluate(() => { const e = document.querySelector('#a-job'); return e.options[e.selectedIndex].textContent + ' of ' + (e.options.length - 1); });
    if (chosen !== 'Gr. 12 IEB Life Sciences Tutor of 15') errors.push(`${w} the position chosen from "Apply Now": ${chosen}`);
    await press();
    s = await at();
    if (s.step !== 'tutoring' || s.lines.join('|') !== 'Choose at least one subject.') errors.push(`${w} no subject ticked: on "${s.step}", lines ${s.lines.join(' | ')}`);
    await p.click('.fstep.on .opt:has(input[value="Accounting"])'); await p.click('.fstep.on .opt:has(input[value="Mathematics"])');
    const ticked = await p.evaluate(() => [...document.querySelectorAll('.fstep.on .opt.sel')].map(e => e.textContent.trim()).join() + ' ' + [...document.querySelectorAll('.fstep.on .err')].filter(e => !e.hidden).length);
    if (ticked !== 'Mathematics,Accounting 0') errors.push(`${w} after ticking two subjects: ${ticked}`);
    await press();
    s = await at();
    if (s.step !== 'final' || s.bar !== 'Application, step 5 of 5 Final Details' || s.buttons !== 'Back,Submit Application' || s.where !== '?step=final') errors.push(`${w} after the fourth part: "${s.step}" "${s.bar}" buttons "${s.buttons}" address ${s.where}`);
    // past experience is asked only of someone who has some
    const pastSeen = () => p.evaluate(() => !!document.querySelector('#past').getClientRects().length);
    if (await pastSeen()) errors.push(`${w} past experience is asked before the question is answered`);
    await press();
    s = await at();
    if (s.step !== 'final' || s.lines.join('|') !== 'Choose one of the two.|Choose a start date.|Tick the box to accept the Terms & Conditions and Privacy Policy.' || posted.length) errors.push(`${w} an empty last part: on "${s.step}", lines ${s.lines.join(' | ')}, sent ${posted.length}`);
    await p.click('.fstep.on .opt:has(input[value="yes"])');
    if (!await pastSeen() || await p.evaluate(() => document.querySelector('#past label').innerText.trim()) !== 'Describe Your Past Experience') errors.push(`${w} "Yes" does not ask for the past experience`);
    await fits('final');
    await p.fill('#a-start', '2020-01-15'); await p.check('#terms');
    await press();
    s = await at();
    if (s.lines.join('|') !== 'Describe your past experience.|Choose a date from today onwards.' || posted.length) errors.push(`${w} a last part that is not right: lines ${s.lines.join(' | ')}, sent ${posted.length}`);
    await p.click('.fstep.on .opt:has(input[value="first"])');
    if (await pastSeen()) errors.push(`${w} "This is my first time" still asks for past experience`);
    await p.click('.fstep.on .opt:has(input[value="yes"])');
    await p.fill('#a-past', 'I tutored Grade 11 Accounting for two years.');
    const start = `${new Date().getFullYear() + 1}-01-15`;
    await p.fill('#a-start', start);

    // the browser's Forward cannot pass the last part reached; a part changed to something wrong is opened again on sending
    await p.goBack(); await p.waitForTimeout(60);
    await p.selectOption('#a-job', '');
    await p.goForward(); await p.waitForTimeout(60);
    await p.goForward().catch(() => {}); await p.waitForTimeout(60);
    if ((await at()).step !== 'final') errors.push(`${w} Forward at the last part leaves it: ${(await at()).step}`);
    await press();
    s = await at();
    if (s.step !== 'tutoring' || s.lines.join('|') !== 'Choose a position.' || posted.length) errors.push(`${w} sending with an earlier part wrong: on "${s.step}", lines ${s.lines.join(' | ')}, sent ${posted.length}`);
    await p.selectOption('#a-job', 'ieb-12-life-sciences');
    await press();
    if ((await at()).step !== 'final') errors.push(`${w} Continue from the fourth part does not come back to the last`);

    // sent once, with everything, and the button waits
    // (the page cannot be asked anything while the form is on its way, so it notes the button itself, presses it
    // once more, and the note is read on the page that comes back)
    await p.evaluate(() => document.querySelector('#apply').addEventListener('submit', () => setTimeout(() => {
      const e = document.querySelector('#send');
      sessionStorage.setItem('waiting', e.textContent.trim() + ' ' + e.disabled);
      e.click();
    }, 50)));
    await p.click('#send', { noWaitAfter: true });
    await p.waitForFunction(() => document.title === 'sent', null, { timeout: 15000 }).catch(() => errors.push(`${w} the form did not go`));
    const waiting = await p.evaluate(() => sessionStorage.getItem('waiting'));
    if (waiting !== 'Sending true') errors.push(`${w} the button after sending: ${waiting}`);
    if (posted.length !== 1 || posted[0].method !== 'POST' || !posted[0].type.startsWith('multipart/form-data')) errors.push(`${w} sent ${posted.length} times as ${posted[0] && posted[0].method} ${posted[0] && posted[0].type}`);
    const body = posted[0] ? posted[0].body : '';
    const sentField = (name, value) => new RegExp(`name="${name.replace(/[[\]]/g, '\\$&')}"\\r\\n\\r\\n${value.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')}\\r\\n`).test(body);
    const want = { sxp_form: 'apply', full_name: 'Zanele Mokoena', birth_day: '14', birth_month: '3', birth_year: '2004', gender: 'Female', pronouns: 'she/her', whatsapp_phone: '082 555 0199', cell_phone: '', personal_email: 'zanele@example.com', citizen: 'yes', university: 'University of Cape Town', degree: 'MBChB', study_year: '3rd Year', residence: 'Rondebosch', school_email: 'mknzan001@myuct.ac.za', curriculum: 'ieb', subject_mark: '92%', average: '88,5', job: 'ieb-12-life-sciences', experience: 'yes', experience_text: 'I tutored Grade 11 Accounting for two years.', start_date: start, terms: '1', sxp_extra: '' };
    const missing = Object.entries(want).filter(([k, v]) => !sentField(k, v)).map(([k]) => k);
    if (missing.length || (body.match(/name="can_tutor\[\]"/g) || []).length !== 2 || !/name="sxp_t"\r\n\r\n\d+\.[a-f0-9]{32}/.test(body)) errors.push(`${w} what was sent lacks: ${missing.join()} (${(body.match(/name="can_tutor\[\]"/g) || []).length} subjects)`);
    for (const [box, name] of [['id_copy', 'my-id.pdf'], ['photo', 'me.jpg'], ['certificate', 'matric.png']]) if (!body.includes(`name="${box}"; filename="${name}"`)) errors.push(`${w} the file "${name}" was not sent`);
    await p.close();

    // ---------- what the server draws ----------
    p = await open('tutor-application-errors.html', 'form after a problem');
    s = await at();
    if (s.step !== 'personal' || s.lines.join('|') !== EMPTY1.join('|') || s.colours !== RED) errors.push(`${w} the page after an empty form: on "${s.step}", colour ${s.colours}, lines ${s.lines.join(' | ')}`);
    await sound(p, 'form after a problem');
    await p.close();
    p = await open('tutor-application-refused.html', 'form refused');
    s = await at();
    if (s.step !== 'personal' || s.lines.join('|') !== 'Something went wrong while sending the form. Please try again.|Attach this file again.|Attach this file again.' || s.colours !== RED) errors.push(`${w} a form that was refused: on "${s.step}", lines ${s.lines.join(' | ')}`);
    const keptValues = await p.evaluate(() => [document.querySelector('#a-name').value, document.querySelector('#a-university').value, document.querySelector('#a-job').value, document.querySelector('#a-past').value.length > 10, document.querySelector('#terms').checked, [...document.querySelectorAll('[name="can_tutor[]"]:checked')].length].join());
    if (keptValues !== 'Zanele Mokoena,University of Cape Town,ieb-12-life-sciences,true,true,2') errors.push(`${w} a form that was refused keeps: ${keptValues}`);
    if (s.footer < 0) errors.push(`${w} a form that was refused: the footer shows on the first screen`);
    if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/join-form-refused-${w}.png` });
    await sound(p, 'form refused');
    await p.close();
    p = await open('tutor-application-sent.html', 'form sent');
    m = await p.evaluate(() => ({ h2: document.querySelector('main .panel.done h2').textContent, sub: document.querySelector('main .panel.done .sub').textContent, link: document.querySelector('main .panel.done a.btn').getAttribute('href') + ' ' + document.querySelector('main .panel.done a.btn').textContent.trim(), form: !!document.querySelector('main form'), footer: Math.round(document.querySelector('footer').getBoundingClientRect().top - innerHeight) }));
    if (m.h2 !== 'Application Received' || m.sub !== "Thank you for applying. We've sent a confirmation to your email, and we will contact you about the next step." || m.link !== '/ Back to Home' || m.form) errors.push(`${w} the page after sending: "${m.h2}" "${m.sub}" ${m.link}${m.form ? ', with a form' : ''}`);
    if (m.footer < 0) errors.push(`${w} the page after sending: the footer shows on the first screen`);
    await sound(p, 'form sent');
    if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/join-form-sent-${w}.png` });
    await p.close();
    await ctx.close();

    // ---------- without JavaScript ----------
    const plain = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, javaScriptEnabled: false });
    p = await plain.newPage();
    await p.goto(BASE + 'join-our-team.html');
    m = await p.evaluate(() => ({ cards: [...document.querySelectorAll('a.job')].filter(e => e.getClientRects().length).length, counts: [...document.querySelectorAll('.jobs-set .count')].filter(e => e.getClientRects().length).length, sideways: document.documentElement.scrollWidth - innerWidth }));
    if (m.cards !== 15 || m.counts !== 2 || m.sideways > 0) errors.push(`${w} without JavaScript the positions show ${m.cards} cards under ${m.counts} lines, ${m.sideways}px sideways`);
    await p.goto(BASE + 'tutor-application.html');
    m = await p.evaluate(() => {
      const seen = e => !!e.getClientRects().length;
      return {
        parts: [...document.querySelectorAll('.fstep')].filter(seen).length,
        buttons: [...document.querySelectorAll('#apply button')].filter(seen).map(x => x.textContent.trim()).join(),
        past: seen(document.querySelector('#past')) + ' ' + document.querySelector('#past label').innerText.trim(),
        files: [...document.querySelectorAll('#apply input[type="file"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 10; }).length,
        sideways: document.documentElement.scrollWidth - innerWidth,
        outside: [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.hp') && (r.left < -1 || r.right > innerWidth + 1); }).length,
      };
    });
    if (m.parts !== 5 || m.buttons !== 'Submit Application' || m.past !== 'true Describe Your Past Experience (If Any)' || m.files !== 3) errors.push(`${w} without JavaScript the form shows ${m.parts} parts, buttons "${m.buttons}", past experience "${m.past}", ${m.files} file boxes to click`);
    if (m.sideways > 0 || m.outside) errors.push(`${w} without JavaScript the form scrolls sideways by ${m.sideways}px, ${m.outside} things stick out`);
    if (w === 1440 || w === 390) await p.screenshot({ path: `${out}/join-form-plain-${w}.png`, fullPage: true });
    await plain.close();
  }
  await b.close();
  fs.rmSync(files, { recursive: true, force: true });
  console.log('join our team errors', JSON.stringify(errors, null, 1));
})();
