# The mock: how it is built

A clickable static mock of the new site, used to agree the design with the owner. It is not the final build (see `plan/tech-stack.md`).

## Build
- `styles.css`, `dash.css`, `partials/scripts.html` and `partials/dash-tour.html` also feed the live site's theme. After changing any of them, run `python3 site/build.py` as well (`site/README.md`, "One source for the look").
- Edit `templates/*.html` and `partials/*.html`. Never edit the built pages in this folder directly.
- Run `cd mock && python3 build.py`. Each template is assembled: `{{name}}` becomes `partials/name.html`, and `<a data-page="x|y" ` gets `class="active"` on the pages named x or y.
- Subject colours live on each course in `data.js` (`SXP.courses[subject].colour` for the timetable square, `.grad` for the course square) and mirror `context/brand.md`. Change them there and every page follows.
- `data.js` holds the shared sample data (global `SXP`). "Today" is fixed at Tuesday 9 February 2027, 14:10, so time-based states are repeatable. Prices mirror `context/offer.md`.
- A line that must go away on a set day carries `data-hide-from="2026-12-15"`: `partials/scripts.html` removes it from that day on, by the date in South Africa. Used for "Packages go on sale on 15 Dec 2026" on `plans.html` and at the end of `register.html` (`context/offer.md`). This one follows the real date, not the mock's fixed "today".
- `styles.css` is loaded on every page. `dash.css` adds the dashboard styles and applies under `body.dash`.

