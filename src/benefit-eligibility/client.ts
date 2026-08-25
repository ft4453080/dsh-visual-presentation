/**
 * Benefit Eligibility Demo — Client Renderer.
 *
 * BenefitEligibilityView: one component handles all four outcomes.
 * Outcome is a business field — NOT a presentation-layer type variant.
 *
 * Visual language:
 *   ELIGIBLE       → green  (positive business result)
 *   BIND_REQUIRED  → amber  (action needed)
 *   NOT_ELIGIBLE   → gray   (negative business result, NOT a system error)
 *   ALREADY_USED   → steel  (neutral past event)
 */

import { createElement, type ReactNode } from 'react'
import type { BenefitEligibilityResult, BenefitOutcome } from './types.ts'

// ── Outcome display config ─────────────────────────────────────────

const OUTCOME_CONFIG: Record<BenefitOutcome, {
  icon: string
  label: string
  headerBg: string
  headerColor: string
  badgeBg: string
  badgeColor: string
}> = {
  ELIGIBLE: {
    icon: '✓',
    label: '可使用',
    headerBg: '#f0fdf4',
    headerColor: '#15803d',
    badgeBg: '#dcfce7',
    badgeColor: '#15803d',
  },
  BIND_REQUIRED: {
    icon: '!',
    label: '待完成',
    headerBg: '#fffbeb',
    headerColor: '#b45309',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
  },
  NOT_ELIGIBLE: {
    icon: '×',
    label: '不适用',
    headerBg: '#f9fafb',
    headerColor: '#6b7280',
    badgeBg: '#f3f4f6',
    badgeColor: '#6b7280',
  },
  ALREADY_USED: {
    icon: '↩',
    label: '已使用',
    headerBg: '#eff6ff',
    headerColor: '#1d4ed8',
    badgeBg: '#dbeafe',
    badgeColor: '#1d4ed8',
  },
}

// ── Helpers ────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return iso
  return `${parseInt(m[2])}月${parseInt(m[3])}日`
}

// ── OutcomeHeader ──────────────────────────────────────────────────

function OutcomeHeader({ outcome, title }: { outcome: BenefitOutcome; title: string }): ReactNode {
  const cfg = OUTCOME_CONFIG[outcome]
  return createElement('div', {
    style: {
      padding: '14px 16px 12px',
      background: cfg.headerBg,
      borderBottom: '1px solid var(--dsw-alias-border-primary, #e5e7eb)',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '10px',
    },
  },
    createElement('span', {
      style: {
        fontSize: '18px',
        fontWeight: 700,
        color: cfg.headerColor,
        lineHeight: '1.2',
        flexShrink: 0,
        marginTop: '1px',
      },
    }, cfg.icon),
    createElement('div', {},
      createElement('div', {
        style: {
          fontSize: '15px',
          fontWeight: 700,
          color: cfg.headerColor,
          lineHeight: '1.3',
          marginBottom: '4px',
        },
      }, title),
      createElement('span', {
        style: {
          display: 'inline-block',
          fontSize: '11px',
          fontWeight: 600,
          padding: '2px 8px',
          borderRadius: '10px',
          background: cfg.badgeBg,
          color: cfg.badgeColor,
        },
      }, cfg.label),
    ),
  )
}

// ── BenefitMeta ────────────────────────────────────────────────────

function BenefitMeta({ result }: { result: BenefitEligibilityResult }): ReactNode {
  return createElement('div', { style: { marginBottom: '12px' } },
    createElement('div', {
      style: {
        fontSize: '14px',
        fontWeight: 600,
        color: 'var(--dsw-alias-label-primary, #1a1a1a)',
        marginBottom: '2px',
      },
    }, result.benefitName),
    result.product
      ? createElement('div', {
        style: {
          fontSize: '12px',
          color: 'var(--dsw-alias-label-tertiary, #9ca3af)',
        },
      }, result.product.name)
      : null,
  )
}

// ── Description ────────────────────────────────────────────────────

function Description({ text }: { text: string }): ReactNode {
  return createElement('div', {
    style: {
      fontSize: '13px',
      color: 'var(--dsw-alias-label-secondary, #4b5563)',
      lineHeight: '1.55',
      marginBottom: '14px',
    },
  }, text)
}

// ── EligibleBody ───────────────────────────────────────────────────

function EligibleBody({ result }: { result: BenefitEligibilityResult }): ReactNode {
  const items: ReactNode[] = []

  if (result.benefitValue) {
    items.push(createElement('div', {
      key: 'value',
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 12px',
        borderRadius: '8px',
        background: '#f0fdf4',
        border: '1px solid #bbf7d0',
        marginBottom: '8px',
      },
    },
      createElement('span', {
        style: { fontSize: '12px', color: '#15803d', fontWeight: 500 },
      }, '权益金额'),
      createElement('span', {
        style: { fontSize: '16px', fontWeight: 700, color: '#15803d' },
      }, result.benefitValue),
    ))
  }

  if (result.validUntil) {
    items.push(createElement('div', {
      key: 'valid',
      style: {
        fontSize: '12px',
        color: 'var(--dsw-alias-label-tertiary, #9ca3af)',
        marginBottom: '12px',
      },
    }, `有效期至 ${formatDate(result.validUntil)}`))
  }

  return createElement('div', {}, ...items)
}

