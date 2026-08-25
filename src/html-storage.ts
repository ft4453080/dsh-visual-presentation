/**
 * HTML View Plugin v0.1 — HTML Storage Service.
 *
 * Manages persistent storage of HTML page files on the host filesystem,
 * and registers a web server route to serve them to the browser.
 *
 * Files are stored under `<dsh-home>/html-pages/<pageId>.html`.
 * The web server route `/html-pages/<pageId>.html` serves the content.
 */

import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type { WebRoute } from '@deepseek-ai/dsh-host-webserver'
import type { HtmlPageData, HtmlPageId } from '../types.ts'

/** Maximum HTML size in bytes (512 KB). */
export const MAX_HTML_BYTES = 512 * 1024

/** Directory name under DSH home for HTML pages. */
const HTML_PAGES_DIR = 'html-pages'

/** Web server route prefix for serving HTML pages. */
const HTML_ROUTE_PREFIX = '/html-pages'

/** MIME type for HTML responses. */
const HTML_MIME = 'text/html; charset=utf-8'

/** Mutable storage root; tests override it to avoid polluting the real home. */
let storageRoot: string | undefined

/**
 * Override the storage root (used by tests).
 * @param root - absolute directory path, or undefined to restore the default.
 */
export function setStorageRoot(root: string | undefined): void {
  storageRoot = root
}

/** Generate a unique page id. */
export function generatePageId(): HtmlPageId {
  return `html-${randomUUID()}` as HtmlPageId
}

/** Resolve the storage directory path. */
function storageDir(): string {
  return storageRoot ?? join(homedir(), '.dsh', HTML_PAGES_DIR)
}

/** Resolve the file path for a given pageId. */
function filePath(pageId: string): string {
  // Validate pageId to prevent path traversal
  if (!/^html-[a-f0-9-]{36}$/.test(pageId)) {
    throw new Error(`Invalid pageId: ${pageId}`)
  }
  return join(storageDir(), `${pageId}.html`)
}

/**
 * Normalize HTML content into a complete HTML document.
 * If the content is a fragment (no <html> tag), wraps it in a full document.
 */
function normalizeHtml(html: string): string {
  const trimmed = html.trim()
  if (/^\s*<!doctype\s/i.test(trimmed) || /^\s*<html[\s>]/i.test(trimmed)) {
    return trimmed
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #1a1a1a; }
</style>
</head>
<body>
${trimmed}
</body>
</html>`
}

/**
 * Validate HTML content for size and basic sanity.
 * @throws if content is empty or exceeds MAX_HTML_BYTES.
 */
export function validateHtml(title: string, html: string): void {
  if (title.trim().length === 0) {
    throw new Error('title must not be empty')
  }
  if (html.trim().length === 0) {
    throw new Error('html must not be empty')
  }
  const byteSize = Buffer.byteLength(html, 'utf-8')
  if (byteSize > MAX_HTML_BYTES) {
    throw new Error(`HTML content exceeds maximum size of ${MAX_HTML_BYTES} bytes (got ${byteSize})`)
  }
}

/**
 * Persist an HTML page to the filesystem.
 * @returns metadata about the stored page.
 */
export async function persistHtmlPage(
  pageId: HtmlPageId,
  title: string,
  html: string,
): Promise<HtmlPageData> {
  const normalized = normalizeHtml(html)
  const byteSize = Buffer.byteLength(normalized, 'utf-8')

  // Ensure directory exists (using mkdir via writeFile's parent)
  const { mkdir } = await import('node:fs/promises')
  await mkdir(storageDir(), { recursive: true })

  const path = filePath(String(pageId))
  await writeFile(path, normalized, 'utf-8')

  return {
    pageId,
    title: title.trim(),
    createdAt: new Date().toISOString(),
    byteSize,
  }
}

/**
 * Read a stored HTML page from the filesystem.
 * @returns the HTML content, or null if not found.
 */
export async function readHtmlPage(pageId: string): Promise<string | null> {
  try {
    const path = filePath(pageId)
    return await readFile(path, 'utf-8')
  } catch {
    return null
  }
}

/**
 * Conservative CSP injected into every served HTML page. Blocks scripts,
 * network, frames, and objects; allows inline styles and data/blob images.
 */
export const HTML_PAGE_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "script-src 'none'",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
].join('; ')

/**
 * Inject the CSP meta tag into an HTML document.
 * Inserts after `<head>` when present, after `<html...>` otherwise, or
 * prepends a minimal head when the document has neither.
 */
export function injectCsp(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${HTML_PAGE_CSP}">`
  const headMatch = html.match(/<head[^>]*>/i)
  if (headMatch !== null) {
    const at = headMatch.index ?? 0
    const insertAt = at + headMatch[0].length
    return html.slice(0, insertAt) + meta + html.slice(insertAt)
  }
  const htmlMatch = html.match(/<html[^>]*>/i)
  if (htmlMatch !== null) {
    const at = htmlMatch.index ?? 0
    const insertAt = at + htmlMatch[0].length
    return html.slice(0, insertAt) + `<head>${meta}</head>` + html.slice(insertAt)
  }
  return `<!doctype html>\n<html><head>${meta}</head><body>${html}</body></html>`
}

/**
 * Create the web server route handler for serving HTML pages.
 */
function createHtmlRouteHandler(): WebRoute['handler'] {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    // Only GET and HEAD
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { allow: 'GET, HEAD' })
      res.end()
      return
    }

    // Extract pageId from the URL path
    // URL pattern: /html-pages/<pageId>.html
    const url = new URL(req.url ?? '/', 'http://x')
    const filename = url.pathname.slice(HTML_ROUTE_PREFIX.length + 1) // remove '/html-pages/'
    const pageId = filename.replace(/\.html$/, '')

    if (pageId.length === 0 || pageId.includes('/') || pageId.includes('\\')) {
      res.writeHead(404)
      res.end()
      return
    }

    const content = await readHtmlPage(pageId)
    if (content === null) {
      res.writeHead(404)
      res.end('HTML page not found')
      return
    }

    const body = Buffer.from(injectCsp(content), 'utf-8')
    res.writeHead(200, {
      'content-type': HTML_MIME,
      'content-length': body.length,
      'cache-control': 'no-cache',
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  }
}

/**
 * Register the HTML pages web server route and return the disposer.
 * @param ctx - Cordis context with webServer service.
 * @returns disposer that removes the route.
 */
export function registerHtmlRoute(ctx: Context): () => void {
  return ctx.webServer.register({
    kind: 'prefix',
    path: HTML_ROUTE_PREFIX,
    handler: createHtmlRouteHandler(),
  })
}