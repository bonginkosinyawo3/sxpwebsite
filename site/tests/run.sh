#!/usr/bin/env bash
# Checks the theme before a push. Usage: site/tests/run.sh [folder for the screenshots]
#   1. the theme has the mock's latest styles (site/build.py --check)
#   2. every PHP file is free of syntax errors
#   3. the pages render with the WordPress stand-in (shim.php) without a PHP notice
#   4. the Log In page does the right thing with each kind of visit (login-cases.js)
#   5. Home, 2027 Packages and Log In match the mock at five screen sizes; menus and switches work;
#      the plain page and "not found" hold up; the sale date line goes away on the day
#   6. the pages that have no mock hold up at five screen sizes: the four legal pages (check-legal.js),
#      About Us (check-about.js) and Contact Us (check-contact.js)
#   7. Register and Contact Us do the right thing with each form that is sent: what is saved, which emails
#      go out, what Paystack is asked and what counts as paid (register-cases.js, with a stand-in for Paystack);
#      and Register matches the mock step by step and checks its boxes in the browser (compare-register.js)
#   8. Choose Subjects and Checkout do the right thing with each visit: the steps with JavaScript off, what is
#      saved as a package order, what is refused, the charge date step, coming back to change a saved choice (choose-cases.js);
#      and both match the mock step by step in the browser (compare-choose.js)
#   9. Join Our Team and the tutor application form (no mock): the positions and each position's page, what is
#      saved from an application, the three files locked away and opened by staff only, what is refused
#      (join-cases.js); and the pages and the five parts of the form in the browser (check-join.js)
#  10. Course Set-Up in WP Admin: the year's courses made in Tutor LMS as drafts, none twice, and who may be
#      enrolled in one (course-cases.js, with a stand-in for Tutor LMS)
#  11. the learner dashboard: who gets Home, My Courses and the course page and who is sent to log in or left
#      with Tutor LMS's own page, what counts as a lesson done, what a lesson can hold, what "Mark As
#      Complete" does, and where each of Tutor LMS's own screens sends a visitor or a learner (dash-cases.js);
#      Home and My Courses match the mock box by box for the mock's own sample learner at the mock's own
#      moment, with the menu links to pages not built yet switched off (compare-dash.js); and the course page
#      matches the mock on two of its lessons, with its topic list, menu drawer and Full Screen (compare-course.js)
#  12. the timetable: the screen in WP Admin where staff set each grade's week, what is saved and what is
#      refused, who may save, the first and last day of lessons and the breaks, which lessons count as ahead at
#      a given moment, and the Timetable page for each kind of visitor (timetable-cases.js); the Timetable page
#      matches the mock box by box and its PDF matches the mock's, instruction by instruction (compare-timetable.js)
#  13. live lessons: what Home, Upcoming Live Lessons, My Courses and the course page say minute by minute around
#      a lesson, from when to when the Teams link is on the page, and who gets it (live-cases.js); the same pages
#      match the mock at three moments, with Class Details, the words counting down and the page asked for again
#      when a lesson opens (compare-live.js)
#  14. Help: who gets the page and which questions it shows (dash-cases.js); the page matches the mock with its
#      questions closed and open, and holds up with JavaScript off (compare-help.js)
#  15. announcements: the box staff fill in under WP Admin, what is saved and what is refused (its files too), who
#      may save, who reads which announcement, the words for when it was posted, the number of new ones in the menu,
#      the files under the text, and what never reaches the page (news-cases.js); the Announcements page matches the mock as it opens, with the
#      earlier ones shown and with nothing posted, and the earlier ones open in place (compare-news.js). Home's
#      own Announcements part and the number in the menu are compared with the mock in compare-dash.js.
#  16. the dashboard tour: when Home says the tour is to start by itself, which parts it goes round, and who has
#      it at all (dash-cases.js); on Home it matches the mock's tour step by step, ends with Done, Skip Tour and
#      Escape, keeps the page still under it, and starts by itself once or from the Help page's link (compare-tour.js)
#  17. Account Settings: who gets it, what each form refuses and saves, the emails, the limit on wrong passwords,
#      and logging in afterwards with the new email or password (account-cases.js); the page and its forms match
#      the mock, open and close, and send what the server reads, also with JavaScript off (compare-account.js)
#  18. Assessments: which quizzes and assignments a learner has, the line under each, what counts as handed in and
#      marked, the order, who gets the page (assessment-cases.js); the page matches the mock as it opens, with the
#      earlier ones shown, with none, with all or none handed in, and holds up with JavaScript off (compare-assessments.js)
#  19. Resources: the box staff fill in and what is saved, who may add and change one (an administrator everyone's,
#      a tutor and a Subject Advisor their own, a tutor only in the courses they tutor), the list in WP Admin, which
#      files a learner sees and in what order, the groups, the lines for no files and no courses (resource-cases.js); the page matches the mock as it opens, with every
#      group open, with ?subject=, with one file and with none, and holds up with long names and JavaScript off
#      (compare-resources.js)
#  20. the file viewer: the links that open a file in it and the ones that stay links (dash-cases.js and
#      resource-cases.js); on Resources it matches the mock's viewer for a PDF, Word, PowerPoint and Excel file, as
#      each opens and zoomed in; it opens from a lesson and from an announcement as the mock's does, closes with Back
#      and Escape, downloads the same file, lets a learner type in an Excel file, loads each reader from the theme only
#      when needed, leaves Ctrl and a tap to the browser, offers a new tab for a file that has gone, and is only on a
#      lesson, on Resources, on Home and on Announcements (compare-viewer.js)
#  21. parents: the account link staff make in WP Admin and every refusal, which learner a parent sees, the menu,
#      Home, the other pages in a parent's words, never a Join button or the Teams link, the announcements sent to
#      parents (parent-cases.js); a parent's Home, Courses, course page, Upcoming Live Lessons, Timetable,
#      Assessments, Resources, Help and Announcements match the mock set to its parent, with Class Details, the
#      account menu and More, at five screen sizes (compare-parent.js)
#  22. the first look at a Proof of Payment, for staff: the site's own PDF reader reads the sample proofs in proofs/
#      (written by several programs, and by hand in the dialects those do not write), tells a scan, a photo and a
#      locked file apart from one it can read, and finds or misses the fee, our account number and the payment
#      reference however a bank writes them (proof-cases.php)
#  23. package payments: a package's first payment at Checkout and what it sets up (the accounts, the subscription,
#      the classes, the emails); each month's payment from the saved card on its billing date, to the year's end; a
#      payment that fails, the tries after it, the days of grace and the classes closing; cancelling and resuming;
#      changing the package; a new card; a chosen charge day (the first payment in full, the second for the days up
#      to the chosen day); every answer Paystack can give, and none; who may do what; what staff see in
#      WP Admin and ending a subscription there; and that no card code or key reaches an email, a record or a page
#      (billing-cases.js, with a stand-in for Paystack); the parent's Subscription page, the Subscription tab of
#      Account Settings and the parent's Home match the mock in each state, with the sheets, each button's form, the
#      receipt as a PDF, and JavaScript off, at five screen sizes (compare-sub.js)
#  24. our own page for one quiz or one assignment: who gets it, a quiz handed in and marked by Tutor LMS, the
#      quizzes it cannot show (they keep Tutor LMS's own page), an assignment handed in as files and the note Tutor
#      LMS reads, the files that are refused, that nothing is left behind when it fails, who may open a handed-in
#      file, what a parent sees, and the step on the course page (assess-do-cases.js, with a stand-in for Tutor
#      LMS's marking); the page and the step match the mock in each state for the learner and the parent, with
#      what the browser sends, the files a learner cannot choose, a photo made smaller, the line while files are
#      sent, and JavaScript off, at five screen sizes (compare-assess-do.js)
#  25. a tutor applicant's journey: the account and the emails when staff shortlist an application, the applicant's
#      one page at each stage, the demo video sent in pieces and kept locked, who may play it (whole and in parts),
#      the Subject Advisor's review and who sets an advisor's subjects, the outcome a director records, a new video
#      asked for, the agreement signed, the tutor's dashboard opened, and every refusal (applicant-cases.js); the
#      page and its two sheets match the mock's tutor.html in each state, a real video goes up from the browser, the
#      agreement is signed with and without JavaScript, at five screen sizes (compare-applicant.js, which serves the
#      page itself on a spare port)
#  26. motion (owner, 18 Dec): a button's press and release, the Sign In list, the account menu, a sheet and the
#      phone's drawer fade in and out and are gone afterwards, links still lead where they did, on the mock and on the
#      theme, and nothing moves for someone who asked their device for less motion (check-motion.js). Every other
#      browser check runs with less motion asked for (calm.js), so boxes are measured at rest
#  27. the team's portal (owner, 18 Dec): who the team are and which courses are theirs, their Home (what waits, My
#      Courses, Shortcuts, Go To Tutor LMS in the menu), the course page as they see it (Add Step, Edit Step, no
#      progress, a quiz only described), the links on Announcements, Resources and Timetable and who gets each, a
#      tutor kept out of WP Admin, that a learner and a parent are shown none of it, that the team cannot do a
#      learner's work, and who is given the Microsoft Teams link: a tutor for their own lessons, a Subject Advisor
#      for their subjects', an administrator for every course's, with Live Lessons in their menu (team-cases.js)
#  28. class plans (owner, 18 Dec): who gets Class Plans, the list of the next seven days, the form and whose lessons
#      it opens for, a plan saved, changed and read by the learner, the parent and the team, every refusal with its
#      words, the files (kinds, sizes, how many, kept and taken off), and that nobody else can post one
#      (plan-cases.js); the page, its form, a tutor's Home and the learner's Class Details match the mock's
#      class-plans.html, tutor.html and live.html, a plan is saved with real files from the browser, and the form
#      works with JavaScript off, at five screen sizes (compare-plans.js, which serves the pages itself on a spare port)
#  29. the eye (owner, 9 Dec): who may hide a step from learners and show it again (the course's tutor and an
#      administrator), the lines the page says, everything a hidden lesson, quiz or assignment is left out of for
#      the learner and the parent (the topic list, the counts, Previous and Next, Assessments), where a hidden step's
#      own address leads, and that nobody else and nothing made up turns a step (eye-cases.js); the tutor's course
#      page, a step hidden from the list and from the corner, and the learner's list match the mock's course.html,
#      the eye works in place, when that fails, and with JavaScript off, at five screen sizes (compare-eye.js, which
#      serves the pages itself on a spare port)
#  30. Demo Reviews on the dashboard (owner, 18 Dec): who gets the page and where it sits in the menu, the lists for a
#      Subject Advisor, an administrator and a director, whose one application is, a draft, each part a review can
#      lack, the review sent once, the outcome and who records it, a new video asked for, the agreement and Open The
#      Tutor Dashboard, the rows on Home that lead there, and that nobody else, a wrong code or a made-up wish
#      changes anything (review-cases.js); Home's rows, the lists, the form, the review as read and the outcome match
#      the mock's reviews.html, review.html and admin.html, a draft is saved in place, the form is checked before it
#      is sent, and all of it works with JavaScript off, at five screen sizes (compare-reviews.js, which serves the
#      pages itself on a spare port)
#  31. the example content (owner, 19 Dec): the part of Course Set-Up that offers it, the two topics with every kind
#      of step as Tutor LMS keeps them, the questions, the files, the two live lessons, the tutor on both courses and
#      the class plans; what a learner and the tutor then see, a quiz taken and marked; loading twice; removing it
#      with everything else left as it was; who may press the buttons; and what happens when the files cannot be
#      copied, a lesson is already there, the courses are not made or Tutor LMS is off (example-cases.js)
#  32. the Task Log (owner, 19 Dec): who gets the page and its place in the menu, a tutor's and a Subject Advisor's
#      month with every category and what the lines and the invoice come to, every refusal, a line changed and
#      removed before and after the month is submitted with its mark, the invoice details kept locked and shown by
#      their endings, submitting, the months a person reaches, the administrators' list and view, a person's own
#      rates, the words the PDF is made from, and that nobody reads or changes another's (task-log-cases.js); the
#      page, its forms and the administrators' list match the mock's task-log.html, the PDF reads as the mock's
#      word for word, and all of it works with JavaScript off, at five screen sizes (compare-task-log.js, which
#      serves the pages itself on a spare port)
#  33. the Year Planner (owner, 19 Dec): who gets the page and its place in the menu; a month, 3 months, the year
#      and any months, with their addresses; the day the task logs are due and the school breaks, which show by
#      themselves; an event added with every refusal, its links, locked files and tasks, and the emails; an event
#      that repeats; who sees, changes and removes which event; tasks ticked; the calendar file; a reminder
#      before an event, the email to everyone when one is added, an event dragged to another day, a whole repeat
#      changed and removed at once and the year's events for the PDF (owner, 20 Dec); and the form without
#      JavaScript (planner-cases.js); the page, its sheets and its form match the mock's planner.html as an
#      administrator, a tutor, a Subject Advisor and a director, at five screen sizes, with a real drag and the
#      year's PDF word for word (compare-planner.js, which serves the pages itself on a spare port)
#  34. the emails that keep people moving (owner, 22 Dec): a family that registered and has no package is reminded
#      twice and never a third time, in the daytime only, and not while packages cannot be paid for or the learner
#      has an account; a package left at Checkout is reminded of once; the family is told once when staff confirm a
#      Proof of Payment; "send the link again" on Checkout after the payment (nudge-cases.js); the email when the
#      year's subscription ends (billing-cases.js); the email to an applicant who is not shortlisted
#      (applicant-cases.js); the reminders about a demo video's review (review-cases.js)
#  35. what waits, on Home (owner, 22 Dec): the office's rows with their counts and where each leads, what is not
#      set up, a tutor's and a Subject Advisor's rows, the team's Help and Account Settings, and a tutor's courses
#      ticked on their profile (team-cases.js); a new tutor is added to the course of their position
#      (review-cases.js); a month marked as paid, by an administrator only and once (task-log-cases.js); the rows'
#      look and spacing against the mock's (compare-reviews.js), and the paid month's (compare-task-log.js)
#  36. an announcement by email (owner, 22 Dec): the tick, who it goes to, once only and in batches, a draft and
#      one set to post later (news-cases.js); the class list: who reads it, what it shows and what it never shows
#      (team-cases.js)
#  37. formulas in a lesson's text (owner, 22 Dec): a formula comes through WordPress's tidying as typed, the
#      browser draws it with KaTeX from the theme and nothing from another site, and a lesson without one fetches
#      nothing more (formula-cases.js, which serves the theme's files itself on a spare port)
#  38. changes to the timetable for one day, who pressed Join and a recording tied to its live lesson (owner,
#      22 Dec): told inside timetable-cases.js, live-cases.js and eye-cases.js
#  39. who the office is (owner, 23 Dec): a director, a VA and a Payments VA, the two rights and what each may
#      reach: Home and its lists, the menu, the pages a VA is kept off, the screens, files and saves of WP Admin,
#      what a VA reads on a registration and an application, the Payments tick, and a site with no VA (va-cases.js)
#  40. Payments, family by family (owner, 23 Dec): who gets the page; a proof checked and the fee confirmed; a family
#      that is behind and End Subscription; a refund recorded, approved or declined by a director and marked as
#      paid back, with who is emailed at each step; History and Find A Learner; the rows on Home; and the lines
#      kept for the directors (pay-cases.js); the page and every form against the mock's payments.html at five
#      screen sizes, Find A Learner as it is typed, and the forms with JavaScript off (compare-payments.js, which
#      serves the pages itself on a spare port)
#  41. The directors' Overview (owner, 23 Dec): who gets the page; The Year's numbers against records counted by
#      hand, and the month on a director's Home; Team, with when each last logged in; Activity, with the line kept
#      for each thing the office does and what a line leaves out (over-cases.js); the three parts against the
#      mock's overview.html at five screen sizes, and Show with JavaScript off (compare-overview.js)
#  42. The ATPs (owner, 5 and 23 Dec): who gets the page and which courses each person has; a plan written week by
#      week and everything the form refuses; a draft that stays its writers' until it is shared; a tutor's request
#      and its answer, with Home's row and each email; a subject with no Subject Advisor (atp-cases.js); the page
#      and each of its forms against the mock's atp.html at five screen sizes as the tutor, the Subject Advisor, a
#      VA and a director, and the course chosen and a week added with JavaScript off (compare-atp.js)
#  43. Session observations (owner, 5 and 23 Dec): who gets the page; Observe A Lesson, whose lessons each person may
#      observe and everything it refuses; the form as a draft, sent with a part missing and submitted, with the
#      email and the Task Log line; who reads it and when the tutor first did; a director observing, the follow-up
#      list and Home's row; a draft removed (observe-cases.js); the lists, the form and what was submitted against
#      the mock's observations.html and observation.html at five screen sizes as the tutor, the Subject Advisor and
#      a director, and an observation started and submitted with JavaScript off (compare-observations.js)
#  44. Marking (owner, 5 and 23 Dec): who gets the page and whose scripts each person marks; one assignment's
#      scripts; a mark with everything the form refuses, saved and held where the learner does not see it; a
#      script returned on its own, with the emails and who opens the marked script's files; Return All Marked; a
#      returned mark corrected; Home's row; a mark given on Tutor LMS's own screen, work handed in again and an
#      assignment with no total marks (mark-cases.js); the lists, one assignment and the script's form against the
#      mock's marking.html at five screen sizes as the tutor, the Subject Advisor and a director, and a mark
#      saved, returned and Return All Marked with JavaScript off (compare-marking.js)
#  45. What a director can change in WP Admin (owner, 23 Dec): the page and who may save it; a changed fee, package
#      price and late payment fee on every page that names them; values that cannot be right; a family already
#      paying keeps its price and a registration keeps its fee; the contact details on the pages, in the
#      policies and in the emails (settings-cases.js)
#  46. The tutor agreement (owner, 23 Dec), with a made-up sample agreement: uploaded in Settings and the files that
#      are refused; kept locked and out of the Media Library; an approved applicant signs, and every refusal; who
#      may open a signed agreement and the policies; a director signs for ScienceXperts; a signed agreement keeps
#      its words when a newer one is uploaded; a shorter agreement asks for less; Your Documents on Help; and a
#      deleted application takes its signatures along (agreement-cases.js). The signing itself in a browser, with
#      drawn signatures and the signed PDF read: compare-applicant.js
#  47. Someone who is a Subject Advisor and a tutor (owner, 25 Dec), with the role Subject Advisor And Tutor: who is
#      both and what they are called; their Home and menu, with the Subject Advisor's and the tutor's as before; the
#      one Task Log and invoice; a demo review's line; the planner's events for both groups; Observations; Help; the
#      directors' list of the team; and what choosing each role under Users does to the tutor's side in Tutor LMS
#      (both-cases.js)
#  48. The team's look (owner, 25 Dec: "Put the trial look on the website"): who has it (the team and an applicant
#      on every page but the course page; a learner and a parent never), the menu's groups for each role, Home in
#      the order a phone reads it, and the count beside each list's heading (team-cases.js); the pages' boxes
#      against the mock's, which carries the same look (the compare-*.js of the team's pages)
# Needs php, python3, node with Playwright, and pdfinfo, pdftotext and pdfimages (poppler-utils) to read the Task
# Log's, the Year Planner's and the signed agreement's PDF.
# Uses ports 8765 and 8771 for the length of the run, and 8793 for the formula checks.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
THEME="$REPO/site/wp-content/themes/sciencexperts"
OUT="${1:-$(mktemp -d)}"
ROOT="$OUT/root"

