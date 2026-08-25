/**
 * Visual Block MVP v0.1 — Data models and validation.
 *
 * Three block types: summary, comparison, timeline.
 * All model data is validated and rendered as React text/content props
 * (no innerHTML, no eval, no arbitrary HTML).
 */

import type { Branded } from '@deepseek-ai/dsh-brand'
import { isString, isObject, isArray } from '../utils/type-guards.ts'

// ── Block Identity ─────────────────────────────────────────────────

/** Stable identity for one visual block. */
export type VisualBlockId = Branded<'VisualBlockId'>

/** Presentation type — open string so extensions register without modifying Core. */
export type VisualBlockType = string

// ── Summary ────────────────────────────────────────────────────────

export interface SummaryMetric {
  label: string
  value: string | number
  /** Optional trend indicator. */
  trend?: 'up' | 'down' | 'flat'
}

export interface SummaryProgress {
  label: string
  /** 0–100. */
  value: number
}

export type SummaryItemStatus = 'done' | 'doing' | 'warning' | 'todo'

export interface SummaryItem {
  text: string
  status: SummaryItemStatus
}

export interface SummaryData {
  title: string
  metrics?: SummaryMetric[]
  progress?: SummaryProgress
  items?: SummaryItem[]
}

// ── Comparison ─────────────────────────────────────────────────────

export interface ComparisonColumnItem {
  label: string
  value: string
}

export interface ComparisonColumn {
  name: string
  items: ComparisonColumnItem[]
}

export interface ComparisonData {
  title: string
  columns: ComparisonColumn[]
}

// ── Timeline ───────────────────────────────────────────────────────

export type TimelineItemStatus = 'done' | 'doing' | 'todo' | 'warning'

export interface TimelineItem {
  title: string
  description?: string
  time?: string
  status: TimelineItemStatus
}

export interface TimelineData {
  title: string
  items: TimelineItem[]
}

// ── Unified Visual Block ───────────────────────────────────────────

export interface VisualBlock {
  blockId: VisualBlockId
  type: VisualBlockType
  title: string
  data: SummaryData | ComparisonData | TimelineData
  createdAt: string
}

/** Payload for the visual-view/block event. */
export interface VisualBlockEventData {
  readonly blockId: VisualBlockId
  readonly type: VisualBlockType
  readonly title: string
  readonly data: SummaryData | ComparisonData | TimelineData
  readonly createdAt: string
}

// ── Validation ─────────────────────────────────────────────────────

const VALID_STATUSES = new Set(['done', 'doing', 'warning', 'todo'])

function isOptionalString(v: unknown): v is string | undefined {
  return v === undefined || typeof v === 'string'
}

function isOptionalNumber(v: unknown): v is number | undefined {
  return v === undefined || typeof v === 'number'
}

export function validateSummary(data: unknown): SummaryData {
  if (!isObject(data)) throw new Error('summary data must be an object')
  if (!isString(data.title)) throw new Error('summary.title is required and must be a string')

  if (data.metrics !== undefined) {
    if (!isArray(data.metrics)) throw new Error('summary.metrics must be an array')
    for (const m of data.metrics) {
      if (!isObject(m)) throw new Error('summary.metrics items must be objects')
      if (!isString(m.label)) throw new Error('summary.metrics[].label is required and must be a string')
      if (typeof m.value !== 'string' && typeof m.value !== 'number') throw new Error('summary.metrics[].value must be a string or number')
      if (m.trend !== undefined && !['up', 'down', 'flat'].includes(m.trend as string)) {
        throw new Error('summary.metrics[].trend must be up, down, or flat')
      }
    }
  }

  if (data.progress !== undefined) {
    if (!isObject(data.progress)) throw new Error('summary.progress must be an object')
    if (!isString(data.progress.label)) throw new Error('summary.progress.label is required')
    if (typeof data.progress.value !== 'number' || data.progress.value < 0 || data.progress.value > 100) {
      throw new Error('summary.progress.value must be a number 0–100')
    }
  }

  if (data.items !== undefined) {
    if (!isArray(data.items)) throw new Error('summary.items must be an array')
    for (const item of data.items) {
      if (!isObject(item)) throw new Error('summary.items items must be objects')
      if (!isString(item.text)) throw new Error('summary.items[].text is required')
      if (!VALID_STATUSES.has(item.status as string)) throw new Error(`summary.items[].status must be one of: done, doing, warning, todo`)
    }
  }

  return data as SummaryData
}

export function validateComparison(data: unknown): ComparisonData {
  if (!isObject(data)) throw new Error('comparison data must be an object')
  if (!isString(data.title)) throw new Error('comparison.title is required')
  if (!isArray(data.columns)) throw new Error('comparison.columns must be an array')
  if (data.columns.length < 2) throw new Error('comparison needs at least 2 columns')
  if (data.columns.length > 4) throw new Error('comparison supports at most 4 columns')
  for (const col of data.columns) {
    if (!isObject(col)) throw new Error('comparison.columns items must be objects')
    if (!isString(col.name)) throw new Error('comparison.columns[].name is required')
    if (!isArray(col.items)) throw new Error('comparison.columns[].items must be an array')
    for (const item of col.items) {
      if (!isObject(item)) throw new Error('comparison.columns[].items items must be objects')
      if (!isString(item.label)) throw new Error('comparison.columns[].items[].label is required')
      if (!isString(item.value)) throw new Error('comparison.columns[].items[].value is required')
    }
  }
  return data as ComparisonData
}

export function validateTimeline(data: unknown): TimelineData {
  if (!isObject(data)) throw new Error('timeline data must be an object')
  if (!isString(data.title)) throw new Error('timeline.title is required')
  if (!isArray(data.items)) throw new Error('timeline.items must be an array')
  if (data.items.length === 0) throw new Error('timeline.items must not be empty')
  for (const item of data.items) {
    if (!isObject(item)) throw new Error('timeline.items items must be objects')
    if (!isString(item.title)) throw new Error('timeline.items[].title is required')
    if (!isOptionalString(item.description)) throw new Error('timeline.items[].description must be a string')
    if (!isOptionalString(item.time)) throw new Error('timeline.items[].time must be a string')
    if (!VALID_STATUSES.has(item.status as string)) throw new Error(`timeline.items[].status must be one of: done, doing, todo, warning`)
  }
  return data as TimelineData
}

// Only render_visual handles these three types; product-recommendation and order-logistics have their own validators.
const VALIDATORS: Record<'summary' | 'comparison' | 'timeline', (data: unknown) => unknown> = {
  summary: validateSummary,
  comparison: validateComparison,
  timeline: validateTimeline,
}

/** Validate and return typed data for the given block type. */
export function validateVisualData(type: string, data: unknown): SummaryData | ComparisonData | TimelineData {
  if (!(type in VALIDATORS)) {
    throw new Error(`unknown visual block type: ${type}. Must be summary, comparison, or timeline.`)
  }
  return VALIDATORS[type as VisualBlockType](data)
}

/** Generate a unique block id. */
export function generateBlockId(): VisualBlockId {
  return `vb-${crypto.randomUUID()}` as VisualBlockId
}