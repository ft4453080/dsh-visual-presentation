/**
 * Benefits List — types and validation.
 *
 * Matches the real benefits-query Skill output structure:
 * collection of benefits with type, status, validity, source, etc.
 */

import { isString, isObject, isArray } from '../utils/type-guards.ts'

export interface BenefitItem {
  /** 权益名称 */
  name: string
  /** 权益类型: 服务券 / 商品券 / 门店券 */
  type: string
  /** 可用状态: 可用 / 不可用 */
  status: string
  /** 有效期描述 */
  validity: string
  /** 权益来源 */
  source: string
  /** 是否可用 */
  available: boolean
  /** 使用建议 */
  suggestion?: string
  /** 不可用原因 (仅 available=false 时) */
  reason?: string
  /** 操作按钮 */
  actions?: Array<{ text: string; action: string }>
}

export interface BenefitsListData {
  /** 权益列表 */
  benefits: BenefitItem[]
  /** 总数 */
  totalCount: number
}

export function validateBenefitItem(data: unknown): BenefitItem {
  if (!isObject(data)) throw new Error('benefit item must be an object')
  if (!isString(data.name) || !data.name) throw new Error('name is required')
  if (!isString(data.type) || !data.type) throw new Error('type is required')
  if (!isString(data.status) || !data.status) throw new Error('status is required')
  if (!isString(data.validity) || !data.validity) throw new Error('validity is required')
  if (!isString(data.source) || !data.source) throw new Error('source is required')
  if (typeof data.available !== 'boolean') throw new Error('available must be boolean')
  return data as BenefitItem
}

export function validateBenefitsList(data: unknown): BenefitsListData {
  if (!isObject(data)) throw new Error('benefits-list data must be an object')
  if (!isArray(data.benefits)) throw new Error('benefits must be an array')
  for (const item of data.benefits) {
    validateBenefitItem(item)
  }
  const totalCount = typeof data.totalCount === 'number' ? data.totalCount : data.benefits.length
  return { benefits: data.benefits as BenefitItem[], totalCount }
}