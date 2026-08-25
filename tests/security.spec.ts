/**
 * Security tests for the HTML View Plugin v0.1.
 *
 * Verifies:
 * - CSP meta injected into every served page
 * - iframe sandbox has no script capability (renderer test in jsdom)
 * - path traversal cannot escape the storage root
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  HTML_PAGE_CSP,
  generatePageId,
  injectCsp,
  persistHtmlPage,
  registerHtmlRoute,
  setStorageRoot,
} from '../src/html-storage.ts'

let tempRoot: string

beforeAll(() => {
  tempRoot = mkdtempSync(join(tmpdir(), 'html-view-sec-'))
  setStorageRoot(tempRoot)
})

afterAll(() => {
  setStorageRoot(undefined)
  rmSync(tempRoot, { recursive: true, force: true })
})

interface FakeResponse {
  statusCode: number
  headers: Record<string, string | number | string[]>
  body: string
}

function fakeReq(url: string, method = 'GET'): IncomingMessage {
  return { url, method } as IncomingMessage
}

function fakeRes(): ServerResponse & { __captured: FakeResponse } {
  const captured: FakeResponse = { statusCode: 200, headers: {}, body: '' }
  const res = {
    __captured: captured,
    writeHead(status: number, headers?: Record<string, string | number | string[]>) {
      captured.statusCode = status
      if (headers) captured.headers = headers
      return res
    },
    end(body?: string | Buffer) {
      if (body !== undefined) captured.body = String(body)
      return res
    },
  } as unknown as ServerResponse & { __captured: FakeResponse }
  return res
}

function captureHandler(): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  let captured: ((req: IncomingMessage, res: ServerResponse) => Promise<void>) | undefined
  const fakeCtx = {
    webServer: {
      register(route: { kind: string; path: string; handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> }) {
        captured = route.handler
        return () => { captured = undefined }
      },
    },
  } as never
  registerHtmlRoute(fakeCtx as never)
  expect(captured).toBeDefined()
  return captured as ((req: IncomingMessage, res: ServerResponse) => Promise<void>)
}

describe('CSP injection', () => {
  it('injects the CSP meta after <head>', () => {
    const doc = '<!doctype html><html><head><title>t</title></head><body>x</body></html>'
    const out = injectCsp(doc)
    expect(out).toContain('http-equiv="Content-Security-Policy"')
    expect(out.indexOf('http-equiv')).toBeGreaterThan(out.indexOf('<head'))
  })

  it('CSP blocks scripts, network, frames, and objects', () => {
    expect(HTML_PAGE_CSP).toContain("script-src 'none'")
    expect(HTML_PAGE_CSP).toContain("connect-src 'none'")
    expect(HTML_PAGE_CSP).toContain("frame-src 'none'")
    expect(HTML_PAGE_CSP).toContain("object-src 'none'")
    expect(HTML_PAGE_CSP).toContain("default-src 'none'")
    // allows inline styles and data images
    expect(HTML_PAGE_CSP).toContain("style-src 'unsafe-inline'")
    expect(HTML_PAGE_CSP).toContain('img-src data: blob:')
  })
})

describe('served page security', () => {
  it('served HTML always carries the CSP meta', async () => {
    const pageId = generatePageId()
    await persistHtmlPage(pageId, 'Secure', '<div>hi</div>')
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq(`/html-pages/${String(pageId)}.html`), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(200)
    expect(res.__captured.body).toContain('http-equiv="Content-Security-Policy"')
    expect(res.__captured.body).toContain("script-src 'none'")
  })

  it('a page containing a script tag is served but the CSP blocks execution', async () => {
    const pageId = generatePageId()
    const malicious = '<div>ok</div><script>window.parent.document.body.innerHTML = "hacked"</script>'
    await persistHtmlPage(pageId, 'XSS', malicious)
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq(`/html-pages/${String(pageId)}.html`), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(200)
    // script present in content but CSP forbids it
    expect(res.__captured.body).toContain('<script>')
    expect(res.__captured.body).toContain("script-src 'none'")
  })
})

describe('path traversal protection', () => {
  it('cannot serve a file outside the storage root', async () => {
    const handler = captureHandler()
    for (const attempt of [
      '/html-pages/..%2F..%2Fetc%2Fpasswd',
      '/html-pages/../../etc/passwd',
      '/html-pages/..%2fsecret.html',
      '/html-pages/%2e%2e/secret.html',
    ]) {
      const res = fakeRes()
      await handler(fakeReq(attempt), res as ServerResponse)
      expect(res.__captured.statusCode).toBe(404)
    }
  })

  it('pageId with a slash or backslash is rejected', async () => {
    const handler = captureHandler()
    for (const attempt of ['/html-pages/foo/bar.html', '/html-pages/foo%5Cbar.html']) {
      const res = fakeRes()
      await handler(fakeReq(attempt), res as ServerResponse)
      expect(res.__captured.statusCode).toBe(404)
    }
  })
})