/**
 * Product Image Serving Route.
 *
 * Serves local SVG product placeholder images under /product-images/*.
 * Registered via the integration driver for demo purposes.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'

export function registerImageRoute(ctx: Context, pluginRoot: string): void {
  const imagesDir = join(pluginRoot, 'product-images')
  ctx.webServer.register({
    kind: 'prefix',
    path: '/product-images/',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const filename = url.pathname.replace('/product-images/', '')
        if (!filename || filename.includes('..')) {
          res.statusCode = 404
          res.end('Not found')
          return
        }
        const filePath = join(imagesDir, filename)
        const content = readFileSync(filePath, 'utf-8')
        res.setHeader('Content-Type', 'image/svg+xml')
        res.setHeader('Cache-Control', 'public, max-age=3600')
        res.end(content)
      } catch {
        res.statusCode = 404
        res.end('Not found')
      }
    },
  })
}