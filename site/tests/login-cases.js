// What the Log In page does with each kind of visit, checked on the HTML the WordPress stand-in (shim.php) produces.
// No browser is needed. Usage: node site/tests/login-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.mkdirSync(out, { recursive: true });

let n = 0;
const errors = [];
function visit(args) {
  const file = path.join(out, `case-${++n}.html`);
  const run = spawnSync('php', [shim, theme, 'login', file, ...args], { encoding: 'utf8' });
  return { html: fs.readFileSync(file, 'utf8'), log: run.stderr, code: run.status };
}
// the step that is not hidden, and the message it shows
const shown = html => (html.match(/<(?:form|section) class="fstep[^"]*" data-step="(\w+)"(?:(?! hidden)[^>])*>/) || [])[1];
const message = html => (html.match(/<p class="note bad"[^>]*role="alert">([^<]+)</) || [])[1] || '';
const login = (email, password, more = []) => ['post=sxp_form:login', `post=log:${email}`, `post=pwd:${password}`, ...more];

function check(name, args, test) {
  const v = visit(args);
  if (v.code !== 0) errors.push(`${name}: the page gave a PHP notice or stopped (${v.log.trim()})`);
  const problem = test(v);
  if (problem) errors.push(`${name}: ${problem}`);
}
const goes = where => v => (v.html.trim() === 'REDIRECT ' + where ? '' : `expected to be sent to ${where}, got: ${v.html.trim().slice(0, 80)}`);
const stays = (step, text) => v => (shown(v.html) !== step ? `shows step "${shown(v.html)}", expected "${step}"`
  : (text !== undefined && message(v.html) !== text) ? `message reads "${message(v.html)}"` : '');

const WRONG = 'That email or password is not right. Please try again.';

// opening the page
check('plain visit', [], v => stays('login', '')(v) || (/<h1 id="dash-name">Learner Dashboard</.test(v.html) ? '' : 'title is not Learner Dashboard')
  || (/content="noindex/.test(v.html) ? '' : 'search engines are not told to leave the page out')
  || (/not to be saved as a copy/.test(v.log) ? '' : 'the page may be saved as a copy')
  || (/site\.js/.test(v.html) ? 'loads site.js, which needs the header' : ''));
check('parent chosen in the address', ['get=as:parent'], v => (/<h1 id="dash-name">Parent Dashboard</.test(v.html) && /data-role="parent" aria-selected="true"/.test(v.html) ? '' : 'Parent is not chosen'));
check('unknown role in the address', ['get=as:<script>'], v => (/<h1 id="dash-name">Learner Dashboard</.test(v.html) ? '' : 'does not fall back to Learner'));
check('forgot step in the address', ['get=step:forgot'], stays('forgot', ''));

// logging in
check('right password, Tutor LMS on', [...login('thabo@example.com', 'correct-horse'), 'tutor'], goes('/dashboard/'));
check('right password, Tutor LMS off', login('thabo@example.com', 'correct-horse'), goes('/'));
check('staff', [...login('owner@example.com', 'correct-horse'), 'tutor'], goes('/wp-admin/'));
check('sent here from a page on the site', [...login('thabo@example.com', 'correct-horse'), 'post=redirect_to:/courses/caps-grade-11-mathematics/', 'tutor'], goes('/courses/caps-grade-11-mathematics/'));
check('sent here with an address on another site', [...login('thabo@example.com', 'correct-horse'), 'post=redirect_to:https://example.org/steal', 'tutor'], goes('/dashboard/'));
check('sent here with the log in page itself', [...login('thabo@example.com', 'correct-horse'), 'post=redirect_to:/log-in/?as=parent', 'tutor'], goes('/dashboard/'));
check('wrong password', login('thabo@example.com', 'nope', ['post=as:parent']), v => stays('login', WRONG)(v)
  || (/name="log"[^>]*value="thabo@example.com"/.test(v.html) ? '' : 'the email is not kept in the box')
  || (/nope/.test(v.html) ? 'the password is printed back' : '')
  || (/<h1 id="dash-name">Parent Dashboard</.test(v.html) ? '' : 'the chosen role is lost'));
check('unknown email, same words as a wrong password', login('nobody@example.com', 'correct-horse'), stays('login', WRONG));
check('no password', ['post=sxp_form:login', 'post=log:thabo@example.com', 'post=pwd:'], stays('login', 'Enter your email and your password.'));
check('refused by a login protection', login('blocked@example.com', 'x'), stays('login', 'We could not log you in just now. Please try again in a few minutes.'));
check('script typed as the email', login('"><script>alert(1)</script>', 'x'), v => (/<script>alert/.test(v.html) ? 'the typed text is printed as code' : ''));

// already logged in
check('learner already logged in', ['user=learner', 'tutor'], goes('/dashboard/'));
check('staff already logged in still see the page', ['user=staff', 'tutor'], stays('login', ''));

// forgot password
const sentTo = v => (v.html.match(/<b id="sent-to">([^<]*)</) || [])[1];
check('reset link, known email', ['post=sxp_form:forgot', 'post=sxp_email:thabo@example.com'], v => stays('sent')(v)
  || (sentTo(v) === 'thabo@example.com' ? '' : `names "${sentTo(v)}"`) || (/reset link asked for: thabo@example.com/.test(v.log) ? '' : 'WordPress was not asked to send the link'));
check('reset link, unknown email gives the same answer', ['post=sxp_form:forgot', 'post=sxp_email:nobody@example.com'], v => stays('sent')(v) || (sentTo(v) === 'nobody@example.com' ? '' : `names "${sentTo(v)}"`));
check('reset link, no email', ['post=sxp_form:forgot', 'post=sxp_email:'], stays('forgot', 'Enter the email on your account.'));
check('reset link, email could not be sent', ['post=sxp_form:forgot', 'post=sxp_email:nomail@example.com'], stays('forgot', 'We could not send the email just now. Please try again in a few minutes.'));

console.log(`login cases: ${n} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
