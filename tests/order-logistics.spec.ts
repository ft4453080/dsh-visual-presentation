/**
 * Order Logistics Plugin — Tests.
 *
 * Pure logic tests (no DOM rendering — the test environment is node).
 * React components are verified through browser evidence.
 */

import { describe, it, expect } from 'vitest'
import {
  validateOrderLogistics,
  queryOrder,
  MOCK_ORDERS,
} from '../src/order-logistics/types.ts'
import type { OrderLogisticsResult } from '../src/order-logistics/types.ts'
import { generateBlockId } from '../src/visual-block/types.ts'

// ── Mock Orders Schema ─────────────────────────────────────────────

describe('Mock orders schema', () => {
  it('has 4 mock orders', () => {
    expect(MOCK_ORDERS.length).toBe(4)
  })

  it('each order has required fields', () => {
    for (const o of MOCK_ORDERS) {
      expect(o.orderId, `${o.orderId}: orderId`).toBeTruthy()
      expect(o.status, `${o.orderId}: status`).toBeTruthy()
      expect(o.product.name, `${o.orderId}: product.name`).toBeTruthy()
      expect(Array.isArray(o.logistics), `${o.orderId}: logistics is array`).toBe(true)
      expect(o.logistics.length, `${o.orderId}: logistics non-empty`).toBeGreaterThan(0)
    }
  })

  it('covers all four demo status types', () => {
    const statuses = new Set(MOCK_ORDERS.map(o => o.status))
    expect(statuses.has('IN_TRANSIT')).toBe(true)
    expect(statuses.has('OUT_FOR_DELIVERY')).toBe(true)
    expect(statuses.has('DELIVERED')).toBe(true)
    expect(statuses.has('EXCEPTION')).toBe(true)
  })

  it('exception order has exceptionReason', () => {
    const exc = MOCK_ORDERS.find(o => o.status === 'EXCEPTION')
    expect(exc).toBeDefined()
    expect(exc!.exceptionReason).toBeTruthy()
  })

  it('each order has at least one done event', () => {
    for (const o of MOCK_ORDERS) {
      const hasDone = o.logistics.some(e => e.status === 'done')
      expect(hasDone, `${o.orderId}: has done event`).toBe(true)
    }
  })

  it('IN_TRANSIT order has a current event', () => {
    const transit = MOCK_ORDERS.find(o => o.status === 'IN_TRANSIT')!
    const hasCurrent = transit.logistics.some(e => e.status === 'current')
    expect(hasCurrent).toBe(true)
  })

  it('DELIVERED order has no pending events', () => {
    const delivered = MOCK_ORDERS.find(o => o.status === 'DELIVERED')!
    const hasPending = delivered.logistics.some(e => e.status === 'pending' || e.status === 'current')
    expect(hasPending).toBe(false)
  })

  it('EXCEPTION order has a warning event', () => {
    const exc = MOCK_ORDERS.find(o => o.status === 'EXCEPTION')!
    const hasWarning = exc.logistics.some(e => e.status === 'warning')
    expect(hasWarning).toBe(true)
  })

  it('each logistics event has title and status', () => {
    for (const o of MOCK_ORDERS) {
      for (const e of o.logistics) {
        expect(e.title, `${o.orderId} event: title`).toBeTruthy()
        expect(['done', 'current', 'pending', 'warning'], `${o.orderId} event: valid status`).toContain(e.status)
      }
    }
  })
})

// ── Order Query ────────────────────────────────────────────────────

describe('queryOrder', () => {
  it('matches by exact orderId', () => {
    const result = queryOrder('ORDER-20260823-001')
    expect(result).not.toBeNull()
    expect(result!.orderId).toBe('ORDER-20260823-001')
  })

  it('matches when orderId is embedded in a longer query', () => {
    const result = queryOrder('帮我查一下 ORDER-20260823-001 的物流')
    expect(result).not.toBeNull()
    expect(result!.orderId).toBe('ORDER-20260823-001')
  })

  it('matches by product name', () => {
    const result = queryOrder('ThinkPad X1 Carbon')
    expect(result).not.toBeNull()
    expect(result!.product.name).toContain('ThinkPad')
  })

  it('matches by partial product name', () => {
    const result = queryOrder('YOGA')
    expect(result).not.toBeNull()
    expect(result!.product.name).toContain('YOGA')
  })

  it('matches by partial product name 拯救者', () => {
    const result = queryOrder('拯救者')
    expect(result).not.toBeNull()
    expect(result!.orderId).toBe('ORDER-20260822-004')
  })

  it('returns null for unmatched query with multiple active orders', () => {
    const result = queryOrder('完全不存在的商品名称XYZ')
    // Multiple active orders exist, so queryOrder returns null
    expect(result).toBeNull()
  })

  it('matches case-insensitively', () => {
    const result = queryOrder('order-20260823-001')
    expect(result).not.toBeNull()
    expect(result!.orderId).toBe('ORDER-20260823-001')
  })
})

// ── Validation ─────────────────────────────────────────────────────

