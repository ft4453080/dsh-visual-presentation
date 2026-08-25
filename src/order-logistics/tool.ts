/**
 * Order Logistics — render_order_logistics Tool.
 *
 * Migrated to defineVisualTool in Phase 6.
 */

import { defineVisualTool } from '../presentation-core/tool-factory.ts'
import { validateOrderLogistics } from './types.ts'
import type { OrderLogisticsResult } from './types.ts'

export const { name, inject, apply } = defineVisualTool<OrderLogisticsResult>({
  serviceName: 'order-logistics-tool',
  toolName: 'render_order_logistics',
  presentationType: 'order-logistics',
  validate: validateOrderLogistics,

  description: `Render an order logistics card. Call this after querying order status for the user.

The tool displays a native React card with:
- Order status badge with color coding (in-transit, out-for-delivery, delivered, exception)
- Product name and order ID
- Current location and estimated arrival date
- Full logistics timeline with clear visual distinction between completed / current / pending / exception nodes

Use this tool when the user asks about order status, delivery progress, shipping location, or estimated arrival.
The visual timeline card is significantly better than a Markdown logistics list.`,

  parameters: {
    orderId: {
      type: 'string',
      required: true,
      description: 'The order ID (e.g., ORDER-20260823-001).',
    },
    status: {
      type: 'string',
      required: true,
      description: 'Order status: CREATED | PROCESSING | SHIPPED | IN_TRANSIT | OUT_FOR_DELIVERY | DELIVERED | EXCEPTION',
    },
    product: {
      type: 'object',
      additionalProperties: true,
      required: true,
      description: 'Product summary: { name: string (required), productId?: string, image?: string }',
    },
    currentLocation: {
      type: 'string',
      description: 'Current location of the package (e.g., "上海转运中心").',
    },
    estimatedArrival: {
      type: 'string',
      description: 'Estimated arrival date in YYYY-MM-DD format.',
    },
    exceptionReason: {
      type: 'string',
      description: 'Exception reason string. Only set when status is EXCEPTION.',
    },
    logistics: {
      type: 'array',
      required: true,
      description: 'Ordered logistics timeline events.',
      items: {
        type: 'object',
        additionalProperties: true,
        properties: {
          time: { type: 'string' },
          title: { type: 'string', required: true },
          description: { type: 'string' },
          status: {
            type: 'string',
            required: true,
            description: 'done | current | pending | warning',
          },
          location: { type: 'string' },
        },
      },
    },
  },

  execute(args) {
    const data: OrderLogisticsResult = {
      orderId: args.orderId as string,
      status: args.status as OrderLogisticsResult['status'],
      product: args.product as OrderLogisticsResult['product'],
      currentLocation: args.currentLocation as string | undefined,
      estimatedArrival: args.estimatedArrival as string | undefined,
      exceptionReason: args.exceptionReason as string | undefined,
      logistics: (args.logistics as OrderLogisticsResult['logistics']) ?? [],
    }
    validateOrderLogistics(data)
    return {
      title: `订单物流 · ${data.orderId}`,
      data,
      extra: { orderId: data.orderId },
      message: '物流信息已展示',
    }
  },

  successText: '物流信息已展示。',
  presentCallTitle: '订单物流',
  presentCallRawInput: (args) => String(args.orderId),
})
