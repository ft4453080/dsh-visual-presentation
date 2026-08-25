/**
 * Visual Block MVP v0.1 — Client components.
 *
 * Exports:
 * - visualBlockDefinition — ConversationNodeDefinition for 'visual-view/block'
 * - VisualBlockView — React component for the keyed renderer
 * - SummaryBlock, ComparisonBlock, TimelineBlock — internal block renderers
 */

import { createElement, type ReactNode } from 'react'
import type { ConversationNodeDefinition } from '@deepseek-ai/dsh-client-runtime/client'
import type { ChatNodeViewProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '../../types.ts'
import type { VisualBlockChatData } from '../../types.ts'
import type { VisualBlockType, SummaryData, ComparisonData, TimelineData, SummaryItemStatus, TimelineItemStatus } from './types.ts'
import { getPresentationRenderer } from '../presentation-core/client-registry.ts'

// ── State ──────────────────────────────────────────────────────────

interface VisualBlockState {
  readonly blockId: string
  readonly type: VisualBlockType
  readonly title: string
  readonly data: unknown
  readonly createdAt: string
}

// ── Shared Styles ─────────────────────────────────────────────────

const CARD: Record<string, string | number> = {
  border: '1px solid var(--dsw-alias-border-primary, #e0e0e0)',
  borderRadius: '8px',
  margin: '12px 0',
  overflow: 'hidden',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  background: 'var(--dsw-alias-surface-primary, #ffffff)',
}

const CARD_HEADER: Record<string, string | number> = {
  padding: '10px 16px',
  borderBottom: '1px solid var(--dsw-alias-border-primary, #e0e0e0)',
  background: 'var(--dsw-alias-surface-secondary, #f8f9fa)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
}

const CARD_TITLE: Record<string, string | number> = {
  fontWeight: 600,
  fontSize: '14px',
  color: 'var(--dsw-alias-label-primary, #1a1a1a)',
}

const CARD_BODY: Record<string, string | number> = {
  padding: '16px',
}

const TYPE_BADGE: Record<string, string | number> = {
  fontSize: '10px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  padding: '2px 8px',
  borderRadius: '10px',
  background: 'var(--dsw-alias-label-secondary, #e8e8e8)',
  color: 'var(--dsw-alias-label-tertiary, #666)',
}

const FALLBACK_BODY: Record<string, string | number> = {
  padding: '24px 16px',
  textAlign: 'center',
  color: 'var(--dsw-alias-label-tertiary, #666)',
  fontSize: '13px',
}

// ── Status helpers ─────────────────────────────────────────────────

const STATUS_COLORS: Record<string, { bg: string; dot: string }> = {
  done: { bg: '#e6f7e6', dot: '#22c55e' },
  doing: { bg: '#e6f0ff', dot: '#3b82f6' },
  warning: { bg: '#fff7e6', dot: '#f59e0b' },
  todo: { bg: '#f5f5f5', dot: '#9ca3af' },
}

const STATUS_LABELS: Record<string, string> = {
  done: '已完成',
  doing: '进行中',
  warning: '风险',
  todo: '待开始',
}

function statusDot(status: string): ReactNode {
  const c = STATUS_COLORS[status] ?? STATUS_COLORS.todo
  return createElement('span', {
    style: {
      display: 'inline-block',
      width: '8px',
      height: '8px',
      borderRadius: '50%',
      background: c.dot,
      marginRight: '6px',
      flexShrink: 0,
    },
  })
}

function statusBadge(status: string): ReactNode {
  const c = STATUS_COLORS[status] ?? STATUS_COLORS.todo
  return createElement('span', {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      fontSize: '11px',
      fontWeight: 500,
      padding: '2px 8px',
      borderRadius: '10px',
      background: c.bg,
      color: c.dot,
    },
  }, statusDot(status), STATUS_LABELS[status] ?? status)
}

// ── Trend icon ─────────────────────────────────────────────────────

