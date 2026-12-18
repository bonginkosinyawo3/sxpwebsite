# Site map and user flow

## Core flow (confirmed)
**Home → Register → Plans → Plan form and checkout → Learner dashboard → Classes**

Returning learners: **Home → Log in → Learner dashboard**.
Goal: as few steps and decisions as possible between landing and learning.

## Pages
| Page | Status | Purpose |
|---|---|---|
| Home | Confirmed | Similar to the current Wix home page: simple, intentional, one clear call to action (see plans / register). |
| Register | Confirmed | First asks "Have you registered with us yet?". Yes: email + proof of payment of the fee → Plans. No: short registration form (learner and parent details, T&Cs) → pay the fee online via Paystack or by EFT with proof upload → confirmation emailed → Plans. Mock: `mock/register.html`. Built on the live site's test copy on 10 Dec, with the fee paid through Paystack or by EFT (`site/README.md`, "The plugin"). |
| Plans | Confirmed | Compare plans at a glance; one "Select" button each, CAPS / IEB switch at the top, cards like the older Wix pricing page. Plan details live in `context/offer.md`. Mock: `mock/plans.html`. |
| Checkout | Confirmed | Plan form (curriculum comes from the chosen plan): parent or learner? → minimal details (parent and learner name and email, to link to the registration) → grade → subjects (limited by grade and plan size) → summary → Paystack. Mock: `mock/plan-form.html`, `mock/checkout.html`. Built on the live site's test copy on 10 Dec as Choose Subjects (`/choose-subjects/`) and Checkout (`/package-checkout/`; Tutor LMS keeps `/checkout/` for its own page), up to the payment button; the monthly payment itself is step 5 (`site/README.md`). **Nobody chooses a package without a registration (owner, 10 Dec):** the details step looks the email up and stops there, with a link to Register, when none is found (`site/README.md`, "How choosing a package goes"). |
| Learner dashboard | Confirmed | The learner's home after logging in. Mock: `mock/dashboard.html` (home), `mock/courses.html` (enrolled courses with View Course buttons), `mock/live.html` (upcoming live lessons for two weeks, each opening the class details), `mock/course.html` (immersive course page: topics rail replaces the sidebar, menu slides in on demand), `mock/timetable.html` (weekly timetable), `mock/announcements.html` (announcements from tutors, Subject Advisors and the ScienceXperts team, for the learner and the parent; the newest two also show on both home pages), `mock/assessment.html` (the page where a quiz or an assignment is done; a course step shows its preview and leads here), `mock/assessments.html` (every quiz and assignment, to do and submitted, with marks), `mock/resources.html` (past papers, worksheets, notes and guides per course), `mock/help.html` (common questions and how to reach us). The parent sees the last three too (9 Dec). On the live site since 10 Dec: the frame, Home, My Courses and the course page for a lesson, for a learner (`site/README.md`, "How the dashboard goes"); the other pages follow. |
| Team dashboards | Proposed | The tutor applicant, the tutor, the Subject Advisor, the administrator and the director. First mock on 17 Dec: `mock/tutor.html` (the application's stages, then the tutor's Home), `mock/class-plans.html`, `mock/team.html`, `mock/reviews.html` and `mock/review.html` (the demo video review and the final outcome). What they cover and what is still to design: `plan/requirements.md`, 4c. On the live site since 18 Dec: the applicant's page at `/dashboard/`, with the review and the outcome in WP Admin; and the team's Home there for an administrator, a tutor and a Subject Advisor, with links into Tutor LMS and WP Admin from the pages a learner sees (`site/README.md`, "How the team's portal goes"). Class Plans (`/class-plans/`), a tutor's Join On Teams and the eye that hides a step are on the live site since 18 Dec too. The mock's review pages are not yet: reviewing is done in WP Admin. |
| Member area | Confirmed | Everything a paying learner can use (components below). |
| About / Tutors | Proposed | Built in the theme on 10 Dec as About Us, from the current site's page (`site/README.md`): Our Story, Our Approach, the two directors and nine tutors, with the real photos. "Our Team" in the footer leads to its team part. |
| Log in / reset password | Proposed | Built in the theme on 10 Dec (`site/README.md`). Needed for returning learners. Log In in the header, menu drawer and footer opens it with the role preselected (Parent / Learner / Tutor); learner log in opens the dashboard; forgot password → reset link → check your email. Mock: `mock/login.html`. |
| Contact / FAQ | Proposed | Short; answers the questions that stop people from signing up. Contact Us was built on 10 Dec as its own page: WhatsApp, email, location and a three-box form that emails us (`site/README.md`). Wording and look are Claude's. No FAQ yet. |
| Terms, Privacy, Cancellation and Refund policy | Exist today | Moved from the current site on 10 Dec, word for word (`site/README.md`, "The legal text"). Four pages: the Cancellation Policy was missing from this list. |
| Join Our Team ("Become A Tutor" in the footer) | Exists today | Built in the theme on 10 Dec from the owner's PDFs of the current pages (`assets/reference-docs/join-our-team-2026.md`): the open positions under a CAPS and IEB switch, a page per position, and a five-part application form that saves the application for staff with the applicant's three files locked away (`site/README.md`, "How a tutor application goes"). No mock; the look is Claude's. The application timeline and demo video that follow an application come with the tutor dashboard (`plan/requirements.md`, section 4). |

