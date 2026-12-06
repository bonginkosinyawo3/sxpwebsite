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
4. Checkout: PayFast, **recurring monthly** subscription. Simple and quick.
5. Redirect to the learner dashboard with a first-time **guided tour** (pop-ups and arrows showing where things are).
6. The choices automatically enrol the learner in the matching classes, e.g. CAPS + Grade 11 + Maths and Life Sciences → "CAPS Grade 11 Mathematics" and "CAPS Grade 11 Life Sciences".
7. **One learner record (owner, 6 Dec).** The registration form creates the learner profile (status, learner and parent details, fee payment and proof). The plan form attaches to the same profile (matched by email, or pre-filled when logged in): plan, grade, subjects, class enrolments, subscription. A learner profile in the admin / Subject Advisor dashboards shows all of it in one place, plus billing history and later progress flags. Nothing is captured twice. **Learner and parent info go hand in hand:** the parent is stored on the learner's record (and the parent account links to the learner), so opening either one shows both, and a change to one side (new phone number, new email) is reflected for both.

## 2b. Parent and learner accounts (2026-12-05)
- Sign-in menu offers **Parent, Learner, Tutor** (like Teach Me 2).
- The plan form first asks: **are you the parent or the learner?**
- Whoever buys, **both** parent and learner get access. If a parent buys, the form captures the learner's name and email; the learner gets an email invitation to set a password. (If a learner buys, optionally add a parent email.)
- The buyer is the account holder.
- **Parent dashboard:** the learner dashboard's view of courses and lessons, plus **Payments** (plan, billing, invoices, change or cancel). Preferred: only the account-holding parent sees payments. Acceptable fallback: everyone on the account can see payments.

## 3. Learner dashboard
- Home: only the enrolled courses and a tab for upcoming live lessons. Not cluttered.
- Timetable tab (editable by admin).
- Sidebar or top bar for navigation (whichever looks better).
- Each course = one class (curriculum + grade + subject). Inside a course: a sidebar of topics (steps), with sub-steps and sections; easy to navigate. Content can embed videos, meeting links, resources.
- Upcoming classes easy to find and join. Better than the current Wix set-up.
- Full-screen option, big fonts, enough padding, consistent readable font.
- **Assessment:** assignment builder, test builder, quizzes (several types).
- **Exam room** for quarterly tests: learner's camera on while writing on paper; the question paper visible on screen at the same time; then scan and upload the script; await results.
- **Marking:** tutor views scripts, marks them, returns the marked script and mark. Option to return all at once or individually.
- **Progress tracking:** flag prolonged inactivity, missed live lessons, low engagement with the dashboard.

## 4. Tutor dashboard
- Application portal: apply → shortlisting → approved = full access (view counts). Step 2 of the application is the demo video submission, done inside the tutor dashboard (it is no longer a public page or menu item; owner, 5 Dec).
- **Applicant view (owner, 5 Dec):** until approved, a tutor sees a stripped-down dashboard modelled on the Entsika Foundation bursary dashboard (`assets/reference-sites/entsika-applicant-dashboard.webp`): a greeting ("Hey, Name"), a vertical **timeline of application stages** with date and time per stage (done stages ticked, next stage pending), and an **"Awaiting Your Action"** panel listing what the applicant must do next (or "You're all caught up"). Once the application is approved, the full tutor dashboard (everything below) unlocks.
- Proposed stages for the timeline (**TBD**, owner to confirm): Tutor profile created → Application submitted (step 1: details, subjects, Matric results) → Demo video submitted (step 2) → Demo video reviewed by a Subject Advisor → Interview / trial lesson → Tutor agreement signed → Application approved (dashboard unlocked). "Awaiting Your Action" items would be, for example, "Upload your demo video" or "Sign your tutor agreement".
- Tutoring aids / resources bank; how-to tutorials; recorded meetings; upcoming seminars and workshops.
- Collaborative space with Subject Advisors.
- Edit own module: details, links, classes (live lessons), resources.
- View ATP (annual teaching plan) and request amendments.
- **Submit hours and monthly task log + invoice.** Status: received → under review → rejected (with reason) → approved for processing. Reminders to submit hours. Pro-rata tasks. Upload proof for certain tasks (e.g. test papers).
- Current spreadsheet model (`assets/reference-docs/`): Session Log categories: Live lesson (per hour), Facilitated lesson (per session), Invigilation, Test paper set, Marking (tiered per exam: R125 base + R35 per extra learner, per the formula), Other approved task; evidence link and notes per row. Invoice auto-sums from the log; banking details; declaration.

## 5. Subject Advisor dashboard
- Same as tutor, plus creating ATPs.
- Task log categories: Session observation, Test paper set, Recruitment (demo video review), Marking, pre-approved additional work. Monthly base fee plus per-item rates.

## 6. Admin dashboard
- Access to everything except adding/removing courses and finance summaries/records. Limited high-end control. No analytics.
- Edits the timetable.

## 7. Director dashboard
- Global overview, document banks, finance overview, analytics.
- Hierarchy of access: Director > Admin > Tutors (learners below).

## 8. Live classes
- Currently **Microsoft Teams**. Do not move to Zoom unless benefits clearly outweigh the cost (many learners).

## 9. Class model notes
- IEB model: 15 learners × 2 groups for Grades 10 and 11.
