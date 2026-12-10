# The live site: how its code is kept and sent to WordPress.com

The live site runs on WordPress.com with Tutor LMS Pro (`plan/tech-stack.md`). This folder holds the code we write for it. Wording that staff edit, courses, members and settings live on the site itself, not here.

Status: **working since 9 Dec 2026.** The first deployment to the staging site succeeded that day (the owner saw the theme listed).

## What is here
| Path | What it is |
|---|---|
| `wp-content/themes/sciencexperts/` | The theme: the look of the public pages and, later, of the dashboard. |
| `wp-content/plugins/sciencexperts/` | The plugin: the working parts that are not Tutor LMS. Since 10 Dec: registrations (the form, the fee through Paystack or by EFT with a Proof of Payment, the emails), package orders (the package, grade and subjects a family chooses) and the contact form (see "The plugin"). Later: parent accounts, timetable, live lessons, Resources and so on. |
| `build.py` | Copies the shared look from the mock into the theme (see "One source for the look"). |
| `tests/` | The checks run before a push (see "Checks before a push"). Not sent to the site. |

`wp-content` mirrors the folder of the same name on the site. Anything put inside it is copied to the site, so notes and scratch files stay out of it.

## The theme
| File | What it does |
|---|---|
| `style.css` | Only the lines WordPress reads (name, version). No styles. |
| `functions.php` | Set-up, and which styles and scripts load. It also loads the plugin when the plugin has not been switched on under Plugins, so Register, Contact Us, Choose Subjects and Checkout work either way. |
| `inc/facts.php` | The figures and contact details the pages show (fee, the packages and their prices, dates, phone, the subjects per grade). Home's "from" prices are worked out from the package list. `sxp_on_sale()` says whether the sale date has come; from that day the line that announces it is left out (`context/offer.md`). They mirror `context/offer.md` and `context/business.md`. **Change a figure here, never in a page.** |
| `inc/links.php` | Every address the theme links to. A page not built yet already has its address, and shows "Page Not Found" until it is built. |
| `inc/pages.php` | The list of pages the theme needs on the site. A missing one is added to the site's Pages list by itself, once, with empty content: the design and wording come from the theme's file. A page that is there already as a draft is published instead (a new WordPress site comes with a draft "Privacy Policy", which would otherwise hold that address and show "Page Not Found"); what the draft says is not shown and not changed. |
| `header.php`, `footer.php` | The header bar, the menu drawer and the footer. From `mock/partials/`. |
| `front-page.php` | Home. From `mock/templates/index.html`. |
| `page-packages.php`, `assets/js/packages.js` | 2027 Packages, at `/packages/`. From `mock/templates/plans.html`. The theme prints the CAPS and the IEB cards and shows one set; `?curric=IEB` opens on IEB, also with JavaScript off. |
| `page-log-in.php`, `inc/login.php`, `assets/js/login.js` | Log In, at `/log-in/`. From `mock/templates/login.html`. The page holds three steps and shows one: the log in form, "Forgot Your Password?" and "Check Your Email". `inc/login.php` does the work with WordPress's own functions (`wp_signon()`, `retrieve_password()`), so the site's login protection still applies. `?as=parent` chooses the role in the title; the account decides where the person lands: staff in the admin area, everyone else on Tutor LMS's dashboard page. |
| `page-register.php`, `assets/js/register.js` | Register, at `/register/`. From `mock/templates/register.html`. The page holds five steps and shows one: the question, "already registered", the form, the fee and "Registration Successful". The form and the fee are one form, so what was typed travels with the payment choice. The script moves between the steps, checks each box before going on (a short red line under a box that needs fixing), makes the browser's Back button go back one step and shows the chosen file's name. With JavaScript off the same steps come from the server. Everything the page does with what is sent is in the plugin (`inc/register.php`). |
| `page-choose-subjects.php`, `assets/js/choose-subjects.js` | Choose Subjects, at `/choose-subjects/?plan=caps-2` (the Select button of a package leads here). From `mock/templates/plan-form.html`. One form with five steps, of which it shows one: who is filling in the form, their details, the grade, the subjects (as many as the package holds, from that grade's list), and a summary. The script moves between the steps, checks the details before going on, counts the ticks and writes the summary; the form is sent once, from the summary. With JavaScript off every button sends the form and the server draws the next step. A grade with fewer subjects than the package holds has its button switched off, and one line says why (IEB 3 subjects is for Grade 12 only). With no package in the address, or an unknown one, the visitor is sent to 2027 Packages. |
| `page-package-checkout.php` | Checkout for a package, at `/package-checkout/?o=<code>`. **Not `/checkout/`: Tutor LMS makes a page of its own there** (and at `/dashboard/`, `/cart/`, `/student-registration/` and `/instructor-registration/`). A theme file named after one of those addresses would replace Tutor LMS's page, so none of ours may use them; `tests/choose-cases.js` checks this. From `mock/templates/checkout.html`. It shows the saved package order: the subjects and the monthly total. **The payment button is there and switched off**, with the line "Online payment for packages is not switched on yet. Your choice is saved.", because taking the monthly payment is not built (`plan/tech-stack.md`, step 5). "Payment successful" shows only for an order staff have marked as Paid. Back leads to the summary with the saved choices, ready to change. |
| `page-contact-us.php` | Contact Us, at `/contact-us/`. No mock: the look and the wording are Claude's, **Proposed**. WhatsApp, email and location from `inc/facts.php` on the left, a three-box form on the right. The form's work is in the plugin (`inc/contact.php`): the message is emailed to us and nothing is kept on the site. |
| `page-about-us.php`, `inc/team.php`, `assets/img/team/` | About Us, at `/about-us/`: Our Story, Our Approach and the team. No mock: built straight from the previous website's page, words unchanged. The people, their words and their photos are listed in `inc/team.php`. Photos are the real ones from the previous website, saved as 400px squares; a person without one shows the first letter of their name. "Our Team" in the footer leads to the team part (`/about-us/#team`). |
| `page-terms-and-conditions.php`, `page-privacy-policy.php`, `page-cancellation-policy.php`, `page-refund-policy.php`, `inc/legal.php`, `content/` | The four legal pages. Each page file is two lines; `inc/legal.php` draws the page (a title and one column of text) and prints the policy's text from `content/<address>.html`. **The text was carried over from the previous website by a script on 10 Dec 2026 and checked word for word**; what was changed on the way is listed under "The legal text" below. To change a policy, edit its file in `content/`. |
| `header-auth.php`, `footer-auth.php` | The top and end of a page that stands alone, without the site's header, menu and footer. Used by Log In. |
| `index.php` | The plain page: title and content. Used by any page with no design of its own yet, including the pages Tutor LMS made. |
| `404.php` | "Page Not Found". |
| `assets/css/wp.css` | Styles written by hand for the theme alone: room for the staff toolbar, the plain page, the pages that have no mock (the legal pages, About Us, Contact Us), and what the working forms add to the mock (the red line under a box, the hidden box for programs, the file box reachable by keyboard, one list of subjects per grade). |
| `assets/css/site.css`, `assets/js/site.js`, `assets/fonts/`, `assets/img/` | Copies made by `build.py`. Do not edit them. |

Pages built so far: **Home** (9 Dec), **2027 Packages**, **Log In**, **About Us**, the four legal pages (**Terms & Conditions**, **Privacy Policy**, **Cancellation Policy**, **Refund Policy**), **Register**, **Contact Us**, **Choose Subjects** and **Checkout** (10 Dec). Checkout stops at the payment button until the monthly payment is decided and built (`plan/tech-stack.md`, "The registration fee"). Join Our Team waits for its wording: the previous website's page could not be read (`context/business.md`).

A new designed page takes four things: its address in `inc/links.php`, its line in `inc/pages.php`, a file named `page-<address>.php`, and a comparison in `tests/`.

### The legal text
The four policies are the previous website's, word for word (Terms 2,292 words, Privacy 1,440, Cancellation 2,119, Refund 1,144). What differs, all of it for the owner to confirm:
- **Left out:** the big heading above each policy (the page title replaces it); the policy's title where it was repeated; on Privacy, a line "Effective Date: 01/02/2025" that disagreed with the version line under it (01 August 2026); on Cancellation and Refund, an "Effective Date" line that only repeated the version line; on Cancellation, an opening sentence left over from the Privacy Policy ("This Privacy Policy explains how…").
- **Repaired:** in Terms, the heading "6. Acceptable use and conduc" (now "conduct") and two missing spaces after a full stop; in Privacy, a missing space ("7925,collects").
- **Written differently:** the version line used upright bars or middle dots between its parts and now uses full stops; the three column names of the Privacy table lost the commas between them.
- **Held back:** Terms, section 7, gives a personal email address for the safeguarding contact. It shows as "[email address to be confirmed]" until the owner says which address to publish. **This must be filled in before the public site opens.**
- **Unchanged, but out of date:** every policy gives the old WhatsApp number (067 248 6493), and Terms, section 18, gives the old website address. Terms also names an "AI in Learning and Teaching Policy" as part of the agreement; the previous website has no such page.
- Layout only: numbered headings became headings, "2.1"-style lines became sub-headings, each Summary sits in a white box, and the Privacy table stacks on a phone with the column name above each cell.

## The plugin
`wp-content/plugins/sciencexperts/`. It does not need switching on: the theme loads it. If it is switched on under Plugins as well, nothing changes.

| File | What it does |
|---|---|
| `sciencexperts.php` | Loads the files below, once. |
| `inc/helpers.php` | What the forms share: reading what was typed, the checks that a person sent the form (a hidden box that must stay empty, and a signed time: at least 3 seconds and at most a day since the page was drawn), a limit per connection per hour (60 registrations, 30 package orders, 10 messages), and taking a Proof of Payment file (PDF, JPG or PNG, 8 MB at most, saved under a random name in `uploads/sxp-proofs/`). |
| `inc/settings.php` | The screen **Registrations, Settings** in WP Admin: the banking details shown for an EFT, the address new registrations and messages are emailed to, and the Paystack Secret key. |
| `inc/registrations.php` | The records. One private record per registration, listed under **Registrations** in WP Admin for administrators only: the learner's and parent's details, how the fee was paid, where it stands (Awaiting Payment, Proof Uploaded To Check, Paid Online, Confirmed by Staff) and a link to the Proof of Payment. Staff change one thing: the fee's status, after checking a proof against the bank account. |
| `inc/paystack.php` | Two calls to Paystack: start a payment, and ask what happened to it. |
| `inc/mail.php` | The emails, as plain text: "You are registered for 2027" to the parent and the learner, and a note to us for each registration and each proof sent by someone already registered. |
| `inc/register.php` | The Register page's work, step by step. |
| `inc/orders.php` | Package orders. One private record each time someone chooses a package, a grade and subjects, listed under **Registrations, Package Orders** in WP Admin for administrators only: the package and its price, the grade and subjects, who filled in the form, the account holder, whether a registration was found under the same learner email, and where the payment stands (Awaiting Payment, Paid, Cancelled). |
| `inc/choose.php` | The work of Choose Subjects (the steps, the checks, saving the order) and of Checkout (finding the order its code stands for). |
| `inc/contact.php` | The Contact Us form's work. |

### How a registration goes
- **No, not registered yet.** The form is checked (every box filled, emails that look like emails, numbers of at least 10 digits, the tick box). Then the fee:
  - **Pay Online.** The registration is saved as Awaiting Payment, Paystack is asked for a payment page for the fee from `inc/facts.php`, and the person is sent there. Back on our page, the site asks Paystack what happened. It counts as paid only when Paystack itself says success, for the full fee, in rand, for the payment the site started. Nothing in the address the person comes back with is trusted. Paid: the record becomes Paid Online and the emails go out. Not paid: the person lands on the fee step again with one line saying so, and can try again or switch to EFT without filling the form in again. Each try has its own reference and all of them are kept, so a payment finished on an earlier try is still found. If the person pays and closes the page before coming back, the site asks Paystack again by itself 15 minutes later, and once more an hour after that.
  - **Pay by EFT and Upload Proof.** The Proof of Payment is saved, the record becomes Proof Uploaded, the emails go out, and staff confirm it later.
- **Yes, already registered.** The email and a Proof of Payment. The file is saved and we are emailed; the person goes on to the packages. An email we do not know (someone from the previous website) gets a new record marked as such for staff to match. Whether the email is known is never shown.
- A learner email that already has a settled 2027 registration is not registered or charged twice: the form says so and points to Yes.
- Every registration gets a long random code that sits in its owner's address (`?r=…`). It is what lets a person come back from Paystack, or come back to pay, without typing everything again. The pages it opens show no personal details.
- No account is made at registration. The learner's and parent's log ins come with the package purchase (step 5).

### How choosing a package goes
- The Select button of a package opens Choose Subjects for that package. Nothing is saved while the person moves between the steps.
- From the summary the form is sent once. The server checks everything again: who is filling it in, the names and emails, that the grade can take the package, and that exactly as many subjects were chosen as the package holds, all from that grade's own list. The price is the package's own (`inc/facts.php`), never a figure that came with the form.
- The choice is saved as a package order at **Awaiting Payment**, with a long random code, and the person goes to Checkout at `/package-checkout/?o=<code>`. When a registration for the year exists under the same learner email, the order is linked to it; when none exists the order is still saved (families from the previous website are not in our records yet) and staff see "No registration found".
- Back on Checkout returns to the summary with everything as it was saved. Sending it again changes the same order: one sitting, one order. An order that is Paid or Cancelled can no longer be changed.
- **Checkout does not take money yet.** No email goes out for an order and no account or enrolment is made. Staff can set an order to Paid by hand; that changes only what the person sees on their Checkout page.
- Checkout shows the subjects and the total, never a name or an email address. The summary a person comes back to does show what they typed, to whoever holds the code; both pages ask search engines to leave them out and are never saved as a copy.

### What the owner fills in
WP Admin, **Registrations**, **Settings**:
1. Bank, Account Name, Account Number and, if wanted, Branch Code. Until then the fee step shows "TBD".
2. The email address that should hear about new registrations and messages. Left empty, it is the site's admin address.
3. The Paystack Secret key. **Test key on the staging site, Live key on the real site only.** Until a key is saved, "Pay Online" is switched off and EFT is the only choice. With a Test key the fee step says "Test mode. No real payment is taken online."

The key is kept in the site's own settings, is never shown again once saved, and is sent nowhere but Paystack. This plugin does not use Tutor LMS's Paystack settings or its webhook address; the fee needs neither.


## One source for the look
While the mock is still in use, the public pages' styles and script have one source: `mock/styles.css` and `mock/partials/scripts.html`.
- Change the look there, run `python3 mock/build.py` and `python3 site/build.py`, and both the mock and the theme follow.
- `site/build.py` also copies the fonts and pictures the built pages use. Large PNG pictures are saved as WebP (1.3 MB became about 70 KB each).
- The page's HTML is not shared: a change to Home's wording is made in `mock/templates/index.html` and in `front-page.php`.
- Once the mock is retired, the theme keeps its copies and `build.py` goes.

## How the code reaches the site
WordPress.com's GitHub Deployments, in advanced mode.
1. A push to `main` runs `.github/workflows/wpcom.yml` on GitHub.
2. It checks that the theme has the mock's latest styles and that no PHP file has a syntax error. If either check fails, nothing is sent.
3. It packs the contents of `site/wp-content` into a bundle named `wpcom`. The name is fixed by WordPress.com. Nothing else in the repository is packed.
4. WordPress.com copies the bundle into `/wp-content` on the site and merges it with what is there. Other themes and plugins on the site are left alone.

Two connections, one per site:
| Site | Deploys | Why |
|---|---|---|
| Staging (the private test copy) | Automatically on every push. **Connected on 9 Dec.** | To look at each change straight away. |
| Production (sciencexperts.co.za) | Only when the owner presses "Trigger manual deployment". **Not connected yet.** | Nothing reaches the public site unseen. |

Settings for both connections: branch `main`, destination directory `/wp-content`, deployment mode Advanced, workflow file `wpcom.yml`.

## The owner's set-up, done once
Create the staging site (done 9 Dec):
1. Open the Hosting Dashboard at my.wordpress.com and click the site's title.
2. Click the **Production** drop-down under the title and choose **+ Add staging site**. It takes a few minutes.

Connect this repository to a site (staging done 9 Dec; production later, with automatic deployments off):
1. In the same drop-down, switch to the site.
2. In the left sidebar choose **Deployments**, then **Go to repositories**, then **Connect repository**.
3. Click **Install the WordPress.com app**. On GitHub, click **Authorize WordPress.com for Developers**, pick the account, choose **Only select repositories**, pick `sxpwebsite`, click **Install**.
4. Back on WordPress.com, click **Select** next to `sxpwebsite`.
5. Set the options in the table above and click **Connect**.
6. Start the first deployment: the three dots beside the repository, then **Trigger manual deployment**. Wait for "Deployed".

Switch the theme on, once per site: WP Admin, Appearance, Themes, hover ScienceXperts, **Activate**. On staging first. On production only when the pages are ready.

Fill in the registration settings, once per site: WP Admin, Registrations, Settings (see "What the owner fills in" above).

## Rules
- **No secrets here.** The repository is public. Licence keys, payment keys and passwords are typed into the site by the owner and never written in a file.
- The Paystack key lives in the site's database. Copying the database from one site to the other (WordPress.com's sync) copies the key with it: after a sync, check under Registrations, Settings that staging still has a Test key and production a Live one.
- Proof of Payment files are personal. They sit in the site's uploads folder under names nobody can guess, and are linked only from the registration's own screen. They are not behind a log in: anyone given the exact address could open the file. **To settle before the public site opens** (below).
- Tutor LMS makes pages of its own at `/dashboard/`, `/cart/`, `/checkout/`, `/student-registration/` and `/instructor-registration/`, and fills them itself. No page of ours takes one of those addresses and no theme file is named `page-<one of them>.php`: WordPress would show our file in place of Tutor LMS's page. (Our package Checkout was first built at `/checkout/` on 10 Dec and moved to `/package-checkout/` before it was sent to the site, for this reason.)
- Removing a file here does not always remove it from the site (deployments merge). Check on the site when a file is deleted or renamed.
- Staging and production can be synced in both directions on WordPress.com. Syncing the database replaces the other site's users, so once real members exist, the database is never synced from staging to production. Code goes through deployments; content is made on production.
- Tutor LMS Pro's licence is for one site. The staging copy carries the same key under a different address and may show "Invalid domain". **To check with Themeum** before relying on Pro features on staging.