## Member area components (proposed: owner to confirm which apply)
- **Dashboard home:** welcome, next live class with a *Join* button, progress at a glance, announcements.
- **Announcements (owner, 9 Dec):** a section on the home page and a full page. Tutors, Subject Advisors and admin post them; learners, parents and tutors read them. Rules and open questions: `plan/requirements.md`, 3b.
- **My timetable:** upcoming live classes (Microsoft Teams links), recordings afterwards. The timetable is set by the admin team; learners only see it. Tapping a class opens its details, posted by the tutor: topic, what the class covers, what to prepare, materials, and the Join button (active from the lesson's joining time, 15 to 20 minutes before the start in the 2027 draft). The timetable page lists every subject in the grade; only the learner's own open. Mock: `mock/timetable.html`.
- **My courses:** lessons, notes and videos, with progress tracking.
- **Assignments and quizzes:** submit work, see marks and tutor feedback. In the mock since 9 Dec as the Assessments page (`plan/requirements.md`, 3d). On the live site since 17 Dec: the list, and our own page for doing one (`site/README.md`, "How the dashboard goes").
- **Resource library:** worksheets, past papers, downloads. In the mock since 9 Dec as the Resources page (`plan/requirements.md`, 3d).
- **Progress reports:** per subject; optionally a parent view.
- **Messages / Q&A** with tutors.
- **Book a 1-on-1 session** (if offered).
- **Certificates** (if relevant).
- **Account and billing:** profile, current plan, upgrade / change / cancel, invoices, payment method.
- **Reminders:** email (optionally WhatsApp) before each class.

## Current site → new site
| Current page | New site |
|---|---|
| Home | Home (same flow, sharper message) |
| 2027 Packages (embedded widget) | Plans |
| Register (`/have-you-registered-yet`) + cart | Checkout |
| Log In (Wix Members) | Log in → Learner dashboard |
| Groups (Wix Groups) | Member area: community / Q&A |
| About Us | About / Tutors |
| Terms, Privacy, Refund, Become a Tutor | Same, in the footer |

## Role dashboards (see `plan/requirements.md` for detail)
Learner · **Parent** (learner view + payments) · Tutor · Subject Advisor · Admin · Director.
Sign-in menu: Parent / Learner / Tutor.

## Suggested build phases (proposed)
1. **Mock** (static, clickable): Home, Plans, Plan form + Checkout, Learner dashboard home, one course page. Desktop and phone.
2. **Launch set:** public site + registration + plans + Paystack + learner dashboard with courses and live-lesson links.
3. **Assessment:** quizzes, assignments, marking and returns; progress flags.
4. **Staff:** tutor and SA dashboards, task logs and invoices, ATPs.
5. **Exam room** and **Director analytics**.

## Open flow questions
- Today learners pay twice: a registration fee now, then a package from 15 Dec. Should the new checkout combine them (choose plan → pay registration plus first month in one go)?
- Does a parent check out on behalf of a learner? If so, the form captures both.
