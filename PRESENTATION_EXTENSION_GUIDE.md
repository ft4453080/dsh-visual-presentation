# Presentation Extension Guide

> How to add a new Native Presentation Card to the plugin
> without touching Presentation Core.

Using `test-notice` as the running example.

---

## Step 1 — Define your Result type and validator

```typescript
// src/my-extension/types.ts
import { isString, isObject } from '../utils/type-guards.ts'

export interface MyResult {
  title: string
  body: string
}

export function validateMyResult(data: unknown): MyResult {
  if (!isObject(data)) throw new Error('data must be an object')
  if (!isString(data.title) || !data.title) throw new Error('title is required')
  if (!isString(data.body)) throw new Error('body is required')
  return data as MyResult
}
```

Nothing here knows about Presentation Core, registries, or React.

---

## Step 2 — Implement your Native React Renderer

```typescript
// src/my-extension/client.ts
import { createElement, type ReactNode } from 'react'
import type { MyResult } from './types.ts'

export function MyView({ data }: { data: MyResult }): ReactNode {
  return createElement('div', {
    style: {
      border: '1px solid var(--dsw-alias-border-primary, #e0e0e0)',
      borderRadius: '8px',
      padding: '16px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    },
  },
    createElement('strong', {}, data.title),
    createElement('p', { style: { marginTop: '8px' } }, data.body),
  )
}
```

Pure React component. No registry imports. No framework knowledge.

---

## Step 3 — Register your renderer (client side)

```typescript
// src/my-extension/extension.ts
import { createElement } from 'react'
import { registerPresentationRenderer } from '../presentation-core/client-registry.ts'
import { MyView } from './client.ts'
import type { MyResult } from './types.ts'

registerPresentationRenderer<MyResult>(
  'my-extension',              // must match your tool's type string
  (data) => createElement(MyView, { data }),
)
```

This file is imported for its side effect. No return value needed.

---

## Step 4 — Create your Presentation Tool (Factory)

> Phase 6+: Use `defineVisualTool` to eliminate the ~28 lines of Cordis/defineTool
> boilerplate. The factory handles `registerPresentationType`, `defineTool` wrapper,
> `output.schema`/`render`/`presentationMeta`, `agent` guard, and `appendVisualBlock`.

```typescript
// src/my-extension/tool.ts
import { defineVisualTool } from '../presentation-core/tool-factory.ts'
import { validateMyResult } from './types.ts'
import type { MyResult } from './types.ts'

export const { name, inject, apply } = defineVisualTool<MyResult>({
  serviceName: 'my-extension-tool',
  toolName: 'render_my_extension',
  presentationType: 'my-extension',
  validate: validateMyResult,

  description: 'Render a my-extension card.',
  parameters: {
    title: { type: 'string', required: true },
    body: { type: 'string', required: true },
  },

  execute(args) {
    const data: MyResult = {
      title: args.title as string,
      body: args.body as string,
    }
    validateMyResult(data)
    return { title: data.title, data, message: 'Rendered.' }
  },

  successText: 'Rendered.',
  presentCallTitle: 'My Extension',
  presentCallRawInput: (args) => String(args.title),
})
```

**What the factory handles for you:**
- `name`, `inject`, `apply` exports
- `registerPresentationType` call
- `defineTool` wrapper with `output.schema`/`render`/`presentationMeta`
- `agent` undefined guard → `{ success: false, blockId: '', message: '...' }`
- `appendVisualBlock` call → `{ success: true, blockId, message, ...extra }`
- `presentCall` base structure

**What you keep:** description, parameters, execute body (build + validate data), extra fields.

---

## Step 5 — Wire up the composition root

**Client side** — add one import to `src/client.ts`:
```typescript
import './my-extension/extension.ts'   // registers renderer as side effect
```

**Host side** — add one re-export to `src/index.ts`:
```typescript
export { apply as myToolApply, name as myToolName, inject as myToolInject } from './my-extension/tool.ts'
```

**Cordis manifest** — add one entry to `cordis.yml`:
```yaml
- id: my-extension-tool
  name: '@deepseek-ai/dsh-html-view/my-extension-tool'
```

**Package exports** — add one entry to `package.json`:
```json
"./my-extension-tool": "./src/my-extension/tool.ts"
```

---

## Step 6 — Write your Skill (optional)

If you want an Agent to call your tool, register a Skill in the integration driver:

```typescript
ctx.skills.register({
  name: 'my-skill',
  description: 'Use when the user asks about X.',
  whenToUse: 'Trigger when ...',
  content: `... instructions including: call render_my_extension ...`,
  source: 'project-dsh',
  invocation: { modelInvocable: true, userInvocable: true },
})
```

---

## What you did NOT touch

| File | Changed? |
|------|----------|
| `src/visual-block/types.ts` | ✗ |
| `src/visual-block/client.ts` | ✗ |
| `src/types.ts` | ✗ |
| `src/presentation-core/host-registry.ts` | ✗ |
| `src/presentation-core/client-registry.ts` | ✗ |
| `src/presentation-core/append.ts` | ✗ |

**Presentation Core is stable. Only composition root and config files change.**