python3 "$REPO/site/build.py" --check
find "$REPO/site/wp-content" -name '*.php' -print0 | xargs -0 -n1 php -l > /dev/null

mkdir -p "$ROOT/wp-content/themes"
cp -R "$THEME" "$ROOT/wp-content/themes/"
php "$HERE/shim.php" "$THEME" front "$ROOT/index.html"
php "$HERE/shim.php" "$THEME" front "$ROOT/index-bar.html" admin-bar
php "$HERE/shim.php" "$THEME" 404 "$ROOT/404.html"
php "$HERE/shim.php" "$THEME" page "$ROOT/page.html"
php "$HERE/shim.php" "$THEME" packages "$ROOT/packages.html"
php "$HERE/shim.php" "$THEME" packages "$ROOT/packages-ieb.html" curric=IEB
php "$HERE/shim.php" "$THEME" packages "$ROOT/packages-bad.html" curric=nonsense
php "$HERE/shim.php" "$THEME" packages "$ROOT/packages-before.html" today=2026-12-14
php "$HERE/shim.php" "$THEME" packages "$ROOT/packages-after.html" today=2026-12-15
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in.html"
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-parent.html" get=as:parent
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-forgot.html" get=step:forgot
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-sent.html" post=sxp_form:forgot post=sxp_email:thabo@example.com
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-wrong.html" post=sxp_form:login post=log:thabo@example.com post=pwd:wrong
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-bar.html" user=staff admin-bar
RP=cookie=sxp-resetpass-shimhash:thabo:GoodKey123
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-reset.html" get=step:reset $RP
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-reset-short.html" post=sxp_form:reset post=sxp_key:GoodKey123 post=sxp_new:short $RP
php "$HERE/shim.php" "$THEME" login "$ROOT/log-in-expired.html" get=step:reset
for SLUG in terms-and-conditions privacy-policy cancellation-policy refund-policy about-us; do
  php "$HERE/shim.php" "$THEME" named "$ROOT/$SLUG.html" slug=$SLUG
