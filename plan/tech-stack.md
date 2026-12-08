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
| Payment provider | **South Africa (confirmed)**: PayFast or Paystack recommended | For automatic monthly billing, PayFast and Paystack support recurring payments; Yoco and Ozow suit once-off payments. Keep a manual EFT option (offered today). Paystack checked on 6 Dec 2026: see "Paystack and recurring billing" below. |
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

**Recommendation (proposed):** route B (Tutor LMS native checkout + Paystack) for launch: fewer plugins, one place to manage plans, and the mock's checkout maps onto it. Keep route A as the fallback if testing shows native Paystack renewals are not automatic, or if PayFast is chosen instead (PayFast has a WooCommerce Subscriptions plugin but no Tutor LMS native gateway).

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
- This is a point in favour of PayFast when the provider is chosen.

These findings come from provider pages and third-party write-ups read on 8 Dec. Confirm against the providers' API documentation before building.

Sources: [PayFast subscriptions](https://payfast.io/subscriptions/), [PayFast Subscriptions API listing](https://apis.io/apis/payfast/payfast-subscriptions-api/), [Paystack subscriptions docs](https://paystack.com/docs/payments/subscriptions/), [Paystack support: subscriptions and plans](https://support.paystack.com/en/articles/2130306), [Proration and plan upgrades with Paystack (third party)](https://mctaba.com/learn/paystack/proration-and-plan-upgrades-with-paystack), [Tutor LMS support forum topic](https://wordpress.org/support/topic/one-serious-issue/), [Paystack Subscription API reference](https://paystack.com/docs/api/subscription).

## The dashboard mock and Tutor LMS's dashboard
Tutor LMS ships its own front-end learner dashboard (home, courses, notes, discussions, calendar, account). The mock is not a second dashboard next to it. It is the design the real one should have: the Tutor LMS dashboard is built from theme templates that a custom theme can override, so the launch site shows the mock's layout, menu and course page while Tutor LMS supplies the data (enrolments, lessons, progress, recordings, resources).

What is Tutor LMS as standard (restyled): course list and progress, lesson pages with video and attachments, mark as complete, Q&A, announcements, account.
What is custom (added on top): the next-live-lesson strip and Join on Teams buttons, the admin-set weekly timetable, the first-visit tour, Assessments and Resources once they are specified, and later the parent, tutor and admin views.
