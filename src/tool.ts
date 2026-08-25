/**
 * HTML View Plugin v0.1 — render_html_page Tool.
 *
 * Registers a model-facing tool that receives HTML content and persists it
 * as a durable page. The tool returns a minimal result (pageId + title),
 * while the full HTML is stored in the filesystem and referenced via
 * a Session Event.
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { generatePageId, persistHtmlPage, validateHtml } from './html-storage.ts'
import type { HtmlPageData } from './types.ts'

export const name = 'html-view-tool'
export const inject = ['tools']

/** Tool name exposed to the model. */
const TOOL_NAME = 'render_html_page'

/**
 * Register the render_html_page tool.
 * @param ctx - Cordis context with tools service.
 */
export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: TOOL_NAME,
    description: `Render a free-form HTML page. This is the highest-cost presentation escape hatch. Only use when the result needs multiple heterogeneous visual sections or free-form page composition that cannot be represented by summary/comparison/timeline blocks.

Suitable ONLY for:
- Multi-section dashboards with several independent visual areas
- Complex reports combining metrics, timeline, and free-form sections
- Architecture diagrams or visual layouts requiring custom CSS/SVG

Do NOT use HTML merely to make an answer prettier. For structured summaries use render_visual/summary. For structured comparisons use render_visual/comparison. For structured timelines use render_visual/timeline. For simple answers use plain text.

The HTML page must:
- Be a complete HTML document or a body fragment (will be wrapped)
- Use only HTML and CSS (no JavaScript)
- Not depend on external scripts or network resources
- Use inline styles or a style block
- Be suitable for static display in a sandboxed viewer`,

    parameters: {
      title: {
        type: 'string',
        required: true,
        description: 'A concise title for the page, shown in the viewer header.',
      },
      html: {
        type: 'string',
        required: true,
        description: `The HTML content to render. Can be a complete HTML document (<!doctype html>...) or a body fragment (<div>...</div>). Use CSS for styling. Do NOT include JavaScript.`,
      },
    },

    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          success: { type: 'boolean', required: true },
          pageId: { type: 'string', required: true },
          title: { type: 'string', required: true },
          message: { type: 'string' },
        },
      },
      render: (_args, value) => {
        if (value.success) {
          return [{ type: 'text', text: `HTML page "${value.title}" published successfully.` }]
        }
        return [{ type: 'text', text: `Failed to publish HTML page: ${value.message}` }]
      },
      presentationMeta: (_args, value): Record<string, string> =>
        value.success
          ? { pageId: value.pageId, title: value.title }
          : { title: value.title, error: value.message ?? 'unknown' },
    },

    presentCall(args) {
      return {
        card: 'generic',
        title: `Render HTML page: ${args.title}`,
        kind: 'edit',
      }
    },

    presentResult(_args, result) {
      if (result.isError) {
        return {
          card: 'generic',
          title: `HTML page failed`,
          content: [{ type: 'text', text: result.content[0]?.type === 'text' ? result.content[0].text : 'Unknown error' }],
        }
      }
      // The conversation node will render the actual HTML page
      return {
        card: 'generic',
        title: (typeof result.meta === 'object' && result.meta !== null && 'title' in result.meta
          ? String((result.meta as { title: unknown }).title)
          : 'HTML page'),
        content: [{ type: 'text', text: 'Page rendered. View below.' }],
      }
    },

    async execute(args, exec) {
      // Validate inputs
      try {
        validateHtml(args.title, args.html)
      } catch (err) {
        return {
          success: false,
          pageId: '',
          title: args.title,
          message: err instanceof Error ? err.message : String(err),
        }
      }

      // Generate pageId and persist
      const pageId = generatePageId()
      let pageData: HtmlPageData
      try {
        pageData = await persistHtmlPage(pageId, args.title, args.html)
      } catch (err) {
        return {
          success: false,
          pageId: '',
          title: args.title,
          message: `Storage error: ${err instanceof Error ? err.message : String(err)}`,
        }
      }

      // Append durable Session Event
      const agent = exec.agent
      if (agent === undefined) {
        return {
          success: false,
          pageId: '',
          title: args.title,
          message: 'Tool executed outside an agent session',
        }
      }
      agent.session.append('html-view/page', pageData)

      return {
        success: true,
        pageId: String(pageData.pageId),
        title: pageData.title,
        message: 'HTML page published',
      }
    },
  }))
}