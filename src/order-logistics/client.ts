/**
 * Order Logistics Demo — Client Renderer.
 *
 * Native React OrderLogisticsBlock:
 *   StatusHeader + MetaInfo + LogisticsTimeline
 */

import { createElement, type ReactNode } from 'react'
import type { OrderLogisticsResult, OrderStatus, LogisticsEvent, LogisticsEventStatus } from './types.ts'

// ── Status display config ──────────────────────────────────────────

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; bg: string }> = {
  CREATED:          { label: '已提交',   color: '#6b7280', bg: '#f3f4f6' },
  PROCESSING:       { label: '处理中',   color: '#8b5cf6', bg: '#f5f3ff' },
  SHIPPED:          { label: '已发货',   color: '#0ea5e9', bg: '#f0f9ff' },
  IN_TRANSIT:       { label: '运输中',   color: '#f59e0b', bg: '#fffbeb' },
  OUT_FOR_DELIVERY: { label: '派送中',   color: '#3b82f6', bg: '#eff6ff' },
  DELIVERED:        { label: '已签收',   color: '#22c55e', bg: '#f0fdf4' },
  EXCEPTION:        { label: '配送异常', color: '#ef4444', bg: '#fef2f2' },
}

// Timeline node visual config per event status
const NODE_CONFIG: Record<LogisticsEventStatus, {
  dotBg: string
  dotBorder: string
  dotSize: number
  ring?: string
}> = {
  done:    { dotBg: '#22c55e', dotBorder: '#22c55e', dotSize: 10 },
  current: { dotBg: '#3b82f6', dotBorder: '#3b82f6', dotSize: 12, ring: '#3b82f633' },
  pending: { dotBg: '#fff',    dotBorder: '#d1d5db', dotSize: 10 },
  warning: { dotBg: '#f59e0b', dotBorder: '#f59e0b', dotSize: 10, ring: '#f59e0b33' },
}

// ── Helpers ────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  // "2026-08-25" → "8月25日"
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return iso
  return `${parseInt(m[2])}月${parseInt(m[3])}日`
}

function formatTime(isoDateTime: string): string {
  // "2026-08-21 10:32" → "8/21 10:32"
  const m = isoDateTime.match(/^\d{4}-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/)
  if (!m) return isoDateTime
  return `${parseInt(m[1])}/${parseInt(m[2])} ${m[3]}`
}

// ── StatusBadge ────────────────────────────────────────────────────

function StatusBadge({ status }: { status: OrderStatus }): ReactNode {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.CREATED
  return createElement('span', {
    style: {
      display: 'inline-block',
      fontSize: '12px',
      fontWeight: 600,
      color: cfg.color,
      background: cfg.bg,
      padding: '3px 10px',
      borderRadius: '12px',
      border: `1px solid ${cfg.color}33`,
    },
  }, cfg.label)
}

// ── StatusHeader ───────────────────────────────────────────────────

function StatusHeader({ status, productName }: { status: OrderStatus; productName: string }): ReactNode {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.CREATED
  return createElement('div', {
    style: {
      padding: '14px 16px 12px',
      borderBottom: '1px solid var(--dsw-alias-border-primary, #e0e0e0)',
      background: cfg.bg,
    },
  },
    createElement('div', {
      style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' },
    },
      createElement(StatusBadge, { status }),
    ),
    createElement('div', {
      style: {
        fontSize: '16px',
        fontWeight: 700,
        color: 'var(--dsw-alias-label-primary, #1a1a1a)',
        lineHeight: '22px',
      },
    }, productName),
  )
}

// ── MetaRow ────────────────────────────────────────────────────────

function MetaItem({ label, value, accent }: { label: string; value: string; accent?: boolean }): ReactNode {
  return createElement('div', {
    style: { display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '6px' },
  },
    createElement('span', {
      style: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary, #999)', minWidth: '52px', flexShrink: 0 },
    }, label),
    createElement('span', {
      style: {
        fontSize: '13px',
        fontWeight: accent ? 600 : 400,
        color: accent
          ? 'var(--dsw-alias-label-primary, #1a1a1a)'
          : 'var(--dsw-alias-label-secondary, #555)',
      },
    }, value),
  )
}

function MetaInfo({ result }: { result: OrderLogisticsResult }): ReactNode {
  const items: ReactNode[] = [
    createElement(MetaItem, { key: 'id', label: '订单号', value: result.orderId }),
  ]

  if (result.currentLocation) {
    items.push(createElement(MetaItem, { key: 'loc', label: '当前位置', value: result.currentLocation, accent: true }))
  }

  if (result.estimatedArrival) {
    const dateStr = formatDate(result.estimatedArrival)
    const label = result.status === 'DELIVERED' ? '实际到达' : '预计送达'
    items.push(createElement(MetaItem, { key: 'eta', label, value: dateStr, accent: true }))
  }

  if (result.exceptionReason) {
    items.push(createElement('div', {
      key: 'exc',
      style: {
        marginTop: '8px',
        padding: '8px 10px',
        borderRadius: '6px',
        background: '#fef2f2',
        border: '1px solid #fca5a5',
        fontSize: '12px',
        color: '#dc2626',
        lineHeight: '1.5',
      },
    },
      createElement('span', { style: { fontWeight: 600, marginRight: '4px' } }, '⚠ 异常原因：'),
      result.exceptionReason,
    ))
  }

  return createElement('div', { style: { marginBottom: '14px' } }, ...items)
}

