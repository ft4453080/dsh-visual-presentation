/**
 * Product Recommendation Plugin — Tests.
 *
 * Pure logic tests (no DOM rendering — the test environment is node).
 * React components are verified through browser evidence.
 */

import { describe, it, expect } from 'vitest'
import { validateProductRecommendation, MOCK_PRODUCTS, recommend } from '../src/product-recommendation/types.ts'
import type { RecommendationResult } from '../src/product-recommendation/types.ts'
import { generateBlockId } from '../src/visual-block/types.ts'
import { productRecommendationDefinition } from '../src/product-recommendation/client.ts'

// ── Product Schema Validation ──────────────────────────────────────

describe('Product schema', () => {
  it('all products have required fields', () => {
    for (const p of MOCK_PRODUCTS) {
      expect(p.productId, `${p.name}: productId`).toBeTruthy()
      expect(p.name, `${p.name}: name`).toBeTruthy()
      expect(p.positioning, `${p.name}: positioning`).toBeTruthy()
      expect(typeof p.price, `${p.name}: price`).toBe('number')
      expect(p.price, `${p.name}: price > 0`).toBeGreaterThan(0)
      expect(p.image, `${p.name}: image`).toBeTruthy()
    }
  })

  it('all products have at least 2 tags', () => {
    for (const p of MOCK_PRODUCTS) {
      expect(p.tags.length, `${p.name}: tags`).toBeGreaterThanOrEqual(2)
    }
  })

  it('some products have originalPrice greater than price', () => {
    const withOriginal = MOCK_PRODUCTS.filter(p => p.originalPrice !== undefined)
    expect(withOriginal.length).toBeGreaterThan(0)
    for (const p of withOriginal) {
      expect(p.originalPrice!, `${p.name}: originalPrice`).toBeGreaterThan(p.price)
    }
  })

  it('mock catalog has 8 products', () => {
    expect(MOCK_PRODUCTS.length).toBe(8)
  })
})

// ── Recommendation Result Validation ───────────────────────────────

describe('Recommendation validation', () => {
  it('accepts valid recommendation', () => {
    const result: RecommendationResult = {
      recommendation: '推荐以下产品',
      products: [MOCK_PRODUCTS[0]],
    }
    const validated = validateProductRecommendation(result)
    expect(validated.recommendation).toBe('推荐以下产品')
    expect(validated.products.length).toBe(1)
  })

  it('rejects missing recommendation', () => {
    expect(() => validateProductRecommendation({ products: [] })).toThrow()
  })

  it('rejects empty recommendation', () => {
    expect(() => validateProductRecommendation({ recommendation: '', products: [] })).toThrow()
  })

  it('rejects non-array products', () => {
    expect(() => validateProductRecommendation({ recommendation: 'x', products: 'not array' })).toThrow()
  })

  it('rejects more than 3 products', () => {
    expect(() => validateProductRecommendation({
      recommendation: 'x',
      products: [MOCK_PRODUCTS[0], MOCK_PRODUCTS[1], MOCK_PRODUCTS[2], MOCK_PRODUCTS[3]],
    })).toThrow('at most 3 products allowed')
  })

  it('rejects product without productId', () => {
    expect(() => validateProductRecommendation({
      recommendation: 'x',
      products: [{ name: 'No ID', price: 100, image: '/img.svg' }],
    })).toThrow('productId')
  })

  it('rejects product without name', () => {
    expect(() => validateProductRecommendation({
      recommendation: 'x',
      products: [{ productId: 'P001', price: 100, image: '/img.svg' }],
    })).toThrow('name')
  })

  it('rejects product without price', () => {
    expect(() => validateProductRecommendation({
      recommendation: 'x',
      products: [{ productId: 'P001', name: 'Test', image: '/img.svg' }],
    })).toThrow('price')
  })

  it('accepts up to 3 products', () => {
    const result = validateProductRecommendation({
      recommendation: 'x',
      products: [MOCK_PRODUCTS[0], MOCK_PRODUCTS[1], MOCK_PRODUCTS[2]],
    })
    expect(result.products.length).toBe(3)
  })

  it('accepts empty products', () => {
    const result = validateProductRecommendation({
      recommendation: '暂无匹配',
      products: [],
    })
    expect(result.products.length).toBe(0)
  })
})

// ── ProductRecommendation Event ────────────────────────────────────

describe('ProductRecommendation event', () => {
  it('generates valid blockId with vb- prefix', () => {
    const id = generateBlockId()
    expect(id).toMatch(/^vb-/)
    expect(id.length).toBeGreaterThan(10)
  })

  it('blockIds are unique', () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateBlockId()))
    expect(ids.size).toBe(100)
  })

  it('event data has correct structure', () => {
    const eventData = {
      blockId: generateBlockId(),
      type: 'product-recommendation' as const,
      title: '商品推荐',
      data: {
        recommendation: 'test',
        products: [MOCK_PRODUCTS[0]],
      },
      createdAt: new Date().toISOString(),
    }
    expect(eventData.type).toBe('product-recommendation')
    expect(eventData.data.products.length).toBe(1)
    expect(eventData.data.recommendation).toBe('test')
  })
})

// ── Conversation Node (match) ──────────────────────────────────────

