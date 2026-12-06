# Project status

Last updated: 2026-12-06. Facts live in the linked files; this page tracks progress.

## What we know
- Goal and core flow: Home → Plans → Checkout → Dashboard → Classes (`plan/site-map.md`).
- Business: South Africa, Cape Town; founded 2023 by UCT medical students who were provincial top achievers (`context/story.md`, `context/business.md`).
- Learners: Grades 10–12, CAPS and IEB (`context/audience.md`).
- Registration fee and 2027 group packages with CAPS prices (`context/offer.md`).
- Logo: vector file saved, exact colours extracted (`context/brand.md`, `assets/`).
- Current-site accents measured and sorted into keep / glow only / retire (`context/brand.md`).
- Inspiration sites reviewed: Zoom, Fourthwall, MKBHD (`context/references.md`).
- Current site reviewed: what to keep and what to fix (`context/references.md`).
- Working method from the video (`context/working-method.md`).

## Decided by the owner (2026-12-05)
- Keep indigo and bright blue; website colours lead over logo accents (`context/brand.md`).
- Live classes stay on Microsoft Teams.
- Payments: PayFast, recurring monthly (owner setting up the account).
- Full requirements captured in `plan/requirements.md`; class catalogue in `context/offer.md`.
- Parent/learner/tutor sign-in; parent dashboard with payments (`plan/requirements.md` 2b).
- Older Wix version received as screenshots: the home-page reference (`context/references.md`).

## Live site re-read 2026-12-05
- Join button now "Start now"; cards say "Cancel Anytime"; packages widget shows no prices; register page simplified to "Fill in Registration form"; Nkanyiso Dlamini removed from About.

## Waiting on owner feedback
- Tutor application timeline: confirm the stages (proposed list in `plan/requirements.md`, section 4).
- IEB prices: the plans page shows 1 subject at R500 (as on the home page) and "price to be confirmed" for 2 and 3 subjects. Confirm all three.
- EFT bank details for the registration fee (bank, account number) are shown as TBD on the payment step.
- Registration form: are learner cellphone and parent details enough, or should it also ask school name or how they heard about us?
- Footer and menu: Instagram link (YouTube and TikTok are known, see `context/business.md`). Keep a contact form on a Contact Us page, or bring it back to the footer?
- Build phases in `plan/site-map.md`.
- Palette v2 will be shown inside the home-page mock.

## What we still need from the owner
**Next:**
1. **Launch timing:** packages go on sale 15 Dec 2026. Keep Wix for that launch and switch afterwards, or aim to launch the new site by a set date?
2. Which figures are current: group from R250 or R300; is 1-on-1 offered in 2027? (`context/offer.md`; registration fee confirmed at R125 for everyone)
3. Your vision notes from earlier prompts (rough notes or a ramble are fine).
4. Confirm or correct the facts on the current site: IEB prices; 1-on-1 tutoring and its price; weekends vs throughout the week; subjects offered per curriculum; which phone number is WhatsApp.

**Soon:**
5. Class tool used today (Zoom, Google Meet, other).
6. Who checks out: learner, parent, or both?
7. Combine the registration fee and first month into one checkout? (`plan/site-map.md`)
8. Domain: where it is registered.
9. Rough budget for software and hosting; who updates content day to day.
10. Existing members, recordings and resources to move over (how many learners, roughly).
11. Real photos of tutors and classes; any results or testimonials.

**Later:**
12. Tone of voice: confirm the proposed direction (`context/tone-of-voice.md`).

## Decisions pending
- Software stack: WordPress + Tutor LMS Pro recommended; payments via PayFast or Paystack (`plan/tech-stack.md`). Paystack recurring billing checked against the official docs on 6 Dec: it works, both through WooCommerce Subscriptions and through Tutor LMS's own checkout (details in `plan/tech-stack.md`).
- Long-term home for the project: a private GitHub repository. Connect GitHub and create an empty repo, so nothing is lost between sessions or devices.

## Mock progress
- Home page mock (`mock/index.html`) published as a private artifact page; hero and header now match the Wix site closely (owner feedback rounds 1–8 applied, 5 Dec).
- Teach Me 2 patterns added to the home page (5 Dec): "Subjects we offer" grade cards, closing "Secure your spot" band, and a link-column footer (contact form removed from the footer; see `context/references.md`).
- Phone layout compacted (5 Dec): benefits and steps as rows, package cards side by side, compact subject cards, tighter spacing. The home page is about 7.5 phone screens long instead of 13.
- Menu drawer added (5 Dec): same items as the current site; on phones it is full screen with Log In (Parent / Learner / Tutor) and Register pinned at the bottom, after the Fourthwall app menu.
- Registration flow built (5 Dec): "Have you registered with us yet?" → Yes: email + proof of payment → packages; No: short registration form → pay the fee online (PayFast) or by EFT with proof upload → confirmation (proof emailed) → packages. Pages: `mock/register.html`.
- Plans page built in the style of the older Wix pricing cards, with a CAPS / IEB switch (`mock/plans.html`); plan form (parent or learner → details → grade → subjects limited by the plan size and the class catalogue → summary) in `mock/plan-form.html`; PayFast checkout mock in `mock/checkout.html`.
- Pages are assembled from shared header/footer partials: edit `mock/templates/` and `mock/partials/`, then run `python3 mock/build.py`. Figures used by the flow live in `mock/data.js` (mirror of `context/offer.md`).
- Log in page built (6 Dec): reached from every Log In button with the role preselected; learner log in opens the dashboard; forgot-password and check-your-email steps (`mock/login.html`). Parent and tutor dashboards are still to come.
- Learner dashboard mock built (6 Dec): home with next live lesson, My courses and this week's live lessons (`mock/dashboard.html`); a My Courses page listing enrolled courses with View Course buttons (`mock/courses.html`); an Upcoming Live Lessons page grouped by day (`mock/live.html`); an immersive course page where the dashboard sidebar steps aside for a topics rail with a My Courses link and a menu button that slides the dashboard menu in on demand (`mock/course.html`); a weekly timetable where each class opens the tutor's class plan with a Join button (`mock/timetable.html`); and a two-step first-visit tour. Desktop and phone. Sample data in `mock/data.js`.

## Next steps (proposed)
1. Owner approves the home page mock (or sends the next round of tweaks).
2. Then Plans, Checkout and Dashboard prototypes, one at a time, with feedback rounds.
3. Stack chosen → set up WordPress + LMS → turn the approved prototype into the real theme.
