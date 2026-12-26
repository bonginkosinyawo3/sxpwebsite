# Brand and visual identity

The logo, the colours and the fonts. How they are applied (space, gradients, shadows, corners, components) is in `context/design-style.md`.
Last consolidated: 2026-12-07.

## Design principles (confirmed)
- **Minimalism and intent.** Every element must have a clear purpose. Nothing decorative for its own sake.
- Keep the simplicity and flow of the current Wix home page; raise the craft (Wix limits made it crude).

## Owner's words (2026-12-05)
- Spacious, big and clearly visible fonts, consistent fonts, "low stimulating".
- Modern but simplistic; **not an AI-looking website**: no busy moving graphics, nothing happening all at once.
- Each section says one thing (the older Zoom site did this well).
- Appreciates simplicity down to the buttons (MKBHD).
- Natural, soft speaking tone, like the current home page.

## Logo (confirmed)
- Vector file taken from the live site: `assets/logo-from-wix.svg` (graduation cap over an open book, "ScienceXperts" wordmark, "eTutoring Programme" tagline).
- The owner may still send an original file; if so, it replaces this one.

## Site icon (owner, 26 Dec)
The small picture a browser tab, a bookmark and a phone's home screen show for the site. The owner's words: "the sciencexperts.co.za website still has wordpress icon, change that to ours with an outline blue border slightly curved corners", then "the logo must include our name as well".
- **As built:** the whole logo (cap, pages, "ScienceXperts", "eTutoring Programme") on white, inside an outline in the main blue with slightly curved corners.
- **One exception, Proposed:** a browser tab shows the icon 16 pixels wide, where the name is too small to read and turns into a grey smudge. That one size shows the cap and pages alone, larger, in the same blue outline. Bookmarks, the home screen of an iPhone, iPad or Android phone, and WP Admin show the logo with the name.
- Drawn from `mock/img/logo.svg` by `assets/site-icon.js` (its first lines say how to run it); the four sizes live in the theme's `assets/img/icons/`. How the site uses them: `site/README.md`.
- The directors can still choose another icon in WP Admin (Settings, General, Site Icon): one chosen there comes first.

## Logo colours (exact, from the SVG)
| Name | Hex | Used in logo for |
|---|---|---|
| Navy | #373951 | Wordmark |
| Logo blue | #3084B5 | Cap, left page |
| Teal | #25BDBE | Right page |
| Sky blue | #45B0E5 | Cap highlight |

## Owner's direction on colour (confirmed)
- The **website's colours lead over the logo accents**. The logo's teal and sky blue are used sparingly or not at all.
- Indigo and bright blue are kept (owner's call).
- Dashboard buttons moved to the darker main blue on 6 Dec, at the owner's request. Public-page buttons still use the bright blue; the owner has not asked to change them.

## Colours in use (as built in the mock, confirmed through feedback)
| Name | Hex | Role |
|---|---|---|
| Ink | #373951 | Body text, dark headings |
| Muted | #5F617A | Secondary text |
| Deep blue | #19578F | Page headings, button hover, start of progress bars |
| Main blue | #2A72B2 | Dashboard buttons, links, ticks, line icons, end of progress bars |
| Bright blue | #008AFC | Buttons on the public pages (Register, Continue, Select); on the dashboard, small highlights only: active tab, current-lesson dot, today on the timetable |
| Indigo | #4A4BF9 | Accents: play button, text on the white hero button |
| Periwinkle | #6D9EFB | Background glow only |
| Lavender | #9293FF | Background glow only |
| Pale blue | #F2F7FF | Soft panels, selected rows |
| Line | #DFE6F2 | Borders and dividers |
| Focus blue | #3B84C7 | Field outline when focused |

Dashboard surfaces:
| Use | Colours |
|---|---|
| Page background | #FBFCFF fading to #F5F8FD |
| Next live lesson box | #7274EF fading to #7B85F1, white text |
| Subject squares and timetable squares | One colour per subject, see "Subject colours" below |
| Progress bar | #19578F fading to #2A72B2 on a #EAEFFA track |
| Done pill | #E9F1FB with main blue text and tick |
| Disabled button | #E6EBF4 with #9AA3B8 text |

## Subject colours (owner, 2026-12-09)
The owner chose the colour of each subject: "maths- blue, physics - purple, life science - green, accounting - red, geo - brownish yellow/yellow brown or gold, economics - pink". The exact shades below are Claude's, **Proposed**: soft, close in strength to each other, and dark enough for a white letter (contrast measured for white text; 3:1 is the mark for large bold letters).
| Subject | Colour | Hex | Fades to | White letter |
|---|---|---|---|---|
| Mathematics | Blue | #3F86DC | #4E90DF | 3.7:1 |
| Physical Sciences | Purple | #8A63D2 | #936FD6 | 4.4:1 |
| Life Sciences | Green | #3D9F70 | #4DA77B | 3.3:1 |
| Accounting | Red | #D85A5A | #DB6767 | 3.8:1 |
| Geography | Gold (brownish yellow) | #B98A2E | #BF933F | 3.1:1 |
| Economics | Pink | #D9619E | #DC6EA6 | 3.4:1 |
- Where they show: the course square (home, My Courses, class details, subscription, announcements) and the small square beside each subject on the timetable.
- The mock holds the same values in `mock/data.js` (`SXP.courses`). Economics has no course in the mock yet, so its colour is not on screen there.
- A subject colour marks the subject only. It is never used for a button, a state or a notice.

The first colour proposal (`assets/palette-proposal-v1.png`) is kept as history only.

## Readability (contrast measured for white text)
| Background | Contrast | Verdict |
|---|---|---|
| Main blue #2A72B2 | 5.1:1 | Passes for all text. The dashboard button colour. |
| Deep blue #19578F | 7.5:1 | Passes for all text |
| Bright blue #008AFC | 3.5:1 | Large text only. Public buttons use large bold labels, which qualifies. |
| Next live lesson box | 3.3 to 3.9:1 | Fine for its large heading; a little low for the two small lines under it. Darken the box slightly if anyone finds them hard to read. |
| Life Sciences tile | 2.9:1 | Only acceptable for the single large letter and short bold labels |
- Logo blue #3084B5 fails with white text (4.1:1), so it is not a button colour.
- Teal and sky blue are never used for text on white (2.3 to 2.4:1).
- Never put body text on periwinkle or lavender glow (about 2.7:1).

## Typography (confirmed)
- **Dashboard and log in page: Atkinson Hyperlegible** (owner, 9 Dec: "Atkinson is what i'll go with", then "you can chnge the login page to atkinson"), in its current version Atkinson Hyperlegible Next. Free under the SIL Open Font Licence, served from the site's own files. Weights in use: Regular 400, Semi Bold 600 and Bold 700, plus italics. Stack: `"Atkinson Hyperlegible Next", Arial, Helvetica, "Liberation Sans", sans-serif`. Its zero has a slash through it, which shows in times and prices.
- **Public pages: Arial**, matching the current site: `Arial, Helvetica, "Liberation Sans", sans-serif`. Asked whether the public pages, the log in page and the timetable PDF should follow, the owner changed the log in page only.
- Body 19px on public pages, 18px on the dashboard; line height 1.6.
- Headings bold, tight line height (about 1.12 to 1.25).
- League Spartan and Inter were the first proposal and are not used.

## Shape values (as built)
| Element | Corner radius |
|---|---|
| Buttons, small controls | 12px on public pages and Log In, 10px in the dashboard (owner, 26 Dec) |
| Public cards and form panels | 18px |
| Dashboard cards | 22px |
| Course cards | 16px |
| Form fields | 10px |
