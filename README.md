# DeepSeek Harness Visual Presentation Plugin

> A lightweight **Skill Presentation Layer** for DeepSeek Harness that renders
> structured Skill results as native visual experiences beyond Markdown.

为 DeepSeek Harness 提供 Skill 结构化结果到 Native Visual Presentation 的轻量展示层。

---

## Status

**MVP** — core architecture verified, E2E chain proven, Extension API stable.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for current status, and
[KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for documented limitations.

---

## What This Plugin Does

```
User: "推荐几款适合软件开发的笔记本，预算 5000-10000"
  ↓
Harness Agent (deepseek-v4-pro)
  ↓
Skill (product-recommendation)
  ↓
Business Result (matched products)
  ↓
Business Presentation Tool (render_product_recommendation)
  ↓
Native React ProductCard × 3 → appears in browser chat
```

The result is **not** a Markdown list. It's a structured, theme-aware,
visually distinct Native React card rendered directly in the Harness chat.

---

## Three Presentation Layers

### 1. Markdown

Harness native. Default for all text responses — explanations, code, simple lists.

### 2. Native Presentation

Registered through the **Presentation Extension API**. Structured data → Native React.

**Built-in types:**

| Type | Purpose |
|------|---------|
| `summary` | Key-value summary cards with status indicators |
| `comparison` | Side-by-side comparison tables |
| `timeline` | Chronological event timelines |

**Example business extensions** (prove the Extension API across different data shapes):

| Extension | Data Shape | Proves |
|-----------|-----------|--------|
| `product-recommendation` | Collection (N items) | Multi-card layout, image + price + tags |
| `order-logistics` | Process (states + steps) | Timeline + status tracking |
| `benefit-eligibility` | Multi-outcome (4 branches) | Conditional rendering per outcome |

These business examples are **validation extensions** — they prove the
Presentation Layer works for different data morphologies. They are not the
plugin's business boundary.

### 3. HTML View

Free-form escape hatch. Renders agent-generated HTML/CSS in a sandboxed
`<iframe>`. No JavaScript execution. Use for complex pages that don't fit
a structured schema (dashboards, reports, rich data visualizations).

**Not the default.** Prefer Native Presentation when the data has a clear schema.

---

## Architecture

```
User
 ↓
Harness Agent
 ↓
Skill
 ↓
Business Result
 ↓
Business Presentation Tool
 ↓
defineVisualTool() factory
 ↓
Host Presentation Registry
 ↓
appendVisualBlock()
 ↓
visual-view/block event
 ↓
Conversation Node
 ↓
Client Presentation Registry
 ↓
Native React Renderer
 ↓
Harness Chat

  ── Independent path ──

render_html_page → HTML Storage → sandboxed iframe
```

### Core Boundary

**Presentation Core knows nothing about** Product, Order, Benefit, or any
specific business domain. Core only handles:

- Presentation type registration (host registry)
- Renderer dispatch (client registry)
- Event envelope (`visual-view/block`)
- `appendVisualBlock()` helper
- `defineVisualTool()` factory

**Business extensions** own their schema, validator, renderer, and tool
— all in their own `src/<name>/` directory. Core files are never modified
to add a new type.

See [PRESENTATION_CORE_BOUNDARY.md](PRESENTATION_CORE_BOUNDARY.md) for the full boundary specification.

---

## Quick Start

### Prerequisites

- DeepSeek Harness checkout at a known path
- Node.js ≥ 18
- pnpm

### First-time Setup

```sh
export DSH_HARNESS_ROOT=/path/to/deepseek-harness
bash setup.sh
```

This generates `tsconfig.json`, `tests/harness-aliases.json`, and builds the
client bundle (`lib/client.js`).

### Start the Harness with the Plugin

```sh
cd $DSH_HARNESS_ROOT
DSH_HOME=$PLUGIN_ROOT/.dsh-home \
  node --import tsx/esm $PLUGIN_ROOT/integration-driver.mts --port 3083 --benefit-e2e
```

Open `http://127.0.0.1:3080` and start a session.

### Run Tests

```sh
cd $DSH_HARNESS_ROOT
./node_modules/.bin/vitest run --configLoader runner \
  --config $PLUGIN_ROOT/vitest.config.ts
```

**196 tests, 0 failures.**

---

## How to Add a Native Presentation

1. Define your typed data contract + validator (`src/<name>/types.ts`)
2. Implement your Native React renderer (`src/<name>/client.ts`)
3. Register the renderer (`src/<name>/extension.ts`)
4. Create your business tool with the factory (`src/<name>/tool.ts`)
5. Wire up the composition root (4 lines across `src/client.ts`, `src/index.ts`, `cordis.yml`, `package.json`)

**Zero Presentation Core changes required.**

Full walkthrough with code examples: [PRESENTATION_EXTENSION_GUIDE.md](PRESENTATION_EXTENSION_GUIDE.md)

The `test-notice` extension is the minimal conformance example — use it as a
starting template for new types.

---

## Documentation

### Core Docs

| Document | Content |
|----------|---------|
| [README.md](README.md) | This file — overview, architecture, quick start |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Current product status and direction |
| [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) | Documented limitations and blockers |
| [ARCHITECTURE_CHECKPOINT.md](ARCHITECTURE_CHECKPOINT.md) | Phase 7 analysis — goal achievement, architecture decisions |
| [PRESENTATION_CORE_BOUNDARY.md](PRESENTATION_CORE_BOUNDARY.md) | What belongs to Core vs Extensions |
| [PRESENTATION_EXTENSION_GUIDE.md](PRESENTATION_EXTENSION_GUIDE.md) | Step-by-step: add a new Native Presentation |
| [PRESENTATION_TOOL_FACTORY.md](PRESENTATION_TOOL_FACTORY.md) | `defineVisualTool()` factory design and API |
| [MINIMAL_PRESENTATION_SDK.md](MINIMAL_PRESENTATION_SDK.md) | Phase 5 SDK extraction rationale |
| [MVP_RELEASE_CHECKLIST.md](MVP_RELEASE_CHECKLIST.md) | MVP closure checklist |

### Historical Validation

| Document | Content |
|----------|---------|
| [PRODUCT_RECOMMENDATION_E2E.md](PRODUCT_RECOMMENDATION_E2E.md) | Skill → Native Product Card E2E verification |
| [ORDER_LOGISTICS_DEMO.md](ORDER_LOGISTICS_DEMO.md) | Order logistics demo and validation |
| [BENEFIT_ELIGIBILITY_DEMO.md](BENEFIT_ELIGIBILITY_DEMO.md) | Benefit eligibility demo and validation |
| [PHASE5_REPORT.md](PHASE5_REPORT.md) | Phase 5: Extension API extraction |
| [PHASE6_REPORT.md](PHASE6_REPORT.md) | Phase 6: Tool Factory migration |
| [HTML_VIEW_V01.md](HTML_VIEW_V01.md) | Original HTML View v0.1 architecture |

### Archived

| Directory | Status |
|-----------|--------|
| [evaluation/](evaluation/) | Archived — Phase 1.2/1.3 tool selection research |
| [spike-reference/](spike-reference/) | Phase 0 spike, preserved as reference |

---

## Security

- **HTML View**: sandboxed `<iframe>` with strict CSP. No JavaScript, no
  same-origin access, no form submission.
- **Native Presentation**: React components use Harness CSS variables.
  No remote resource loading. No arbitrary HTML injection.
- **Local/single-user**: Current security model assumes local loopback usage.
  Not hardened for multi-user deployment.

---

## Future Directions

Potential directions, **not an active roadmap**. All are evidence-driven only:

- **Interaction** — real CTA callbacks (currently visual-only buttons)
- **Streaming / Update** — incremental card rendering, card replacement
- **Artifact integration** — if Harness adds Artifact support
- **Standards compatibility** — A2UI, MCP (only if concrete use cases emerge)
- **Harness compatibility** — Cold Persistence, multi-model support

No version numbers or timelines are assigned. Development resumes only when
real usage produces a concrete UX or compatibility need.

---

## Harness Core Changes

**NONE.** This plugin has never modified the DeepSeek Harness source tree.
All functionality is delivered through the `--patch` overlay mechanism.

---

## Legacy Note

This project was originally named `@deepseek-ai/dsh-html-view` and started as
an HTML-only page renderer. It has since evolved into a general Visual
Presentation Plugin with Native React card support, a Presentation Extension
API, and a Tool Factory.

**Package rename deferred.** The internal package name `@deepseek-ai/dsh-html-view`
is retained for now — renaming caused harness plugin resolution issues during
MVP Closure. The **project name** is "DeepSeek Harness Visual Presentation Plugin".
The **legacy package name** is `@deepseek-ai/dsh-html-view`.