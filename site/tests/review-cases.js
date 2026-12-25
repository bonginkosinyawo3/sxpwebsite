// What Demo Reviews on the dashboard does (owner, 18 Dec: "add things from the mock you haven't yet"), checked with
// the WordPress stand-in (shim.php). No browser is needed.
// A Subject Advisor reviews the demo videos of their subjects; an administrator reads every review; a director records
// the final outcome. This plays who gets the page and where it sits in the menu; the lists for each of them; whose
// one application is; a draft, each part that can be missing, and the review; the outcome and who records it; a video
// asked for again; the agreement and Open The Tutor Dashboard; the rows on Home that lead here; and that nobody else,
// a wrong code or a made-up wish changes anything. Each story starts with its own site.
// How the pages look beside the mock is in compare-reviews.js. WP Admin's own screen is played in applicant-cases.js.
// Usage: node site/tests/review-cases.js <theme folder> <folder for the output>
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { siteFromMock, addMockApplications, VIDEO_KEPT, sast } = require('./dash-data.js');
const [theme, out] = process.argv.slice(2);
const shim = path.join(__dirname, 'shim.php');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let visits = 0, stories = 0, db = '';
const errors = [];
let story = '';
function begin(name, site) { story = name; stories++; db = path.join(out, `site-${stories}.json`); fs.writeFileSync(db, JSON.stringify(site)); }
function visit(slug, args = [], now = '2027-02-09T14:10', lms = true) {
  const file = path.join(out, `visit-${++visits}.html`);
  const run = spawnSync('php', [shim, theme, 'named', file, `slug=${slug}`, `db=${db}`, ...(lms ? ['tutor'] : []), `now=${now}`, ...args], { encoding: 'utf8' });
  const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (run.status !== 0) errors.push(`${story}: the visit gave a PHP notice or stopped (${run.stderr.trim().slice(0, 300)})`);
  return { html, log: run.stderr, site: JSON.parse(fs.readFileSync(db, 'utf8')) };
}
const expect = (ok, what) => { if (!ok) errors.push(`${story}: ${what}`); };
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`${story}: ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
const sentTo = v => (v.html.match(/^REDIRECT (.*)$/m) || [])[1] || '';
const md5 = s => crypto.createHash('md5').update('shim-nonce' + s).digest('hex');
const un = s => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#038;/g, '&');
const text = html => un(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const part = (html, from, to) => { const a = html.indexOf(from); const b = a < 0 ? -1 : html.indexOf(to, a + from.length); return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b); };
const menu = html => [...part(html, '<nav aria-label="Dashboard">', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
const bar = html => [...part(html, '<nav class="tabbar"', '</nav>').matchAll(/<a data-key="([^"]*)"/g)].map(m => m[1]).join();
// the lists: each heading with its rows ("Name, application N: line [button]") or its words when empty
const lists = html => html.split('<section class="sec">').slice(1).map(s => s.split('</section>')[0]).map(s => {
  const rows = [...s.matchAll(/<li class="as-row"><div class="ic"[^>]*>([^<]*)<\/div><div><h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act"><a class="([^"]*)" href="([^"]*)">([^<]*)<\/a><\/div><\/li>/g)].map(m => `${m[1]} ${un(m[2])}: ${un(m[3])} [${m[6]}|${m[4]}|${un(m[5])}]`);
  return { title: (s.match(/<h2>([^<]*)<\/h2>/) || [])[1], quiet: /<ul class="card as-rows done">/.test(s), rows, none: un((s.match(/<div class="card ann-none">([^<]*)<\/div>/) || [])[1] || '') };
});
const names = l => l.rows.map(r => r.split(':')[0]);
// one application's page: the cards on the right, each as its heading and its words
const cards = html => part(html, '<div class="rv"', '<noscript>').split(/<(?:div|form)[^>]* class="card as-card[^"]*"/).slice(1).map(c => text('<x ' + c.split('</div>\n      <')[0]));
const saidOnLoad = html => un((html.match(/id="(?:rv|list)"[^>]* data-said="([^"]*)"/) || html.match(/data-said="([^"]*)"/) || [])[1] || '');
const say = html => un((html.match(/<p class="say" id="rv-say" role="status">([^<]*)<\/p>/) || [])[1] || '');
const missAt = html => [...html.matchAll(/<div class="card as-card as-q miss" id="(c\d)"/g)].map(m => m[1]).join();

const STAFF = 1, TUTOR = 31, ADVISOR = 51, LEARNER = 21, PARENT = 41, APPLICANT = 61, BOTH = 70, DIRECTOR = 73, NEW_TUTOR = 80;
const MATHS = 110, NOT_LISTED = 111;
// The mock's two courses and the mock's applications: 104 and 97 wait for a Life Sciences review (97 is late), 98 is
// reviewed, 99 (Mathematics) was asked for a new video, 92 is approved, 101 has no video yet. Added: a Maths
// application with a video (no Subject Advisor has Maths), and one with a video that is not shortlisted.
function school(more = () => {}) {
  const M = siteFromMock('SXP.now=new Date(2027,1,9,14,10);');
  M.site.usermeta[TUTOR] = { _tutor_instructor_course_id: [String(M.ids['Life Sciences'])] };
  M.site.usermeta[ADVISOR] = { sxp_advisor_subjects: ['Life Sciences'] };
  M.site.usermeta[PARENT] = Object.assign(M.site.usermeta[PARENT] || {}, { sxp_parent_of: LEARNER });
  M.site.users = {
    [APPLICANT]: { user_login: 'lerato@example.com', user_email: 'lerato@example.com', display_name: 'Lerato Khumalo', first_name: 'Lerato', last_name: 'Khumalo', roles: ['sxp_applicant'], registered: '2027-02-03 09:30:00' },
    [BOTH]: { user_login: 'zanele@example.com', user_email: 'zanele@example.com', display_name: 'Zanele Dube', first_name: 'Zanele', last_name: 'Dube', roles: ['tutor_instructor', 'sxp_subject_advisor'], registered: '2027-01-10 09:30:00' },
  };
  M.site.usermeta[BOTH] = { _tutor_instructor_course_id: [String(M.ids['Mathematics'])], sxp_advisor_subjects: ['Life Sciences'] };
  M.site.options.sxp_settings = { notify_email: 'admin@example.com', agreement: '' };
  addMockApplications(M, { advisor: ADVISOR, director: STAFF });
  const add = (id, name, job, more) => {
    M.site.posts[id] = { type: 'sxp_application', status: 'private', title: name, at: sast(new Date(2027, 0, 20, 9, 0)) };
    M.site.meta[id] = Object.fromEntries(Object.entries({ job: 'x', job_title: job, full_name: name, personal_email: `${name.split(' ')[0].toLowerCase()}@example.com`, year: '2027', status: 'shortlisted', video: VIDEO_KEPT, video_at: String(sast(new Date(2027, 1, 8, 10, 0))), ...more }).map(([k, x]) => ['_sxp_' + k, x]));
  };
  add(MATHS, 'Bongani Radebe', 'Gr. 12 CAPS Maths Tutor', {});
  add(NOT_LISTED, 'Thandi Nkosi', 'Gr. 10 CAPS Life Sciences Tutor', { status: 'received' });
  more(M, add);
  return M;
}
const withDirector = M => {
  M.site.users[DIRECTOR] = { user_login: 'sizwe@example.com', user_email: 'sizwe@example.com', display_name: 'Sizwe Ndlovu', first_name: 'Sizwe', last_name: 'Ndlovu', roles: ['administrator'], registered: '2026-12-01 08:00:00' };
  M.site.usermeta[DIRECTOR] = { sxp_director: '1' };
};
// The agreement is uploaded under Registrations, Settings: a made-up sample (agreement-kit.js), once the story's site is there.
const kit = require('./agreement-kit.js');
const sample = kit.files(out);
const withAgreement = () => visit('x', kit.uploadArgs(sample));
// one application as the site keeps it
const rec = (v, id) => Object.fromEntries(Object.entries(v.site.meta[id] || {}).map(([k, x]) => [k.replace(/^_sxp_/, ''), typeof x === 'string' && /^[\[{]/.test(x) ? JSON.parse(x) : x]));
const ME = { staff: STAFF, tutor: TUTOR, advisor: ADVISOR, learner: LEARNER, parent: PARENT };
const idOf = who => ME[who] || Number(who.replace('made', ''));
const NOTES = ['Laptop with a writing pad. Neat handwriting.', 'Clear and calm.', 'Accurate throughout.', 'Checked in with the learner often.', 'Ready to teach.'];
const WHOLE = { ratings: [4, 5, 4, 3, 5], notes: NOTES, rec: 0, comment: 'A good candidate.' };
const boxes = o => [...(o.ratings || []).map((r, i) => `post=rating_${i}:${r}`), ...(o.notes || []).map((n, i) => `post=note_${i}:${n}`), ...(o.rec === undefined ? [] : [`post=rec:${o.rec}`]), ...(o.comment === undefined ? [] : [`post=comment:${o.comment}`])];
// a form of the page, sent by someone with their own code for that application
const send = (who, id, wish, more = [], code, lms = true) => visit('demo-reviews', [`user=${who}`, `get=id:${id}`, `post=sxp_review:${wish}`, `post=code:${code === undefined ? md5(`sxp_review_${idOf(who)}_${id}`) : code}`, ...more], undefined, lms);
const open = (who, id, more = []) => visit('demo-reviews', [...(who ? [`user=${who}`] : []), ...(id ? [`get=id:${id}`] : []), ...more]);
const TODAY = sast(new Date(2027, 1, 9, 14, 10));

// ---------- who gets Demo Reviews ----------
let M = school();
begin('who gets Demo Reviews', M.site);
let v = open('advisor'), r, l;
same([menu(v.html), bar(v.html)], ['home,reviews,marking,atp,observations,planner,tasklog,courses,timetable,announcements,resources', 'home,reviews,courses,timetable'], "a Subject Advisor's menu and phone bar");
expect(/<h1>Demo Reviews<\/h1>/.test(v.html) && /<a data-key="reviews" href="\/demo-reviews\/"[^>]*class="[^"]*active/.test(v.html.replace(/class="([^"]*)" (data-key="reviews" href="\/demo-reviews\/")/g, '$2 class="$1"')) && /assets\/js\/review\.js/.test(v.html), 'the page, its mark in the menu, or its script');
v = open('staff');
same([menu(v.html), bar(v.html)], ['home,reviews,payments,tasklog,plans,marking,atp,observations,planner,overview,courses,live,timetable,announcements,resources', 'home,plans,courses,timetable'], "an administrator's menu and phone bar");
expect(/<h1>Demo Reviews<\/h1>/.test(v.html) && /<a[^>]*data-more[^>]*>/.test(v.html) && /class="active" href="#more"/.test(v.html), 'More is not marked on a phone for an administrator');
v = open(`made${BOTH}`);
same([menu(v.html), bar(v.html), /<h1>Demo Reviews<\/h1>/.test(v.html)], ['home,reviews,plans,marking,atp,observations,planner,tasklog,courses,timetable,announcements,resources', 'home,plans,courses,timetable', true], 'a tutor who is also a Subject Advisor');
for (const [who, name] of [['tutor', 'a tutor'], ['learner', 'a learner'], ['parent', 'a parent'], [`made${APPLICANT}`, 'an applicant']]) {
  same(sentTo(open(who)), '/dashboard/', `${name} who asks for Demo Reviews is sent`);
  same(sentTo(open(who, 104)), '/dashboard/', `${name} who asks for one review is sent`);
  v = visit('dashboard', [`user=${who}`]);
  expect(!/data-key="reviews"|\/demo-reviews\//.test(v.html), `${name} is shown Demo Reviews on Home`);
}
// someone who is not logged in logs in first, and comes back to the review that was asked for
same(un(decodeURIComponent(sentTo(open('', 104)))), '/log-in/?redirect_to=/demo-reviews/?id=104', 'a visitor who follows an email to one review');
same(un(decodeURIComponent(sentTo(open('')))), '/log-in/?redirect_to=/demo-reviews/', 'a visitor who asks for Demo Reviews');
same(un(decodeURIComponent(sentTo(visit('demo-reviews', ['get=id:<b>'])))), '/log-in/?redirect_to=/demo-reviews/', 'a visitor with a made-up number in the address');

// ---------- the lists ----------
M = school(withDirector);
begin('the lists', M.site);
l = lists(open('advisor').html);
same(l.map(x => [x.title, x.quiet, names(x)]), [['To Review', false, ['L Mpho Sithole, application 97', 'L Kagiso Molefe, application 104']], ['Submitted', true, ['L Anele Zulu, application 98', 'L Nandi Mthembu, application 92']]], "a Subject Advisor's lists");
same(l[0].rows, ['L Mpho Sithole, application 97: Gr. 12 CAPS Life Sciences Tutor. It was due Sunday 7 February. [Start Review|btn|/demo-reviews/?id=97]', 'L Kagiso Molefe, application 104: Gr. 10 CAPS Life Sciences Tutor. Due Friday 12 February, in 3 days. [Start Review|btn|/demo-reviews/?id=104]'], 'the videos to review, the soonest due first');
same(l[1].rows[0], 'L Anele Zulu, application 98: Gr. 12 IEB Life Sciences Tutor. Reviewed on Thursday 4 February at 19:10: 23 out of 25. Recommend candidate. [View|btn btn-ghost|/demo-reviews/?id=98]', 'a review sent');
// an administrator who is not a director: the same reviews, as waiting for a director
l = lists(open('staff').html);
same(l.map(x => [x.title, x.quiet, names(x)]), [['Waiting For A Director', true, ['L Anele Zulu, application 98']], ['With The Subject Advisor', true, ['L Mpho Sithole, application 97', 'L Kagiso Molefe, application 104', 'M Bongani Radebe, application 110']], ['Decided', true, ['M Ayanda Cele, application 99', 'L Nandi Mthembu, application 92']]], "an administrator's lists");
same([l[0].rows[0].split('[')[1], l[1].rows[0].split(': ')[1], l[1].rows[1].split(': ')[1], l[1].rows[2].split(': ')[1], l[2].rows[0].split(': ')[1], l[2].rows[1].split(': ')[1]],
  ['View Review|btn btn-ghost|/demo-reviews/?id=98]', 'Gr. 12 CAPS Life Sciences Tutor. The review was due Sunday 7 February. [View|btn btn-ghost|/demo-reviews/?id=97]', 'Gr. 10 CAPS Life Sciences Tutor. The review is due Friday 12 February, in 3 days. [View|btn btn-ghost|/demo-reviews/?id=104]', 'Gr. 12 CAPS Maths Tutor. The review is due Saturday 13 February, in 4 days. [View|btn btn-ghost|/demo-reviews/?id=110]', 'Gr. 12 CAPS Mathematics Tutor. New video asked for on Wednesday 3 February at 09:40. [View|btn btn-ghost|/demo-reviews/?id=99]', 'Gr. 11 IEB Life Sciences Tutor. Approved on Tuesday 26 January at 10:15. [View|btn btn-ghost|/demo-reviews/?id=92]'], "an administrator's rows");
// a director: the same, to decide
l = lists(open(`made${DIRECTOR}`).html);
same([l[0].title, l[0].quiet, l[0].rows[0].split('[')[1]], ['To Decide', false, 'View Review|btn|/demo-reviews/?id=98]'], "a director's reviews to decide");
expect(!/Thandi Nkosi|Lerato Khumalo/.test(open('staff').html), 'an application that is not shortlisted, or has no video, is listed');
// nothing anywhere
M = school(X => { withDirector(X); for (const id of Object.keys(X.site.posts)) if (X.site.posts[id].type === 'sxp_application') delete X.site.posts[id]; });
begin('the lists with nothing in them', M.site);
same(lists(open('advisor').html).map(x => [x.title, x.none]), [['To Review', 'You are all caught up.'], ['Submitted', 'No reviews submitted yet.']], "a Subject Advisor's empty lists");
same(lists(open('staff').html).map(x => [x.title, x.none]), [['Waiting For A Director', 'No reviews are waiting for an outcome.'], ['With The Subject Advisor', 'No videos are waiting for a review.'], ['Decided', 'No outcomes yet.']], "an administrator's empty lists");
same(lists(open(`made${DIRECTOR}`).html)[0].none, 'You are all caught up.', "a director's empty list");
// a Subject Advisor with no subject set is told why nothing comes to them
M = school(X => { X.site.usermeta[ADVISOR] = {}; });
begin('a Subject Advisor with no subject set', M.site);
l = lists(open('advisor').html);
same([l[0].rows.length, l[0].none, l[1].rows.length], [0, 'No subject is set on your account yet, so no demo videos come to you. Please ask a director to set your subjects.', 0], 'no subject set');
same(sentTo(open('advisor', 104)), '/demo-reviews/', 'a review asked for with no subject set');

// ---------- one application, and whose it is ----------
M = school(withDirector);
begin('one application', M.site);
v = open('advisor', 104);
expect(/<a class="back-link" href="\/demo-reviews\/">/.test(v.html) && /Back To Demo Reviews<\/a>/.test(v.html) && /<h1>Kagiso Molefe<\/h1>\s*<p class="sub">Application 104, Gr\. 10 CAPS Life Sciences Tutor\. Video submitted on Sunday 7 February at 16:20\.<\/p>/.test(v.html), 'the head of a review');
expect(/<div class="player"><video src="\/wp-admin\/admin-post\.php\?action=sxp_demo_video&(?:amp|#038);id=104&(?:amp|#038);_wpnonce=[a-f0-9]+" controls preload="metadata" playsinline><\/video><\/div>/.test(v.html) && /<a class="tour-link" href="\/wp-admin\/admin-post\.php\?action=sxp_demo_video&(?:amp|#038);id=104&(?:amp|#038);download=1&(?:amp|#038);_wpnonce=[a-f0-9]+"><span class="full">Download Video<\/span><span class="short">Download<\/span><\/a>/.test(v.html), 'the video, or the way to download it');
expect(/<form class="as-list rv-form" id="rv-form" method="post" action="\/demo-reviews\/\?id=104" novalidate>/.test(v.html) && (v.html.match(/<input type="radio" name="rating_[0-4]" value="[1-5]">/g) || []).length === 25 && (v.html.match(/<input type="radio" name="rec" value="[0-2]">/g) || []).length === 3 && /Watch the whole video first, then fill in the review\. Due Friday 12 February, in 3 days\./.test(v.html) && !/checked/.test(part(v.html, 'id="rv-form"', '</form>')), 'the empty form');
expect(/name="sxp_review" value="draft" id="rv-draft">Save Draft<\/button><button class="btn" type="submit" name="sxp_review" value="send" id="rv-send">Submit Review<\/button>/.test(v.html) && !/Final Outcome|id="out"/.test(v.html), "the form's buttons, or an outcome on a Subject Advisor's page");
// a finished review: a Subject Advisor reads it, and no outcome
v = open('advisor', 98);
r = cards(v.html);
same([r.length, r[0], r[1], r[6]], [7, '23 Out Of 25 Recommend candidate. Reviewed by Palesa Mokoena on Thursday 4 February at 19:10.', 'Teaching Methodology What device(s) does the tutor use to deliver the lesson? Laptop with writing pad and pen (smooth handwriting visible) 4 out of 5 Laptop with a writing pad. The handwriting was neat and easy to read throughout.', 'Final Recommendation Recommend candidate. A strong candidate. Clear explanations, accurate content and a warm manner with learners.'], 'a finished review for a Subject Advisor');
expect(!/id="rv-form"|Final Outcome/.test(v.html), 'a Subject Advisor is shown a form or the outcome on a finished review');
// whose it is: another subject's, one with no video, one that is not there, something that is not an application
same([sentTo(open('advisor', 99)), sentTo(open('advisor', MATHS)), sentTo(open('advisor', 101)), sentTo(open('advisor', 9999)), sentTo(open('advisor', M.ids['Life Sciences'])), sentTo(open('staff', 101))], Array(6).fill('/demo-reviews/'), 'a review that is not theirs, or not there');
// an administrator: the review is the Subject Advisor's to send; for a subject with no Subject Advisor it is theirs
v = open('staff', 97);
r = cards(v.html);
same([r.length, r[0], /id="rv-form"/.test(v.html)], [1, 'With The Subject Advisor The Life Sciences Subject Advisor has not sent the review yet. It was due Sunday 7 February.', false], 'a video still with the Subject Advisor');
same(cards(open('staff', 104).html)[0], 'With The Subject Advisor The Life Sciences Subject Advisor has not sent the review yet. It is due Friday 12 February, in 3 days.', 'a video with the Subject Advisor, in time');
v = open('staff', MATHS);
expect(/id="rv-form"/.test(v.html) && /Watch the whole video first, then fill in the review\. Due Saturday 13 February, in 4 days\./.test(v.html), 'an administrator is not given the form for a subject with no Subject Advisor');
// an administrator reads the review and that a director decides; a director has the outcome to record
v = open('staff', 98);
r = cards(v.html);
same([r.length, r[7], /id="out"/.test(v.html)], [8, 'Final Outcome A director records the final outcome. Anele Zulu is then told the outcome only, not the ratings or the comments.', false], 'a finished review for an administrator');
v = open(`made${DIRECTOR}`, 98);
expect(/<form class="card as-card" id="out" method="post" action="\/demo-reviews\/\?id=98" novalidate><h2>Final Outcome<\/h2><p class="m">Anele Zulu is told the outcome only, not the ratings or the comments\. No tutor agreement is uploaded yet, so an approved applicant cannot sign until one is\.<\/p>/.test(v.html) && (v.html.match(/<label><input type="radio" name="outcome" value="(approved|not_approved|resubmit)">(Approved|Not Approved|Resubmit Video)<\/label>/g) || []).length === 3 && /name="sxp_review" value="outcome" id="out-send">Record Outcome<\/button>/.test(v.html), "a director's outcome to record");
// decided ones
same(cards(open('staff', 92).html).slice(7), ['Final Outcome Approved on Tuesday 26 January at 10:15, by Site Owner.', 'Tutor Agreement No tutor agreement is uploaded yet. Upload it under Registrations, Settings in WP Admin; the applicant can sign once it is there.'], 'an approved application for an administrator');
v = open('staff', 99);
same([cards(v.html).slice(7), /<video /.test(v.html)], [['Final Outcome New video asked for on Wednesday 3 February at 09:40, by Site Owner.'], true], 'an application whose video was asked for again');

// ---------- a draft, and the review ----------
M = school(withDirector);
begin('a draft and the review', M.site);
// two parts filled in and saved
v = send('advisor', 104, 'draft', boxes({ ratings: [4, 5], notes: NOTES.slice(0, 2) }));
r = rec(v, 104);
same([sentTo(v), r.review_draft, r.review || ''], ['/demo-reviews/?id=104&did=draft', { ratings: [4, 5, 0, 0, 0], notes: [NOTES[0], NOTES[1], '', '', ''], rec: -1, comment: '' }, ''], 'a draft saved');
v = open('advisor', 104, ['get=did:draft']);
expect(saidOnLoad(v.html) === 'Draft saved.' && /<noscript><div class="toast show" role="status">Draft saved\.<\/div><\/noscript>/.test(v.html) && /name="rating_0" value="4" checked=['"]checked['"]>/.test(v.html) && /name="rating_1" value="5" checked=['"]checked['"]>/.test(v.html) && (v.html.match(/checked=['"]checked['"]/g) || []).length === 2 && v.html.includes(`maxlength="3000">${NOTES[0]}</textarea>`) && say(v.html) === '' && missAt(v.html) === '', `the draft on the page: ${saidOnLoad(v.html)}`);
l = lists(open('advisor').html);
same(l[0].rows[1], 'L Kagiso Molefe, application 104: Gr. 10 CAPS Life Sciences Tutor. Draft saved. Due Friday 12 February, in 3 days. [Continue Review|btn|/demo-reviews/?id=104]', 'the row of a draft');
// Submit Review with a part missing: kept as a draft, and the first missing part is named
const MISSING = [
  [{ ratings: [4, 5], notes: NOTES.slice(0, 2) }, 'Please rate Subject Knowledge first.', 'c2'],
  [{ ratings: [0, 5, 4, 3, 5], notes: NOTES, rec: 0, comment: 'x' }, 'Please rate Teaching Methodology first.', 'c0'],
  [{ ratings: [9, 5, 4, 3, 5], notes: NOTES, rec: 0, comment: 'x' }, 'Please rate Teaching Methodology first.', 'c0'],
  [{ ratings: [4, 5, 4, 3, 5], notes: [NOTES[0], NOTES[1], NOTES[2], '   ', NOTES[4]], rec: 0, comment: 'x' }, 'Please add your observations for Learner-Centred Approach.', 'c3'],
  [{ ratings: [4, 5, 4, 3, 5], notes: NOTES, comment: 'x' }, 'Please choose your final recommendation.', 'c5'],
  [{ ratings: [4, 5, 4, 3, 5], notes: NOTES, rec: 7, comment: 'x' }, 'Please choose your final recommendation.', 'c5'],
  [{ ratings: [4, 5, 4, 3, 5], notes: NOTES, rec: 2, comment: '  ' }, 'Please add your final comment.', 'c5'],
];
for (const [o, line, at] of MISSING) {
  v = send('advisor', 104, 'send', boxes(o));
  r = rec(v, 104);
  const p = open('advisor', 104, ['get=did:missing']);
  same([sentTo(v), r.review || '', Array.isArray((r.review_draft || {}).ratings), say(p.html), missAt(p.html), saidOnLoad(p.html)], ['/demo-reviews/?id=104&did=missing', '', true, line, at, ''], `a review with a part missing (${line})`);
}
expect(v.site.mail.length === 0, 'an email went out for a review that was not whole');
// what is typed is cleaned and cut, and shown as text
v = send('advisor', 104, 'draft', boxes({ ratings: [4], notes: ['<i>Line</i> one\nLine two <b>bold</b>'], comment: 'y'.repeat(3500) }));
r = rec(v, 104);
same([r.review_draft.notes[0], r.review_draft.comment.length], ['Line one\nLine two bold', 3000], 'what is typed is cleaned and cut');
expect(!/<i>Line|<b>bold/.test(open('advisor', 104).html), 'what was typed is on the page as markup');
// nobody else, a wrong code or a made-up wish changes anything
const before = JSON.stringify(rec(v, 104));
same(sentTo(send('advisor', 104, 'send', boxes(WHOLE), 'made-up')), '/demo-reviews/?id=104&did=again', 'a wrong code');
same(sentTo(send('advisor', 104, 'send', boxes(WHOLE), md5(`sxp_review_${STAFF}_104`))), '/demo-reviews/?id=104&did=again', "someone else's code");
same(sentTo(send('advisor', 104, 'send', boxes(WHOLE), md5(`sxp_review_${ADVISOR}_97`))), '/demo-reviews/?id=104&did=again', "another application's code");
same(sentTo(send('advisor', 104, 'everything', boxes(WHOLE))), '/demo-reviews/?id=104&did=again', 'a made-up wish');
for (const who of ['tutor', 'learner', 'parent', `made${APPLICANT}`]) same(sentTo(send(who, 104, 'send', boxes(WHOLE))), '/demo-reviews/?did=again', `${who} sends a review`);
same(sentTo(send('advisor', MATHS, 'send', boxes(WHOLE))), '/demo-reviews/?did=again', "a Subject Advisor sends another subject's review");
same(sentTo(send('advisor', 101, 'send', boxes(WHOLE))), '/demo-reviews/?did=again', 'a review of an application with no video');
v = visit('demo-reviews', ['get=id:104', 'post=sxp_review:send', `post=code:${md5(`sxp_review_${ADVISOR}_104`)}`, ...boxes(WHOLE)]);
expect(/^\/log-in\//.test(sentTo(v)), `a visitor who sends a review is sent to ${sentTo(v)}`);
same([JSON.stringify(rec(v, 104)), rec(v, MATHS).review || '', rec(v, 101).review || '', v.site.mail.length], [before, '', '', 0], 'something changed for someone who may not review');
same(saidOnLoad(open('advisor', 104, ['get=did:again']).html), 'That did not save. Please try again.', 'the line when it did not save');
// the whole review
v = send('advisor', 104, 'send', boxes(WHOLE));
r = rec(v, 104);
same([sentTo(v), r.review, r.review_draft || ''], ['/demo-reviews/?id=104&did=reviewed', { ...WHOLE, by: ADVISOR, name: 'Palesa Khumalo', at: TODAY }, ''], 'the review');
// a finished review adds its own line to the Subject Advisor's task log (owner, 19 Dec): once, on the day, for one video
const logsOf = (site, who) => Object.keys(site.posts).filter(i => site.posts[i].type === 'sxp_task_log' && String(site.posts[i].author) === String(who)).map(i => ({ key: site.meta[i]._sxp_log_key, ...site.meta[i]._sxp_log }));
let tl = logsOf(v.site, ADVISOR);
same([tl.length, tl[0] && tl[0].key, tl[0] && tl[0].kind, tl[0] && tl[0].lines, tl[0] && tl[0].refs], [1, `${ADVISOR}-2027-02`, 'sa', [{ id: 1, date: '2027-02-09', cat: 'Recruitment (demo review)', desc: 'Demo video review with written report, application 104: Gr. 10 CAPS Life Sciences Tutor', qty: 1, rate: null, link: '/demo-reviews/?id=104', notes: '', at: TODAY, edited: 0, late: false, removed: 0, files: [], auto: `review-104-${TODAY}` }], [`review-104-${TODAY}`]], "the line a review adds to the Subject Advisor's task log");
expect(!JSON.stringify(tl).includes('Kagiso'), "the task log's line names the applicant");
let tv = visit('task-log', ['user=advisor', 'get=month:2027-02']);
expect(/<h3>Recruitment \(demo review\)<\/h3><p>Demo video review with written report, application 104: Gr\. 10 CAPS Life Sciences Tutor<\/p><p class="meta">1 video, R35\.00<a href="\/demo-reviews\/\?id=104" target="_blank" rel="noopener noreferrer">Evidence<\/a><\/p><span class="state wait">Added from Demo Reviews today at 14:10<\/span>/.test(tv.html), `the review's line on the Task Log page: ${tv.html.slice(tv.html.indexOf('tl-line'), tv.html.indexOf('tl-line') + 600)}`);
let m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === 1 && m.to.join() === 'admin@example.com' && m.subject === 'Demo video reviewed: Kagiso Molefe, 21 out of 25' && /Recommendation: Recommend candidate/.test(m.message) && /Reviewed by: Palesa Khumalo/.test(m.message) && /A director records the final outcome here:\n\/demo-reviews\/\?id=104$/.test(m.message) && !/wp-admin/.test(m.message), `the note about the review: ${m.subject} | ${m.message}`);
v = open('advisor', 104, ['get=did:reviewed']);
r = cards(v.html);
same([saidOnLoad(v.html), r.length, r[0], r[4], /id="rv-form"|Final Outcome/.test(v.html)], ['Your review was submitted.', 7, '21 Out Of 25 Recommend candidate. Reviewed by Palesa Khumalo today at 14:10.', 'Learner-Centred Approach How well does the tutor support learner understanding? Some effort to explain concepts in a learner-friendly way 3 out of 5 Checked in with the learner often.', false], 'the review on the page');
// it is sent once: another form for it changes nothing
const kept = JSON.stringify(rec(v, 104).review);
v = send('advisor', 104, 'send', boxes({ ...WHOLE, ratings: [1, 1, 1, 1, 1] }));
same([sentTo(v), JSON.stringify(rec(v, 104).review), sentTo(send('advisor', 104, 'draft', boxes({ ratings: [2] }))), rec(v, 104).review_draft || '', v.site.mail.length], ['/demo-reviews/?id=104', kept, '/demo-reviews/?id=104', '', 1], 'a review sent a second time');
l = lists(open('advisor').html);
same([names(l[0]), l[1].rows[0]], [['L Mpho Sithole, application 97'], 'L Kagiso Molefe, application 104: Gr. 10 CAPS Life Sciences Tutor. Reviewed today at 14:10: 21 out of 25. Recommend candidate. [View|btn btn-ghost|/demo-reviews/?id=104]'], 'the lists after the review');
// an administrator fills in the review for a subject with no Subject Advisor
v = send('staff', MATHS, 'send', boxes({ ...WHOLE, rec: 1 }));
same([sentTo(v), rec(v, MATHS).review.name, rec(v, MATHS).review.rec], ['/demo-reviews/?id=110&did=reviewed', 'Site Owner', 1], "an administrator's review");
same([logsOf(v.site, STAFF).length, logsOf(v.site, ADVISOR)[0].lines.length], [0, 1], "an administrator's review added a task log line, or the Subject Advisor's line was added twice");

