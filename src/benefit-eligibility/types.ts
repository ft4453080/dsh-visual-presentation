/**
 * Benefit Eligibility Demo — Types, Mock Data, Query, Validation.
 *
 * DEMO DATA ONLY — no real eligibility API.
 */

import { isString, isObject, isArray } from '../utils/type-guards.ts'

// ── Business Model ─────────────────────────────────────────────────

export type BenefitOutcome = 'ELIGIBLE' | 'BIND_REQUIRED' | 'NOT_ELIGIBLE' | 'ALREADY_USED'

export interface ProductRef {
  productId?: string
  name: string
}

export interface NextAction {
  label: string
  /** Semantic action code — for display only in this demo. */
  action: string
}

export interface BenefitEligibilityResult {
  benefitId: string
  benefitName: string
  outcome: BenefitOutcome
  title: string
  description: string
  reason?: string           // NOT_ELIGIBLE: human-readable business reason
  product?: ProductRef      // product in context
  benefitValue?: string     // ELIGIBLE: e.g. "立减 ¥800"
  requirements?: string[]   // BIND_REQUIRED: what must be completed
  nextAction?: NextAction   // BIND_REQUIRED: primary CTA
  usedAt?: string           // ALREADY_USED: ISO date string
  validUntil?: string       // ELIGIBLE: expiry date
}

// ── Mock Cases ─────────────────────────────────────────────────────

export const MOCK_CASES: BenefitEligibilityResult[] = [
  // CASE-001: ELIGIBLE — 小新 Pro 14 + 开学季购机权益
  {
    benefitId: 'BENEFIT-XJ-2026',
    benefitName: '开学季购机权益',
    outcome: 'ELIGIBLE',
    title: '你可以使用该权益',
    description: '当前账号和商品均满足开学季活动要求。',
    product: { productId: 'P001', name: '小新 Pro 14 2026' },
    benefitValue: '立减 ¥800',
    validUntil: '2026-08-31',
  },
  // CASE-002: BIND_REQUIRED — ThinkBook 16+ + 开学季购机权益
  {
    benefitId: 'BENEFIT-XJ-2026',
    benefitName: '开学季购机权益',
    outcome: 'BIND_REQUIRED',
    title: '还差一步即可使用',
    description: '当前商品符合活动要求，但需要先完成资格绑定才能使用权益。',
    product: { productId: 'P005', name: 'ThinkBook 16+' },
    benefitValue: '立减 ¥800',
    requirements: ['完成开学季资格绑定'],
    nextAction: { label: '去完成资格绑定', action: 'BIND' },
  },
  // CASE-003: NOT_ELIGIBLE — 拯救者 Y9000P + 开学季购机权益
  {
    benefitId: 'BENEFIT-XJ-2026',
    benefitName: '开学季购机权益',
    outcome: 'NOT_ELIGIBLE',
    title: '当前无法使用该权益',
    description: '很抱歉，所选商品不在本次活动的权益范围内。',
    product: { productId: 'P007', name: '拯救者 Y9000P' },
    reason: '游戏本系列不参与本次开学季购机权益活动',
  },
  // CASE-004: ALREADY_USED — YOGA Air 14 + 开学季购机权益
  {
    benefitId: 'BENEFIT-XJ-2026',
    benefitName: '开学季购机权益',
    outcome: 'ALREADY_USED',
    title: '该权益已经使用',
    description: '每个账号限使用一次，该权益已于 2026-08-20 成功使用。',
    product: { productId: 'P003', name: 'YOGA Air 14' },
    usedAt: '2026-08-20',
  },
  // CASE-005: ELIGIBLE — 小新 Air 14 + 以旧换新权益
  {
    benefitId: 'BENEFIT-HX-2026',
    benefitName: '以旧换新补贴',
    outcome: 'ELIGIBLE',
    title: '你可以使用该权益',
    description: '账号已通过以旧换新资格认证，购买该商品可享受国家补贴。',
    product: { productId: 'P002', name: '小新 Air 14' },
    benefitValue: '补贴 ¥2,000',
    validUntil: '2026-12-31',
  },
  // CASE-006: NOT_ELIGIBLE — ThinkPad X1 Carbon + 学生专属权益
  {
    benefitId: 'BENEFIT-ST-2026',
    benefitName: '学生专属优惠',
    outcome: 'NOT_ELIGIBLE',
    title: '当前无法使用该权益',
    description: '该权益仅限通过学生身份认证的账号使用。',
    product: { productId: 'P004', name: 'ThinkPad X1 Carbon' },
    reason: '当前账号尚未完成学生身份认证，无法使用学生专属权益',
  },
]

// ── Query ──────────────────────────────────────────────────────────

/** Match a case by product name, benefit name, or outcome keyword. */
export function queryEligibility(
  productQuery: string,
  benefitQuery?: string,
): BenefitEligibilityResult | null {
  const pq = productQuery.trim().toLowerCase()
  const bq = (benefitQuery ?? '').trim().toLowerCase()

  for (const c of MOCK_CASES) {
    const productName = c.product?.name.toLowerCase() ?? ''
    const benefitName = c.benefitName.toLowerCase()

    const productMatch = pq
      ? productName.includes(pq) || pq.includes(productName.split(' ')[0])
      : true
    const benefitMatch = bq
      ? benefitName.includes(bq) || bq.includes('开学') && benefitName.includes('开学')
      : true

    if (productMatch && benefitMatch) return c
  }
  return null
}

// ── Validation ─────────────────────────────────────────────────────

const VALID_OUTCOMES = new Set<string>(['ELIGIBLE', 'BIND_REQUIRED', 'NOT_ELIGIBLE', 'ALREADY_USED'])

export function validateBenefitEligibility(data: unknown): BenefitEligibilityResult {
  if (!isObject(data)) throw new Error('benefit eligibility data must be an object')
  if (!isString(data.benefitId) || !data.benefitId) throw new Error('benefitId is required')
  if (!isString(data.benefitName) || !data.benefitName) throw new Error('benefitName is required')
  if (!isString(data.outcome) || !VALID_OUTCOMES.has(data.outcome)) {
    throw new Error(`outcome must be one of: ${[...VALID_OUTCOMES].join(', ')}`)
  }
  if (!isString(data.title) || !data.title) throw new Error('title is required')
  if (!isString(data.description) || !data.description) throw new Error('description is required')
  if (data.product !== undefined) {
    if (!isObject(data.product)) throw new Error('product must be an object')
    const p = data.product as Record<string, unknown>
    if (!isString(p.name) || !p.name) throw new Error('product.name is required')
  }
  if (data.requirements !== undefined) {
    if (!isArray(data.requirements)) throw new Error('requirements must be an array')
  }
  if (data.nextAction !== undefined) {
    if (!isObject(data.nextAction)) throw new Error('nextAction must be an object')
    const a = data.nextAction as Record<string, unknown>
    if (!isString(a.label) || !a.label) throw new Error('nextAction.label is required')
    if (!isString(a.action) || !a.action) throw new Error('nextAction.action is required')
  }
  return data as BenefitEligibilityResult
}