## Checks before a push
`bash site/tests/run.sh [folder for screenshots]` does all of this:
- the theme has the mock's latest styles, and every PHP file is free of syntax errors;
- the pages render without a PHP notice through `tests/shim.php`, a small stand-in for the WordPress functions the theme calls;
- `tests/compare-home.js` lays the theme's Home beside the mock's at five screen sizes: the same boxes in the same places, the same text, every picture loaded, the menus and the CAPS and IEB switch working, the header and menu clear of the staff toolbar, and no page still linking to a mock file.
- `tests/login-cases.js` sends the Log In page 21 kinds of visit through the stand-in and checks what comes back: a right password leads to the dashboard, staff to the admin area, an address on another site is ignored, a wrong password and an unknown email get the same words, the password is never printed back, typed code is not run, a reset link is asked of WordPress, and an unknown email gets the same "Check Your Email" as a known one;
- `tests/compare-login.js` lays the theme's Log In beside the mock's for the three steps, and checks the Parent, Learner and Tutor switch, Show and Hide, the steps with JavaScript off, the message after a wrong password, and that the page fits one laptop screen, with the staff toolbar too;
- `tests/check-legal.js` looks at the four legal pages at five screen sizes (there is no mock to compare with): the title, the words on the page being the words of the file in `content/`, one centred column with nothing sticking out, the Privacy table in columns on a laptop and stacked on a phone, and the footer leading to all four pages;
- `tests/check-about.js` does the same for About Us: the headings, two people in the executive team and nine tutors, every photo loaded and square, cards in a row the same height, and "Our Team" in the footer leading to the team part;
- `tests/register-cases.js` plays 27 stories (153 visits) through the stand-in for Register and Contact Us, each on an empty site, with a stand-in for Paystack: what is saved, which emails go out and to whom, what Paystack is asked (the amount in cents, rand, our own reference, the address to come back to), that only Paystack's own "success" for the full fee in rand counts as paid, that a reference in the address is ignored, that a payment finished on an earlier try (left open in another tab) is still found, that nothing is emailed twice, the later check for a page that was closed, the file rules, the hidden box, the time check and the hourly limit, that typed code is never printed as code, and that no page prints a key or personal details;
- `tests/compare-register.js` lays the theme's Register beside the mock's, step by step at five screen sizes, then checks what only the theme has: the lines under the boxes, Enter and the browser's Back button, the file's name, that nothing is sent while something is missing and exactly what is sent when all is right, the pages the server answers with after a problem, the fee step with no key and with a test key, and the page with JavaScript off (`tests/render-register.js` draws those pages);
- `tests/choose-cases.js` plays 10 stories (84 visits) through the stand-in for Choose Subjects and Checkout: that no page of ours sits at an address Tutor LMS uses, the steps one button at a time as they work with JavaScript off, the lines after an empty or wrong box, one subject too few or too many or from another grade, a grade that cannot take the package, what is saved (the package's own price whatever the form says, the subjects in the grade's order, the link to a registration), the hidden box and the time check, the 31st order in an hour, Checkout for a known and an unknown code, coming back to change a saved choice (one order, changed), and an order that is Paid or Cancelled;
- `tests/compare-choose.js` lays the theme's Choose Subjects and Checkout beside the mock's, step by step at five screen sizes (who, the details for a parent and for a learner, the grade, the subjects with none, one and all chosen, the summary, Checkout, "Payment successful", and IEB 3 subjects with two grades switched off), then checks what only the theme has: the lines under the boxes, Enter, the browser's Back and Forward buttons, that a third subject is not taken, exactly what the form sends and that it is sent once, the pages the server answers with, the details fitting one laptop screen, and the first step and a server-drawn step with JavaScript off;
- `tests/check-contact.js` looks at Contact Us at five screen sizes: the details and their links, the form, the lines after a problem, the thank you after sending;
- `tests/compare-packages.js` does the same for 2027 Packages, for CAPS and for IEB, and checks the switch, the address following it, the page with JavaScript off, and the sale date line: there on 14 Dec, gone on 15 Dec, both by the server's date and by the visitor's clock.