done
# a new WordPress site comes with a draft "Privacy Policy" page: the theme publishes it and does not add a second one
php "$HERE/shim.php" "$THEME" named "$ROOT/privacy-draft.html" slug=privacy-policy draft=privacy-policy 2>&1 | grep -q 'terms-and-conditions "Terms & Conditions" publish; page 3 set to publish; cancellation-policy' || echo "errors: a draft Privacy Policy page was not published"
node "$HERE/login-cases.js" "$THEME" "$OUT/login-cases" || true
php "$HERE/proof-cases.php" || true
node "$HERE/register-cases.js" "$THEME" "$OUT/register-cases" || true
node "$HERE/render-register.js" "$THEME" "$ROOT" || true
node "$HERE/choose-cases.js" "$THEME" "$OUT/choose-cases" || true
node "$HERE/render-choose.js" "$THEME" "$ROOT" || true
node "$HERE/join-cases.js" "$THEME" "$OUT/join-cases" || true
node "$HERE/render-join.js" "$THEME" "$ROOT" || true
node "$HERE/course-cases.js" "$THEME" "$OUT/course-cases" || true
node "$HERE/dash-cases.js" "$THEME" "$OUT/dash-cases" || true
node "$HERE/timetable-cases.js" "$THEME" "$OUT/timetable-cases" || true
node "$HERE/live-cases.js" "$THEME" "$OUT/live-cases" || true
node "$HERE/news-cases.js" "$THEME" "$OUT/news-cases" || true
node "$HERE/account-cases.js" "$THEME" "$OUT/account-cases" || true
node "$HERE/assessment-cases.js" "$THEME" "$OUT/assessment-cases" || true
node "$HERE/resource-cases.js" "$THEME" "$OUT/resource-cases" || true
node "$HERE/parent-cases.js" "$THEME" "$OUT/parent-cases" || true
node "$HERE/billing-cases.js" "$THEME" "$OUT/billing-cases" || true
node "$HERE/assess-do-cases.js" "$THEME" "$OUT/assess-do-cases" || true
node "$HERE/applicant-cases.js" "$THEME" "$OUT/applicant-cases" || true
node "$HERE/team-cases.js" "$THEME" "$OUT/team-cases" || true
node "$HERE/va-cases.js" "$THEME" "$OUT/va-cases" || true
node "$HERE/pay-cases.js" "$THEME" "$OUT/pay-cases" || true
node "$HERE/over-cases.js" "$THEME" "$OUT/over-cases" || true
node "$HERE/atp-cases.js" "$THEME" "$OUT/atp-cases" || true
node "$HERE/observe-cases.js" "$THEME" "$OUT/observe-cases" || true
node "$HERE/mark-cases.js" "$THEME" "$OUT/mark-cases" || true
node "$HERE/formula-cases.js" "$THEME" "$OUT/formula-cases" || true
node "$HERE/plan-cases.js" "$THEME" "$OUT/plan-cases" || true
node "$HERE/eye-cases.js" "$THEME" "$OUT/eye-cases" || true
node "$HERE/review-cases.js" "$THEME" "$OUT/review-cases" || true
node "$HERE/example-cases.js" "$THEME" "$OUT/example-cases" || true
node "$HERE/task-log-cases.js" "$THEME" "$OUT/task-log-cases" || true
node "$HERE/planner-cases.js" "$THEME" "$OUT/planner-cases" || true
node "$HERE/nudge-cases.js" "$THEME" "$OUT/nudge-cases" || true
node "$HERE/settings-cases.js" "$THEME" "$OUT/settings-cases" || true
node "$HERE/agreement-cases.js" "$THEME" "$OUT/agreement-cases" || true
node "$HERE/both-cases.js" "$THEME" "$OUT/both-cases" || true
node "$HERE/render-dash.js" "$THEME" "$ROOT" || true