function trendIcon(trend: string): ReactNode {
  if (trend === 'up') return createElement('span', { style: { color: '#22c55e', fontSize: '12px', marginLeft: '4px' } }, '↑')
  if (trend === 'down') return createElement('span', { style: { color: '#ef4444', fontSize: '12px', marginLeft: '4px' } }, '↓')
  return createElement('span', { style: { color: '#9ca3af', fontSize: '12px', marginLeft: '4px' } }, '→')
}

// ── SummaryBlock ───────────────────────────────────────────────────

function SummaryBlock(props: { data: SummaryData }): ReactNode {
  const { data } = props

  const children: ReactNode[] = []

  // Metrics row
  if (data.metrics && data.metrics.length > 0) {
    children.push(createElement(
      'div',
      {
        key: 'metrics',
        style: {
          display: 'flex',
          gap: '12px',
          marginBottom: '16px',
          flexWrap: 'wrap' as const,
        },
      },
      ...data.metrics.map((m, i) => createElement(
        'div',
        {
          key: i,
          style: {
            flex: '1 1 100px',
            minWidth: '90px',
            padding: '12px',
            borderRadius: '6px',
            background: 'var(--dsw-alias-surface-secondary, #f8f9fa)',
            textAlign: 'center' as const,
          },
        },
        createElement('div', {
          style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary, #888)', marginBottom: '4px' },
        }, m.label),
        createElement('div', {
          style: { fontSize: '22px', fontWeight: 700, color: 'var(--dsw-alias-label-primary, #1a1a1a)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
        }, String(m.value), m.trend ? trendIcon(m.trend) : null),
      )),
    ))
  }

  // Progress bar
  if (data.progress) {
    const pct = Math.max(0, Math.min(100, data.progress.value))
    children.push(createElement(
      'div',
      { key: 'progress', style: { marginBottom: '16px' } },
      createElement('div', {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '6px',
          fontSize: '12px',
          color: 'var(--dsw-alias-label-secondary, #555)',
        },
      },
        createElement('span', {}, data.progress.label),
        createElement('span', { style: { fontWeight: 600 } }, `${pct}%`),
      ),
      createElement('div', {
        style: {
          height: '8px',
          borderRadius: '4px',
          background: 'var(--dsw-alias-surface-secondary, #e5e7eb)',
          overflow: 'hidden',
        },
      },
        createElement('div', {
          style: {
            height: '100%',
            width: `${pct}%`,
            borderRadius: '4px',
            background: `linear-gradient(90deg, #3b82f6, #22c55e)`,
            transition: 'width 0.3s ease',
          },
        }),
      ),
    ))
  }

  // Status items
  if (data.items && data.items.length > 0) {
    children.push(createElement(
      'div',
      { key: 'items', style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      ...data.items.map((item: { text: string; status: SummaryItemStatus }, i: number) => createElement(
        'div',
        {
          key: i,
          style: {
            display: 'flex',
            alignItems: 'center',
            fontSize: '13px',
            color: 'var(--dsw-alias-label-primary, #333)',
            padding: '4px 0',
          },
        },
        statusBadge(item.status),
        createElement('span', { style: { marginLeft: '8px' } }, item.text),
      )),
    ))
  }

  return createElement('div', {}, ...children)
}

// ── ComparisonBlock ────────────────────────────────────────────────

function ComparisonBlock(props: { data: ComparisonData }): ReactNode {
  const { data } = props
  const cols = data.columns
  const n = cols.length

  return createElement(
    'div',
    {
      style: {
        overflowX: 'auto' as const,
        WebkitOverflowScrolling: 'touch' as const,
      },
    },
    createElement(
      'table',
      {
        style: {
          width: '100%',
          minWidth: `${n * 140}px`,
          borderCollapse: 'collapse' as const,
          fontSize: '13px',
        },
      },
      createElement(
        'thead',
        {},
        createElement(
          'tr',
          {},
          createElement('th', { style: { width: '80px' } }, ''),
          ...cols.map((col, i) => createElement(
            'th',
            {
              key: i,
              style: {
                padding: '10px 12px',
                fontWeight: 600,
                textAlign: 'center' as const,
                color: 'var(--dsw-alias-label-primary, #1a1a1a)',
                background: 'var(--dsw-alias-surface-secondary, #f8f9fa)',
                borderBottom: '2px solid var(--dsw-alias-border-primary, #e0e0e0)',
              },
            },
            col.name,
          )),
        ),
      ),
      createElement(
        'tbody',
        {},
        // Transpose: rows are the union of all column item labels
        ...(() => {
          const allLabels: string[] = []
          const seen = new Set<string>()
          for (const col of cols) {
            for (const item of col.items) {
              if (!seen.has(item.label)) {
                seen.add(item.label)
                allLabels.push(item.label)
              }
            }
          }
          return allLabels.map((label, ri) => createElement(
            'tr',
            {
              key: ri,
              style: {
                borderBottom: '1px solid var(--dsw-alias-border-primary, #f0f0f0)',
              },
            },
            createElement('td', {
              style: {
                padding: '8px 12px',
                fontWeight: 500,
                color: 'var(--dsw-alias-label-secondary, #555)',
                fontSize: '12px',
                whiteSpace: 'nowrap' as const,
              },
            }, label),
            ...cols.map((col, ci) => {
              const item = col.items.find(it => it.label === label)
              return createElement('td', {
                key: ci,
                style: {
                  padding: '8px 12px',
                  textAlign: 'center' as const,
                  color: 'var(--dsw-alias-label-primary, #1a1a1a)',
                  fontWeight: item ? 500 : 400,
                  background: ri % 2 === 0 ? 'transparent' : 'var(--dsw-alias-surface-secondary, #fafafa)',
                },
              }, item ? item.value : '—')
            }),
          ))
        })(),
      ),
    ),
  )
}

// ── TimelineBlock ──────────────────────────────────────────────────

function TimelineBlock(props: { data: TimelineData }): ReactNode {
  const { data } = props
  const items = data.items

  return createElement(
    'div',
    {
      style: {
        position: 'relative',
        paddingLeft: '24px',
      },
    },
    // Vertical line
    createElement('div', {
      style: {
        position: 'absolute',
        left: '7px',
        top: '8px',
        bottom: '8px',
        width: '2px',
        background: 'var(--dsw-alias-border-primary, #e0e0e0)',
      },
    }),
    ...items.map((item: { title: string; description?: string; time?: string; status: TimelineItemStatus }, i: number) => {
      const c = STATUS_COLORS[item.status] ?? STATUS_COLORS.todo
      const isLast = i === items.length - 1
      return createElement(
        'div',
        {
          key: i,
          style: {
            position: 'relative',
            paddingBottom: isLast ? '0' : '16px',
          },
        },
        // Dot
        createElement('div', {
          style: {
            position: 'absolute',
            left: '-21px',
            top: '4px',
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            background: c.dot,
            border: '2px solid var(--dsw-alias-surface-primary, #fff)',
            boxShadow: `0 0 0 2px ${c.dot}33`,
            zIndex: 1,
          },
        }),
        // Content
        createElement('div', {
          style: {
            display: 'flex',
            flexDirection: 'column' as const,
            gap: '2px',
          },
        },
          createElement('div', {
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap' as const,
            },
          },
            createElement('span', {
              style: {
                fontWeight: 600,
                fontSize: '14px',
                color: 'var(--dsw-alias-label-primary, #1a1a1a)',
              },
            }, item.title),
            statusBadge(item.status),
            item.time
              ? createElement('span', {
                style: {
                  fontSize: '11px',
                  color: 'var(--dsw-alias-label-caption, #999)',
                  marginLeft: 'auto',
                },
              }, item.time)
              : null,
          ),
          item.description
            ? createElement('div', {
              style: {
                fontSize: '12px',
                color: 'var(--dsw-alias-label-secondary, #666)',
                lineHeight: '1.5',
              },
            }, item.description)
            : null,
        ),
      )
    }),
  )
}