// ---------- the final outcome ----------
M = school(withDirector);
begin('the final outcome', M.site);
const D = `made${DIRECTOR}`;
// only a director records it
for (const who of ['staff', 'advisor']) { v = send(who, 98, 'outcome', ['post=outcome:approved']); same([sentTo(v), rec(v, 98).outcome || ''], ['/demo-reviews/?id=98', ''], `${who} records an outcome`); }
for (const who of ['tutor', 'learner']) { v = send(who, 98, 'outcome', ['post=outcome:approved']); same([sentTo(v), rec(v, 98).outcome || ''], ['/demo-reviews/?did=again', ''], `${who} records an outcome`); }
// none chosen, or a made-up one
v = send(D, 98, 'outcome');
same([sentTo(v), rec(v, 98).outcome || ''], ['/demo-reviews/?id=98&did=choose', ''], 'no outcome chosen');
expect(/<p class="say" id="out-say" role="status">Please choose the outcome first\.<\/p>/.test(open(D, 98, ['get=did:choose']).html), 'the line when no outcome is chosen');
v = send(D, 98, 'outcome', ['post=outcome:maybe']);
same([sentTo(v), rec(v, 98).outcome || ''], ['/demo-reviews/?id=98&did=choose', ''], 'a made-up outcome');
// not before the review is in
v = send(D, 97, 'outcome', ['post=outcome:approved']);
same([sentTo(v), rec(v, 97).outcome || '', v.site.mail.length], ['/demo-reviews/?id=97', '', 0], 'an outcome before the review');
same(sentTo(send(D, 98, 'outcome', ['post=outcome:approved'], 'made-up')), '/demo-reviews/?id=98&did=again', 'an outcome with a wrong code');
// Not Approved
v = send(D, 98, 'outcome', ['post=outcome:not_approved']);
r = rec(v, 98);
same([sentTo(v), r.outcome, Number(r.outcome_at), r.outcome_by], ['/demo-reviews/?id=98&did=outcome', 'not_approved', TODAY, String(DIRECTOR)], 'Not Approved');
m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === 1 && m.to.join() === 'anele@example.com' && m.subject === 'Your application: Gr. 12 IEB Life Sciences Tutor' && !/out of 25|Recommend|handwriting|strong candidate/i.test(m.message), `the applicant's email: ${m.subject} | ${m.message}`);
v = open(D, 98, ['get=did:outcome']);
same([saidOnLoad(v.html), cards(v.html).slice(7), /id="out"|id="agree"/.test(v.html)], ['The outcome was recorded.', ['Final Outcome Not approved today at 14:10, by Sizwe Ndlovu.'], false], 'Not Approved on the page');
// it is recorded once
v = send(D, 98, 'outcome', ['post=outcome:approved']);
same([sentTo(v), rec(v, 98).outcome, v.site.mail.length], ['/demo-reviews/?id=98', 'not_approved', 1], 'an outcome recorded a second time');
l = lists(open(D).html);
same([l[0].none, l[2].rows[0]], ['You are all caught up.', 'L Anele Zulu, application 98: Gr. 12 IEB Life Sciences Tutor. Not approved today at 14:10. [View|btn btn-ghost|/demo-reviews/?id=98]'], 'the lists after the outcome');
// while nobody is ticked as a director, every administrator records it
M = school();
begin('the outcome while no director is set', M.site);
expect(/id="out"/.test(open('staff', 98).html) && lists(open('staff').html)[0].title === 'To Decide', 'an administrator is not given the outcome while no director is set');
v = send('staff', 98, 'outcome', ['post=outcome:approved']);
same([sentTo(v), rec(v, 98).outcome, rec(v, 98).outcome_by], ['/demo-reviews/?id=98&did=outcome', 'approved', String(STAFF)], 'an administrator records the outcome');

