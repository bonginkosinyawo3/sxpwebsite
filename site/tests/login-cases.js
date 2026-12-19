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
const expect = (ok, what) => { if (!ok) errors.push(what); };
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
// the team's portal is their Home on the dashboard (owner, 18 Dec): staff and a Subject Advisor land there too.
// While Tutor LMS is off there is no dashboard: staff go to WP Admin, a Subject Advisor to Resources there
check('staff', [...login('owner@example.com', 'correct-horse'), 'tutor'], goes('/dashboard/'));
check('staff, Tutor LMS off', login('owner@example.com', 'correct-horse'), goes('/wp-admin/'));
check('a Subject Advisor', [...login('palesa.khumalo@example.com', 'correct-horse'), 'tutor'], goes('/dashboard/'));
check('a Subject Advisor, Tutor LMS off', login('palesa.khumalo@example.com', 'correct-horse'), goes('/wp-admin/edit.php?post_type=sxp_resource'));
check('a Subject Advisor sent here from a page on the site', [...login('palesa.khumalo@example.com', 'correct-horse'), 'post=redirect_to:/resources/', 'tutor'], goes('/resources/'));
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

// The login protection WordPress.com runs (Jetpack's) may ask a short sum. Our form carries its fields, so the sum is
// answered once, with the email and password, and its own page and WordPress's log in screen are not seen (owner, 19 Dec).
const md5 = text => require('crypto').createHash('md5').update(text).digest('hex');
const SUM = /<label for="sum">Quick Check: What Is 3 \+ 7\?<\/label><input id="sum" name="jetpack_protect_num"[^>]*required>/;
const HASH = `<input type="hidden" name="jetpack_protect_answer" value="${md5('shim-sum-10')}">`;
const TOKEN = `<input type="hidden" name="jetpack_protect_login_attempt" value="${md5('shim-token')}">`;
const asks = (v, yes = true) => (SUM.test(v.html) !== yes ? (yes ? 'the sum is not asked' : 'the sum is asked')
  : (yes && !v.html.includes(HASH)) ? 'the hidden half of the sum is missing'
  : /Something Else|other_plugin|some-other-plugin|Prove your humanity|for="other"/.test(v.html) ? 'something else from login_form is on the page' : '');
const inPlace = v => (/a page drawn in place of the stop, notices: 0/.test(v.log) ? '' : `our page was not drawn in place of the stop (${v.log.trim()})`);
const answer = n => [`post=jetpack_protect_num:${n}`, `post=jetpack_protect_answer:${md5('shim-sum-10')}`];
const ASK = 'Please answer the question below, then log in.';
const AGAIN = 'That answer was not right, or the page was open too long. Please answer the new question and log in again.';
check('no login protection: nothing added', [], v => (/jetpack_protect|Quick Check/.test(v.html) ? 'the form has fields of a login protection' : ''));
check('the sum is asked on our form', ['guard=sum'], v => stays('login', '')(v) || asks(v)
  || (v.html.indexOf('name="pwd"') < v.html.indexOf('id="sum"') && v.html.indexOf('id="sum"') < v.html.indexOf('name="rememberme"') ? '' : 'the sum is not between the password and Keep Me Logged In'));
check('the sum is not on the forgot step', ['guard=sum', 'get=step:forgot'], v => stays('forgot', '')(v) || asks(v, false));
check('right answer, right password: straight in', [...login('thabo@example.com', 'correct-horse', answer(10)), 'guard=sum', 'tutor'], goes('/dashboard/'));
check('right answer, wrong password', [...login('thabo@example.com', 'nope', answer(10)), 'guard=sum'], v => stays('login', WRONG)(v) || asks(v));
check('wrong answer', [...login('thabo@example.com', 'correct-horse', [...answer(11), 'post=as:parent']), 'guard=sum', 'tutor'], v => stays('login', AGAIN)(v) || asks(v) || inPlace(v)
  || (/name="log"[^>]*value="thabo@example.com"/.test(v.html) ? '' : 'the email is not kept in the box')
  || (/correct-horse/.test(v.html) ? 'the password is printed back' : '')
  || (/<h1 id="dash-name">Parent Dashboard</.test(v.html) ? '' : 'the chosen role is lost')
  || (/<!DOCTYPE html>/i.test(v.html) && /<\/html>/.test(v.html) ? '' : 'the page is not whole'));
