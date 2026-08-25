/**
 * Presentation Core — defineVisualTool factory.
 *
 * Eliminates the ~28-line Harness/Presentation glue repeated across all
 * Presentation Tools. Business tools provide: description, parameters,
 * execute body (build + validate data), extra result fields.
 *
 * Factory handles:
 *   Cordis plugin boilerplate (name, inject, apply)
 *   registerPresentationType call
 *   defineTool wrapper
 *   output schema / render / presentationMeta base
 *   agent undefined guard
 *   appendVisualBlock call
 *   presentCall base structure
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { registerPresentationType } from './host-registry.ts'
import { appendVisualBlock } from './append.ts'

// ── Config ─────────────────────────────────────────────────────────

export interface VisualToolConfig<TData> {
  /** Cordis service name (e.g., 'product-recommendation-tool'). */
  serviceName: string
  /** Model-facing tool name (e.g., 'render_product_recommendation'). */
  toolName: string
  /** Presentation type registered in the host registry. */
  presentationType: string
  /** Validator — registered on apply() and called by business execute. */
  validate: (data: unknown) => TData
  /** Tool description for the model. */
  description: string
  /** Cordis tool parameters schema. */
  parameters: Record<string, unknown>
  /**
   * Business execute: parse args → build TData → validate → return payload.
   *
   * Factory handles: agent check, appendVisualBlock, blockId injection.
   * The execute function is responsible for building and validating TData.
   *
   * `extra` fields are merged into the success result alongside `success`,
   * `blockId`, and `message`.
   */
  execute: (
    args: Record<string, unknown>,
  ) =>
    | { title: string; data: TData; extra?: Record<string, unknown>; message?: string }
    | Promise<{ title: string; data: TData; extra?: Record<string, unknown>; message?: string }>
  /** Short text shown in the model-visible tool output on success. */
  successText: string
  /** Title shown in the presentCall bubble. */
  presentCallTitle: string
  /** Optional raw input text for the presentCall bubble. */
  presentCallRawInput?: (args: Record<string, unknown>) => string
}

// ── Factory ────────────────────────────────────────────────────────

/** Cordis plugin descriptor produced by the factory. */
export interface VisualToolPlugin {
  readonly name: string
  readonly inject: string[]
  apply: (ctx: Context) => void
}

/**
 * Create a Presentation Tool plugin from a config.
 * Returns `{ name, inject, apply }` for direct re-export as a Cordis plugin.
 */
export function defineVisualTool<TData>(config: VisualToolConfig<TData>): VisualToolPlugin {
  return {
    name: config.serviceName,
    inject: ['tools'],

    apply(ctx: Context): void {
      registerPresentationType<TData>(config.presentationType, config.validate)

      ctx.tools.register(defineTool({
        name: config.toolName,
        description: config.description,
        parameters: config.parameters as Record<string, never>,

        output: {
          schema: {
            type: 'object',
            // additionalProperties: true allows business extra fields through schema validation
            additionalProperties: true,
            properties: {
              success: { type: 'boolean', required: true },
              blockId: { type: 'string', required: true },
              message: { type: 'string' },
            },
          },
          render: (_args, value) => {
            if (value.success) return [{ type: 'text', text: config.successText }]
            return [{ type: 'text', text: `展示失败: ${value.message}` }]
          },
          presentationMeta: (_args, value): Record<string, string> => ({
            status: value.success ? 'success' : 'error',
          }),
        },

        async execute(args, exec) {
          const payload = await config.execute(args)

          const agent = exec.agent
          if (agent === undefined) {
            return {
              success: false,
              blockId: '',
              message: 'Tool executed outside an agent session',
            }
          }

          const blockId = appendVisualBlock(
            agent.session,
            config.presentationType,
            payload.title,
            payload.data,
          )

          return {
            success: true,
            blockId,
            message: payload.message ?? config.successText,
            ...(payload.extra ?? {}),
          }
        },

        presentCall(args) {
          return {
            card: 'generic',
            title: config.presentCallTitle,
            kind: 'read' as const,
            rawInput: config.presentCallRawInput?.(args) ?? '',
          }
        },
      }))
    },
  }
}
