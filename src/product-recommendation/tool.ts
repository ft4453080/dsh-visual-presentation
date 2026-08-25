/**
 * Product Recommendation — render_product_recommendation Tool.
 *
 * Migrated to defineVisualTool in Phase 6.
 * Framework glue now lives in the factory; this file contains only
 * business logic: description, parameters, data construction.
 */

import { defineVisualTool } from '../presentation-core/tool-factory.ts'
import { validateProductRecommendation } from './types.ts'
import type { RecommendationResult } from './types.ts'

export const { name, inject, apply } = defineVisualTool<RecommendationResult>({
  serviceName: 'product-recommendation-tool',
  toolName: 'render_product_recommendation',
  presentationType: 'product-recommendation',
  validate: validateProductRecommendation,

  description: `Render a product recommendation card. Call this after selecting products for the user.

The tool displays a native React card with:
- A recommendation summary text
- Up to 3 product cards, each showing image, name, positioning, specs, tags, price, and CTA

Use this tool when you have matched products to recommend — the visual result is significantly better than a Markdown product list.`,

  parameters: {
    recommendation: {
      type: 'string',
      required: true,
      description: 'A short recommendation summary explaining why these products were chosen.',
    },
    products: {
      type: 'array',
      required: true,
      description: 'Up to 3 recommended products.',
      items: {
        type: 'object',
        additionalProperties: true,
        properties: {
          productId: { type: 'string', required: true },
          name: { type: 'string', required: true },
          positioning: { type: 'string' },
          description: { type: 'string' },
          specs: { type: 'array', items: { type: 'string' } },
          tags: { type: 'array', items: { type: 'string' } },
          price: { type: 'number', required: true },
          originalPrice: { type: 'number' },
          image: { type: 'string', required: true },
          suitableFor: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },

  execute(args) {
    const data: RecommendationResult = {
      recommendation: args.recommendation as string,
      products: (args.products as RecommendationResult['products']) ?? [],
    }
    validateProductRecommendation(data)
    return {
      title: '商品推荐',
      data,
      extra: { productCount: data.products.length },
      message: data.products.length > 0
        ? `已展示 ${data.products.length} 款推荐商品`
        : '未找到匹配商品',
    }
  },

  successText: '推荐商品已展示。',
  presentCallTitle: '商品推荐',
  presentCallRawInput: (args) => `${(args.products as unknown[])?.length ?? 0} 款商品`,
})