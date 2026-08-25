/**
 * Order Logistics Demo — Types, Mock Data, Query, Validation.
 *
 * DEMO DATA ONLY — no real order API.
 */

import { isString, isObject, isArray } from '../utils/type-guards.ts'

// ── Order Model ────────────────────────────────────────────────────

export type OrderStatus =
  | 'CREATED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'EXCEPTION'

export type LogisticsEventStatus = 'done' | 'current' | 'pending' | 'warning'

export interface ProductSummary {
  productId?: string
  name: string
  image?: string
}

export interface LogisticsEvent {
  time?: string
  title: string
  description?: string
  status: LogisticsEventStatus
  location?: string
}

export interface OrderLogisticsResult {
  orderId: string
  status: OrderStatus
  product: ProductSummary
  currentLocation?: string
  estimatedArrival?: string
  exceptionReason?: string
  logistics: LogisticsEvent[]
}

// ── Mock Orders ────────────────────────────────────────────────────

export const MOCK_ORDERS: OrderLogisticsResult[] = [
  {
    orderId: 'ORDER-20260823-001',
    status: 'IN_TRANSIT',
    product: { productId: 'P004', name: 'ThinkPad X1 Carbon', image: '/product-images/laptop-business.svg' },
    currentLocation: '上海转运中心',
    estimatedArrival: '2026-08-25',
    logistics: [
      { time: '2026-08-21 10:32', title: '订单已提交', description: '订单已成功提交，等待仓库处理', status: 'done' },
      { time: '2026-08-21 16:15', title: '仓库已出库', description: '商品已完成拣货包装', status: 'done', location: '北京仓储中心' },
      { time: '2026-08-22 08:40', title: '到达转运中心', description: '包裹已到达上海转运中心', status: 'done', location: '上海转运中心' },
      { time: '2026-08-23 14:20', title: '运输中', description: '包裹已离开上海转运中心，正向目的地运输', status: 'current', location: '上海转运中心' },
      { title: '派送中', description: '快递员将为您派送', status: 'pending' },
      { title: '已签收', status: 'pending' },
    ],
  },
  {
    orderId: 'ORDER-20260820-002',
    status: 'OUT_FOR_DELIVERY',
    product: { productId: 'P001', name: '小新 Pro 14 2026', image: '/product-images/laptop-dev.svg' },
    currentLocation: '朝阳区配送站',
    estimatedArrival: '2026-08-23',
    logistics: [
      { time: '2026-08-18 09:00', title: '订单已提交', status: 'done' },
      { time: '2026-08-18 14:30', title: '仓库已出库', status: 'done', location: '上海仓储中心' },
      { time: '2026-08-19 10:00', title: '到达北京转运中心', status: 'done', location: '北京转运中心' },
      { time: '2026-08-20 08:15', title: '已到达配送站', description: '包裹已到达朝阳区配送站', status: 'done', location: '朝阳区配送站' },
      { time: '2026-08-23 09:30', title: '派送中', description: '快递员已取件，今日为您派送，请保持手机畅通', status: 'current', location: '朝阳区' },
      { title: '已签收', status: 'pending' },
    ],
  },
  {
    orderId: 'ORDER-20260815-003',
    status: 'DELIVERED',
    product: { productId: 'P003', name: 'YOGA Air 14', image: '/product-images/laptop-creative.svg' },
    currentLocation: '已签收',
    estimatedArrival: '2026-08-15',
    logistics: [
      { time: '2026-08-13 11:20', title: '订单已提交', status: 'done' },
      { time: '2026-08-13 17:00', title: '仓库已出库', status: 'done', location: '北京仓储中心' },
      { time: '2026-08-14 09:30', title: '到达转运中心', status: 'done', location: '北京转运中心' },
      { time: '2026-08-15 08:00', title: '已到达配送站', status: 'done', location: '海淀区配送站' },
      { time: '2026-08-15 14:20', title: '派送中', status: 'done', location: '海淀区' },
      { time: '2026-08-15 16:45', title: '已签收', description: '由本人签收，感谢您的购买！', status: 'done' },
    ],
  },
  {
    orderId: 'ORDER-20260822-004',
    status: 'EXCEPTION',
    product: { productId: 'P006', name: '拯救者 Y7000P', image: '/product-images/laptop-gaming.svg' },
    currentLocation: '武汉中转站',
    estimatedArrival: '2026-08-27',
    exceptionReason: '途经地区遭遇强降雨，道路封闭，配送暂时延迟',
    logistics: [
      { time: '2026-08-20 10:00', title: '订单已提交', status: 'done' },
      { time: '2026-08-20 16:00', title: '仓库已出库', status: 'done', location: '成都仓储中心' },
      { time: '2026-08-21 09:00', title: '到达武汉中转站', status: 'done', location: '武汉中转站' },
      { time: '2026-08-22 15:30', title: '配送异常', description: '强降雨导致道路封闭，配送延迟', status: 'warning', location: '武汉中转站' },
      { title: '恢复配送中', description: '天气恢复后将第一时间安排派送', status: 'pending' },
      { title: '已签收', status: 'pending' },
    ],
  },
]

// ── Query ──────────────────────────────────────────────────────────

/** Match an order by exact/partial orderId or product name fuzzy match. */
export function queryOrder(query: string): OrderLogisticsResult | null {
  const q = query.trim().toLowerCase()
  // Exact orderId
  const byId = MOCK_ORDERS.find(o => o.orderId.toLowerCase() === q)
  if (byId) return byId
  // Partial orderId contained in query string
  const byIdPartial = MOCK_ORDERS.find(o => q.includes(o.orderId.toLowerCase()))
  if (byIdPartial) return byIdPartial
  // Product name fuzzy match
  const byProduct = MOCK_ORDERS.find(
    o =>
      o.product.name.toLowerCase().includes(q) ||
      q.includes(o.product.name.toLowerCase().split(' ')[0]),
  )
  if (byProduct) return byProduct
  // Single active order fallback
  const active = MOCK_ORDERS.filter(o => o.status !== 'DELIVERED')
  if (active.length === 1) return active[0]
  return null
}

// ── Validation ─────────────────────────────────────────────────────

const VALID_ORDER_STATUSES = new Set<string>([
  'CREATED', 'PROCESSING', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION',
])
const VALID_EVENT_STATUSES = new Set<string>(['done', 'current', 'pending', 'warning'])

export function validateOrderLogistics(data: unknown): OrderLogisticsResult {
  if (!isObject(data)) throw new Error('order logistics data must be an object')
  if (!isString(data.orderId) || !data.orderId) throw new Error('orderId is required')
  if (!isString(data.status) || !VALID_ORDER_STATUSES.has(data.status)) {
    throw new Error(`status must be one of: ${[...VALID_ORDER_STATUSES].join(', ')}`)
  }
  if (!isObject(data.product)) throw new Error('product must be an object')
  const product = data.product as Record<string, unknown>
  if (!isString(product.name) || !product.name) throw new Error('product.name is required')
  if (!isArray(data.logistics)) throw new Error('logistics must be an array')
  for (const event of data.logistics) {
    if (!isObject(event)) throw new Error('logistics items must be objects')
    const e = event as Record<string, unknown>
    if (!isString(e.title) || !e.title) throw new Error('logistics[].title is required')
    if (!isString(e.status) || !VALID_EVENT_STATUSES.has(e.status)) {
      throw new Error(`logistics[].status must be one of: done, current, pending, warning`)
    }
  }
  return data as OrderLogisticsResult
}
