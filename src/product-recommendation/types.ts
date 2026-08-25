/**
 * Product Recommendation Demo — Types & Mock Data.
 *
 * DEMO DATA ONLY — no real product API.
 */

import { isObject } from '../utils/type-guards.ts'

// ── Product Model ──────────────────────────────────────────────────

export interface Product {
  productId: string
  name: string
  positioning: string
  description: string
  specs: string[]
  tags: string[]
  price: number
  originalPrice?: number
  image: string
  suitableFor: string[]
}

export interface RecommendationResult {
  recommendation: string
  products: Product[]
}

// ── Mock Catalog ───────────────────────────────────────────────────

export const MOCK_PRODUCTS: Product[] = [
  {
    productId: 'P001',
    name: '小新 Pro 14 2026',
    positioning: '全能办公',
    description: '兼顾性能与便携，适合开发、办公和轻度创作。2.8K OLED 屏幕，色彩精准。',
    specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.8K OLED'],
    tags: ['AI PC', '高分屏', '轻薄'],
    price: 6999,
    originalPrice: 7499,
    image: '/product-images/laptop-dev.svg',
    suitableFor: ['开发', '办公', '学习', '创作'],
  },
  {
    productId: 'P002',
    name: '小新 Air 14',
    positioning: '轻薄便携',
    description: '极致轻薄，适合日常办公、学习和出差。续航出色，轻松应对全天使用。',
    specs: ['酷睿 Ultra 5', '16GB', '512GB SSD', '2.5K IPS'],
    tags: ['轻薄', '长续航', '性价比'],
    price: 4999,
    image: '/product-images/laptop-office.svg',
    suitableFor: ['办公', '学习', '出差'],
  },
  {
    productId: 'P003',
    name: 'YOGA Air 14',
    positioning: '高端创作',
    description: '翻转触控屏，适合创作、演示和高端商务。精湛工艺，极致轻薄。',
    specs: ['酷睿 Ultra 9', '32GB', '1TB SSD', '2.8K OLED 触控'],
    tags: ['触控', '翻转', '高端'],
    price: 8999,
    originalPrice: 9499,
    image: '/product-images/laptop-creative.svg',
    suitableFor: ['创作', '设计', '商务', '演示'],
  },
  {
    productId: 'P004',
    name: 'ThinkPad X1 Carbon',
    positioning: '商务旗舰',
    description: '经典商务旗舰，军工品质，键盘手感出众。适合高频出差和商务会议。',
    specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.8K IPS'],
    tags: ['商务', '军工', '耐用'],
    price: 9999,
    image: '/product-images/laptop-business.svg',
    suitableFor: ['商务', '出差', '办公'],
  },
  {
    productId: 'P005',
    name: 'ThinkBook 16+',
    positioning: '大屏高效',
    description: '16 英寸大屏，适合多任务处理、数据分析和桌面办公。接口齐全。',
    specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.5K IPS'],
    tags: ['大屏', '接口全', '性价比'],
    price: 6499,
    originalPrice: 6999,
    image: '/product-images/laptop-large.svg',
    suitableFor: ['办公', '数据分析', '开发'],
  },
  {
    productId: 'P006',
    name: '拯救者 Y7000P',
    positioning: '电竞性能',
    description: '高性能电竞本，畅玩 3A 大作。强劲散热，稳定高帧率。',
    specs: ['酷睿 i9-14HX', 'RTX 4060', '32GB', '1TB SSD', '2.5K 165Hz'],
    tags: ['电竞', '独显', '高刷'],
    price: 8999,
    originalPrice: 9499,
    image: '/product-images/laptop-gaming.svg',
    suitableFor: ['游戏', '渲染', '开发'],
  },
  {
    productId: 'P007',
    name: '拯救者 Y9000P',
    positioning: '旗舰电竞',
    description: '旗舰电竞本，顶级性能释放。适合重度游戏玩家和 3D 创作者。',
    specs: ['酷睿 i9-14HX', 'RTX 4070', '32GB', '1TB SSD', '2.5K 240Hz'],
    tags: ['旗舰', '独显', '高刷', '性能'],
    price: 11999,
    image: '/product-images/laptop-gaming-pro.svg',
    suitableFor: ['游戏', '3D 渲染', '视频剪辑'],
  },
  {
    productId: 'P008',
    name: '小新 Pro 16 2026',
    positioning: '大屏全能',
    description: '16 英寸大屏全能本，兼顾性能与便携。适合需要大屏的开发者。',
    specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.5K IPS'],
    tags: ['大屏', 'AI PC', '全能'],
    price: 7299,
    originalPrice: 7799,
    image: '/product-images/laptop-dev.svg',
    suitableFor: ['开发', '办公', '数据分析'],
  },
]

// ── Simple Recommendation Logic ────────────────────────────────────

export function recommend(
  budgetMin: number,
  budgetMax: number,
  keywords: string[],
): RecommendationResult {
  const matched = MOCK_PRODUCTS
    .filter(p => p.price >= budgetMin && p.price <= budgetMax)
    .filter(p => {
      if (keywords.length === 0) return true
      const text = `${p.name} ${p.positioning} ${p.description} ${p.suitableFor.join(' ')} ${p.tags.join(' ')}`
      return keywords.some(kw => text.includes(kw))
    })
    .sort((a, b) => {
      // Prioritize keyword match count
      const aCount = keywords.filter(kw =>
        `${a.name} ${a.positioning} ${a.suitableFor.join(' ')} ${a.tags.join(' ')}`.includes(kw),
      ).length
      const bCount = keywords.filter(kw =>
        `${b.name} ${b.positioning} ${b.suitableFor.join(' ')} ${b.tags.join(' ')}`.includes(kw),
      ).length
      if (bCount !== aCount) return bCount - aCount
      return a.price - b.price
    })
    .slice(0, 3)

  if (matched.length === 0) {
    return {
      recommendation: '当前预算范围内暂未找到匹配的商品，建议调整预算或需求。',
      products: [],
    }
  }

  return {
    recommendation: `根据你的预算（¥${budgetMin.toLocaleString()}–¥${budgetMax.toLocaleString()}）和需求，为你推荐以下 ${matched.length} 款产品：`,
    products: matched,
  }
}

// ── Validation ─────────────────────────────────────────────────────

export function validateProductRecommendation(data: unknown): RecommendationResult {
  if (!isObject(data)) throw new Error('recommendation data must be an object')
  const d = data as Record<string, unknown>
  if (typeof d.recommendation !== 'string' || d.recommendation.length === 0) {
    throw new Error('recommendation is required and must be a non-empty string')
  }
  if (!Array.isArray(d.products)) throw new Error('products must be an array')
  if (d.products.length > 3) throw new Error('at most 3 products allowed')
  for (let i = 0; i < d.products.length; i++) {
    const p = d.products[i] as Record<string, unknown>
    if (!isObject(p)) throw new Error(`products[${i}] must be an object`)
    if (typeof p.productId !== 'string') throw new Error(`products[${i}].productId is required`)
    if (typeof p.name !== 'string') throw new Error(`products[${i}].name is required`)
    if (typeof p.price !== 'number') throw new Error(`products[${i}].price is required`)
    if (typeof p.image !== 'string') throw new Error(`products[${i}].image is required`)
  }
  return data as RecommendationResult
}
