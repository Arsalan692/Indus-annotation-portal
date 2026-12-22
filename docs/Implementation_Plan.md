# ANA Annotation Portal — Implementation Plan

Status: **draft for discussion** · Last updated: 9 Dec 2026

## 1. What we are building

A small web portal where a team of Indus experts (Dr. Sabiha, Sidra and others) label the ~1,000 AIDA samples together by ticking options, with no typing. Each answer is saved to a database and can be downloaded as CSV for the FYP's pattern work.

Agreed in the Indus meeting and afterwards:

| Decision | Choice |
|---|---|
| Unit of work | **One sample per screen** (all 1–6 images of that well), with a quality flag per image; **an image that looks different from the rest can get its own answer** (agreed 9 Dec) |
| AIDA's existing labels | **Hidden** from annotators; used later to measure agreement **image by image** (all 2,079) and per sample |
| Pattern options | ICAP groups (competent level) with an **optional finer AC-code pick** |
| Structure | Nuclear / Cytoplasmic / Mitotic, each Negative or one or more patterns, each pattern with its own intensity |
| Intensity scale | Indus scale: 1+ Weak positive · 2+ Positive · 3+/4+ Strong positive (visual estimate, not a titre) |
| Image quality | Original pixels only: JPG/PNG untouched, BMP/TIFF converted losslessly (checked pixel by pixel). No down-scaling for judging |
| Hosting | Cloud, **no card on any service**: Vercel (website) + Supabase (logins, database) + images on **Cloudflare** (main, static files, free unlimited downloads) with **Google Drive** as automatic backup (agreed 9 Dec) |
| Typing | None required; one optional note box per sample, and a short description only for "Other / unclassified" |
| Team | Several Indus annotators share the work (Dr. Sabiha, Sidra, others); see §2 |
| Admins | Arsalan and Dr. Shahzad only (admin accounts are set up by Arsalan; everyone else signs up and is approved) |
| Branding | Indus Hospital & Health Network and GU Tech names may be used |

Out of scope for this portal: the Indus register digitisation (separate flowchart), Indus patient data, model predictions.

## 2. Users and the main flow

- **Annotator** (Dr. Sabiha, Sidra and other Indus readers): signs in → sees team progress → "Continue" → labels a sample → "Save & next" → … Can return to their own samples and edit them.
- **Admin** (Arsalan, Dr. Shahzad): sees everyone's progress, downloads the CSV, adds or removes annotators.

**How the team shares the work (shared pool)**
- All samples sit in one shared pool. "Continue" gives each person the next sample **nobody else has done or is working on**, so the team covers the ~1,000 samples together without doing the same ones twice.
- Opening a sample **reserves** it for that person. If they leave it untouched for 30 minutes the reservation lapses and it returns to the pool (their draft is kept and they can still finish it).
- Each person sees **team progress** (e.g. "412 / 998 done by the team, 96 by you") and their own list.
- **Each sample is labelled exactly once.** Once someone submits it, it leaves the pool for everyone. No repeats.
- **Changing a submitted sample**: the person who labelled it can reopen it any time (Home → Your samples) and change any answer, including an image's quality; it stays submitted with its original submit date. **Admins (Arsalan, Dr. Shahzad) can also open and correct anyone's sample.** (Agreed 8 Dec.)
- **Change history**: every save of a submitted sample is recorded: who changed it, when, and the answer before and after. Admins can see a sample's history; the export can include it. (Agreed 8 Dec.)

```
Sign in ─▶ Home (progress, Continue, my drafts / borderline list)
              │
              ▼
        Annotation screen ──Save & next──▶ next sample in my order
              │
        (Admin only) Admin page: progress per annotator, CSV download, manage users
```

The pool is served in a **fixed random order**. AIDA numbers its samples in label order (e.g. samples 1–5 are all Centriole), so showing them in number order would hint at the answers.

## 3. Architecture

```
Browser (React app on Vercel)
  ├── Supabase Auth ......... email + password per annotator (accounts created by admin)
  ├── Supabase Postgres ..... profiles, annotations, reservations (row-level security: you see only your own
  │                           answers; everyone sees which samples are taken; admins see all)
  ├── Cloudflare (main) ..... full / preview / thumb as static files at ana-portal-images.…workers.dev
  │                           (images only, no code; not indexed; config cloudflare/images.wrangler.jsonc)
  └── Google Drive (backup) . the same files in one folder, read through the Drive API (key limited to the
                              Drive API and the portal's address); used for an image only if Cloudflare fails
  manifest.json (no labels, random names, Drive file ids) ships with the site

Laptop only (never uploaded)
  └── data/web/private/key_map.csv ... links random sample codes ↔ AIDA sample numbers
```