// ── BindRequiredBody ───────────────────────────────────────────────

function BindRequiredBody({ result }: { result: BenefitEligibilityResult }): ReactNode {
  const items: ReactNode[] = []

  if (result.requirements && result.requirements.length > 0) {
    items.push(createElement('div', {
      key: 'reqs',
      style: { marginBottom: '14px' },
    },
      createElement('div', {
        style: {
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--dsw-alias-label-tertiary, #9ca3af)',
          textTransform: 'uppercase',
          letterSpacing: '0.4px',
          marginBottom: '8px',
        },
      }, '待完成'),
      ...result.requirements.map((req, i) =>
        createElement('div', {
          key: i,
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            color: '#b45309',
            padding: '4px 0',
          },
        },
          createElement('span', {
            style: {
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              border: '2px solid #f59e0b',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontSize: '9px',
              fontWeight: 700,
              color: '#f59e0b',
            },
          }, '○'),
          req,
        ),
      ),
    ))
  }

  if (result.nextAction) {
    items.push(createElement('button', {
      key: 'cta',
      style: {
        display: 'block',
        width: '100%',
        padding: '10px 16px',
        borderRadius: '8px',
        border: 'none',
        background: '#f59e0b',
        color: '#fff',
        fontSize: '13px',
        fontWeight: 600,
        cursor: 'pointer',
        textAlign: 'center',
      },
    }, result.nextAction.label))
  }

  return createElement('div', {}, ...items)
}

// ── NotEligibleBody ────────────────────────────────────────────────

function NotEligibleBody({ result }: { result: BenefitEligibilityResult }): ReactNode {
  if (!result.reason) return null

  // Neutral gray — this is a business outcome, NOT a system error
  return createElement('div', {
    style: {
      padding: '10px 12px',
      borderRadius: '6px',
      background: '#f9fafb',
      border: '1px solid #e5e7eb',
      fontSize: '13px',
      color: '#6b7280',
      lineHeight: '1.5',
    },
  },
    createElement('span', {
      style: { fontWeight: 600, color: '#374151', marginRight: '6px' },
    }, '原因'),
    result.reason,
  )
}

// ── AlreadyUsedBody ────────────────────────────────────────────────

function AlreadyUsedBody({ result }: { result: BenefitEligibilityResult }): ReactNode {
  const items: ReactNode[] = []

  if (result.usedAt) {
    items.push(createElement('div', {
      key: 'used',
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 12px',
        borderRadius: '8px',
        background: '#eff6ff',
        border: '1px solid #bfdbfe',
        marginBottom: '8px',
      },
    },
      createElement('span', {
        style: { fontSize: '12px', color: '#1d4ed8', fontWeight: 500 },
      }, '使用时间'),
      createElement('span', {
        style: { fontSize: '13px', fontWeight: 600, color: '#1d4ed8' },
      }, formatDate(result.usedAt)),
    ))
  }

  items.push(createElement('div', {
    key: 'note',
    style: {
      fontSize: '12px',
      color: 'var(--dsw-alias-label-tertiary, #9ca3af)',
    },
  }, '每个账号限使用一次，当前不可重复使用'))

  return createElement('div', {}, ...items)
}

// ── OutcomeBody dispatch ───────────────────────────────────────────

function OutcomeBody({ result }: { result: BenefitEligibilityResult }): ReactNode {
  switch (result.outcome) {
    case 'ELIGIBLE':      return createElement(EligibleBody, { result })
    case 'BIND_REQUIRED': return createElement(BindRequiredBody, { result })
    case 'NOT_ELIGIBLE':  return createElement(NotEligibleBody, { result })
    case 'ALREADY_USED':  return createElement(AlreadyUsedBody, { result })
    default: return null
  }
}

// ── BenefitEligibilityView ─────────────────────────────────────────

export function BenefitEligibilityView({ result }: { result: BenefitEligibilityResult }): ReactNode {
  if (!result || !result.benefitId) {
    return createElement('div', {
      style: {
        padding: '24px 16px',
        textAlign: 'center',
        color: 'var(--dsw-alias-label-tertiary, #9ca3af)',
        fontSize: '13px',
      },
    }, '权益资格信息暂时无法展示')
  }

  return createElement('div', {
    style: {
      border: '1px solid var(--dsw-alias-border-primary, #e5e7eb)',
      borderRadius: '8px',
      margin: '12px 0',
      overflow: 'hidden',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      background: 'var(--dsw-alias-surface-primary, #ffffff)',
    },
  },
    createElement(OutcomeHeader, { outcome: result.outcome, title: result.title }),
    createElement('div', { style: { padding: '14px 16px 16px' } },
      createElement(BenefitMeta, { result }),
      createElement(Description, { text: result.description }),
      createElement(OutcomeBody, { result }),
    ),
  )
}
