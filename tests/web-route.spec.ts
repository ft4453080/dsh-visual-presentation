/**
 * Tests for the HTML web server route handler.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { generatePageId, persistHtmlPage, registerHtmlRoute, setStorageRoot } from '../src/html-storage.ts'

let tempRoot: string

beforeAll(() => {
  tempRoot = mkdtempSync(join(tmpdir(), 'html-view-route-'))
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

/** Minimal node:http IncomingMessage stand-in. */
function fakeReq(url: string, method = 'GET'): IncomingMessage {
  return { url, method } as IncomingMessage
}

/** Capture writes from a handler into a FakeResponse. */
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

/** Build the route handler through the register API and capture it. */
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

describe('html web route', () => {
  it('serves a stored page as text/html', async () => {
    const pageId = generatePageId()
    await persistHtmlPage(pageId, 'Route Page', '<div>route content</div>')
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq(`/html-pages/${String(pageId)}.html`), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(200)
    expect(res.__captured.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(res.__captured.body).toContain('route content')
  })

  it('returns 404 for a missing page', async () => {
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq('/html-pages/html-00000000-0000-0000-0000-000000000000.html'), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(404)
  })

  it('returns 404 for traversal attempts', async () => {
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq('/html-pages/../../etc/passwd'), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(404)
  })

  it('returns 404 for an empty page id', async () => {
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq('/html-pages/'), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(404)
  })

  it('returns 405 for non-GET methods', async () => {
    const handler = captureHandler()
    const res = fakeRes()
    await handler(fakeReq('/html-pages/x.html', 'POST'), res as ServerResponse)
    expect(res.__captured.statusCode).toBe(405)
  })
})