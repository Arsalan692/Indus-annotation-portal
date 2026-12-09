# ANA Annotation Portal — Implementation Plan

Status: **draft for discussion** · Last updated: 9 Dec 2026

## 1. What we are building

A small web portal where a team of Indus experts (Dr. Sabiha, Sidra and others) label the ~1,000 AIDA samples together by ticking options, with no typing. Each answer is saved to a database and can be downloaded as CSV for the FYP's pattern work.

Agreed in the Indus meeting and afterwards:

| Decision | Choice |
|---|---|
| Unit of work | **One sample per screen** (all 1–5 images of that well), with a quality flag per image |
| AIDA's existing labels | **Hidden** from annotators; used later to measure agreement |
| Pattern options | ICAP groups (competent level) with an **optional finer AC-code pick** |
| Structure | Nuclear / Cytoplasmic / Mitotic, each Negative or one or more patterns, each pattern with its own intensity |
| Intensity scale | Indus scale: 1+ Weak positive · 2+ Positive · 3+/4+ Strong positive (visual estimate, not a titre) |
| Image quality | Original pixels only: JPG/PNG untouched, BMP/TIFF converted losslessly (checked pixel by pixel). No down-scaling for judging |
| Hosting | Cloud, **no card on any service**: Vercel (website) + Supabase (logins, database) + **Google Drive** (images, through the Drive API) |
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
  └── Google Drive .......... full / preview / thumb copies in one dedicated folder, read through the
                              Drive API (key limited to Drive read-only and to the portal's address);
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
│   └── join_export.py         CSV export + key map → analysis table (Phase 7)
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
- **Note** (optional)
- Status (draft or submitted), time spent, timestamps, who last changed it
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

**CSV export**: one row per sample. Columns: sample code, annotator, status, image count, image quality, then for each compartment its status and patterns (e.g. `AC-4:2+; AC-1:3+`), ANA result and grade, confidence, note, time spent, dates. The laptop-only join script adds the AIDA sample number and AIDA's original label for analysis.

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
| 7 | **Admin and export** | Admin page: progress per annotator, CSV/JSON download, add/remove annotators; `join_export.py` | Exported CSV opens in Excel and matches what was ticked |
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
- Phase 6 — **done** (9 Dec): images uploaded by hand to Arsalan's Google Drive (`ANA Portal Images` with `full` / `preview` / `thumb`, anyone with the link can view); Google Cloud project with no billing, API key limited to the Drive API and the portal's addresses. `scripts/drive_index.py` lists the folder through the API, matches every file to the laptop copy by name and MD5 checksum, downloads a sample of full images to compare byte for byte, and writes `web/public/manifest.json` with each image's Drive ids. Result: 6,237 of 6,237 files matched (2,079 per size), 15 full images byte-identical, all 998 samples load from Drive. The portal falls back to local files for any image without a Drive id. Checked in Chrome: preview, then full quality, from Drive. Site-wide UI fixes the same day: base CSS moved into `@layer base` so spacing utilities apply, `cn` uses `tailwind-merge`, section numbers and legends no longer touch their boxes.
- Phases 7–8 — not started.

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
| Image folder deleted or unshared by accident | One clearly named folder; local copy in `data/web` can be re-uploaded with the script |
| Annotator fatigue | One-click negatives, minimal steps; progress visible; can stop any time |
| Options don't match Indus practice | Catalogue in one config file; pilot with Sidra before full rollout |

## 10. Open decisions

1. **Annotator list**: names and emails of the Indus readers who will get accounts (needed in Phase 5).

Settled on 8 Dec: team of annotators sharing a pool (Dr. Sabiha, Sidra, others); **each sample labelled once, no repeats, no agreement set**; admins are Arsalan and Dr. Shahzad only; Indus / GU Tech names may be used; meeting date 8 Dec 2026; no payment card on any service; **images on Google Drive** (Arsalan's account, 400 GB plan); B2 rejected (1 GB/day download cap too low for a team), Cloudflare R2 rejected (card), AWS free plan kept as fallback (closes after 6 months).
