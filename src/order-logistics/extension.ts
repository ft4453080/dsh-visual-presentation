/**
 * Order Logistics — client-side renderer registration.
 *
 * Imported as a side effect from src/client.ts.
 * No Presentation Core files are modified.
 */

import { createElement } from 'react'
import { registerPresentationRenderer } from '../presentation-core/client-registry.ts'
import { OrderLogisticsView } from './client.ts'
import type { OrderLogisticsResult } from './types.ts'

registerPresentationRenderer<OrderLogisticsResult>(
  'order-logistics',
  (data) => createElement(OrderLogisticsView, { result: data }),
)
