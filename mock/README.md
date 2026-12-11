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
| `plan-form.html`, `checkout.html` | Plan form and payment mock |
| `login.html` | Log in with the role switch and forgot-password steps. Stands alone: `body.auth`, no header, footer or `{{scripts}}` partial (that script needs the header) |
| `dashboard.html` | Learner home (add `?notour` to skip the first-visit tour) |
| `courses.html`, `course.html` | My Courses, and the immersive course page (`?subject=Life Sciences&l=7` opens a step) |
| `assessment.html` | The page where a quiz or an assignment is done (`?id=ls-q1`, `?id=ls-a1`, `?id=m-a1` is a marked one). Reached from a course step, or from the Assessments page (`&from=assessments`, which sets where Back goes) |
| `assessments.html` | Every quiz and assignment in the learner's courses: To Do, then Submitted with the marks. Either role |
| `resources.html` | Past papers, worksheets, notes and guides per course (`?subject=Mathematics` opens that course's first group). Either role |
| `help.html` | Common questions per role, contact details, and the tour link (`dashboard.html?tour=1` starts the tour) |
| `live.html`, `timetable.html` | Upcoming Live Lessons, and Timetable For The Week |
| `announcements.html` | Announcements for either role, each shown in full (`#a6` scrolls to that one) |
| `parent.html` | Parent home. Forces the parent role |
| `subscription.html` | The parent's Subscription page |
| `account.html` | Account Settings for either role: Profile and Subscription (`?tab=subscription` opens the second) |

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

## Check, then publish
1. Open each changed page in a headless browser at 1440×900 and 390×844, look at the screenshot, and confirm there are no script errors.
2. Commit and push to `main`.
3. Republish the changed files to the owner's private artifact page, titled "ScienceXperts eTutoring — website mock". Read its live version first. Partials are inlined, so a changed partial means republishing every page that includes it.

## Temporary pieces
- `partials/dash-tabbar.html` holds a "Bar Design" chooser (phone only) that sets `body[data-bar]` to `now`, `a`, `b`, `c`, `d` or `e` and remembers it. The designs are at the end of `dash.css`. Once the owner picks one, make it the default bar and delete the chooser, its script and the other designs.

## Traps already hit
- `.courses.big` out-ranks `.courses`, so any phone rule for the grid must name both.
- **`styles.css` leaks into the dashboard.** Its rules for `section`, `.card`, `.card h3`, `.card .btn`, `.back` and `.menu` have all caused odd spacing or hidden content. Scope dashboard rules with `body.dash …` and check the computed style when something looks off.
- **`.next` is the next live lesson box.** The tour's Next button once carried the class `next` and picked up the box's grid and bottom margin; it is `tour-next` now. `.step` from the home page also leaked into the tour on phones.
- **Do not reuse a component class as a page or state class on `body`.** `.course` and `.menu` on `body` both broke the course page. The course page uses `cpage`; states are `nav-open` and `focus`.
- `.who`, `.price`, `.hint` and `.back` already exist with their own layout. The account menu uses `.acct-who`, the package card `.cost`, form hints `.f-hint` and the settings link `.backlink`.
- **Fonts.** The dashboard font is Atkinson Hyperlegible Next: five files in `fonts/` (from the `@fontsource/atkinson-hyperlegible-next` package, Latin set), with the `@font-face` rules and the `--font-dash` variable in `styles.css`, just above the log in styles. It applies under `body.dash` (rule at the top of `dash.css`) and `body.auth` (the log in page); the public pages stay in Arial. The timetable PDF is still set in Helvetica (jsPDF's built-in font). The League Spartan and Inter files in `fonts/`, and their `@font-face` rules in `styles.css`, are left over from the first proposal and can be removed.