// ── VisualBlockRenderer ────────────────────────────────────────────

interface VisualBlockViewProps {
  readonly node: ChatNodeViewProps<'visual-block'>['node']
}

function VisualBlockViewInner({ node }: VisualBlockViewProps): ReactNode {
  const { title, type, data } = node.data

  // Extension registry path: business presentations render themselves fully
  const extensionRenderer = getPresentationRenderer(type)
  if (extensionRenderer) {
    try {
      return extensionRenderer(data)
    } catch {
      return createElement('div', { style: FALLBACK_BODY },
        createElement('p', { style: { margin: 0 } }, '视觉内容暂时无法展示'),
        createElement('p', { style: { margin: '4px 0 0', fontSize: '11px', color: '#999' } }, '渲染异常'),
      )
    }
  }

  // Built-in types (summary / comparison / timeline)
  const TYPE_LABELS: Record<string, string> = { summary: '概览', comparison: '对比', timeline: '时间线' }
  const header = createElement(
    'div',
    { style: CARD_HEADER },
    createElement('span', { style: CARD_TITLE }, title),
    createElement('span', { style: TYPE_BADGE }, TYPE_LABELS[type] ?? type),
  )

  let body: ReactNode
  try {
    switch (type) {
      case 'summary':
        body = createElement(SummaryBlock, { data: data as SummaryData })
        break
      case 'comparison':
        body = createElement(ComparisonBlock, { data: data as ComparisonData })
        break
      case 'timeline':
        body = createElement(TimelineBlock, { data: data as TimelineData })
        break
      default:
        body = createElement('div', { style: FALLBACK_BODY },
          createElement('p', { style: { margin: 0 } }, '视觉内容暂时无法展示'),
          createElement('p', { style: { margin: '4px 0 0', fontSize: '11px', color: '#999' } }, `未知的块类型: ${type}`),
        )
    }
  } catch {
    body = createElement('div', { style: FALLBACK_BODY },
      createElement('p', { style: { margin: 0 } }, '视觉内容暂时无法展示'),
      createElement('p', { style: { margin: '4px 0 0', fontSize: '11px', color: '#999' } }, '渲染异常'),
    )
  }

  return createElement(
    'div',
    { style: CARD },
    header,
    createElement('div', { style: CARD_BODY }, body),
  )
}