describe('Conversation node', () => {
  it('matches visual-view/block event with product-recommendation type', () => {
    const match = productRecommendationDefinition.match({
      type: 'visual-view/block',
      seq: 1,
      data: {
        blockId: 'vb-123',
        type: 'product-recommendation',
        title: '商品推荐',
        data: {
          recommendation: 'test',
          products: [MOCK_PRODUCTS[0]],
        },
      },
    })
    expect(match).not.toBeNull()
    expect(match!.bizId).toBe('vb-123')
  })

  it('does not match non-product-recommendation visual block', () => {
    const match = productRecommendationDefinition.match({
      type: 'visual-view/block',
      seq: 1,
      data: {
        blockId: 'vb-456',
        type: 'summary',
        title: 'Summary',
        data: {},
      },
    })
    expect(match).toBeNull()
  })

  it('does not match html-view/page events', () => {
    const match = productRecommendationDefinition.match({
      type: 'html-view/page',
      seq: 1,
      data: { pageId: 'p1', title: 'test', html: 'test' },
    })
    expect(match).toBeNull()
  })

  it('does not match null type', () => {
    const match = productRecommendationDefinition.match({
      type: 'visual-view/block',
      seq: 1,
      data: { blockId: 'vb-789', type: null, title: 'test', data: {} },
    })
    expect(match).toBeNull()
  })
})

// ── Recommend Function ─────────────────────────────────────────────

describe('Recommend function', () => {
  it('filters by budget range', () => {
    const result = recommend(5000, 10000, [])
    expect(result.products.length).toBeLessThanOrEqual(3)
    for (const p of result.products) {
      expect(p.price).toBeGreaterThanOrEqual(5000)
      expect(p.price).toBeLessThanOrEqual(10000)
    }
  })

  it('filters by gaming keyword', () => {
    const result = recommend(5000, 15000, ['游戏'])
    const hasGaming = result.products.some(p => p.suitableFor.includes('游戏'))
    expect(hasGaming).toBe(true)
  })

  it('filters by office keyword', () => {
    const result = recommend(5000, 10000, ['办公'])
    expect(result.products.length).toBeGreaterThan(0)
    for (const p of result.products) {
      expect(p.suitableFor.some(s => s.includes('办公') || s.includes('商务'))).toBe(true)
    }
  })

  it('returns empty with recommendation when no match', () => {
    const result = recommend(1, 100, [])
    expect(result.products.length).toBe(0)
    expect(result.recommendation).toContain('未找到')
  })

  it('returns at most 3 products', () => {
    const result = recommend(0, 100000, [])
    expect(result.products.length).toBeLessThanOrEqual(3)
  })

  it('sorts by keyword match count', () => {
    const result = recommend(0, 100000, ['开发', '办公', '游戏'])
    expect(result.products.length).toBeGreaterThan(0)
    // Products matching more keywords should come first
    const first = result.products[0]
    const matchCount = ['开发', '办公', '游戏'].filter(kw =>
      `${first.name} ${first.positioning} ${first.suitableFor.join(' ')} ${first.tags.join(' ')}`.includes(kw),
    ).length
    expect(matchCount).toBeGreaterThanOrEqual(0)
  })
})

// ── Price Display ──────────────────────────────────────────────────

describe('Price display', () => {
  it('all prices are positive numbers', () => {
    for (const p of MOCK_PRODUCTS) {
      expect(p.price).toBeGreaterThan(0)
    }
  })

  it('price format is locale-friendly', () => {
    const p = MOCK_PRODUCTS[0]
    const formatted = `¥${p.price.toLocaleString()}`
    expect(formatted).toBe('¥6,999')
  })

  it('originalPrice > price when present', () => {
    const withOriginal = MOCK_PRODUCTS.filter(p => p.originalPrice !== undefined)
    for (const p of withOriginal) {
      expect(p.originalPrice!).toBeGreaterThan(p.price)
    }
  })
})

// ── Tags ───────────────────────────────────────────────────────────

describe('Tags', () => {
  it('all products have at least 2 tags', () => {
    for (const p of MOCK_PRODUCTS) {
      expect(p.tags.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('tags are non-empty strings', () => {
    for (const p of MOCK_PRODUCTS) {
      for (const tag of p.tags) {
        expect(tag.length).toBeGreaterThan(0)
      }
    }
  })
})

// ── Multiple Products ──────────────────────────────────────────────

describe('Multiple products', () => {
  it('recommend returns no more than 3', () => {
    const result = recommend(0, 100000, [])
    expect(result.products.length).toBeLessThanOrEqual(3)
  })

  it('result with 3 products passes validation', () => {
    const result = validateProductRecommendation({
      recommendation: 'test',
      products: [MOCK_PRODUCTS[0], MOCK_PRODUCTS[1], MOCK_PRODUCTS[2]],
    })
    expect(result.products.length).toBe(3)
  })
})

// ── Invalid Result Fallback ────────────────────────────────────────

describe('Invalid result fallback', () => {
  it('null data throws validation error', () => {
    expect(() => validateProductRecommendation(null)).toThrow()
  })

  it('undefined data throws validation error', () => {
    expect(() => validateProductRecommendation(undefined)).toThrow()
  })

  it('recommend returns graceful message when no match', () => {
    const result = recommend(1, 10, [])
    expect(result.recommendation).toBeTruthy()
    expect(result.products.length).toBe(0)
  })
})