# The mock: how it is built

A clickable static mock of the new site, used to agree the design with the owner. It is not the final build (see `plan/tech-stack.md`).

## Build
- Edit `templates/*.html` and `partials/*.html`. Never edit the built pages in this folder directly.
- Run `cd mock && python3 build.py`. Each template is assembled: `{{name}}` becomes `partials/name.html`, and `<a data-page="x|y" ` gets `class="active"` on the pages named x or y.
- `data.js` holds the shared sample data (global `SXP`). "Today" is fixed at Tuesday 9 February 2027, 14:10, so time-based states are repeatable. Prices mirror `context/offer.md`.
- `styles.css` is loaded on every page. `dash.css` adds the dashboard styles and applies under `body.dash`.

## Pages
| Page | What it is |
|---|---|
| `index.html` | Home |
| `register.html` | Registration flow |
| `plans.html` | Packages with the CAPS / IEB switch |
| `plan-form.html`, `checkout.html` | Plan form and payment mock |
| `login.html` | Log in with the role switch and forgot-password steps. Stands alone: `body.auth`, no header, footer or `{{scripts}}` partial (that script needs the header) |
| `dashboard.html` | Learner home (add `?notour` to skip the first-visit tour) |
| `courses.html`, `course.html` | My Courses, and the immersive course page |
| `live.html`, `timetable.html` | Upcoming Live Lessons, and Timetable For The Week |

## Check, then publish
1. Open each changed page in a headless browser at 1440×900 and 390×844, look at the screenshot, and confirm there are no script errors.
2. Commit and push to `main`.
3. Republish the changed files to the owner's private artifact page, titled "ScienceXperts eTutoring — website mock". Read its live version first. Partials are inlined, so a changed partial means republishing every page that includes it.

## Temporary pieces
- `partials/dash-tabbar.html` holds a "Bar Design" chooser (phone only) that sets `body[data-bar]` to `now`, `a`, `b`, `c`, `d` or `e` and remembers it. The designs are at the end of `dash.css`. Once the owner picks one, make it the default bar and delete the chooser, its script and the other designs.

## Traps already hit
- `.courses.big` out-ranks `.courses`, so any phone rule for the grid must name both.
- **`styles.css` leaks into the dashboard.** Its rules for `section`, `.card`, `.card h3`, `.card .btn`, `.back` and `.menu` have all caused odd spacing or hidden content. Scope dashboard rules with `body.dash …` and check the computed style when something looks off.
- **Do not reuse a component class as a page or state class on `body`.** `.course` and `.menu` on `body` both broke the course page. The course page uses `cpage`; states are `nav-open` and `focus`.
- **Unused fonts.** The League Spartan and Inter files in `fonts/`, and their `@font-face` rules in `styles.css`, are left over from the first proposal. The site uses Arial. They can be removed.
