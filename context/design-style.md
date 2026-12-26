# Design style: how the site should look and feel

The owner's visual preferences, consolidated on 2026-12-07 from every feedback round.
Colour values, logo and fonts are in `context/brand.md`. Wording is in `context/tone-of-voice.md`.
Read this before styling anything. When a new preference appears, add it here in the same turn.

## The feel
- Minimal, intentional, spacious. "Low stimulating." Modern but simple, and professional.
- **Never AI-looking.** No busy or moving graphics, nothing happening all at once, no AI-generated images.
- One message and one action per section.
- Smooth and soft everywhere: gradients, shadows, edges, transitions.
- **The mock's set up comes first (owner, 10 Dec).** For a page already built in the mock, the live site follows the mock's set up: its steps, order, panels and buttons. This comes before the previous website's set up, now and for pages built later (`context/working-method.md`, section 8). A page the mock does not have borrows the mock's shared parts (header, footer, form panels, switch, buttons).
- The current Wix home page is the reference for the public site. Keep its character and flow; raise the craft. The hero stays close to the Wix hero because it makes the site look unique.

## Do not use (owner's call)
- **No small uppercase, letter-spaced labels above headings** (UPCOMING CLASS, NEXT LIVE LESSON). The owner says it looks like AI.
- **No middle-dot separators (·)** anywhere in text.
- No AI-generated images. Real photos only.
- No pill-shaped buttons, no heavy drop shadows, no vivid or high-contrast gradients, no glow rings on focus or tap.
- No green for "done" states; use blue. (Green is the Life Sciences subject colour only.)
- No clutter: tutor names on lessons, sub-text that repeats a heading, file sizes on resource rows, percentages beside progress bars.
- Removed from the public site: the cart, the "renew subscription" menu item, the demo video submission page (it belongs in the tutor application, step 2).

## Space and layout
- Generous padding inside cards and between sections. When unsure, add space, not elements.
- Nothing touches the edge of its card.
- Content starts high on the screen, not low.
- A form step, the log in box and similar panels fit on one laptop screen without scrolling. Use two columns if needed.
- On the registration, plan form and checkout pages the footer never shows on the first screen, on phone or laptop. The page is at least one full screen tall, with the content kept at the top. (The log in page has no footer at all, see below.)
- Sections that should stand alone (the closing "Secure Your Spot" band) get clear space above and below.
- Give the content the learner came for the full width (video, resources). Do not leave it in a small floating card.

## Type
- Dashboard and the log in page: Atkinson Hyperlegible (owner, 9 Dec), chosen from samples of seven fonts for how clearly it tells letters and numbers apart. Public pages: Arial, like the current site. One family per area, used consistently (`context/brand.md`).
- Regular for text, Semi Bold and Bold for labels and headings. No thin or light weights.
- Big and clearly readable: body 18 to 19px, large bold headings.
- Headings in deep blue. Body in ink. Secondary text in muted grey. The least important text is lighter still (lesson counts at about 70% strength).

