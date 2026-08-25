/**
 * Test Notice — Native React renderer.
 *
 * A minimal presentation card used only for conformance validation.
 */

import { createElement, type ReactNode } from 'react'
import type { TestNoticeData } from './types.ts'

const LEVEL_COLORS = {
  info:    { bg: '#eff6ff', border: '#bfdbfe', icon: 'ℹ', color: '#1d4ed8' },
  success: { bg: '#f0fdf4', border: '#bbf7d0', icon: '✓', color: '#15803d' },
  warning: { bg: '#fffbeb', border: '#fde68a', icon: '!', color: '#b45309' },
}

export function TestNoticeView({ data }: { data: TestNoticeData }): ReactNode {
  const cfg = LEVEL_COLORS[data.level ?? 'info']
  return createElement('div', {
    style: {
      border: `1px solid ${cfg.border}`,
      borderRadius: '8px',
      padding: '14px 16px',
      margin: '12px 0',
      background: cfg.bg,
      fontFamily: 'system-ui, -apple-system, sans-serif',
      display: 'flex',
      gap: '10px',
      alignItems: 'flex-start',
    },
  },
    createElement('span', {
      style: { fontSize: '16px', color: cfg.color, flexShrink: 0, lineHeight: '1.4' },
    }, cfg.icon),
    createElement('div', {},
      createElement('div', {
        style: { fontWeight: 600, fontSize: '14px', color: cfg.color, marginBottom: '4px' },
      }, data.title),
      createElement('div', {
        style: { fontSize: '13px', color: '#374151', lineHeight: '1.5' },
      }, data.message),
    ),
  )
}