## Pages
| Page | What it is |
|---|---|
| `index.html` | Home |
| `register.html` | Registration flow |
| `plans.html` | Packages with the CAPS / IEB switch |
| `plan-form.html`, `checkout.html` | Plan form and payment mock. The form's fifth step asks when the family would like to be charged (owner, 18 Dec) and passes the answer to Checkout as `charge` (`16`, `26`, `1` or `own`). Checkout works out the dates from `SXP.now`, with the same sums and words as the live site (`site/README.md`, "How package payments go", "The billing date"): today's payment is always the full price and covers 30 days, and with a chosen charge date the second payment covers the days up to that date a month on (owner, 18 Dec) |
| `login.html` | Log in with the role switch and forgot-password steps. Stands alone: `body.auth`, no header, footer or `{{scripts}}` partial (that script needs the header) |
| `dashboard.html` | Learner home (add `?notour` to skip the first-visit tour) |
| `courses.html`, `course.html` | My Courses, and the immersive course page (`?subject=Life Sciences&l=7` opens a step) |
| `assessment.html` | The page where a quiz or an assignment is done (`?id=ls-q1`, `?id=ls-a1`, `?id=m-a1` is a marked one). Reached from a course step, or from the Assessments page (`&from=assessments`, which sets where Back goes and marks Assessments in the side menu and More in the phone's bar, 17 Dec) |
| `assessments.html` | Every quiz and assignment in the learner's courses: To Do, then Submitted with the marks. Either role |
| `resources.html` | Past papers, worksheets, notes and guides per course (`?subject=Mathematics` opens that course's first group). Either role |
| `help.html` | Common questions per role, contact details, and the tour link (`dashboard.html?tour=1` starts the tour) |
| `live.html`, `timetable.html` | Upcoming Live Lessons, and Timetable For The Week |
| `announcements.html` | Announcements for either role, each shown in full (`#a6` scrolls to that one) |
| `parent.html` | Parent home. Forces the parent role |
| `subscription.html` | The parent's Subscription page |
| `account.html` | Account Settings for either role: Profile and Subscription (`?tab=subscription` opens the second) |
| `tutor.html` | The tutor's Home. Until the dashboard is unlocked it is the applicant's page: the stages of the application and Awaiting Your Action. Reached from Log In, Tutor. The live site's applicant page is built from it and compared with it (`site/tests/compare-applicant.js`) |
| `class-plans.html` | The tutor's live lessons of the next seven days, each with its class plan (`?open=0` opens the first one's form) |
| `team.html` | Home for a Subject Advisor, an administrator or a director (`?as=sa`, `?as=admin`, `?as=director`): Awaiting Your Action; a Subject Advisor's starts with the next live lesson of their subject and Join On Teams (owner, 18 Dec), an administrator's and a director's with the next live lesson of any course, Join On Teams and View All (owner, 19 Dec) |
| `task-log.html` | The Task Log (19 Dec, **Proposed**): a tutor's or a Subject Advisor's month of lines with the invoice worked out from them, and for an administrator or a director everyone's month and one person's to read (`?as=tutor`, `?as=sa`, `?as=admin`). Add Line, Edit, Edit Details, Submit Task Log and Download PDF all work; the PDF's layout is `partials/task-log-pdf.html`, which the live site uses too |
| `reviews.html`, `review.html` | Demo Reviews: the list, and one application's demo video beside its assessment form, result and final outcome (`review.html?id=104`), with Download Video beside the profile circle (18 Dec, **Proposed**; in the mock it only says what the live site does) |

## Dashboard tour
- `partials/dash-tour.html` (`{{dash-tour}}`) is the tour, and the live site runs the same script. Its steps are the elements that carry `data-tour` (the words) and `data-tour-title`, in page order.
- It starts from `button.tour-link`, from `?tour=1`, and by itself on a first visit. The button says how a first visit is known: `data-first="device"` here (`localStorage` `sxp-tour-done`, set when the tour is finished or skipped; `?notour` stops it), `data-first="yes"` on the live site when the learner has not seen it.
- While it is open the page behind does not scroll, Tab stays in the pop-up, and Escape closes it.

## Roles and the account
- `body[data-role]` is `learner` or `parent`. It comes from `<body data-force-role="…">` when the page has one (`dashboard.html`, `parent.html`, `subscription.html`), otherwise from `localStorage` `sxp-role`. Menu links carry `data-for="learner|parent"`; text that changes for a parent carries `data-parent="…"`.
- `SXP.account` in `data.js` holds the subscription (subjects, payment state, cancelled, this month's amount, once-off payments for a bigger package) in `localStorage` `sxp-account-v1`. `SXP.account.holder` is `parent`: only that role gets the action buttons; the learner's view is read-only. Saving it rewrites `SXP.learner.subjects`, so every page follows a package change. It fires the `sxp:account` event.
- `SXP.profile` in `data.js` keeps edited personal details, the profile picture (`pic`, a 320px square JPEG as a data URL) and the password date per role in `localStorage` `sxp-profile-v1`. A card saved under Edit Payment Method is kept in the account state.
- `DASH.face()` paints every `.avatar` circle: the picture when there is one (`.has-pic`), the initial when not. Call it after the profile changes.
- `partials/dash-sub.html` also owns the sheet. Other forms on the same page open it through `DASH.sheet.open(html)`; form fields inside it use `.sheet-form`.
- `partials/dash-sub.html` draws the whole subscription section into `#sub`, or only the payment notice into `#pay-notice`. Include it after `{{dash-scripts}}`.
- The mock starts with February's payment failed so Retry Payment can be tried. The small "Mock only" line at the foot of the subscription section switches the payment to Paid, Pending or Failed, or resets everything.

## The team's pages
All **Proposed** (17 Dec): the first mock of these pages, not yet seen by the owner. What they cover and what is still to design is in `plan/requirements.md`.
- They use their own menu: `partials/team-side.html` (`{{team-side}}`, which also sets the role), `partials/team-tabbar.html` and `partials/team-scripts.html` (`{{team-scripts}}`, after `{{dash-scripts}}`). Menu links carry `data-team` with the roles that see them.
- `body[data-role]` is `applicant`, `tutor`, `sa`, `admin` or `director`. `tutor.html` and `class-plans.html` carry `data-force-role="tutor"`, which is `applicant` until application 101 is unlocked. The other pages take the role from `?as=`, kept in `localStorage` `sxp-team-role` (a Subject Advisor when nothing is set). The "Mock only" line at the foot of each page switches between them and resets everything.
- `SXP.team` in `data.js` holds the sample people (all made up), `SXP.applications` the sample tutor applications, and `SXP.reviewForm` the demo video assessment form: five criteria with a 1 to 5 rating each, the three recommendations, the three outcomes and the days a review may take. The form's words follow the owner's form in `assets/reference-docs/`.
- `TEAM` in `partials/team-scripts.html` is the shared script. `TEAM.app(id)` gives one application with what was done in this browser laid over the sample, plus `due`, `late` and `state` (`waiting`, `review`, `reviewed`, `decided`). `TEAM.set(id, {…})` saves a change. `TEAM.mine()` is the list for the current role: a Subject Advisor gets their own subject only. `TEAM.sheet.open(html)` opens the one form over the page.
- Everything done here is kept in `localStorage` `sxp-team-v1`: `apps` (per application: `video`, `file`, `review`, `draft`, `outcome`, `signed`, `unlocked`, `asked`) and `plans`. So one application can be followed from the applicant to the Subject Advisor to admin and back in one browser.
- **The Task Log.** The sample is `SXP.taskLogs` in `data.js`: four people, and their months as `'<person>|<YYYY-MM>'` with `lines`, `submitted` and `changed`. What is done in the browser is kept under `logs` in the same `localStorage` entry (a month's lines, and `details` per person). The categories, rates, declarations and notes are in `CFG` at the top of the page's script and follow the owner's two spreadsheets; the live site's are in the plugin's `inc/task-log.php`, and `site/tests/compare-task-log.js` holds the two together.
- **Class plans.** A plan is `{topic, about, outline, prep, materials}`, the shape Class Details already reads. A saved one is kept per weekly slot (`Subject|day|HH:MM`), and `DASH.lessonOn()` lays it over the sample, so the learner's and parent's Class Details show it. What the tutor typed is always written as text, never as markup. The real site keeps a plan per lesson date.
- **Only a director records the Final Outcome** (owner, 18 Dec). An administrator sees the same reviews under "Waiting For A Director" with quiet buttons, and on the review page the line "A director records the final outcome." in place of the buttons.
- With `DASH.team` set, the account menu has Log Out only: Account Settings and Subscription belong to learners and parents.
- The tutor's My Courses opens the course in the tutor's view (`course.html?…&as=tutor`, see Course steps).
- **The links into Tutor LMS and WP Admin** (18 Dec, **Proposed**; the live site's are in `site/README.md`, "How the team's portal goes"). "Go To Tutor LMS" at the foot of the menu, for a tutor, an administrator and a director. "Shortcuts" on `tutor.html` and `team.html` (`TEAM.shortcuts()`, one list per role in `SHORT`). "Edit In Tutor LMS" on each row of the tutor's My Courses. "Add Step" under the list of steps and "Edit Step" beside a step in the tutor's view of `course.html`. Each one carries `data-lms`, and a click shows a line saying where it leads on the live site ("On the live site this opens Tutor LMS, already logged in."): the mock has no Tutor LMS to open. Demo Reviews leads to `reviews.html`.

## Announcements
- `SXP.announcements` in `data.js` holds the samples: `{id, at, by ('tutor' | 'sa' | 'admin'), subject, to (['learner','parent']), title, body (paragraphs), files, link, important, read}`. They are made up and only show the layout.
- `DASH.ann` in `partials/dash-scripts.html` gives the list for the current role (`list()`, newest first), the sender and date wording (`from`, `when`), and the unread count (`unread()`, `readAll()`, `reset()`). What has been read is kept per role in `localStorage` `sxp-ann-v1`; a change fires the `sxp:ann` event. The same script fills the number beside Announcements in the menu (`[data-ann-count]`). Nothing else on the pages shows read or unread (owner, 9 Dec).
- `partials/dash-ann.html` (`{{dash-ann}}`, after `{{dash-scripts}}` and `{{dash-viewer}}`) holds `DASH.annPosts(list)`: each announcement in full on its own card (`.post`). It is on `dashboard.html` and `parent.html` (the latest two, `.posts.two`) and on `announcements.html` (all of them, six at a time). Opening `announcements.html` calls `readAll()`, which clears the number.
- **Phone menu:** the bar's fifth tab, More (`[data-more]` in `partials/dash-tabbar.html`), opens a bottom sheet with the rest of the menu. Its script copies the links from the side menu that are not in the bar, so the menu is written once, in `partials/dash-side.html`. The More tab is marked active on `announcements.html`, `assessments.html`, `resources.html` and `help.html`.

## Course steps
- A topic's `lessons` in `data.js` hold its steps. A plain name is the usual lesson. An object is one of the kinds the owner listed on 9 Dec: `{t, parts:[{text}, {video}, {files}]}` (a page in the tutor's own order), `{t, file}` (one file shown on the page) or `{assess:'id'}` (a quiz or assignment from `SXP.assessments`). The comment above `SXP_ANIMAL_STEPS` in `data.js` has the details. Only Life Sciences, Biodiversity of animals, uses them; it shows every kind.
- `DASH.courseLessons(subject)` gives every step in one shape: `kind` (`page`, `file`, `quiz`, `assignment`), `icon`, `parts`, `src`, `assess`. `li` is the lesson number in its topic (a quiz or assignment has none).
- A file step puts the file viewer inside the page: `DASH.dockFile(host, {name, src})`. A page drawn on the server (the live site's lesson that is one file) marks the box with `data-doc` (the file's address) and `data-name` instead, and the viewer fills it as it starts. **Call `DASH.undockFile()` before redrawing that part of the page**, or the viewer is thrown away with it. `course.html` does this at the top of `render()`. Expand shows the same file over the page; Back or Escape returns it to the step. `.fv.in` is the in-page look.
- The "Mock only" line on a file step sends the picked file to `DASH.onPick`, which the course page sets to put the file in the step.
- **Tutor's view:** `course.html?…&as=tutor` (the "Mock only" line under a lesson switches to it and back). It shows the eye beside every step and in the corner of the step's page. Hidden steps are kept in `localStorage` `sxp-hidden-v1` through `DASH.hidden` (`has`, `toggle`), by subject and by the step's place in the whole course. `DASH.courseLessons(subject)` leaves hidden steps out, so every count follows; `DASH.courseLessons(subject, true)` is the tutor's list with them marked `hidden`. In `course.html`, `cur` is the place in the list being shown and `l.i` the place in the whole course; links use `l.i`.
- Quiz and assignment results are kept in `localStorage` `sxp-assess-v1` through `DASH.assess` (`get`, `set`, `clear`, `score`, `stamp`, `link`). A step with a result counts as done. The "Mock only" line on `assessment.html` clears it.
- An assessment in `data.js` may carry `done`: work handed in before the mock's "now" (`{at, picks}` for a quiz; `{at, files, mark, markedAt, feedback}` for an assignment). `DASH.assess.get` returns it when the browser holds nothing newer; `mine(id)` is true only for work handed in on this device. `DASH.assess.list()` gives every quiz and assignment of the learner's courses (hidden steps left out) and `mark(id)` the result in words ("33 out of 40").
- `SXP.resources` in `data.js` holds the Resources page: per subject, groups (`g`) of files in the same shape as a lesson's files. `files/mathematics-formula-sheet.pdf` is its one Mathematics sample (`python3 make-samples.py formula`).
- `files/comparing-body-plans-assignment.pdf` is the sample question paper (`python3 make-samples.py assignment` makes only that file).

## Timetable
- `SXP.timetable` in `data.js` is one week of lessons: `{subject, day (0 = Sunday), start, end, join, tutor, plan}`. `end` and `join` are optional (1h30 and 15 minutes before the start when missing). The days and times follow the owner's draft 2027 CAPS Grade 12 timetable, which is not final (`assets/reference-docs/timetable-drafts-2027.md`).
- `DASH.lessonOn(slot, date)` turns a slot into a lesson with `start`, `end` and `opens` (when joining opens). `DASH.upcoming()` gives the learner's own lessons; `timetable.html` shows every subject in the grade and puts the learner's own in bold (`tr.mine`; the rest are `tr.other`). The table is static since 9 Dec: it does not open the class details and the page no longer includes `{{dash-class}}` or `{{dash-viewer}}`. Class details open from `live.html`, `dashboard.html` and `parent.html`.

## Timetable PDF
- `timetable.html` makes the PDF in the browser with jsPDF (`vendor/jspdf.umd.min.js`, version 2.5.2, MIT licence) and the logo picture in `vendor/logo-print.js` (made from `img/logo.svg`). Both load only when Download PDF is pressed.
- The published preview page cannot start a download by itself. There the page asks the preview for its `downloads` capability (`claude.use('downloads')`), which must be declared on the artifact. Anywhere else it uses an ordinary download link.
- To test locally, serve the folder (`python3 -m http.server`) so the scripts load, then check the saved file with `pdftoppm`.

## File viewer
- **The live site uses the same viewer** (11 Dec): the first script in `partials/dash-viewer.html` is copied to the theme as `assets/js/viewer.js` by `site/build.py`, so change it here and run both builds. That script makes the viewer's own markup and fetches its readers from `vendor/` beside itself. It asks `DASH.fileBytes(src)` for a file's bytes first and fetches the file when that gives nothing. The second script is the mock's own (the Office samples, `data-nofile`, the "Mock only" file from the device) and does not go to the live site.
- `partials/dash-viewer.html` is the viewer (`{{dash-viewer}}`, placed after `{{dash-scripts}}`). It opens over the page for any link with `data-file="files/…"`; add `data-edit` to let a learner type in an Excel file. `DASH.fileRow(m)` writes such a row from `{t, n, src, edit}`; a file with no `src` shows a short message instead. `DASH.openFile({name, src, edit})` opens one from script.
- The readers are in `vendor/` and load only when a file of that type is opened: PDF.js 3.11.174 (`pdf.min.js`, `pdf.worker.min.js`, Apache 2.0), docx-preview 0.4.1 (Apache 2.0) with JSZip 3.10.2 (MIT), pptx-preview 1.0.7 (ISC), ExcelJS 4.4.0 (MIT).
- The sample files live in `files/` and are made by `files/make-samples.py` (needs python-pptx, python-docx, openpyxl and LibreOffice). Run it again after changing their content.
- **Selecting text:** a PDF page is a `div.fv-page` holding the drawn canvas and PDF.js's text layer (`.textLayer`, see-through words placed over the drawing; styles in `dash.css`). The layer is made when the page first comes near the screen and follows the zoom through `--scale-factor` on the page. Word files and read-only sheets are ordinary text. Check with a drag in the browser: `String(getSelection())` should hold the page's words.
- **The preview page serves `.pdf` files but refuses `.docx`, `.xlsx` and `.pptx` (error 415).** So the script also writes `files/office-samples.js`, which holds the three Office files as text, and the mock's own `DASH.fileBytes` reads them from there. Publish that file and the PDF. The Office files themselves stay in the repo only.
- **Zoom and moving about (owner, 9 Dec).** Two fingers zoom the file only, and one finger moves around inside it; the page behind and the top bar stay put. On a laptop a trackpad pinch or Ctrl and the scroll wheel does the same, and the plus and minus buttons step through `cur.steps`. How it works: every file sits in `.fv-hold` (a plain box exactly as big as the file on screen) around the zoomed box. While the fingers move the content is only stretched with a CSS transform; when they lift, `setZoom` sets the real zoom and `settle` scrolls so the spot under the fingers stays where it was. `touch-action:pan-x pan-y` on `.fv` plus the two-finger `touchmove` and Safari `gesture*` handlers stop the browser zooming the whole page. Checked with simulated touches in Chromium; the owner confirmed on 9 Dec that it works well on the iPhone.
- Typed spreadsheet changes are kept in `localStorage` `sxp-sheet-v1`, per file, sheet and cell. Formula cells cannot be typed in, and formulas are not recalculated. A parent sees the sheet without typing.
- Download goes through `DASH.saveFile(blob, name, messages)`, shared with the timetable PDF. In the preview the first save of a file asks the viewer for permission.
- The "Mock only" line under the sample files (`DASH.MOCK_PICK`) opens a file from the owner's device in the viewer. Nothing is uploaded. It goes when the mock does.
- The viewer also sits inside a page for a file step in a course: see Course steps above.
- pptx-preview does not draw every PowerPoint shape (a cloud shape was skipped). The real site should convert slides on upload (`plan/tech-stack.md`).

## Motion
The owner's 18 Dec preference, in `context/design-style.md`, "Motion". All of it is at the end of `styles.css` and of `dash.css`, inside `@media (prefers-reduced-motion:no-preference)`, so someone who asks their phone or laptop for less motion gets none. For them the page also jumps to a place instead of gliding there (`html{scroll-behavior:auto}` near the top of `styles.css`, 18 Dec).
- Two curves: `--glide` for colour and for things that leave, `--settle` for things that arrive and for a press coming back.
- One rule gives every link, button and form box the same slow change of colour, border and shadow, and a slight give while it is pressed (the `scale` property on its own, so a `transform` already on the element is left alone).
- Things that open (the Sign In list, the phone's menu, the account menu, a sheet) fade in while moving a few pixels, with `@starting-style`, and fade out before they stop being drawn, with `transition-behavior: allow-discrete`. A browser that knows neither shows and hides them at once, as before.
- One page fades into the next (`@view-transition`), where the browser can.
- **A new thing that opens needs no script:** give it the same three lines as its neighbours in the Motion block. Do not add a `transition` of its own elsewhere in the file, or the two will disagree.
- The live site's checks measure pages at rest (`site/tests/calm.js` asks for less motion); `site/tests/check-motion.js` is the one that looks at the motion itself, on the mock and on the theme.

## Check, then publish
1. Open each changed page in a headless browser at 1440×900 and 390×844, look at the screenshot, and confirm there are no script errors.
2. Commit and push to `main`.
3. Republish the changed files to the owner's private artifact page, titled "ScienceXperts eTutoring — website mock". Read its live version first. Partials are inlined, so a changed partial means republishing every page that includes it.

## Traps already hit
- `.courses.big` out-ranks `.courses`, so any phone rule for the grid must name both.
- **`styles.css` leaks into the dashboard.** Its rules for `section`, `.card`, `.card h3`, `.card .btn`, `.back` and `.menu` have all caused odd spacing or hidden content. Scope dashboard rules with `body.dash …` and check the computed style when something looks off.
- **`.next` is the next live lesson box.** The tour's Next button once carried the class `next` and picked up the box's grid and bottom margin; it is `tour-next` now. `.step` from the home page also leaked into the tour on phones.
- **Do not reuse a component class as a page or state class on `body`.** `.course` and `.menu` on `body` both broke the course page. The course page uses `cpage`; states are `nav-open` and `focus`.
- **`styles.css` class names that have leaked in:** `.steps` (the home page's How To Join grid), `.done` (centred text) and `.plan` (the package card: white box, shadow, centred). The application's stages are `.stages` with `st-done`, `st-now` and `st-todo`; a class plan's row is `.lesson.cplan`. Before naming a new class, search `styles.css` for it.
- `.who`, `.price`, `.hint` and `.back` already exist with their own layout. The account menu uses `.acct-who`, the package card `.cost`, form hints `.f-hint` and the settings link `.backlink`.
- **Fonts.** The dashboard font is Atkinson Hyperlegible Next: five files in `fonts/` (from the `@fontsource/atkinson-hyperlegible-next` package, Latin set), with the `@font-face` rules and the `--font-dash` variable in `styles.css`, just above the log in styles. It applies under `body.dash` (rule at the top of `dash.css`) and `body.auth` (the log in page); the public pages stay in Arial. The timetable PDF is still set in Helvetica (jsPDF's built-in font). The League Spartan and Inter files in `fonts/`, and their `@font-face` rules in `styles.css`, are left over from the first proposal and can be removed.