## Colour in use
- The website blues lead. Logo teal and sky blue are used sparingly or not at all.
- **Each subject has its own colour (owner, 9 Dec):** Mathematics blue, Physical Sciences purple, Life Sciences green, Accounting red, Geography gold, Economics pink. Soft shades, values in `context/brand.md`. They mark the subject only (its square on cards, sheets, announcements and the timetable), never a button or a state.
- **Dashboard buttons are the main blue**, deeper blue on hover. The owner asked for darker buttons there twice. Public pages still use the bright blue for buttons and the owner has not asked to change them; whether they should match is an open question in `STATUS.md`.
- Progress bars: a dark blue fade from deep blue to main blue.
- Done states: a blue tick on a pale blue pill.
- One calm highlighted box per page (the next live lesson) in soft periwinkle. "Too overpowering" was the note when it was vivid.
- Decorative shapes (grade blobs) in pastel, lighter blues. No saturated fills.
- Dark sections use softened blues. Closing sections are light blue or white.
- Selected options are clear; unselected options are clearly greyed. Placeholder text is a lighter grey. Option boxes and cards are pure white.
- Disabled buttons look disabled: grey fill, grey text, not tappable.
- A link to a dashboard page that is not built yet (live site, 10 Dec, Claude's, **Proposed**): it stays in its place in the menu, in the disabled grey (`#9AA3B8`) with no fill, and cannot be tapped. Nothing is hidden, so the menu keeps the mock's shape while the pages arrive one by one.
- The course page on the live site (10 Dec): the mock's page. Added by Claude, **Proposed**, for what a tutor's lesson can hold that the mock's sample lessons do not: a numbered list, a bigger and a smaller heading, a link (main blue, underlined), a picture and a table inside the text, each in the page's own type and spacing. The recording's real player fills the mock's dark rounded frame. "Completed" keeps the mock's pale blue look but is not a button, because Tutor LMS cannot undo it.

## Gradients
- Page backgrounds are never flat white: always a very subtle gradient, like the current site.
- Every gradient is smooth and nearly flat: two close stops of one hue. The owner has asked to lessen, flatten or smoothen gradients in at least six rounds, so start subtle.
- Progress bars are the one exception and keep a visible fade.

## Shadows
- Soft, flat, barely visible. "The shading mustn't be too visible, make things look smooth."
- **Every box's shadow a little flatter and softer** (owner, 23 Dec: "flatten the shadows of all the boxes / blobs a bit not fully and soften the shadows"). Done the same day by one rule, on the public pages and in the dashboard: each shadow sits about two fifths closer to its box and is about three tenths lighter, with the same blur, so the order between them is kept. Not fully flat: a box still lifts a little off the page. Outlines and the lines inside a box are not shadows and were left as they were. A new box takes the shadow of the nearest box of its kind, never a darker one.
- The larger the surface, the flatter the shadow. A full work surface (the course page) has none.
- On phones the course page is two cards, the topics and the lesson content. Both carry the same very faint shadow, flatter than other dashboard cards (owner, 9 Dec: "flatten the shadows of the course topics and content a bit"). The topics card had the full card shadow before.
- Hero text shadow: soft light grey, never dark. Hero photo overlay: soft grey, neither too dark nor too bright.
- Text over photos gets a subtle shadow so it stays readable.

## Corners and edges
- Soft edges. Buttons are rounded rectangles with squarish corners, never pills: 12px on the public pages and the log in page, **10px in the dashboard** (owner, 26 Dec: "the dashboard buttons, decrease the edge/corner curvature just a bit"). One value sets it for every dashboard button (`body.dash{--r-btn:10px}` in `mock/dash.css`); the larger button in the learner's highlighted box went from 14px to 12px and the team's small shortcut buttons from 10px to 8px, each one step down like the rest.
- Cards 14 to 18px. **The owner asked for the corners "just a bit" squarer (26 Dec):** "reduce the corner roundness just a bit for the courses and modules, as well as the blobs and boxes on the dashboard". Dashboard cards and the highlighted box went from 22px to 18px (the team's pages from 18px to 16px); course cards and topic cards from 16px to 14px. Buttons stay 12px.
- Icon tiles and menu boxes have softened corners.

## Buttons and controls
- Flat, simple, short labels. One primary button per card or panel.
- A choice between two or three options is a sliding switch with a smooth gradient, placed at the top (CAPS / IEB; Parent / Learner / Tutor).
- Focus: no glow. The outline gets slightly thicker and a lighter blue, with a quick smooth transition (0.2s).
- A tap must never leave a coloured ring.
- Every button does something visible. A button that is not ready is shaded and untappable.
- **A text link that leads back has a small arrow before its words, and answers a tap** (owner, 26 Dec: "add a back symbol or a subtle one that helps indicate - to the text at the top left corner that is a hyper link for going back, also make it change coulour and under line when you tap"). Under the pointer or a tap the words turn from the main blue to the deep blue and are underlined. It holds for every back link in the dashboard: "My Courses" on a course's topics and on the Class List, "All Topics" on the course page, "All Task Logs", "Back to Dashboard", and "Back To …" on the assessment, review, observation and marking pages. The bordered "Back" buttons on the public pages are buttons and stay as they are.

## Icons and images
- Clean line icons with rounded ends, in one style and size. Ticks are drawn icons, not text characters.
- How To Join, step 3: a small tick sits on the top right shoulder of the circle, and the three splash lines sit close above the circle with a clear gap from the tick. Both are tied to the circle so they sit the same on phone and laptop. Keep decorations like this small and close to what they decorate.
- Decorative marks must look clean, cute and organised, never scattered. When the owner sends a sketch, match its colours and opacity.
- Photos come from the current site. Plan cards carry them with the subject count over the photo and a subtle shadow.
- Outdated details inside images are painted out (the old phone number).

## Motion
- Smooth and quick (about 0.2 to 0.3s). Nothing loops or moves on its own.
- **Soft, quiet transitions on everything that is pressed or opened** (owner, 18 Dec): "smooth and soft transitions on the site when you press buttons or things or use the menu … posh opulent transitions that are minimal but etiquette and smooth and very subtle". How it is built, so it stays one thing (the end of `mock/styles.css` and `mock/dash.css`):
  - One curve for colour and fades (`--glide`) and one that settles slowly at the end (`--settle`). Nothing bounces, overshoots or slides far.
  - A button, link or field changes colour over 0.3s. While it is pressed it gives very slightly (to 98.5% of its size; a link 99%; a wide row 99.5%) and takes about half a second to come back.
  - A menu, a sheet, the phone's drawer and a form's next step fade in over about 0.3s and move 6 to 24px at most; they fade out the same way.
  - Going from one page to the next is a short cross-fade.
  - Nothing new loops or moves by itself, and none of it runs for someone who has asked their device for less motion.
  - **Proposed** until the owner has felt it: the exact sizes and times above.
- Public header: solid at the top of the page. Once the page is scrolled it turns slightly see-through. It fades and slides away while scrolling down and comes back while scrolling up, so the menu is always one small scroll away. It stays put while the phone menu is open.

## Phone
- No long pages where one component fills each scroll. Use compact rows and cards side by side.
- But never crammed: keep breathing room between text and elements, and extra space between form groups. Stacked steps (How To Join) sit about 40px apart.
- Full-screen menu with Log In (Parent / Learner / Tutor) and Register pinned at the bottom.
- When the owner sends a screenshot or sketch of the phone order for a block, follow it exactly.

## Forms
- Registration asks each question once so the plan form does not repeat it. The plan form asks only what is critical: who is filling it in (parent or learner), a minimal repeat of names and emails, and the choices that decide enrolment (grade, then subjects limited by the grade and the package size).
- Flow: "Have You Registered With Us Yet?" Yes: email and proof of payment, then packages. No: short form, pay online or by EFT with proof upload, confirmation, then packages.
- One registration fee for everyone (amount in `context/offer.md`). No new or returning option.
- Labels say whose detail it is, and use WhatsApp Number (wording in `context/tone-of-voice.md`).
- The Back button sits above the panel, returns to the previous page and keeps the choices already made. No "Change package" button.
- A step fits one laptop screen. On phones, add space between groups (learner details, then parent or guardian).
- One learner record across both forms; learner and parent details stay linked (`plan/requirements.md`).
- **No package without a registration (owner, 10 Dec).** Nobody can choose a package before registering. The plan form's details step asks for "the same email you registered with"; if no registration is found under the learner's or the parent's email, the form does not go on and says so, with a link to Register. How it is checked: `site/README.md`, "How choosing a package goes".

## Public pages: decisions so far
- Menu bar the same as the current site. Log In opens Parent / Learner / Tutor and leads to the log in page with that role chosen.
- Log in page: its own full screen, like modern log in pages. No site header or footer, and no picture. One small centred column on white: our logo, the name of the dashboard under it (Learner Dashboard, Parent Dashboard, Tutor Dashboard, following the role switch), then the same simple form as before. A small "Back to Website" link sits in the top left. The logo shows only on the main step with email and password; the forgot-password steps have no logo. Keep everything on this page a little smaller than on the other forms (26px title, 48px button, 372px column). The owner removed a laptop picture panel that Claude had added: do not add pictures to it.
- Home order: hero ("Welcome To" with the highlighted name), Get Tutored By The Best, Members Only Exclusives with the community block, How To Join Our Classes (with its graphics), Choosing Your Package, Subjects we offer (CAPS / IEB switch, no caption) just above About Us, the closing "Secure your spot" band, then the link-column footer.
- "Learn more" opens the packages page on the matching curriculum.
- Packages: cards like the older Wix pricing cards, with photos; descriptions given as lesson counts. "Per month" sits on its own line straight under the price, in bold (owner, 10 Dec); the sentence about the classes follows in the lighter text.
- Footer: current WhatsApp number, uniform icons, white "Register for 2027" link. The small row at the bottom lists all four legal pages: Privacy Policy, Terms & Conditions, Cancellation Policy, Refund Policy (the fourth added on 10 Dec; the phone menu had it already).
- Legal pages (Claude's, 10 Dec, waiting for the owner's eye; there is no mock): the title in deep blue, a small grey line with the version and dates, then one column of text about 760px wide, centred, at 18px (17px on phones). Numbered headings in deep blue, "2.1"-style sub-headings in ink. The Summary sits in the page's one white box (hairline, 18px corners, the faint card shadow). The Privacy Policy's table is a white rounded table with a pale blue heading row; on phones each row stacks and each cell carries its column's name in small bold grey.
- About Us (Claude's, 10 Dec, waiting for the owner's eye; there is no mock): "Our Story" and "Our Approach" as two rows, the heading on the left and its text on the right, a hairline between them; stacked on phones. Then a tinted section, "Meet Our Tutors", centred with its sentence, "Our Executive Team" as two wide white cards (photo left, name, the role line in bold blue, the words) and "Our Tutors" three cards in a row (two on tablets). Photos are rounded squares. A person without a real photo gets the first letter of their name on a flat pale blue square. On phones every person is a compact row: small photo left, name and words right.
- Public forms (Register, Contact Us; Claude's choice, 10 Dec, following the log in page and the dashboard's payment form): a box that needs fixing gets one short line under it in the same soft red (#b8433a, 14px) and a faintly red border. No box, no icon. The line goes as soon as the person starts correcting the box. A line about the whole form (a payment that did not go through) sits under the step's first sentence in the same red. The file box shows the chosen file's name in place of "Upload proof of payment", with "Choose another file" under it. A button that was pressed greys out until the page answers.
- Buttons on the public pages take the page's own font (10 Dec). Before, a button that was not a link fell back to the device's font, so "Continue" and "Register for 2027" did not match on some devices.
- Plan form (Choose Subjects), two changes by Claude on 10 Dec, in the mock and on the live site, waiting for the owner's eye: the details step uses the compact panel of the registration form, because with five boxes it was taller than one laptop screen (the rule above); and a grade that has fewer subjects than the package holds has its button switched off (faded like every other switched-off thing, 45%), with one plain sentence under the heading that says why. A step sent without its choice gets the same short red line as a box, above the step's buttons. On a phone the total box ("Monthly total", "Monthly subscription") puts the price on its own line under the label when the two do not fit side by side; before, both broke in the middle.
- Checkout on the live site (10 Dec): the mock's page. Until the monthly payment is built, the "Pay with Paystack" button is switched off and faded, and the small centred line under it, where the mock says it is a mock, says payment is not switched on yet.
- Contact Us (Claude's, 10 Dec, waiting for the owner's eye; there is no mock): on the tinted background, the heading in deep blue with one sentence, then WhatsApp, email and location as three bold lines with a small deep blue icon each, no labels. The form sits in a white panel on the right (the same panel as the registration steps): Your Name, Your Email, Message, and one bright blue button. On a phone the panel goes under the details. After sending, the panel shows the blue tick, "Message Sent" and one sentence.
- Choose Subjects, the line for an email with no registration (10 Dec): the same soft red line, under the step's first sentence, with "register first" underlined as a link. The step stays where it is; Continue greys out for the moment the email is being looked up.
- Join Our Team (Claude's, 10 Dec, waiting for the owner's eye; there is no mock). The positions: on the tinted background, the heading in deep blue with the previous website's sentence, the mock's CAPS and IEB switch, one bold line with the count, then white cards three across on a laptop, two on a tablet, and compact rows on a phone (title left, "View Job" right). No search box and no filters: the switch does that work. A position's page is the legal pages' column: Back, the title, a bright blue "Apply Now", "About the Role" as a numbered list, "Requirements" in the soft white box, "A Bit About the Programme", and "Apply Now" again.
- Tutor application form (Claude's, 10 Dec, waiting for the owner's eye; there is no mock): the registration form's compact panel, with "Application, step 1 of 5" above the title, two columns on a laptop and one on a phone, one part on a screen. Each part fits a 1440 by 900 and a 1024 by 768 screen and the footer stays off the first screen. The birthday is three small boxes in a row (Day, Month, Year). File boxes are the dashed box, kept low. Subjects and the yes or no question are the plan form's option boxes, two across. Past experience is asked only after "Yes". After sending: the blue tick, "Application Received", one sentence and one button.
- Log in page: a message about a problem (a wrong password) is one line of small text in the soft red the dashboard uses for a failed payment (#b8433a), between the role switch and the Email box. No box, no icon. (Claude's choice, 10 Dec.)
- Under "Not sure what to choose?" the WhatsApp number is highlighted (owner, 10 Dec): bold, in the main blue like the question above it, kept on one line. Tapping it opens WhatsApp (Claude's addition). The same on Home and on 2027 Packages.

## Learner dashboard: decisions so far
- Home is simple and never clustered: greeting, the heading "Upcoming Live Lessons" (owner, 9 Dec) with the next live lesson box under it, Announcements (owner, 9 Dec), My Courses, Live Lessons This Week. Nothing else.
- Under the learner's name: curriculum and grade only.
- Next live lesson box: subject, date and time, when joining starts and how long until then.
- Join buttons stay shaded and untappable until 15 minutes before the lesson.
- On the narrowest phones (up to 380px wide) "Join On Teams" in a lesson row sits under the lesson's name, not beside it (10 Dec, Claude's fix, not yet seen by the owner: beside the name it pushed the page wider than the screen). Wider phones and the grey "Join" keep the button on the right.
- **Courses, topics and the course page (owner, 26 Dec).** The owner's words: "change the course design to have images at the top of courses similar images to those on wix programs but with coluor differentiation, and then the design that exist now be for modules/topics of a course as like submodules that appear after clicking a course and these then direct to that topic and they can show completion/progress bar, remove it from the main course box".
  - **A course's card** has its banner on top, in the subject's colour, then the course's name, where the learner is ("Working through …"), the next live lesson (My Courses) and the button. **It has no progress bar and no count.** The foot says how many topics the course has.
  - **The banners (owner, 26 Dec).** The owner first asked for pictures like those on the Wix programmes ("the inspiration course pictures are from wix programs not plans"), sent the 25 programme pictures ("here are the program pictures, do the relevant edits and push"), and then asked for a new design: **"redesign the images to look more opulent subtle but clear - eloquent and etiquette for a banner for a course - you can get creative"**. The owner's pictures are filed in `assets/programme-pictures/` (what they look like: `context/references.md`).
    - **The new design (Claude's, waiting for the owner's eye, Proposed).** One banner for each course, drawn by `assets/programme-pictures/banners.js`: a soft, nearly flat ground in the subject's colour; the logo small in the top corner, in its own colours; the subject's name in full in a serif (Playfair Display, in the picture only; the site's own type does not change); a short fine rule in the subject's colour; one quiet line with the grade, the curriculum and the year, parted by hairlines (no middle dots, no pill); on the right a round field with the subject's emblem in fine lines; a hairline frame around the whole. Every colour is a shade of the subject's own colour.
    - **The emblems:** Mathematics the golden rectangle and its spiral; Physical Sciences an atom; Life Sciences the double helix; Accounting columns that rise with the line that follows them; Geography a globe leaning on its axis; Economics supply and demand and the point where they meet.
    - **On the card** the banner is shown whole (16 to 9) and as it is. A course with no banner of its own (a new subject, say) takes the picture it was given in Tutor LMS (its featured image) or its subject's stand-in photo, and the style sheet washes that photo in the subject's colour (**Proposed**: the banner comes first, so every course of the year looks the same without anything being set in Tutor LMS).
    - **Each new year** the banners are drawn again: they say the year.
  - **Clicking a course opens its topics**, one card for each topic in the design the course cards had: the topic's number in a square of the subject's colour, its name, what it holds ("4 lessons, 1 quiz"), a progress bar, "5 of 5 done" and Open Topic. A topic opens the course page at the first step in it that is not done yet. Home's "Continue" still goes straight on with the lesson the learner is at (**Proposed**).
  - **Hover (owner, 26 Dec):** "the course/module names when you hover there must be an underline and when you hover the box it lifts just a bit and the text changes coulour as well like it does". A course or topic card lifts 2px with a slightly deeper soft shadow and its name turns blue; the name is underlined under the pointer. Only where there is a pointer (not on touch screens).
- Course cards carry a slightly lighter shadow than other cards. The profile circle in the top right is flat: one solid colour, no shadow.
- Live Lessons page: upcoming lessons grouped by day; each opens the class details.
- Timetable For The Week is an actual timetable (owner, 8 Dec, after the 2026 "Group Sessions Timetable" document): one table with a deep blue title band ("CAPS Grade 11 Timetable"), then Day, Time, Subject. Monday to Sunday, the day cell spans that day's lessons, empty days say "No lessons", today is marked in blue, past lessons are dimmed. It lists every subject in the grade (owner, 8 Dec). The learner's own subjects are in bold and the other subjects are in grey with a paler colour square. One plain sentence above the table says so; there are no labels or chips on the rows. **The table is static (owner, 9 Dec):** nothing in it is tappable. The class details (topic, outline, preparation, materials, Join) stay on the Live Lessons page and the Class Details buttons. On phones up to 430px wide the time takes two lines ("18:00 to" then "19:30"); wider phones keep it on one.
- A "Download PDF" outlined button sits above the table (owner, 8 Dec). The PDF is one A4 page in the same layout, with the logo, the learner's name and subjects, and the date it was downloaded.
- File viewer (accepted by the owner, 9 Dec): a file opens over the whole page on the pale dashboard background. A white bar at the top holds Back, the file name with one plain line under it ("PowerPoint, 6 slides") and an outlined Download button. Pages and slides are white sheets with a faint shadow. A small zoom control floats at the bottom right. An Excel file is a plain grid with the sheet names as rounded tabs along the bottom. On phones a Word document reflows to the screen width instead of shrinking the page. Two fingers zoom the file only and one finger moves around inside it, without the whole page shifting (owner, 9 Dec); the top bar and the zoom control stay where they are.
- Course page is immersive: the dashboard sidebar steps aside and the topic list takes its place. **Made calmer on 26 Dec** (owner: "make the course content page more immersive, and not too stimulating such that the learning content: text, video, resource is what is visible and catches attention, engage good colour coding as well"):
  - The lesson is one centred column on white (980px at most; text 760px). The topic list sits back in the faintest tint, with lighter weights; the Next Live Lesson line is a quiet outlined row, no longer a filled box (a quiz or assignment keeps the page's one soft box).
  - **Colour coding:** the subject's colour names the course (the picture on its card, the topics' number squares, the square at the head of the topic list); blue is for progress and for what can be pressed; everything else is grey. Subject colours still never mark a button or a state.
  - **Laptop: the topic list folds away** (owner, 26 Dec: "add a functionality to collapse the side bar showing topics and subtopics with an indicator that allows you to collapts and uncollapse on the top corner"). A small button in the list's top corner folds the list to a slim strip and brings it back; the choice is kept on the device. Full Screen still hides it altogether.
  - **Phone: Topics is a button on the right of a slim bar on top**, and it slides the topic list in from the right as a drawer (owner, 26 Dec: "changing of topics as a button that shows a menu options on the right side on mobile, similar with the menu bar on the left on desktop"). The bar also holds the way back and the course's name. The bottom tab bar steps aside on the course page, so nothing sits over the lesson, and Full Screen is not offered there (**Proposed**: both).
  - "All Topics" (the way back to the course's topics) and the menu button sit at the top of the list.
- Lesson controls: Previous on the left; Mark As Complete beside Next on desktop; on phones Completed sits full width under them.
- Step kinds (owner, 9 Dec; the look is Claude's, waiting for the owner's eye):
  - The topic list shows a small grey line sign for each step in the place of the dot: a play triangle (recording), three lines (text), a sheet (file), a question mark in a circle (quiz), a pencil (assignment). Bright blue on the open step; the blue tick replaces it when done.
  - The tutor's text is in the ink colour at 17px, kept to about 62 characters a line. Sub-headings at 18px. Lists use a small soft dot, with the term in bold.
  - A file step shows the file in a frame inside the lesson: a hairline border, 16px corners, a slim white bar with one plain line ("PowerPoint, 6 slides") and two quiet buttons, Expand and Download. The frame is about three quarters of the screen high and scrolls inside. On phones it runs edge to edge of the lesson card. Expand opens the full viewer; Back returns to the step.
  - A quiz or assignment step uses the page's one soft box (the same box as Next Live Lesson, which does not show on these steps): a bold line that says where it stands, one muted line, and the button on the right. The button turns outlined once the work is submitted.
- Tutor's view of a course (owner, 9 Dec: "use the eye icon on the sidebar of the step and the icon on the corner of the page of the step"): an eye sits at the right of every step in the topic list, faint when the step shows and darker with a line through it when hidden; a hidden step's name turns grey. The same eye is a small outlined square button in the top corner of the step's page, left of Full Screen; when hidden it turns grey and a quiet "Hidden From Learners" label sits under the title. The progress bar gives way to one line: "27 lessons. 2 hidden from learners."
- Quiz and assignment page (first version, 9 Dec): a normal dashboard page with My Courses lit in the menu and a small "Back To Course" link above the title. One white card per question, the number in a pale circle, answers as large rounded rows. After submitting, the right answer is pale blue with a blue tick and a wrong choice is plain grey with "Your answer": no red. Assignment: one card for the instructions and question paper, one for the learner's work.
- No tutor names on lessons and classes. Course names start with the curriculum.
- First visit: a guided tour with pointers, replayable from "Show Me Around".
  - The tour covers the whole dashboard (owner, 23 Dec: "more comprehensive"; the look of the new steps is Claude's, **Proposed**): Home's parts, then each page of the menu, the profile circle and the tour's own button. For a page of the side menu the pop-up sits beside the menu, with its pointer on the left, so the rest of the menu stays in view; on a phone it sits above the bottom bar. A small part has a closer ring with tighter corners, so it never reads as a pill. Back sits beside Next, outlined.
  - While the tour is open the page behind stays still and Escape closes it (11 Dec, Claude's fix, not yet seen by the owner: the page used to scroll under the tour, which left the ring round the wrong part).
  - On the live site "first visit" is once for each learner, on whichever device, and only once they have a course (**Proposed**).
- Sidebar: Home, My Courses, Live Lessons, Timetable, Announcements, Assessments, Resources, then Help and Log Out at the bottom. Phones use a bottom tab bar with four pages and, since 9 Dec, a fifth tab, More, which opens a bottom sheet with the rest of the menu (the same rows and icons as the sidebar, Help and Log Out under a hairline). Tab names are 11px on phones up to 400px wide so five fit. The owner asked for something more polished, sleek and modern, and chose design A from five (17 Dec, "A is okay"): the bar floats 12px above the page's edge as a white rounded rectangle with a faint shadow, and the open tab sits on a pale blue highlight in the main blue.

## Assessments, Resources and Help (9 Dec; the look is Claude's, waiting for the owner's eye)
- All three are one narrow column, like Announcements.
- Assessments: two headings, "To Do" and "Submitted". Under each, one white card of rows with hairlines between them: the course's colour square with its letter, the title in bold, one muted sentence, and the button at the right. The button is the main blue while there is work to do and outlined once it is submitted. A mark sits in bold deep blue beside the button ("33 out of 40"). No chips, no red, no percentages. On phones the mark and the button drop under the text.
- A marked assignment: the mark as the card's heading with the date under it, then a card "Feedback From Your Tutor" in ink text, then the question paper and the learner's files.
- Resources: each course has its colour square and name as the heading, then one white card with three rows that open (Past Papers, Worksheets, Notes And Guides). A row shows its name, a faint count ("6 files") and a small arrow that turns when open. The files inside are the usual file rows. All rows start closed so the page stays short.
- Help: "Common Questions" uses the same opening rows, with the answer in ink text. "Talk To Us" is an information card like Personal Details (quiet label, bold value), with WhatsApp Us in the main blue and Email Us outlined. The learner also gets one card for the tour.
- PDF text selection shows as a soft blue highlight over the page; nothing else about the page changes.

## Announcements (owner, 9 Dec)
- Owner's brief: tidy, several announcements shown nicely, never overwhelming, as a full page and on the home page.
- **Owner's decisions (9 Dec):** the home page shows the latest two in full. Nothing marks an announcement as read or unread; the only sign is the number of unread ones beside Announcements in the sidebar.
- How it is drawn (Claude's, shown to the owner):
  - Each announcement is its own white card, like a course card: a square that shows who it is from (the course's colour square with its letter, or a pale blue square with a megaphone for the ScienceXperts team), the title, one muted line with the sender and when, then the whole text in ink. Files are the usual file rows under a hairline. At most one small outlined button. No tutor names.
  - Home: the two cards sit side by side on a laptop and one under the other on a phone. The Announcements page is one narrow column, six cards at a time, with "Show Earlier Announcements".
  - The number in the sidebar is a small main blue square with a white number. It goes when the Announcements page is opened.
  - Important is a small pale blue chip with a pin and the word. No red or amber.
  - Titles are written by the sender, so they stay in sentence case like lesson names.
  - Phones: the sender line uses the short date (Sun 7 Feb).
  - A word too long for its line (a pasted web address, for example) breaks onto the next line inside the card (11 Dec, Claude's fix, not yet seen by the owner: it used to push the page wider than the screen).
- Tried first and dropped by the owner: three short rows on the home page that opened in a sheet, a blue dot and bolder title on new ones, a dot on the Home tab of the phone bar, a "3 new announcements" line and Mark All As Read.

## Parent dashboard and subscriptions: decisions so far
- Owner's brief (8 Dec): polished, spacious, clean and light.
- Same shell as the learner dashboard. Parent menu: Home, Courses, Timetable, Announcements, Assessments, Resources, Subscription. Phones use the same bottom bar: Home, Courses, Timetable, Subscription, then More.
- Parent Home: greeting, a payment notice only when something needs attention, the "Upcoming Live Lessons" heading with the learner's next live lesson, Announcements, the learner's courses, a one-line subscription summary with Manage Subscription. Nothing else.
- Subscription page, one narrow column: Package (name, price, subject tiles, a few facts, Change Package, a quiet Cancel Subscription), Payment Method, Payments list with receipts.
- Money states are small rounded chips with an icon and a word: Active, Payment Pending, Payment Failed, Cancelled. A failed payment gets one soft red-tinted notice with Retry Payment. No red anywhere else, apart from the Accounting subject square.
- Changing the package, cancelling, updating the card and receipts open in a sheet (centred box on desktop, bottom sheet on phones), never a new page.
- Cancel Subscription is quiet grey text, not a button. In the confirm sheet, Keep Subscription is the main button.
- The profile circle opens a small account menu: name, email, Account Settings, Subscription, Log Out.
- Account Settings: a two-part switch (Profile, Subscription). The learner reaches payments only here, never from the menu.
- Settings show information as plain text first (owner, 8 Dec). Profile has two cards, Personal Details and Password: quiet label, bold value, one outlined button under them ("Edit Personal Details", "Change Password"). No form fields sit open on the page; the form opens in a sheet.
- A "Back to Dashboard" text link with a small arrow sits above the Account Settings title (owner, 8 Dec).
- Profile picture (owner, 9 Dec): its own card at the top of the Profile tab, in the same pattern as Personal Details: the heading, a white card with the picture in a circle and one plain line, then one outlined button ("Add Profile Picture" or "Change Profile Picture") that opens the form. The saved picture replaces the initial in the profile circle on every dashboard page. Until then the circle keeps its flat colour and the initial.
- Payment Method card has an outlined "Edit" button for both parent and learner (owner, 8 Dec). The form checks each field and shows a short red line under a field that needs fixing.
- Changing to a bigger package: the sheet's main button becomes "Pay R200 Now", shows "Processing", then closes with a short confirmation. The once-off payment appears at the top of the Payments list.
- The learner's Subscription view cannot change the package or cancel (owner, 8 Dec: only the parent can cancel): one fact line naming the account holder, one quiet grey sentence explaining why. Notices for the learner carry no button. The learner can edit the payment method.

## Emails with a design (23 Dec; the look is Claude's, **Proposed**, waiting for the owner's eye)
- The owner asked for the welcome email to be designed "if you are able to design it well" (23 Dec). It is the only designed email so far; the others stay plain text. A new designed email uses the same frame (`inc/mail-design.php` in the plugin).
- The frame: our logo, centred, on a white sheet with rounded corners over the dashboard's pale background. One big heading in the deep blue. Arial, as on the public pages, because a mail app loads no fonts. Body text at 16px, never smaller than 14px.
- The site's rules hold: rounded rectangles and never pills, no small label above a heading, no middle dots, no red, no green, buttons in the main blue with the dashboard's 10px corners (the second button outlined).
- **One highlighted box in an email**, in the dashboard's highlight colours, for the one thing the reader must not miss. In the welcome email it is the charge day.
- Steps in order are numbered in pale blue rounded squares, with the amount on the right in the deep blue.
- No picture but the logo, and the email reads the same when a mail app leaves pictures out. Always light, also in a mail app's dark mode where the app allows it. Every designed email goes with a plain text copy that says the same.

## The team's pages (17 Dec; the look the owner chose on 25 Dec)

**The team's look (owner, 25 Dec: "Put the trial look on the website").** It was tried in the mock from 23 Dec, after the owner asked to "try to play around with format and structure on the team dashboards to make it more intuitive and you can play around with colours as well so long as they not haphazard - don't overdo it but for each page consider industry standard and just practicality and visibility even with heading text colour, links, buttons - a more seamless and opulent experience is appreciated". The owner chose it as it stood, with the white menu. It is now the look of the team's pages in the mock and on the live site (`mock/dash.css`, every rule under `body.tk`). A learner's and a parent's pages keep the look they had. What the look is:
- **Layers that can be told apart.** The page a shade deeper (#f2f5fa), boxes white with a hairline (#e2e8f2) and a fainter shadow, corners 18px.
- **One scale of type.** The page's name is the biggest thing, in a deeper blue (#143f66) for contrast; a section's heading drops from 28px to 21px in the same blue; a row's title 17px in ink.
- **Three kinds of button.** Solid main blue only for what waits for the person; a quiet tint (#e9f1fb, deep blue words) for everything else, in place of a white button with an outline; plain blue links.
- **The one highlighted box** (the next lesson) is slimmer and a little deeper than the live one, so its white words read easily. The first trial's indigo (#4549d6 to #5660e4) was too strong for the owner: **"make the purple just a bit more pastel"** (23 Dec). It went to #585be0 to #6670e9, about halfway back to the live box, and the owner asked again once the look was on the website: **"Make the purple blob more pastel"** (25 Dec). It is now a soft lavender, #7c80e1 to #878fe7, nearly flat, lighter and less saturated than the learner's box, and the profile circle takes the lighter of the two. White words on it sit at about 3 to 1, which is as light as they can bear at this size. The preference to keep: purple stays soft and pastel; never deepen it for contrast. If it must go lighter still, the words turn dark rather than the box staying white on pale (**Proposed**).
- **Home in two columns from 1400px:** what waits on the left; the next lesson, the month's numbers and the shortcuts on the right. One column on a tablet and a phone, in the order it has now.
- **A count beside each list's heading** on Home, in the quiet square the rows already use.
- **Shortcuts** as an even grid of quiet links with a small arrow, in place of a heap of outlined buttons.
- **The menu in groups, told apart by space alone** (no labels): Home; the people and the money; teaching; the year. The open page has a tint and a short blue bar. A group of one link joins the group of one before it, so no link stands alone twice in a row. The trial also offered a deep blue menu (#174873 to #133d63, the logo in white); the owner asked for the trial look and not for that one, so it is gone.
- **Tabs that name the parts of a page** (Payments, Overview) are words with a line under the open one. A switch between views of the same thing (the planner's Month, 3 Months, Year) stays a switch.
- **More room inside the boxes (owner, 23 Dec, on seeing the trial: "add a bit more padding to increase readability").** The first trial was tighter than the live pages; it now gives a row 22px above and below with 20px between its parts, a list 30px at its sides, 48px between sections, the next lesson box 34px by 38px, and a line height of 1.6 for the small grey text. The preference to keep: on the team's pages, do not trade room for fitting more on a screen.
- **On the live site (25 Dec; Claude's choices, Proposed).** The live menu has five pages the mock's team menu does not: My Courses, Live Lessons, Timetable, Announcements and Resources. They are a fifth group, last, where they were. Those pages and Account Settings carry the look for a team member, so the menu and the type do not change from page to page; the course page stays the learner's, as it is in the mock. A menu taller than the screen (a director's, on a tablet held sideways) scrolls by itself and opens with the open page in view.
- **Home is written in the order a phone reads it:** the next live lesson, what waits, then the month's numbers and the shortcuts. On a wide laptop the first and the last sit in the column on the right.
- Same shell as the learner's dashboard: the side menu, the greeting, white cards. The profile circle's menu has Log Out only.
- **The applicant's page**, after the bursary dashboard the owner sent as a reference (5 Dec): two cards side by side on a laptop, "Your Application" with the stages and "Awaiting Your Action". On a phone the action card comes first and there is no bottom bar, because the applicant has one page.
- **Stages** run top to bottom on a thin line. Done: a blue tick on a pale blue circle, the name in bold, the date and time under it. The one being waited for: an empty circle with a blue edge and one plain line. Later ones: greyed. No green, no numbers, no percentages.
- **A task** in "Awaiting Your Action" is a pale box inside the card: a heading, one sentence, one button. With nothing to do the card says "You are all caught up."
- **Forms open in a sheet** (the video upload, the agreement, a class plan), as the parent's subscription forms do: a centred box on a laptop, a bottom sheet on a phone.
- **Lists of people's work** (reviews, tasks) reuse the Assessments rows: bold name, one grey line, one button on the right.
- **A row that is not about a subject** (what waits for the office, 22 Dec, **Proposed**) is the same row with its count in a quiet square (pale blue, dark blue number) where a subject's coloured letter would be, since subject colours mark subjects only. A set-up row has no square (`as-row no-ic`). Work to do gets the blue button; a row that is only there to be known about gets the quiet one. A new class name is checked against the public pages' styles first: `plain` was theirs, and it pushed these rows apart on the live site.
- **A sentence above the timetable** (22 Dec, **Proposed**): when a week has a change for one day, the Timetable page says so in one sentence above the table, drawn as the note under the table is (the small circle with an i), in the page's text colour. No box, no colour.
- **A choice that saves as it is made** (22 Dec, **Proposed**): Recording Of on a lesson's page is one drop-down beside its label, with no Save button; the page says what happened in the line at the foot of the screen, as the eye does. A form with more than one box still opens in a sheet.
- **Two buttons in a result card** (22 Dec, **Proposed**): when a quiz can be taken again, Try Again is the quiet white button and Back To Course stays the blue one, side by side; on a phone they stack, full width. Checkout's line about the 7 days is drawn as the page's other small lines, with the policy's name underlined.
- **The review page**: the video on the left stays in view while the form scrolls on the right; on a phone it stays at the top. Each rating is its own card, with the five levels as the quiz's answer rows and the level's number in a small circle. The result repeats the same cards, read-only, under "20 Out Of 25".
- A class plan row is a live lesson row with the topic under the course's name and Add Plan or Edit Plan on the right; on a phone the button goes under the words.
- **The Year Planner** (19 Dec, **Proposed**). The views are one soft grey strip of four words, the chosen one on white. A month is a white card of days: today's number ringed in blue, a day with events in bold blue, a school break shaded soft grey. On a laptop the one big month writes each event on its day (two lines at most, then "2 more"); small months and phones show dots. Under the calendar the kinds are small white buttons that switch a kind off (greyed when off), then Your Tasks, then the events as live lesson rows.
- **The planner's further parts** (20 Dec, **Proposed**). **Download PDF** is a quiet outlined button with the Task Log's download icon, beside Add Event; on a phone the two share one row. An event's name that can be dragged shows the hand cursor; while it is dragged the name fades to half and the day under it turns pale blue with a thin blue edge, nothing more. Apply To and Reminder are ordinary boxes in the form; "Email everyone it is for" is the Task Log's tick. The year's PDF is A4 on its side in the Task Log PDF's look: the logo and the title on a deep blue band, twelve small months on the first page (a day with events in bold blue with its kinds' small dots, a break shaded), then the events as a plain table with a pale row for each month.
- **The planner's kinds have their own four quiet colours**, used only as a dot or a thin bar: Online Meeting deep blue, Event teal (`#1f9aa6`), Deadline soft orange (`#e0813a`), Other grey (`#8f97ad`); a School Break is a soft grey square. **They are not the subject colours**, which still mark subjects only, and none is red or green.
- **A tick box for a task** is a rounded square: white with a grey edge, blue with a white tick when done. A done task's words are greyed, not struck through.
- **Files in a form** (a line's proof, supporting files, an event's files) are one "Add Files" button with the chosen files listed above it, each with its kind in a small grey label and Remove beside it. Files to open are a plain list of blue links with the kind in grey.
