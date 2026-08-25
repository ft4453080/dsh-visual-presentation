/**
 * Benefits List — render_benefits_list Tool.
 *
 * Renders a collection of user benefits as Native cards.
 * Matches the real benefits-query Skill output structure.
 */

import { defineVisualTool } from '../presentation-core/tool-factory.ts'
import { validateBenefitsList } from './types.ts'
import type { BenefitsListData } from './types.ts'

export const { name, inject, apply } = defineVisualTool<BenefitsListData>({
  serviceName: 'benefits-list-tool',
  toolName: 'render_benefits_list',
  presentationType: 'benefits-list',
  validate: validateBenefitsList,

  description: `Render a list of user benefits as Native cards. Call this after querying the user's benefits.

Each benefit card shows:
- Name and type badge (服务券/商品券/门店券) with color coding
- Status indicator (可用 = green, 不可用 = gray)
- Validity period, source, and usage suggestion
- Action buttons (立即使用, 查看详情, 联系客服)
- Unavailable reason (when applicable)

Use this tool when you have benefit data to display — the visual result is significantly better than a Markdown list.`,

  parameters: {
    benefits: {
      type: 'array',
      required: true,
      description: 'Array of benefit items.',
      items: {
        type: 'object',
        additionalProperties: true,
        properties: {
          name: { type: 'string', required: true, description: '权益名称' },
          type: { type: 'string', required: true, description: '权益类型: 服务券/商品券/门店券' },
          status: { type: 'string', required: true, description: '可用状态: 可用/不可用' },
          validity: { type: 'string', required: true, description: '有效期描述' },
          source: { type: 'string', required: true, description: '权益来源' },
          available: { type: 'boolean', required: true, description: '是否可用' },
          suggestion: { type: 'string', description: '使用建议' },
          reason: { type: 'string', description: '不可用原因' },
          actions: {
            type: 'array',
            description: '操作按钮列表',
            items: {
              type: 'object',
              additionalProperties: true,
              properties: {
                text: { type: 'string' },
                action: { type: 'string' },
              },
            },
          },
        },
      },
    },
    totalCount: {
      type: 'number',
      description: '总权益数量 (defaults to benefits.length)',
    },
  },

  execute(args) {
    const benefits = (args.benefits as BenefitsListData['benefits']) ?? []
    const totalCount = typeof args.totalCount === 'number' ? args.totalCount : benefits.length
    const data: BenefitsListData = { benefits, totalCount }
    validateBenefitsList(data)
    const availableCount = benefits.filter(b => b.available).length
    return {
      title: '我的权益',
      data,
      extra: { totalCount, availableCount },
      message: benefits.length > 0
        ? `已展示 ${benefits.length} 项权益（${availableCount} 项可用）`
        : '暂无可用权益',
    }
  },

  successText: '权益列表已展示。',
  presentCallTitle: '权益查询',
  presentCallRawInput: (args) => {
    const benefits = (args.benefits as BenefitsListData['benefits']) ?? []
    return `${benefits.length} 项权益`
  },
})