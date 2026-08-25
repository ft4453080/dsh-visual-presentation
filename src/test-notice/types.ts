/**
 * Test Notice — conformance extension types and validation.
 *
 * A minimal presentation type used only to verify the Extension API:
 * a new type can be registered and rendered without modifying Presentation Core.
 */

import { isString, isObject } from '../utils/type-guards.ts'

export interface TestNoticeData {
  title: string
  message: string
  level?: 'info' | 'success' | 'warning'
}

export function validateTestNotice(data: unknown): TestNoticeData {
  if (!isObject(data)) throw new Error('test-notice data must be an object')
  if (!isString(data.title) || !data.title) throw new Error('title is required')
  if (!isString(data.message) || !data.message) throw new Error('message is required')
  if (data.level !== undefined && !['info', 'success', 'warning'].includes(data.level as string)) {
    throw new Error('level must be info, success, or warning')
  }
  return data as TestNoticeData
}
