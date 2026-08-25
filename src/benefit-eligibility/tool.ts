/**
 * Benefit Eligibility — render_benefit_eligibility Tool.
 *
 * One tool handles all four outcomes (ELIGIBLE, BIND_REQUIRED, NOT_ELIGIBLE,
 * ALREADY_USED) — outcome is a business field, not a renderer variant.
 *
 * Migrated to defineVisualTool in Phase 6.
 */

import { defineVisualTool } from '../presentation-core/tool-factory.ts'
import { validateBenefitEligibility } from './types.ts'
import type { BenefitEligibilityResult } from './types.ts'

export const { name, inject, apply } = defineVisualTool<BenefitEligibilityResult>({
  serviceName: 'benefit-eligibility-tool',
  toolName: 'render_benefit_eligibility',
  presentationType: 'benefit-eligibility',
  validate: validateBenefitEligibility,

  description: `Render a benefit eligibility result card. Call this after checking whether a user qualifies for a promotion or benefit.

The tool displays a native React card showing one of four business outcomes:
- ELIGIBLE — user can use the benefit (shows benefit value, validity)
- BIND_REQUIRED — user needs to complete a prerequisite step (shows requirements + CTA)
- NOT_ELIGIBLE — user does not qualify (shows the business reason, NOT a system error)
- ALREADY_USED — benefit was previously consumed (shows usage date)

Use this tool when the user asks about benefit eligibility, promotion qualification,
why a discount cannot be applied, or what steps are needed to use a benefit.
The visual card is significantly clearer than a Markdown eligibility summary.`,

  parameters: {
    benefitId: { type: 'string', required: true, description: 'Benefit identifier.' },
    benefitName: { type: 'string', required: true, description: 'Human-readable benefit name.' },
    outcome: {
      type: 'string',
      required: true,
      description: 'Business outcome: ELIGIBLE | BIND_REQUIRED | NOT_ELIGIBLE | ALREADY_USED',
    },
    title: { type: 'string', required: true, description: 'One-line outcome title shown prominently.' },
    description: { type: 'string', required: true, description: 'Short explanation of the outcome.' },
    reason: { type: 'string', description: 'Business reason (required for NOT_ELIGIBLE).' },
    product: {
      type: 'object',
      additionalProperties: true,
      description: 'Product in context: { name: string (required), productId?: string }',
    },
    benefitValue: { type: 'string', description: 'Benefit amount/description (e.g., "立减 ￥800").' },
    requirements: {
      type: 'array',
      description: 'List of pending requirements (for BIND_REQUIRED).',
      items: { type: 'string' },
    },
    nextAction: {
      type: 'object',
      additionalProperties: true,
      description: 'Primary CTA for BIND_REQUIRED: { label: string, action: string }',
    },
    usedAt: { type: 'string', description: 'Date when benefit was used (for ALREADY_USED, YYYY-MM-DD).' },
    validUntil: { type: 'string', description: 'Benefit expiry date (for ELIGIBLE, YYYY-MM-DD).' },
  },

  execute(args) {
    const data: BenefitEligibilityResult = {
      benefitId: args.benefitId as string,
      benefitName: args.benefitName as string,
      outcome: args.outcome as BenefitEligibilityResult['outcome'],
      title: args.title as string,
      description: args.description as string,
      reason: args.reason as string | undefined,
      product: args.product as BenefitEligibilityResult['product'],
      benefitValue: args.benefitValue as string | undefined,
      requirements: args.requirements as string[] | undefined,
      nextAction: args.nextAction as BenefitEligibilityResult['nextAction'],
      usedAt: args.usedAt as string | undefined,
      validUntil: args.validUntil as string | undefined,
    }
    validateBenefitEligibility(data)
    return {
      title: `权益资格 · ${data.benefitName}`,
      data,
      extra: { outcome: data.outcome },
      message: '权益资格结果已展示',
    }
  },

  successText: '权益资格结果已展示。',
  presentCallTitle: '权益资格',
  presentCallRawInput: (args) => `${args.benefitName} · ${args.outcome}`,
})
