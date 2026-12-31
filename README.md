# klera-site

The website of Klera, the company. Static HTML, CSS and JavaScript. **No build step and no
dependencies** — what is in the repo is what is served.

Live at <https://klera.tech> (Vercel, auto-deploys from `main`). The copy on GitHub Pages
(dariusplayer09.github.io/klera-site) sends visitors on to klera.tech.

## Run it locally

    python3 -m http.server 8000

Then open <http://127.0.0.1:8000/>. Open it over HTTP rather than `file://`, or the relative
paths and the waitlist fetch will not behave the way they do in production.

## Layout

    index.html              the home page: Klera at work, how it fits each student, exams, how to reach us
    assets/company/         company.css (About uses it too) and home.css. motion.js is the one motor for everything drawn;
                            waves.js (first screen, symbols), home.js (handwriting), shapes.js (one explanation or one
                            each), learner.js (the learner profile), stage.js (the study, and exam day), pins.js (denim)
    about/ support/ privacy/   the other pages; assets/pages/ holds their styles and scripts
    go/                     every klera.tech/go/<name> link (vercel.json rewrite)
    assets/get.js           getting Klera onto an iPad, from any page: its header lists the attributes
    assets/qr.js            the QR code maker it uses
    assets/site.js          the App Store of the visitor's country, and visit counting (klera.tech only)
    assets/kit/ink/         Klera's handwriting, exported from the app (SiteInkExportTests in the app repo)
    assets/kit/pin3d.js     the 3D pins; their symbols are ours (tools/make-infinity.py, tools/pins-and-denim.mjs)
    assets/kit/klera-engine.js   draws the bulb's movements, exported from the app
    assets/share.jpg        the picture shown when somebody shares a link
    tools/check.mjs         finds overflow, small buttons and low contrast; tools/shoot.mjs takes pictures
    exams/ for-*/ how-it-works/ investors/ join/ learner-profile/   redirects from old addresses
    tools/old-site/         the generator of the site before 2026-12-29. Don't run it: it overwrites the pages
    supabase/waitlist.sql   the newsletter table, run once per project

`assets/app`, `assets/klera-assets`, `assets/klera.*` and `assets/data` belong to the old site. Only the
redirect pages still use `assets/klera.css`.

## Before changing anything

Read `DESIGN.md`. It holds the tokens, the rule that handwriting is never drawn in code,
the rule that every number is a real measurement, and the pre-flight checklist.

## The waitlist

**Not switched on yet.** Run `supabase/waitlist.sql` once. The full early-access checklist
(table, klera.tech mailboxes, TestFlight, invite batches, free year of Premium) is in
[`supabase/SETUP.md`](supabase/SETUP.md).