// ── Timeline ───────────────────────────────────────────────────────

function TimelineNode({ event, isLast }: { event: LogisticsEvent; isLast: boolean }): ReactNode {
  const cfg = NODE_CONFIG[event.status] ?? NODE_CONFIG.pending
  const isCurrent = event.status === 'current'
  const isWarning = event.status === 'warning'
  const isDone = event.status === 'done'

  const dotStyle: Record<string, string | number> = {
    position: 'absolute',
    left: '-20px',
    top: '4px',
    width: `${cfg.dotSize}px`,
    height: `${cfg.dotSize}px`,
    borderRadius: '50%',
    background: cfg.dotBg,
    border: `2px solid ${cfg.dotBorder}`,
    zIndex: 1,
    flexShrink: 0,
  }
  if (cfg.ring) {
    Object.assign(dotStyle, { boxShadow: `0 0 0 3px ${cfg.ring}` })
  }

  const titleColor = isCurrent
    ? '#3b82f6'
    : isWarning
      ? '#d97706'
      : isDone
        ? 'var(--dsw-alias-label-primary, #1a1a1a)'
        : 'var(--dsw-alias-label-tertiary, #999)'

  return createElement('div', {
    style: {
      position: 'relative',
      paddingBottom: isLast ? '0' : '18px',
      paddingLeft: '0',
    },
  },
    createElement('div', { style: dotStyle }),
    createElement('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '2px' },
    },
      // Title row with time
      createElement('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap' as const,
          gap: '4px',
        },
      },
        createElement('span', {
          style: {
            fontSize: isCurrent ? '14px' : '13px',
            fontWeight: isCurrent || isWarning ? 600 : isDone ? 500 : 400,
            color: titleColor,
          },
        }, event.title),
        event.time
          ? createElement('span', {
            style: {
              fontSize: '11px',
              color: 'var(--dsw-alias-label-caption, #aaa)',
              fontFamily: 'monospace',
            },
          }, formatTime(event.time))
          : null,
      ),
      // Location
      event.location && (isCurrent || isDone)
        ? createElement('span', {
          style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary, #999)' },
        }, event.location)
        : null,
      // Description
      event.description
        ? createElement('span', {
          style: {
            fontSize: '12px',
            color: isWarning
              ? '#d97706'
              : 'var(--dsw-alias-label-secondary, #666)',
            lineHeight: '1.5',
            marginTop: '1px',
          },
        }, event.description)
        : null,
    ),
  )
}

function LogisticsTimeline({ logistics }: { logistics: LogisticsEvent[] }): ReactNode {
  return createElement('div', {},
    createElement('div', {
      style: {
        fontSize: '12px',
        fontWeight: 600,
        color: 'var(--dsw-alias-label-tertiary, #999)',
        textTransform: 'uppercase',
        letterSpacing: '0.5px',
        marginBottom: '12px',
      },
    }, '物流轨迹'),
    createElement('div', {
      style: {
        position: 'relative',
        paddingLeft: '28px',
      },
    },
      // Vertical connecting line
      createElement('div', {
        style: {
          position: 'absolute',
          left: '7px',
          top: '8px',
          bottom: '8px',
          width: '2px',
          background: 'var(--dsw-alias-border-primary, #e5e7eb)',
          zIndex: 0,
        },
      }),
      ...logistics.map((event, i) =>
        createElement(TimelineNode, {
          key: i,
          event,
          isLast: i === logistics.length - 1,
        }),
      ),
    ),
  )
}

// ── OrderLogisticsView ─────────────────────────────────────────────

export function OrderLogisticsView({ result }: { result: OrderLogisticsResult }): ReactNode {
  if (!result || !result.orderId) {
    return createElement('div', {
      style: {
        padding: '24px 16px',
        textAlign: 'center',
        color: 'var(--dsw-alias-label-tertiary, #999)',
        fontSize: '13px',
      },
    }, '物流信息暂时无法展示')
  }

  return createElement('div', {
    style: {
      border: '1px solid var(--dsw-alias-border-primary, #e0e0e0)',
      borderRadius: '8px',
      margin: '12px 0',
      overflow: 'hidden',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      background: 'var(--dsw-alias-surface-primary, #ffffff)',
    },
  },
    createElement(StatusHeader, { status: result.status, productName: result.product.name }),
    createElement('div', { style: { padding: '14px 16px 16px' } },
      createElement(MetaInfo, { result }),
      createElement(LogisticsTimeline, { logistics: result.logistics }),
    ),
  )
}
