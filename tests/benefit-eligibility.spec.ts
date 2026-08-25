/**
 * Benefit Eligibility Plugin — Tests.
 *
 * Pure logic tests (no DOM rendering).
 * Renderer outcome states verified through browser evidence.
 */

import { describe, it, expect } from 'vitest'
import {
  validateBenefitEligibility,
  queryEligibility,
  MOCK_CASES,
} from '../src/benefit-eligibility/types.ts'
import type { BenefitEligibilityResult } from '../src/benefit-eligibility/types.ts'
import { generateBlockId } from '../src/visual-block/types.ts'

// ── Mock Cases Schema ──────────────────────────────────────────────

describe('Mock cases schema', () => {
  it('has 6 mock cases', () => {
    expect(MOCK_CASES.length).toBe(6)
  })

  it('covers all four outcomes', () => {
    const outcomes = new Set(MOCK_CASES.map(c => c.outcome))
    expect(outcomes.has('ELIGIBLE')).toBe(true)
    expect(outcomes.has('BIND_REQUIRED')).toBe(true)
    expect(outcomes.has('NOT_ELIGIBLE')).toBe(true)
    expect(outcomes.has('ALREADY_USED')).toBe(true)
  })

  it('each case has required fields', () => {
    for (const c of MOCK_CASES) {
      expect(c.benefitId, `${c.benefitId}: benefitId`).toBeTruthy()
      expect(c.benefitName, `${c.benefitId}: benefitName`).toBeTruthy()
      expect(c.outcome, `${c.benefitId}: outcome`).toBeTruthy()
      expect(c.title, `${c.benefitId}: title`).toBeTruthy()
      expect(c.description, `${c.benefitId}: description`).toBeTruthy()
    }
  })

  it('BIND_REQUIRED case has requirements and nextAction', () => {
    const bindCase = MOCK_CASES.find(c => c.outcome === 'BIND_REQUIRED')
    expect(bindCase).toBeDefined()
    expect(bindCase!.requirements?.length).toBeGreaterThan(0)
    expect(bindCase!.nextAction?.label).toBeTruthy()
    expect(bindCase!.nextAction?.action).toBeTruthy()
  })

  it('NOT_ELIGIBLE cases have reason', () => {
    const notEligible = MOCK_CASES.filter(c => c.outcome === 'NOT_ELIGIBLE')
    expect(notEligible.length).toBeGreaterThanOrEqual(1)
    for (const c of notEligible) {
      expect(c.reason, `${c.benefitId}: reason`).toBeTruthy()
    }
  })

  it('ALREADY_USED case has usedAt date', () => {
    const used = MOCK_CASES.find(c => c.outcome === 'ALREADY_USED')
    expect(used).toBeDefined()
    expect(used!.usedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('ELIGIBLE cases have benefitValue', () => {
    const eligible = MOCK_CASES.filter(c => c.outcome === 'ELIGIBLE')
    expect(eligible.length).toBeGreaterThan(0)
    for (const c of eligible) {
      expect(c.benefitValue, `${c.benefitId}: benefitValue`).toBeTruthy()
    }
  })
})

// ── Outcome as business field (not renderer variant) ───────────────

describe('Outcome as business field', () => {
  it('outcome values are business-domain strings', () => {
    const validOutcomes = ['ELIGIBLE', 'BIND_REQUIRED', 'NOT_ELIGIBLE', 'ALREADY_USED']
    for (const c of MOCK_CASES) {
      expect(validOutcomes).toContain(c.outcome)
    }
  })

  it('NOT_ELIGIBLE is a valid business outcome, not an error state', () => {
    // Validate that NOT_ELIGIBLE passes the schema validator (it is a normal result)
    const notEligibleCase = MOCK_CASES.find(c => c.outcome === 'NOT_ELIGIBLE')!
    expect(() => validateBenefitEligibility(notEligibleCase)).not.toThrow()
  })

  it('ALREADY_USED is a valid business outcome, not an error state', () => {
    const usedCase = MOCK_CASES.find(c => c.outcome === 'ALREADY_USED')!
    expect(() => validateBenefitEligibility(usedCase)).not.toThrow()
  })

  it('all four outcomes pass validation equally', () => {
    for (const c of MOCK_CASES) {
      expect(() => validateBenefitEligibility(c), `${c.outcome} should validate`).not.toThrow()
    }
  })
})

// ── Validation ─────────────────────────────────────────────────────

describe('validateBenefitEligibility', () => {
  const base: BenefitEligibilityResult = {
    benefitId: 'B-001',
    benefitName: '测试权益',
    outcome: 'ELIGIBLE',
    title: '可以使用',
    description: '满足条件',
  }

  it('accepts valid result', () => {
    expect(() => validateBenefitEligibility(base)).not.toThrow()
  })

  it('accepts all four outcome values', () => {
    const outcomes = ['ELIGIBLE', 'BIND_REQUIRED', 'NOT_ELIGIBLE', 'ALREADY_USED']
    for (const o of outcomes) {
      expect(() => validateBenefitEligibility({ ...base, outcome: o })).not.toThrow()
    }
  })

  it('rejects missing benefitId', () => {
    expect(() => validateBenefitEligibility({ ...base, benefitId: '' })).toThrow('benefitId')
  })

  it('rejects missing benefitName', () => {
    expect(() => validateBenefitEligibility({ ...base, benefitName: '' })).toThrow('benefitName')
  })

  it('rejects invalid outcome', () => {
    expect(() => validateBenefitEligibility({ ...base, outcome: 'PENDING' as never })).toThrow('outcome')
  })

  it('rejects missing title', () => {
    expect(() => validateBenefitEligibility({ ...base, title: '' })).toThrow('title')
  })

  it('rejects missing description', () => {
    expect(() => validateBenefitEligibility({ ...base, description: '' })).toThrow('description')
  })

  it('rejects product without name', () => {
    expect(() => validateBenefitEligibility({
      ...base,
      product: { name: '' },
    })).toThrow('product.name')
  })

  it('rejects requirements that is not an array', () => {
    expect(() => validateBenefitEligibility({
      ...base,
      requirements: 'not array' as never,
    })).toThrow('requirements')
  })

  it('rejects nextAction without label', () => {
    expect(() => validateBenefitEligibility({
      ...base,
      nextAction: { label: '', action: 'BIND' },
    })).toThrow('nextAction.label')
  })

  it('rejects nextAction without action', () => {
    expect(() => validateBenefitEligibility({
      ...base,
      nextAction: { label: '去绑定', action: '' },
    })).toThrow('nextAction.action')
  })

  it('accepts optional fields when present', () => {
    const full: BenefitEligibilityResult = {
      ...base,
      product: { name: '小新 Pro 14' },
      benefitValue: '立减 ¥800',
      validUntil: '2026-08-31',
      requirements: ['完成绑定'],
      nextAction: { label: '去绑定', action: 'BIND' },
      usedAt: '2026-08-20',
      reason: '不参与活动',
    }
    const result = validateBenefitEligibility(full)
    expect(result.benefitValue).toBe('立减 ¥800')
    expect(result.usedAt).toBe('2026-08-20')
  })

  it('rejects null input', () => {
    expect(() => validateBenefitEligibility(null)).toThrow()
  })

  it('rejects non-object input', () => {
    expect(() => validateBenefitEligibility('string')).toThrow()
  })
})

// ── Query ──────────────────────────────────────────────────────────

describe('queryEligibility', () => {
  it('matches by product name 小新 Pro 14', () => {
    const result = queryEligibility('小新 Pro 14')
    expect(result).not.toBeNull()
    expect(result!.outcome).toBe('ELIGIBLE')
  })

  it('matches by product name ThinkBook', () => {
    const result = queryEligibility('ThinkBook')
    expect(result).not.toBeNull()
    expect(result!.outcome).toBe('BIND_REQUIRED')
  })

  it('matches by product name 拯救者', () => {
    const result = queryEligibility('拯救者')
    expect(result).not.toBeNull()
    expect(result!.outcome).toBe('NOT_ELIGIBLE')
  })

  it('matches by product name YOGA', () => {
    const result = queryEligibility('YOGA Air')
    expect(result).not.toBeNull()
    expect(result!.outcome).toBe('ALREADY_USED')
  })

  it('returns null for unknown product', () => {
    const result = queryEligibility('不存在的商品ZZZZZ')
    expect(result).toBeNull()
  })

  it('matches 小新 Air 14 with benefit context', () => {
    const result = queryEligibility('小新 Air 14', '以旧换新')
    expect(result).not.toBeNull()
    expect(result!.benefitName).toContain('以旧换新')
  })
})

// ── visual-view/block event ────────────────────────────────────────

describe('benefit-eligibility event', () => {
  it('event has correct type', () => {
    const event = {
      blockId: generateBlockId(),
      type: 'benefit-eligibility' as const,
      title: '权益资格 · 开学季购机权益',
      data: MOCK_CASES[0],
      createdAt: new Date().toISOString(),
    }
    expect(event.type).toBe('benefit-eligibility')
    expect(event.data.outcome).toBe('ELIGIBLE')
  })

  it('event type is distinct from all other block types', () => {
    const t = 'benefit-eligibility'
    expect(t).not.toBe('product-recommendation')
    expect(t).not.toBe('order-logistics')
    expect(t).not.toBe('summary')
    expect(t).not.toBe('timeline')
  })

  it('blockId unique per call', () => {
    const ids = new Set(Array.from({ length: 50 }, () => generateBlockId()))
    expect(ids.size).toBe(50)
  })
})

// ── Business vs Technical error distinction ────────────────────────

describe('Business negative outcome vs technical error', () => {
  it('NOT_ELIGIBLE result validates successfully (is a normal business result)', () => {
    const notEligible: BenefitEligibilityResult = {
      benefitId: 'B-001',
      benefitName: '开学季购机权益',
      outcome: 'NOT_ELIGIBLE',
      title: '当前无法使用该权益',
      description: '商品不在范围内',
      reason: '游戏本不参与活动',
    }
    const validated = validateBenefitEligibility(notEligible)
    expect(validated.outcome).toBe('NOT_ELIGIBLE')
  })

  it('schema error (missing required field) throws — this is a technical error', () => {
    // A result with invalid schema is a technical/programmer error
    expect(() => validateBenefitEligibility({ outcome: 'NOT_ELIGIBLE' })).toThrow()
  })

  it('all four outcomes are normal business results (none throws in validation)', () => {
    const outcomes: BenefitEligibilityResult['outcome'][] = [
      'ELIGIBLE', 'BIND_REQUIRED', 'NOT_ELIGIBLE', 'ALREADY_USED',
    ]
    for (const outcome of outcomes) {
      const r: BenefitEligibilityResult = {
        benefitId: 'B',
        benefitName: 'Test',
        outcome,
        title: 'T',
        description: 'D',
      }
      expect(() => validateBenefitEligibility(r), `${outcome} should be valid`).not.toThrow()
    }
  })
})
