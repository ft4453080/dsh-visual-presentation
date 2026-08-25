/**
 * Test Notice — client-side renderer registration.
 *
 * Conformance proof: a brand-new presentation type registers itself
 * without touching any Presentation Core file.
 *
 * Imported as a side effect from src/client.ts.
 */

import { createElement } from 'react'
import { registerPresentationRenderer } from '../presentation-core/client-registry.ts'
import { TestNoticeView } from './client.ts'
import type { TestNoticeData } from './types.ts'

registerPresentationRenderer<TestNoticeData>(
  'test-notice',
  (data) => createElement(TestNoticeView, { data }),
)
