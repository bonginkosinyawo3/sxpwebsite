# Software and integrations

Status: **Decided by the owner on 9 Dec 2026: WordPress.com (Business plan) with Tutor LMS Pro.** Payment provider decided by the owner the same day: Paystack (see "Connecting Paystack" below). The steps to the live site are in "Moving to the live site" at the end of this file.

## Recommended: WordPress + Tutor LMS Pro
Why: one system covers plans, checkout, learner dashboard, courses and live classes; the owner's team can update content without code; Claude builds a custom minimal theme so the design isn't limited the way Wix is.

| Need | Software | Notes |
|---|---|---|
| Website / content system | **WordPress** (self-hosted) | Custom theme built to the brand in `context/brand.md`. |
| Courses, learner dashboard, quizzes, assignments, certificates | **Tutor LMS Pro** | Has a learner dashboard built in. Paid yearly licence: check current pricing. |
| Plans / memberships | Tutor LMS Pro subscriptions, or **Paid Memberships Pro** | Recurring plans and access control. |
| Checkout and payments | Tutor LMS's built-in checkout, or **WooCommerce** (+ WooCommerce Subscriptions for recurring plans) | Choose whichever supports the payment provider. |
| Payment provider | **Paystack** (owner, 9 Dec 2026: "we have paystack set up so we'll start with it"). PayFast was the other option | For automatic monthly billing, PayFast and Paystack support recurring payments; Yoco and Ozow suit once-off payments. Keep a manual EFT option (offered today). Paystack checked on 6 Dec 2026: see "Paystack and recurring billing" below. |
| Live classes | **Microsoft Teams (current, keep)** | Teams meeting links are embedded in each class. Tutor LMS Pro has built-in Zoom and Google Meet integrations but not Teams, so with Teams: a Join button per lesson works, but attendance must be taken from Teams' own attendance reports (exported or synced) rather than tracked automatically. Zoom would only be worth it if automatic attendance matters more than its per-host cost. |
| Community (replaces Wix Groups) | Tutor LMS Q&A and announcements in the dashboard, plus a WhatsApp Community for chat | **Proposed.** Simpler than a full social network plugin. |
| Hosting | Managed WordPress host with staging, daily backups and SSL | Pick one with servers near your learners. |
| Domain | Existing domain | Point or transfer from Wix. |
| Emails (receipts, password resets, reminders) | SMTP sending service (e.g. Brevo, Postmark) | Keeps system emails out of spam. |
| Enquiries / follow-up (optional) | FluentCRM or HubSpot (free tier) | For the enquiry procedure in `context/working-method.md`. |
| Analytics | Google Analytics (via Site Kit) or a privacy-friendly option | |

**LearnDash vs Tutor LMS:** LearnDash is well established but needs more add-ons for a learner-facing dashboard and live classes. Tutor LMS Pro includes both, which suits live eTutoring better.

**Owner's step (9 Dec 2026):** the owner has bought the domain sciencexperts.co.za (Domains.co.za) and has WordPress, and is connecting the domain. So WordPress is now the working choice. It is WordPress.com (seen on the connection screen, 9 Dec). **To confirm before building:** on WordPress.com, plugins (Tutor LMS, WooCommerce, a payment plugin) only install on the plans that allow plugins (the Business plan or higher, as far as known; check the plan page). A cheaper plan cannot run the learner dashboard. WordPress installed at a web host has no such limit.

## Current Wix features to replace
- Members log in (Wix Members) → WordPress accounts plus the Tutor LMS dashboard.
- Groups community (Wix Groups, 4 groups) → see the Community row above.
- Cart used for the registration fee (Wix Stores) → the new checkout.
- Packages page (embedded HTML widget) → native Plans page.
- Footer contact form → a short form of our own on the Contact Us page (built 10 Dec, in the plugin; Proposed).

## Feasibility by feature (honest view, 2026-12-05)
| Feature | With WordPress + Tutor LMS Pro | Notes |
|---|---|---|
| Home, Plans, About, legal pages | Standard | Custom theme to the brand. |
| Plan form that limits subjects by grade and auto-enrols | Custom code (small) | Straightforward. |
| PayFast recurring subscriptions | Plugin exists for WooCommerce Subscriptions / Paid Memberships Pro | Confirm with the owner's PayFast account (recurring billing must be enabled on the account). |
| Learner dashboard, courses with topics/lessons, videos, resources | Built in | Good fit. |
| Guided first-time tour | Small custom script | Straightforward. |
| Open PDF, Word, PowerPoint and Excel files inside the dashboard; type in a spreadsheet; fill in a Google Form | Plugin or small custom for viewing; custom for typing | See "Opening and editing files in the dashboard" below. |
| Quizzes, assignments (upload), marking with feedback | Built in | Tutor LMS has quiz types, assignments and grading. "Return all at once vs individually" is custom. |
| Exam room (camera on + question paper + scan upload) | **Custom build** | No LMS plugin does proctoring like this well. A first version: a page that shows the paper, opens the webcam preview (and optionally records to a cloud bucket), with a timed upload step. Real proctoring at scale is a serious piece of work; start simple. |
| Progress and engagement flags (inactivity, missed lessons, low engagement) | Partly built in (course progress); flags are custom | Missed-lesson flags depend on Teams attendance data. |
| Timetable editable by admin | Plugin or custom | Simple. |
| Announcements to learners, parents and tutors, by tutors, Subject Advisors and admin | Partly built in; the rest is custom (small to medium) | See "Announcements" below. |
| Tutor application portal, resources bank, tutorials, recordings | WordPress pages with role-based access | Simple. |
| Tutor/SA task log, invoice, approval workflow, reminders, proof uploads | **Custom build** | Replaces the spreadsheets. Medium-sized. |
| Demo video review: private video upload, routing to the Subject Advisor by subject, a 5 day task with reminders, review page with ratings and comments, notices to admin and directors | **Custom build** | Medium. Needs private video storage with a player (not a public YouTube link) and email notices. Replaces the Wix upload plus Google Form. See `plan/requirements.md` 4b. |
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

