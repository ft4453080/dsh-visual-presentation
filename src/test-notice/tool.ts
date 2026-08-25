/**
 * Test Notice — render_test_notice Tool.
 *
 * Conformance extension: verifies defineVisualTool factory works for a
 * brand-new type without touching Presentation Core.
 *
 * Migrated to defineVisualTool in Phase 6.
 */

import { defineVisualTool } from '../presentation-core/tool-factory.ts'
import { validateTestNotice } from './types.ts'
import type { TestNoticeData } from './types.ts'

export const { name, inject, apply } = defineVisualTool<TestNoticeData>({
  serviceName: 'test-notice-tool',
  toolName: 'render_test_notice',
  presentationType: 'test-notice',
  validate: validateTestNotice,

  description: 'Render a test notice card. For conformance testing only.',

  parameters: {
    title: { type: 'string', required: true, description: 'Notice title.' },
    message: { type: 'string', required: true, description: 'Notice message.' },
    level: { type: 'string', description: 'info | success | warning' },
  },

  execute(args) {
    const data: TestNoticeData = {
      title: args.title as string,
      message: args.message as string,
      level: args.level as TestNoticeData['level'],
    }
    validateTestNotice(data)
    return {
      title: `通知 · ${data.title}`,
      data,
      message: '通知已展示',
    }
  },

  successText: 'Notice rendered.',
  presentCallTitle: '测试通知',
  presentCallRawInput: (args) => String(args.title),
})