describe('validateOrderLogistics', () => {
  const baseValid: OrderLogisticsResult = {
    orderId: 'ORDER-20260823-001',
    status: 'IN_TRANSIT',
    product: { name: 'ThinkPad X1 Carbon' },
    logistics: [
      { title: '订单已提交', status: 'done' },
      { title: '运输中', status: 'current' },
    ],
  }

  it('accepts a valid result', () => {
    const result = validateOrderLogistics(baseValid)
    expect(result.orderId).toBe('ORDER-20260823-001')
  })

  it('accepts all valid status values', () => {
    const statuses = ['CREATED', 'PROCESSING', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION']
    for (const s of statuses) {
      expect(() => validateOrderLogistics({ ...baseValid, status: s })).not.toThrow()
    }
  })

  it('accepts all valid logistics event statuses', () => {
    const eventStatuses = ['done', 'current', 'pending', 'warning']
    for (const s of eventStatuses) {
      expect(() => validateOrderLogistics({
        ...baseValid,
        logistics: [{ title: 'Test', status: s }],
      })).not.toThrow()
    }
  })

  it('rejects missing orderId', () => {
    expect(() => validateOrderLogistics({ ...baseValid, orderId: '' })).toThrow('orderId')
  })

  it('rejects invalid status', () => {
    expect(() => validateOrderLogistics({ ...baseValid, status: 'UNKNOWN' })).toThrow('status')
  })

  it('rejects missing product', () => {
    expect(() => validateOrderLogistics({ ...baseValid, product: null })).toThrow('product')
  })

  it('rejects missing product.name', () => {
    expect(() => validateOrderLogistics({ ...baseValid, product: { name: '' } })).toThrow('product.name')
  })

  it('rejects non-array logistics', () => {
    expect(() => validateOrderLogistics({ ...baseValid, logistics: 'not array' })).toThrow('logistics')
  })

  it('rejects logistics event with invalid status', () => {
    expect(() => validateOrderLogistics({
      ...baseValid,
      logistics: [{ title: 'Test', status: 'flying' }],
    })).toThrow('done, current, pending, warning')
  })

  it('rejects logistics event missing title', () => {
    expect(() => validateOrderLogistics({
      ...baseValid,
      logistics: [{ status: 'done' }],
    })).toThrow('title')
  })

  it('accepts optional fields', () => {
    const result = validateOrderLogistics({
      ...baseValid,
      currentLocation: '上海',
      estimatedArrival: '2026-08-25',
      exceptionReason: '延误',
    })
    expect(result.currentLocation).toBe('上海')
    expect(result.estimatedArrival).toBe('2026-08-25')
    expect(result.exceptionReason).toBe('延误')
  })

  it('rejects non-object input', () => {
    expect(() => validateOrderLogistics('not an object')).toThrow()
  })

  it('rejects null input', () => {
    expect(() => validateOrderLogistics(null)).toThrow()
  })
})

// ── visual-view/block event ────────────────────────────────────────

describe('order-logistics event', () => {
  it('blockId has vb- prefix', () => {
    const id = generateBlockId()
    expect(id).toMatch(/^vb-/)
  })

  it('event data has correct structure', () => {
    const eventData = {
      blockId: generateBlockId(),
      type: 'order-logistics' as const,
      title: `订单物流 · ORDER-20260823-001`,
      data: MOCK_ORDERS[0],
      createdAt: new Date().toISOString(),
    }
    expect(eventData.type).toBe('order-logistics')
    expect(eventData.data.orderId).toBe('ORDER-20260823-001')
    expect(eventData.data.logistics.length).toBeGreaterThan(0)
  })

  it('event type is distinct from product-recommendation', () => {
    const type = 'order-logistics'
    expect(type).not.toBe('product-recommendation')
    expect(type).not.toBe('summary')
    expect(type).not.toBe('timeline')
  })
})

// ── Timeline state validation ──────────────────────────────────────

describe('logistics timeline states', () => {
  it('IN_TRANSIT order has correct state sequence', () => {
    const order = MOCK_ORDERS.find(o => o.status === 'IN_TRANSIT')!
    const statuses = order.logistics.map(e => e.status)
    // All done items come before current
    const currentIdx = statuses.indexOf('current')
    expect(currentIdx).toBeGreaterThan(-1)
    for (let i = 0; i < currentIdx; i++) {
      expect(statuses[i]).toBe('done')
    }
    // Pending items come after current
    for (let i = currentIdx + 1; i < statuses.length; i++) {
      expect(['pending', 'done']).toContain(statuses[i])
    }
  })

  it('DELIVERED order has all done states', () => {
    const order = MOCK_ORDERS.find(o => o.status === 'DELIVERED')!
    for (const event of order.logistics) {
      expect(event.status).toBe('done')
    }
  })

  it('EXCEPTION order warning event has description', () => {
    const order = MOCK_ORDERS.find(o => o.status === 'EXCEPTION')!
    const warningEvent = order.logistics.find(e => e.status === 'warning')
    expect(warningEvent).toBeDefined()
    expect(warningEvent!.title).toBeTruthy()
  })

  it('OUT_FOR_DELIVERY current node is派送中', () => {
    const order = MOCK_ORDERS.find(o => o.status === 'OUT_FOR_DELIVERY')!
    const currentNode = order.logistics.find(e => e.status === 'current')
    expect(currentNode).toBeDefined()
    expect(currentNode!.title).toContain('派送')
  })
})

// ── Multiple orders coexistence ────────────────────────────────────

describe('multiple orders', () => {
  it('distinct orderIds across all mock orders', () => {
    const ids = MOCK_ORDERS.map(o => o.orderId)
    const unique = new Set(ids)
    expect(unique.size).toBe(ids.length)
  })

  it('distinct product names across all mock orders', () => {
    const names = MOCK_ORDERS.map(o => o.product.name)
    const unique = new Set(names)
    expect(unique.size).toBe(names.length)
  })

  it('queries for different orders return different results', () => {
    const r1 = queryOrder('ORDER-20260823-001')
    const r2 = queryOrder('ORDER-20260820-002')
    expect(r1!.orderId).not.toBe(r2!.orderId)
  })
})
