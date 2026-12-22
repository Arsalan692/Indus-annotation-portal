# ANA Annotation Portal

A web portal where experts at **Indus Hospital & Health Network** label the public **AIDA HEp-2** immunofluorescence images by ticking options: nuclear, cytoplasmic and mitotic patterns (ICAP AC codes), each with its intensity. Their answers become the reference set for the FYP *Automated Classification of ANA Immunofluorescence Patterns Using Deep Learning* (FAST-NUCES Karachi, with Indus Laboratory and GU Tech).

Requested by Dr. Muhammad Shahzad and Dr. Sabiha Anis in the Indus meeting of 8 December 2026.

**Live:** https://indus-annotation-portal.vercel.app (sign-up needs an admin's approval). Copy for networks that block Vercel: https://portal.indus-annotation-portal.workers.dev

**Status:** all phases built and deployed; testing with the team, then a pilot with Indus annotators. Details in [docs/Implementation_Plan.md](docs/Implementation_Plan.md).

## What it does

**For annotators**
- One sample per screen (all 1–6 images of a well). Each of the 998 samples is labelled once, by one person; an open sample is reserved so two people never get the same one.
- Image viewer with original-quality images (never filtered), zoom, 1:1 pixels and full screen.
- Image quality per image; Negative or patterns for nuclear, cytoplasmic and mitotic; optional finer AC code; intensity 1+ / 2+ / 3+-4+ (Indus scale). The ANA result is worked out from the nuclear row.
- An image that looks different from the rest of its sample can get its own answer.
- Confidence (Confident / Borderline), optional note, autosave, keyboard shortcuts, clear messages for anything missing.

**For admins**
- Approve sign-ups, remove access, see progress per annotator.
- Correct any sample; every change after submission is kept in a change history.
- Download the answers: samples CSV, images CSV (one row per image) and full JSON.
- A laptop-only script compares the answers with AIDA's own labels, image by image.

AIDA's labels and original file names are never shown or uploaded: samples carry random codes (`S-1234`) and images random names.

## How it fits together

```
Browser: React app on Vercel
  ├── Supabase .............. sign-in, answers, reservations, change history
  │                           (row-level security; admins see everything)
  ├── Cloudflare (main) ..... images as static files: full, preview, thumbnail
  └── Google Drive (backup) . the same files, used for an image only if Cloudflare fails

Laptop only (never uploaded)
  ├── data/web/private/key_map.csv ... random codes ↔ AIDA samples and files
  └── scripts/join_export.py ......... answers + key map + AIDA labels → comparison workbook
```

No service needs a payment card: Vercel Hobby, Supabase Free, Cloudflare Free, Google Drive.

**Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, Radix UI, Motion; Supabase (Postgres, Auth); Python 3 with Pillow and openpyxl for the data scripts.

## Repository

| Folder | What it holds | In git |
|---|---|---|
| `web/` | The React app; `vercel.json` holds the website settings | yes |
| `supabase/migrations/` | Database tables, security rules and functions, applied in order | yes |
| `scripts/` | Image preparation, image-host checks, the AIDA comparison | yes |
| `cloudflare/` | Settings for uploading the images to Cloudflare | yes |
| `docs/` | Implementation plan and the two guides | yes |
| `data/` | Prepared images, private key map, comparison workbooks | **no** (dataset) |
| `meetings/` | Recordings, transcripts and slides of the 8 Dec meeting | **no** (private) |

## Guides

- [Guide for annotators](docs/Annotation_Guide.md): signing up, labelling a sample, shortcuts.
- [Guide for admins](docs/Admin_Guide.md): approvals, progress, downloads, the AIDA comparison, images, deployment, free-plan limits.

## Running it locally

```powershell
cd web
npm.cmd install
npm.cmd run dev      # http://127.0.0.1:5180
```

`web/.env.local` (git-ignored; see `web/.env.example`):

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Shared database and accounts. Leave both empty for **test mode**: sign in with a name, answers stay in this browser |
| `VITE_IMAGE_BASE_URL` | Main image host (Cloudflare) |
| `VITE_GOOGLE_API_KEY` | Drive backup (key limited to the Drive API and the portal's addresses) |
| `VITE_MANIFEST_URL` | `/manifest.json`, the image list with Drive ids |

With no image host set, the dev server serves the prepared images from `data/web` at `/images` (never the `private/` folder).

Checks: `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`.

## Images

```powershell
D:\Python\python.exe scripts/prepare_images.py "..\Model Training\aida_project_database" data\web
```

- JPG and PNG are copied untouched; BMP and TIFF become lossless WebP, checked pixel by pixel. A 1600 px preview and a 320 px thumbnail are made for each image.
- Writes the image list (`manifest.json`, no labels) and the private key map. Safe to re-run.
- Hosting: uploaded to Cloudflare (`npm.cmd run images:deploy` in `web/`, from `data/cf-images`) and to a Google Drive folder. Check both against the originals with `scripts/verify_image_host.py` and `scripts/drive_index.py` (the latter also writes the Drive ids into `web/public/manifest.json`).

## Deployment

Every push to `main` deploys to Vercel (Root Directory `web`, the five variables above set for Production). The production build stops if Supabase or either image host is missing, or if any image lacks its Drive ids, so a broken setup never replaces the live site.

The Cloudflare copy is updated by GitHub Actions on every push (`.github/workflows/cloudflare.yml`), after the tests pass. By hand: `npm.cmd run site:deploy` in `web/`.

## Comparing with AIDA's labels

```powershell
D:\Python\python.exe -I scripts/join_export.py "<Everything JSON from Admin → Download data>"
```

Writes `data/analysis/aida_comparison_<time>.xlsx`: positive/negative agreement and Cohen's kappa, per-pattern agreement, exact pattern match and finer AC codes for every image, plus a list of disagreements to review. Intensity is not compared (AIDA has none). Run on the laptop only; the workbook contains AIDA's labels.

## Rules

- Dataset images, the key map and meeting material never go into git.
- AIDA's labels are never uploaded or shown to annotators.
- No payment card on any service.
- The Supabase service-role key and database password are never stored in the repo or in the website settings.