- A **local test mode** (no accounts, answers kept in the browser) lets us build and test everything before the Supabase account exists. A banner makes it obvious.
- **Blinding**: the portal shows codes like `S-4182`; image files have random names. Only the local key map links them back to AIDA.

## 4. Folder organisation

```
Annotation-Portal-For-Indus/
├── README.md                  what this is, how to run it
├── CLAUDE.md                  working notes for future sessions
├── docs/
│   ├── Implementation_Plan.md this file
│   ├── Annotation_Guide.md    one-page guide for doctors (Phase 8)
│   └── Admin_Guide.md         adding users, exporting data (Phase 8)
├── meetings/
│   └── 2026-12-08 Indus annotation meeting/
│       ├── video/   Part 1 and Part 2 recordings
│       ├── audio/   extracted WAVs
│       ├── transcripts/  part1.txt, part2.txt (Roman Urdu)
│       └── slides/  frames of Sidra's slides
├── scripts/
│   ├── prepare_images.py      AIDA → lossless web copies + manifest (Phase 1)
│   ├── drive_index.py         Drive folder → file ids in the manifest, checksum check (Phase 6)
│   ├── verify_image_host.py   downloads every image from the main host and compares it with the laptop copy
│   └── join_export.py         JSON export + key map + AIDA labels → comparison workbook (Phase 7, laptop only)
├── supabase/
│   └── migrations/            database tables and security rules (Phase 5)
├── web/                       the React app
│   └── src/
│       ├── app/               routes, layout, providers
│       ├── components/        shared UI (buttons, segmented control, chips…)
│       ├── features/          annotate/, home/, admin/, auth/
│       ├── config/            ICAP pattern catalogue, intensity scale
│       ├── lib/               validation, export, ordering, image URLs
│       ├── store/             local test store + Supabase store (same interface)
│       └── styles/
└── data/                      generated, git-ignored
    └── web/  full/ preview/ thumb/ manifest.json  private/key_map.csv
```

Git ignores `data/`, `meetings/`, videos, audio and secrets. Dataset images never go into git.

## 5. What one annotation records

Per sample (one annotation per sample):

- **Image quality** for each image: Good · Blurry · Too bright/too dark · Too few cells · Unusable
- **Nuclear**: Negative, or patterns. Each pattern: group, optional AC code, intensity
- **Cytoplasmic**: same
- **Mitotic**: Negative, patterns, or "Can't assess (no dividing cells)"
- **Confidence**: Confident · Borderline / not sure
- **Estimated titer** (optional, whole sample; asked for by Dr. Shahzad, 22 Dec): 1:80 · 1:160 · 1:320 · 1:640 · Other (typed). Nothing is chosen at first; left empty it is exported as "Not given"; tapping the choice again clears it. An estimate: a real titer needs serum dilution. Never blocks saving
- **Note** (optional)
- Status (draft or submitted), time spent, timestamps, who last changed it
- **Own answer for an image** (optional, only in samples with 2 or more images; see §5.1)
- **History** (separate table): one row per change after submission, with the editor, time, and the previous and new answer

**ANA result** is computed, not ticked: from the nuclear row (Indus rule: cytoplasmic staining alone is reported as ANA negative). Strongest nuclear intensity gives the grade.

**Pattern options** (ICAP; the bold group is the tick, the codes in brackets are the optional finer pick):

| Nuclear | Cytoplasmic | Mitotic |
|---|---|---|
| **Homogeneous** (AC-1) | **Fibrillar** (AC-15 linear, AC-16 filamentous, AC-17 segmented) | **Centrosome** (AC-24) |
| **Dense fine speckled / speckled with metaphase staining** (AC-2, AC-30) | **Discrete dots** (AC-18) | **Spindle fibres** (AC-25) |
| **Speckled** (AC-4 fine, AC-5 large/coarse, AC-31 myriad tiny dots) | **Speckled** (AC-19 dense fine, AC-20 fine) | **NuMA-like** (AC-26) |
| **Centromere** (AC-3) | **Reticular / AMA** (AC-21) | **Intercellular bridge** (AC-27) |
| **Nuclear dots** (AC-6 multiple, AC-7 few) | **Polar / Golgi-like** (AC-22) | **Mitotic chromosomes** (AC-28) |
| **Nucleolar** (AC-8 homogeneous, AC-9 clumpy, AC-10 punctate) | **Rods and rings** (AC-23) | **Other / unclassified** (AC-XX) |
| **Nuclear envelope** (AC-11 smooth, AC-12 punctate) | **Other / unclassified** (AC-XX) | |
| **Pleomorphic** (AC-13 PCNA-like, AC-14 CENP-F-like) | | |
| **Topo I-like** (AC-29) | | |
| **Other / unclassified** (AC-XX) | | |