// ---------- a new video asked for ----------
M = school(withDirector);
begin('a new video asked for', M.site);
v = send(D, 98, 'outcome', ['post=outcome:resubmit']);
same([sentTo(v), rec(v, 98).outcome], ['/demo-reviews/?id=98&did=outcome', 'resubmit'], 'Resubmit Video');
m = v.site.mail[v.site.mail.length - 1];
expect(m.to.join() === 'anele@example.com' && m.subject === 'Please upload a new demo video: Gr. 12 IEB Life Sciences Tutor', `the applicant's email: ${m.subject}`);
l = lists(open(D).html);
same([names(l[0]), l[2].rows[0]], [[], 'L Anele Zulu, application 98: Gr. 12 IEB Life Sciences Tutor. New video asked for today at 14:10. [View|btn btn-ghost|/demo-reviews/?id=98]'], 'the lists while a new video is awaited');
same(cards(open(D, 98).html).slice(7), ['Final Outcome New video asked for today at 14:10, by Sizwe Ndlovu.'], 'the page while a new video is awaited');
same(names(lists(open('advisor').html)[1])[0], 'L Anele Zulu, application 98', "the Subject Advisor's list while a new video is awaited");
// the new video is in: the review starts again (the site clears the old review and outcome when it comes in)
M = school(X => { withDirector(X); Object.assign(X.site.meta[98], { _sxp_review: '', _sxp_outcome: '', _sxp_outcome_at: '', _sxp_outcome_by: '', _sxp_video_at: String(sast(new Date(2027, 1, 9, 9, 0))) }); });
begin('the new video is in', M.site);
l = lists(open('advisor').html);
same(l[0].rows[2], 'L Anele Zulu, application 98: Gr. 12 IEB Life Sciences Tutor. Due Sunday 14 February, in 5 days. [Start Review|btn|/demo-reviews/?id=98]', 'the new video to review');
expect(/id="rv-form"/.test(open('advisor', 98).html), 'the form is not open again for the new video');

