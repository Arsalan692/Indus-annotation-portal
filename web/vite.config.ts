import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkDriveIds, describeDriveReport, driveReportOk } from './src/lib/driveCheck.ts'


const here = path.dirname(fileURLToPath(import.meta.url))

const CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.json': 'application/json',
}
// Only these are ever served. data/web/private (the AIDA key map) never is.
const SERVED = new Set(['full', 'preview', 'thumb', 'manifest.json'])

/** Local development only: serves the prepared images from ../data/web at /images. */
function localImages(): Plugin {
  const root = path.resolve(here, process.env.PORTAL_DATA_DIR ?? '../data/web')
  return {
    name: 'portal-local-images',
    configureServer(server) {
      server.middlewares.use('/images', (req, res) => {
        const url = decodeURIComponent((req.url ?? '/').split('?')[0])
        const rel = path.normalize(url).replace(/^[\\/]+/, '')
        const file = path.join(root, rel)
        if (!file.startsWith(root + path.sep) || !SERVED.has(rel.split(/[\\/]/)[0])) {
          res.statusCode = 404
          res.end()
          return
        }
        fs.stat(file, (err, st) => {
          if (err || !st.isFile()) {
            res.statusCode = 404
            res.end()
            return
          }
          res.setHeader('Content-Type', CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream')
          res.setHeader('Content-Length', st.size)
          res.setHeader('Cache-Control', rel === 'manifest.json' ? 'no-cache' : 'public, max-age=86400')
          fs.createReadStream(file).pipe(res)
        })
      })
    },
  };
}

/**
 * Production builds only: the deployed portal needs the shared database (Supabase) and loads every
 * image from the main image host (Cloudflare) with Google Drive as backup, so the build stops
 * unless all three are set and every image in public/manifest.json has its Drive ids.
 */
function requireProductionSettings(): Plugin {
  return {
    name: 'portal-require-production-settings',
    apply: 'build',
    configResolved(config) {
      const fail = (why: string) => {
        throw new Error(`Build stopped: ${why}. The deployed portal needs Supabase and both image hosts (see web/.env.example).`)
      }
      // Without these the site would run in local test mode: no accounts, answers kept in one browser.
      if (!/^https:\/\/[^/]+\.supabase\.co\/?$/.test(config.env.VITE_SUPABASE_URL ?? '')) fail('VITE_SUPABASE_URL (https://….supabase.co) is not set')
      if (!config.env.VITE_SUPABASE_ANON_KEY) fail('VITE_SUPABASE_ANON_KEY is not set')
      if (!/^https:\/\/[^/]+/.test(config.env.VITE_IMAGE_BASE_URL ?? '')) fail('VITE_IMAGE_BASE_URL (the main image host, https://…) is not set')
      if (!config.env.VITE_GOOGLE_API_KEY) fail('VITE_GOOGLE_API_KEY (the Drive backup) is not set')
      const manifestUrl = config.env.VITE_MANIFEST_URL
      if (manifestUrl && manifestUrl !== '/manifest.json') fail(`VITE_MANIFEST_URL must be /manifest.json, not ${manifestUrl}`)
      const file = path.join(config.publicDir, 'manifest.json')
      if (!fs.existsSync(file)) fail('public/manifest.json is missing')
      const report = checkDriveIds(JSON.parse(fs.readFileSync(file, 'utf8')))
      if (!driveReportOk(report)) fail(`the image list is incomplete: ${describeDriveReport(report)} (run scripts/drive_index.py)`)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localImages(), requireProductionSettings()],
  test: { include: ['src/**/*.test.ts'] },
})
