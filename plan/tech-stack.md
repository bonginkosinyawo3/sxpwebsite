# Software and integrations

Status: **Proposed**: owner to decide.

## Recommended: WordPress + Tutor LMS Pro
Why: one system covers plans, checkout, learner dashboard, courses and live classes; the owner's team can update content without code; Claude builds a custom minimal theme so the design isn't limited the way Wix is.

| Need | Software | Notes |
|---|---|---|
| Website / content system | **WordPress** (self-hosted) | Custom theme built to the brand in `context/brand.md`. |
| Courses, learner dashboard, quizzes, assignments, certificates | **Tutor LMS Pro** | Has a learner dashboard built in. Paid yearly licence: check current pricing. |
| Plans / memberships | Tutor LMS Pro subscriptions, or **Paid Memberships Pro** | Recurring plans and access control. |
| Checkout and payments | Tutor LMS's built-in checkout, or **WooCommerce** (+ WooCommerce Subscriptions for recurring plans) | Choose whichever supports the payment provider. |
| Payment provider | **South Africa (confirmed)**: PayFast or Paystack recommended | For automatic monthly billing, PayFast and Paystack support recurring payments; Yoco and Ozow suit once-off payments. Keep a manual EFT option (offered today). Confirm the chosen provider works with the checkout before buying. |
| Live classes | **Microsoft Teams (current, keep)** | Teams meeting links are embedded in each class. Tutor LMS Pro has built-in Zoom and Google Meet integrations but not Teams, so with Teams: a Join button per lesson works, but attendance must be taken from Teams' own attendance reports (exported or synced) rather than tracked automatically. Zoom would only be worth it if automatic attendance matters more than its per-host cost. |
| Community (replaces Wix Groups) | Tutor LMS Q&A and announcements in the dashboard, plus a WhatsApp Community for chat | **Proposed.** Simpler than a full social network plugin. |
| Hosting | Managed WordPress host with staging, daily backups and SSL | Pick one with servers near your learners. |
| Domain | Existing domain | Point or transfer from Wix. |
| Emails (receipts, password resets, reminders) | SMTP sending service (e.g. Brevo, Postmark) | Keeps system emails out of spam. |
| Enquiries / follow-up (optional) | FluentCRM or HubSpot (free tier) | For the enquiry procedure in `context/working-method.md`. |
| Analytics | Google Analytics (via Site Kit) or a privacy-friendly option | |

**LearnDash vs Tutor LMS:** LearnDash is well established but needs more add-ons for a learner-facing dashboard and live classes. Tutor LMS Pro includes both, which suits live eTutoring better.

## Current Wix features to replace
- Members log in (Wix Members) → WordPress accounts plus the Tutor LMS dashboard.
- Groups community (Wix Groups, 4 groups) → see the Community row above.
- Cart used for the registration fee (Wix Stores) → the new checkout.
- Packages page (embedded HTML widget) → native Plans page.
- Footer contact form → simple form plugin, or the CRM's form.

## Feasibility by feature (honest view, 2026-12-05)
| Feature | With WordPress + Tutor LMS Pro | Notes |
|---|---|---|
| Home, Plans, About, legal pages | Standard | Custom theme to the brand. |
| Plan form that limits subjects by grade and auto-enrols | Custom code (small) | Straightforward. |
| PayFast recurring subscriptions | Plugin exists for WooCommerce Subscriptions / Paid Memberships Pro | Confirm with the owner's PayFast account (recurring billing must be enabled on the account). |
| Learner dashboard, courses with topics/lessons, videos, resources | Built in | Good fit. |
| Guided first-time tour | Small custom script | Straightforward. |
| Quizzes, assignments (upload), marking with feedback | Built in | Tutor LMS has quiz types, assignments and grading. "Return all at once vs individually" is custom. |
| Exam room (camera on + question paper + scan upload) | **Custom build** | No LMS plugin does proctoring like this well. A first version: a page that shows the paper, opens the webcam preview (and optionally records to a cloud bucket), with a timed upload step. Real proctoring at scale is a serious piece of work; start simple. |
| Progress and engagement flags (inactivity, missed lessons, low engagement) | Partly built in (course progress); flags are custom | Missed-lesson flags depend on Teams attendance data. |
| Timetable editable by admin | Plugin or custom | Simple. |
| Tutor application portal, resources bank, tutorials, recordings | WordPress pages with role-based access | Simple. |
| Tutor/SA task log, invoice, approval workflow, reminders, proof uploads | **Custom build** | Replaces the spreadsheets. Medium-sized. |
| ATP creation and amendment requests | Custom build | Medium. |
| Role hierarchy (Director > Admin > Tutor > Learner) with the specified limits | WordPress roles + custom capabilities | Straightforward. |
| Director finance overview and analytics | Custom build | Depends on what finance data lives in the system. |

**Verdict:** everything asked for is buildable. The public site, plans, checkout and learner dashboard are mostly standard. The exam room, the tutor invoicing workflow and the director analytics are custom software and should come in later phases. Because so much is custom, a fully custom app (next row) is a serious alternative; decide after the mock, not before.

## Alternatives
- **Custom-built app** (e.g. Next.js + Supabase + payment provider): total design freedom and speed, but every feature (dashboard, scheduling, admin) is built and maintained in code. Better later, if ScienceXperts grows into a full platform.
- **Hosted course platform** (Thinkific, LearnWorlds, Kajabi): fastest to launch and low maintenance, but monthly fees and less design control.
- **Stay on Wix** (Pricing Plans + Members Area + Online Programs): least change, but keeps the design limits we want to leave.

## Who does what (proposed)
- Claude: design prototype, custom theme, page templates, styling, setup instructions, testing.
- Owner: buy hosting, domain and licences; connect payment and Zoom/Meet accounts (these need the owner's logins).
