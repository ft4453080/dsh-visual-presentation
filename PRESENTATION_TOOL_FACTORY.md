# Presentation Tool Factory

## Motivation

After Phase 5 produced three business tools (product/order/benefit) plus one
conformance tool (test-notice), each contained ~28 lines of identical framework
glue that had nothing to do with the business:

| Stable boilerplate per tool | Lines |
|-----------------------------|-------|
| `export const inject = ['tools']` | 1 |
| `export const name = '...'` + `const TOOL_NAME` | 2 |
| `export function apply(ctx) { registerPresentationType; ctx.tools.register(defineTool({` | 4 |
| `output.schema` base (success/blockId/message) | 8 |
| `output.render` + `output.presentationMeta` | 8 |
| Agent undefined guard | 5 |
| `appendVisualBlock(...)` call | 1 |
| `}))` + `}` closing | 3 |
| **Total per tool** | **~32** |
| **Four tools combined** | **~128** |

Zero of these lines contain business logic.

## Stable Repetition

The following is **identical** across all four tools (pre-factory):

```typescript
export const inject = ['tools']
export const name = '...'

export function apply(ctx: Context): void {
  registerPresentationType<T>(type, validate)
  ctx.tools.register(defineTool({
    name: TOOL_NAME,
    // ...
    output: {
      schema: { type: 'object', properties: { success, blockId, message } },
      render: (_args, value) => value.success ? [text] : [errorText],
      presentationMeta: (_args, value) => ({ status }),
    },
    async execute(args, exec) {
      // ... business build data ...
      const agent = exec.agent
      if (agent === undefined) {
        return { success: false, blockId: '', message: '...' }
      }
      const blockId = appendVisualBlock(agent.session, type, title, data)
      return { success: true, blockId, message, ...extra }
    },
    presentCall(args) {
      return { card: 'generic', title, kind: 'read', rawInput }
    },
  }))
}
```

## Non-Goals

The factory does NOT absorb:
- Tool `description` (business contract with the model)
- Tool `parameters` schema (business contract)
- Business data construction from args (business logic)
- Calling the specific validator (business concern, done inside `execute`)
- Business-specific extra result fields (`productCount`, `orderId`, `outcome`)
- Renderer implementation (belongs to extension client)

## API

```typescript
// src/presentation-core/tool-factory.ts

export function defineVisualTool<TData>(config: VisualToolConfig<TData>): VisualToolPlugin

export interface VisualToolConfig<TData> {
  serviceName: string           // Cordis service name
  toolName: string              // model-facing tool name
  presentationType: string      // host registry key
  validate: (data: unknown) => TData
  description: string
  parameters: Record<string, unknown>
  execute: (args: Record<string, unknown>) => {
    title: string               // used in visual-view/block event title
    data: TData                 // the presentation payload
    extra?: Record<string, unknown>   // merged into success result
    message?: string            // overrides successText in the result
  } | Promise<{...}>
  successText: string           // model-visible success text
  presentCallTitle: string
  presentCallRawInput?: (args: Record<string, unknown>) => string
}

export interface VisualToolPlugin {
  readonly name: string
  readonly inject: string[]
  apply: (ctx: Context) => void
}
```

**Usage:**
```typescript
export const { name, inject, apply } = defineVisualTool<MyData>({
  serviceName: 'my-tool',
  toolName: 'render_my_tool',
  presentationType: 'my-type',
  validate: validateMyData,
  description: '...',
  parameters: { ... },
  execute(args) {
    const data = { ... }
    validateMyData(data)
    return { title: '...', data, extra: { myField: data.x }, message: '...' }
  },
  successText: 'Rendered.',
  presentCallTitle: 'My Tool',
})
```

## Type Safety

`TData` is the business data type. The factory:
- Calls `config.validate(data: unknown) => TData` — registered in host registry
- Passes `data: TData` to `appendVisualBlock` as `unknown` (Core sees it as opaque)
- Business `execute` returns `data: TData` with full TypeScript checking

The `extra` fields are `Record<string, unknown>` — intentionally loose since they
represent the tool-result supplement, not the presentation data itself.

## Validation

`registerPresentationType(presentationType, validate)` is called **once** inside
`apply()`. The registry is the single source of truth.

The business `execute` also calls `validate(data)` directly for TypeScript narrowing.
This is intentional: the execute function needs the typed result. The double call is
harmless (validation is a pure function).

## Append

The factory calls `appendVisualBlock(agent.session, type, title, data)` internally.
`appendVisualBlock` remains the Core primitive and is NOT bypassed.

## Business Result

The factory constructs:
```typescript
{ success: true, blockId, message, ...(payload.extra ?? {}) }
```

The `extra` object lets each tool add business-specific fields:
- Product: `{ productCount: N }`
- Order: `{ orderId: '...' }`
- Benefit: `{ outcome: '...' }`

The factory never names these fields; they come from the business execute.

## Migration Results

| Tool | Before (lines) | After (lines) | Saved |
|------|---------------|--------------|-------|
| render_product_recommendation | 135 | 75 | 60 |
| render_order_logistics | 170 | 100 | 70 |
| render_benefit_eligibility | 190 | 100 | 90 |
| render_test_notice | 80 | 48 | 32 |
| **Total** | **575** | **323** | **252** |

Lines removed are 100% framework glue — no business logic was changed.

## Error Handling

| Error | Behavior |
|-------|----------|
| Business `execute` throws | Exception propagates — tool returns Harness error response |
| Agent undefined | Returns `{ success: false, blockId: '', message: 'Tool executed outside...' }` |
| `appendVisualBlock` fails | Exception propagates |

## Tests

`tests/tool-factory.spec.ts` — 11 tests covering:
- Plugin descriptor shape
- `apply()` registers type in host registry
- `apply()` registers tool with ctx.tools
- Agent undefined → fail result
- Agent present → success result with blockId
- Extra fields merged into result
- presentCall structure
- Factory does not know business types
- Two tools coexist

## Browser Regression

All four tools behave identically after migration. The factory only changes
where the framework glue lives, not what it does. Browser smoke on localhost:3084
with `--benefit-e2e` and `--test-notice-demo` modes confirms no regression.