// ---------- Approved, the agreement and the tutor's dashboard ----------
const signedUp = X => {
  withDirector(X);
  X.site.users[NEW_TUTOR] = { user_login: 'nandi@example.com', user_email: 'nandi@example.com', display_name: 'Nandi Mthembu', first_name: 'Nandi', last_name: 'Mthembu', roles: ['sxp_applicant'], registered: '2027-01-18 10:00:00' };
  Object.assign(X.site.meta[92], { _sxp_user: String(NEW_TUTOR), _sxp_signed_at: String(sast(new Date(2027, 1, 5, 10, 0))), _sxp_signed_name: 'Nandi Mthembu' });
};
M = school(X => { withDirector(X); });
begin('approved, waiting for the signature', M.site);
withAgreement();
v = open(D, 98);
expect(/is told the outcome only, not the ratings or the comments\.<\/p>/.test(v.html) && !/No tutor agreement/.test(v.html), 'the outcome card speaks of a missing agreement when one is saved');
v = open('staff', 92);
same([cards(v.html)[8], /<div class="card as-card" id="agree">/.test(v.html), /Open The Tutor Dashboard/.test(v.html)], ['Tutor Agreement Waiting for Nandi Mthembu to sign.', true, false], 'waiting for the signature');
v = send('staff', 92, 'tutor');
same([sentTo(v), rec(v, 92).tutor_at || ''], ['/demo-reviews/?id=92', ''], 'the dashboard opened before the agreement is signed');
M = school(signedUp);
begin("the tutor's dashboard", M.site);
withAgreement();
v = open('staff', 92);
expect(/<div class="card as-card" id="agree"><h2>Tutor Agreement<\/h2><p class="m">Signed as Nandi Mthembu on Friday 5 February at 10:00\. Opening the tutor dashboard makes the account a tutor and emails them\. The courses of this position are not made yet: tick the tutor&#039;s courses later on their profile in WP Admin, under Courses This Tutor Teaches\.<\/p>/.test(v.html) && /<button class="btn" type="submit" name="sxp_review" value="tutor">Open The Tutor Dashboard<\/button>/.test(v.html), 'the agreement signed, with the button');
expect(!/Tutor Agreement|id="agree"/.test(open('advisor', 92).html), 'a Subject Advisor is shown the agreement');
// a Subject Advisor cannot open it; nor can it be opened while Tutor LMS is off
v = send('advisor', 92, 'tutor');
same([sentTo(v), rec(v, 92).tutor_at || '', v.site.users[NEW_TUTOR].roles.join()], ['/demo-reviews/?id=92&did=again', '', 'sxp_applicant'], 'a Subject Advisor opens the dashboard');
v = send('staff', 92, 'tutor', [], undefined, false);
same([sentTo(v), rec(v, 92).tutor_at || '', v.site.users[NEW_TUTOR].roles.join()], ['/demo-reviews/?id=92&did=notutor', '', 'sxp_applicant'], 'the dashboard opened while Tutor LMS is off');
same(saidOnLoad(open('staff', 92, ['get=did:notutor']).html), 'Tutor LMS is switched off, so the account could not be made a tutor.', 'the line while Tutor LMS is off');
// an administrator opens it
v = send('staff', 92, 'tutor');
r = rec(v, 92);
same([sentTo(v), Number(r.tutor_at), v.site.users[NEW_TUTOR].roles.join(), v.site.usermeta[NEW_TUTOR]._tutor_instructor_status], ['/demo-reviews/?id=92&did=tutor', TODAY, 'tutor_instructor', 'approved'], 'the dashboard opened');
m = v.site.mail[v.site.mail.length - 1];
expect(v.site.mail.length === 1 && m.to.join() === 'nandi@example.com', `the tutor's email went to ${m && m.to.join()}`);
v = open('staff', 92, ['get=did:tutor']);
same([saidOnLoad(v.html), cards(v.html)[8], /Open The Tutor Dashboard/.test(v.html)], ['The tutor dashboard is open, and the tutor has been emailed.', 'Tutor Agreement Signed as Nandi Mthembu on Friday 5 February at 10:00. The tutor dashboard was opened today at 14:10. The tutor has no course yet. Tick their courses on their profile in WP Admin, under Courses This Tutor Teaches.', false], 'the page after the dashboard is opened');
v = send('staff', 92, 'tutor');
same([sentTo(v), v.site.mail.length], ['/demo-reviews/?id=92', 1], 'the dashboard opened a second time');

// A position whose course is made: the new tutor is added to it, the way Tutor LMS lists an instructor on a course.
M = school(X => { signedUp(X); X.site.meta[92]._sxp_job_title = 'Gr. 11 CAPS Life Sciences Tutor'; });
begin("the tutor's dashboard, with the position's course", M.site);
v = open('staff', 92);
expect(/Opening the tutor dashboard makes the account a tutor, adds them to CAPS Grade 11 Life Sciences, and emails them\.<\/p>/.test(v.html), 'the card does not say which course the tutor is added to');
v = send('staff', 92, 'tutor');
same([sentTo(v), v.site.users[NEW_TUTOR].roles.join(), (v.site.usermeta[NEW_TUTOR]._tutor_instructor_course_id || []).map(String)], ['/demo-reviews/?id=92&did=tutor', 'tutor_instructor', [String(M.ids['Life Sciences'])]], 'the tutor is added to the course of the position');
v = open('staff', 92, ['get=did:tutor']);
same(cards(v.html)[8], 'Tutor Agreement Signed as Nandi Mthembu on Friday 5 February at 10:00. The tutor dashboard was opened today at 14:10. The tutor teaches CAPS Grade 11 Life Sciences. Change this on their profile in WP Admin, under Courses This Tutor Teaches.', 'the page says what the tutor teaches');
// The new tutor's Home has the course at once.
v = visit('dashboard', [`user=made${NEW_TUTOR}`]);
expect(/<h3>CAPS Grade 11 Life Sciences<\/h3>/.test(v.html), "the new tutor's Home does not have the course");

// ---------- Home leads here ----------
M = school(X => { withDirector(X); X.site.meta[104]._sxp_review_draft = JSON.stringify({ ratings: [4, 0, 0, 0, 0], notes: ['', '', '', '', ''], rec: -1, comment: '' }); });
begin('Home leads here', M.site);
const waits = (who, title) => { const h = visit('dashboard', [`user=${who}`]).html, s = h.split('<section class="sec">').slice(1).map(x => x.split('</section>')[0]).find(x => (x.includes(`<h2>${title}</h2>`) || x.includes(`<h2>${title} <span class="tk-n">`))) || ''; return [(s.match(/<a href="([^"]*)">View All<\/a>/) || [])[1], ...[...s.matchAll(/<h3>([^<]*)<\/h3><p>([^<]*)<\/p><\/div>\s*<div class="act">(?:<a class="([^"]*)" href="([^"]*)">([^<]*)<\/a>)?/g)].map(x => `${un(x[1])}: ${un(x[2])} [${x[5] || ''}|${x[3] || ''}|${un(x[4] || '')}]`), /<a class="btn btn-ghost" href="\/demo-reviews\/">Demo Reviews<\/a>/.test(h)]; };
same(waits('advisor', 'Awaiting Your Action'), ['/demo-reviews/', 'Mpho Sithole, application 97: Gr. 12 CAPS Life Sciences Tutor. Review the demo video. It was due Sunday 7 February. [Start Review|btn|/demo-reviews/?id=97]', 'Kagiso Molefe, application 104: Gr. 10 CAPS Life Sciences Tutor. Review the demo video. Due Friday 12 February, in 3 days. [Continue Review|btn|/demo-reviews/?id=104]', true], "a Subject Advisor's Home");
// no View All for an administrator (23 Dec, as the mock): the list holds more than reviews
same(waits('staff', 'Waiting For A Director'), [null, 'Anele Zulu, application 98: Gr. 12 IEB Life Sciences Tutor. Reviewed on Thursday 4 February at 19:10: 23 out of 25. A director decides the final outcome. [View Review|btn btn-ghost|/demo-reviews/?id=98]', true], "an administrator's Home");
same(waits(D, 'Awaiting Your Action'), [null, 'Anele Zulu, application 98: Gr. 12 IEB Life Sciences Tutor. Reviewed on Thursday 4 February at 19:10: 23 out of 25. Decide the final outcome. [View Review|btn|/demo-reviews/?id=98]', true], "a director's Home");
same(waits(D, 'Reviews Running Late').slice(1, 2), ["Mpho Sithole, application 97: Gr. 12 CAPS Life Sciences Tutor. The Life Sciences Subject Advisor's review was due Sunday 7 February. [||]"], 'the reviews running late');

// ---------- reminders about a review: the day before it is due, and when it is late ----------
M = school();
begin('reminders about a review', M.site);
const SOON = 'Demo video review due tomorrow: ', LATE = 'Demo video review is late: ';
const nudges = x => x.site.mail.filter(mail => mail.subject.startsWith(SOON) || mail.subject.startsWith(LATE)).map(mail => `${mail.subject} > ${mail.to.join()}`);
const nudge = now => visit('x', ['cron=sxp_nudge_run:0'], now);
v = nudge('2027-02-09T03:00');
same(nudges(v), [], 'in the night');
v = nudge();
const ADVISORS = 'palesa.khumalo@example.com,zanele@example.com', OFFICE = 'admin@example.com';
const MPHO = 'Mpho Sithole, Gr. 12 CAPS Life Sciences Tutor', BONGANI = 'Bongani Radebe, Gr. 12 CAPS Maths Tutor';
// 97 was due on Sunday 7 February: its Subject Advisors are reminded, and staff are told. Nothing yet for 104 (due
// later), the Maths one (due on the 13th), the reviewed one, the ones with no video, or one that is not shortlisted.
same(nudges(v), [`${LATE}${MPHO} > ${ADVISORS}`, `${LATE}${MPHO} > ${OFFICE}`], 'the late one');
let note = v.site.mail.find(mail => mail.subject === LATE + MPHO && mail.to.join() === ADVISORS).message;
for (const line of ['The review of this demo video is late. It was due on Sunday 7 February 2027.', 'Applicant: Mpho Sithole, application 97', 'Position: Gr. 12 CAPS Life Sciences Tutor', 'Watch the video and fill in the assessment here:', '/demo-reviews/?id=97']) expect(note.includes(line), `the Subject Advisor's email does not say "${line}"`);
expect(!note.includes('wp-admin'), "the Subject Advisor's email points at WP Admin");
note = v.site.mail.find(mail => mail.subject === LATE + MPHO && mail.to.join() === OFFICE).message;
for (const line of ['The Subject Advisor for Life Sciences has been reminded. If they cannot do it, a director can watch the video and fill in the review here:', '/wp-admin/admin.php?page=sxp-demo-reviews&id=97']) expect(note.includes(line), `the email to staff does not say "${line}"`);
v = nudge('2027-02-09T15:10'); v = nudge('2027-02-10T09:00');
same(nudges(v).length, 2, 'the late one is told once');
// The Maths video came in on Monday 8 February at 10:00: due on Saturday 13 February. No Subject Advisor has Maths.
v = nudge('2027-02-12T09:00');
same(nudges(v).filter(x => x.includes('Bongani')), [], 'more than a day before it is due');
v = nudge('2027-02-12T11:00');
same(nudges(v).filter(x => x.includes('Bongani')), [`${SOON}${BONGANI} > ${OFFICE}`], 'the day before it is due, with no Subject Advisor');
note = v.site.mail.find(mail => mail.subject === SOON + BONGANI).message;
for (const line of ['The review of this demo video is due tomorrow, Saturday 13 February 2027.', 'No Subject Advisor is set for Maths, so this came to you.', '/demo-reviews/?id=' + MATHS]) expect(note.includes(line), `the email about a subject with no Subject Advisor does not say "${line}"`);
v = nudge('2027-02-13T11:00');
same(nudges(v).filter(x => x.includes('Bongani')), [`${SOON}${BONGANI} > ${OFFICE}`, `${LATE}${BONGANI} > ${OFFICE}`], 'late, with no Subject Advisor');
v = nudge('2027-02-14T11:00');
same(nudges(v).filter(x => x.includes('Bongani')).length, 2, 'told once each');
// With a Subject Advisor, the day before goes to them alone.
const kagiso = nudges(v).filter(x => x.includes('Kagiso'));
same([kagiso.length, kagiso.every(x => x.startsWith(SOON) ? x.endsWith(`> ${ADVISORS}`) : true), kagiso.filter(x => x.startsWith(SOON)).length], [3, true, 1], 'the one that was due later: once the day before, to the Subject Advisors, then late to them and to staff');
// A new video starts afresh; a reviewed one is left alone.
let after = JSON.parse(fs.readFileSync(db, 'utf8'));
after.meta[97]._sxp_video_at = String(sast(new Date(2027, 1, 14, 12, 0)));
after.meta[MATHS]._sxp_review = JSON.stringify({ ratings: [4, 4, 4, 4, 4], notes: ['a', 'b', 'c', 'd', 'e'], rec: 0, comment: 'x', by: STAFF, at: sast(new Date(2027, 1, 14, 12, 0)) });
fs.writeFileSync(db, JSON.stringify(after));
const count = nudges(v).length;
v = nudge('2027-02-15T11:00');
same(nudges(v).length, count, 'a new video is not late');
v = nudge('2027-02-18T13:00');
same(nudges(v).slice(count), [`${SOON}${MPHO} > ${ADVISORS}`], 'the new video, the day before it is due');

console.log(`review cases: ${stories} stories, ${visits} visits, errors ${JSON.stringify(errors, null, 1)}`);