The catalogue lives in one config file, so Indus can add or rename options without code changes elsewhere.

### 5.1 Own answer for an image (agreed 9 Dec)

The sample answer describes what the sample shows overall. When one image clearly shows something different (another pattern, a different intensity, negative while the others are positive), the annotator marks that image **"Answer differs"** and gives it its own nuclear / cytoplasmic / mitotic answer. Images without their own answer take the sample answer.

- Only offered in samples with 2 or more images (493 samples, 1,574 images); the 505 single-image samples are unchanged.
- **Where:** at the top of Findings, a quiet line "One image looks different? Give it its own answer" opens a list of the sample's images (thumbnails). Choosing one copies the sample answer into that image's answer (so only what differs needs changing) and adds a selector above the answers: *Whole sample · Image 2 · Image 4*, each with its result (e.g. "Positive 2+", or "Not finished"). The image-quality list marks those images "Own answer". (Built this way instead of a switch in each quality row: the control sits where the answers are, and the quality rows stay uncluttered.) Choosing an image shows that image in the viewer, and a line under the selector says "Answering for image 2 only". "Remove own answer" under the selector removes it (after a confirm if it says something different from the sample).
- **Rules:** an image's answer must be complete, like the sample's; its ANA result is computed the same way and shown on its selector chip. Confidence and the note stay per sample. An image marked Unusable cannot have its own answer.
- **Stored** inside the same answer record (`imageAnswers`, keyed by image), so the database, reservations and change history need no changes.

