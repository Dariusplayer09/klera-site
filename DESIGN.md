# Klera site design system

> **The site since 2026-12-30: a company page in plain words.** Filip: the board was "cool but not useful", and the
> first company page was "too hard to understand". So: what students struggle with, the personal tutor we are building,
> what Klera does, the two of us, two email addresses.
>
> - One idea for each part: a heading of at most nine words, one short paragraph, one picture. If a sentence needs
>   reading twice, it goes.
> - Personalisation is what the page is about. Say what it does for the student (it picks up signals, keeps a learner
>   profile, adapts), never how it works inside. Every signal named must be in the privacy policy; nothing about feelings,
>   pencil speed or pressure. The app shows the student no profile page, so the site doesn't promise one.
> - The page also has to impress parents, investors and people who might join, so it shows what is hard about Klera and
>   lets the visitor try things that are not easy. Filip, 2026-12-30: "extremely premium", "not so simple".
> - The page is version B of three, "See it work first", with the learner profile of version C (Filip, 2026-12-31). All
>   three are on the branch `home-options`, under `preview/`. The order: the first screen, where Klera already writes back;
>   the whiteboard; practice mode; one explanation for everyone or one for each; the learner profile; the study and exam
>   day, in one dark part; courses; our own handwriting; privacy; say hello.
> - Two dark parts and no more: one explanation for everyone (`shapes.js`) and the study (`stage.js`). Both follow the
>   scrolling, and once a visitor has used the button or the switch, only that counts.
> - The learner profile (`learner.js`) is a demonstration with three made-up students and says so. What Klera does for each is
>   what the app really does. It never says how, and the app has no such page.
> - "Used by students from" and the names (Filip, 2026-12-30): one quiet line under the first screen, drifting from left to
>   right behind everything else. No stop button and no badges, Filip's choice; it stands still, with every name, when the
>   device asks for less motion. Names only, no crests or logos: Oxford, Cambridge, MIT and Stanford forbid their use where
>   it looks like an endorsement. The end of the page says that they are not partners. Take a name out as soon as nobody
>   there uses Klera.
> - "One explanation can't fit everyone" (`shapes.js`): every student is a shape of their own. In class the same grey block is
>   pushed into all four, and what doesn't fit is orange; with Klera its lines fill each shape exactly, and the sentence
>   under it changes too. The four students are choices the app really has: pictures, examples, small steps, short. Tried
>   before and dropped: tiles, a wave, a searchlight, and light bulbs ("the only visualisation I don't really like"). "You can't see your own
>   gaps" was tried twice and taken out.
> - The lines of the first screen come back in four places and wind up into a symbol as you scroll to it (`data-wind` in
>   `waves.js`): enough to feel made of one piece, not more. The whiteboard and practice mode each have a large panel of
>   their own, blue and gold, with the biggest letters on the page.
> - Everything drawn runs on one motor (`motion.js`): only what is on the screen, with fewer dots on a device that can't
>   keep up. Nothing else starts its own loop.
> - What Klera does, in this order: the whiteboard, practice mode, the IB and A Level courses, getting ready for exams.
>   No pictures of the app: they looked poor and showed easy problems. Instead two pieces of ink the app exported
>   (`home.js`, `assets/kit/ink`): a line to find, and an IB Higher Level answer being marked. That question, its marks
>   and the mistake are the app's own (aa-1.13-3).
> - Question counts per course come from `NeuraBoard/Cambridge/practice_*.json` in the app repo, rounded down.
> - There is no page for joining and none for investors: everybody writes to Filip or Darius, under "Say hello". The old
>   addresses (`join/`, `investors/`, `for-investors/`, `for-engineers/`, `learner-profile/`) lead there or to the tutor.
> - From the app's first screens: paper with three pools of colour, the waves of ink that wind into a symbol
>   (`assets/company/waves.js`, the arithmetic of `docs/design/onboarding/prototype.html` in the app's repo), and
>   glass panels.
> - From the pins: four on the app's denim, one for each feature. The symbols are ours (`tools/pins-and-denim.mjs`),
>   never Apple's.
> - Exam day (`stage.js`) is drawn with the same lines of light as the study above it (Filip, 2026-12-31: the plain graph was
>   "just boring basic"). It is an idea, not data, and says so. Its source is Dunlosky et al., 2013.
> - Courses show one total for the IB and one for A Levels, rounded down, with a plus. No numbers per subject (Filip,
>   2026-12-31). On that day the app had 1,994 and 670; practice questions exist for maths and physics only, so other
>   subjects are named with the whiteboard and never next to the totals.
> - The drawing of the study is to scale (`stage.js`) and the page says the study did not test Klera.
> - Paper `#FBF8F0`, ink `#171307`, gold `#E9B11E`, blue `#3F7BD8` (text `#2B62BC`), copper `#DB7236` (text `#B4501A`).
>   Fraunces for headings, Instrument Sans for text. Sentence case, no dashes, no arrows, no labels above headings.
> - The rules on numbers, on naming exam boards, on Apple's symbols and on handwriting never being drawn in code still
>   hold, and so do the sizes to check.

> **From 2026-12-29 to 2026-12-30: one endless board** (in the history of `assets/home/`). It and everything below it is
> history, except the rules on never faking the product and on numbers, which still hold.
>
> - The home page is one board. Scrolling moves a camera along a yellow line that turns out to be the word "why?".
>   One swipe never goes further than the next place (`assets/home/main.js`, "getting about"); the page itself
>   scrolls natively and is never stopped. A swipe that ends halfway glides on to the next place.
> - For people who skim: a heading and at most a line or two per place, with the words that matter marked (`<mark>`).
>   Going through quickly, one line per place (`data-skim`) stands still at the bottom. "In a hurry?" opens the list.
> - Nothing shows before it is in its place (`.set` on `<html>`). If the script fails, the plain words show instead.
> - Speed: the formulas in the background cost the most, so there are few, and fewer still on a device that drops
>   frames (`pace` in main.js). Tried and slower or no better: a repeated tile for the dots, ready-made pictures of
>   the ink, fewer points per stroke, a smaller canvas by itself.
> - Each place teaches one thing and lets the visitor do it. Its ink comes from the app (`assets/kit/ink`);
>   handwriting is never drawn in code. Amber ink is Klera's; black ink is the problem or the working.
> - The page says what is a demonstration. No invented numbers. Where IB or A Level is named, the page says that
>   practice questions are original and that Klera is independent and not endorsed.
> - The limits of an integral stand under and over its sign, as in the app.
> - Paper `#FEFCF3`, ink `#171307`, Klera's ink `#CC9400`, her yellow `#E9B11E`, amber text `#7A4E00`. Fraunces for headings,
>   Instrument Sans for text. No cards in rows, no gradients, no dark version.
> - A phone offers "Send to my iPad", an iPad "Get Klera", a laptop the App Store and a QR code (`assets/get.js`).
> - Check at 1440x900, 1180x820, 834x1194, 390x844 and 375x667, with reduced motion too.
> - The infinity pin is our own drawing. The app's other pins use Apple's SF Symbols, which stay out of the site.

---

# The site before

> **2026-11-09: student landing redesign (supersedes the Structure, Visual source and type
> sections below where they conflict).** App is live (App Store id6826322672, Europe only, free,
> iPadOS 26+, ages 13+), so the site is now a plain student landing page in the layout language
> of flashka.ai, kept in Klera colours: Inter, cream paper, white cards, the app's yellow
> highlighter box (`.hl`), floating feature tiles, tabbed feature tour, bento cards, one
> statement, App Store gallery, App Store button, FAQ card, column footer.
>
> - Styles: `assets/site.css` + `assets/site.js` (klera.css/klera.js only serve old redirect stubs).
> - Build: `python3 tools/build_pages.py` writes `/`, `/about/`, `/join/`, `/support/`, `/privacy/`
>   from `tools/*.template.html` + `head/nav/footer/icons/store` partials. Support and privacy
>   bodies are re-wrapped from whatever is inside their `.policy` block, so republish the
>   policy first, then run the build.
> - Screens: `assets/app/` = the six App Store screenshots (full, for the gallery) and `-crop`
>   versions with the baked headline cut off (for the hero and the feature tour).
> - Hero still plays the real-engine welcome wordmark (`klera-engine.js` + `klera-live.js`).
> - `/join/` is "Work with us": student builders + investors on one short page. `/investors/`,
>   `/for-investors/`, `/for-engineers/` redirect there. Early-access waitlist removed (CTA is
>   the App Store). No usage numbers anywhere, same rule as before.

> - **2026-12-17:** home order is now hero, the personal tutor (`#tutor`, the one dark section, with
>   the page's only interactive control), feature tour (opens on Hints, not Solve), Practice for IB and
>   A Level (`#practice`), the study, gallery, FAQ. Rules: Practice questions are "exam-style" and
>   original, never "past papers" (those are the student's own PDF imports); keep the
>   not-endorsed line wherever IB or A Level appears; don't list subjects there yet. No eyebrows above
>   headings. The one number on the page is from a cited study and says it didn't test Klera.
>   App Store links must keep a country (`/gb/`, swapped by site.js): without one Apple sends
>   everybody to the US store. (Klera is in the US store too since December 2026; `STORES` in site.js is the list.)
> - **2026-12-17, home layout (`.home` in site.css):** settled between two versions Filip tried: 1120 px and
>   all centred felt clustered, 1680 px with 100 px type felt pushy. Now 1240 px, section headings centred
>   and at most 52 px (72 in the hero), headline beside the iPad. Two scroll moments only: the dark tutor
>   section opens out, and in Practice the pinned iPad moves in on a real capture (`[data-walk]`).
> - **Tappable = outlined pill, yellow when chosen.** Nothing that can't be tapped may be a pill. The
>   labels round the hero iPad are links that open their feature (`data-open`).


The source of truth for how every page looks and moves.

## Design read

A product site for an iPad AI tutor, written for students first, in the logo's own paper-and-ink
language: cream stock, one warm yellow, a
hand-drawn line quality, real captures instead of imitations.

**Dials:** `DESIGN_VARIANCE 6`, `MOTION_INTENSITY 4`, `VISUAL_DENSITY 4`.

## Structure

Since 2026-10-24 (LLM council review, Filip chose it): **the home page is the student page.**
No audience picker on the front door. Investors and hires mostly arrive through a link a founder
sent them, so they get short pages of their own, linked quietly from the nav and footer, and
their URLs go straight into outreach.

| Path | For | Contains |
|---|---|---|
| `/` | students (and everyone landing cold) | Welcome wordmark, the try-it pad, How it works, the help hub (with real-engine board scenes for Next step, Find my mistake and Solve), guided solve, what it notices, exams, also in the app, early access |
| `/investors/` | the person who funds it | Thesis, real recording, why now, answer machines, what we've built, moats, business, where we are, deck request |
| `/join/` | the person who would build it | The one-line character demo, three hard problems, per-student baseline figure, five principles, roles, research |
| `/about/` | context | Who is building it, how we work |

`/for-students/`, `/for-investors/`, `/for-engineers/`, `/how-it-works/`, `/learner-profile/` and
`/exams/` are redirect stubs (meta refresh + canonical) so old links keep working.

`index.html` is generated: edit `tools/index.template.html`, `tools/early-access.partial.html` and
`tools/footer.partial.html`, then run `python3 tools/build_home.py`.

## The rule that overrides the rest: never fake the product

**Handwriting is never drawn in code.** No SVG strokes, no 3D tubes, no handwriting fonts
standing in for the engine.

**Klera and the board scenes are never animated by the site.** The app's own Swift code produces
every frame and the site only draws them (2026-10-24, after the hand-ported character was rejected
as "a crappy version" of the real one):

- `NeuraBoardTests/SiteExport/KleraSiteExportTests.swift` in the app repo runs the real engines
  (KleraPose, KleraDirector's pen choreography, Handwriting2 and its animator writing into a
  recording surface, MistakeMark, KleraWordmarkStroke) and writes `assets/data/engine/*.json`.
- `assets/klera-engine.js` draws those frames: a pose the way `KleraRenderer.draw` does, the ink as
  PencilKit's own interpolated points, the mistake wash as `KleraMistakeMarkLayer` draws it.
- `assets/klera-live.js` only decides when a piece plays. No motion constants live in it.

Re-export after any change to Klera, the handwriting or the welcome screen:

    TEST_RUNNER_KLERA_SITE_EXPORT=<site>/assets/data/engine xcodebuild -project NeuraBoard.xcodeproj \
      -scheme NeuraBoard -destination 'platform=iOS Simulator,id=<UDID>' -jobs 3 test \
      -only-testing:NeuraBoardTests/KleraSiteExportTests

The student lines in the scenes are written by the same engine in black; the page never claims
they are a student's handwriting.

Everything that shows the product is a real capture from the app, or a visible ✱ slot waiting
for one. Everything that shows data is a real measurement from a device run, or it is not
drawn. When a run publishes a range but not its individual values, the figure draws the range
and says so; it does not interpolate points to make the row look fuller.

## Visual source: the pitch deck

Since September 2026 the site follows the TEF Ignition deck (`Klera — TEF Ignition Pitch
Deck/*.png`): warm off-white ground, uppercase condensed section titles (Oswald) with an 8px
yellow bar on the left (`.sec-head`), bronze subtitles (`.sub`), big-number cards on pale
yellow with one solid-yellow card (`.stat`, `.stat.is-yellow`), black pill bars
(`.pillbar`), overlapping circles for the three-step story (`.circles`), numbered timelines
that darken pale to bronze (`.timeline`, `.steps`), week blocks (`.weeks`), the competition
quadrant (`.quad`), the market funnel (`.funnel`) and a full-bleed yellow band (`.band`).
Body type is Figtree.

## Tokens

| Token | Value | Role |
|---|---|---|
| `--paper` / `--paper-2` | `#FAF7F0` / `#FDFCF9` | page ground and its lighter gradient end |
| `--pale` | `#FBF0DA` | card ground |
| `--mid` | `#F2D48C` | second progression step |
| `--yellow` | `#E0A92E` | the deck yellow. **Fill only.** Ink on it is 8:1, white is 2.1:1, so never white text on yellow |
| `--gold` / `--bronze-g` | `#C8921F` / `#8C6A1F` | third and fourth progression steps, graphic |
| `--bronze` | `#7A5A14` | accent text, 5.9:1 |
| `--gold-num` | `#A87A12` | big numbers only (large text, 3.4:1 on pale) |
| `--ink` | `#1B1A17` | text |
| `--pill` | `#1B1B1B` | black pills and dark buttons |
| `--calm` / `--struggle` | `#2563EB` / `#C2410C` | data only |

The deck puts white text on yellow; the site deliberately does not (contrast).

## Measured vs modelled

Any number presented as a measurement came from a real session or the May 2026 survey (98
university students), and its source is printed under it. Anything modelled says so on the
figure. Never fabricate rows or round away an uncomfortable number.

## Layout

- **Nav:** full-width sticky bar, wordmark left, current page underlined in yellow, black
  "Early access" pill on the right.
- **Home hero:** the deck cover. Large logo (`klera-logo-full.png`, bulb and wordmark,
  transparent), the tagline in bronze, then slot H1.
- **Other heroes:** uppercase title and lead left, a media slot right; stacked below 900px.
- **Build pages from `.sec-head` sections**, one deck pattern per section, no pattern twice
  in a row.

## Figures

One data figure remains, `assets/figures/two-students.svg`, generated by
`python3 tools/build_figures.py`. The other figures and the architecture diagram generator
were deleted in the September 2026 cleanup.

## Early access

One form, on `/`, posting straight to Supabase PostgREST. The key in
`assets/site-config.js` is a publishable key and is meant to be public; `supabase/waitlist.sql`
grants it INSERT on the waitlist table and nothing else, with no SELECT policy and no SELECT
grant, so it cannot read the list back. Run that SQL once per project. If the key is missing
the form disables itself and says so rather than silently dropping signups.

The offer, stated the same way everywhere: **anyone who signs up and tests the app keeps
a free year of Klera Premium.**

## Interaction and motion

Klera is the motion. Everything else stays quiet.

- **One load moment:** the welcome wordmark, exactly as `KleraWelcomeView` plays it (3 s write in
  the amber-to-gold sweep, 0.7 s to flat Klera yellow, settle 1.18 to 0.86 on
  cubic-bezier(.2,.8,.2,1)). The bulb fades in beside it afterwards.
- **Board scenes** (help hub: Next step, Find my mistake, Solve) play when their tab opens or
  they scroll into view, with a Play again button. After a scene Klera idles at its dock.
- **The pad** plays the app's clips: rays when you stop for three seconds, thinking when you
  rub out and carry on.
- No companion and no pointer-following eyes: the app has neither.
- Animate `transform`, `opacity` and SVG path data only. Never `transition: all`.
- Panels and device frames: pointer spotlight and up to 5deg tilt, fine pointers only.
- Magnetic buttons move up to 6px toward the pointer.
- The system cursor is never replaced.
- `prefers-reduced-motion`: every piece shows its finished state and never animates.
- Klera's render loop runs only while it is on screen and the tab is visible.

## Copy

No em or en dashes (a true minus sign in a negative number is not a dash). Sentence case.
No eyebrow labels beyond one `kicker` per page naming the audience. No arrows on links.
Curly quotes. Say the uncomfortable number rather than rounding it away.

## Media

Real app media lives in `assets/klera-assets/` (see `MEDIA_SLOTS.md` for what is where and
what is still a `.slot`). Mockups are pre-framed: `.mock`, no extra radius or shadow. Bare
captures use `.shot`. Silent loops use `video[data-loop]`; image sequences use `[data-frames]`.
Fill slots with real captures only. Clips with narration ship with `controls`, never autoplay.

## Join page: theory, not code

`/join/` explains principles and ideas, and cites the research they come from. It
must not publish formulas, constants, weights, thresholds, class or type names, internal run
tables, or bug post-mortems. Architecture diagrams that named internal types were deleted.

## Theme

Light only, locked. `color-scheme: light`, `theme-color` matches `--paper`. The previous
ink-navy dark theme and its WebGL measurement explorer (`assets/signal-scene.js`) were
retired in this repaint; the explorer's content is now the four static data figures, which
are accessible and need no WebGL. Both are recoverable from commit `34b538e`.

## Pre-flight checklist

- [ ] No handwriting drawn in code anywhere
- [ ] Zero em or en dashes in visible text
- [ ] Every number traceable to a device run, and ranges drawn as ranges
- [ ] Every `.slot` is listed in MEDIA_SLOTS.md
- [ ] Nothing on /join/ reads like code: no formulas, constants or type names
- [ ] Every figure is captioned measured, modelled or illustrative, and says which on its face
- [ ] Swept phrases are three words or fewer
- [ ] Any clip with audio has `controls` and does not autoplay
- [ ] Every interactive element: visible `:focus-visible`, 44px target, hover state
- [ ] `prefers-reduced-motion` verified on every animated element, including every Klera
- [ ] Klera point data still matches the app (`KleraGlyph.swift`, `KleraWordmarkStroke.json`)
- [ ] Images carry width, height and accurate alt text; ✱ slots reserve space
- [ ] Nothing but diagrams, tables, formulas and `pre` may scroll sideways
- [ ] Rendered and looked at, at 1440px and at 390px
