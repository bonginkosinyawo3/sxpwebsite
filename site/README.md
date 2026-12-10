# The live site: how its code is kept and sent to WordPress.com

The live site runs on WordPress.com with Tutor LMS Pro (`plan/tech-stack.md`). This folder holds the code we write for it. Wording that staff edit, courses, members and settings live on the site itself, not here.

Status: **working since 9 Dec 2026.** The first deployment to the staging site succeeded that day (the owner saw the theme listed).

## What is here
| Path | What it is |
|---|---|
| `wp-content/themes/sciencexperts/` | The theme: the look of the public pages and, later, of the dashboard. |
| `wp-content/plugins/sciencexperts/` | The plugin: the parts Tutor LMS does not have (parent accounts, timetable, live lessons, Resources and so on). Empty for now. |
| `build.py` | Copies the shared look from the mock into the theme (see "One source for the look"). |
| `tests/` | The checks run before a push (see "Checks before a push"). Not sent to the site. |

`wp-content` mirrors the folder of the same name on the site. Anything put inside it is copied to the site, so notes and scratch files stay out of it.

## The theme
| File | What it does |
|---|---|
| `style.css` | Only the lines WordPress reads (name, version). No styles. |
| `functions.php` | Set-up, and which styles and scripts load. |
| `inc/facts.php` | The figures and contact details the pages show (fee, the packages and their prices, dates, phone, the subjects per grade). Home's "from" prices are worked out from the package list. `sxp_on_sale()` says whether the sale date has come; from that day the line that announces it is left out (`context/offer.md`). They mirror `context/offer.md` and `context/business.md`. **Change a figure here, never in a page.** |
| `inc/links.php` | Every address the theme links to. A page not built yet already has its address, and shows "Page Not Found" until it is built. |
| `inc/pages.php` | The list of pages the theme needs on the site. A missing one is added to the site's Pages list by itself, once, with empty content: the design and wording come from the theme's file. A page that is there already as a draft is published instead (a new WordPress site comes with a draft "Privacy Policy", which would otherwise hold that address and show "Page Not Found"); what the draft says is not shown and not changed. |
| `header.php`, `footer.php` | The header bar, the menu drawer and the footer. From `mock/partials/`. |
| `front-page.php` | Home. From `mock/templates/index.html`. |
| `page-packages.php`, `assets/js/packages.js` | 2027 Packages, at `/packages/`. From `mock/templates/plans.html`. The theme prints the CAPS and the IEB cards and shows one set; `?curric=IEB` opens on IEB, also with JavaScript off. |
| `page-log-in.php`, `inc/login.php`, `assets/js/login.js` | Log In, at `/log-in/`. From `mock/templates/login.html`. The page holds three steps and shows one: the log in form, "Forgot Your Password?" and "Check Your Email". `inc/login.php` does the work with WordPress's own functions (`wp_signon()`, `retrieve_password()`), so the site's login protection still applies. `?as=parent` chooses the role in the title; the account decides where the person lands: staff in the admin area, everyone else on Tutor LMS's dashboard page. |
| `page-about-us.php`, `inc/team.php`, `assets/img/team/` | About Us, at `/about-us/`: Our Story, Our Approach and the team. No mock: built straight from the previous website's page, words unchanged. The people, their words and their photos are listed in `inc/team.php`. Photos are the real ones from the previous website, saved as 400px squares; a person without one shows the first letter of their name. "Our Team" in the footer leads to the team part (`/about-us/#team`). |
| `page-terms-and-conditions.php`, `page-privacy-policy.php`, `page-cancellation-policy.php`, `page-refund-policy.php`, `inc/legal.php`, `content/` | The four legal pages. Each page file is two lines; `inc/legal.php` draws the page (a title and one column of text) and prints the policy's text from `content/<address>.html`. **The text was carried over from the previous website by a script on 10 Dec 2026 and checked word for word**; what was changed on the way is listed under "The legal text" below. To change a policy, edit its file in `content/`. |
| `header-auth.php`, `footer-auth.php` | The top and end of a page that stands alone, without the site's header, menu and footer. Used by Log In. |
| `index.php` | The plain page: title and content. Used by any page with no design of its own yet, including the pages Tutor LMS made. |
| `404.php` | "Page Not Found". |
| `assets/css/wp.css` | Styles written by hand for the theme alone: room for the staff toolbar, the plain page, and the pages that have no mock (the legal pages, About Us). |
| `assets/css/site.css`, `assets/js/site.js`, `assets/fonts/`, `assets/img/` | Copies made by `build.py`. Do not edit them. |

Pages built so far: **Home** (9 Dec), **2027 Packages**, **Log In**, **About Us** and the four legal pages, **Terms & Conditions**, **Privacy Policy**, **Cancellation Policy** and **Refund Policy** (10 Dec). Next: Register, the plan form and checkout, which need accounts and payment behind them (`plan/tech-stack.md`, steps 3 to 5). Contact Us and Join Our Team wait for the owner's answers (`STATUS.md`).

A new designed page takes four things: its address in `inc/links.php`, its line in `inc/pages.php`, a file named `page-<address>.php`, and a comparison in `tests/`.

