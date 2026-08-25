/**
 * Benefit Eligibility — client-side renderer registration.
 *
 * Imported as a side effect from src/client.ts.
 * No Presentation Core files are modified.
 */

import { createElement } from 'react'
import { registerPresentationRenderer } from '../presentation-core/client-registry.ts'
import { BenefitEligibilityView } from './client.ts'
import type { BenefitEligibilityResult } from './types.ts'

registerPresentationRenderer<BenefitEligibilityResult>(
  'benefit-eligibility',
  (data) => createElement(BenefitEligibilityView, { result: data }),
)
