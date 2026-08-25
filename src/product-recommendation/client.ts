/**
 * Product Recommendation Demo — Client Renderer.
 *
 * Native React ProductRecommendationBlock:
 *   RecommendationHeader + ProductCardList + ProductCard × N
 */

import { createElement, type ReactNode } from 'react'
import type { ConversationNodeDefinition, ConversationNodeContext, ConversationMatch, ConversationNodeState } from '@deepseek-ai/dsh-client-runtime/client'
import type { RecommendationResult, Product } from './types.ts'

// ── State ──────────────────────────────────────────────────────────

interface ProductRecommendationState extends ConversationNodeState {
  data: RecommendationResult
}

// ── Definition ─────────────────────────────────────────────────────

export const productRecommendationDefinition: ConversationNodeDefinition<ProductRecommendationState> = {
  kind: 'visual-block',
  key: 'visual-block',
  target: 'chat',

  match(event): ConversationMatch | null {
    if (event.type !== 'visual-view/block') return null
    const data = event.data as { type?: string; blockId?: string; data?: unknown }
    if (data.type !== 'product-recommendation') return null
    return {
      start: { kind: 'event', seq: event.seq },
      bizId: data.blockId ?? '',
      data: data.data as RecommendationResult,
    }
  },

  async start(ctx, { data }) {
    return { data: data as RecommendationResult, title: '商品推荐' }
  },

  buildViewNode(state, ctx) {
    return {
      view: ctx.renderer.render('visual-block', state),
      state,
    }
  },
}

// ── Main View ──────────────────────────────────────────────────────

export function ProductRecommendationView({ state }: { state: ProductRecommendationState }) {
  const { data } = state
  if (!data || !data.products) {
    return createElement('div', { style: { padding: '16px', color: 'var(--dsw-alias-label-primary)' } }, '推荐数据暂不可用')
  }

  return createElement('div', {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      padding: '16px',
      maxWidth: '100%',
    },
  },
    createElement(RecommendationHeader, { text: data.recommendation }),
    createElement(ProductCardList, { products: data.products }),
  )
}

// ── Header ─────────────────────────────────────────────────────────

function RecommendationHeader({ text }: { text: string }) {
  return createElement('div', {
    style: {
      fontSize: '14px',
      fontWeight: 500,
      color: 'var(--dsw-alias-label-primary)',
      lineHeight: '22px',
      padding: '0 4px',
    },
  }, text)
}

// ── Card List ──────────────────────────────────────────────────────

function ProductCardList({ products }: { products: Product[] }) {
  return createElement('div', {
    style: {
      display: 'flex',
      gap: '12px',
      flexWrap: 'wrap',
      maxWidth: '100%',
    },
  },
    ...products.map((p, i) => createElement(ProductCard, { key: p.productId, product: p, index: i })),
  )
}

// ── Single Card ────────────────────────────────────────────────────

function ProductCard({ product, index }: { product: Product; index: number }) {
  return createElement('div', {
    style: {
      flex: '1 1 260px',
      minWidth: '240px',
      maxWidth: '360px',
      border: '1px solid var(--dsw-alias-border-primary)',
      borderRadius: '12px',
      overflow: 'hidden',
      backgroundColor: 'var(--dsw-alias-surface-secondary)',
      display: 'flex',
      flexDirection: 'column',
    },
  },
    createElement(ProductImage, { src: product.image, name: product.name }),
    createElement(ProductBody, { product }),
    createElement(ProductCta, { product, index }),
  )
}

// ── Image ──────────────────────────────────────────────────────────

function ProductImage({ src, name }: { src: string; name: string }) {
  return createElement('div', {
    style: {
      width: '100%',
      height: '160px',
      backgroundColor: '#f0f4f8',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
  },
    createElement('img', {
      src,
      alt: name,
      style: {
        maxWidth: '80%',
        maxHeight: '80%',
        objectFit: 'contain',
      },
      // Fallback: show SVG placeholder
      onError: (e: { currentTarget: { style: { display: string } } }) => {
        e.currentTarget.style.display = 'none'
      },
    }),
    createElement('div', {
      style: {
        position: 'absolute',
        fontSize: '60px',
        opacity: 0.15,
        pointerEvents: 'none',
      },
    }, '💻'),
  )
}

// ── Body ───────────────────────────────────────────────────────────

function ProductBody({ product }: { product: Product }) {
  return createElement('div', {
    style: {
      padding: '12px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      flex: 1,
    },
  },
    // Positioning badge
    createElement('span', {
      style: {
        display: 'inline-block',
        fontSize: '12px',
        fontWeight: 600,
        color: '#3b82f6',
        backgroundColor: '#eff6ff',
        padding: '2px 8px',
        borderRadius: '4px',
        alignSelf: 'flex-start',
      },
    }, product.positioning),
    // Product name
    createElement('div', {
      style: {
        fontSize: '16px',
        fontWeight: 700,
        color: 'var(--dsw-alias-label-primary)',
        lineHeight: '22px',
      },
    }, product.name),
    // Specs
    createElement('div', {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 8px',
        fontSize: '12px',
        color: '#6b7280',
        lineHeight: '18px',
      },
    },
      ...product.specs.map((spec, i) =>
        createElement('span', {
          key: i,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          },
        },
          i > 0 ? createElement('span', { style: { color: '#d1d5db' } }, '｜') : null,
          spec,
        ),
      ),
    ),
    // Tags
    createElement('div', {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px',
      },
    },
      ...product.tags.map(tag =>
        createElement('span', {
          key: tag,
          style: {
            fontSize: '11px',
            fontWeight: 500,
            color: '#6b7280',
            backgroundColor: '#f3f4f6',
            padding: '2px 8px',
            borderRadius: '10px',
          },
        }, tag),
      ),
    ),
    // Price
    createElement('div', {
      style: {
        display: 'flex',
        alignItems: 'baseline',
        gap: '8px',
        marginTop: '4px',
      },
    },
      createElement('span', {
        style: {
          fontSize: '20px',
          fontWeight: 700,
          color: '#e53e3e',
        },
      }, `¥${product.price.toLocaleString()}`),
      product.originalPrice
        ? createElement('span', {
          style: {
            fontSize: '13px',
            color: '#9ca3af',
            textDecoration: 'line-through',
          },
        }, `¥${product.originalPrice.toLocaleString()}`)
        : null,
    ),
  )
}

// ── CTA ────────────────────────────────────────────────────────────

function ProductCta({ product, index }: { product: Product; index: number }) {
  return createElement('div', {
    style: {
      padding: '0 14px 14px',
    },
  },
    createElement('button', {
      style: {
        width: '100%',
        padding: '8px 0',
        fontSize: '13px',
        fontWeight: 600,
        color: '#fff',
        backgroundColor: '#3b82f6',
        border: 'none',
        borderRadius: '8px',
        cursor: 'pointer',
      },
      onClick: () => {
        // Demo CTA — no real action
      },
    }, '查看详情'),
  )
}