**What this does not prove.** The stand-in is not WordPress. A real WordPress could not be run in Claude's session on 9 Dec (a safety check stopped it), so how the theme behaves inside WordPress, beside Tutor LMS and WordPress.com's own additions, is checked on the staging site by looking at it. Home passed that look on 10 Dec (the owner: "its showing"), and 2027 Packages the same day ("I see the packages"). **Log In has only been tried against the stand-in's two made-up accounts.** A real log in, a real reset email and where each kind of account lands are checked on the staging site. **About Us and the four legal pages (10 Dec) have not been seen on the staging site yet**; whether the site already had a draft "Privacy Policy" page, and so whether `/privacy-policy/` opens, is the first thing to look at there.

**Register and Contact Us (10 Dec) have never run inside WordPress.** The plugin was written against WordPress's own source and tried only with the stand-in, and the stand-in for Paystack answers the way the plugin expects. To prove on the staging site, in this order:
1. Registrations and its Settings screen show in WP Admin, and the settings save.
2. A registration by EFT with a real PDF or photo: the "Registration Successful" step, the two emails, the record, and the link to the file.
3. With a Paystack **Test** key: Pay Online leads to Paystack's page, a test card brings the person back to "Registration Successful", and the record says Paid Online. Then a declined test card: back on the fee step with the line "The payment did not go through".
4. The Contact Us form reaches the inbox, and Reply answers the sender.
5. **Choose Subjects and Checkout** (10 Dec, also never run inside WordPress): on 2027 Packages, Select opens the first step; the steps lead to the summary; "Pay with Paystack" on the summary leads to Checkout with the right subjects and total and the payment button switched off; Back returns to the summary; and the choice is listed under Registrations, Package Orders in WP Admin.

