# Project status

Last updated: 2026-12-10. Facts live in the linked files; this page tracks progress.

## What we know
- Goal and core flow: Home → Register → Packages → Plan form → Checkout → Learner dashboard → Classes (`plan/site-map.md`).
- Business: South Africa, Cape Town; founded 2023 by UCT medical students who were provincial top achievers (`context/story.md`, `context/business.md`).
- Learners: Grades 10–12, CAPS and IEB (`context/audience.md`).
- Cloud sessions for this repo run in their own environment, named `sxpwebsite` (created 8 Dec with the owner's approval). It can reach the live Wix site, Google Forms and, since 9 Dec, the WordPress.com and Tutor LMS help sites (wordpress.com, developer.wordpress.com, tutorlms.com, docs.themeum.com); other outside hosts need a new approval.
- Registration fee and 2027 group packages with CAPS prices (`context/offer.md`).
- Logo: vector file saved, exact colours extracted (`context/brand.md`, `assets/`).
- Current-site accents measured and sorted into keep / glow only / retire (`context/brand.md`).
- Inspiration sites reviewed: Zoom, Fourthwall, MKBHD (`context/references.md`).
- Current site reviewed: what to keep and what to fix (`context/references.md`).
- Working method from the video, plus how the owner gives feedback (`context/working-method.md`).
- **Owner preferences consolidated on 7 Dec** from every instruction so far: wording in `context/tone-of-voice.md`, look and feel in `context/design-style.md`, colour and type values in `context/brand.md`. A short always-on version sits in `CLAUDE.md`.

## Decided by the owner (2026-12-05)
- Keep indigo and bright blue; website colours lead over logo accents (`context/brand.md`).
- Live classes stay on Microsoft Teams.
- Payments: PayFast, recurring monthly (owner setting up the account). Changed to Paystack on 9 Dec.
- Full requirements captured in `plan/requirements.md`; class catalogue in `context/offer.md`.
- Parent/learner/tutor sign-in; parent dashboard with payments (`plan/requirements.md` 2b).
- Older Wix version received as screenshots: the home-page reference (`context/references.md`).

## Decided by the owner (2026-12-06)
- One registration fee for everyone; no new or returning option (`context/offer.md`).
- Arial type (the dashboard changed to Atkinson Hyperlegible on 9 Dec); dashboard buttons in the main blue; blue ticks for done states (`context/brand.md`).
- No small labels above headings and no middle dots; headings, labels and buttons capitalised (`context/design-style.md`, `context/tone-of-voice.md`).
- Joining a live lesson starts 15 minutes before it begins; Join stays disabled until then.
- The course page is immersive: the topics rail replaces the dashboard sidebar (`context/design-style.md`).
- Paystack is being considered beside PayFast; both can take recurring payments (`plan/tech-stack.md`).

## Decided by the owner (2026-12-08)
- Demo video review moves into the dashboards: the Subject Advisor for the subject is notified when a shortlisted applicant submits a demo video, gets a task with a 5 day deadline, and reviews on a page that shows the video beside ratings and comments. Admin and the directors are notified when the review is complete and make the final outcome. This replaces forwarding videos from Wix and the separate Google Form (`plan/requirements.md`, 4b).
- The demo video is the final stage of tutor selection, submitted by shortlisted applicants only.
- Parent dashboard: a Subscription page to manage the subscription, retry payments that failed or are pending, cancel, and update the package (number of subjects, or swap a subject). The courses and dashboards must follow the change. The learner gets the payments section too, but only behind the profile picture, inside user settings with edit profile. Keep it polished, spacious, clean and light (`plan/requirements.md`, 2b).
- Package change: when a subject is added, the extra amount is paid once at that time, and the subscription carries on billing on its existing date at the new package price.
- Only the parent can cancel, especially when the parent is the account holder.
- Demo videos: one video per subject; the applicant sees only the final outcome; outcomes are Approved, Not Approved and Resubmit Video. On name or applicant ID the owner said "its okay" (read as: the SA may see the name; to confirm).
- Payment Method card gets the ability to edit the payment method (asked on the learner's view, so both parent and learner have it).
- Account Settings: Profile shows the details with an "Edit Personal Details" button, the password has the same setup, and a "Back to Dashboard" text link sits at the top.
- Timetable: the full timetable is an actual table like the 2026 "Group Sessions Timetable" document, with a button to download it as a PDF. It lists all subjects in the grade so learners know each other's schedules (8 Dec). Facilitated sessions do not continue in 2027 (8 Dec).
- 2027 timetables are drafts, not final: CAPS Grade 12 and IEB Grade 12 received on 8 Dec, nothing yet for Grade 11 or 10 (`assets/reference-docs/timetable-drafts-2027.md`).

## Decided by the owner (2026-12-09)
- Payments start with Paystack: "we have paystack set up so we'll start with it". The choice before was PayFast. On Paystack in South Africa, monthly payments are by card only; instant EFT and Capitec Pay are once-off only (`plan/tech-stack.md`, "Connecting Paystack").
- The file viewer is accepted ("I accept the viewer"): PDF, Word, PowerPoint and Excel files open inside the dashboard, and an Excel table can be typed in (`plan/requirements.md`, section 3).
- The log in page changes to Atkinson Hyperlegible too. The public pages stay in Arial.
- The timetable is static: its rows no longer open the class details. That stays on the Live Lessons page and the Class Details buttons.
- Dashboard font: Atkinson Hyperlegible ("Atkinson is what i'll go with"), chosen from picture samples of seven fonts. Applied to every dashboard page (`context/brand.md`).
- In the viewer, two fingers zoom the file and one finger moves around it, without shifting the whole page. Built on 9 Dec, and the owner confirmed the same day that it works well on the iPhone.

- Subject colours: Mathematics blue, Physical Sciences purple, Life Sciences green, Accounting red, Geography brownish yellow or gold, Economics pink. Applied to every subject square in the dashboard mock; the exact shades are Proposed (`context/brand.md`).
- Announcements: tutors, Subject Advisors and admin must be able to release announcements to learners and parents, and Subject Advisors to tutors. The dashboard gets an Announcements section on the home page and a full page, tidy and never overwhelming (`plan/requirements.md`, 3b). The reading side is in the mock for the learner and the parent; posting comes with the tutor, Subject Advisor and admin dashboards.
- Announcements, after the first version: the home page shows the latest two in full; no read or unread marks anywhere; only the number of unread ones beside Announcements in the sidebar.
- The heading "Upcoming Live Lessons" sits above the next live lesson box on the home page.
- The line under a live lesson reads "Start joining from 19:30, in 3 days" (it was "Join starts at 19:30").
- Course page on phones: the topics card and the lesson content card have a flatter shadow (`context/design-style.md`, Shadows).
- Profile picture: people can add, change and remove their profile picture under Account Settings, shown in a card like Personal Details (`plan/requirements.md`, section 2b).
- Text in a file opened in the dashboard can be selected and copied (owner, 9 Dec). PDFs could not before; they can now.
- The learner's and the parent's dashboards get an Assessments page and a Resources page, and are to be completed (owner, 9 Dec). How the pages are arranged is Claude's proposal (`plan/requirements.md`, 3d).
- A tutor can hide or unhide a step in a course with an eye icon, in the topic list and in the corner of the step's page (`plan/requirements.md`, 3c).
- Course steps: a tutor can make a step in the topic list a page with text and a recording, plain text, a recording with text under it and files, a file shown on the page, or a quiz or assignment preview that leads to the quiz or assignment page (`plan/requirements.md`, 3c). The learner's and parent's side is in the mock; the tutor's side comes with the tutor dashboard.

## Live site re-read 2026-12-05
- Join button now "Start now"; cards say "Cancel Anytime"; packages widget shows no prices; register page simplified to "Fill in Registration form"; Nkanyiso Dlamini removed from About.

## Waiting on owner feedback
- Tutor application timeline: confirm the stages (working list in `plan/requirements.md`, section 4).
- Demo video review: the owner's Google Form has been read and copied (`assets/reference-docs/demo-video-assessment-form.md`). Four of the eight questions are answered; four remain at the end of `plan/requirements.md`, 4b (calendar or working days, a subject with more than one SA, reassigning a late review, video size and links).
- Sale date wording (10 Dec): the "Packages go on sale on 15 Dec 2026" line goes on that day. Two questions: should "Cancel anytime." under the package cards go with it, and should the two Home sentences that end "from 15 Dec 2026" lose those words on the same day (`context/offer.md`).
- Legal pages (10 Dec), found while moving the text (`context/business.md`): which email address to publish for the safeguarding contact in Terms, section 7 (the previous website gives a personal address; the new page shows "[email address to be confirmed]" until the owner says); every policy still gives the old WhatsApp number 067 248 6493; Terms, section 18, gives the old website address; Terms makes an "AI in Learning and Teaching Policy" part of the agreement and no such page exists.
- About Us (10 Dec): is the photo above Thabiso Masuku's name his (the file is named after Ndumiso), and what are his own words (they are the same as Kamogelo Mokale's); real photos for Yurisha Govender, Arthur Lukhozi and Ndumiso Mtambo; and whether Our Story should still say "We currently tutor on weekends" and offer 1-on-1 private tutoring (`context/story.md`).
- Register and Contact Us on the test copy (10 Dec): for the owner to try. The owner types three things under WP Admin, Registrations, Settings: the banking details for an EFT (the fee step shows "TBD" until then), the address that hears about new registrations, and the Paystack **Test** key (Pay Online stays switched off until a key is saved). What to try and what is unproven: `site/README.md`, "What this does not prove".
- Register, questions (10 Dec): may learner and parent give the same email address (allowed now); should someone who paid by EFT wait for staff to confirm before buying a package (not now); is the wording of the new lines and emails right (`context/tone-of-voice.md`).
- Contact Us (10 Dec): built as its own page with WhatsApp, email, location and a short form. Wording and look are Claude's. It shows sciencexpertstutoring@gmail.com and "Observatory, Cape Town" from the previous website: still right?
- Join Our Team: not built. Its wording was not copied before the previous website began refusing automated reads (10 Dec). Needed from the owner: the page's text, or a screenshot of it.
- The monthly package payment (10 Dec): the registration fee is now taken by our own small Paystack connection. After one test payment works, decide whether packages go the same way or through Tutor LMS's checkout (`plan/tech-stack.md`, "The registration fee").
- Registration form: are learner cellphone and parent details enough, or should it also ask school name or how they heard about us?
- Footer and menu: Instagram link (YouTube and TikTok are known, see `context/business.md`). The contact form now sits on the Contact Us page (10 Dec, Proposed); say if it should come back to the footer.
- Build phases in `plan/site-map.md`.
- Bottom bar on phones: five designs (A floating with a soft highlight, B frosted glass with a marker line, C icons only with the open tab named, D floating deep blue, E flat with a blue icon tile) are in the mock behind a temporary "Bar Design" chooser. Owner to pick one; then remove the chooser and the unused designs.
- Parent dashboard and subscriptions: two of the first questions are answered (once-off for an added subject; only the parent cancels) and built into the mock. Five remain: full difference or part-month, when a removed subject stops, whether the learner may swap subjects or retry a failed payment, access after a failed payment, and when swaps are allowed (`plan/requirements.md`, 2b).
- Timetable: the final 2027 timetables for every grade (the mock borrows the CAPS Grade 12 draft for its Grade 11 learner). Four questions on the drafts: Saturday 16:45 Accounting or Life Sciences; show the starting time or the joining time; Economics and Geography at 2 lessons of 2 hours against the package's 3 lessons of 1h30; and A, B, SDL and Life Sciences on the IEB board (`plan/requirements.md`, section 3).
- File viewer (asked 9 Dec, "Lets see and i'll accept or decline what you come up with"): the mock opens PDF, Word, PowerPoint and Excel files inside the dashboard, and lets a learner type in an Excel table. Accepted on 9 Dec. Still open: which files learners should type in, whether the tutor should see what they typed, and which Google Forms should sit inside the dashboard (`plan/requirements.md`, section 3; how to build it: `plan/tech-stack.md`).
- Announcements: the owner changed the first version on 9 Dec (latest two in full, no read marks). Still open: seven questions (email or WhatsApp copies, replies or one-way, tutor announcements to parents by default, Subject Advisors posting straight to learners, admin approval of tutor announcements, when old ones drop off, and whether an Important one should stay on the home page). The table of who can post to whom is Proposed (`plan/requirements.md`, 3b).
- Home page headings: "Upcoming Live Lessons" now sits at the top and "Live Lessons This Week" at the bottom. Raised with the owner on 9 Dec in case one should be renamed or the two joined.
- Subject colours (9 Dec): the owner chose the colours; the exact shades are Claude's and waiting for a yes or a change (`context/brand.md`).
- Assessments, Resources and Help (9 Dec): built for the learner and the parent, with a More tab on phones. Five questions: the three Resources groups and who adds the files; whether the parent needs Resources; a term mark or average on Assessments; the Help questions and an answer time; whether More is the right way to reach these pages on a phone (`plan/requirements.md`, 3d). Not built, waiting for a yes: progress reports, messages to a tutor, the exam room, one-on-one booking, certificates.
- Profile picture (9 Dec): built. Two questions: who else sees a learner's picture, and whether people should be able to move and zoom the picture before saving (`plan/requirements.md`, 2b).
- Hiding a step (9 Dec): built as the tutor's view of the course page. Two questions: does a completed step still count once it is hidden, and should a whole topic be hideable (`plan/requirements.md`, 3c).
- Course steps (9 Dec): the five kinds are in the mock for the owner to look at. Five questions are open (quiz time limit and attempts, late assignments, when a file step counts as done, "lessons" or "steps" in the count, what the parent may open), and the tutor's Add Step screen is Proposed (`plan/requirements.md`, 3c). The quiz and assignment page is a simple first version.
- Lesson text: the darker text colour offered on 8 Dec was applied on 9 Dec with the step kinds, because a step can now be a full page of reading. Lines are kept to about 62 characters, so the 700px column offered then is no longer needed. Say if the lighter grey should come back.
- Fonts: the public pages are in Arial and the timetable PDF in Helvetica. The owner changed only the log in page when asked (9 Dec), so these stay unless the owner says otherwise.
- Capital letters on small joining words: the public forms write "Proceed to Payment"; the dashboard writes "Join On Teams". Which is the standard? (`context/tone-of-voice.md`)
- Button colour: the dashboard now uses the darker main blue; the public pages still use the bright blue. Should they match?
- Dashboard wording proposed by Claude and not yet commented on, such as "Working through Analytical geometry" (`context/tone-of-voice.md`).

## What we still need from the owner
**Next:**
1. **Launch timing:** packages go on sale 15 Dec 2026. Keep Wix for that launch and switch afterwards, or aim to launch the new site by a set date?
2. Which figures are current: group from R250 or R300; is 1-on-1 offered in 2027? (`context/offer.md`; registration fee confirmed at R125 for everyone)
3. Confirm or correct the facts on the current site: whether IEB has a 4-subject package; 1-on-1 tutoring and its price; weekends vs throughout the week; subjects offered per curriculum; which phone number is WhatsApp.

**Soon:**
4. Combine the registration fee and first month into one checkout? (`plan/site-map.md`)
5. Domain: the owner bought sciencexperts.co.za at Domains.co.za and connected it to WordPress.com (Business plan, which allows plugins) on 9 Dec. Still to hear: what happens to sciencexpertstutoring.com; where that older domain is registered.
6. Rough budget for software and hosting; who updates content day to day.
7. Existing members, recordings and resources to move over (how many learners, roughly).
8. Real photos of tutors and classes; any results or testimonials.


## Decisions pending
- **Software stack decided (owner, 9 Dec): WordPress.com Business + Tutor LMS Pro (Individual, annual), on the domain sciencexperts.co.za.** Payment provider decided the same day: Paystack (`plan/tech-stack.md`). Changing a package takes more of our own code on Paystack than it would on PayFast; the owner's once-off rule is still buildable.
- The project lives in the GitHub repository `bonginkosinyawo3/sxpwebsite`, which is currently **public**. The earlier plan was a private repository. Switch it to private in the repository's GitHub settings if these notes and the mock should not be visible to others.

## Live site progress
The seven steps are in `plan/tech-stack.md`, "Moving to the live site".
- Step 1, done on 9 Dec: Tutor LMS Pro is installed and its licence is activated (owner). The first try showed "Invalid domain for the given license"; the owner then got it activated. What fixed it was not said.
- Step 2, Claude's half done on 9 Dec: a starter theme and a starter plugin are in `site/wp-content/`, with the file that sends them to WordPress.com (`site/README.md`). The theme is one holding page for now. GitHub's half was tested the same day: each push builds the bundle with the four files and nothing else. WordPress.com's half is tested by the first deployment.
- Step 2, done on 9 Dec: the owner created the staging site, connected the repository to it under Deployments and ran the first deployment. The ScienceXperts theme showed in the staging site's theme list ("its there").
- Step 3, started on 9 Dec: **Home is built in the theme** (`site/wp-content/themes/sciencexperts/front-page.php`), with the header, the menu drawer, the footer, a plain page and "Page Not Found". It matches the mock at five screen sizes in Claude's check, which uses a stand-in for WordPress (`site/README.md`, "Checks before a push"). The owner switched the theme on, on the staging site, on 10 Dec: "I ACTIVATED IT and its showing, lets continue". So the theme runs inside real WordPress.
- Step 3, 10 Dec: **2027 Packages is built** (`page-packages.php`, at `/packages/`), with the CAPS and IEB switch. The theme adds the page to the site's Pages list by itself. The Select buttons point at `/choose-subjects/`, which is not built yet. The owner gave the IEB prices for 2 and 3 subjects on 10 Dec (`context/offer.md`); they are on the cards in the theme and in the mock. The help line and the sale-date note under the cards sat left of centre on a laptop; they are centred now, in the mock and the theme. The line "Packages go on sale on 15 Dec 2026" disappears from 15 Dec, as the owner asked on 10 Dec; "Cancel anytime." stays. The WhatsApp number under "Not sure what to choose?" is highlighted, on Home and on 2027 Packages (owner, 10 Dec; `context/design-style.md`). On the package cards "Per month" now sits under the price in bold (owner, 10 Dec). The owner saw the page on the staging site on 10 Dec: "I see the packages you can continue with login and other pages you can do". So a page the theme adds by itself works in real WordPress.
- Step 3, 10 Dec: **Log In is built** (`page-log-in.php` and `inc/login.php`, at `/log-in/`): a real log in and "Forgot Password?" behind the mock's design. One log in serves parents, learners and tutors; the switch sets the title and the account decides where the person lands. Two sentences differ from the first mock, and the mock now matches: the reset link lasts 24 hours (WordPress's rule, it said 30 minutes), and "Check Your Email" starts "If … has an account with us", so the form cannot be used to find out who is registered. Not ours yet: the "set a new password" screen and the emails (`site/README.md`, "To settle"). **Next for the owner:** try Log In on the staging site: the look, a wrong password, and Forgot Password? with their own email.
- Step 3, 10 Dec: **About Us and the four legal pages are built** (Terms & Conditions, Privacy Policy, Cancellation Policy, Refund Policy), straight from the previous website's pages, which Claude could read. There is no mock of these; the look is Claude's and waits for the owner's eye (`context/design-style.md`). The legal text was carried over by a script and checked word for word; the few things left out, repaired or held back are listed in `site/README.md`, "The legal text". About Us keeps its words; the team shows the eight real photos from the previous website. "Our Team" in the footer leads to the team part of About Us, and the footer now lists the Cancellation Policy too (it was in the phone menu already). Not built, waiting for the owner: Contact Us and Join Our Team.
- Step 3, 10 Dec: **Register and Contact Us are built**, after the owner's "Continue and do the rest". Register (`page-register.php`, at `/register/`) is the mock's five steps with real work behind them, in the plugin: the form is checked, the R125 fee is paid online through Paystack or by EFT with a Proof of Payment, the registration is saved for staff under Registrations in WP Admin, and the "You are registered for 2027" email goes to the parent and the learner. "Yes, already registered" takes the email and a proof and tells staff. Contact Us (`page-contact-us.php`, at `/contact-us/`) emails its message to us. Both passed Claude's checks against the stand-in (27 stories of forms, and the browser comparison with the mock); **neither has run in real WordPress, and the Paystack part was written without its documentation, which could not be opened**. The staging site is the proof (`site/README.md`). Buttons on the public pages now take the page's own font (Arial) everywhere: buttons that were not links were falling back to the device's font. Not built: choosing subjects and the package checkout (the monthly payment needs deciding first), and Join Our Team (no wording).
- Seen in the owner's screenshot on 9 Dec: the site is not launched yet (the Launch Site button is still there), it still has the name WordPress.com gave it and a default theme, and Tutor LMS has added its pages (Dashboard, Cart, Checkout, the two registration pages). To do later: set the site title under Settings, General.
- Seen in the Hosting Dashboard on 9 Dec: the site is on Coming Soon; sciencexperts.co.za is Active and is the primary site address, so the domain has finished connecting; the site runs WordPress 7.2 on PHP 8.4; the Business plan renews on 9 November 2027.
- Step 5 was planned on Paystack through Tutor LMS's own checkout; since 10 Dec the registration fee goes through our own Paystack connection and the route for packages is open again (`plan/tech-stack.md`, "The registration fee"). Two things to hear from the owner: is the Paystack account approved for live payments, and are Instant EFT and Capitec Pay switched on (Paystack reviews these separately).