check('no answer typed', [...login('thabo@example.com', 'correct-horse', ['post=jetpack_protect_num:', `post=jetpack_protect_answer:${md5('shim-sum-10')}`]), 'guard=sum', 'tutor'], v => stays('login', ASK)(v) || asks(v) || inPlace(v));
check('a form from before the sum was wanted', [...login('thabo@example.com', 'correct-horse'), 'guard=sum', 'tutor'], v => stays('login', ASK)(v) || asks(v) || inPlace(v));
check('trusted: a hidden token, no sum', ['guard=token'], v => stays('login', '')(v) || asks(v, false) || (v.html.includes(TOKEN) ? '' : 'the token is not in the form'));
check('trusted: in with the token', [...login('thabo@example.com', 'correct-horse', [`post=jetpack_protect_login_attempt:${md5('shim-token')}`]), 'guard=token', 'tutor'], goes('/dashboard/'));
check('trusted no longer: the sum is asked on our page', [...login('thabo@example.com', 'correct-horse'), 'guard=token', 'tutor'], v => stays('login', ASK)(v) || asks(v) || inPlace(v));
check('a pass from its own page: nothing asked', ['guard=pass', 'cookie=jpp_math_pass:good'], v => stays('login', '')(v) || asks(v, false));
check('a pass from its own page: straight in', [...login('thabo@example.com', 'correct-horse'), 'guard=pass', 'cookie=jpp_math_pass:good', 'tutor'], goes('/dashboard/'));
check('a pass that has run out: the sum is asked', ['guard=pass', 'cookie=jpp_math_pass:old'], v => stays('login', '')(v) || asks(v));
check('a pass that has run out, right answer: straight in', [...login('thabo@example.com', 'correct-horse', answer(10)), 'guard=pass', 'cookie=jpp_math_pass:old', 'tutor'], goes('/dashboard/'));
check('a pass that has run out, wrong answer', [...login('thabo@example.com', 'correct-horse', answer(4)), 'guard=pass', 'cookie=jpp_math_pass:old', 'tutor'], v => stays('login', AGAIN)(v) || asks(v) || inPlace(v));
// a stop that is not about the sum is left to whoever made it
check('another stop is left alone', [...login('stopped@example.com', 'x', [`post=jetpack_protect_login_attempt:${md5('shim-token')}`]), 'guard=token'], v => (/^DIED Login blocked\./.test(v.html) ? '' : `expected the stop's own page, got: ${v.html.trim().slice(0, 80)}`));
check('another stop, with an answer, is left alone', [...login('stopped@example.com', 'x', answer(10)), 'guard=sum'], v => (/^DIED Login blocked\./.test(v.html) ? '' : `expected the stop's own page, got: ${v.html.trim().slice(0, 80)}`));
check('another stop, no login protection', login('stopped@example.com', 'x'), v => (/^DIED Login blocked\./.test(v.html) ? '' : `expected the stop's own page, got: ${v.html.trim().slice(0, 80)}`));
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

// setting a password from the link in an email (a reset, or a new account made in WP Admin)
const COOKIE = 'sxp-resetpass-shimhash';
const kept = v => (v.log.match(new RegExp(`^cookie ${COOKIE}: (.*)$`, 'm')) || [])[1];
const EXPIRED = 'This link has expired or was already used. Enter your email to get a new one.';
const link = (login = 'thabo', key = 'GoodKey123') => [`cookie=${COOKIE}:${login}:${key}`];
const choose = (password, key = 'GoodKey123', more = []) => ['post=sxp_form:reset', `post=sxp_key:${key}`, `post=sxp_new:${password}`, ...more];
const notice = html => (html.match(/<p class="note" id="note" role="alert">([^<]*)</) || [])[1] || '';
const setTo = v => (v.log.match(/^password set for (\d+): (.*)$/m) || []).slice(1).join(' ');
check('the link from the email', ['get=key:GoodKey123', 'get=login:thabo'], v => goes('/log-in/?step=reset')(v)
  || (kept(v) === 'thabo:GoodKey123' ? '' : `the cookie holds "${kept(v)}"`));