**Export and comparison:** two tables. *Samples*: one row per sample (below). *Images*: one row per image (2,079): sample code, image number, image quality, whether the image has its own answer, and the answer that applies to it (its own, or the sample's).

**CSV export**: one row per sample. Columns: sample code, annotator, status, image count, image quality, then for each compartment its status and patterns (e.g. `AC-4:2+; AC-1:3+`), ANA result and grade, confidence, note, time spent, dates. The laptop-only join script adds the AIDA sample number and AIDA's original label for analysis, and compares **every image** with AIDA's label for that image file (scores with and without Unusable images), plus a per-sample table.

## 6. UI and UX principles

**Look**: the ANA / LAB theme: warm off-white canvas `#f7f7f2`, ink `#14213d`, blue accent `#245dd8`, IBM Plex Sans for UI, Newsreader for headings. Quiet, clinical, no decoration around the images. Images sit on a dark neutral background so fluorescence reads correctly.

**Easy for doctors**
- One screen, one decision flow: quality → nuclear → cytoplasmic → mitotic → confidence → Save & next.
- Big, clear tick targets (at least 40 px); options appear only when relevant (patterns show only after "Positive").
- "All negative" one-click button; the most common patterns first.
- Plain labels with the AC code beside them, and a one-line hint per pattern.
- Clear "what's missing" message instead of a disabled button with no reason.
- Nothing typed except optional notes.

**Smooth**
- Sharp preview appears instantly; the full-quality original loads behind it and swaps in. A small badge says "Full quality" once loaded.
- The next sample's images load in the background while the doctor works.
- Autosave of drafts (no "lost my work"); saving never blocks the screen.
- Light, short transitions only; honours the "reduce motion" system setting. No animation on the microscopy images.

**Viewer**: fit to screen, zoom (scroll / pinch / buttons), 1:1 pixel view, drag to pan, thumbnails of the sample's other images. No brightness or contrast filters (intensity must be judged on the real image).

**Responsive**

| Screen | Layout |
|---|---|
| Desktop / laptop (≥ 1024 px) — main target | Image viewer left (~60%), answer panel right; panel scrolls on its own |
| Tablet (768–1023 px) | Viewer on top (~55% of height), answer panel below; landscape tablets use the desktop layout |
| Phone (< 768 px) | Works for checking progress and light use: stacked layout, sticky Save bar at the bottom. Not recommended for labelling (screen too small to judge patterns); a gentle note says so |

**Accessibility**: full keyboard use, visible focus, good contrast, never colour alone (positive/negative use words and shapes, not green/red, as in ANA / LAB).

### 6.1 Design and motion pass (Phase 3b, requested 8 Dec)

Goal: the portal should feel crafted, calm and alive, not like a generic template. Motion explains what changed; it never slows the doctor down.

**Crafted look**
- Editorial typography: Newsreader for sample codes, headings and numbers; tabular figures for counts and zoom.
- A distinctive, light sign-in page: text on the plain canvas; three floating fluorescence specimen tiles with label chips (generated illustrations, labelled as such) over a faint cobalt etching, drifting gently and leaning towards the mouse. Dark-panel and cell-field versions were tried on 8 Dec and rejected (legibility, too dark). Image sources: `web/assets-source/art/`.
- Fewer boxes: section dividers and spacing instead of a card around everything; one accent colour used sparingly.
- No "Phase N" notes visible to doctors on the main screens; unbuilt parts are hidden or shown as tidy empty states.

**Motion (using the `motion` library, as in ANA / LAB)**
- Sliding selection: the highlight glides between Negative / Positive, intensity, confidence, the active nav link and the active thumbnail.
- Intensity as a slider: a stepped track 1+ → 2+ → 3+/4+ whose fill grows and brightens as intensity rises (blue, not green, so it never reads as "good").
- Patterns: ticking a pattern expands its detail row smoothly; removing collapses it.
- Sample to sample: a quick fade (Arsalan chose sliding selections only: no sliding between samples, no image carousel, no landing-page slider).
- Save button: "Saving…" turns into a tick, then moves on.
- Page changes: short shared fade-and-rise; dialogs and menus scale in from where they were opened.
- Viewer: button and keyboard zooms ease smoothly; wheel and pinch stay instant.
- Home (Phase 4): progress numbers count up, the progress bar fills.

**Rules**
- Transform and opacity only, 150–350 ms, spring easing; 60 fps on a normal laptop.
- Never animate the microscopy image's brightness or colour.
- The system's "reduce motion" setting turns movement off (fades only).

**Keyboard shortcuts** (shown in a help popover): ← / → switch image, `F` full screen on/off (`Esc` exits), `0` fit, `1` 1:1 view, `+`/`−` zoom, `N` all negative, `Ctrl+Enter` Save & next.

## 7. Phases

Each phase ends with a check we agree on before moving on.

| # | Phase | What gets done | Done when |
|---|---|---|---|
| 0 | **Organise and foundations** | Folder layout from §4; move meeting files into `meetings/`; README, CLAUDE.md, `.gitignore`; git repo | Folder matches §4; nothing private tracked by git |
| 1 | **Image preparation** | `prepare_images.py`: lossless full copies, preview and thumbnail, random codes, manifest without labels, private key map. *(Already running.)* | 2,079 images done, 0 lossless-check failures, manifest has no AIDA ids or names |
| 2 | **App shell and design system** | Vite + React + TypeScript + Tailwind; theme tokens; layout; shared components (button, segmented control, chip, card, toast, dialog); local test mode; routing; responsive shell | Shell runs at desktop, tablet and phone sizes; type-check and build pass |
| 3 | **Annotation screen** (core) | Viewer (progressive loading, zoom/pan, thumbnails, quality flags); three compartment panels; validation; autosave; Save & next / Back / Skip; prefetch; keyboard shortcuts | A full sample can be labelled with mouse only and with keyboard only; unit tests for validation and ANA-result logic pass |
| 4 | **Home and review** | Team and personal progress, Continue, lists of drafts / borderline / done, edit a submitted sample | Progress numbers match the saved answers; editing works |
| 5 | **Accounts, database and shared pool** | Supabase project, tables, row-level security, sign-in, roles; reservations so two people never get the same sample; a sample can be submitted only once; **admins can edit anyone's sample**; **change history** of every edit after submission (written by the database itself, so it cannot be skipped); switch from local store to Supabase | Two test annotators working at the same time never get the same sample; a submitted sample never comes up again; an annotator cannot change a colleague's sample but an admin can; every edit appears in the history with before and after; admin sees everything |
| 6 | **Image hosting (Google Drive)** | Test with 10 images first; then upload full/preview/thumb to one dedicated Drive folder ("ANA Portal Images — do not touch"), record each file id in the manifest, share as anyone-with-link; Google Cloud project with no billing, API key restricted to Drive read-only and the portal's address; automatic retry on rate limits | Every image loads through the Drive API; full-quality file is byte-identical to the local one |
| 6b | **Own answer for an image** (§5.1) | "Answer differs" switch per image, Whole sample / Image N selector, copy-from-sample, validation and ANA result per image, viewer follows the selected image, Home and review unchanged; unit tests | An image's own answer saves, reloads, validates and can be removed; single-image samples look exactly as before |
| 7 | **Admin and export** | Admin page: progress per annotator, CSV/JSON download, add/remove annotators; `join_export.py`: on the laptop only, joins the export with the private key map and AIDA's labels and writes a comparison workbook with one row per image (all 2,079, using the image's own answer when it has one) and one per sample (ANA result agreement and kappa, per-pattern agreement after mapping AIDA's pattern names to ICAP codes, exact and partial pattern-set match, list of disagreements by sample code; AIDA has no intensity, so intensity is not compared) | Exported CSV opens in Excel and matches what was ticked |
| 8 | **Testing, deploy and pilot** | Browser tests at three screen sizes; slow-network test; deploy on Vercel; guides for doctors and admin; **pilot: Sidra labels ~20 samples**, we fix what she reports | Pilot feedback addressed; live link shared with Dr. Shahzad |

**Status (9 Dec 2026)**
- Phase 0 — **done**: folders as in §4, meeting files in `meetings/2026-12-08 Indus annotation meeting/`, README and CLAUDE.md added; git tracks only docs, scripts and notes.
- Phase 1 — **done**: 998 samples / 2,079 images; 1,073 converted to lossless WebP (all passed the pixel check), 1,006 JPG/PNG copied untouched; full set 5.26 GB, previews 256 MB, thumbnails 14 MB; manifest contains no AIDA numbers, file names or labels.
- Phase 2 — **done**: React 19 + TypeScript + Vite + Tailwind v4 app in `web/` with the ANA / LAB theme; shared components (button, single-choice and multi-choice controls, card, badge, banner, progress bar, fields, dialog, toast, empty state, loading states); top-bar shell with phone menu; sign-in page and local test mode; routes for Home, Annotate, Admin (admins only) and a dev-only component gallery at `/dev/ui`; honest "Phase N" placeholders. Type-check, lint, 5 unit tests and production build pass; checked in the browser at 1280×800, 1024×768, 768×1024 and 375×812 with no sideways overflow.
- Phase 3 — **done**: annotation screen at `/annotate/:code` with the ICAP catalogue (`web/src/config/patterns.ts`); image viewer (instant preview then full-quality original, fit, wheel/pinch zoom around the pointer, drag to pan, 1:1 pixels, thumbnails, quality flags, no filters); image quality per image; nuclear / cytoplasmic / mitotic with patterns, optional finer AC code and intensity; "All negative"; computed ANA result; confidence; optional note; check for missing answers with messages and scroll to the first problem; autosave of drafts (saves queued in order; a submitted sample is never turned back into a draft); Save & next / Skip / Back; shared-pool "Continue" (your own drafts first, then the next sample nobody has started); colleagues' samples are view-only; shortcuts (← → F 1 + − N Ctrl+Enter ?); next sample prefetched. 23 unit tests, lint and build pass. Tested in the browser with real AIDA images at phone and narrow widths, and by measurement at 1024 px; found and fixed one save race (submitted answer overwritten by a draft). Not yet walked through with Tab-key-only navigation.
- Phase 3b — **done** (design and motion pass, §6.1): `motion` library; selection highlight glides in every single-choice control, the finer-pattern pills, the header nav and the image thumbnails; intensity is a stepped slider (click, drag or arrow keys; fill and glow grow with the step); pattern rows and messages expand and collapse smoothly; ticks pop in; buttons press in; menus grow from their button; dialog lifts in; button/key zooms ease while drag/wheel/pinch stay instant; Save & next shows a tick before moving on; new light sign-in page with floating specimen tiles, label chips, a faint etching, mouse parallax and staggered entrance (fits a 1366×768 laptop without scrolling); "Phase N" notes removed from Home. Reduced-motion setting respected. Fixed in testing: hidden screen-reader text stretched the annotation page on narrow screens.
- Phase 4 — **done**: Home with team progress (count-up total and percentage; stacked bar: by you / rest of team / in progress / not started) and personal stats (done by you, your drafts, labelled today, average time per sample); "Finish your draft" / "Continue labelling" / "Start labelling" button; "Your samples" list with Drafts / Borderline / Done tabs, code search and Show more; opening a finished sample shows "Save changes", keeps it submitted (original submit time kept) and returns to where you came from. 29 unit tests, lint and build pass; numbers checked against seeded test answers for two annotators; editing checked end to end; phone and narrow layouts checked.
- Viewer update (8 Dec, after Phase 4): **full-screen image mode** (button or `F`; covers the whole window and, where the browser allows, the whole screen; Exit button or `Esc`); toolbar relabelled Fit / 1:1 / Full screen with larger targets in full screen. Fixed: toolbar buttons did not respond to mouse clicks (the image grabbed the press for dragging), and the page fade-in kept full screen from covering the header.
- Phase 5 — **built; waiting for the first real accounts** to test sign-in end to end. Supabase project `indus-annotation-portal` (Mumbai). Migrations in `supabase/migrations/`: profiles (role, inactive until an admin activates), annotations (one per sample), reservations (30 min, renewed while open), annotation_history (written by a trigger on every edit after submission), guard triggers (ownership never changes, submitted stays submitted), `pool_state` / `reserve_sample` / `release_sample` functions, role checks in a private schema, explicit grants (nothing for anonymous visitors). 19 security scenarios tested inside the database with temporary users (all pass, cleaned up). App: email + password sign-in, Supabase store, pool with reservations, view-only page for samples others have, admin corrections with a banner, change-history panel for admins, refresh of team progress every 30 s. Test mode still works when the two lines in `web/.env.local` are commented out. 33 unit tests, lint and build pass.
- Phase 5 addition (8 Dec): **self sign-up with admin approval** (agreed with Arsalan): `/signup` page (name, email, password); new accounts are inactive annotators until an admin approves them; a sign-up can never make itself admin; admin page lists people waiting (Approve) and the team (Remove access, not for admins or yourself); Home shows admins how many are waiting. Database functions `admin_list_users` / `admin_set_active` (admins only), 9 more scenarios tested in the database. Supabase setting to change: Authentication → Email → **Confirm email off** (sign-up stays on). Arsalan's account is the first admin (activated 8 Dec).
- Phase 5 end-to-end test (8 Dec, in Arsalan's Chrome against the real database, accounts "Arsalan Ahmed" (admin) and "Tester"): admin page lists the team; admin correction of Tester's submitted sample keeps owner and status and is recorded in the history; opening a free sample reserves it for 30 min; a sample reserved by Tester is skipped by Save & next and shows "Tester is working on this sample"; leaving an untouched sample releases it, both through the app and when the tab closes or reloads (added `releaseOnExit`). Changed after testing: the history merges one person's edits within 10 minutes into one entry (`20261208140000_history_merge.sql`; tested in the database).
- Phase 6 — **done** (9 Dec): images uploaded by hand to Arsalan's Google Drive (`ANA Portal Images` with `full` / `preview` / `thumb`, anyone with the link can view); Google Cloud project with no billing, API key limited to the Drive API and the portal's addresses. `scripts/drive_index.py` lists the folder through the API, matches every file to the laptop copy by name and MD5 checksum, downloads a sample of full images to compare byte for byte, and writes `web/public/manifest.json` with each image's Drive ids. Result: 6,237 of 6,237 files matched (2,079 per size), 15 full images byte-identical, all 998 samples load from Drive. No fallback to the laptop: with a Google key set (always, in the deployed portal) every image comes from Drive, the portal refuses to start if any image lacks a Drive id, and the production build stops if the key is missing or `public/manifest.json` is incomplete (`src/lib/driveCheck.ts`, checked in the build and by unit tests). Local images remain only for offline development without a key. Checked in Chrome: preview, then full quality, from Drive. Site-wide UI fixes the same day: base CSS moved into `@layer base` so spacing utilities apply, `cn` uses `tailwind-merge`, section numbers and legends no longer touch their boxes.
- Phase 6b — **done** (9 Dec): own answer for an image (§5.1). `imageAnswers` in the answer record (no database change; older answers load unchanged); editing goes through a scoped view, so the compartment panels, "All negative" and the `N` key work on whichever answer is selected; checks name the image ("Image 3, Cytoplasmic: …") and Save & next opens that image's answer and scrolls to the problem; the Overall box lists each image's own ANA result; marking an image Unusable drops its own answer; the change history records added / changed / removed image answers. 8 new unit tests (45 in all), lint and build pass. Checked in the browser in local test mode at 1366×768 and 375×812: add, edit, Save & next pointing to image 2, reload keeps it, remove with confirm, Unusable drops it, single-image samples unchanged; fixed in testing: with 5 images the selector was squeezed on a phone, now wraps onto two rows. Then checked in Chrome against the real database (Arsalan's admin account, sample S-0024): the image answer is stored inside the record, survives a full reload, the sample submits with it, an edit after submission keeps it submitted and adds one history row that the admin panel shows as "Image 2 nuclear: … 2+ → … 3+/4+"; test answer, history row and reservation deleted afterwards (database back to 0 / 0 / 0).
- Phase 6c — **done** (9 Dec): backup host. Cloudflare static files (free, no card) as the main image host, Drive as automatic backup: `HostImg` tries Cloudflare, then the same file on Drive; prefetching does the same; the viewer shows "didn't load" only when both fail. Production builds stop unless both hosts are set and every image has its Drive ids. Uploaded from `data/cf-images` (hard links to the three image folders plus `_headers` with CORS / long cache / noindex and a `robots.txt`); the key map is never staged. Note: `wrangler pages project create` (Wrangler 4.172) also, unasked, added a Cloudflare build plugin and `wrangler.jsonc` to `web/` and deployed a build of the portal to the same address; the image upload replaced it minutes later (checked: the address serves only images, `/`, `/index.html` and `/manifest.json` return 404), and the added files were removed. Image uploads now use `cloudflare/images.wrangler.jsonc` (`npm run images:deploy`). `scripts/verify_image_host.py` downloaded all 6,237 files back from Cloudflare: 6,237 identical to the laptop copies. Checked in Chrome: normal load comes only from Cloudflare (Full quality reached); with Cloudflare pointed at a wrong path every image switched to Drive and reached Full quality. 49 unit tests, lint and build pass.
- Phase 7 — **done** (9 Dec): Admin page shows **progress by annotator** (finished, drafts, borderline, today, last 7 days, average time, last active; team members with nothing yet are listed; table on laptop/tablet, cards on a phone) and **Download data**: Samples CSV (one row per sample), Images CSV (one row per image, with the answer that applies to it), Everything JSON (lossless). CSVs open in Excel (UTF-8 BOM, CRLF, quoting; a typed note can't run as a formula). Both finished and draft answers are exported, with a status column. `scripts/join_export.py` (laptop only) joins the JSON export, the private key map and AIDA's cleaned labels (`Model Training/prepared/aida_binary/manifest.csv`, 2,000 of 2,079 images; the other 79 have no unambiguous AIDA label and are listed, not scored) and writes `data/analysis/aida_comparison_<time>.xlsx`: Summary (positive/negative agreement and kappa both as "AIDA label vs any staining" and "AIDA nuclear patterns vs ANA result", exact pattern match, overlap, finer-code agreement, per-group table), Images (all 2,079), Disagreements, Samples, Pattern map. All 23 AIDA pattern names map to portal groups; AIDA's CytoplasmicSpeckled also accepts Discrete dots (AC-18), Tubulin also accepts cytoplasmic Fibrillar. Tested with stand-in exports built from AIDA's own labels: a perfect copy gives 100% agreement and kappa 1.0 on every measure (proves the joining); a copy with planted mistakes in 15% of samples lowers agreement accordingly and lists them. 54 unit tests, lint and build pass; admin page checked in test mode (seeded answers, laptop and phone) and in Chrome against the real database.
- Phase 8 — **live, pilot next** (9 Dec): deployed on Vercel at https://indus-annotation-portal.vercel.app from GitHub `main` (Root Directory `web`, five production variables). `web/vercel.json`: typed-in links open the app, security headers, no indexing, image list not cached; `robots.txt` blocks search engines. The production build now also refuses to run without the Supabase settings (found when the first deployment ran in test mode because one variable name was misspelled). Google key: Drive API only, websites limited to the live address and localhost:5180 / 127.0.0.1:5180 (checked: allowed from those, refused from other sites and from requests without a referrer). Supabase Site URL set to the live address. Checked live in Chrome as admin: real sign-in (no test mode), Home, a sample, every image from Cloudflare (page 0.28 s; a 0.4 MB full image 0.46 s; the largest image, 6.8 MB, 6.7 s at about 8 Mbps; average full image 2.4 MB, so roughly 10 s at 2 Mbps, with the preview showing within a second and the next sample prefetched while labelling); the Drive backup loads from the live address; leaving a sample released its reservation; database back to 0 / 0 / 0. Tablet and phone layouts were checked locally on the same code (Chrome window could not be resized while maximized). Guides written: `docs/Annotation_Guide.md` (doctors) and `docs/Admin_Guide.md`. Open: there is no way for a doctor to reset a forgotten password (the sign-in page says to ask an admin, but Supabase can only email a reset link and the portal has no page to set the new password). Next: pilot with Sidra (~20 samples), then fix what she reports.
- Titer and phone pass (22 Dec): optional estimated titer added to the Overall box, change history, both CSVs (written `1 in 160` so Excel does not read a time), JSON and the comparison workbook; no database change, older answers load unchanged. Phone layout: images take about a third of a portrait phone so the answers have more room (399 px instead of 301 at 375×812); phones held sideways show images and answers side by side; sign-in form near the top; text fields 16 px (iPhones no longer zoom in); larger remove buttons. Measured on Home, Annotate and Admin at seven sizes from 320×568 to 1366×768: no sideways overflow.
- Faster first load (22 Dec, after slow loading on some Wi-Fi networks): the app ships a compact image list (`src/lib/sampleList.ts`, built from `public/manifest.json`, about 25 KB instead of 239 KB); the full list with Drive ids is fetched only when a Cloudflare image fails. The list and the server connections start before the sign-in check; a loading screen shows before the code arrives; loading requests have a 15 s limit and one retry (saves are never repeated); after 8 s the loading screen offers a reload; libraries are separate files so updates download less.
- Second address (22 Dec): one team member's Wi-Fi could not reach Vercel, while the database and Cloudflare opened. The same build is also served from Cloudflare at https://portal.indus-annotation-portal.workers.dev (`cloudflare/site.wrangler.jsonc`, `npm run site:deploy`).

Phases 2–4 need no accounts. Phases 5–6 need the Supabase account and the storage decision; phase 8 needs Vercel.

## 8. Timeline

Promised to Dr. Shahzad: a first version in 2–3 days.

| Day | Phases |
|---|---|
| Day 1 | 0, 1 (finishing), 2, start 3 |
| Day 2 | 3, 4 — a complete portal working locally in test mode |
| Day 3 | 5, 6, 7 — online with real accounts (needs accounts ready) |
| After | 8 — pilot with Sidra and fixes |

A local demo can be shown at the end of Day 2 even if the cloud accounts are not ready.

## 9. Risks

| Risk | How we handle it |
|---|---|
| Slow hospital internet | Instant preview, background full image, prefetch of the next sample |
| Lost work | Autosave drafts to the database; resume where you left off |
| Hints at the answers | Random codes and file names, random order per annotator, labels never uploaded |
| Google Drive changes its rules or slows us down | Official Drive API only (no embed tricks); image address is one setting, so storage can be swapped (e.g. AWS free plan) without app changes |
| **Google blocks image downloads from a network** (seen twice on 9 Dec from Arsalan's connection: every Drive download returned Google's "Sorry… automated queries" page until the block lifted by itself) | Handled 9 Dec: images now load from Cloudflare (static files, no download limit); Drive is only the backup, used per image when Cloudflare fails. Both copies checked byte for byte |
| Image folder deleted or unshared by accident | One clearly named folder; local copy in `data/web` can be re-uploaded with the script |
| Annotator fatigue | One-click negatives, minimal steps; progress visible; can stop any time |
| Options don't match Indus practice | Catalogue in one config file; pilot with Sidra before full rollout |

## 10. Open decisions

1. **Annotator list**: names and emails of the Indus readers who will get accounts (needed in Phase 5).

Settled on 8 Dec: team of annotators sharing a pool (Dr. Sabiha, Sidra, others); **each sample labelled once, no repeats, no agreement set**; admins are Arsalan and Dr. Shahzad only; Indus / GU Tech names may be used; meeting date 8 Dec 2026; no payment card on any service; **images on Google Drive** (Arsalan's account, 400 GB plan); B2 rejected (1 GB/day download cap too low for a team), Cloudflare R2 rejected (card), AWS free plan kept as fallback (closes after 6 months).