## Paystack and recurring billing (checked 6 Dec 2026)
Two ways to take monthly Paystack payments with Tutor LMS. Both need Tutor LMS Pro.

| Route | What it needs | How renewals work | Notes |
|---|---|---|---|
| **A. WooCommerce** | WooCommerce (free) + WooCommerce Subscriptions (paid, bought separately) + the official *Paystack for WooCommerce* plugin (free) + Tutor LMS Pro's WooCommerce Subscriptions add-on | WooCommerce Subscriptions runs the billing schedule; the Paystack plugin charges the saved Visa or Mastercard automatically each month. A failed renewal puts the subscription on hold until the customer logs in and pays. | Only "Simple subscription" products; the product must be linked to the course in the backend course builder. A free trial with no sign-up fee breaks the first automatic renewal. |
| **B. Tutor LMS native checkout** | Tutor LMS Pro's built-in Subscriptions add-on + its Paystack gateway (Pro only) | Tutor LMS runs the plans: monthly or yearly interval, number of cycles or "until cancelled", optional enrolment fee, sale price. Subscriptions are managed under Tutor LMS Pro > Subscriptions (next payment date, status, payment history). | No extra plugins to buy. The Paystack doc does not say in so many words that renewals are charged automatically; confirm with Themeum support or a test subscription before launch. |

Paystack itself: South African merchants can charge a stored card again after the customer's first authenticated payment (card only; direct debit is Nigeria only). Paystack Subscriptions run the cycle until cancelled or for a set number of charges. No built-in free-trial feature. Card fee listed as 2.9% + R1 per local card transaction (check current pricing).

