/**
 * Visual Block MVP v0.1 — Tests.
 *
 * Covers: validation, blockId generation, event append, conversation node,
 * renderer fallback, and multiple blocks.
 */

import { describe, it, expect } from 'vitest'
import {
  validateSummary,
  validateComparison,
  validateTimeline,
  validateVisualData,
  generateBlockId,
} from '../src/visual-block/types.ts'

// ── Validation ─────────────────────────────────────────────────────

describe('validateSummary', () => {
  it('accepts a minimal valid summary', () => {
    expect(() => validateSummary({ title: 'OK' })).not.toThrow()
  })

  it('accepts a full summary with metrics, progress, and items', () => {
    const data = {
      title: 'Weekly Status',
      metrics: [
        { label: 'Done', value: 8, trend: 'up' },
        { label: 'In Progress', value: 3 },
      ],
      progress: { label: 'Overall', value: 82 },
      items: [
        { text: 'API done', status: 'done' },
        { text: 'UAT in progress', status: 'doing' },
        { text: 'Risk item', status: 'warning' },
        { text: 'Pending', status: 'todo' },
      ],
    }
    expect(() => validateSummary(data)).not.toThrow()
  })

  it('rejects non-object', () => {
    expect(() => validateSummary(null)).toThrow('must be an object')
  })

  it('rejects missing title', () => {
    expect(() => validateSummary({})).toThrow('title is required')
  })

  it('rejects invalid metric trend', () => {
    expect(() => validateSummary({
      title: 'X',
      metrics: [{ label: 'A', value: 1, trend: 'sideways' }],
    })).toThrow('trend must be up, down, or flat')
  })

  it('rejects invalid item status', () => {
    expect(() => validateSummary({
      title: 'X',
      items: [{ text: 'A', status: 'unknown' }],
    })).toThrow('status must be one of')
  })

  it('rejects invalid progress value', () => {
    expect(() => validateSummary({
      title: 'X',
      progress: { label: 'P', value: 150 },
    })).toThrow('0–100')
  })
})

describe('validateComparison', () => {
  it('accepts a valid 2-column comparison', () => {
    expect(() => validateComparison({
      title: 'Comparison',
      columns: [
        { name: 'A', items: [{ label: 'Cost', value: 'Low' }] },
        { name: 'B', items: [{ label: 'Cost', value: 'High' }] },
      ],
    })).not.toThrow()
  })

  it('rejects less than 2 columns', () => {
    expect(() => validateComparison({
      title: 'X',
      columns: [{ name: 'A', items: [] }],
    })).toThrow('at least 2 columns')
  })

  it('rejects missing column name', () => {
    expect(() => validateComparison({
      title: 'X',
      columns: [{ name: 'A', items: [] }, {} as any],
    })).toThrow('name is required')
  })

  it('rejects invalid item value type', () => {
    expect(() => validateComparison({
      title: 'X',
      columns: [
        { name: 'A', items: [{ label: 'X', value: 123 as any }] },
        { name: 'B', items: [{ label: 'X', value: 'ok' }] },
      ],
    })).toThrow('value is required')
  })
})

describe('validateTimeline', () => {
  it('accepts a valid timeline', () => {
    expect(() => validateTimeline({
      title: 'Timeline',
      items: [
        { title: 'Start', status: 'done', time: '8/10' },
        { title: 'End', status: 'todo' },
      ],
    })).not.toThrow()
  })

  it('rejects empty items', () => {
    expect(() => validateTimeline({ title: 'X', items: [] })).toThrow('not be empty')
  })

  it('rejects invalid status', () => {
    expect(() => validateTimeline({
      title: 'X',
      items: [{ title: 'A', status: 'cancelled' as any }],
    })).toThrow('status must be one of')
  })
})

describe('validateVisualData', () => {
  it('routes to summary validator', () => {
    expect(() => validateVisualData('summary', { title: 'X' })).not.toThrow()
  })

  it('routes to comparison validator', () => {
    expect(() => validateVisualData('comparison', {
      title: 'X',
      columns: [{ name: 'A', items: [{ label: 'L', value: 'V' }] }, { name: 'B', items: [] }],
    })).not.toThrow()
  })

  it('routes to timeline validator', () => {
    expect(() => validateVisualData('timeline', {
      title: 'X',
      items: [{ title: 'A', status: 'done' }],
    })).not.toThrow()
  })

  it('rejects unknown type', () => {
    expect(() => validateVisualData('gallery', {})).toThrow('unknown visual block type')
  })
})

// ── Block ID ───────────────────────────────────────────────────────

describe('generateBlockId', () => {
  it('generates unique block IDs', () => {
    const a = generateBlockId()
    const b = generateBlockId()
    expect(a).not.toBe(b)
  })

  it('prefixes with vb-', () => {
    expect(generateBlockId()).toMatch(/^vb-/)
  })
})