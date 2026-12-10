// Draws, with the WordPress stand-in (shim.php), the Register and Contact Us pages the browser checks open:
// the plain pages, the pages the server answers with after a problem, and "Registration Successful".
// Each little story has its own site (a db file), as in register-cases.js.
// Usage: node site/tests/render-register.js <theme folder> <folder the pages go to>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, root] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const work = path.join(root, '..', 'register-sites');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

let failed = 0;
function draw(slug, file, site, args = []) {
  const db = path.join(work, site + '.json');
  const run = spawnSync('php', [shim, theme, 'named', path.join(root, file), `slug=${slug}`, `db=${db}`, ...args], { encoding: 'utf8' });
  if (run.status !== 0) { failed++; console.log(`errors: ${file} gave a PHP notice or stopped: ${run.stderr.trim().slice(0, 300)}`); }
  return JSON.parse(fs.readFileSync(db, 'utf8'));
}
const drawn = () => { const t = Math.floor(Date.now() / 1000) - 30; return `post=sxp_t:${t}.${crypto.createHash('md5').update('shim' + 'sxp-form-' + t).digest('hex')}`; };
const post = fields => Object.entries(fields).map(([k, v]) => `post=${k}:${v}`);
const DETAILS = { learner_first: 'Thabo', learner_last: 'Nkosi', learner_email: 'thabo@example.com', learner_phone: '082 555 0101', parent_name: 'Nomsa Nkosi', parent_phone: '083 555 0102', parent_email: 'nomsa@example.com', terms: '1' };
const tokenOf = site => Object.values(site.meta)[0]._sxp_token;

// A live key and no banking details: the page as the mock shows it (Pay Online chosen, bank "TBD").
draw('register', 'register.html', 'plain', ['key=live']);
draw('register', 'register-proof.html', 'plain', ['key=live', 'get=step:proof']);
draw('register', 'register-nokey.html', 'nokey', ['bank', 'get=step:form']);
draw('register', 'register-testkey.html', 'testkey', ['key=test', 'bank', 'get=step:form']);
draw('register', 'register-form-errors.html', 'problems', [...post({ sxp_form: 'register', learner_first: 'Thabo', learner_email: 'thabo-at-example', learner_phone: '082 555' }), drawn(), 'key=live']);
draw('register', 'register-pay-errors.html', 'problems', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'eft' }), drawn(), 'key=live', 'bank', 'file=proof:holiday.mov']);

// "Registration Successful": a registration by EFT, then the page its address leads to.
let site = draw('register', 'register-done-redirect.txt', 'done', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'eft' }), drawn(), 'key=live', 'file=proof:pop.pdf']);
draw('register', 'register-done.html', 'done', ['key=live', 'get=step:done', `get=r:${tokenOf(site)}`]);

// After an online payment that did not go through: the page for paying later.
site = draw('register', 'register-pay-redirect.txt', 'failed', [...post({ sxp_form: 'register', ...DETAILS, paymethod: 'online' }), drawn(), 'key=live']);
draw('register', 'register-pay-failed.html', 'failed', ['key=live', 'bank', 'get=step:pay', 'get=pay:failed', `get=r:${tokenOf(site)}`]);

draw('contact-us', 'contact-us.html', 'contact');
draw('contact-us', 'contact-sent.html', 'contact', ['get=sent:1']);
draw('contact-us', 'contact-errors.html', 'contact', [...post({ sxp_form: 'contact', name: '', email: 'lindiwe-at-example', message: '' }), drawn()]);
process.exit(failed ? 1 : 0);
