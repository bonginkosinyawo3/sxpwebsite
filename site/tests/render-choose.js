// Draws, with the WordPress stand-in (shim.php), the Choose Subjects and Checkout pages the browser checks open:
// the plain pages, the pages the server answers with after a problem, the summary of a saved order, and Checkout
// for an order that is waiting and for one staff marked as paid.
// Each little story has its own site (a db file), as in choose-cases.js.
// Usage: node site/tests/render-choose.js <theme folder> <folder the pages go to>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const [theme, root] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
const work = path.join(root, '..', 'choose-sites');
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
const post = fields => Object.entries(fields).flatMap(([k, v]) => Array.isArray(v) ? v.map(x => `post=${k}[]:${x}`) : [`post=${k}:${v}`]);
const DETAILS = { who: 'parent', parent_name: 'Nomsa Nkosi', parent_email: 'nomsa@example.com', learner_first: 'Thabo', learner_last: 'Nkosi', learner_email: 'thabo@example.com' };
const CHOICE = { ...DETAILS, grade: '11', subjects: ['Mathematics', 'Accounting'], charge: 'own' };
const form = { sxp_form: 'choose', plan: 'caps-2' };
// Nobody chooses a package before registering: a site where Thabo is registered, paid by EFT with a Proof of Payment.
const register = site => draw('register', '../choose-sites/registered.txt', site, [...post({ sxp_form: 'register', learner_first: 'Thabo', learner_last: 'Nkosi', learner_email: 'thabo@example.com', learner_phone: '082 555 0101', parent_name: 'Nomsa Nkosi', parent_phone: '083 555 0102', parent_email: 'nomsa@example.com', terms: '1', paymethod: 'eft' }), drawn(), 'file=proof:pop.pdf']);

draw('choose-subjects', 'choose-subjects.html', 'plain', ['get=plan:caps-2']);
draw('choose-subjects', 'choose-ieb3.html', 'plain', ['get=plan:ieb-3']);
// what the server answers with when the page runs without JavaScript, or when something is not right
draw('choose-subjects', 'choose-details.html', 'plain', [...post({ ...form, sxp_at: 'who', sxp_who: 'parent' })]);
draw('choose-subjects', 'choose-details-errors.html', 'plain', [...post({ ...form, sxp_at: 'details', sxp_go: 'grade', who: 'parent', learner_first: 'Thabo', learner_email: 'thabo-at-example' })]);
// the details of someone who has not registered: the step stays, with the line that leads to Register
draw('choose-subjects', 'choose-not-registered.html', 'plain', [...post({ ...form, sxp_at: 'details', sxp_go: 'grade', ...DETAILS })]);
register('registered');
draw('choose-subjects', 'choose-subjects-errors.html', 'registered', [...post({ ...form, sxp_at: 'subjects', sxp_go: 'summary', ...DETAILS, grade: '11', subjects: ['Mathematics'] })]);
// the charge step with no answer (the owner, 18 Dec: "When would you like to be charged?")
draw('choose-subjects', 'choose-charge-errors.html', 'registered', [...post({ ...form, sxp_at: 'charge', sxp_go: 'summary', ...CHOICE, charge: '' })]);
draw('choose-subjects', 'choose-refused.html', 'registered', [...post({ ...form, sxp_at: 'summary', sxp_go: 'checkout', ...CHOICE, sxp_extra: 'x' }), drawn()]);

// a saved order: Checkout, and the summary a person comes back to from Checkout
register('saved');
let site = draw('choose-subjects', 'choose-saved-redirect.txt', 'saved', [...post({ ...form, sxp_at: 'summary', sxp_go: 'checkout', ...CHOICE }), drawn()]);
const order = Object.keys(site.posts).find(id => site.posts[id].type === 'sxp_order'), code = site.meta[order]._sxp_token;
draw('package-checkout', 'checkout.html', 'saved', [`get=o:${code}`]);
draw('choose-subjects', 'choose-summary.html', 'saved', ['get=plan:caps-2', `get=o:${code}`]);

// the same order once staff have marked it as paid: "Payment successful"
const db = path.join(work, 'saved.json');
site = JSON.parse(fs.readFileSync(db, 'utf8'));
site.meta[order]._sxp_status = 'paid';
fs.writeFileSync(db, JSON.stringify(site));
draw('package-checkout', 'checkout-done.html', 'saved', [`get=o:${code}`]);

// Checkout once package payments are switched on, on the mock's own day (9 February 2027): for an order charged
// on the day the package is bought, and for one with a chosen charge day, whose second payment is for part of a month.
for (const [name, charge] of [['on', 'own'], ['on-26', '26']]) {
  register(name);
  const made = draw('choose-subjects', `choose-${name}-redirect.txt`, name, [...post({ ...form, sxp_at: 'summary', sxp_go: 'checkout', ...CHOICE, charge }), drawn()]);
  const id = Object.keys(made.posts).find(i => made.posts[i].type === 'sxp_order');
  const file = path.join(work, name + '.json');
  const live = JSON.parse(fs.readFileSync(file, 'utf8'));
  live.options = live.options || {};
  live.options.sxp_settings = { ...(live.options.sxp_settings || {}), packages_on: '1' };
  fs.writeFileSync(file, JSON.stringify(live));
  draw('package-checkout', `checkout-${name}.html`, name, [`get=o:${made.meta[id]._sxp_token}`, 'key=test', 'now=2027-02-09T14:10']);
}
process.exit(failed ? 1 : 0);
