# Site map and user flow

## Core flow (confirmed)
**Home → Plans → Checkout → Learner dashboard → Classes**

Returning learners: **Home → Log in → Learner dashboard**.
Goal: as few steps and decisions as possible between landing and learning.

## Pages
| Page | Status | Purpose |
|---|---|---|
| Home | Confirmed | Similar to the current Wix home page: simple, intentional, one clear call to action (see plans / register). |
| Plans | Confirmed | Compare plans at a glance; one "Choose plan" button each. Plan details live in `context/offer.md`. |
| Checkout | Confirmed | Plan form: parent or learner? → curriculum → grade → subjects (limited by grade) → learner details (and parent details) → pay. |
| Learner dashboard | Confirmed | The learner's home after logging in. |
| Member area | Confirmed | Everything a paying learner can use (components below). |
| About / Tutors | Proposed | Exists today with strong trust content (founders, 13+ tutor bios). Keep it, with real photos. |
| Log in / reset password | Proposed | Needed for returning learners. |
| Contact / FAQ | Proposed | Short; answers the questions that stop people from signing up. |
| Terms, Privacy, Refund policy | Exist today | Move from the current site. |
| Become a Tutor | Exists today | Footer link. |

## Member area components (proposed: owner to confirm which apply)
- **Dashboard home:** welcome, next live class with a *Join* button, progress at a glance, announcements.
- **My timetable:** upcoming live classes (Zoom / Google Meet links), recordings afterwards.
- **My courses:** lessons, notes and videos, with progress tracking.
- **Assignments and quizzes:** submit work, see marks and tutor feedback.
- **Resource library:** worksheets, past papers, downloads.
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
2. **Launch set:** public site + registration + plans + PayFast + learner dashboard with courses and live-lesson links.
3. **Assessment:** quizzes, assignments, marking and returns; progress flags.
4. **Staff:** tutor and SA dashboards, task logs and invoices, ATPs.
5. **Exam room** and **Director analytics**.

## Open flow questions
- Today learners pay twice: a registration fee now, then a package from 15 Dec. Should the new checkout combine them (choose plan → pay registration plus first month in one go)?
- Does a parent check out on behalf of a learner? If so, the form captures both.
