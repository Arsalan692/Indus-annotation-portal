import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localImages()],
  test: { include: ['src/**/*.test.ts'] },
})
