# Requirements (from the owner's notes, sketches and voice brief, 2026-12-05)

Sketches: `assets/sketches/`. Facts about plans and prices: `context/offer.md`. Design rules: `context/brand.md`.

## 1. Public website
- Home page: same flow and natural tone as the current site; modern but simple, not "AI-looking". No busy moving graphics. One idea per section, big readable fonts, lots of padding and space, low stimulation.
- About us section. Pool content from the existing site (ideally the version from about two weeks before 5 Dec 2026, before recent HTML edits).
- Plans page: a copy of the current packages (see `context/offer.md`).

## 2. Registration → plan → checkout → dashboard
1. Register (today: "Have you registered with us yet? Yes / No", with a link to view packages first).
2. Choose plan (CAPS or IEB; 1–4 subjects).
3. **Plan form:** learner picks curriculum, grade, then subjects. The grade limits which subjects can be chosen (see the class catalogue in `context/offer.md`). The number of subjects must match the plan.
4. Checkout: Paystack (owner, 9 Dec; it was PayFast before), **recurring monthly** subscription. Simple and quick.
5. Redirect to the learner dashboard with a first-time **guided tour** (pop-ups and arrows showing where things are).
6. The choices automatically enrol the learner in the matching classes, e.g. CAPS + Grade 11 + Maths and Life Sciences → "CAPS Grade 11 Mathematics" and "CAPS Grade 11 Life Sciences".
7. **One learner record (owner, 6 Dec).** The registration form creates the learner profile (status, learner and parent details, fee payment and proof). The plan form attaches to the same profile (matched by email, or pre-filled when logged in): plan, grade, subjects, class enrolments, subscription. A learner profile in the admin / Subject Advisor dashboards shows all of it in one place, plus billing history and later progress flags. Nothing is captured twice. **Learner and parent info go hand in hand:** the parent is stored on the learner's record (and the parent account links to the learner), so opening either one shows both, and a change to one side (new phone number, new email) is reflected for both.

## 2b. Parent and learner accounts (2026-12-05)
- Sign-in menu offers **Parent, Learner, Tutor** (like Teach Me 2).
- The plan form first asks: **are you the parent or the learner?**
- Whoever buys, **both** parent and learner get access. If a parent buys, the form captures the learner's name and email; the learner gets an email invitation to set a password. (If a learner buys, optionally add a parent email.)
- The buyer is the account holder.
- **Parent dashboard:** the learner dashboard's view of courses and lessons, plus **Payments** (plan, billing, invoices, change or cancel). Preferred: only the account-holding parent sees payments. Acceptable fallback: everyone on the account can see payments.

### Subscriptions and account settings (owner, 2026-12-08)
- The parent dashboard has a **Subscription** page (its own tab) to: see the package and its subjects, **retry** a payment that failed or is pending, **cancel**, and **update the package** (change the number of subjects or swap a subject).
- A package change must show everywhere: the courses, the timetable and both the parent's and the learner's dashboards.
- The learner dashboard also has the payments section, but **only** behind the profile picture: profile picture → account menu → Account Settings, which holds edit profile, password and Subscription. No Subscription tab in the learner's menu.
- Feel: polished, spacious, clean and light.

Built in the mock on 8 Dec (`mock/parent.html`, `mock/subscription.html`, `mock/account.html`). Choices Claude made that the owner has not confirmed:
- Parent menu: Home, Courses, Timetable, Subscription. The parent sees the learner's courses and timetable but cannot join a class or mark lessons complete.
- Subjects are limited to the largest package for the curriculum (4 for CAPS).
- Cancelling keeps access until the end of the paid month, and can be undone with Resume Subscription.

On the live site (12 Dec, **Proposed**, `site/README.md`, "How a parent's dashboard goes"): staff link a parent's account to one learner under WP Admin, Users, for a family whose package was not bought on the website. The parent sees the mock's parent pages; no Join button, no Teams link and no Mark As Complete anywhere.

