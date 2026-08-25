/**
 * Visual Presentation Plugin — Client entry point.
 *
 * Registers:
 * 1. ConversationNodeDefinition for 'html-view/page' events (HTML View)
 * 2. Keyed renderer behind conversation.chat.node for kind='html-page'
 * 3. ConversationNodeDefinition for 'visual-view/block' events (Native)
 * 4. Keyed renderer behind conversation.chat.node for kind='visual-block'
 * 5. Side-effect imports for all Presentation Extensions (renderer registry)
 */

import { createElement, useEffect, useState, type ReactNode } from 'react'
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { ConversationNodeDefinition } from '@deepseek-ai/dsh-client-runtime/client'
import type { ChatNodeViewProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
// Side-effect: pull in the SessionEventMap merge from types.ts
import type {} from '../types.ts'
import type { HtmlPageChatData, VisualBlockChatData } from '../types.ts'
import type { VisualBlockType, SummaryData, ComparisonData, TimelineData, SummaryItemStatus, TimelineItemStatus } from './visual-block/types.ts'
import { visualBlockDefinition, VisualBlockView } from './visual-block/client.ts'

// Register presentation extensions — side-effect imports that populate the renderer registry
import './product-recommendation/extension.ts'
import './order-logistics/extension.ts'
import './benefit-eligibility/extension.ts'
import './test-notice/extension.ts'
import './benefits-list/extension.ts'

// ── State ──────────────────────────────────────────────────────────

interface HtmlPageState {
  readonly pageId: string
  readonly title: string
  readonly byteSize: number
  readonly createdAt: string
}

// ── URL Construction ───────────────────────────────────────────────

/** Build the URL for fetching an HTML page from the harness web server. */
export function pageUrl(pageId: string): string {
  return `/html-pages/${pageId}.html`
}

// ── Definition ─────────────────────────────────────────────────────

/** Conversation Node Definition for html-view/page events. */
export const htmlPageDefinition: ConversationNodeDefinition<HtmlPageState> = {
  kind: 'html-page',
  target: 'chat',

  match: (event) => {
    if (event.type === 'html-view/page') {
      return { id: String(event.data.pageId), role: 'start' }
    }
    return null
  },

  start: (_context, match) => {
    if (match.event.type !== 'html-view/page') {
      throw new Error('html-page start requires html-view/page')
    }
    const data = match.event.data
    return {
      pageId: String(data.pageId),
      title: data.title,
      byteSize: data.byteSize,
      createdAt: data.createdAt,
    }
  },

  update: (context, _match) => context.state,

  buildViewNode: (context) => {
    if (context.state === undefined) return null
    const state = context.state
    const data: HtmlPageChatData = {
      pageId: state.pageId,
      title: state.title,
      url: pageUrl(state.pageId),
      byteSize: state.byteSize,
      createdAt: state.createdAt,
    }
    return {
      key: context.key,
      kind: 'html-page',
      id: context.id,
      target: 'chat',
      anchorSeq: context.start?.event.seq ?? context.matches[0]?.event.seq ?? 0,
      location: context.start?.location ?? context.matches[0]?.location ?? { kind: 'unresolved' },
      visibility: 'visible',
      data,
    }
  },
}

// ── Renderer ───────────────────────────────────────────────────────

interface HtmlPageViewProps {
  readonly node: ChatNodeViewProps<'html-page'>['node']
}

/** Preflight the page URL with HEAD; render an error state when unavailable. */
function usePageAvailable(url: string): 'checking' | 'available' | 'missing' {
  const [state, setState] = useState<'checking' | 'available' | 'missing'>('checking')
  useEffect(() => {
    let cancelled = false
    setState('checking')
    fetch(url, { method: 'HEAD' })
      .then(response => {
        if (cancelled) return
        setState(response.ok ? 'available' : 'missing')
      })
      .catch(() => {
        if (!cancelled) setState('missing')
      })
    return () => { cancelled = true }
  }, [url])
  return state
}

function HtmlPageViewInner({ node }: HtmlPageViewProps) {
  const { title, url, byteSize } = node.data
  const availability = usePageAvailable(url)

  const header = createElement(
    'div',
    {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 16px',
        backgroundColor: '#f5f5f5',
        borderBottom: '1px solid #e0e0e0',
        fontSize: '13px',
        fontFamily: 'system-ui, sans-serif',
      },
    },
    createElement(
      'span',
      { style: { fontWeight: 600, color: '#333' } },
      title,
    ),
    createElement(
      'span',
      { style: { color: '#999', fontSize: '11px' } },
      `${(byteSize / 1024).toFixed(1)} KB`,
    ),
  )

  if (availability === 'checking') {
    return createElement('div', {
      style: {
        border: '1px solid #e0e0e0',
        borderRadius: '8px',
        margin: '12px 0',
        backgroundColor: '#fafafa',
      },
    }, header)
  }

  if (availability === 'missing') {
    return createElement(
      'div',
      {
        style: {
          border: '1px solid #e0e0e0',
          borderRadius: '8px',
          margin: '12px 0',
          backgroundColor: '#fafafa',
          padding: '32px 16px',
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          color: '#666',
        },
      },
      header,
      createElement('p', { style: { margin: '24px 0 8px', fontSize: '14px' } }, 'HTML 页面加载失败'),
      createElement('p', { style: { margin: 0, fontSize: '12px', color: '#999' } }, '页面资源不存在或读取失败'),
    )
  }

  return createElement(
    'div',
    {
      style: {
        border: '1px solid #e0e0e0',
        borderRadius: '8px',
        overflow: 'hidden',
        margin: '12px 0',
        backgroundColor: '#fafafa',
      },
    },
    header,
    // iframe body — sandbox="" blocks scripts entirely
    createElement('iframe', {
      src: url,
      sandbox: '',
      style: {
        width: '100%',
        height: '520px',
        border: 'none',
        display: 'block',
      },
      title,
    }),
  )
}

function HtmlPageView(props: ChatNodeViewProps<'html-page'>) {
  return createElement(HtmlPageViewInner, { node: props.node })
}

// ── Plugin ─────────────────────────────────────────────────────────

export const inject = ['conversationEvents', 'slots']

export function apply(ctx: ClientContext): void {
  // HTML page
  ctx.conversationEvents.register(htmlPageDefinition)
  ctx.slots.inject('conversation.chat.node', () =>
    ctx.slots.register(
      { name: 'conversation.chat.node', key: 'html-page' },
      HtmlPageView,
    ),
  )

  // Visual block
  ctx.conversationEvents.register(visualBlockDefinition)
  ctx.slots.inject('conversation.chat.node', () =>
    ctx.slots.register(
      { name: 'conversation.chat.node', key: 'visual-block' },
      VisualBlockView,
    ),
  )
}