### The legal text
The four policies are the previous website's, word for word (Terms 2,292 words, Privacy 1,440, Cancellation 2,119, Refund 1,144). What differs, all of it for the owner to confirm:
- **Left out:** the big heading above each policy (the page title replaces it); the policy's title where it was repeated; on Privacy, a line "Effective Date: 01/02/2025" that disagreed with the version line under it (01 August 2026); on Cancellation and Refund, an "Effective Date" line that only repeated the version line; on Cancellation, an opening sentence left over from the Privacy Policy ("This Privacy Policy explains how…").
- **Repaired:** in Terms, the heading "6. Acceptable use and conduc" (now "conduct") and two missing spaces after a full stop; in Privacy, a missing space ("7925,collects").
- **Written differently:** the version line used upright bars or middle dots between its parts and now uses full stops; the three column names of the Privacy table lost the commas between them.
- **Held back:** Terms, section 7, gives a personal email address for the safeguarding contact. It shows as "[email address to be confirmed]" until the owner says which address to publish. **This must be filled in before the public site opens.**
- **Unchanged, but out of date:** every policy gives the old WhatsApp number (067 248 6493), and Terms, section 18, gives the old website address. Terms also names an "AI in Learning and Teaching Policy" as part of the agreement; the previous website has no such page.
- Layout only: numbered headings became headings, "2.1"-style lines became sub-headings, each Summary sits in a white box, and the Privacy table stacks on a phone with the column name above each cell.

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

## Rules
- **No secrets here.** The repository is public. Licence keys, payment keys and passwords are typed into the site by the owner and never written in a file.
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
- `tests/compare-packages.js` does the same for 2027 Packages, for CAPS and for IEB, and checks the switch, the address following it, the page with JavaScript off, and the sale date line: there on 14 Dec, gone on 15 Dec, both by the server's date and by the visitor's clock.

**What this does not prove.** The stand-in is not WordPress. A real WordPress could not be run in Claude's session on 9 Dec (a safety check stopped it), so how the theme behaves inside WordPress, beside Tutor LMS and WordPress.com's own additions, is checked on the staging site by looking at it. Home passed that look on 10 Dec (the owner: "its showing"), and 2027 Packages the same day ("I see the packages"). **Log In has only been tried against the stand-in's two made-up accounts.** A real log in, a real reset email and where each kind of account lands are checked on the staging site. **About Us and the four legal pages (10 Dec) have not been seen on the staging site yet**; whether the site already had a draft "Privacy Policy" page, and so whether `/privacy-policy/` opens, is the first thing to look at there.

After a push: the repository's Actions tab on GitHub shows the "Publish Website" run, and Deployments on WordPress.com shows "Deployed".

## To settle before the public site opens
- The two Home sentences that end "from 15 Dec 2026" (step 2 of How To Join, and the closing band). The owner has not said whether those words go on that day too.
- The site's own Timezone setting (Settings, General). The theme does not depend on it, but Tutor LMS will show lesson and payment times by it.
- Log In, what is not ours yet: the page a reset email leads to ("set a new password") is WordPress's own screen, or Tutor LMS's when its own login is switched on in its settings; the emails are WordPress's; Tutor LMS still shows its own log in form on its dashboard page to someone not logged in; `wp-login.php` is left as it is for staff. To bring into our look with the dashboard (step 4) and the emails (step 7).
- Log In takes an email, not a username. Nothing limits how many reset emails can be asked for one address (the same as WordPress's own form).
- Links with no destination yet (they are `#`): Instagram, Groups, and the six subject links in the footer.
- Pages the menu and footer link to that do not exist yet: Register, the page where subjects are chosen (`/choose-subjects/`), Join Our Team, Contact Us. Their addresses in `inc/links.php` are **Proposed**. About Us and three legal pages keep the address they had on the previous website (`/about-us`, `/terms-and-conditions`, `/privacy-policy`, `/refund-policy`), so old links keep working once the old domain points here. The Cancellation Policy was at `/copy-of-privacy-policy` and is now at `/cancellation-policy/`; a redirect from the old address is still to add.
- The legal text: the safeguarding email address, the old WhatsApp number, the old website address and the missing AI policy (see "The legal text" above).
- About Us, for the owner to confirm: the photo above Thabiso Masuku's name is a file named after Ndumiso on the previous website, and his words are the same as Kamogelo Mokale's; three tutors have no real photo (Yurisha Govender, Arthur Lukhozi, Ndumiso Mtambo; the previous website showed a stock picture and two drawn avatars, which were not carried over); Our Story says "We currently tutor on weekends" and mentions 1-on-1 private tutoring, while the 2027 packages are group classes running through the week.
- The site's title is still the name WordPress.com gave it. Set it under Settings, General, with the tagline and the site icon.
- A description for search engines on Home, and a check for a second one added by Jetpack.
- The plain page loads the block editor's styles beside ours. Look at Tutor LMS's pages for clashes when they are built. (The legal pages and About Us are designed pages and do not load them.)

Sources (read 9 Dec 2026): [Deploy from GitHub to WordPress.com](https://wordpress.com/support/github-deployments/), [Workflow recipes](https://wordpress.com/support/github-deployments/workflow-recipes/), [Troubleshooting GitHub Deployments](https://wordpress.com/support/github-deployments/troubleshooting-github-deployments/), [Create a staging site](https://wordpress.com/support/how-to-create-a-staging-site/).
