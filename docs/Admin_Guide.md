# ANA Annotation Portal: guide for admins

Admins: Arsalan Ahmed and Dr. Shahzad. Portal: https://indus-annotation-portal.vercel.app

## Day to day (in the portal)

**Approving people.** Doctors create their own account (**Create an account** on the sign-in page). New accounts cannot see anything until approved. Open **Admin**: under **Waiting for approval**, press **Approve**. **Remove access** in the Team list stops someone signing in; their finished samples stay. Admin accounts are not created through the sign-up page.

**Progress.** **Admin → Progress by annotator** shows, per person: finished, drafts, borderline, labelled today, last 7 days, average time per sample, last active. Home shows the whole team's progress.

**Correcting a sample.** An admin can open any sample (from a link such as `/annotate/S-0105`) and change it. The banner says whose sample it is; it stays theirs. Every change after a sample is finished is kept in its **Change history** (admins only, at the bottom of the sample). Several edits by one person within 10 minutes are merged into one entry.

**Downloading the answers.** **Admin → Download data**:

| File | Contents |
|---|---|
| Samples (CSV) | One row per sample; opens in Excel |
| Images (CSV) | One row per image, with the answer that applies to it (its own answer if it has one) |
| Everything (JSON) | The full answers; input for the comparison script |

The CSVs write an estimated titer of 1:160 as `1 in 160`, because Excel would turn `1:160` into a clock time; the JSON keeps it as entered. Finished and draft samples are both included; the `status` column tells them apart. The files hold only random sample codes, never AIDA numbers or labels.

## Comparing with AIDA's labels (laptop only)

```powershell
D:\Python\python.exe -I scripts/join_export.py "<the downloaded Everything JSON>"
```

This joins the export with the private key map (`data/web/private/key_map.csv`) and AIDA's cleaned labels (`Model Training/prepared/aida_binary/manifest.csv`) and writes `data/analysis/aida_comparison_<time>.xlsx`: Summary, Images (all 2,079), Disagreements, Samples, Pattern map. The workbook contains AIDA's labels: keep it on the laptop and never upload it, share it in a group, or show it to annotators.

## Images

- **Main host:** Cloudflare, `https://ana-portal-images.indus-annotation-portal.workers.dev` (images only).
- **Backup:** Google Drive folder **ANA Portal Images** (`full`, `preview`, `thumb`). The portal uses it automatically for any image Cloudflare cannot deliver. Do not rename, move or delete this folder or its files.
- Both copies were checked byte for byte against the originals on 9 Dec. To check again:

```powershell
D:\Python\python.exe -I scripts/verify_image_host.py https://ana-portal-images.indus-annotation-portal.workers.dev
```

```powershell
D:\Python\python.exe -I scripts/drive_index.py "<link to the ANA Portal Images folder>"
```

- To upload the images to Cloudflare again: stage `data/cf-images` (hard links to `data/web/full|preview|thumb` plus `_headers` and `robots.txt`), then run `npm run images:deploy` in `web/`. Never run `wrangler` in `web/` without `--config ../cloudflare/images.wrangler.jsonc`: its project setup rewrites the app and deploys it.

## The website (Vercel)

- Every push to `main` on GitHub (`Arsalan692/Indus-annotation-portal`) deploys automatically. Vercel project settings: Root Directory `web`.
- **Second address:** https://portal.indus-annotation-portal.workers.dev, a copy on Cloudflare for networks that cannot reach Vercel (same build, database and images). GitHub updates it on every push to `main` (`.github/workflows/cloudflare.yml`; see the repository's **Actions** tab). By hand if needed: `npm run site:deploy` in `web/`.
- Environment variables (Production): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_API_KEY`, `VITE_IMAGE_BASE_URL`, `VITE_MANIFEST_URL` (`/manifest.json`). They are public by design (every browser receives them). A change needs a new deployment (push, or **Redeploy** in Vercel).
- The build refuses to finish if any of them is missing or an image lacks its Drive ids, so a broken setup never goes live; the previous version stays up.

## Settings outside the portal

| Where | Setting |
|---|---|
| Google Cloud → APIs & Services → Credentials → API key | API restrictions: Google Drive API only. Website restrictions: `https://indus-annotation-portal.vercel.app/*`, `https://portal.indus-annotation-portal.workers.dev/*`, `http://localhost:5180/*`, `http://127.0.0.1:5180/*` |
| Supabase → Authentication → URL Configuration | Site URL: `https://indus-annotation-portal.vercel.app` |
| Supabase → Authentication → Email | Confirm email: off (sign-up stays on; approval is the gate) |

Never share the Supabase service-role key or database password, and never put them in the website settings.

## Free plans: what to watch

- **Supabase (free):** a project with no activity for about a week can be paused. If the portal says it cannot load samples, open the Supabase dashboard and restore the project. Database limit 500 MB (the answers need a few MB).
- **Vercel (Hobby):** for non-commercial use, which this research tool is.
- **Cloudflare (free):** static files, no download limit.
- **Google Drive:** heavy automated downloading from one network can get blocked for a while ("automated queries"); that is why it is only the backup.

## When something goes wrong

| Problem | What to do |
|---|---|
| A sample shows as taken but nobody is working on it | Reservations end by themselves 30 minutes after the sample was closed |
| An image does not load | **Retry** in the image corner; if it persists, run the two image checks above |
| "The samples couldn't be loaded" | Check Supabase is not paused; check the latest Vercel deployment finished |
| The portal does not open on one Wi-Fi but works on mobile data | The internet provider is blocking Vercel: use the second address above |
| Someone cannot sign in | Check they are approved and not removed in **Admin → Team** |