On the live site (17 Dec, built after the owner's "all of this is ready, create these pages"; `site/README.md`, "How package payments go"): the accounts are made when a package's first payment is confirmed, the learner's and, when a parent filled in the form, the parent's, each with an emailed link to choose a password. The parent's Subscription page and the learner's Subscription tab are the mock's, with real payments behind them: Retry Payment, Cancel, Resume, Change Package by the owner's rule below, a new card, and a receipt for each payment. Only the account holder changes anything; the other of the two only reads. A package change is followed by the learner's courses within the same visit. **The charge date (owner, 18 Dec):** the plan form asks when in the month to be charged; "1st payment is always the full amount, second payment can differ". The first payment is the full monthly price for 30 days; the second is taken on the chosen date, for the days from the end of those 30 days to that date a month on; after that the full price on that date each month (`site/README.md`, "The billing date"). **Proposed, for the owner to confirm:** how the second payment's sum is worked out, what happens when it fails, and the points the published policies mention that are not built (the cooling-off question, changing a billing date afterwards); they are listed in `site/README.md`, "To settle".

**Owner's answers (8 Dec, later the same day)**
- **Adding a subject mid-month:** "if a subject is added for example, then the additional amount can be paid as a once off at that time then the subscription with the new package continues to bill on the next date it was already set to bill". So: the extra amount is paid once, straight away; the monthly date does not move; the next monthly payment is at the new package price.
- **Who may cancel:** "only the parent can cancel especially if the parent is the account holder".

How the mock applies these (the parts marked Claude are not confirmed):
- Bigger package: the parent pays the difference between the two monthly prices at once (2 to 3 subjects: R700 − R500 = R200) with a "Pay R200 Now" button. The courses open the same day. The payment shows in the Payments list as "Change to CAPS 3 Subjects". Claude: the full difference is charged, not a part-month amount.
- Claude: same number of subjects (a swap) costs nothing and happens the same day.
- Claude: smaller package happens the same day, with no refund; the lower price starts with the next payment. Going back up in the same month costs nothing more if that level was already paid for.
- Claude: if the month's payment has not gone through yet, there is no once-off; the outstanding payment simply becomes the new package price.
- The learner sees the package, payment status, payments and receipts, with "Managed by Nomsa Nkosi, the account holder". Claude: the learner has no Change Package, Retry Payment or Cancel. The owner's words cover Cancel only.
- **Edit payment method (owner, 8 Dec):** the owner sent the learner's Payment Method card, which had no button, and asked to "add the ability to edit payment method". The card now has an Edit button for the parent and the learner. It opens a form for a new card (name, number, expiry, CVV); the saved card is then shown everywhere. On the real site the card details are entered on the payment provider's own secure form, so that step will look like theirs.
- **Account Settings layout (owner, 8 Dec):** the Profile tab shows the details as text with an "Edit Personal Details" button; the password has the same setup with "Change Password". Each button opens the form. A "Back to Dashboard" text link sits at the top of settings.
- **Changing the email needs proof (owner, 11 Dec):** "Changing email should require password or confirmation via email otp or similar." Built with the password: the Current Password box shows in Edit Personal Details once the email typed differs from the one kept, and the new email is saved only with the right password (wrong tries count with Change Password's, five an hour). A code sent to the new address could be added on top, to catch a mistyped address; not built.
- **Profile picture (owner, 9 Dec):** "allow people to change/update their profile pictures on the dashboard under account settings and also display it similarly to how the personal details are displayed". Built for the learner and the parent: a Profile Picture card at the top of the Profile tab, shown like Personal Details, with one button that opens the form. The person chooses a picture from their device, sees it in the circle, and saves; they can change or remove it later. The picture is cut to a square from its middle and shown in the profile circle on every dashboard page. Tutors, Subject Advisors and admin get the same when their dashboards are built.
  - **Proposed:** JPG or PNG; the site keeps a small copy (about 320 pixels). A learner's picture is seen by the learner, their parent, their tutors and admin, not by other learners.
  - **Questions:** who else should see a learner's picture; and should the person be able to move and zoom the picture before saving, or is the middle square enough?
- If the learner bought the package themselves, the learner is the account holder and manages it. Not shown in the mock.

Still open:
1. Is the once-off the full difference between the packages, or only for the days left in the month?
2. When a subject is removed, does it stop that day or at the end of the paid month?
3. May the learner change subjects (for example swap one), or retry a failed payment, when the parent is the account holder?
4. After a failed payment, how many days of access remain before classes are locked, and how many automatic retries?
5. May a subject be swapped at any time, or only at the start of a month or term?

## 3. Learner dashboard
- Home: only the enrolled courses and a tab for upcoming live lessons. Not cluttered.
- **Heading above the next live lesson box (owner, 9 Dec):** "above the next live lesson block, add the blue heading 'Upcoming Live Lessons'". Added on the learner's and the parent's home.
- Timetable tab (editable by admin).
- Sidebar or top bar for navigation (whichever looks better).
- Each course = one class (curriculum + grade + subject). Inside a course: a sidebar of topics (steps), with sub-steps and sections; easy to navigate. Content can embed videos, meeting links, resources.
- Upcoming classes easy to find and join. Better than the current Wix set-up.
- Full-screen option, big fonts, enough padding, consistent readable font.
- **Assessment:** assignment builder, test builder, quizzes (several types).
- **Exam room** for quarterly tests: learner's camera on while writing on paper; the question paper visible on screen at the same time; then scan and upload the script; await results.
- **Marking:** tutor views scripts, marks them, returns the marked script and mark. Option to return all at once or individually. **Built 23 Dec** (Proposed in its details): the Marking page on the team's dashboard, see `site/README.md`, "How marking goes".
- **Progress tracking:** flag prolonged inactivity, missed live lessons, low engagement with the dashboard.
- **Timetable as a table, with a PDF (owner, 8 Dec).** The owner sent the 2026 "Group Sessions Timetable" (a Word document saved as PDF on 14 Jan 2026) and asked for the full timetable to be an actual timetable like it, with the option to download a PDF onto the device. Built: a table of Day, Time and Subject, and a Download PDF button that makes a one-page A4 PDF of the same table.
  - The 2026 document has two kinds of session per subject each week, a Live one of 2 hours and a Facilitated one of 1 hour the next evening, all between 19:00 and 22:10, Monday to Sunday. The 2027 packages say 3 live lessons a week of 1h30. The mock keeps the 2027 model and sample times, and the Type column says "Live" on every row.
  - The 2026 document lists Economics and Geography for Grade 10 and 11 together; the 2027 class sketch has Economics for Grade 12 only and no Geography for Grade 10.
  - **Owner's answers (8 Dec):** Facilitated sessions do not continue in 2027. The page lists **all subjects** in the grade, "so the learners are aware of each others schedules".
  - **2027 timetables are drafts (owner, 8 Dec):** "still rudimentary", not finalised or confirmed. The owner sent a CAPS Grade 12 draft (a list and a grid) and a photo of the IEB Grade 12 whiteboard. There is nothing yet for Grade 11 or 10. All three are copied out in `assets/reference-docs/timetable-drafts-2027.md`, with what they show and where they disagree.
  - What the drafts add to the requirements: each lesson has a **joining time** and a **starting time** (15 or 20 minutes apart on weekdays); lessons have **different lengths** (1h30 to about 2 hours), so the timetable needs a start and an end per lesson, not one fixed length; lessons run on **all seven days**, evenings on weekdays and from late afternoon on weekends; Economics and Geography have 2 lessons a week in the draft, the others 3.
  - How the mock applies this: the timetable lists every subject in the learner's grade, Monday to Sunday. The learner's own subjects are in bold; the other subjects are in grey. The Type column and the "Live" label are gone. The table shows the starting and ending time; the class details and the Join button use the joining time. The PDF has the same table with the learner's subjects in bold. Because Grade 11 has no timetable yet, the mock (a CAPS Grade 11 learner) borrows the CAPS Grade 12 draft days and times, without Economics.
  - **Static timetable (owner, 9 Dec):** "for the timetable, the clickable class details are not important now, just keep that functionality in the live lessons pages/buttons, the timetable can be static". The timetable rows no longer open anything. Class details stay on the Live Lessons page, the Class Details buttons on the learner's home, and the parent's home.
  - Questions for the owner: Saturday 16:45 is Accounting in the list and Life Sciences in the grid, which is right; should learners see the starting time (as now) or the joining time in the table; Economics and Geography have 2 lessons of 2 hours a week in the draft while the packages say 3 lessons a week of 1h30; on the IEB board, what A and B and SDL mean (why Life Sciences is there and Accounting is not was answered on 17 Dec: IEB Grade 12 has Life Sciences, not Accounting).
  - On the real site the PDF should be produced by the server whenever admin changes the timetable, or made in the browser as the mock does.
- **Files open inside the dashboard (owner, 9 Dec). Accepted by the owner on 9 Dec: "I accept the viewer".** The owner asked whether Word documents, Excel files, PDFs and PowerPoint slides can be opened and shown on the dashboard, and whether Excel files and Google Forms can sometimes be edited there, "as a plug in or similar". It was shown in the mock for the owner to accept or decline.
  - What the mock shows: a file viewer that opens over the page, from the materials in the class details and from a lesson's resources. PDF, Word, PowerPoint and Excel files all open, with zoom and a Download button. In an Excel file marked for it, the learner can type in the cells; the changes are kept in the browser and Download gives the changed file. A parent sees the same file without typing.
  - Where to try it: today's Life Sciences class and the "Body plans and symmetry" lesson carry four sample files. A small "Mock only" line opens a file from the owner's own device in the viewer; that file is not uploaded anywhere.
  - **Zoom with fingers (owner, 9 Dec):** "zoom in and out using your fingers and move about without shifting the whole page". Built: two fingers zoom the file inside the viewer, one finger moves around it, and the page behind and the top bar do not move. A trackpad pinch or Ctrl and the scroll wheel does the same on a laptop.
  - **Text can be selected (owner, 9 Dec):** "make the text in the preview docs selectable if they are not". Checked each kind of file. Word files and read-only Excel sheets already allowed it. PDF pages were drawn as pictures, so nothing could be selected: the words of each page now lie over the drawing, unseen, and can be selected and copied, at any zoom. On a slide, text selects when the drag starts on the words (as in PowerPoint itself). In a sheet the learner can type in, text selects inside one cell at a time (as in Excel).
  - Not in the mock: Google Forms (the preview page cannot show another website inside it; on the real site a form can be filled in inside the dashboard), formulas recalculating after a change, and a tutor seeing what each learner typed.
  - How to build it for real, and the limits: `plan/tech-stack.md`, "Opening and editing files in the dashboard".
  - On the live site (11 Dec) every Excel file on a lesson or in Resources can be typed in, and what is typed stays in that browser (**Proposed**, until the owner answers the questions below).
  - Questions still open: which files learners should be able to type in, and whether the tutor should see what each learner typed; which Google Forms should sit inside the dashboard; whether the tutors' own spreadsheets (session log, invoice) should become dashboard forms instead of Excel files.

## 3b. Announcements (owner, 2026-12-09)
- Owner's words: "an important aspect of the dashboard is to also be able to release announcments whether to the learner/parent by tutor or SA or admin or SA to tutor etc etc, please add an announcements section or page that is etiquette and allows multiple announcments to be displayed nicely and not in an overwhelming way, as a full page and on the home of the dashboard". ("Etiquette" is read as tidy and well presented.)
- **Owner's changes after seeing the first version (9 Dec):** "for announcements fully show the latest 2, also the read unread you can remove and only indicate on the dashboard sidebar the number of unread announcements". The first version had three short rows on the home page that opened in a sheet, a dot on new ones and a Mark All As Read link; those are gone.
- **Built in the mock: the reading side, for the learner and the parent.**
  - Home: an Announcements section under the next live lesson box. It shows the latest two in full (title, sender, when, the whole text, files and the button) with a View All link. The section is not shown when there are no announcements.
  - Announcements page (`mock/announcements.html`): every announcement in full, newest first, six at a time with Show Earlier Announcements.
  - Nothing on the pages marks an announcement as read or unread. The only sign is a number beside Announcements in the sidebar: how many were posted since the person last opened the Announcements page. Opening that page clears it. Phones have no sidebar, so they show no number.
  - An announcement can carry files, which open in the file viewer, and one button (for example Open Course).
  - An announcement can be marked Important. That shows a small label only; it no longer moves to the top, because the owner asked for the latest two.
  - A learner sees the general announcements and the ones for their own subjects. A parent sees the ones addressed to parents.
  - The sample announcements are made up (the test dates and so on) and only show the layout.
- **Live site (11 Dec):** an administrator posts announcements under WP Admin, with up to three files each (**Proposed**); see `site/README.md`, "How the dashboard goes".
- **Not built yet:** posting an announcement from a dashboard. It belongs to the tutor, Subject Advisor and admin dashboards, which are later phases. The tutor will also get this same page to read announcements from Subject Advisors and admin.
- **Proposed, owner to confirm: who can post to whom.**
  | Sender | Can post to |
  |---|---|
  | Tutor | The learners in their own classes, and those learners' parents when ticked |
  | Subject Advisor | The tutors in their subject. Also the learners and parents in their subject, across grades |
  | Admin | Everyone, or one group: a curriculum, a grade, a subject, all parents, all tutors, all Subject Advisors |
  | Directors | The same as admin |
- **Proposed: what the sender fills in.** Who it is for, a title, the text, files if any, one button link if any, Important or not, and post now or at a set time. The sender can edit or remove it afterwards and sees how many people have opened it.
- **Questions for the owner:**
  1. Should an announcement also go out by email or WhatsApp: always, or only when it is marked Important?
  2. Are announcements one-way, or can learners and parents reply?
  3. Should a tutor's announcement go to the parents too by default, or only to the learners?
  4. May a Subject Advisor post straight to learners and parents, or only to tutors?
  5. Should a tutor's announcement be checked by admin before it shows?
  6. Should old announcements drop off after a while, for example at the end of each term?
  7. Should an announcement marked Important stay on the home page until its date, even when newer ones come in? (Now the home page always shows the latest two.)
- How to build it for real: `plan/tech-stack.md`, "Announcements".

## 3c. Course steps: what a tutor can put in the topic list (owner, 2026-12-09)
- Owner's words: "for preview of docs, allow uploading of docs for preview on the steps of the topic list, so meanning that a tutor can upload a page with text and recording,or plain text, or recording with text under and any relevant files, or a file, or a quiz/assignment page preview for which the actual quiz/assignment can be completed on the assignment/quiz page redirect".
- So a step in a topic's list is one of these kinds:
  | Kind | What the learner sees |
  |---|---|
  | Text and a recording | A page with the tutor's text and the lesson recording, in the order the tutor puts them |
  | Plain text | A page of the tutor's text only |
  | A recording with text under it and files | The recording, the text, then the files as Resources (this is the usual lesson) |
  | A file | The file itself, shown on the page in the file viewer |
  | A quiz or assignment preview | What it is and where it stands, with a button to the quiz or assignment page, where it is done |
- **Built in the mock: the learner's and the parent's side.** One sample topic shows every kind: Life Sciences, Biodiversity of animals (`mock/course.html?subject=Life Sciences`). The other topics keep the usual lesson.
  - A page is built from parts in the tutor's own order: text, a recording, files. The first three kinds are the same thing with different parts.
  - A file step shows the file inside the page, in a frame with its own scrolling, zoom, Expand (the full viewer) and Download. PDF, Word, PowerPoint and Excel, as in the viewer the owner accepted.
  - A quiz or assignment step is a preview: a short text from the tutor, then one box that says where it stands ("5 multiple choice questions", "You got 4 out of 5", "Due Friday 12 February at 18:00", "Submitted today at 14:10") with the button. It has no Mark As Complete: it counts as done once it is submitted.
  - The quiz and assignment page (`mock/assessment.html`) is a first, simple version so the button has somewhere to go. Quiz: multiple choice, all questions on one page, marked at once, then every question shows the right answer with one line of explanation. Assignment: the tutor's instructions, the question paper (opens in the viewer), then the learner adds photos, a PDF or a Word document and submits.
  - Each step has a small sign for its kind in the topic list, in the place of the dot.
  - A parent sees every step, the mark and whether work was submitted, but cannot start a quiz or submit an assignment.
  - A "Mock only" line on the file step puts a file from the owner's own device in the step, to see how a tutor's upload would look. Nothing is uploaded.
  - All the sample content (text, quiz questions, the assignment) is made up.
- **Hide or unhide a step (owner, 9 Dec):** "create a functionality where a tutor can hide/unhide a step on their dashboard (use the eye icon on the sidebar of the step and the icon on the corner of the page of the step". Built in the mock as the tutor's view of the same course page (the small "Mock only" line under a lesson opens it; the address ends in `as=tutor`).
  - The tutor sees every step. An eye sits beside each step in the topic list, and in the top corner of the step's page. Either one hides the step or shows it again.
  - A hidden step disappears for the learner and the parent: it is not in the topic list, Previous and Next skip it, and it is not counted ("6 of 25 lessons done"). A topic with every step hidden is not shown either. The tutor still sees and opens hidden steps; they are greyed and marked "Hidden From Learners".
  - The tutor's view has no Mark As Complete and no progress bar, and a quiz or assignment preview has no Start button.
  - A hidden quiz or assignment is also left out of the Assessments page (built, section 3d).
  - **On the live site since 18 Dec** (`site/README.md`, "How the team's portal goes", "The eye"): the course's tutor and an administrator have the eye on the course page, as in the mock. **Proposed:** a Subject Advisor sees which steps are hidden and has no eye; a step a learner had finished is not counted while hidden; Tutor LMS's own screens still show a hidden step.
  - **Proposed:** Subject Advisors and admin also see hidden steps. A step can be set to show itself on a date.
  - **Questions:** if a learner already completed a step and it is then hidden, does it still count for them; and should a tutor be able to hide a whole topic with one tap?
- **Not built yet: the rest of the tutor's side.** Adding and editing steps belongs to the tutor dashboard (section 4, "Edit own module"), a later phase. **Proposed** for it:
  - Add Step, then choose: Page, File, Quiz or Assignment.
  - A page: a title, then parts in any order. Text (headings, bold, lists), a recording (uploaded, or the Teams recording link), files.
  - A file: upload a PDF, Word, PowerPoint or Excel file. The step takes the file's name until the tutor changes it.
  - A quiz or assignment: pick one already made in the assessment builder (section 3, Assessment), or make a new one. The step is only its preview.
  - Steps can be dragged into a new order, hidden until a date, and removed.
- **Not built yet either:** other question types and time limits. The mark and the tutor's feedback on an assignment, and the Assessments page, were added on 9 Dec (section 3d).
- **Questions for the owner:**
  1. Quiz: is there a time limit, and how many times may a learner take it?
  2. Assignment: does it close at the due time, or can late work still be submitted?
  3. Should a file step count as done when the learner opens it, or with Mark As Complete as now?
  4. The count still says "6 of 27 lessons done", though the list now also holds files, quizzes and assignments. Keep "lessons", or say "steps"?
  5. Should the parent be able to open the question paper and see the tutor's feedback, or only the mark?

## 3d. Assessments, Resources and Help (owner, 2026-12-09)
- Owner's words: "do the assessments and resources page and basically complete the learners and parents dashboard". Built in the mock for both the learner and the parent. Everything below about how the pages are arranged is **Proposed** (Claude's reading of the request).
- **Assessments** (`mock/assessments.html`): every quiz and assignment in the learner's courses on one page.
  - "To Do" first: assignments by due date, the soonest at the top, then quizzes. Each row says the subject, the kind, and when it is due and how long that is from now. The button opens it (Start Quiz, Open Assignment).
  - "Submitted" under it, the latest first: a quiz shows its mark at once; an assignment says it is waiting for the tutor's mark, then shows the mark. Six show at a time, then "Show Earlier Assessments".
  - A step the tutor has hidden does not show.
  - **A marked assignment** now shows the mark ("You Got 33 Out Of 40"), when it was marked, and the tutor's feedback in words, above the question paper and the learner's files. The course step shows the mark too.
  - The parent sees the same page, read-only: "Thabo's Assessments", a View button on every row, no way to submit.
  - The mock has three made-up Mathematics items already handed in (a quiz, a marked assignment with feedback, an assignment waiting for its mark), so the page has something to show.
- **Resources** (`mock/resources.html`): the files of a course that do not belong to one lesson. One card per course; inside it three groups that open to show their files: Past Papers, Worksheets, Notes And Guides. A file opens in the file viewer. A line under the cards says that a lesson's own files are on the lesson's page. The parent sees the same page.
- **Help** (`mock/help.html`): short answers to common questions (the learner and the parent each get their own), then the WhatsApp number and email with two buttons, then, for the learner, the dashboard tour. The contact details are the ones in `context/business.md`.
- **Phone menu:** the bottom bar gained a fifth tab, More. It opens a sheet with the rest of the menu: Announcements, Assessments, Resources, Help and Log Out. Before this, a phone had no way to reach those pages except from the home page.
- **Menu:** Assessments and Resources are no longer marked Soon. The parent's menu has them too, before Subscription. Help is a real page.
- **Still not built in the two dashboards** (each needs the owner's say first; they are on the list of possible member-area parts in `plan/site-map.md`): progress reports per subject, messages or questions to a tutor, the exam room, booking a one-on-one lesson, certificates.
- **Questions for the owner:**
  1. Are the three groups right for Resources (Past Papers, Worksheets, Notes And Guides), and who adds the files: the tutor, the Subject Advisor or admin? (**Answered 17 Dec** for who adds: "all tutors SAs and admin can add". Built on the live site in WP Admin: a tutor to the courses they tutor, a Subject Advisor to any course, an administrator to any, `site/README.md`. The three groups are still to confirm.)
  2. Should the parent have Resources at all, or only Assessments?
  3. Should the Assessments page also show a term mark or an average per subject, or only each mark as now?
  4. Help: are these the right questions, and is there a time by which the team answers a WhatsApp or an email that the page should state?
  5. Is the More tab the right way to reach the other pages on a phone? It adds a fifth item to the bar whose design is still being chosen.

## 4. Tutor dashboard
- Application portal: apply → shortlisting → approved = full access (view counts). Step 2 of the application is the demo video submission, done inside the tutor dashboard (it is no longer a public page or menu item; owner, 5 Dec).
- **Applicant view (owner, 5 Dec):** until approved, a tutor sees a stripped-down dashboard modelled on the Entsika Foundation bursary dashboard (`assets/reference-sites/entsika-applicant-dashboard.webp`): a greeting ("Hey, Name"), a vertical **timeline of application stages** with date and time per stage (done stages ticked, next stage pending), and an **"Awaiting Your Action"** panel listing what the applicant must do next (or "You're all caught up"). Once the application is approved, the full tutor dashboard (everything below) unlocks.
- Stages for the timeline. The owner said on 8 Dec that the demo teaching video is the **final stage of selection** and that only **shortlisted** applicants submit one, so the earlier proposal of an interview or trial lesson after the video is dropped. Working list (**owner to confirm the wording and the last two steps**): Tutor profile created → Application submitted (details, subjects, Matric results) → Shortlisted → Demo video submitted → Demo video reviewed by a Subject Advisor (within 5 days, see 4b) → Final outcome decided by admin and the directors → Tutor agreement signed → Dashboard unlocked. "Awaiting Your Action" items would be, for example, "Upload your demo video" or "Sign your tutor agreement". The first mock (17 Dec, section 4c) shows seven stages: it leaves out "Tutor profile created".
- Tutoring aids / resources bank; how-to tutorials; recorded meetings; upcoming seminars and workshops.
- Collaborative space with Subject Advisors.
- Edit own module: details, links, classes (live lessons), resources. The kinds of step a tutor can add to a topic, and hiding or unhiding a step, are in section 3c. On the live site since 18 Dec the tutor's pages link into Tutor LMS for this (section 4c, the team's portal).
- View ATP (annual teaching plan) and request amendments.
- **Submit hours and monthly task log + invoice.** Status: received → under review → rejected (with reason) → approved for processing. Reminders to submit hours. Pro-rata tasks. Upload proof for certain tasks (e.g. test papers).
  - **Owner, 19 Dec (second message), to build next:** only administrators approve or reject a submitted month, on their dashboard, "with comments that also allow for attaching supporting proof aiding in rejection"; reminders to submit "5 days before, 2 days before, 24 hours left (you have less than 24 hours left to submit)"; uploading proof beside the link; an email to us when someone submits; a finished demo review adds itself to the Subject Advisor's log.
  - **Built 19 Dec as the Task Log** (owner's request of that day; `site/README.md`, "How the Task Log goes"; **Proposed**): lines logged month by month, the invoice worked out from them, submitting, a PDF of the task log and invoice (Pro Forma until submitted), and a mark with the day and time on every change. The same page serves a Subject Advisor, and administrators and directors see everyone's. Still to build from the line above: the statuses after a month is received, reminders, pro-rata tasks and proof uploads (a link is asked for now).
- Current spreadsheet model (`assets/reference-docs/`): Session Log categories: Live lesson (per hour), Facilitated lesson (per session), Invigilation, Test paper set, Marking (tiered per exam: R125 base + R35 per extra learner, per the formula), Other approved task; evidence link and notes per row. Invoice auto-sums from the log; banking details; declaration.

## 4b. Tutor selection: demo video review (owner, 2026-12-08)
Build this into the tutor (applicant) dashboard and the Subject Advisor dashboard. Admin and director dashboards get the results.

**What the owner said**
- Subject Advisors (SAs) intermittently review the demo teaching videos of tutor applicants. Shortlisted applicants submit the video as the final stage of selection.
- Today the videos come in through Wix, someone forwards each one to the right SA, and the SA fills in a Google Form. The owner finds this taxing. The new process must remove the forwarding and the separate form.
- When an applicant submits a demo video, the SA for **that specific subject** must be told.
- The submission creates a **task (assignment) for that SA with a 5 day deadline** to review.
- The video must be taken from the applicant's submission and passed along so it is **already there when the SA opens the review**. Nobody sends files by hand.
- The review page must let the SA **watch the video and, on the same page, write comments and give ratings** on a set of criteria (the owner's words: "a subset of interests").
- When a review is complete, **admin and the directors are notified** so they can check the results and **make the final outcome** on the application. **One director records it** (owner, 18 Dec: "One director can make the outcome").
- The existing Google Form holds the current review questions. It was read on 8 Dec and is copied word for word in `assets/reference-docs/demo-video-assessment-form.md`. Its link is not written in this repo because the repo is public.

**Flow (Claude's reading of the above, owner to confirm)**
1. Shortlisted applicant uploads the demo video in the applicant dashboard ("Awaiting Your Action": "Upload Your Demo Video"). The timeline shows it as submitted, with date and time.
2. The system stores the video privately and matches the applicant's subject to the SA for that subject.
3. The SA gets a notification (dashboard and email) and a task: "Review demo video", with the applicant's name, subject, grade range, and the due date 5 days after submission.
4. The SA opens the review page, watches, rates, comments, and submits. A draft can be saved and finished later.
5. Admin and the directors are notified that the review is complete. They see the ratings and comments beside the video, and a director records the final outcome.
6. The applicant's timeline updates and the applicant is told the outcome.

**Review page (to design)**
- Video and form together: on a laptop the video stays in view on one side while the criteria scroll on the other; on a phone the video sits on top and stays visible while rating.
- One block per criterion: the question, the five described levels to pick from, and an Observations box. Then the final recommendation and a final comment.
- Applicant summary at the top: name, subject, grades applied for, date submitted, due date.
- Follows the dashboard style in `context/design-style.md`: spacious, plain sentences, no small labels above headings.
- **Criteria, from the owner's form** (full wording in `assets/reference-docs/demo-video-assessment-form.md`). Five ratings, each 1 to 5 where every level has its own description, each with a required Observations box:
  1. Teaching methodology (which devices the tutor uses, from laptop only up to iPad with digital pen)
  2. Communication skills (clear, confident, suited to the grade)
  3. Subject knowledge (accurate and suited to the curriculum)
  4. Learner-centred approach (supports learner understanding)
  5. Overall professional judgement (how suitable the tutor is for the programme)
  Then **Final Recommendation** (Recommend candidate; Recommend with support/conditions; Do not recommend) and a final comment. Everything is required.
- **The form's first four questions disappear**, because the dashboard already knows them: who the reviewer is, the subject, the applicant's unique ID, and the role applied for (for example Tutor, Grade 10, IEB).
- The form identifies the applicant by a unique ID and a Drive folder name, not by name and surname. In the dashboard every application gets its ID automatically and the video is attached to it, so no folders are made by hand.
- The form's own advice, to keep on the page as a short line: watch the whole video first, then fill in the review.
- Claude's proposal: show admin and the directors the five ratings with a total out of 25 beside the recommendation.
- Subjects with reviews today, from the form: Mathematics, Geography, Life Sciences, Economics, Accounting, Physical Sciences.

**Tasks, deadlines and notices**
- The task shows on the SA's dashboard home and in a "Demo Reviews" list: To review, Draft saved, Submitted, Overdue.
- Reminders before the deadline and an overdue flag that admin can see (Claude's proposal: a reminder on day 3 and on the morning of day 5). **Built 22 Dec (Proposed):** an email the day before a review is due and one when it is late, to the Subject Advisor and, when late, to us (`site/README.md`, "How the reminders go").
- A finished review adds itself to the SA's monthly task log under "Recruitment (demo review)", which is already a paid category (owner, 19 Dec: "A finished demo review adding itself to the Subject Advisor's log"). Built 19 Dec (`site/README.md`, "How the Task Log goes").

**Access**
- The video and the review are visible to the assigned SA, admin and the directors only. Other tutors and other applicants never see them.

**Answered by the owner (8 Dec)**
- **One video per subject.** An applicant who applies for more than one subject submits one video for each, and each goes to the SA for that subject.
- The applicant sees **only the final outcome**, never the SA's ratings or comments.
- Final outcomes: **Approved, Not Approved, Resubmit Video**.
- Name or applicant ID: the owner answered "its okay". Claude's reading: the SA may see the applicant's name, with the applicant ID beside it as the reference. To confirm when the SA dashboard is built.

**Questions for the owner**
- Answered on 18 Dec: **5 calendar days** ("Demo reviews should be 5 calendar days").
- A subject with more than one SA: does one SA get the task, or do all of them review?
- If the SA misses the deadline, should admin be able to reassign the review?
- Video: is there a length or size limit, and should applicants be able to paste a link (YouTube, Google Drive) instead of uploading?

## 4d. The year planner (owner, 19 Dec)
The owner's words: "Build a year calendar/planner on all the teams dashboards, with Subject advisors and administrators being able to edit it by adding an event that can be an online meeting or event or other, include all visual aids and functionalities that a year calender / planner can offer - allow for viewing permits to 3 months to custom and the entire year, allow for adding descriptions, links, content like slides or whatever relevant or allow for tasks and assigning of tasks for a particular event - who is responsible for x event and what each person can do."

**Built 19 Dec**, in the mock (`planner.html`) and on the live site. How it works, rule by rule: `site/README.md`, "How the Year Planner goes". The plan it was built from (Claude's, **Proposed** until the owner has seen the mock):
- **Where:** a page called Year Planner, "Planner" in the menu of everyone on the team (a tutor, a Subject Advisor, an administrator, a director). Not for learners, parents or applicants.
- **Who changes it:** a Subject Advisor and an administrator add events. An administrator changes or removes any event; a Subject Advisor the ones they added. A tutor reads, and ticks off their own tasks.
- **An event:** a title; its kind (Online Meeting, Event, Deadline, Other), each with its own soft colour; a day or several days; all day or from a time to a time; a place; a meeting link, which gives a Join Meeting button; a description; links; files such as slides (kept locked, for the team only); who it is for (everyone on the team, or tutors, Subject Advisors, administrators); who is responsible; and tasks, each with what to do, who does it and by when.
- **Tasks:** the person a task is given to ticks it off, and so can whoever may change the event. A person's open tasks show at the top of the planner, and they get an email when a task is given to them.
- **Views:** Month, 3 Months, Year and Custom (as built: from a month to a month, 24 at most), with arrows and Today. The grids mark today, the days with events by their kind's colour, and the school's breaks from the timetable's Dates And Breaks. Under the grids, the same events as a list, month by month. The kinds are a key that also filters.
- **Also:** an event repeated every week, two weeks or month is added as separate copies; Add To Calendar gives a file a phone's or laptop's calendar opens; the day a month's task log is due shows by itself.
- **The five further parts, asked for by the owner on 20 Dec** ("You can add all these: reminder before an event. An email to everyone when an event is added. Dragging an event to another day. Changing a whole repeat at once. A PDF of the year."). **Built 20 Dec**, in the mock and on the live site; how each goes is Claude's choice, **Proposed**, and is told in `site/README.md`, "How the Year Planner goes".

## 4c. The team's pages: first mock (17 Dec)
The owner's go-ahead (17 Dec): "Class plans posted by tutors… The tutor dashboard, starting with the application timeline. Then the Subject Advisor dashboard with the demo video review, then the admin and director views. These start in the mock." Built in the mock the same day. **Everything below is Proposed**: it is Claude's reading of sections 4 and 4b, and the owner has not seen it yet. How the pages are put together: `mock/README.md`, "The team's pages".

**The applicant** (`mock/tutor.html`, from Log In, Tutor)
- Two cards. "Your Application": the application number and the stages, top to bottom, each done stage with a blue tick and its date and time, the stage being waited for with one plain line, the rest greyed. "Awaiting Your Action": one task with one button, or "You are all caught up." On a phone the action card comes first.
- Seven stages: Application Submitted, Shortlisted, Demo Video Submitted, Demo Video Reviewed, Final Outcome, Tutor Agreement Signed, Dashboard Unlocked. "Tutor profile created" is left out: the public application form makes no account, so the applicant's log in begins when they are shortlisted.
- Upload Your Demo Video opens a small form: choose the video, Submit Video. One video for the position.
- The applicant sees only the outcome, never the ratings or comments (owner, 8 Dec). Approved: the task becomes Sign Your Tutor Agreement. Not Approved: the list ends at Final Outcome with one plain line. Resubmit Video: the task becomes Upload A New Demo Video and the three stages after Shortlisted open again.
- Signing (owner, 23 Dec: "add a functionality to draw signature or add a signature from their device and then a text box to put in their initials, so that when you download the signed and initialed agreement the initials are on the bottom of every page, and details filled and the signature in the right places, same for signature of a witness"; "when someone is sent the contract it is usually accompanied by the policy doc"). The applicant reads the agreement, with the Important Policies for Tutors beside it, types their details, signs by drawing or by adding a picture of their signature, types their initials, and a witness signs the same way. The signed agreement downloads as a PDF with the details filled in, each signature on its line and the initials at the bottom of every page. A director then signs for ScienceXperts, with a witness (**Proposed**). The agreement is the owner's own, sent on 23 Dec as a Word file with the policies as a PDF; the owner uploads both in WP Admin. **Neither is kept in this repository, and nothing they say is written here: they hold rates of pay, which the agreement calls confidential.** How it goes: `site/README.md`, "The tutor agreement".

**The tutor** (`mock/tutor.html` once unlocked, `mock/class-plans.html`)
- Home: the next live lesson (the same box as the learner's, with Join On Teams), Class Plans for the next three lessons, and My Courses, which opens the course in the tutor's view (section 3c).
- Menu: Home and Class Plans only, for now.
- **Class plans.** The tutor's live lessons of the next seven days, day by day. Each has a plan with five parts: Topic (the only one that must be filled in), About This Class, In This Class (one point on each line), Before Class (what learners should do or bring) and Materials (files). The learner and the parent read it in Class Details, where the same five parts already show. A lesson with no plan says "No class plan yet" to the tutor and "Topic to be posted by your tutor" to the learner.

**The Subject Advisor, the administrator and the director** (`mock/team.html`, `mock/reviews.html`, `mock/review.html`)
- Home: "Awaiting Your Action". A Subject Advisor: one row per demo video to review in their own subject, with the due date. A director: one row per finished review that has no outcome yet, and under it "Reviews Running Late". An administrator sees the same rows under "Waiting For A Director", with quiet buttons.
- Demo Reviews, one page for all three. A Subject Advisor: To Review, then Submitted. A director: To Decide, With The Subject Advisor, Decided. An administrator: Waiting For A Director in place of To Decide.
- The review page: the video stays in view beside the form on a laptop and above it on a phone. The form is the owner's (section 4b): five ratings from 1 to 5, each level in the form's own words, each with Observations; then the Final Recommendation and a final comment. Everything must be filled in before Submit Review. Save Draft keeps a half-done review.
- A submitted review shows "20 Out Of 25", each rating with its level and the observations, and the recommendation. An administrator and a director see the same beside the video. A director has one more card: Final Outcome (Approved, Not Approved, Resubmit Video), Record Outcome (owner, 18 Dec: one director records the outcome). An administrator reads "A director records the final outcome." in its place; that an administrator may not record one is Claude's reading, **Proposed**. The page then says who recorded it and when.
- A Subject Advisor sees the applicant's name with the application number (the owner's "its okay", 8 Dec), and only their own subject's applications.
- The review is due five calendar days after the video came in (owner, 18 Dec).

**On the live site since 18 Dec** (owner: "Do the applicants page and finish it."; how it works is in `site/README.md`, "How an applicant's journey goes")
- The applicant's page as in the mock, with its two sheets. Where the live site differs from the mock, **Proposed**:
  - the upload sheet says what it takes ("An MP4, MOV or WebM file, up to 500 MB.", in the mock too since 18 Dec) and shows a percentage while the video goes up;
  - signing does not open the dashboard at once: the page says "We are setting up your tutor dashboard and will email you when it is open." until staff press Open The Tutor Dashboard;
  - approved while no agreement is uploaded: the task shows with its button switched off and "We are getting your agreement ready and will email you when it is here to sign.";
  - an applicant has Home only, and Log Out.
- Shortlisting in WP Admin makes the applicant's log in and emails it (question 4, built as asked there).
- The Subject Advisor's review and the director's outcome are done on the dashboard's Demo Reviews page, as the mock's `reviews.html` and `review.html` (18 Dec; `site/README.md`, "How demo reviews go on the dashboard"). WP Admin has the same lists and form as a second way in. **Proposed:** on the dashboard an administrator fills in a review only for a subject with no Subject Advisor; the page has Download Video; an approved review's page has a Tutor Agreement card with Open The Tutor Dashboard.
- The emails at each step: to the applicant (shortlisted, the outcome, the dashboard open), to the Subject Advisor (a video to review) and to us (a review done, the agreement signed).
- After Open The Tutor Dashboard the tutor gets the team's Home (below).

**Class plans, on the live site since 18 Dec** (owner, 18 Dec: "add things from the mock you haven't yet. add class plans to the site"; how it works is in `site/README.md`, "How class plans go")
- The page, the form and where a plan is read are the mock's. A tutor has Class Plans in the menu, and the week's plans and the next live lesson on Home.
- **Proposed:** an administrator may post or change any course's plan, and a Subject Advisor none; up to 6 files of 20 MB each; a plan's files are public by their address, like a lesson's file.
- **Join On Teams for a tutor** (owner, 18 Dec: "Tutors should get join on teams"): a tutor gets the link for the live lessons of their own courses, from when joining opens until the lesson ends. A Subject Advisor gets it for the lessons of their subjects (owner, 18 Dec: "they should as well"). **An administrator gets it for every course's lessons** (owner, 19 Dec: "Allow for the dashboard to allow administrators (us) to see and access everything, so courses, meeting links, timetables , everything"): their Home starts with the next live lesson of any course, and Live Lessons is in their menu.

**The team's portal, on the live site since 18 Dec** (owner, 18 Dec: "make it easy to use the site as the main portal for all teaching and learning and planning … The intent is to limit friction for efficiency"; how it works is in `site/README.md`, "How the team's portal goes"). **Proposed**, for the owner to try:
- An administrator, a tutor and a Subject Advisor who log in on the website land on their own Home: their title, what waits for them, their courses with Open Course and Edit In Tutor LMS, and Shortcuts.
- "Go To Tutor LMS" at the foot of the menu. Tutor LMS and WP Admin are part of the same site, so nobody logs in a second time.
- The team see My Courses, a course's page, Timetable, Announcements and Resources as a learner does, for the courses they work with, with a link to edit where the thing is: Edit In Tutor LMS, Add Step, Edit Step, Post Announcement, Add Resource, Edit Timetable, and Edit beside an announcement or a file.
- Add Step and Edit Step open the course's Curriculum in Tutor LMS: Tutor LMS has no address for one lesson or quiz.
- A Subject Advisor cannot edit courses, so has no link into Tutor LMS. Administrators post and edit announcements and edit the timetable. Everyone who may add resources gets Add Resource.
- A tutor gets the Microsoft Teams link and Join for the lessons of their own courses, and a Subject Advisor for their subjects' (owner, 18 Dec). An administrator does not (question 8).
- In the mock the same links show on the tutor's Home, the team's Home and the tutor's view of a course, and say where they lead on the live site.

**Added 22 Dec (Proposed), in the mock and on the live site:** what waits on Home (Waiting For The Office and Set-Up To Finish for an administrator and a director; Awaiting Your Action for a tutor), Help for the team with each role's questions, Account Settings for the team, and Mark As Paid on the Task Log. How each goes is in `site/README.md`, "How Home's waiting lists go".

**Not in the mock yet** (sections 4 to 7 list them)
- Tutor: tutoring aids and the resources bank, how-to tutorials, recorded meetings, seminars and workshops, the collaborative space with Subject Advisors, adding and editing course steps on our own pages (today a link opens Tutor LMS for it), the ATP, posting announcements (today an administrator posts them). Hours with the monthly task log and invoice are in the mock since 19 Dec (`task-log.html`).
- Subject Advisor: creating ATPs, reminders before a review is due. The task log is in the mock since 19 Dec.
- Administrator and director: shortlisting applications in the dashboard (today in WP Admin, Tutor Applications), editing the timetable on our own page (today a link opens it in WP Admin), the global overview, document banks, the finance overview, analytics, reassigning a late review.
- Notices: the emails at each step are on the live site (18 Dec). Notices inside the dashboards are not.

**Questions for the owner** (besides the three in 4b)
1. Are the seven stages and their names right?
2. Signing the agreement: answered by the owner on 23 Dec (a drawn or added signature, initials on every page, a witness, the details filled in), and the agreement itself was sent the same day. Still **Proposed**, for the owner to confirm: a director signs for ScienceXperts on the demo review's page, with a witness; only the tutor and the directors open a signed agreement; the tutor's dashboard can be opened before ScienceXperts has signed; the banking details typed for the agreement also start the Task Log's invoice details.
3. Answered on 18 Dec: one director records the final outcome. Still to confirm: an administrator sees the result and cannot record one.
4. Who shortlists, and should shortlisting make the applicant's log in and send it by email? (Built so on 18 Dec: an administrator shortlists in WP Admin.)
7. Is 500 MB enough for a demo video, and how long should a video be kept after the outcome?
5. Class plans: are the five parts right, and how long before the lesson should a plan be posted?
6. What should the tutor's menu hold first after Home and Class Plans?
8. Answered on 18 Dec for tutors ("Tutors should get join on teams") and for Subject Advisors ("they should as well"). Still to confirm: should an administrator get it for every lesson? Today they do not.
9. Class plans: may an administrator post a plan for any course, and should a Subject Advisor be able to?
10. The eye: is it right that only the course's tutor and an administrator can hide a step?

## 5. Subject Advisor dashboard
- Same as tutor, plus creating ATPs. **Built 23 Dec** (how it works: `site/README.md`, "How the ATPs go"). Claude's choices, for the owner to confirm: a plan is a list of weeks (term, Monday, topic, what is covered, assessment); a director may write any plan; a draft is hidden until Share With Tutors; a VA reads the shared plans; tutors are emailed when a plan is shared and not at each later change; a tutor's request is answered in words (changed, or kept as it is) and changes nothing by itself; with no Subject Advisor for the subject, requests go to the directors. Not built: a PDF, attaching the department's ATP document, copying last year's plan, showing the plan to learners and parents.
- **Demo video reviews** for tutor applicants in their own subject: notification, a task with a 5 day deadline, and a review page with the video, ratings and comments (see 4b).
- Task log categories: Session observation, Test paper set, Recruitment (demo video review), Marking, pre-approved additional work. Monthly base fee plus per-item rates. Built 19 Dec with the tutor's (section 4, "Built 19 Dec as the Task Log"), with every category of the Subject Advisor's spreadsheet.
- **Session observations. Built 23 Dec, and rebuilt the same day after the owner's Lesson Observation form** (`assets/reference-docs/lesson-observation-form.png`; how it works: `site/README.md`, "How observations go"). The form is the owner's: the lesson's details, "tick all that apply" under Slide Material and Lesson Proceeding, and the Subject Advisor's comments. Owner, 23 Dec: "the report is mostly to us directors from the subject advisor", so the directors are emailed and read it first. Claude's choices, for the owner to confirm: the tutor reads a report only once a director shares it; the writer's name and the time stand as the signature; the comments are needed and no tick is; a director may observe too.

## 5b. Subject Advisor And Tutor (owner, 25 Dec)
Owner, 25 Dec: "Subject advisors can also be tutors so add a category where a dashboard accommodates both and you can assign a role that has both roles included so they can get that kind of dashboard". And, the same day: "But some are just subject advisors so keep the single role one".

- **A third role beside the two**, named **Subject Advisor And Tutor**. Subject Advisor and tutor stay as they are.
- **One dashboard with both sets of work.** Everything a Subject Advisor has for the subjects ticked on their account (Demo Reviews, writing ATPs, observing lessons, joining the subject's live lessons) and everything a tutor has for their own courses (Class Plans, Marking, Edit In Tutor LMS, the observations of their own lessons). Home lists what waits from both in one list.
- Claude's choices, for the owner to confirm (**Proposed**):
  - **One Task Log and one invoice a month**, holding the tutor's sessions and the Subject Advisor's tasks together, with the Subject Advisor's monthly base fee. The other way is two logs and two invoices a month, one under each contract.
  - **Nobody observes their own lesson.** Where a person is both the tutor and the Subject Advisor of a course, a director observes their lessons, and shares the report with them as with any tutor. They write the ATP of a course of their subject, so they change it themselves and do not ask for a change.
  - The Year Planner shows them the events for the Subject Advisors and the events for the tutors, and they add events as a Subject Advisor does.
  - **Each role means what it says.** Given Subject Advisor And Tutor, the account is made a tutor in Tutor LMS by itself. Changed to Subject Advisor, the tutor's side goes (the courses ticked are kept, and come back with the role).
- **Built 25 Dec**, in the mock (`team.html?as=both`) and on the live site. How the role works there: `site/README.md`, "How a Subject Advisor And Tutor goes".

## 6. VA Dashboard (owner, 23 Dec)
The owner's words: "the main administrators are just us two directors, admin as in virtual assistants, finance admin are that subset and they should have their own dashboard - so one dashboard for all admin not directors and then for payments admin it will be similar features but with finance functionalities excluding total revenue and analytics etc - just to facilitate refunds, verifying, other general stuff. so with that said create this dashboard and we can call it VA dashboard." And: "ensure comprehensiveness to include relevant aspects for our business and in general."

From the first brief (5 Dec), still true of a VA: access to everything except adding or removing courses and finance summaries and records; limited high-end control; no analytics. Hierarchy of access: Director, then VA, then tutors.

**Who is who (Proposed, 23 Dec)**
- **A director** is an account with WordPress's own role Administrator. There are two, the owners. Nobody else is given that role.
- **A VA** (virtual assistant) is an account with the role Virtual Assistant. A director gives the role under WP Admin, Users.
- **A Payments VA** is a VA with Payments ticked on their account. Only a director ticks it.
- Everywhere the notes said "an administrator" before 23 Dec, read "a director" unless the table below gives it to a VA.

**What each may do (Proposed, 23 Dec)**

| | VA | Payments VA | Director |
|---|---|---|---|
| Home with what waits | The office's work | The office's and the payments' | Everything, and how long each thing has waited |
| Every course, class list, live lesson and the Teams link | Yes | Yes | Yes |
| Timetable: change it, change one day, tell the class | Yes | Yes | Yes |
| Announcements: post and change | Yes | Yes | Yes |
| Resources: add | Yes | Yes | Yes |
| Year Planner: add and change events | Yes | Yes | Yes |
| Class plans | Reads every course's | Reads | Posts and changes any |
| Registrations: read a family's details | Yes, without money | Yes | Yes |
| Proof of payment: open it, confirm it | No | Yes | Yes |
| Tutor applications: read, shortlist or not | Yes, without the ID copy | Yes, without the ID copy | Yes |
| Demo reviews | Reads, and sees what runs late | Reads | Decides the outcome |
| Package payments and subscriptions, family by family | No | Yes | Yes |
| Refunds | No | Records one and pays it back once a director approved it | Approves |
| Task Logs: everyone's, approve or reject, the PDF, banking details | No | Yes | Yes |
| Total revenue, the Overview, analytics | No | No | Yes |
| Settings, payment keys, banking details of the business, rates | No | No | Yes |
| Courses: set up, add or remove, edit in Tutor LMS | No | No | Yes |
| Who is on the team and what each may do | No | No | Yes |
| What the office did, and who did it | No | No | Yes |

- A VA has no Task Log of their own: VAs clock in on Connecteam.
- **Payments** (built 23 Dec, **Proposed**; how it works: `site/README.md`, "How Payments goes"). Claude's choices, for the owner to confirm:
  - The site moves no refund money itself. It is paid back by hand, in Paystack or by EFT, and then marked as paid back.
  - A director approves each refund, also one a director recorded.
  - A refund ticked "End the subscription" ends the package the moment a director approves it.
  - A payment that came by EFT is paid back by EFT.
  - The family is emailed when the refund is marked as paid back, not when it is recorded or approved.
  - Ending a subscription from Behind ends it at once, after one "are you sure".
  - The bank's reason for a failed card is not shown, because the site does not keep it.
  - A line is kept for the directors each time the office confirms a fee, ends a subscription or touches a refund (kept 400 days).
- A VA is kept out of every WP Admin screen but the ones in the table.

**Not built yet:** enquiries from the Contact page as a list on the VA Dashboard (today they arrive by email); a family's notes (who called, when, what was said); Connecteam's hours on the dashboards (it needs Connecteam's Expert plan or higher; see `STATUS.md`).

## 7. Directors' Dashboard (owner, 23 Dec)
The owner's words: "make our directors dashboard comprehensive to include all functionalities and full oversight." From the first brief (5 Dec): global overview, document banks, finance overview, analytics; notified when a demo video review is complete, checks the results and makes the final outcome (see 4b).

**Proposed, 23 Dec:** everything a VA and a Payments VA has, and:
- Home: what waits for a director (outcomes, refunds to approve), what waits for the office with how long the oldest has waited, the set-up to finish, and the month in a few numbers.
- Overview: the year at a glance (registrations, packages, who is behind, payments by month, learners in each class), on the dashboard.
- Team: everyone on the team, what each is and may do, and when each last logged in.
- Activity: what the office did with money and with people's records, who did it and when.

**Built 23 Dec** as the Overview page (how it works: `site/README.md`, "How the Overview goes"). Claude's choices, for the owner to confirm:
- "Packages Running" counts a package while its classes are open, also in the days of grace.
- "Payments By Month" is what came in (package payments and registration fees); what was paid back is said beside it and not taken off.
- Tutor pay is shown for last month only.
- A log in is noted for the team only, and only from the day this is deployed.
- Activity keeps each line for 400 days.

**Changing the website from WP Admin (owner, 23 Dec):** "on wordpress / WP admin, give directors/administrators functionalities to make changes on the website such as being able to change prices of packages on website etc". **Built 23 Dec** under WP Admin, Registrations, Settings, for directors only: the registration fee, each package's price, the late payment fee and the contact details the website shows. How it works and the rules: `site/README.md`, "What a director can change". Claude's choices, for the owner to confirm:
- A family already paying keeps the price they started on while they keep the same number of subjects. A change to more or fewer subjects is priced as packages are priced that day.
- A registration keeps the fee it was made at, paid or not. A package chosen but not paid for keeps the price it was chosen at.
- The year, the sale date, the subjects of each grade and what a package includes are not changeable there.
- Still to say: what else should be changeable from WP Admin (the request ends in "etc"). Candidates: the wording of Home's headline and steps, the common questions on Help, the days of grace and retry days, the tutor pay rates.

**Not built yet:** document banks; analytics beyond these counts (for example how many learners watch recordings, or which classes are joined most).

## 8. Live classes
- Currently **Microsoft Teams**. Do not move to Zoom unless benefits clearly outweigh the cost (many learners).

## 9. Class model notes
- IEB model: 15 learners × 2 groups for Grades 10 and 11.