## Mock progress
- Home page mock (`mock/index.html`) published as a private artifact page; hero and header now match the Wix site closely (owner feedback rounds 1–8 applied, 5 Dec).
- Teach Me 2 patterns added to the home page (5 Dec): "Subjects we offer" grade cards, closing "Secure your spot" band, and a link-column footer (contact form removed from the footer; see `context/references.md`).
- Phone layout compacted (5 Dec): benefits and steps as rows, package cards side by side, compact subject cards, tighter spacing. The home page is about 7.5 phone screens long instead of 13.
- Menu drawer added (5 Dec): same items as the current site; on phones it is full screen with Log In (Parent / Learner / Tutor) and Register pinned at the bottom, after the Fourthwall app menu.
- Registration flow built (5 Dec): "Have you registered with us yet?" → Yes: email + proof of payment → packages; No: short registration form → pay the fee online (PayFast) or by EFT with proof upload → confirmation (proof emailed) → packages. Pages: `mock/register.html`.
- Plans page built in the style of the older Wix pricing cards, with a CAPS / IEB switch (`mock/plans.html`); plan form (parent or learner → details → grade → subjects limited by the plan size and the class catalogue → summary) in `mock/plan-form.html`; PayFast checkout mock in `mock/checkout.html`.
- Pages are assembled from shared header/footer partials: edit `mock/templates/` and `mock/partials/`, then run `python3 mock/build.py`. Figures used by the flow live in `mock/data.js` (mirror of `context/offer.md`).
- Log in page built (6 Dec): reached from every Log In button with the role preselected; learner log in opens the dashboard; forgot-password and check-your-email steps (`mock/login.html`). The parent dashboard followed on 8 Dec; the tutor dashboard is still to come.
- Learner dashboard mock built (6 Dec): home with next live lesson, My courses and this week's live lessons (`mock/dashboard.html`); a My Courses page listing enrolled courses with View Course buttons (`mock/courses.html`); an Upcoming Live Lessons page grouped by day (`mock/live.html`); an immersive course page where the dashboard sidebar steps aside for a topics rail with a My Courses link and a menu button that slides the dashboard menu in on demand (`mock/course.html`); a weekly timetable (`mock/timetable.html`; static since 9 Dec, the class plan and Join button open from the Live Lessons page); and a two-step first-visit tour. Desktop and phone. Sample data in `mock/data.js`.

