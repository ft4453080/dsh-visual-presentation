# Presentation Core Boundary

> Defines which files belong to Presentation Core, which to Business Extensions,
> and what Composition Root wires together.

---

## Presentation Core

Files that belong to Core — they know nothing about specific business domains.

### `src/presentation-core/`
| File | Role |
|------|------|
| `host-registry.ts` | Host-side type + validator registry. Register/validate/lookup. |
| `client-registry.ts` | Client-side renderer registry. Register/lookup Native React renderers. |
| `append.ts` | `appendVisualBlock()` helper — blockId + session.append. |
| `tool-factory.ts` | `defineVisualTool()` factory — eliminates ~28 lines of Cordis/defineTool boilerplate per tool. |

**Core contracts:**
- Accepts any `string` as a type identifier
- Stores validators as `(unknown) => unknown`
- Stores renderers as `(unknown) => ReactNode`
- Throws on duplicate registration
- Returns `undefined` for unknown types (safe fallback)

### `src/visual-block/`
| File | Role |
|------|------|
| `types.ts` | `VisualBlockType = string`, `generateBlockId`, built-in validators |
| `client.ts` | `visualBlockDefinition`, `VisualBlockView`, built-in renderers (summary/comparison/timeline). Uses renderer registry for all other types. |
| `tool.ts` | `render_visual` — built-in multi-type tool for summary/comparison/timeline |

**Core decisions:**
- `VisualBlockType` is `string` — open for extensions without Core modification
- `VisualBlockEventData.data` is `unknown` — extensions own their schema
- `VisualBlockChatData.data` is `unknown` — renderers own their type narrowing
- `VisualBlockView` checks registry first, falls through to built-in switch

### `src/types.ts`

Session event type declarations. `visual-view/block` uses `VisualBlockEventData` with `data: unknown`.

### `src/html-storage.ts`, `src/image-route.ts`, `src/tool.ts`

HTML View (render_html_page). Independent free-form path — not in the Presentation registry.

---

## Built-in Presentations

Summary, Comparison, Timeline are the plugin's own presentations.  
They live in `src/visual-block/client.ts` as the remaining switch cases.  
They could be migrated to the registry in a future step (low priority).

---

## Business Extensions

Each business scenario is fully self-contained. No file outside the extension's own directory knows about its business schema.

### `src/product-recommendation/`
| File | Role |
|------|------|
| `types.ts` | `RecommendationResult`, `MOCK_PRODUCTS`, `recommend()`, `validateProductRecommendation()` |
| `tool.ts` | `render_product_recommendation` — uses `defineVisualTool` factory (Phase 6) |
| `client.ts` | `ProductRecommendationView` — Native React component |
| `extension.ts` | Client registration: `registerPresentationRenderer('product-recommendation', ...)` |

### `src/order-logistics/`
Same pattern — `OrderLogisticsResult`, `render_order_logistics`, `OrderLogisticsView`, `extension.ts`, factory-based tool.

### `src/benefit-eligibility/`
Same pattern — `BenefitEligibilityResult`, `render_benefit_eligibility`, `BenefitEligibilityView`, `extension.ts`, factory-based tool.

---

## Conformance Extension

### `src/test-notice/`
| File | Role |
|------|------|
| `types.ts` | `TestNoticeData`, `validateTestNotice` |
| `client.ts` | `TestNoticeView` |
| `extension.ts` | `registerPresentationRenderer('test-notice', ...)` |
| `tool.ts` | `render_test_notice` — uses `defineVisualTool` factory (Phase 6) |

**Purpose:** Proves the Extension API works without Core modification.

---

## Free-form Presentation

### `src/tool.ts` + `src/html-storage.ts`

`render_html_page` stores HTML on disk and serves via HTTP. The browser iframe renders it (sandboxed). This is NOT in the Presentation registry because:
- The "data" is a bytestream, not a structured JSON payload
- The renderer is an iframe, not a Native React component
- It predates and is orthogonal to the registry model

---

## Composition Root

### `src/client.ts` — Client composition root

Imports extension modules as side effects to populate the renderer registry:
```typescript
import './product-recommendation/extension.ts'
import './order-logistics/extension.ts'
import './benefit-eligibility/extension.ts'
import './test-notice/extension.ts'
```

### `src/index.ts` — Host composition root (re-exports)

Re-exports each tool module so Cordis can load them as separate services.
Each tool's `apply()` registers its type in the host registry on startup.

### `cordis.yml` — Plugin service manifest

Lists all Cordis service IDs and their module paths. Adding a new extension requires:
1. One new `- id: ... name: ...` entry
2. One new export in `package.json`
3. That's it — no Core changes

---

## What Is NOT in Core

| Concept | Where it lives |
|---------|---------------|
| Product schema | `product-recommendation/types.ts` |
| Order timeline | `order-logistics/types.ts` |
| Benefit outcome | `benefit-eligibility/types.ts` |
| Business validators | Each extension's `types.ts` |
| Native renderers | Each extension's `client.ts` |
| Type string literals | Each extension (e.g., `'product-recommendation'`) |
| Skill content | `integration-driver.mts` (at runtime) |
| Tool parameters | Each extension's `tool.ts` |

---

## Adding a New Extension: Files Touched

| File | Change | Core? |
|------|--------|-------|
| `src/<name>/types.ts` | New file | ✗ |
| `src/<name>/client.ts` | New file | ✗ |
| `src/<name>/extension.ts` | New file | ✗ |
| `src/<name>/tool.ts` | New file | ✗ |
| `src/client.ts` | +1 import line | Composition root |
| `src/index.ts` | +1 re-export | Composition root |
| `cordis.yml` | +1 service entry | Config |
| `package.json` | +1 export entry | Config |

**Presentation Core** (`visual-block/types.ts`, `visual-block/client.ts`, `types.ts`, `presentation-core/*`):
**zero changes required.**
