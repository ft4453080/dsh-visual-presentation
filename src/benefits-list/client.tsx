/**
 * Benefits List — Native React renderer.
 *
 * Renders a collection of user benefits as individual cards,
 * with type badges, status indicators, and action buttons.
 */

import { createElement, type ReactNode } from 'react'
import type { BenefitsListData, BenefitItem } from './types.ts'

// ── Style Constants ─────────────────────────────────────────────────

const TYPE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  '服务券': { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8' },
  '商品券': { bg: '#fef3c7', border: '#fcd34d', text: '#92400e' },
  '门店券': { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d' },
}

const DEFAULT_TYPE = { bg: '#f8fafc', border: '#e2e8f0', text: '#475569' }

const STATUS_COLORS: Record<string, { bg: string; dot: string; text: string }> = {
  '可用':  { bg: '#f0fdf4', dot: '#22c55e', text: '#15803d' },
  '不可用': { bg: '#f9fafb', dot: '#9ca3af', text: '#6b7280' },
}

const DEFAULT_STATUS = { bg: '#f9fafb', dot: '#9ca3af', text: '#6b7280' }

const CARD_STYLE: Record<string, string | number> = {
  border: '1px solid var(--dsw-alias-border-primary, #e0e0e0)',
  borderRadius: '10px',
  margin: '10px 0',
  overflow: 'hidden',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  background: 'var(--dsw-alias-surface-primary, #ffffff)',
}

const HEADER_STYLE: Record<string, string | number> = {
  padding: '12px 16px',
  borderBottom: '1px solid var(--dsw-alias-border-primary, #f0f0f0)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
}

const BODY_STYLE: Record<string, string | number> = {
  padding: '14px 16px',
}

const BADGE_STYLE: Record<string, string | number> = {
  fontSize: '11px',
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: '10px',
  display: 'inline-block',
}

// ── Benefit Card ────────────────────────────────────────────────────

function BenefitCard({ benefit }: { benefit: BenefitItem }): ReactNode {
  const typeCfg = TYPE_COLORS[benefit.type] ?? DEFAULT_TYPE
  const statusCfg = STATUS_COLORS[benefit.status] ?? DEFAULT_STATUS

  return createElement('div', { style: CARD_STYLE },
    // Header: name + type badge + status
    createElement('div', { style: HEADER_STYLE },
      createElement('div', {
        style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' as const, flex: 1 },
      },
        createElement('span', {
          style: { fontWeight: 600, fontSize: '14px', color: 'var(--dsw-alias-label-primary, #1a1a1a)' },
        }, benefit.name),
        createElement('span', {
          style: {
            ...BADGE_STYLE,
            background: typeCfg.bg,
            border: `1px solid ${typeCfg.border}`,
            color: typeCfg.text,
          },
        }, benefit.type),
      ),
      createElement('span', {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: '12px',
          fontWeight: 500,
          padding: '3px 10px',
          borderRadius: '10px',
          background: statusCfg.bg,
          color: statusCfg.text,
          whiteSpace: 'nowrap' as const,
        },
      },
        createElement('span', {
          style: {
            display: 'inline-block',
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            background: statusCfg.dot,
          },
        }),
        benefit.status,
      ),
    ),

    // Body: validity, source, suggestion, reason
    createElement('div', { style: BODY_STYLE },
      createElement('div', {
        style: { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' },
      },
        createElement(Row, { label: '有效期', value: benefit.validity }),
        createElement(Row, { label: '来源', value: benefit.source }),
        benefit.suggestion ? createElement(Row, { label: '建议', value: benefit.suggestion }) : null,
        benefit.reason ? createElement('div', {
          style: {
            marginTop: '6px',
            padding: '8px 12px',
            borderRadius: '6px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: '12px',
          },
        }, `原因：${benefit.reason}`) : null,
      ),

      // Action buttons
      benefit.actions && benefit.actions.length > 0
        ? createElement('div', {
          style: {
            display: 'flex',
            gap: '8px',
            marginTop: '12px',
            flexWrap: 'wrap' as const,
          },
        },
          ...benefit.actions.map((a, i) => createElement('span', {
            key: i,
            style: {
              display: 'inline-block',
              padding: '6px 14px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'default',
              background: benefit.available ? 'var(--dsw-alias-label-primary, #1a1a1a)' : '#e5e7eb',
              color: benefit.available ? '#ffffff' : '#9ca3af',
              userSelect: 'none' as const,
            },
          }, a.text)),
        )
        : null,
    ),
  )
}

function Row({ label, value }: { label: string; value: string }): ReactNode {
  return createElement('div', {
    style: { display: 'flex', gap: '8px', lineHeight: '1.5' },
  },
    createElement('span', {
      style: { color: 'var(--dsw-alias-label-caption, #999)', minWidth: '48px', flexShrink: 0 },
    }, label),
    createElement('span', {
      style: { color: 'var(--dsw-alias-label-secondary, #555)' },
    }, value),
  )
}

// ── Main View ───────────────────────────────────────────────────────

export function BenefitsListView({ data }: { data: BenefitsListData }): ReactNode {
  const { benefits, totalCount } = data

  if (benefits.length === 0) {
    return createElement('div', {
      style: {
        ...CARD_STYLE,
        padding: '24px 16px',
        textAlign: 'center',
        color: 'var(--dsw-alias-label-caption, #999)',
        fontSize: '13px',
      },
    }, '暂无可用权益')
  }

  return createElement('div', {},
    // Summary header
    createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        marginBottom: '6px',
        fontSize: '13px',
        color: 'var(--dsw-alias-label-secondary, #666)',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      },
    },
      createElement('span', { style: { fontWeight: 600 } }, `共 ${totalCount} 项权益`),
      createElement('span', { style: { color: 'var(--dsw-alias-label-caption, #999)' } },
        `（可用 ${benefits.filter(b => b.available).length} 项）`,
      ),
    ),
    // Benefit cards
    ...benefits.map((benefit, i) => createElement(BenefitCard, { key: i, benefit })),
  )
}