function VisualBlockView(props: ChatNodeViewProps<'visual-block'>): ReactNode {
  return createElement(VisualBlockViewInner, { node: props.node })
}

// ── Definition ─────────────────────────────────────────────────────

export const visualBlockDefinition: ConversationNodeDefinition<VisualBlockState> = {
  kind: 'visual-block',
  target: 'chat',

  match: (event) => {
    if (event.type === 'visual-view/block') {
      return { id: String(event.data.blockId), role: 'start' }
    }
    return null
  },

  start: (_context, match) => {
    if (match.event.type !== 'visual-view/block') {
      throw new Error('visual-block start requires visual-view/block')
    }
    const data = match.event.data
    return {
      blockId: String(data.blockId),
      type: data.type,
      title: data.title,
      data: data.data,
      createdAt: data.createdAt,
    }
  },

  update: (context, _match) => context.state,

  buildViewNode: (context) => {
    if (context.state === undefined) return null
    const state = context.state
    const chatData: VisualBlockChatData = {
      blockId: state.blockId,
      type: state.type,
      title: state.title,
      data: state.data,
      createdAt: state.createdAt,
    }
    return {
      key: context.key,
      kind: 'visual-block',
      id: context.id,
      target: 'chat',
      anchorSeq: context.start?.event.seq ?? context.matches[0]?.event.seq ?? 0,
      location: context.start?.location ?? context.matches[0]?.location ?? { kind: 'unresolved' },
      visibility: 'visible',
      data: chatData,
    }
  },
}

// ── Exports ────────────────────────────────────────────────────────

export { VisualBlockView }