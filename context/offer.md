# Offer: plans, pricing, services

Single source of truth for plans and prices. Every page pulls from here; never copy prices elsewhere.

**From 23 Dec 2026 a director can change the registration fee, each package's price and the late payment fee on the live site** (WP Admin, Registrations, Settings; `site/README.md`, "What a director can change"). The figures below are the ones the site starts from. When a director changes one on the site, change it here too, so that this file still says what families pay.
Source: the live Wix site, read 2026-12-04. Owner to confirm anything marked TBD.

## Curricula and grades
- CAPS and IEB, Grades 10–12.

## 2027 registration (open now)
- Once-off fee: **R125** for every learner, new or returning (confirmed 2026-12-06; the R75 returning rate is gone).
- Payment: online, or by EFT.
- Steps on the current site: 1) Register and pay the fee → 2) Choose a package (from 15 Dec 2026) → 3) Get access and start learning. Button: "Start now" (changed 2026-12-05 from "Secure your spot / Spots are limited"). On the new site the owner shortened these on 2026-12-07: step 1 is titled "Register" and the button says "Start".
- Register page now says "2027 Registrations Now Open: Fill in Registration form", with a link to view packages first (the "Pay online / Pay by EFT" choice is gone).

## 2027 group packages (on sale from 15 Dec 2026; not purchasable yet)
Each class is 1h30, running through the week. (Open point, 8 Dec: the draft 2027 timetable has lessons of different lengths and 2 lessons a week for Economics and Geography, see `assets/reference-docs/timetable-drafts-2027.md`.) Every package includes termly assessments with personalised feedback and access to recorded video lessons.

**From 15 Dec 2026 the line "Packages go on sale on 15 Dec 2026" disappears from the pages**, because the packages can then be bought (owner, 10 Dec 2026). It goes on the day itself, by the date in South Africa. On 2027 Packages the words after it, "Cancel anytime.", stay (Claude's reading; the owner to say if they should go too). Not yet asked: whether the two Home sentences that end "from 15 Dec 2026" lose those words on the same day.

Card wording (owner's new version, 2026-12-06), three lines per package, scaled by subject count:
"Get 12x Online Tutoring Lessons Every Month" / "12 Live lessons (3 per week)" / "Includes additional access to Recorded Video Lessons".

| Package | CAPS / month | IEB / month | Live lessons |
|---|---|---|---|
| 1 subject | R300 | R500 (the home page card, "IEB from R500") | 3 a week, 12 a month (4h30 a week) |
| 2 subjects | R500 | R900 (owner, 10 Dec 2026) | 6 a week, 24 a month (9h a week) |
| 3 subjects | R700 | R1250 (owner, 10 Dec 2026) | 9 a week, 36 a month (13h30 a week) |
| 4 subjects | R850 | not listed for IEB | 12 a week, 48 a month (18h a week) |

The home page cards: CAPS from R300 per month, IEB from R500 per month, both now labelled **"Cancel Anytime"** (changed 2026-12-05 from "Available from 15 Dec").
- The packages widget currently shows **no prices at all** on either tab (the CAPS prices R300–R850 were visible on 2026-12-04).

## 2027 class catalogue (from the owner's sketch, `assets/sketches/01-classes-2027-tree.jpg`)
Each class = curriculum + grade + subject. The plan form only offers the subjects that exist for the chosen grade.

| Curriculum | Grade | Subjects |
|---|---|---|
| CAPS | 12 | Mathematics, Physical Sciences, Life Sciences, Geography, Accounting, Economics |
| CAPS | 11 | Mathematics, Physical Sciences, Life Sciences, Geography, Accounting |
| CAPS | 10 | Mathematics, Physical Sciences, Life Sciences, Accounting |
| IEB | 12 | Mathematics, Physical Sciences, Life Sciences (owner, 17 Dec 2026: "we do not have accounting for gr 12 IEB, instead we have life sciences"; the previous website listed Accounting with Life Sciences crossed out) |
| IEB | 11 | Mathematics, Physical Sciences |
| IEB | 10 | Mathematics, Physical Sciences |

**Open point (noticed by Claude, 26 Dec 2026; TBD):** the owner's 25 class programme pictures for 2027 (`assets/programme-pictures/2027/`) include three classes this table does not list: **CAPS Grade 10 Geography, CAPS Grade 11 Economics and IEB Grade 11 Life Sciences**. The site still offers the 22 classes above; the owner has been asked whether the three are offered in 2027. Their banners are already drawn, so adding them needs only the catalogue, the plan form and the courses.

A package fits a grade only when the grade has at least as many subjects as the package holds. So the IEB 3 subjects package fits Grade 12 only: IEB Grades 10 and 11 have 2 subjects (noticed by Claude on 10 Dec 2026). The plan form switches those two grade buttons off for that package and says why; the wording is **Proposed** (`STATUS.md`).

Payment: **Paystack**, recurring monthly by card (owner, 9 Dec 2026: the Paystack account is set up and the site starts with it; the choice before was PayFast). How it connects: `plan/tech-stack.md`.

## Members-only extras
- Recorded sessions to watch any time; e-resources and textbooks.
- Community groups (currently Wix Groups) for questions and announcements.

## Older site version (29 Nov 2026) showed different figures: TBD which are current
- Registration fee R100 (non-refundable) vs R125 now.
- "Group Sessions from R250 per month, cancel anytime" vs CAPS from R300 now.
- "1-on-1 Private Sessions from R300 per session: currently not available."

## TBD
- Whether IEB has a 4-subject package (IEB prices for 2 and 3 subjects were confirmed on 10 Dec 2026).
- **1-on-1 private tutoring:** mentioned on the About page, but no package or price is listed.
- **Subjects offered** per curriculum. Tutor bios mention Mathematics, Physical Sciences, Life Sciences, Accounting, Business Studies, Geography and English FAL.
- Discounts, sibling pricing, trial class.
- Should the new checkout take the registration fee and the first month in one payment?