(cd "$REPO/mock" && python3 -m http.server 8765 > /dev/null 2>&1 &)
(cd "$ROOT" && python3 -m http.server 8771 > /dev/null 2>&1 &)
sleep 1
node "$HERE/compare-home.js" "$OUT/shots" || true
node "$HERE/compare-packages.js" "$OUT/shots" || true
node "$HERE/compare-login.js" "$OUT/shots" || true
node "$HERE/check-legal.js" "$THEME" "$OUT/shots" || true
node "$HERE/check-about.js" "$OUT/shots" || true
node "$HERE/compare-register.js" "$OUT/shots" || true
node "$HERE/check-contact.js" "$OUT/shots" || true
node "$HERE/compare-choose.js" "$OUT/shots" || true
node "$HERE/check-join.js" "$OUT/shots" || true
node "$HERE/compare-dash.js" "$OUT/shots" || true
node "$HERE/compare-course.js" "$OUT/shots" || true
node "$HERE/compare-timetable.js" "$OUT/shots" || true
node "$HERE/compare-live.js" "$OUT/shots" || true
node "$HERE/compare-help.js" "$OUT/shots" || true
node "$HERE/compare-news.js" "$OUT/shots" || true
node "$HERE/compare-tour.js" "$OUT/shots" || true
node "$HERE/compare-account.js" "$OUT/shots" || true
node "$HERE/compare-assessments.js" "$OUT/shots" || true
node "$HERE/compare-resources.js" "$OUT/shots" || true
node "$HERE/compare-viewer.js" "$OUT/shots" || true
node "$HERE/compare-parent.js" "$OUT/shots" || true
node "$HERE/compare-sub.js" "$OUT/shots" || true
node "$HERE/compare-assess-do.js" "$OUT/shots" || true
node "$HERE/compare-applicant.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-plans.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-eye.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-reviews.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-task-log.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-payments.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-overview.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-atp.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-observations.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-marking.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/compare-planner.js" "$THEME" "$ROOT" "$OUT/shots" || true
node "$HERE/check-motion.js" "$OUT/shots" || true
pkill -f "http.server 8765" || true
pkill -f "http.server 8771" || true
echo "screenshots in $OUT/shots"
