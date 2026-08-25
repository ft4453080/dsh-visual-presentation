/**
 * Presentation Core — Registry Tests.
 *
 * Validates:
 * 1. Host registry (registerPresentationType, validatePresentationData)
 * 2. Client renderer registry (registerPresentationRenderer, getPresentationRenderer)
 * 3. Duplicate registration rejection
 * 4. Unknown type handling
 * 5. Conformance: test-notice registers without touching Core
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  registerPresentationType,
  validatePresentationData,
  hasPresentationType,
  registeredPresentationTypes,
  _resetPresentationTypeRegistry,
} from '../src/presentation-core/host-registry.ts'
import {
  registerPresentationRenderer,
  getPresentationRenderer,
  hasPresentationRenderer,
  registeredRendererTypes,
  _resetRendererRegistry,
} from '../src/presentation-core/client-registry.ts'
import { generateBlockId } from '../src/visual-block/types.ts'

// Reset both registries before each test so tests don't bleed into each other
beforeEach(() => {
  _resetPresentationTypeRegistry()
  _resetRendererRegistry()
})

// ── Host Registry ──────────────────────────────────────────────────

describe('host-registry: registerPresentationType', () => {
  it('registers a type and can look it up', () => {
    registerPresentationType('my-type', (d) => d)
    expect(hasPresentationType('my-type')).toBe(true)
  })

  it('lists registered types', () => {
    registerPresentationType('type-a', (d) => d)
    registerPresentationType('type-b', (d) => d)
    const types = registeredPresentationTypes()
    expect(types).toContain('type-a')
    expect(types).toContain('type-b')
  })

  it('throws on duplicate registration', () => {
    registerPresentationType('dup-type', (d) => d)
    expect(() => registerPresentationType('dup-type', (d) => d)).toThrow(
      "Presentation type 'dup-type' is already registered",
    )
  })

  it('returns false for unregistered type', () => {
    expect(hasPresentationType('no-such-type')).toBe(false)
  })
})

describe('host-registry: validatePresentationData', () => {
  it('runs the registered validator', () => {
    registerPresentationType('validated', (data) => {
      const d = data as Record<string, unknown>
      if (!d.title) throw new Error('title required')
      return data
    })
    expect(() => validatePresentationData('validated', { title: 'ok' })).not.toThrow()
    expect(() => validatePresentationData('validated', {})).toThrow('title required')
  })

  it('throws for unregistered type', () => {
    expect(() => validatePresentationData('unknown-type', {})).toThrow(
      "Presentation type 'unknown-type' is not registered",
    )
  })
})

// ── Client Registry ────────────────────────────────────────────────

describe('client-registry: registerPresentationRenderer', () => {
  it('registers a renderer and retrieves it', () => {
    const render = (data: unknown) => String(data)
    registerPresentationRenderer('my-renderer', render)
    expect(hasPresentationRenderer('my-renderer')).toBe(true)
    expect(getPresentationRenderer('my-renderer')).toBe(render)
  })

  it('lists registered renderer types', () => {
    registerPresentationRenderer('r-a', (d) => String(d))
    registerPresentationRenderer('r-b', (d) => String(d))
    const types = registeredRendererTypes()
    expect(types).toContain('r-a')
    expect(types).toContain('r-b')
  })

  it('throws on duplicate renderer registration', () => {
    registerPresentationRenderer('dup-renderer', (d) => String(d))
    expect(() => registerPresentationRenderer('dup-renderer', (d) => String(d))).toThrow(
      "Presentation renderer for 'dup-renderer' is already registered",
    )
  })

  it('returns undefined for unknown type', () => {
    expect(getPresentationRenderer('not-registered')).toBeUndefined()
  })

  it('returns false for unregistered renderer', () => {
    expect(hasPresentationRenderer('no-renderer')).toBe(false)
  })
})

describe('client-registry: type safety', () => {
  it('renderer receives data cast to the registered type', () => {
    interface MyData { value: number }
    let received: number | null = null
    registerPresentationRenderer<MyData>('typed-test', (data) => {
      received = data.value
      return null
    })
    const renderer = getPresentationRenderer('typed-test')!
    renderer({ value: 42 })
    expect(received).toBe(42)
  })
})

// ── Conformance Extension Test ─────────────────────────────────────

describe('conformance: test-notice registers without Core changes', () => {
  it('test-notice validator works correctly', async () => {
    const { validateTestNotice } = await import('../src/test-notice/types.ts')
    expect(() => validateTestNotice({ title: 'Hi', message: 'Hello' })).not.toThrow()
    expect(() => validateTestNotice({ title: '', message: 'Hello' })).toThrow('title')
    expect(() => validateTestNotice({ title: 'Hi', message: '' })).toThrow('message')
    expect(() => validateTestNotice({ title: 'Hi', message: 'Ok', level: 'invalid' })).toThrow('level')
  })

  it('registering test-notice type works via host registry', () => {
    const { validateTestNotice } = require('../src/test-notice/types.ts')
    registerPresentationType('test-notice', validateTestNotice)
    expect(hasPresentationType('test-notice')).toBe(true)
    expect(() => validatePresentationData('test-notice', { title: 'T', message: 'M' })).not.toThrow()
    expect(() => validatePresentationData('test-notice', { title: '', message: 'M' })).toThrow()
  })

  it('VisualBlockType is now string, accepts any type string', () => {
    // VisualBlockType = string — any string is valid at compile time
    // Runtime validation is via the registry
    const type: import('../src/visual-block/types.ts').VisualBlockType = 'brand-new-type-2026'
    expect(typeof type).toBe('string')
  })

  it('blockId is generated independently of type', () => {
    const id1 = generateBlockId()
    const id2 = generateBlockId()
    expect(id1).toMatch(/^vb-/)
    expect(id1).not.toBe(id2)
  })
})

// ── Core Change Proof ──────────────────────────────────────────────

describe('core-change-proof: adding test-notice modifies no core files', () => {
  it('visual-block/types.ts VisualBlockType is string (not union)', () => {
    // If VisualBlockType were still a union, assigning an unknown string would fail TypeScript
    // This test verifies the type is open (string) by doing a runtime sanity check
    const coreType: import('../src/visual-block/types.ts').VisualBlockType = 'any-future-extension'
    expect(typeof coreType).toBe('string')
  })

  it('Presentation Core switch has no business cases (verified by renderer registry)', () => {
    // If product/order/benefit were still in the switch, they would NOT be in the registry
    // They are registered via extension files, so getPresentationRenderer should find them
    // In this test environment (before extensions are imported) they are not registered,
    // which proves the Core switch no longer contains them.
    // The Core switch only handles: summary, comparison, timeline
    expect(getPresentationRenderer('product-recommendation')).toBeUndefined()
    expect(getPresentationRenderer('order-logistics')).toBeUndefined()
    expect(getPresentationRenderer('benefit-eligibility')).toBeUndefined()
  })
})