check('the link opened by someone logged in', ['get=key:GoodKey123', 'get=login:thabo', 'user=learner', 'tutor'], goes('/log-in/?step=reset'));
check('the link with a username that has a space', ['get=key:GoodKey123', 'get=login:thabo n'], v => (kept(v) === 'thabo n:GoodKey123' ? '' : `the cookie holds "${kept(v)}"`));
check('Set Your Password', ['get=step:reset', ...link()], v => stays('reset', '')(v)
  || (/<h1>Set Your Password<\/h1>\s*<p class="sub">Choose a password for <b>thabo@example\.com<\/b>\. Use at least 8 characters\.<\/p>/.test(v.html) ? '' : 'the heading or the line under it is not right')
  || (/<label for="r-pw">New Password<\/label><div class="pw"><input id="r-pw" name="sxp_new" type="password" autocomplete="new-password" required><button type="button" class="eye">Show<\/button><\/div>/.test(v.html) ? '' : 'the New Password box is not right')
  || (/<button class="btn btn-blue" type="submit">Save Password<svg/.test(v.html) && /data-step="reset"[\s\S]*<a class="link" href="\/log-in\/\?as=learner" data-go="login">Back to Log In<\/a>/.test(v.html) ? '' : 'Save Password or Back to Log In is missing')
  || (/<input type="hidden" name="sxp_key" value="GoodKey123">/.test(v.html) && /<input type="email" name="sxp_who" value="thabo@example\.com" autocomplete="username" readonly hidden>/.test(v.html) ? '' : 'the form does not carry the key, or the email for a password manager')
  || ([...v.html.matchAll(/(?:href|action|src)="([^"]*)"/g)].some(m => /GoodKey123/.test(m[1])) ? 'the key is in an address' : '')
  || (/not to be saved as a copy/.test(v.log) && /content="noindex/.test(v.html) ? '' : 'the page may be kept as a copy or listed'));
check('Set Your Password for someone logged in', ['get=step:reset', ...link(), 'user=learner', 'tutor'], stays('reset', ''));
check('Set Your Password for staff', ['get=step:reset', ...link('owner')], v => stays('reset', '')(v) || (/<b>owner@example\.com<\/b>/.test(v.html) ? '' : 'not for the staff account'));
for (const [what, args] of [
  ['a link more than 24 hours old', link('thabo', 'OldKey456')],
  ['a wrong key', link('thabo', 'Nope999')],
  ['a key for another account', link('sipho', 'Nope999')],
  ['an account that does not exist', link('nobody')],
  ['a cookie without the username', [`cookie=${COOKIE}::GoodKey123`]],
  ['a cookie without the key', [`cookie=${COOKIE}:thabo`]],
  ['no cookie (another browser)', []],
]) {
  check(`Set Your Password with ${what}`, ['get=step:reset', ...args], v => stays('forgot', EXPIRED)(v) || (kept(v) === '(removed)' ? '' : `the cookie is left as "${kept(v)}"`)
    || (/data-step="reset"/.test(v.html) ? 'the form is drawn' : ''));
}

// saving it, then logging in with it
const DB = path.join(out, 'reset-site.json');
fs.rmSync(DB, { force: true });
check('too short', [...choose('short12'), ...link(), `db=${DB}`], v => stays('reset', 'Use at least 8 characters.')(v) || (setTo(v) ? 'it was saved' : '')
  || (/short12/.test(v.html) ? 'the password is printed back' : '') || (/<b>thabo@example\.com<\/b>/.test(v.html) ? '' : 'the email is gone'));
check('eight spaces', [...choose('        '), ...link(), `db=${DB}`], v => stays('reset', 'Use at least 8 characters.')(v) || (setTo(v) ? 'it was saved' : ''));
check('too long', [...choose('x'.repeat(4097)), ...link(), `db=${DB}`], v => stays('reset', 'This password is too long.')(v) || (setTo(v) ? 'it was saved' : ''));
check('a plugin that asks for stronger passwords', [...choose('no-digits-here'), ...link(), 'password-rule', `db=${DB}`], v => stays('reset', 'Error: Use a number in your password.')(v) || (setTo(v) ? 'it was saved' : ''));
check('a form whose key is not the cookie\'s', [...choose('new-horse-77', 'Other111'), ...link(), `db=${DB}`], v => stays('forgot', EXPIRED)(v) || (setTo(v) ? 'it was saved' : ''));
check('a form with no key', [...choose('new-horse-77', ''), ...link(), `db=${DB}`], v => stays('forgot', EXPIRED)(v) || (setTo(v) ? 'it was saved' : ''));
check('a form sent with no cookie', [...choose('new-horse-77'), `db=${DB}`], v => stays('forgot', EXPIRED)(v) || (setTo(v) ? 'it was saved' : ''));
// saved: the person is logged in at once and lands on their dashboard (owner, 19 Dec), with no second form
check('saved', [...choose('new "horse" \\77'), ...link(), 'tutor', `db=${DB}`], v => goes('/dashboard/')(v)
  || (setTo(v) === '21 new "horse" \\77' ? '' : `saved "${setTo(v)}", as it was sent`)
  || (kept(v) === '(removed)' ? '' : 'the cookie is left')
  || (/^logged in as 21$/m.test(v.log) ? '' : 'the person was not logged in, or was to be remembered'));
check('the day it changed is noted', ['ask=get_user_meta:21,sxp_password_changed', `db=${DB}`], v => (/^JSON \[\d{9,}\]$/.test(v.html.trim()) ? '' : `noted: ${v.html.trim()}`));
check('logging in with the new password', [...login('thabo@example.com', 'new "horse" \\77'), 'tutor', `db=${DB}`], goes('/dashboard/'));
check('the old password no longer works', [...login('thabo@example.com', 'correct-horse'), 'tutor', `db=${DB}`], stays('login', WRONG));
check('the link a second time', ['get=step:reset', ...link(), `db=${DB}`], stays('forgot', EXPIRED));

// the two emails with such a link, in our words and leading here
const asked = args => { const v = visit(args); return v.html.startsWith('JSON ') ? JSON.parse(v.html.slice(5)) : v.html.trim(); };
let mail = asked(['ask=shim_reset_email'])[0];
expect(mail.subject === 'Set a new password for ScienceXperts eTutoring' && mail.message === [
  'Hello Thabo,', '',
  'We got a request to set a new password for your ScienceXperts eTutoring account, thabo@example.com.', '',
  'To choose a new password, open this link. It works once, within 24 hours:',
  '/log-in/?key=GoodKey123&login=thabo', '',
  'If you did not ask for this, you can ignore this email. Your password stays as it is.', '',
  'ScienceXperts eTutoring'].join('\n'), `the reset email: ${JSON.stringify(mail)}`);
mail = asked(['ask=shim_new_account_email'])[0];
expect(mail.subject === 'Your ScienceXperts eTutoring account' && mail.to === 'thabo@example.com' && mail.message === [
  'Hello Thabo,', '',
  'We have made your ScienceXperts eTutoring account. You log in with your email, thabo@example.com.', '',
  'To choose your password, open this link. It works once, within 24 hours:',
  '/log-in/?key=NewKey789&login=thabo', '',
  'If the link has expired, go to /log-in/ and choose Forgot Password? to get a new one.', '',
  'ScienceXperts eTutoring'].join('\n'), `the new account email: ${JSON.stringify(mail)}`);
mail = asked(['ask=shim_new_account_email:A text with no link in it.'])[0];
expect(mail.subject === '[ScienceXperts eTutoring] Login Details' && mail.message === 'A text with no link in it.', `a new account email with no link is changed: ${JSON.stringify(mail)}`);
expect(JSON.stringify(asked(['ask=sxp_login_reset_link:Key1,a b+c&d'])) === '["/log-in/?key=Key1&login=a%20b%2Bc%26d"]', `a username with a space, a plus and an & in the link: ${JSON.stringify(asked(['ask=sxp_login_reset_link:Key1,a b+c&d']))}`);

// WordPress's own screens, and Tutor LMS's, lead here
expect(JSON.stringify(asked(['ask=apply_filters:lostpassword_url,/wp-login.php?action=lostpassword', 'ask=apply_filters:tutor_lostpassword_url,/dashboard/retrieve-password'])) === '["/log-in/?step=forgot","/log-in/?step=forgot"]', 'a "Lost your password?" link does not lead to Forgot Your Password? here');
expect(asked(['ask=do_action:login_form_lostpassword']) === 'REDIRECT /log-in/?step=forgot', "WordPress's lost password screen is not sent here");
expect(asked(['ask=do_action:login_form_rp', 'get=key:GoodKey123', 'get=login:thabo']) === 'REDIRECT /log-in/?key=GoodKey123&login=thabo', "a link to WordPress's reset screen is not sent here with its key");
expect(asked(['ask=do_action:login_form_resetpass', 'get=key:GoodKey123', 'get=login:thabo n']) === 'REDIRECT /log-in/?key=GoodKey123&login=thabo%20n', "a link to WordPress's reset screen does not keep a username with a space");
expect(JSON.stringify(asked(['ask=do_action:login_form_lostpassword', 'post=user_login:thabo'])) === '[null]', "a form sent from WordPress's own screen is not left to it");
expect(JSON.stringify(asked(['ask=do_action:login_form_rp'])) === '[null]', "WordPress's reset screen without a key is not left to it");

console.log(`login cases: ${n} visits, errors`, JSON.stringify(errors, null, 1));
process.exit(errors.length ? 1 : 0);
