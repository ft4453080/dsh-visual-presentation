/**
 * Product Recommendation — client-side renderer registration.
 *
 * Imported as a side effect from src/client.ts.
 * No Presentation Core files are modified.
 */

import { createElement } from 'react'
import { registerPresentationRenderer } from '../presentation-core/client-registry.ts'
import { ProductRecommendationView } from './client.ts'
import type { RecommendationResult } from './types.ts'

registerPresentationRenderer<RecommendationResult>(
  'product-recommendation',
  (data) => createElement(ProductRecommendationView, {
    // ProductRecommendationView expects { state: { data } }
    state: { data } as Parameters<typeof ProductRecommendationView>[0]['state'],
  }),
)