**The owner put step 3 off on 10 Dec** ("we'll come back to this remind me") and asked for the other pages first. Claude reminds the owner at the end of each report until the test payment has been made (`STATUS.md`).

The Paystack part was written on 10 Dec without its documentation, which could not be opened from Claude's session (the site answered with a robot check): two calls, `transaction/initialize` and `transaction/verify`, as they were known to Claude. Step 3 is the proof. Whether WordPress.com keeps a saved copy of `/register/` for visitors despite the page asking not to be saved is also seen there: if it does, a form sent from a day-old copy is refused once with "Something went wrong while sending the form. Please try again." and works on the second try.

After a push: the repository's Actions tab on GitHub shows the "Publish Website" run, and Deployments on WordPress.com shows "Deployed".

## To settle before the public site opens
- The two Home sentences that end "from 15 Dec 2026" (step 2 of How To Join, and the closing band). The owner has not said whether those words go on that day too.
- The site's own Timezone setting (Settings, General). The theme does not depend on it, but Tutor LMS will show lesson and payment times by it.
- Log In, what is not ours yet: the page a reset email leads to ("set a new password") is WordPress's own screen, or Tutor LMS's when its own login is switched on in its settings; the emails are WordPress's; Tutor LMS still shows its own log in form on its dashboard page to someone not logged in; `wp-login.php` is left as it is for staff. To bring into our look with the dashboard (step 4) and the emails (step 7).
- Log In takes an email, not a username. Nothing limits how many reset emails can be asked for one address (the same as WordPress's own form).
- Links with no destination yet (they are `#`): Instagram, Groups, and the six subject links in the footer.
- A page the menu and footer link to that does not exist yet: Join Our Team (it waits for the owner's text). Its address in `inc/links.php`, and those of Register, Contact Us, Choose Subjects (`/choose-subjects/`) and Checkout (`/package-checkout/`), are **Proposed**. About Us and three legal pages keep the address they had on the previous website (`/about-us`, `/terms-and-conditions`, `/privacy-policy`, `/refund-policy`), so old links keep working once the old domain points here. The Cancellation Policy was at `/copy-of-privacy-policy` and is now at `/cancellation-policy/`; a redirect from the old address is still to add.
- The legal text: the safeguarding email address, the old WhatsApp number, the old website address and the missing AI policy (see "The legal text" above).
- Register: the banking details (the fee step shows "TBD" until they are saved); the Paystack Live key on the real site; whether learner and parent may give the same email address (allowed now); whether a registration by EFT should wait for staff to confirm before the person can buy a package (not now: a proof is enough to go on).
- Checkout: the monthly payment itself (step 5). Until it is built the button stays switched off. Its "Payment successful" step promises a receipt by email, a link for the learner to set a password and classes ready in the dashboard: none of that exists yet (steps 4 and 5), so no order may be marked Paid on the real site before then. "Go to my dashboard" leads to Log In for now.
- Choose Subjects, for the owner to confirm: the line and the switched-off buttons for a package a grade cannot take ("IEB Grade 10 and Grade 11 do not have 3 subjects, so this package is for Grade 12."); whether someone with no registration under that learner email may still choose a package (allowed now, staff see "No registration found"); and whether the summary keeps "Billed monthly through Paystack. Cancel anytime." (`STATUS.md`, the sale date question).
- Proof of Payment files are not behind a log in (see "Rules"). Before real registrations: serve them through a page that asks for a staff log in, or move them out of the public uploads folder.
- Emails from the site ("You are registered", the notes to us, the contact form) go out as WordPress sends them, from the site's default sender. A proper sender address on sciencexperts.co.za and a sending service come with step 7 (`plan/tech-stack.md`).
- Contact Us: the page's wording and look are Claude's, **Proposed**. It shows the Gmail address and "Observatory, Cape Town" from the previous website.
- The contact form and the registration form are guarded against programs by a hidden box, a time check and an hourly limit per connection. No CAPTCHA. Add one only if junk arrives.
- About Us, for the owner to confirm: the photo above Thabiso Masuku's name is a file named after Ndumiso on the previous website, and his words are the same as Kamogelo Mokale's; three tutors have no real photo (Yurisha Govender, Arthur Lukhozi, Ndumiso Mtambo; the previous website showed a stock picture and two drawn avatars, which were not carried over); Our Story says "We currently tutor on weekends" and mentions 1-on-1 private tutoring, while the 2027 packages are group classes running through the week.
- The site's title is still the name WordPress.com gave it. Set it under Settings, General, with the tagline and the site icon.
- A description for search engines on Home, and a check for a second one added by Jetpack.
- The plain page loads the block editor's styles beside ours. Look at Tutor LMS's pages for clashes when they are built. (The legal pages and About Us are designed pages and do not load them.)

Sources (read 9 Dec 2026): [Deploy from GitHub to WordPress.com](https://wordpress.com/support/github-deployments/), [Workflow recipes](https://wordpress.com/support/github-deployments/workflow-recipes/), [Troubleshooting GitHub Deployments](https://wordpress.com/support/github-deployments/troubleshooting-github-deployments/), [Create a staging site](https://wordpress.com/support/how-to-create-a-staging-site/).
