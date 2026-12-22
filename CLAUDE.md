# CLAUDE.md

Working notes for Claude Code sessions in this folder.

## What this is

The ANA Annotation Portal: Indus experts (Dr. Sabiha Anis, Sidra and others) label the ~1,000 AIDA HEp-2 samples together. One sample per screen; each sample is labelled **once** (shared pool with reservations, no repeats). Admins: Arsalan and Dr. Shahzad only.

**Read `docs/Implementation_Plan.md` first.** It holds the agreed decisions, the option catalogue, the UI rules and the phase table. Work phase by phase and start a phase only after the user approves it; update the plan's status when a phase is verified.

## Agreed decisions (don't reopen without the user)

- Per-sample annotation with a quality flag per image.
- AIDA's existing labels are hidden: never upload them, never show AIDA sample numbers or original file names. Use the random codes from `data/web/manifest.json`.
- Options: ICAP groups (competent level) with an optional finer AC code; nuclear / cytoplasmic / mitotic each Negative or patterns with intensity 1+ / 2+ / 3+-4+ (Indus scale, a visual estimate). ANA result is computed from the nuclear row.
- Image quality: original pixels only (JPG/PNG untouched, BMP/TIFF lossless WebP). Previews are only a loading placeholder. Never apply brightness/contrast filters to microscopy.
- Hosting with no payment card anywhere: Vercel + Supabase free plans; images on Cloudflare static files (main, `cloudflare/images.wrangler.jsonc`) with the user's Google Drive via the Drive API as automatic backup (agreed 9 Dec). The portal also has a Cloudflare copy (https://portal.indus-annotation-portal.workers.dev) because some providers block Vercel; GitHub Actions updates it on every push (`.github/workflows/cloudflare.yml`). Never run `wrangler` in `web/` without a `--config` from `../cloudflare/`: its project setup rewrites the app and deploys it.
- UI: clean, professional, easy for doctors, smooth, responsive (laptop first, tablet stacked, phone usable). ANA / LAB theme: canvas `#f7f7f2`, ink `#14213d`, accent `#245dd8`, IBM Plex Sans + Newsreader. Positive/negative never shown as green/red.
- Indus Hospital & Health Network and GU Tech names may be used.

## Layout

- `scripts/prepare_images.py`: AIDA folder → `data/web/{full,preview,thumb}` + `manifest.json` + `private/key_map.csv`.
- `data/` and `meetings/` are git-ignored. Never serve or upload `data/web/private/`.
- Source data (read-only): `../Model Training/aida_project_database/` (2,079 images, 998 samples, 11 GB); AIDA labels in `../Model Training/analysis/aida/spreadsheet_labels.csv`.
- Meeting material: `meetings/2026-12-08 Indus annotation meeting/` (video, audio, Roman Urdu transcripts, slide frames; slide 7 intensity scale = `slides/scene_004.jpg`, register = 008/009, abbreviations = 021, report format = 022–026).

## Environment

- Windows; use `npm.cmd` / `npx.cmd` in PowerShell. Python at `D:\Python\python.exe` (Pillow 11, NumPy).
- Don't put large files on C: (low space). Big temp files go under D:.
- Commit only when the user asks.
