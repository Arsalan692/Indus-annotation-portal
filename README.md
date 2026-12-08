# ANA Annotation Portal

A web portal where Indus Hospital & Health Network experts label the public AIDA HEp-2 images by ticking options: nuclear, cytoplasmic and mitotic patterns (ICAP AC codes), each with its intensity. The answers feed the FYP *Automated Classification of ANA Immunofluorescence Patterns Using Deep Learning* (FAST-NUCES Karachi, with Indus Laboratory and GU Tech).

Asked for by Dr. Muhammad Shahzad and Dr. Sabiha Anis in the Indus meeting of 8 December 2026.

**Status:** planning done; building phase by phase. See [docs/Implementation_Plan.md](docs/Implementation_Plan.md).

## Folder layout

| Folder | What it holds | In git |
|---|---|---|
| `docs/` | Implementation plan; later the doctors' and admin guides | yes |
| `scripts/` | `prepare_images.py` (AIDA → lossless web copies + manifest) and later the upload and export scripts | yes |
| `web/` | The React app (Phase 2 onwards) | yes |
| `supabase/` | Database tables and security rules (Phase 5) | yes |
| `meetings/` | Recordings, audio, Roman Urdu transcripts and slide frames of the 8 Dec meeting | **no** (private) |
| `data/` | Generated images and the manifest; `data/web/private/key_map.csv` links portal codes to AIDA samples | **no** (dataset) |

## Preparing the images

```powershell
python scripts/prepare_images.py "..\Model Training\aida_project_database" data\web
```

- JPG and PNG are copied untouched; BMP and TIFF become lossless WebP, checked pixel by pixel.
- Also writes a 1600 px preview and a 320 px thumbnail per image.
- Samples get random codes (`S-1234`) and images random file names, so annotators can't infer AIDA's labels. The link back to AIDA is only in `data/web/private/key_map.csv`, which is never uploaded.
- Safe to re-run: existing outputs and codes are kept.

## Running the portal locally

```powershell
cd web
npm.cmd install
npm.cmd run dev      # http://127.0.0.1:5180
```

- With `web/.env.local` filled in (Supabase URL and publishable key) the portal uses real accounts and the shared database. Comment those two lines out for **test mode** (sign in with a name; answers stay in this browser).
- Database changes live in `supabase/migrations/` (applied to the Supabase project in order).
- New accounts: create the user in Supabase (Authentication → Users → Add user, auto-confirm), then an admin activates it and sets the display name and role (accounts start inactive).
- The dev server serves the prepared images from `data/web` at `/images` (never the `private/` folder).
- Checks: `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`.
- Component gallery (development only): http://127.0.0.1:5180/dev/ui

## Rules

- Dataset images never go into git.
- AIDA's labels are never uploaded or shown in the portal.
- No payment card on any service (Vercel, Supabase, Google Cloud).
