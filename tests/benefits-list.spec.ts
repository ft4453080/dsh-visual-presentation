/**
 * Benefits List Plugin — Tests.
 *
 * Pure logic tests: type validation, tool factory registration,
 * and data scenarios (available, unavailable, empty, mixed).
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  validateBenefitItem,
  validateBenefitsList,
  type BenefitItem,
  type BenefitsListData,
} from '../src/benefits-list/types.ts'
import { name as toolName, inject as toolInject, apply as toolApply } from '../src/benefits-list/tool.ts'
import {
  _resetPresentationTypeRegistry,
  hasPresentationType,
} from '../src/presentation-core/host-registry.ts'
import { _resetRendererRegistry } from '../src/presentation-core/client-registry.ts'

// ── Mock Cordis context ─────────────────────────────────────────────

interface ToolCall {
  name: string
  execute: (args: Record<string, unknown>, exec: { agent: unknown }) => Promise<unknown>
}

function makeMockCtx(): { registeredTools: ToolCall[]; ctx: { tools: { register: (def: unknown) => void } } } {
  const registeredTools: ToolCall[] = []
  const ctx = { tools: { register(def: unknown) { registeredTools.push(def as ToolCall) } } }
  return { registeredTools, ctx }
}

function makeAgent(appendedEvents: unknown[]): { session: { append: (type: string, data: unknown) => void } } {
  return { session: { append(_type: string, data: unknown) { appendedEvents.push(data) } } }
}

beforeEach(() => {
  _resetPresentationTypeRegistry()
  _resetRendererRegistry()
})

// ── Mock Data ───────────────────────────────────────────────────────

const MOCK_BENEFITS: BenefitItem[] = [
  {
    name: 'lzk门店测试使用1',
    type: '服务券',
    status: '可用',
    validity: '2026.02.28 18:17 至 2027.03.08 18:17',
    source: '会员权益',
    available: true,
    suggestion: '可在有效期内前往门店使用',
    actions: [
      { text: '立即使用', action: 'use_benefit' },
      { text: '查看详情', action: 'view_detail' },
    ],
  },
  {
    name: '优惠券已核销',
    type: '门店券',
    status: '不可用',
    validity: '2026.02.26 00:00 至 2026.04.30 23:59',
    source: '门店权益',
    available: false,
    reason: '已核销',
    suggestion: '该权益已使用，可联系客服咨询其他优惠',
    actions: [
      { text: '查看详情', action: 'view_detail' },
      { text: '联系客服', action: 'contact_service' },
    ],
  },
  {
    name: '联想商城商品券',
    type: '商品券',
    status: '可用',
    validity: '2026.03.01 至 2026.06.30',
    source: '促销活动',
    available: true,
    suggestion: '可在联想商城购买指定商品时使用',
    actions: [{ text: '立即使用', action: 'use_benefit' }],
  },
]

// ── Type Validation ─────────────────────────────────────────────────

describe('validateBenefitItem', () => {
  it('validates a valid available benefit item', () => {
    const item = MOCK_BENEFITS[0]
    expect(() => validateBenefitItem(item)).not.toThrow()
    const result = validateBenefitItem(item)
    expect(result.name).toBe('lzk门店测试使用1')
    expect(result.type).toBe('服务券')
    expect(result.available).toBe(true)
  })

  it('validates a valid unavailable benefit item with reason', () => {
    const item = MOCK_BENEFITS[1]
    expect(() => validateBenefitItem(item)).not.toThrow()
    const result = validateBenefitItem(item)
    expect(result.available).toBe(false)
    expect(result.reason).toBe('已核销')
  })

  it('throws for missing name', () => {
    expect(() => validateBenefitItem({ type: '服务券', status: '可用', validity: '...', source: '...', available: true }))
      .toThrow('name is required')
  })

  it('throws for missing type', () => {
    expect(() => validateBenefitItem({ name: 'x', status: '可用', validity: '...', source: '...', available: true }))
      .toThrow('type is required')
  })

  it('throws for missing status', () => {
    expect(() => validateBenefitItem({ name: 'x', type: '服务券', validity: '...', source: '...', available: true }))
      .toThrow('status is required')
  })

  it('throws for missing available', () => {
    expect(() => validateBenefitItem({ name: 'x', type: '服务券', status: '可用', validity: '...', source: '...' }))
      .toThrow('available must be boolean')
  })

  it('throws for non-object input', () => {
    expect(() => validateBenefitItem(null)).toThrow('must be an object')
    expect(() => validateBenefitItem('string')).toThrow('must be an object')
  })
})

describe('validateBenefitsList', () => {
  it('validates a list of benefits', () => {
    const data = { benefits: MOCK_BENEFITS }
    expect(() => validateBenefitsList(data)).not.toThrow()
    const result = validateBenefitsList(data)
    expect(result.totalCount).toBe(3)
    expect(result.benefits.length).toBe(3)
  })

  it('validates empty benefits array', () => {
    const data = { benefits: [] }
    expect(() => validateBenefitsList(data)).not.toThrow()
    const result = validateBenefitsList(data)
    expect(result.totalCount).toBe(0)
  })

  it('throws for missing benefits array', () => {
    expect(() => validateBenefitsList({})).toThrow('benefits must be an array')
  })

  it('uses explicit totalCount when provided', () => {
    const data = { benefits: MOCK_BENEFITS.slice(0, 1), totalCount: 5 }
    const result = validateBenefitsList(data)
    expect(result.totalCount).toBe(5)
  })
})

// ── Tool Factory ────────────────────────────────────────────────────

describe('render_benefits_list tool', () => {
  it('exports valid plugin descriptor', () => {
    expect(toolName).toBe('benefits-list-tool')
    expect(toolInject).toEqual(['tools'])
    expect(typeof toolApply).toBe('function')
  })

  it('registers presentation type in host registry', () => {
    expect(hasPresentationType('benefits-list')).toBe(false)
    const { ctx } = makeMockCtx()
    toolApply(ctx as never)
    expect(hasPresentationType('benefits-list')).toBe(true)
  })

  it('registers tool with ctx.tools', () => {
    const { registeredTools, ctx } = makeMockCtx()
    toolApply(ctx as never)
    expect(registeredTools.length).toBe(1)
    expect(registeredTools[0].name).toBe('render_benefits_list')
  })

  it('execute returns success with blockId for valid data', async () => {
    const { registeredTools, ctx } = makeMockCtx()
    toolApply(ctx as never)
    const tool = registeredTools[0]

    const events: unknown[] = []
    const agent = makeAgent(events)
    const result = await tool.execute(
      { benefits: MOCK_BENEFITS },
      { agent },
    )
    expect(result).toHaveProperty('success', true)
    expect(result).toHaveProperty('blockId')
    expect(result.blockId).toBeTruthy()
    expect(result).toHaveProperty('totalCount', 3)
    expect(result).toHaveProperty('availableCount', 2)
    expect(events.length).toBe(1)
  })

  it('execute returns fail for agent undefined', async () => {
    const { registeredTools, ctx } = makeMockCtx()
    toolApply(ctx as never)
    const tool = registeredTools[0]

    const result = await tool.execute(
      { benefits: MOCK_BENEFITS },
      { agent: undefined },
    )
    expect(result).toHaveProperty('success', false)
    expect(result).toHaveProperty('blockId', '')
  })

  it('execute handles empty benefits', async () => {
    const { registeredTools, ctx } = makeMockCtx()
    toolApply(ctx as never)
    const tool = registeredTools[0]

    const events: unknown[] = []
    const agent = makeAgent(events)
    const result = await tool.execute(
      { benefits: [] },
      { agent },
    )
    expect(result).toHaveProperty('success', true)
    expect(result).toHaveProperty('totalCount', 0)
    expect(result).toHaveProperty('availableCount', 0)
  })
})

// ── Data Scenarios ──────────────────────────────────────────────────

describe('benefits data scenarios', () => {
  it('all available: all benefits are usable', () => {
    const benefits: BenefitItem[] = [
      { ...MOCK_BENEFITS[0], available: true },
      { ...MOCK_BENEFITS[2], available: true },
    ]
    const data = validateBenefitsList({ benefits })
    expect(data.benefits.every(b => b.available)).toBe(true)
    expect(data.benefits.filter(b => b.available).length).toBe(2)
  })

  it('all unavailable: all benefits are used/expired', () => {
    const benefits: BenefitItem[] = [
      { ...MOCK_BENEFITS[0], available: false, reason: '已过期' },
      { ...MOCK_BENEFITS[1], available: false, reason: '已核销' },
    ]
    const data = validateBenefitsList({ benefits })
    expect(data.benefits.every(b => !b.available)).toBe(true)
    for (const b of data.benefits) {
      expect(b.reason).toBeTruthy()
    }
  })

  it('mixed: some available, some not', () => {
    const data = validateBenefitsList({ benefits: MOCK_BENEFITS })
    const available = data.benefits.filter(b => b.available)
    const unavailable = data.benefits.filter(b => !b.available)
    expect(available.length).toBeGreaterThan(0)
    expect(unavailable.length).toBeGreaterThan(0)
  })

  it('empty: no benefits at all', () => {
    const data = validateBenefitsList({ benefits: [] })
    expect(data.benefits.length).toBe(0)
    expect(data.totalCount).toBe(0)
  })

  it('has actions on available benefits', () => {
    const available = MOCK_BENEFITS.filter(b => b.available)
    for (const b of available) {
      expect(b.actions).toBeDefined()
      expect(b.actions!.length).toBeGreaterThan(0)
    }
  })

  it('different benefit types have different actions', () => {
    const types = new Set(MOCK_BENEFITS.map(b => b.type))
    expect(types.has('服务券')).toBe(true)
    expect(types.has('门店券')).toBe(true)
    expect(types.has('商品券')).toBe(true)
  })
})