Sources: [Tutor LMS payment gateways](https://tutorlms.com/docs/native-ecommerce/payment-gateways/payment-gateways-overview/), [Tutor LMS Paystack gateway](https://tutorlms.com/docs/native-ecommerce/payment-gateways/paystack/), [Tutor LMS Subscriptions](https://tutorlms.com/docs/subscriptions/fundamentals/), [Tutor LMS WooCommerce Subscriptions add-on](https://tutorlms.com/docs/third-party-integrations/woocommerce-subscriptions/), [Paystack for WooCommerce plugin](https://wordpress.org/plugins/woo-paystack/), [Paystack recurring charges](https://paystack.com/docs/payments/recurring-charges/), [Paystack subscriptions](https://paystack.com/docs/payments/subscriptions/).

**Owner's choice (9 Dec 2026): Paystack.** So route B is the working plan, Proposed until a test subscription has renewed by itself.

**Recommendation (proposed):** route B (Tutor LMS native checkout + Paystack) for launch: fewer plugins, one place to manage plans, and the mock's checkout maps onto it. Keep route A as the fallback if testing shows native Paystack renewals are not automatic, or if PayFast is chosen instead (PayFast has a WooCommerce Subscriptions plugin but no Tutor LMS native gateway).

## Connecting Paystack (read 9 Dec 2026)
The owner chose Paystack on 9 Dec and has an account. Read on Tutor LMS's Paystack page (last updated 3 Nov 2026) and Paystack's South Africa pages.

**On the site (Tutor LMS Pro must be active)**
1. Tutor LMS, Settings, Monetization, Payment Methods, **Add new gateway**, choose Paystack, **Install**.
2. Switch Paystack on, open its Setup, choose the Environment (Test or Live), paste the Secret key, **Save Changes**.

**In the Paystack dashboard**
1. Settings, API Keys & Webhooks.
2. Webhook URL: the site's address followed by `/wp-json/tutor/v1/ecommerce-webhook?payment_method=paystack`. Save.
3. Copy the Secret key for the step above. Test and Live have different keys.

**Rules and limits**
- The Secret key is typed into the site by the owner. It is never written in this repository, in a chat or in a screenshot.
- Start in Test mode on the staging site. Live mode goes on the production site only.
- The webhook address belongs to one site. Staging has its own address, so Paystack's test webhook points at staging and the live webhook at sciencexperts.co.za.
- In South Africa, Paystack takes cards, Instant EFT, Capitec Pay, Apple Pay, Google Pay and QR codes such as SnapScan. Only cards can be charged again each month. Instant EFT, Capitec Pay and SnapScan are once-off, and Instant EFT and Capitec Pay need a separate review by Paystack before they are switched on.
- So the monthly package is paid by card, and the once-off registration fee can also be paid by Instant EFT or Capitec Pay if the owner's account has them. Manual EFT with Proof of Payment stays as today.
- **To test before launch:** that a Tutor LMS subscription paid through Paystack renews by itself. Neither Tutor LMS page says so in so many words.

Sources: [Tutor LMS Paystack gateway](https://tutorlms.com/docs/native-ecommerce/payment-gateways/paystack/), [Tutor LMS Subscriptions](https://tutorlms.com/docs/subscriptions/fundamentals/), [Paystack South Africa payment channels](https://paystack.com/docs/v2/za/payments/channels), [Paystack: Pay with Bank South Africa (EFT and Capitec Pay)](https://support.paystack.com/en/articles/2132482), [Paystack: Pay with SnapScan](https://paystack.com/blog/product/snapscan).

## The registration fee: our own Paystack connection (10 Dec 2026, Proposed)
Built on 10 Dec in the plugin (`site/README.md`, "The plugin"), after the owner's "Continue and do the rest". **Proposed until one test payment has worked on the staging site.**

- **What it is.** The once-off R125 fee is taken with two calls to Paystack: start a payment (the person pays on Paystack's own page, by card or any other way the account has switched on), then ask Paystack what happened. No card detail touches our site. Manual EFT with a Proof of Payment stays beside it.
- **Why not Tutor LMS's checkout for the fee.** Tutor LMS sells courses and subscriptions to people who have an account. The fee is paid before there is an account or a course, by someone filling in our own form. Doing it ourselves keeps the mock's flow exactly, and is small: a registration record, two calls, and the check that only Paystack's own "success" for the full amount in rand counts.
- **Where the key goes.** The owner pastes the Secret key under WP Admin, Registrations, Settings. Test key on staging, Live key on the real site. Tutor LMS's Paystack settings and its webhook address ("Connecting Paystack" above) are not used by the fee; they are only needed if packages go through Tutor LMS.
- **Not checked against Paystack's documentation.** On 10 Dec Paystack's documentation site answered Claude's session with a robot check, and that was not worked around. The two calls are written as Claude knew them (`transaction/initialize`, `transaction/verify`). The test payment on staging is the check.
- **No webhook.** If a person pays and closes the page before returning, the site asks Paystack again by itself after 15 minutes and after a further hour. A webhook would be quicker and can be added later.

**Packages: the route is open again.** Two ways, to decide after the fee's test payment works:
| Route | For | Against |
|---|---|---|
| **B, as planned: Tutor LMS's checkout with its Paystack gateway** | Subscriptions, renewals, the customer's own cancel button and the enrolment into courses are ready-made. | Its checkout pages must be restyled to the mock; changing a package and the owner's once-off rule for an added subject are our own code on top; whether renewals run by themselves is still to test. |
| **C: our own Paystack connection, grown from the fee** (Plans and Subscriptions through Paystack's API) | The mock's plan form and checkout exactly; one place for registration and packages; the package change follows the owner's rule from the start. | We write and look after the billing: renewals, failed payments, cancelling, receipts, and the enrolments into Tutor LMS courses. More code, and money code. |

Claude's recommendation: try route B first on staging (it is already paid for), and fall back to C only for what B cannot do.

## Package payments: our own Paystack connection (17 Dec 2026, Proposed)
Built on 17 Dec as **route C**, after the owner's "all of this is ready, create these pages" for the Subscription page and tab. How it works is in `site/README.md`, "How package payments go". **Proposed until a test payment for a package has worked on the staging site** (`site/README.md`, step 23 of the list to prove).

- **Why route C after all.** The owner's rule of 10 Dec is that a page the mock has follows the mock. The mock's Checkout, its Subscription page with Retry, Cancel and Resume, and Change Package with the owner's once-off rule are all pages of ours; on route B each would be Tutor LMS's own screen restyled, and Tutor LMS has no package change with adjusted billing at all. The registration fee already runs on our own connection, so the packages add two calls to it.
- **Not Paystack's Plans and Subscriptions.** Paystack can run a subscription by itself, but a plan's amount cannot be changed for one customer, and its cycle knows nothing of the owner's rules: the difference paid once for a bigger package while the billing date stays, the year's last payment in November, days of grace before classes close, resuming. So the site keeps the schedule itself and, on each billing date, charges the card the family paid with (`transaction/charge_authorization`). Paystack keeps the card; the site keeps only Paystack's code for it, locked.
- **What we look after in exchange:** the billing code (`inc/billing.php` and the files beside it), its 48 test stories, and the hourly run, which depends on WordPress's own scheduler. A payment is confirmed by asking Paystack, never by trusting what comes back in an address; Paystack's webhook is not used, so a payment finished after the person closed the page is picked up within the hour rather than at once.
- **Card only.** Monthly payments on Paystack in South Africa are by card. Checkout offers nothing else for a package; the registration fee still takes EFT with a Proof of Payment.
- **Checked against Paystack's own description of its API** (its published OpenAPI file, read on 17 Dec; the documentation site still answers Claude's session with a robot check): the two new calls and the card details in Paystack's answer are written from it. Not yet tried against Paystack itself.

## Managing a subscription from the dashboard (checked 8 Dec 2026)
The owner asked whether parents can retry a payment, cancel, and change the package (number of subjects, or swap a subject) from the dashboard, with the courses following. **Yes, it is possible.** Retry, cancel and card update are standard. Changing the package from the dashboard is custom work on any of the routes.

| Action | PayFast | Paystack | Tutor LMS ready-made |
|---|---|---|---|
| Retry a failed payment | Charge the saved card again through the API, or send the customer to pay | Charge the saved authorisation again | A failed renewal puts the subscription on hold until the customer pays |
| Cancel | API or merchant dashboard | Disable the subscription through the API, or by the customer's emailed link | Customer can cancel from their dashboard |
| Change the amount (package) | An existing subscription can be updated: amount, frequency, next run date, cycles | Plans cannot be edited for one customer. End the old subscription and start a new one on the new plan. No built-in part-month adjustment | No automatic upgrade or downgrade with adjusted billing (per a support forum reply) |
| Update the card | Customer follows a PayFast link | Customer follows a Paystack hosted link | Depends on the gateway |
| Enrolment follows the package | Custom: enrol and unenrol the courses when the change is confirmed | Same | Same |

What this means for the build:
- Subject swaps at the same package size touch no money: only the enrolments change. This is the easy half.
- Changing the number of subjects changes the monthly amount. PayFast is the simpler fit because the amount on a running subscription can be edited. With Paystack the old subscription is ended and a new one started, and any part-month credit must be worked out by our own code.
- **Owner's rule (8 Dec):** when a subject is added, the extra amount is paid once at that moment, and the subscription carries on billing on its existing date at the new package price. This is buildable on both providers:
  - PayFast: take the once-off as an ordinary payment; when it succeeds, our code updates the amount on the running subscription. The billing date is left alone. A third-party copy of PayFast's API spec lists an update call on a subscription that can change the amount, frequency, run date or cycles, with the amount given in cents.
  - Paystack: charge the saved card once for the difference, end the old subscription, and create a new one on the bigger plan with its start date set to the existing billing date. Paystack's docs say a start date can be passed when creating a subscription.
  - Either way it is custom code, and a failed once-off must leave the package unchanged.
- This is a point in favour of PayFast when the provider is chosen. The owner chose Paystack on 9 Dec, so a package change uses the Paystack method above.

These findings come from provider pages and third-party write-ups read on 8 Dec. Confirm against the providers' API documentation before building.

Sources: [PayFast subscriptions](https://payfast.io/subscriptions/), [PayFast Subscriptions API listing](https://apis.io/apis/payfast/payfast-subscriptions-api/), [Paystack subscriptions docs](https://paystack.com/docs/payments/subscriptions/), [Paystack support: subscriptions and plans](https://support.paystack.com/en/articles/2130306), [Proration and plan upgrades with Paystack (third party)](https://mctaba.com/learn/paystack/proration-and-plan-upgrades-with-paystack), [Tutor LMS support forum topic](https://wordpress.org/support/topic/one-serious-issue/), [Paystack Subscription API reference](https://paystack.com/docs/api/subscription).

## Opening and editing files in the dashboard (9 Dec 2026)
The owner asked for this on 9 Dec, the mock shows a working viewer, and the owner accepted it the same day (`plan/requirements.md`, section 3). **Everything below is written from general knowledge of these tools, not checked against their current documentation. Confirm each point before building.**

**Viewing PDF, Word, PowerPoint and Excel files**
- PDF: PDF.js, the open-source reader that Firefox uses. It runs in the browser, works on phones, and the file can stay behind the log in. WordPress plugins wrap it (PDF Embedder, EmbedPress).
- Formulas (22 Dec, **Proposed**): KaTeX, the open-source library from Khan Academy (MIT licence), kept in the theme with its fonts so that nothing is fetched from another site. A tutor types a formula the LaTeX way in a lesson's text. How it is wired is in `site/README.md`, "How formulas are drawn".
- Word and PowerPoint: convert to PDF on the server when the tutor uploads the file (LibreOffice, Gotenberg, or a service such as CloudConvert), then show the PDF. This gives the exact layout on every device. The original stays available to download.
- The mock draws Word, PowerPoint and Excel files in the browser instead (docx-preview, pptx-preview, ExcelJS). That is fine for showing the idea, but complex slides do not always draw correctly, so the real site should convert on upload.
- Microsoft's Office Online viewer and Google's Docs viewer can show Office files in a frame with no server work, but only for files at a public web address. Class files behind a log in would need short-lived public links. Plugins such as Embed Any Document use these viewers.

- Text must be selectable (owner, 9 Dec). PDF.js does this with its text layer: the words are laid over the drawn page, unseen, which is what the mock now does. This is one more reason to convert Word and PowerPoint files to PDF on upload: every kind of file then selects the same way. A scanned PDF (a photo of a page) has no words to select unless it is run through text recognition first.
- Whichever reader is used must zoom with two fingers inside the file only, and move about with one finger, without the page behind shifting (owner, 9 Dec). The mock does this; PDF.js's own viewer does too.

**Typing in a spreadsheet**
- A worksheet the learner fills in: a spreadsheet grid in the page, as the mock does, with each learner's entries saved to their own record so the tutor can see them. Formulas that recalculate need a spreadsheet engine (HyperFormula, Univer, Handsontable or similar; check licences and cost).
- A shared Google Sheet can be shown editable inside the dashboard when it is shared as "anyone with the link can edit". Everyone edits the same sheet. A copy per learner needs the Google Drive API.
- Excel for the web can be embedded for people signed in to Microsoft 365. Signing in inside a frame is unreliable on iPhones (Safari blocks third-party cookies), so do not rely on it for learners.
- Full Word, Excel and PowerPoint editing inside the site means running OnlyOffice or Collabora on a server. It works, and it is a second system to host and maintain. Only worth it if editing is central.

**Google Forms**
- A Google Form can be filled in inside the dashboard: Google gives an embed frame for each form, and the answers go to the form's owner in Google as usual.
- Forms that need a Google sign in (a file upload question, or one response per person) ask the learner to sign in to Google and may not work inside a frame.
- Building or changing a form's questions cannot be embedded. That stays in Google Forms.
- Quizzes and assessments that should be marked and tracked belong in the LMS's own quiz and assignment tools. Google Forms suits quick surveys and sign-ups.

**Tutor spreadsheets (session log, invoice):** better rebuilt as dashboard forms with an Excel export than as Excel files edited online (`plan/requirements.md`, section 4).

**Size of the work:** viewing is small (a reader plus conversion on upload). A typed-in worksheet with saved entries per learner is medium. Full Office editing is large.

## Announcements (9 Dec 2026)
Written from general knowledge of Tutor LMS and WordPress, not checked against the current versions. **To confirm before building.**
- **What Tutor LMS gives:** a tutor can post an announcement on one of their courses, the enrolled learners see it in the course and can be emailed. That covers "tutor to the learners in a class".
- **What it does not give:** announcements to parents, to tutors, to a whole grade or to everyone; one list across all courses on the home page; an Important mark; the number of unread ones in the menu; who has opened it.
- **Proposed build:** one small custom feature instead of stretching the built-in one.
  - An announcement is a private post type with: sender, audience (roles, curriculum, grade, subject), title, text, files, one link, Important or not, and a time to post.
  - Who may post to whom follows the role rules in `plan/requirements.md`, 3b, checked on the server.
  - When each person last opened the Announcements page is stored per user, so the number of unread ones in the menu is right on every device. Nothing else shows read or unread (owner, 9 Dec).
  - The home section and the Announcements page read the same list. Files open in the dashboard's file viewer.
  - Email goes through the site's sending service (already in the table above). WhatsApp needs the WhatsApp Business API through a provider, which costs a small amount per message and needs approved message templates, so keep it for Important announcements only if the owner wants it.
- Size: small to medium. The reading side is small; the posting form, the audience rules and the email step are the larger part.

## Course steps, quizzes and assignments (9 Dec 2026)
What the owner asked for is in `plan/requirements.md`, section 3c. Everything here is **to confirm when the stack is chosen**.
- **Pages (text, recording, files).** Any LMS has this: a lesson with a text editor, a video and attachments. In Tutor LMS a lesson has one video slot at the top, so "text, then the recording" means placing the video inside the text instead.
- **A file as the step.** LMS lessons attach files as download links; they do not show them on the page. Showing the file needs the same viewer as the rest of the dashboard (see "Opening and editing files in the dashboard" above): PDF.js for PDFs, and Word, PowerPoint and Excel either converted to PDF on upload or drawn in the browser as the mock does.
- **Quizzes.** Tutor LMS has a quiz builder with several question types, time limits and attempt limits; a quiz sits in the topic list as its own item, which matches the owner's "preview, then the quiz page".
- **Assignments.** Tutor LMS Pro has assignments with a due date, total marks, file uploads from the learner and marking with feedback by the tutor. The upload size and file types are settings.
- **In a custom build** the same things are four tables (steps, quizzes with questions, assignments, submissions) and file storage for uploads.
- **Hiding a step.** One yes or no on the step, checked on the server so a hidden step is never sent to a learner. In Tutor LMS the nearest thing is setting a lesson back to draft; an eye in the list and on the page would be added on top. The mock keeps hidden steps in the browser (`sxp-hidden-v1`).
- **Profile pictures.** WordPress and Tutor LMS have a profile photo field with upload. A custom build stores one small image per account. The mock keeps a 320 pixel copy in the browser.
- **What the mock keeps in the browser:** quiz answers and the names of the files handed in (`sxp-assess-v1`). The real site saves them to the learner's account and stores the files.
- **Assessments, Resources and Help pages (9 Dec, `plan/requirements.md`, 3d).** Tutor LMS's learner dashboard has its own lists of quiz attempts and assignments, with marks; the Assessments page is those two lists joined into one, which is a custom template. Tutor LMS has no library of files outside lessons: Resources would be a small custom part (files with a course and a group) or a download-manager plugin. Help is an ordinary page. A parent seeing a learner's marks needs the parent account link, which Tutor LMS does not have (see "Managing a subscription from the dashboard").

## The dashboard mock and Tutor LMS's dashboard
Tutor LMS ships its own front-end learner dashboard (home, courses, notes, discussions, calendar, account). The mock is not a second dashboard next to it. It is the design the real one should have: the Tutor LMS dashboard is built from theme templates that a custom theme can override, so the launch site shows the mock's layout, menu and course page while Tutor LMS supplies the data (enrolments, lessons, progress, recordings, resources).

What is Tutor LMS as standard (restyled): course list and progress, lesson pages with video and attachments, mark as complete, Q&A, announcements, account.
What is custom (added on top): the next-live-lesson strip and Join on Teams buttons, the admin-set weekly timetable, the first-visit tour, Assessments and Resources once they are specified, and later the parent, tutor and admin views.

## Moving to the live site (9 Dec 2026)
The owner bought the WordPress.com Business plan, the Tutor LMS Pro Individual annual licence and the domain sciencexperts.co.za, connected the domain, and asked for the steps to move the mock and Tutor LMS onto WordPress. Everything below is **Proposed** until the owner agrees.

**What the plan gives us (read on WordPress.com's own pages, 9 Dec):** plugins and custom themes, SFTP and SSH with WP-CLI, a staging site (a private copy to try things on), and GitHub Deployments, which copies a theme or plugin folder from a GitHub repository to the site, on every push or when a button is pressed. Public and private repositories both work. Tutor LMS Pro Individual is for one site and includes every Pro add-on. **To check:** whether Themeum counts a staging copy as a second site (their pricing page does not say; looked again on 9 Dec).

**What "moving the mock" means.** The mock is a design in plain HTML. It does not upload as it is.
- Public pages (Home, Packages, About, legal pages, Log In): rebuilt as a WordPress theme. Close to a straight copy.
- Dashboard pages: Tutor LMS supplies the courses, lessons, quizzes, assignments and accounts. The theme gives them the mock's look by replacing Tutor LMS's templates.
- Parts Tutor LMS does not have (parent accounts, the weekly timetable, live lessons on Teams, Resources, the file viewer, hiding a step with the eye, changing a package from the dashboard): a small plugin of our own, built one part at a time.

**How the work reaches the site.** Code lives in this repository under `site/wp-content/`, a theme and a plugin. WordPress.com's GitHub Deployments copies them to the staging site on each push; the owner presses a button to put them on the live site. The exact set-up and the owner's click path are in `site/README.md`. Settings that need the owner's logins (licence key, payment keys, Teams) are done by the owner from a short checklist.

**Steps**
1. Owner, now: keep the site on Coming Soon; create the staging site; install Tutor LMS, upload Tutor LMS Pro and enter the licence key. **Licence activated on 9 Dec.** The staging site moves to step 2.
2. **Done on 9 Dec.** Claude: the theme and plugin folders. Owner: created the staging site and connected this repository to it under Deployments (`site/README.md`).
3. Claude: the theme with the public pages and the log in page, from the mock. Owner reviews on the staging site as with the mock. **Started on 9 Dec: Home is built. 10 Dec: 2027 Packages, Log In, About Us, the four legal pages, Register, Contact Us, Choose Subjects and Checkout are built.** Register, Contact Us, Choose Subjects and Checkout have their working parts in the plugin and wait for a first try on staging. **Join Our Team and the tutor application form were built on 10 Dec from the owner's PDFs, so every public page is now in the theme.** Since the same day nobody can choose a package without a registration (owner). The theme is a classic PHP theme; how it is laid out and tested is in `site/README.md`.
4. Both: set up Tutor LMS. One course per curriculum, grade and subject; topics and steps; the dashboard and course page in the mock's look. **Started on 10 Dec: the courses are made by one button ("Step 4 in parts" below). By the end of 10 Dec parts 1, 3, 4 (for lessons) and 5 are built; part 2, the content, is the owner's and the tutors'.**
5. Both: registration fee and packages with Paystack (owner's choice, 9 Dec). **The registration fee was built with step 3 on 10 Dec** ("The registration fee" above); the owner saves a Test key and tries one payment (put off by the owner on 10 Dec, who asked to be reminded). **The owner said on 17 Dec that the test payment works.** **Packages were built on 17 Dec on route C** ("Package payments" above): Checkout's button takes the first month on Paystack's page, the accounts, the subscription and the enrolments follow, and the saved card pays each month. Checkout's button stays switched off until the owner ticks "Take package payments on the website" under Registrations, Settings, after a test payment for a package. Still to hear: whether the Paystack account is approved for live payments.
6. Claude, in order of need: live lessons and the timetable, parent accounts, Assessments, Resources and Help, the file viewer, announcements to parents. **Started on 10 Dec: the timetable and live lessons are built ("Step 6 in parts" below).**
7. Both: move the wording, files and members from Wix; set up the site's emails; test on phone and laptop; open the site; send sciencexpertstutoring.com on to the new address.
Later phases stay as in `plan/site-map.md`: tutor and Subject Advisor dashboards, the exam room, director views.

**Step 4 in parts (10 Dec 2026, Proposed)**
1. **The courses exist. Built on 10 Dec.** WP Admin, Registrations, Course Set-Up makes one draft course in Tutor LMS for each curriculum, grade and subject in the catalogue (22 for 2027: 15 CAPS, 7 IEB), named like "CAPS Grade 11 Mathematics". Owner: press the button once on the staging site. Drafts show to nobody.
2. **The content.** Owner and tutors add topics and lessons in Tutor LMS's course builder. One course first, with a few real lessons (a text, a recording, a file, a quiz, an assignment), so the look is built against real content. Then one test learner account enrolled in it by hand.
3. **The dashboard frame in the mock's look. Built on 10 Dec** (`site/README.md`, "How the dashboard goes"): the side menu, the top bar and the phone's tab bar, with Home and My Courses showing the learner's real courses and progress. The parts of Home that come with step 6 (live lessons, announcements) show the mock's own empty lines until then, and the menu's links to pages not built yet are switched off. Not seen on the real site yet: it needs part 2's course and test learner.
4. **The course page in the mock's look. Built on 10 Dec for lessons** (`site/README.md`, "How the dashboard goes"): the topic list with ticks, a lesson's recording, text and files, Mark As Complete (Tutor LMS's own form), Previous and Next, the menu drawer and Full Screen. Quizzes and assignments open Tutor LMS's own pages for now; their look follows. Files open in the file viewer since 11 Dec (step 6, item 9). Not seen on the real site yet: it needs part 2's course and test learner, and a real Teams recording to try in the frame.
5. **Tutor LMS's own screens that visitors and learners could still reach are sent to ours. Built on 10 Dec** (`site/README.md`, "How the dashboard goes"): its course list, a course's front page, its registration pages, its account pages under the dashboard and a member's public page. Staff and tutors keep them. WordPress's "Anyone can register" is held off, so an account is only made by staff or by our own registration. Left for later: a quiz's and an assignment's page in our look (after part 2's real content) and Tutor LMS's cart and checkout (step 5 decides). Account Settings was built on 11 Dec (step 6), and so was the page a new password is set on, Set Your Password on our Log In page, with the two emails that lead to it. Also on 11 Dec: every email's sender name, where a reply goes, and WordPress's two notices of a changed password or email in our words (`site/README.md`, the `inc/mail.php` row). The sender address and a sending service wait for step 7.

**Step 6 in parts (10 Dec 2026, Proposed)**
1. **The timetable. Built on 10 Dec** (`site/README.md`, "How the dashboard goes"): staff set each grade's week of live lessons, with the Teams links, under WP Admin, Registrations, Timetable, and the first and last day of lessons and the breaks under its Dates And Breaks tab. The Timetable page shows a learner their grade's week in the mock's look, with the mock's PDF. Kept in our own plugin, not in Tutor LMS: Tutor LMS's live lesson tools are made for Zoom and Google Meet, and the mock's timetable is one standing week per grade.
2. **Live lessons. Built on 10 Dec** (`site/README.md`, "How the dashboard goes"): Upcoming Live Lessons, the next lesson on Home, "Live Lessons This Week", the next lesson on a course's card and under a recording on the course page, Class Details, and Join On Teams, which leads to the lesson's Teams link from the time joining opens until the lesson ends, for learners enrolled in the subject only. Not seen with a real Teams link yet.
3. **Help. Built on 11 Dec** (`site/README.md`, "How the dashboard goes"): the mock's Common Questions and Talk To Us. A question shows once the page it speaks of is built, so three of the six show today.
4. **Announcements. Built on 11 Dec for learners** (`site/README.md`, "How the dashboard goes"): an administrator posts one under WP Admin, Registrations, Announcements, to everyone, a grade or a course; learners see the latest two on Home, all of them on the Announcements page, and the number of new ones in the menu. Left for later: tutors and Subject Advisors posting (with their dashboards), tutors as readers (parents read them since 12 Dec, item 10), email or WhatsApp, and how many people opened one. Files on an announcement were added the same day: up to three from the Media Library (**Proposed**), opening in the file viewer.
5. **The dashboard tour. Built on 11 Dec** (`site/README.md`, "How the dashboard goes"): the mock's Show Me Around on Home, by itself on a learner's first visit and from the Help page. One script for the mock and the live site.
6. **Account Settings. Built on 11 Dec: the Profile Picture, Personal Details and Password** (`site/README.md`, "How the dashboard goes"): the mock's Profile tab, from the profile circle. The picture is kept locked like other files people send and printed only into the person's own pages. The Subscription tab was built with package payments on 17 Dec.
7. **Assessments. Built on 11 Dec, the list** (`site/README.md`, "How the dashboard goes"): every quiz and assignment of the learner's courses, To Do and Submitted, with Tutor LMS's marks. Each opens on our own page for doing one since 17 Dec (point 11). How Tutor LMS Pro keeps an assignment's mark is not proven yet (staging step 15).
8. **Resources. Built on 11 Dec** (`site/README.md`, "How the dashboard goes"): staff add a course's past papers, worksheets and notes under WP Admin, Registrations, Resources; a learner sees their courses' files in the mock's three groups. Files open in the file viewer (item 9). Built before parent accounts and the page for doing a quiz or an assignment, which both wait on the owner (step 5; the Tutor LMS version and the test course).
9. **The file viewer. Built on 11 Dec** (`site/README.md`, "How the dashboard goes"): the mock's own viewer, shared with the mock by `site/build.py`. A PDF, Word, PowerPoint or Excel file on a lesson, in Resources or on an announcement opens over the page, with zoom and Download, and a learner can type in an Excel file (kept in their browser only, **Proposed**). A lesson that is one file shows the file on the page, as the mock's file step does. Word and PowerPoint are drawn in the browser as in the mock; turning them into PDFs on upload ("Opening and editing files in the dashboard" above) waits for a converter to be chosen.
10. **Parents. Built on 12 Dec, with accounts made by staff** (`site/README.md`, "How a parent's dashboard goes"; **Proposed**): an administrator makes the parent's account under WP Admin, Users, with the role Parent and the learner's email under Parent Of. The parent sees the mock's parent Home and the learner's courses, timetable, announcements, marks and files, never Join or the Teams link. Announcements are sent to learners, parents or both. Since 17 Dec the site makes the parent's account itself when a parent pays for a package ("Package payments" above).
11. **The page for doing a quiz or an assignment. Built on 17 Dec** (`site/README.md`, "How the dashboard goes", "A quiz or an assignment"; **Proposed**): the mock's page, with the quiz saved and marked through Tutor LMS's own code and an assignment's files kept locked and written into Tutor LMS's own hand-in record, so the tutor still marks in Tutor LMS Pro. A quiz with a time limit, or with a question that is not one answer to pick, keeps Tutor LMS's own page. Not proven beside Tutor LMS Pro until the owner's staging step 24.
12. **The team's pages. In the mock since 17 Dec; the applicant's journey, the team's portal, class plans and the eye are on the live site since 18 Dec** (`plan/requirements.md`, 4c; **Proposed**): class plans, the tutor applicant's stages, the tutor's Home, and the demo video review for a Subject Advisor, an administrator and a director. The order for the live site:
    1. Class plans: a tutor posts the topic, outline and materials for a live lesson, and Class Details shows them in place of "Topic To Be Confirmed". **Built on 18 Dec** (`site/README.md`, "How class plans go"): a plan is a record of the site's own, tied to the lesson's course, date and start time, since a live lesson on the Timetable is a weekly row and has no record for one date. Its files go to the Media Library.
    2. The applicant's page. **Built on 18 Dec** (`site/README.md`, "How an applicant's journey goes"): a log in made when an application is marked Shortlisted in WP Admin, the stages, and the demo video upload, kept locked like every other file people send. A video is far larger than a document, so it goes up from the browser in pieces of up to 4 MB, which keeps each request under the host's upload limit; the pieces are kept in the site's own uploads folder, each locked by itself, and played back in parts by the site after it has checked who is asking. Up to 500 MB a video, **Proposed**. If the videos come to take too much of the hosting plan's storage, the next step is to delete a video some weeks after its outcome (to decide with the owner).
    3. The review and the final outcome, with the emails at each step. **Built on 18 Dec**, first in WP Admin and the same day as the mock's own pages on the dashboard (`site/README.md`, "How demo reviews go on the dashboard"). Both save through the same functions in the plugin, so there is one set of rules.
    4. The team's Home and the links into Tutor LMS. **Built on 18 Dec** (`site/README.md`, "How the team's portal goes"). Tutor LMS and WP Admin share the website's log in, so each link is a plain address: Tutor LMS's `course_edit_link()` for a course (its builder has the parts Basics, Curriculum and Additional, and no address for one lesson or quiz), its own My Courses and Quiz Attempts, and WordPress's edit screens for an announcement, a resource and the timetable.
    5. Hiding a step from learners. **Built on 18 Dec** (`site/README.md`, "How the team's portal goes", "The eye"): one note on the step, read by every list and count the dashboard draws. Tutor LMS does not know about it.
    6. Next: the rest of the tutor, Subject Advisor, administrator and director tools (`plan/requirements.md`, 4 to 7), each in the mock first.

How the look gets there: Tutor LMS draws its dashboard from template files that a theme may replace (`<theme>/tutor/dashboard.php` and the files beside it). Replacing that file would change every page of Tutor LMS's dashboard, and staff and tutors need its own course tools there, so the theme instead hands WordPress its own Home, after Tutor LMS has chosen its file: for a learner (10 Dec), a parent, an applicant, and since 18 Dec the team. Tutor LMS's pages under the dashboard's address stay as they are. Ours draws the mock's pages in PHP, with `mock/dash.css` copied into the theme by `site/build.py` as `styles.css` is, and reads the courses, lessons and progress from Tutor LMS's records. The mock's dashboard pages draw themselves in the browser from sample data (`mock/data.js`); the live pages are drawn on the server instead, and each is compared with its mock page at five screen sizes, as the public pages were.

Needed from the owner to see parts 3 and 4 on the staging site: **the Tutor LMS version on the site** (WP Admin, Plugins shows it; its template files differ between versions, and Claude can only read version 4.2.4), part 2's one course with real lessons, and the test learner.

**Questions for the owner:** is "WordPress Hosting Large" a second hosting package; is the Paystack account approved for live payments, and are Instant EFT and Capitec Pay switched on; what must be live by which date (packages go on sale on 15 Dec); should the repository become private before the site's code goes into it.

Sources: [WordPress.com Business plan features](https://wordpress.com/support/plan-features/business-plan/), [GitHub Deployments](https://wordpress.com/support/github-deployments/), [SFTP on WordPress.com](https://wordpress.com/support/sftp/), [Tutor LMS pricing](https://tutorlms.com/pricing/).
