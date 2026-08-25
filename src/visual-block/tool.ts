/**
 * Visual Block MVP v0.1 — render_visual Tool.
 *
 * Registers a model-facing tool that receives structured visual block data
 * (summary, comparison, or timeline) and persists it as a session event.
 * The renderer renders native React components — no HTML, no iframe.
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { generateBlockId, validateVisualData } from './types.ts'
import type { VisualBlockEventData, VisualBlockType } from './types.ts'

export const name = 'visual-view-tool'
export const inject = ['tools']

const TOOL_NAME = 'render_visual'

const VALID_TYPES = ['summary', 'comparison', 'timeline', 'product-recommendation'] as const

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: TOOL_NAME,
    description: `Render a structured native visual card. Use only when structured visual presentation materially improves understanding.

Suitable for:
- summary — project/work status with multiple metrics, progress, and status items
- comparison — 2–4 options compared across shared dimensions (cost, speed, quality, etc.)
- timeline — milestone or event sequence with dates or clear ordering

Each block renders as a native React component — noticeably better than Markdown.

Do NOT use for:
- ordinary Q&A or concept explanations
- simple lists or short summaries (≤2 items)
- code answers, debugging, or technical explanations
- two-item comparisons without quantified dimensions
- anything where plain text is sufficient

Prefer render_visual over render_html_page when summary/comparison/timeline is sufficient.`,

    parameters: {
      type: {
        type: 'string',
        required: true,
        description: 'Block type. Must be one of: summary, comparison, timeline, product-recommendation.',
      },
      title: {
        type: 'string',
        required: true,
        description: 'Display title for the block.',
      },
      data: {
        type: 'object',
        additionalProperties: true,
        required: true,
        description: 'Structured data matching the chosen type. See type-specific schemas below.',
      },
    },

    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          success: { type: 'boolean', required: true },
          blockId: { type: 'string', required: true },
          type: { type: 'string', required: true },
          title: { type: 'string', required: true },
          message: { type: 'string' },
        },
      },
      render: (_args, value) => {
        if (value.success) {
          return [{ type: 'text', text: `Visual block "${value.title}" (${value.type}) rendered.` }]
        }
        return [{ type: 'text', text: `Failed to render visual block: ${value.message}` }]
      },
      presentationMeta: (_args, value): Record<string, string> =>
        value.success
          ? { blockId: value.blockId, type: value.type, title: value.title }
          : { type: value.type ?? 'unknown', error: value.message ?? 'unknown' },
    },

    presentCall(args) {
      return {
        card: 'generic',
        title: `Visual: ${args.title}`,
        kind: 'edit',
      }
    },

    presentResult(_args, result) {
      if (result.isError) {
        return {
          card: 'generic',
          title: 'Visual block failed',
          content: [{ type: 'text', text: result.content[0]?.type === 'text' ? result.content[0].text : 'Unknown error' }],
        }
      }
      return {
        card: 'generic',
        title: (typeof result.meta === 'object' && result.meta !== null && 'title' in result.meta
          ? String((result.meta as { title: unknown }).title)
          : 'Visual block'),
        content: [{ type: 'text', text: 'Block rendered. View below.' }],
      }
    },

    async execute(args, exec) {
      // Validate type
      const type = args.type as string
      if (!VALID_TYPES.includes(type as typeof VALID_TYPES[number])) {
        return {
          success: false,
          blockId: '',
          type,
          title: args.title,
          message: `Unknown visual block type: "${type}". Must be summary, comparison, or timeline.`,
        }
      }

      // Validate data against type
      let validatedData: unknown
      try {
        validatedData = validateVisualData(type, args.data)
      } catch (err) {
        return {
          success: false,
          blockId: '',
          type,
          title: args.title,
          message: err instanceof Error ? err.message : String(err),
        }
      }

      // Generate blockId and persist as session event
      const blockId = generateBlockId()
      const eventData: VisualBlockEventData = {
        blockId,
        type: type as VisualBlockType,
        title: args.title,
        data: validatedData,
        createdAt: new Date().toISOString(),
      }

      const agent = exec.agent
      if (agent === undefined) {
        return {
          success: false,
          blockId: '',
          type,
          title: args.title,
          message: 'Tool executed outside an agent session',
        }
      }
      agent.session.append('visual-view/block', eventData)

      return {
        success: true,
        blockId: String(blockId),
        type,
        title: args.title,
        message: 'Visual block rendered',
      }
    },
  }))
}