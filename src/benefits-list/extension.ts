/**
 * Benefits List — client-side renderer registration.
 *
 * Imported as a side effect from src/client.ts.
 * No Presentation Core files are modified.
 */

import { createElement } from 'react'
import { registerPresentationRenderer } from '../presentation-core/client-registry.ts'
import { BenefitsListView } from './client.tsx'
import type { BenefitsListData } from './types.ts'

registerPresentationRenderer<BenefitsListData>(
  'benefits-list',
  (data) => createElement(BenefitsListView, { data }),
)