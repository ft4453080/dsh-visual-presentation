/**
 * Tests for the HTML storage service.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  MAX_HTML_BYTES,
  generatePageId,
  persistHtmlPage,
  readHtmlPage,
  setStorageRoot,
  validateHtml,
} from '../src/html-storage.ts'

let tempRoot: string

beforeAll(() => {
  tempRoot = mkdtempSync(join(tmpdir(), 'html-view-test-'))
  setStorageRoot(tempRoot)
})

afterAll(() => {
  setStorageRoot(undefined)
  rmSync(tempRoot, { recursive: true, force: true })
})

describe('html-storage', () => {
  describe('generatePageId', () => {
    it('generates unique page ids', () => {
      const a = generatePageId()
      const b = generatePageId()
      expect(a).not.toBe(b)
    })

    it('produces ids matching the safe pattern', () => {
      expect(generatePageId()).toMatch(/^html-[a-f0-9-]{36}$/)
    })
  })

  describe('validateHtml', () => {
    it('rejects empty title', () => {
      expect(() => validateHtml('  ', '<div>ok</div>')).toThrow('title must not be empty')
    })

    it('rejects empty html', () => {
      expect(() => validateHtml('title', '   ')).toThrow('html must not be empty')
    })

    it('rejects html over the size limit', () => {
      const big = '<div>' + 'x'.repeat(MAX_HTML_BYTES) + '</div>'
      expect(() => validateHtml('title', big)).toThrow(/exceeds maximum size/)
    })

    it('accepts a normal page', () => {
      expect(() => validateHtml('My Page', '<div>hello</div>')).not.toThrow()
    })
  })

  describe('persistHtmlPage / readHtmlPage', () => {
    it('round-trips a fragment (wrapped into a document)', async () => {
      const pageId = generatePageId()
      const meta = await persistHtmlPage(pageId, 'My Page', '<div>Hello</div>')
      expect(meta.pageId).toBe(pageId)
      expect(meta.title).toBe('My Page')
      expect(meta.byteSize).toBeGreaterThan(0)
      expect(meta.createdAt).toBeTruthy()

      const content = await readHtmlPage(String(pageId))
      expect(content).not.toBeNull()
      expect(content).toMatch(/<!doctype html>/i)
      expect(content).toContain('Hello')
    })

    it('keeps a complete document as-is', async () => {
      const doc = '<!doctype html><html><head></head><body><h1>Full</h1></body></html>'
      const pageId = generatePageId()
      await persistHtmlPage(pageId, 'Full', doc)
      const content = await readHtmlPage(String(pageId))
      expect(content).toBe(doc)
    })

    it('returns null for a missing page', async () => {
      expect(await readHtmlPage('html-00000000-0000-0000-0000-000000000000')).toBeNull()
    })

    it('rejects invalid page ids on read (path traversal)', async () => {
      expect(await readHtmlPage('../../etc/passwd')).toBeNull()
      expect(await readHtmlPage('../secret')).toBeNull()
      expect(await readHtmlPage('..')).toBeNull()
    })

    it('writes multiple distinct pages without collision', async () => {
      const a = generatePageId()
      const b = generatePageId()
      const c = generatePageId()
      await persistHtmlPage(a, 'Page A', '<div>A</div>')
      await persistHtmlPage(b, 'Page B', '<div>B</div>')
      await persistHtmlPage(c, 'Page C', '<div>C</div>')
      const contentA = await readHtmlPage(String(a))
      const contentB = await readHtmlPage(String(b))
      const contentC = await readHtmlPage(String(c))
      expect(contentA).toContain('A')
      expect(contentB).toContain('B')
      expect(contentC).toContain('C')
    })
  })
})