- Parent dashboard built (8 Dec): Parent Home (`mock/parent.html`), Subscription (`mock/subscription.html`) and Account Settings with Profile and Subscription (`mock/account.html`), plus an account menu under the profile circle on every dashboard page. Log in as Parent opens it. Retry, change package, cancel, resume, update card and receipts all work in the mock; a package change shows on the courses, the timetable and both dashboards. Physical Sciences, Accounting and Geography were added to the Grade 11 mock data so there are subjects to switch to. Whether this can be built for real, and how, is in `plan/tech-stack.md` (yes; changing the package is custom work, simpler with PayFast).
- File viewer built (9 Dec, accepted by the owner the same day): files in the class details and on a lesson's resources open inside the dashboard. PDF, Word, PowerPoint and Excel, with zoom and Download; an Excel table can be typed in and the changes are kept. Sample files are on today's Life Sciences class and the "Body plans and symmetry" lesson, and a "Mock only" line opens a file from the owner's device. Google Forms cannot be shown in the preview page; on the real site a form can be filled in inside the dashboard (`mock/README.md`, File viewer; `plan/tech-stack.md`).
- Course step kinds built (9 Dec): Life Sciences, Biodiversity of animals, shows a recording with text and files, plain text, a file on the page, text with a recording, a quiz preview and an assignment preview. A first quiz and assignment page (`mock/assessment.html`) is where they are done.
- Tutor's view of the course page built (9 Dec): the first tutor screen in the mock. It shows every step with an eye to hide it from learners or show it again. Profile pictures built the same day under Account Settings.
- Learner and parent dashboards completed (9 Dec): Assessments (`mock/assessments.html`: to do and submitted, with marks; a marked assignment shows the tutor's feedback), Resources (`mock/resources.html`: past papers, worksheets, notes and guides per course) and Help (`mock/help.html`) for both roles; Assessments and Resources are no longer marked Soon; phones reach them through a new More tab. PDF text can be selected in the file viewer.
- Payment wording changed from PayFast to Paystack on the registration, plan form and checkout pages (9 Dec, after the owner chose Paystack). The checkout now says card only, because monthly payments on Paystack are by card.

## Next steps (proposed)
1. Owner reviews the learner dashboard and the public pages on desktop and phone, and sends the next round of tweaks.
2. Owner reviews the parent dashboard and answers the remaining subscription questions (`plan/requirements.md`, 2b).
3. Tutor dashboard, starting with the application timeline; the full dashboard unlocks after approval. Include the demo video upload step.
4. Subject Advisor dashboard, including the demo video review task and review page (`plan/requirements.md`, 4b).
5. Build the live site in the seven steps in `plan/tech-stack.md`, "Moving to the live site". Steps 1 and 2 are done. Step 3 is under way: Home, 2027 Packages, Log In, About Us and the four legal pages are built and on the staging site (see "Live site progress" above). Waiting on the owner: whether "WordPress Hosting Large" is a second hosting package, and what must be live by which date.
