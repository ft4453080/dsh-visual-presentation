/**
 * Shared types for the HTML View Plugin v0.1.
 *
 * Extends SessionEventMap with a custom event type for HTML pages.
 * The event carries only metadata (pageId, title, byteSize, createdAt);
 * the actual HTML content is stored in the filesystem and served via HTTP.
 */

import type { Branded } from '@deepseek-ai/dsh-brand'

/** Stable identity for one HTML page. */
export type HtmlPageId = Branded<'HtmlPageId'>

/** Payload for the html-view/page event — metadata only, no HTML content. */
export interface HtmlPageData {
  /** Stable business identity. */
  readonly pageId: HtmlPageId
  /** Display title. */
  readonly title: string
  /** ISO-8601 creation timestamp. */
  readonly createdAt: string
  /** Byte size of the stored HTML content. */
  readonly byteSize: number
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /**
     * Records one rendered HTML page. The event carries only metadata;
     * the HTML content is stored in the filesystem and served via HTTP.
     * Log-only event (not a SurfaceEventType) — it does not enter model history.
     * @mode emit
     * @param data - page identity, title, size, and creation time.
     * @ignorable
     */
    'html-view/page': HtmlPageData
  }
}

// ── Visual Block ───────────────────────────────────────────────────

import type { VisualBlockType, VisualBlockId } from './visual-block/types.ts'

/** Payload for the visual-view/block event — data is opaque; business extensions own their schema. */
export interface VisualBlockEventData {
  readonly blockId: VisualBlockId
  readonly type: VisualBlockType
  readonly title: string
  readonly data: unknown
  readonly createdAt: string
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /**
     * Records a rendered visual block (summary, comparison, or timeline).
     * Log-only event — does not enter model history.
     * @mode emit
     * @param data - block identity, type, title, data, and creation time.
     * @ignorable
     */
    'visual-view/block': VisualBlockEventData
  }
}

/** Chat renderer data for the html-page node. */
export interface HtmlPageChatData {
  readonly pageId: string
  readonly title: string
  /** URL path the client fetches to get the HTML content. */
  readonly url: string
  readonly byteSize: number
  readonly createdAt: string
}

/** Chat renderer data for the visual-block node — data is opaque; renderers own their type narrowing. */
export interface VisualBlockChatData {
  readonly blockId: string
  readonly type: VisualBlockType
  readonly title: string
  readonly data: unknown
  readonly createdAt: string
}

declare module '@deepseek-ai/dsh-client-ui-conversation/client' {
  interface ChatNodeDataMap {
    'html-page': HtmlPageChatData
    'visual-block': VisualBlockChatData
  }
}

declare module '@deepseek-ai/dsh-client-runtime/client' {
  interface ConversationStepDataMap {
    'html-page': HtmlPageChatData
    'visual-block': VisualBlockChatData
  }
}