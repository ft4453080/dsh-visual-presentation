/**
 * Visual Presentation Plugin — Integration driver.
 *
 * Boots the REAL DeepSeek Harness web profile, then executes the REAL
 * registered tools through the harness-native ToolRuntime path.
 *
 * Prerequisites:
 *   export DSH_HARNESS_ROOT=/path/to/deepseek-harness
 *
 * Usage (from the harness checkout, so @deepseek-ai resolves):
 *   DSH_HOME=<plugin>/.dsh-home \
 *   node --import tsx/esm <plugin>/integration-driver.mts --port 3083
 */
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { loadLayeredEnv } from '@deepseek-ai/dsh-app-boot'
import { CallId, createUserMessage } from '@deepseek-ai/dsh-llm'
import { setStorageRoot } from './src/html-storage.ts'

const HARNESS_ROOT = process.env.DSH_HARNESS_ROOT
if (!HARNESS_ROOT) {
  console.error('DSH_HARNESS_ROOT is not set. Export it to point at your deepseek-harness checkout.')
  process.exit(1)
}
const { runProfile } = await import(`${HARNESS_ROOT}/apps/cli/src/profile-boot.ts`)

const PLUGIN_ROOT = dirname(fileURLToPath(import.meta.url))
const PATCH = `${PLUGIN_ROOT}/cordis.yml`
const DATA_ROOT = `${PLUGIN_ROOT}/.dsh-data`

function argPort(args: string[]): number {
  const i = args.indexOf('--port')
  return i >= 0 ? Number(args[i + 1]) : 3083
}

/** `--no-seed` boots the profile only (restart/persistence-D mode). */
function noSeed(args: string[]): boolean {
  return args.includes('--no-seed')
}

/** `--multi-page` runs three page renders into ONE session (multi-node same-session test). */
function multiPage(args: string[]): boolean {
  return args.includes('--multi-page')
}

/** `--visual-demo` runs three visual blocks (summary, comparison, timeline) into ONE session. */
function visualDemo(args: string[]): boolean {
  return args.includes('--visual-demo')
}

/** `--product-demo` registers the product-recommendation skill and serves product images. */
function productDemo(args: string[]): boolean {
  return args.includes('--product-demo')
}

/** `--e2e` registers skill + image route, then serves (real Agent E2E). */
function e2eMode(args: string[]): boolean {
  return args.includes('--e2e')
}

/** `--order-demo` seeds order logistics cards directly (driver bypass, for development). */
function orderDemo(args: string[]): boolean {
  return args.includes('--order-demo')
}

/** `--order-e2e` registers both skills and serves (real Agent E2E for Phase 3). */
function orderE2eMode(args: string[]): boolean {
  return args.includes('--order-e2e')
}

/** `--benefit-demo` seeds benefit eligibility cards directly (driver bypass). */
function benefitDemo(args: string[]): boolean {
  return args.includes('--benefit-demo')
}

/** `--benefit-e2e` registers all three skills and serves (real Agent E2E for Phase 4). */
function benefitE2eMode(args: string[]): boolean {
  return args.includes('--benefit-e2e')
}

/** `--test-notice-demo` seeds test-notice cards to verify Extension API (no Skill needed). */
function testNoticeDemo(args: string[]): boolean {
  return args.includes('--test-notice-demo')
}

/** `--benefits-list-demo` seeds benefits list cards directly (driver bypass). */
function benefitsListDemo(args: string[]): boolean {
  return args.includes('--benefits-list-demo')
}

/** Execute one real render_html_page call into the given session (one turn). */
async function renderPage(
  ctx: { agents: { register(a: unknown): void; withInitiator<T>(a: unknown, fn: () => Promise<T>): Promise<T> } },
  session: never,
  agent: unknown,
  turn: number,
  callId: string,
  title: string,
  html: string,
): Promise<string> {
  // Correct surface cadence: turn/start BEFORE user/message, then execute.
  session.append('turn/start', { turn })
  session.append('user/message', createUserMessage({
    content: [{ type: 'text', text: `多页面任务 ${turn}：生成第 ${turn} 个页面` }],
    source: { kind: 'user' },
  }), { surfaceOp: 'append' })
  const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
    signal: new AbortController().signal,
    callId: CallId(callId),
    name: 'render_html_page',
    arguments: { title, html },
    agent,
  }))
  if (result.isError) {
    const err = result.error as { kind?: string; message?: string; detail?: unknown }
    throw new Error(`render failed: kind=${err?.kind ?? 'unknown'} message=${err?.message ?? JSON.stringify(result.error)}`)
  }
  return (result.value as { pageId: string }).pageId
}

async function main(): Promise<void> {
  const port = argPort(process.argv.slice(2))
  // Plugin HTML files live under the isolated data root (route + tool share
  // this module-level storage root in-process).
  setStorageRoot(`${DATA_ROOT}/html-pages`)

  const { ctx } = await runProfile({
    environment: loadLayeredEnv('dsh'),
    profile: 'web',
    patchFiles: [PATCH],
    args: [`--port`, String(port)],
  })

  if (noSeed(process.argv.slice(2))) {
    console.log(`[driver] --no-seed: serving on http://127.0.0.1:${port} (restart mode, no new sessions)`)
    return
  }

  // The real registered tool must be present.
  const tool = ctx.tools.get('render_html_page')
  console.log(`[driver] render_html_page registered: ${tool !== undefined}`)

  // ── execute render_html_page like the harness schedule tests do ──
  // A real turn opens with turn/start + the user's message (model-loop
  // decision-adjacent surface events — the model's *decision* to call the
  // tool is what we bypass here, never the tool execution itself).
  // Sessions are attached to a workspace so the sidebar list shows them.
  const workspace = await ctx.workspaceRegistry.create(PLUGIN_ROOT, 'HTML View Demo')
  console.log(`[driver] workspace: ${workspace.workspaceId} (${workspace.path})`)

  // ── multi-page mode: three pages in ONE session, distinct nodes/pageIds ──
  if (multiPage(process.argv.slice(2))) {
    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    console.log(`[driver] multi-page session: ${session.id}`)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    for (let n = 1; n <= 3; n += 1) {
      const pageId = await renderPage(
        ctx as never,
        session as never,
        agent,
        n,
        `call-multi-${n}`,
        `Multi Page ${n}`,
        demoHtml(n),
      )
      console.log(`[driver] multi-page ${n} -> pageId=${pageId}`)
    }
    console.log(`[driver] multi-page done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── visual-demo mode: three visual blocks in ONE session ──
  if (visualDemo(process.argv.slice(2))) {
    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    console.log(`[driver] visual-demo session: ${session.id}`)

    const visualTool = ctx.tools.get('render_visual')
    console.log(`[driver] render_visual registered: ${visualTool !== undefined}`)

    const blocks = [
      { type: 'summary' as const, title: '本周项目状态', data: demoSummary() },
      { type: 'comparison' as const, title: '方案比较', data: demoComparison() },
      { type: 'timeline' as const, title: '项目里程碑', data: demoTimeline() },
    ]

    for (let n = 0; n < blocks.length; n += 1) {
      const b = blocks[n]
      session.append('turn/start', { turn: n + 1 })
      session.append('user/message', createUserMessage({
        content: [{ type: 'text', text: `可视化任务 ${n + 1}：生成 ${b.type} 块` }],
        source: { kind: 'user' },
      }), { surfaceOp: 'append' })
      const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        signal: new AbortController().signal,
        callId: CallId(`call-visual-${n + 1}`),
        name: 'render_visual',
        arguments: { type: b.type, title: b.title, data: b.data },
        agent,
      }))
      if (result.isError) {
        console.error(`[driver] visual ${n + 1} failed:`, result.error)
      } else {
        console.log(`[driver] visual ${n + 1} -> blockId=${(result.value as { blockId: string }).blockId}`)
      }
    }
    console.log(`[driver] visual-demo done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── product-demo mode: register skill + serve images + seed product cards ──
  if (productDemo(process.argv.slice(2))) {
    // Register the product-recommendation skill
    const skillContent = `You are a product recommendation assistant for Lenovo laptops.

When a user asks for laptop recommendations, follow these steps:

1. Parse the user's requirements:
   - Budget range (min-max price)
   - Use case keywords (e.g., "开发", "办公", "游戏", "出差", "创作", "学习", "商务")

2. Match against the following mock product catalog:

| ID | Name | Price | Positioning | Suitable For |
|----|------|-------|-------------|--------------|
| P001 | 小新 Pro 14 2026 | ¥6,999 | 全能办公 | 开发、办公、学习、创作 |
| P002 | 小新 Air 14 | ¥4,999 | 轻薄便携 | 办公、学习、出差 |
| P003 | YOGA Air 14 | ¥8,999 | 高端创作 | 创作、设计、商务、演示 |
| P004 | ThinkPad X1 Carbon | ¥9,999 | 商务旗舰 | 商务、出差、办公 |
| P005 | ThinkBook 16+ | ¥6,499 | 大屏高效 | 办公、数据分析、开发 |
| P006 | 拯救者 Y7000P | ¥8,999 | 电竞性能 | 游戏、渲染、开发 |
| P007 | 拯救者 Y9000P | ¥11,999 | 旗舰电竞 | 游戏、3D渲染、视频剪辑 |
| P008 | 小新 Pro 16 2026 | ¥7,299 | 大屏全能 | 开发、办公、数据分析 |

Full product details (specs, tags, originalPrice, description, image) are available. Use the productId to reference them.

3. Filter by budget and keywords, then sort by relevance. Return up to 3 products.

4. Call \`render_product_recommendation\` with:
   - recommendation: a short summary explaining why these products were chosen
   - products: array of product objects with ALL fields (productId, name, positioning, description, specs, tags, price, originalPrice, image, suitableFor)

IMPORTANT: Always call render_product_recommendation after selecting products. The visual card is significantly better than a Markdown product list.`

    ctx.skills.register({
      name: 'product-recommendation',
      description: 'Recommend Lenovo laptops based on user budget and use case. Load this skill when the user asks for laptop/product recommendations.',
      whenToUse: 'Trigger when the user asks about laptop recommendations, product suggestions, or what to buy for specific needs.',
      content: skillContent,
      source: 'runtime',
      invocation: { modelInvocable: true, userInvocable: true },
    })
    console.log('[driver] product-recommendation skill registered')

    // Register route to serve product images
    const { registerImageRoute } = await import('./src/image-route.ts')
    registerImageRoute(ctx, PLUGIN_ROOT)
    console.log('[driver] product image route registered')

    // Seed 3 product recommendation cards programmatically (driver-bypass mode)
    // The real model chain would be: User Prompt → Agent → skill → render_product_recommendation
    // For demo purposes, we seed the cards directly so the visual result is visible.
    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    console.log(`[driver] product-demo session: ${session.id}`)

    const productTool = ctx.tools.get('render_product_recommendation')
    console.log(`[driver] render_product_recommendation registered: ${productTool !== undefined}`)

    const demos = [
      {
        rec: '根据你的预算（¥5,000–¥10,000）和开发/办公需求，为你推荐以下 3 款产品：',
        products: ['P001', 'P005', 'P008'],
      },
      {
        rec: '根据你的游戏需求和 ¥10,000 左右预算，为你推荐以下 3 款产品：',
        products: ['P006', 'P007', 'P001'],
      },
      {
        rec: '根据你的轻薄办公需求和 ¥8,000 左右预算，为你推荐以下 2 款产品：',
        products: ['P004', 'P002'],
      },
    ]

    for (let n = 0; n < demos.length; n += 1) {
      const d = demos[n]
      const products = d.products.map(id => MOCK_LOOKUP[id]).filter(Boolean)
      session.append('turn/start', { turn: n + 1 })
      session.append('user/message', createUserMessage({
        content: [{ type: 'text', text: DEMO_PROMPTS[n] }],
        source: { kind: 'user' },
      }), { surfaceOp: 'append' })
      const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        signal: new AbortController().signal,
        callId: CallId(`call-product-${n + 1}`),
        name: 'render_product_recommendation',
        arguments: { recommendation: d.rec, products },
        agent,
      }))
      if (result.isError) {
        console.error(`[driver] product ${n + 1} failed:`, result.error)
      } else {
        console.log(`[driver] product ${n + 1} -> blockId=${(result.value as { blockId: string }).blockId}`)
      }
    }
    console.log(`[driver] product-demo done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── e2e mode: register skill + image route, serve (real Agent E2E) ──
  if (e2eMode(process.argv.slice(2))) {
    // Register the product-recommendation skill
    const skillContent = `You are a product recommendation assistant for Lenovo laptops.

When a user asks for laptop recommendations, you MUST follow these steps:

1. Parse the user's requirements:
   - Budget range (min-max price)
   - Use case keywords (e.g., "开发", "办公", "游戏", "出差", "创作", "学习", "商务", "性能", "轻薄")

2. Match against the following mock product catalog:

| ID | Name | Price | Positioning | Suitable For |
|----|------|-------|-------------|--------------|
| P001 | 小新 Pro 14 2026 | ¥6,999 | 全能办公 | 开发、办公、学习、创作 |
| P002 | 小新 Air 14 | ¥4,999 | 轻薄便携 | 办公、学习、出差 |
| P003 | YOGA Air 14 | ¥8,999 | 高端创作 | 创作、设计、商务、演示 |
| P004 | ThinkPad X1 Carbon | ¥9,999 | 商务旗舰 | 商务、出差、办公 |
| P005 | ThinkBook 16+ | ¥6,499 | 大屏高效 | 办公、数据分析、开发 |
| P006 | 拯救者 Y7000P | ¥8,999 | 电竞性能 | 游戏、渲染、开发 |
| P007 | 拯救者 Y9000P | ¥11,999 | 旗舰电竞 | 游戏、3D渲染、视频剪辑 |
| P008 | 小新 Pro 16 2026 | ¥7,299 | 大屏全能 | 开发、办公、数据分析 |

Full product details (specs, tags, originalPrice, description, image, suitableFor) are available in the catalog. Use the productId to reference them.

3. Filter by budget and keywords, then sort by relevance. Return up to 3 products.

4. CRITICAL: After selecting products, you MUST call the \`render_product_recommendation\` tool with:
   - recommendation: a short summary (1-2 sentences) explaining why these products were chosen
   - products: array of product objects with ALL required fields

IMPORTANT RULES:
- The product cards are rendered natively by the tool — do NOT output a Markdown product list after calling the tool.
- After the tool succeeds, add only ONE brief sentence as a closing remark. Do not repeat product names, prices, or specs.
- If no products match, set products to [] and explain why in the recommendation text.`

    ctx.skills.register({
      name: 'product-recommendation',
      description: 'Recommend Lenovo laptops based on budget and use case. Use when the user asks for laptop recommendations, product suggestions, or what computer to buy for specific needs.',
      whenToUse: 'Trigger when the user asks about laptop recommendations, computer buying advice, product suggestions within a budget, or what device fits their work/gaming/portability needs.',
      content: skillContent,
      source: 'project-dsh',
      invocation: { modelInvocable: true, userInvocable: true },
    })
    console.log('[driver] product-recommendation skill registered for E2E')

    // Register route to serve product images
    const { registerImageRoute } = await import('./src/image-route.ts')
    registerImageRoute(ctx, PLUGIN_ROOT)
    console.log('[driver] product image route registered for E2E')

    console.log(`[driver] E2E mode: serving on http://127.0.0.1:${port}`)
    console.log('[driver] Open the browser, create a new chat, select qwen-plus or doubao-1.5-pro-32k model')
    console.log('[driver] Type: "推荐几款适合软件开发和日常办公的笔记本，预算 5000 到 10000 元。"')
    return
  }

  // ── order-demo mode: seed order logistics cards directly (driver bypass) ──
  if (orderDemo(process.argv.slice(2))) {
    const { registerImageRoute } = await import('./src/image-route.ts')
    registerImageRoute(ctx, PLUGIN_ROOT)

    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    console.log(`[driver] order-demo session: ${session.id}`)

    const orderTool = ctx.tools.get('render_order_logistics')
    console.log(`[driver] render_order_logistics registered: ${orderTool !== undefined}`)

    const { MOCK_ORDERS } = await import('./src/order-logistics/types.ts')
    const demoPrompts = [
      '帮我查一下订单 ORDER-20260823-001 现在到哪了？',
      '我的小新 Pro 14 订单今天能到吗？',
      '帮我看看我之前的 YOGA Air 14 订单物流。',
      '为什么我的拯救者还没到？',
    ]

    for (let n = 0; n < MOCK_ORDERS.length; n += 1) {
      const order = MOCK_ORDERS[n]
      session.append('turn/start', { turn: n + 1 })
      session.append('user/message', createUserMessage({
        content: [{ type: 'text', text: demoPrompts[n] }],
        source: { kind: 'user' },
      }), { surfaceOp: 'append' })
      const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        signal: new AbortController().signal,
        callId: CallId(`call-order-${n + 1}`),
        name: 'render_order_logistics',
        arguments: order as Record<string, unknown>,
        agent,
      }))
      if (result.isError) {
        console.error(`[driver] order ${n + 1} failed:`, result.error)
      } else {
        console.log(`[driver] order ${n + 1} -> blockId=${(result.value as { blockId: string }).blockId}`)
      }
    }
    console.log(`[driver] order-demo done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── order-e2e mode: register both skills, serve (real Agent E2E for Phase 3) ──
  if (orderE2eMode(process.argv.slice(2))) {
    // Register product-recommendation skill (keep Phase 2 working)
    const productSkillContent = `You are a product recommendation assistant for Lenovo laptops.

When a user asks for laptop recommendations, you MUST follow these steps:

1. Parse the user's requirements:
   - Budget range (min-max price)
   - Use case keywords (e.g., "开发", "办公", "游戏", "出差", "创作", "学习", "商务", "性能", "轻薄")

2. Match against the following mock product catalog:

| ID | Name | Price | Positioning | Suitable For |
|----|------|-------|-------------|--------------|
| P001 | 小新 Pro 14 2026 | ¥6,999 | 全能办公 | 开发、办公、学习、创作 |
| P002 | 小新 Air 14 | ¥4,999 | 轻薄便携 | 办公、学习、出差 |
| P003 | YOGA Air 14 | ¥8,999 | 高端创作 | 创作、设计、商务、演示 |
| P004 | ThinkPad X1 Carbon | ¥9,999 | 商务旗舰 | 商务、出差、办公 |
| P005 | ThinkBook 16+ | ¥6,499 | 大屏高效 | 办公、数据分析、开发 |
| P006 | 拯救者 Y7000P | ¥8,999 | 电竞性能 | 游戏、渲染、开发 |
| P007 | 拯救者 Y9000P | ¥11,999 | 旗舰电竞 | 游戏、3D渲染、视频剪辑 |
| P008 | 小新 Pro 16 2026 | ¥7,299 | 大屏全能 | 开发、办公、数据分析 |

3. Filter by budget and keywords, then sort by relevance. Return up to 3 products.

4. CRITICAL: After selecting products, you MUST call the \`render_product_recommendation\` tool.

IMPORTANT RULES:
- Do NOT output a Markdown product list after calling the tool.
- After the tool succeeds, add only ONE brief sentence as a closing remark.`

    ctx.skills.register({
      name: 'product-recommendation',
      description: 'Recommend Lenovo laptops based on budget and use case. Use when the user asks for laptop recommendations, product suggestions, or what computer to buy for specific needs.',
      whenToUse: 'Trigger when the user asks about laptop recommendations, computer buying advice, product suggestions within a budget, or what device fits their work/gaming/portability needs.',
      content: productSkillContent,
      source: 'project-dsh',
      invocation: { modelInvocable: true, userInvocable: true },
    })
    console.log('[driver] product-recommendation skill registered for order-e2e')

    // Register order-logistics skill
    const orderSkillContent = `You are an order logistics assistant for Lenovo e-commerce orders.

When a user asks about order status, delivery progress, package location, or estimated arrival, follow these steps:

1. Identify the order from these 4 available orders:

| 订单号 | 商品 | 状态 | 当前位置 | 预计送达 |
|--------|------|------|----------|----------|
| ORDER-20260823-001 | ThinkPad X1 Carbon | IN_TRANSIT | 上海转运中心 | 2026-08-25 |
| ORDER-20260820-002 | 小新 Pro 14 2026 | OUT_FOR_DELIVERY | 朝阳区配送站 | 2026-08-23 |
| ORDER-20260815-003 | YOGA Air 14 | DELIVERED | 已签收 | 2026-08-15 |
| ORDER-20260822-004 | 拯救者 Y7000P | EXCEPTION | 武汉中转站 | 2026-08-27 |

Matching rules:
- Exact or partial order ID match
- Product name mention (ThinkPad → 001, 小新 → 002, YOGA → 003, 拯救者/Y7000P → 004)
- Vague query ("我的订单") with no specific reference → ask which order, or if context is clear return the best match

2. CRITICAL: Call \`render_order_logistics\` with the full OrderLogisticsResult. Do NOT return a Markdown logistics list.

Pass the complete JSON data for the matched order:

ORDER-20260823-001 (ThinkPad X1 Carbon, IN_TRANSIT):
{"orderId":"ORDER-20260823-001","status":"IN_TRANSIT","product":{"productId":"P004","name":"ThinkPad X1 Carbon","image":"/product-images/laptop-business.svg"},"currentLocation":"上海转运中心","estimatedArrival":"2026-08-25","logistics":[{"time":"2026-08-21 10:32","title":"订单已提交","description":"订单已成功提交，等待仓库处理","status":"done"},{"time":"2026-08-21 16:15","title":"仓库已出库","description":"商品已完成拣货包装","status":"done","location":"北京仓储中心"},{"time":"2026-08-22 08:40","title":"到达转运中心","description":"包裹已到达上海转运中心","status":"done","location":"上海转运中心"},{"time":"2026-08-23 14:20","title":"运输中","description":"包裹已离开上海转运中心，正向目的地运输","status":"current","location":"上海转运中心"},{"title":"派送中","description":"快递员将为您派送","status":"pending"},{"title":"已签收","status":"pending"}]}

ORDER-20260820-002 (小新 Pro 14 2026, OUT_FOR_DELIVERY):
{"orderId":"ORDER-20260820-002","status":"OUT_FOR_DELIVERY","product":{"productId":"P001","name":"小新 Pro 14 2026","image":"/product-images/laptop-dev.svg"},"currentLocation":"朝阳区配送站","estimatedArrival":"2026-08-23","logistics":[{"time":"2026-08-18 09:00","title":"订单已提交","status":"done"},{"time":"2026-08-18 14:30","title":"仓库已出库","status":"done","location":"上海仓储中心"},{"time":"2026-08-19 10:00","title":"到达北京转运中心","status":"done","location":"北京转运中心"},{"time":"2026-08-20 08:15","title":"已到达配送站","description":"包裹已到达朝阳区配送站","status":"done","location":"朝阳区配送站"},{"time":"2026-08-23 09:30","title":"派送中","description":"快递员已取件，今日为您派送，请保持手机畅通","status":"current","location":"朝阳区"},{"title":"已签收","status":"pending"}]}

ORDER-20260815-003 (YOGA Air 14, DELIVERED):
{"orderId":"ORDER-20260815-003","status":"DELIVERED","product":{"productId":"P003","name":"YOGA Air 14","image":"/product-images/laptop-creative.svg"},"currentLocation":"已签收","estimatedArrival":"2026-08-15","logistics":[{"time":"2026-08-13 11:20","title":"订单已提交","status":"done"},{"time":"2026-08-13 17:00","title":"仓库已出库","status":"done","location":"北京仓储中心"},{"time":"2026-08-14 09:30","title":"到达转运中心","status":"done","location":"北京转运中心"},{"time":"2026-08-15 08:00","title":"已到达配送站","status":"done","location":"海淀区配送站"},{"time":"2026-08-15 14:20","title":"派送中","status":"done","location":"海淀区"},{"time":"2026-08-15 16:45","title":"已签收","description":"由本人签收，感谢您的购买！","status":"done"}]}

ORDER-20260822-004 (拯救者 Y7000P, EXCEPTION):
{"orderId":"ORDER-20260822-004","status":"EXCEPTION","product":{"productId":"P006","name":"拯救者 Y7000P","image":"/product-images/laptop-gaming.svg"},"currentLocation":"武汉中转站","estimatedArrival":"2026-08-27","exceptionReason":"途经地区遭遇强降雨，道路封闭，配送暂时延迟","logistics":[{"time":"2026-08-20 10:00","title":"订单已提交","status":"done"},{"time":"2026-08-20 16:00","title":"仓库已出库","status":"done","location":"成都仓储中心"},{"time":"2026-08-21 09:00","title":"到达武汉中转站","status":"done","location":"武汉中转站"},{"time":"2026-08-22 15:30","title":"配送异常","description":"强降雨导致道路封闭，配送延迟","status":"warning","location":"武汉中转站"},{"title":"恢复配送中","description":"天气恢复后将第一时间安排派送","status":"pending"},{"title":"已签收","status":"pending"}]}

3. After render_order_logistics succeeds, add ONE brief sentence only. Do NOT repeat the logistics details in text.`

    ctx.skills.register({
      name: 'order-logistics',
      description: 'Query Lenovo order shipping status and logistics timeline. Use when the user asks about order status, delivery progress, package location, expected arrival, or tracking information.',
      whenToUse: 'Trigger when the user asks about an order, shipment, delivery, package, logistics, tracking, 到哪了, 快递, 物流, 签收, 配送, 发货, or mentions an order number.',
      content: orderSkillContent,
      source: 'project-dsh',
      invocation: { modelInvocable: true, userInvocable: true },
    })
    console.log('[driver] order-logistics skill registered for order-e2e')

    const { registerImageRoute } = await import('./src/image-route.ts')
    registerImageRoute(ctx, PLUGIN_ROOT)
    console.log('[driver] image route registered for order-e2e')

    console.log(`[driver] order-e2e mode: serving on http://127.0.0.1:${port}`)
    console.log('[driver] Open the browser, create a new chat, select deepseek-v4-pro model')
    console.log('[driver] Demo A: "帮我查一下订单 ORDER-20260823-001 现在到哪了？"')
    console.log('[driver] Demo B: "我的小新 Pro 14 订单今天能到吗？"')
    console.log('[driver] Demo C: "帮我看看我之前的 YOGA Air 14 订单物流。"')
    console.log('[driver] Demo D: "为什么我的拯救者订单还没到？"')
    console.log('[driver] Negative: "物流系统通常是怎么设计的？"')
    return
  }

  // ── benefit-demo mode: seed all 6 cases (driver bypass, for development) ──
  if (benefitDemo(process.argv.slice(2))) {
    const { registerImageRoute } = await import('./src/image-route.ts')
    registerImageRoute(ctx, PLUGIN_ROOT)

    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    console.log(`[driver] benefit-demo session: ${session.id}`)

    const benefitTool = ctx.tools.get('render_benefit_eligibility')
    console.log(`[driver] render_benefit_eligibility registered: ${benefitTool !== undefined}`)

    const { MOCK_CASES } = await import('./src/benefit-eligibility/types.ts')
    const demoPrompts = [
      '我想买小新 Pro 14，开学季购机权益我能用吗？',
      'ThinkBook 16+ 能参加这个购机活动吗？我现在还需要做什么？',
      '拯救者 Y9000P 能使用这个开学季权益吗？',
      '我之前用过这个权益，现在买 YOGA Air 还能再用一次吗？',
      '小新 Air 14 的以旧换新补贴我有资格吗？',
      'ThinkPad X1 Carbon 能用学生专属优惠吗？',
    ]

    for (let n = 0; n < MOCK_CASES.length; n += 1) {
      const c = MOCK_CASES[n]
      session.append('turn/start', { turn: n + 1 })
      session.append('user/message', createUserMessage({
        content: [{ type: 'text', text: demoPrompts[n] }],
        source: { kind: 'user' },
      }), { surfaceOp: 'append' })
      const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        signal: new AbortController().signal,
        callId: CallId(`call-benefit-${n + 1}`),
        name: 'render_benefit_eligibility',
        arguments: c as Record<string, unknown>,
        agent,
      }))
      if (result.isError) {
        console.error(`[driver] benefit ${n + 1} failed:`, result.error)
      } else {
        const v = result.value as { blockId: string; outcome: string }
        console.log(`[driver] benefit ${n + 1} -> blockId=${v.blockId} outcome=${v.outcome}`)
      }
    }
    console.log(`[driver] benefit-demo done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── benefit-e2e mode: register all three skills, serve (real Agent E2E Phase 4) ──
  if (benefitE2eMode(process.argv.slice(2))) {
    // Product-recommendation skill
    const productSkillContent = `You are a product recommendation assistant for Lenovo laptops.
When a user asks for laptop recommendations, call \`render_product_recommendation\` after selecting up to 3 products.
Product catalog: P001=小新 Pro 14 2026 ¥6,999, P002=小新 Air 14 ¥4,999, P003=YOGA Air 14 ¥8,999, P004=ThinkPad X1 Carbon ¥9,999, P005=ThinkBook 16+ ¥6,499, P006=拯救者 Y7000P ¥8,999, P007=拯救者 Y9000P ¥11,999, P008=小新 Pro 16 2026 ¥7,299.
After the tool succeeds, add only ONE brief sentence.`

    ctx.skills.register({
      name: 'product-recommendation',
      description: 'Recommend Lenovo laptops based on budget and use case.',
      whenToUse: 'Trigger when user asks about laptop recommendations or product suggestions.',
      content: productSkillContent,
      source: 'project-dsh',
      invocation: { modelInvocable: true, userInvocable: true },
    })

    // Order-logistics skill
    const orderSkillContent = `You are an order logistics assistant. When a user asks about order status or delivery, call \`render_order_logistics\`.
Available orders: ORDER-20260823-001 ThinkPad X1 Carbon IN_TRANSIT 上海; ORDER-20260820-002 小新 Pro 14 OUT_FOR_DELIVERY 朝阳区; ORDER-20260815-003 YOGA Air 14 DELIVERED; ORDER-20260822-004 拯救者 Y7000P EXCEPTION 武汉.
Pass the full OrderLogisticsResult JSON. After tool succeeds, add ONE brief sentence only.`

    ctx.skills.register({
      name: 'order-logistics',
      description: 'Query Lenovo order shipping status and logistics timeline.',
      whenToUse: 'Trigger when user asks about order status, delivery, package location, or tracking.',
      content: orderSkillContent,
      source: 'project-dsh',
      invocation: { modelInvocable: true, userInvocable: true },
    })

    // Benefit-eligibility skill
    const benefitSkillContent = `You are a benefit eligibility assistant. When a user asks about promotion eligibility, benefits, or discounts, call \`render_benefit_eligibility\`.

Available cases (match by product name and/or benefit context):

CASE-001: 小新 Pro 14 2026 + 开学季购机权益 → ELIGIBLE
{"benefitId":"BENEFIT-XJ-2026","benefitName":"开学季购机权益","outcome":"ELIGIBLE","title":"你可以使用该权益","description":"当前账号和商品均满足开学季活动要求。","product":{"productId":"P001","name":"小新 Pro 14 2026"},"benefitValue":"立减 ¥800","validUntil":"2026-08-31"}

CASE-002: ThinkBook 16+ + 开学季购机权益 → BIND_REQUIRED
{"benefitId":"BENEFIT-XJ-2026","benefitName":"开学季购机权益","outcome":"BIND_REQUIRED","title":"还差一步即可使用","description":"当前商品符合活动要求，但需要先完成资格绑定才能使用权益。","product":{"productId":"P005","name":"ThinkBook 16+"},"benefitValue":"立减 ¥800","requirements":["完成开学季资格绑定"],"nextAction":{"label":"去完成资格绑定","action":"BIND"}}

CASE-003: 拯救者 Y9000P + 开学季购机权益 → NOT_ELIGIBLE
{"benefitId":"BENEFIT-XJ-2026","benefitName":"开学季购机权益","outcome":"NOT_ELIGIBLE","title":"当前无法使用该权益","description":"很抱歉，所选商品不在本次活动的权益范围内。","product":{"productId":"P007","name":"拯救者 Y9000P"},"reason":"游戏本系列不参与本次开学季购机权益活动"}

CASE-004: YOGA Air 14 + 开学季购机权益 → ALREADY_USED
{"benefitId":"BENEFIT-XJ-2026","benefitName":"开学季购机权益","outcome":"ALREADY_USED","title":"该权益已经使用","description":"每个账号限使用一次，该权益已于 2026-08-20 成功使用。","product":{"productId":"P003","name":"YOGA Air 14"},"usedAt":"2026-08-20"}

CASE-005: 小新 Air 14 + 以旧换新补贴 → ELIGIBLE
{"benefitId":"BENEFIT-HX-2026","benefitName":"以旧换新补贴","outcome":"ELIGIBLE","title":"你可以使用该权益","description":"账号已通过以旧换新资格认证，购买该商品可享受国家补贴。","product":{"productId":"P002","name":"小新 Air 14"},"benefitValue":"补贴 ¥2,000","validUntil":"2026-12-31"}

CASE-006: ThinkPad X1 Carbon + 学生专属优惠 → NOT_ELIGIBLE
{"benefitId":"BENEFIT-ST-2026","benefitName":"学生专属优惠","outcome":"NOT_ELIGIBLE","title":"当前无法使用该权益","description":"该权益仅限通过学生身份认证的账号使用。","product":{"productId":"P004","name":"ThinkPad X1 Carbon"},"reason":"当前账号尚未完成学生身份认证，无法使用学生专属权益"}

Matching: product name → find case; if multiple match, prefer 开学季 context unless user specifies otherwise.
CRITICAL: Call \`render_benefit_eligibility\` with the full JSON above. Do NOT return a Markdown eligibility list.
After tool succeeds, add ONE brief sentence only.`

    ctx.skills.register({
      name: 'benefit-eligibility',
      description: 'Check whether a user qualifies for a promotion, benefit, or discount. Returns one of four outcomes: eligible, requires prerequisite, not eligible, or already used.',
      whenToUse: 'Trigger when user asks about promotion eligibility, benefit qualification, whether a discount applies, why a benefit cannot be used, or what steps are needed to claim a benefit.',
      content: benefitSkillContent,
      source: 'project-dsh',
      invocation: { modelInvocable: true, userInvocable: true },
    })
    console.log('[driver] all three skills registered for benefit-e2e')

    const { registerImageRoute } = await import('./src/image-route.ts')
    registerImageRoute(ctx, PLUGIN_ROOT)

    console.log(`[driver] benefit-e2e mode: serving on http://127.0.0.1:${port}`)
    console.log('[driver] Open browser, create new chat, select deepseek-v4-pro')
    console.log('[driver] Demo A: "我想买小新 Pro 14，开学季购机权益我能用吗？"')
    console.log('[driver] Demo B: "ThinkBook 16+ 能参加这个购机活动吗？我还需要做什么？"')
    console.log('[driver] Demo C: "拯救者 Y9000P 能使用这个开学季权益吗？"')
    console.log('[driver] Demo D: "我之前用过这个权益，现在买 YOGA Air 还能再用一次吗？"')
    console.log('[driver] Negative: "电商系统一般怎么设计活动资格校验？"')
    return
  }

  // ── test-notice-demo: conformance extension verification (no Skill needed) ──
  if (testNoticeDemo(process.argv.slice(2))) {
    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    console.log(`[driver] test-notice-demo session: ${session.id}`)

    const noticeTool = ctx.tools.get('render_test_notice')
    console.log(`[driver] render_test_notice registered: ${noticeTool !== undefined}`)

    const notices = [
      { title: 'Extension API 验证', message: '这个通知卡片由 test-notice 扩展渲染，未修改任何 Presentation Core 文件。', level: 'success' },
      { title: '注意事项', message: '当新增展示类型时，只需创建扩展文件并在 client.ts 中注册，无需修改 Core switch 或 type union。', level: 'info' },
      { title: '警告示例', message: '这是 warning 级别通知，与 NOT_ELIGIBLE 业务结果视觉完全不同。', level: 'warning' },
    ]

    for (let n = 0; n < notices.length; n += 1) {
      session.append('turn/start', { turn: n + 1 })
      session.append('user/message', createUserMessage({
        content: [{ type: 'text', text: `测试通知 ${n + 1}` }],
        source: { kind: 'user' },
      }), { surfaceOp: 'append' })
      const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        signal: new AbortController().signal,
        callId: CallId(`call-notice-${n + 1}`),
        name: 'render_test_notice',
        arguments: notices[n] as Record<string, unknown>,
        agent,
      }))
      if (result.isError) {
        console.error(`[driver] notice ${n + 1} failed:`, result.error)
      } else {
        console.log(`[driver] notice ${n + 1} -> blockId=${(result.value as { blockId: string }).blockId}`)
      }
    }
    console.log(`[driver] test-notice-demo done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── benefits-list-demo: seed benefits list cards (driver bypass) ──
  if (benefitsListDemo(process.argv.slice(2))) {
    const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
    await workspace.attachSession(session.id)
    const agent = agentStub(session, session.id)
    ctx.agents.register(agent)
    console.log(`[driver] benefits-list-demo session: ${session.id}`)

    const benefitsTool = ctx.tools.get('render_benefits_list')
    console.log(`[driver] render_benefits_list registered: ${benefitsTool !== undefined}`)

    const mockBenefits = [
      {
        name: 'lzk门店测试使用1',
        type: '服务券',
        status: '可用',
        validity: '2026.02.28 18:17 至 2027.03.08 18:17',
        source: '会员权益',
        available: true,
        suggestion: '可在有效期内前往门店使用',
        actions: [
          { text: '立即使用', action: 'use_benefit' },
          { text: '查看详情', action: 'view_detail' },
        ],
      },
      {
        name: '优惠券已核销',
        type: '门店券',
        status: '不可用',
        validity: '2026.02.26 00:00 至 2026.04.30 23:59',
        source: '门店权益',
        available: false,
        reason: '已核销',
        suggestion: '该权益已使用，可联系客服咨询其他优惠',
        actions: [
          { text: '查看详情', action: 'view_detail' },
          { text: '联系客服', action: 'contact_service' },
        ],
      },
      {
        name: '联想商城商品券',
        type: '商品券',
        status: '可用',
        validity: '2026.03.01 至 2026.06.30',
        source: '促销活动',
        available: true,
        suggestion: '可在联想商城购买指定商品时使用',
        actions: [{ text: '立即使用', action: 'use_benefit' }],
      },
    ]

    session.append('turn/start', { turn: 1 })
    session.append('user/message', createUserMessage({
      content: [{ type: 'text', text: '帮我查一下我的权益' }],
      source: { kind: 'user' },
    }), { surfaceOp: 'append' })
    const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
      signal: new AbortController().signal,
      callId: CallId('call-benefits-list'),
      name: 'render_benefits_list',
      arguments: { benefits: mockBenefits },
      agent,
    }))
    if (result.isError) {
      console.error(`[driver] benefits-list failed:`, result.error)
    } else {
      console.log(`[driver] benefits-list -> blockId=${(result.value as { blockId: string }).blockId}`)
    }
    console.log(`[driver] benefits-list-demo done; serving on http://127.0.0.1:${port}`)
    return
  }

  // ── default: single HTML page per session (legacy) ──
  const session = ctx.sessions.create(undefined, { meta: { cwd: workspace.path } })
  await workspace.attachSession(session.id)
  console.log(`[driver] session: ${session.id} attached to workspace`)
  const agent = agentStub(session, session.id)
  ctx.agents.register(agent)
  session.append('turn/start', { turn: 1 })
  session.append('user/message', createUserMessage({
    content: [{ type: 'text', text: '生成一个静态数据页' }],
    source: { kind: 'user' },
  }), { surfaceOp: 'append' })
  const result = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
    signal: new AbortController().signal,
    callId: CallId('call-default'),
    name: 'render_html_page',
    arguments: {
      title: '默认页面',
      html: demoHtml(1),
    },
    agent,
  }))
  const status = result.isError ? `ERROR ${String(result.error)}` : `ok pageId=${(result.value as { pageId: string }).pageId}`
  console.log(`[driver] default page -> ${status}`)

  // Keep the server alive for the browser.
  console.log(`[driver] serving on http://127.0.0.1:${port} — waiting for browser`)
}

function demoHtml(n: number): string {
  const cards = Array.from({ length: 4 }, (_, i) => `
    <div class="card"><div class="num">${n}${i + 1}</div><div class="lbl">指标 ${i + 1}</div></div>`).join('')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>Page ${n}</title>
<style>
  body { font-family: system-ui, sans-serif; padding: 24px; background: #fafafa; }
  h1 { color: #1a3c6e; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
  .card { background: #fff; border: 1px solid #e0e0e0; border-radius: 8px; padding: 16px; text-align: center; }
  .num { font-size: 28px; font-weight: 700; color: #2f6fdf; }
  .lbl { font-size: 12px; color: #888; margin-top: 4px; }
  .bar { height: 12px; background: #eee; border-radius: 6px; overflow: hidden; margin: 8px 0; }
  .fill { height: 100%; width: 72%; background: linear-gradient(90deg, #2f6fdf, #5ea0ff); }
  table { border-collapse: collapse; width: 100%; margin: 16px 0; background: #fff; }
  th, td { border: 1px solid #e0e0e0; padding: 8px 12px; text-align: left; font-size: 13px; }
  th { background: #f0f4fa; }
</style></head>
<body>
  <h1>静态页面 Page ${n}</h1>
  <div class="grid">${cards}</div>
  <div>整体进度 <b>72%</b></div>
  <div class="bar"><div class="fill"></div></div>
  <table><tr><th>项目</th><th>状态</th></tr><tr><td>页面 ${n} 标题</td><td>正常</td></tr></table>
  <svg width="200" height="80" viewBox="0 0 200 80">
    <rect x="2" y="30" width="30" height="50" rx="4" fill="#2f6fdf"></rect>
    <rect x="44" y="20" width="30" height="60" rx="4" fill="#5ea0ff"></rect>
    <rect x="86" y="40" width="30" height="40" rx="4" fill="#bcd4ff"></rect>
    <rect x="128" y="10" width="30" height="70" rx="4" fill="#1a3c6e"></rect>
    <rect x="170" y="25" width="30" height="55" rx="4" fill="#7fb3ff"></rect>
  </svg>
</body></html>`
}

import type { Agent } from '@deepseek-ai/dsh-agent'
import { Inbox } from '@deepseek-ai/dsh-agent'
import type { UserMessage, InboxTarget } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import { Context } from '@deepseek-ai/cordis'

function agentStub(session: Session, id: string): Agent {
  const inbox = new Inbox(session, { inserted: () => {}, discarded: () => {}, claimed: () => {} })
  return {
    id,
    options: {},
    session,
    inbox,
    status: 'idle',
    ctx: new Context(),
    send(_m: UserMessage, _t: InboxTarget, _w: boolean) {},
    runMaintenance: (task: (s: AbortSignal) => Promise<unknown>) => task(new AbortController().signal),
    cancel() {},
    whenIdle: () => Promise.resolve(),
    followup() {},
    steer() {},
    inject() {},
  } as Agent
}

// ── Visual Demo Data ───────────────────────────────────────────────

function demoSummary(): Record<string, unknown> {
  return {
    title: '本周项目状态',
    metrics: [
      { label: '已完成', value: 8, trend: 'up' },
      { label: '进行中', value: 3, trend: 'flat' },
      { label: '风险', value: 2, trend: 'down' },
    ],
    progress: { label: '整体进度', value: 82 },
    items: [
      { text: 'API 联调完成', status: 'done' },
      { text: '测试环境部署', status: 'done' },
      { text: 'UAT 验证中', status: 'doing' },
      { text: '性能压测', status: 'warning' },
      { text: '正式上线', status: 'todo' },
    ],
  }
}

function demoComparison(): Record<string, unknown> {
  return {
    title: '方案比较',
    columns: [
      { name: '方案 A', items: [{ label: '开发周期', value: '1 周' }, { label: '成本', value: '低' }, { label: '扩展性', value: '中' }, { label: '维护', value: '简单' }] },
      { name: '方案 B', items: [{ label: '开发周期', value: '3 周' }, { label: '成本', value: '中' }, { label: '扩展性', value: '高' }, { label: '维护', value: '中等' }] },
      { name: '方案 C', items: [{ label: '开发周期', value: '6 周' }, { label: '成本', value: '高' }, { label: '扩展性', value: '很高' }, { label: '维护', value: '复杂' }] },
    ],
  }
}

function demoTimeline(): Record<string, unknown> {
  return {
    title: '项目里程碑',
    items: [
      { title: '方案确认', description: '技术方案评审通过，进入开发阶段', time: '8/10', status: 'done' },
      { title: '开发完成', description: '核心功能开发完毕，自测通过', time: '8/20', status: 'done' },
      { title: 'UAT 验证', description: '用户验收测试，收集反馈并修复', time: '8/25', status: 'doing' },
      { title: '性能压测', description: '第三方性能测试团队介入', time: '8/28', status: 'warning' },
      { title: '正式发布', description: '生产环境部署并开启全量', time: '9/01', status: 'todo' },
    ],
  }
}

// ── Product Demo Data ──────────────────────────────────────────────

const MOCK_LOOKUP: Record<string, Record<string, unknown>> = {
  P001: { productId: 'P001', name: '小新 Pro 14 2026', positioning: '全能办公', description: '兼顾性能与便携，适合开发、办公和轻度创作。2.8K OLED 屏幕，色彩精准。', specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.8K OLED'], tags: ['AI PC', '高分屏', '轻薄'], price: 6999, originalPrice: 7499, image: '/product-images/laptop-dev.svg', suitableFor: ['开发', '办公', '学习', '创作'] },
  P002: { productId: 'P002', name: '小新 Air 14', positioning: '轻薄便携', description: '极致轻薄，适合日常办公、学习和出差。续航出色，轻松应对全天使用。', specs: ['酷睿 Ultra 5', '16GB', '512GB SSD', '2.5K IPS'], tags: ['轻薄', '长续航', '性价比'], price: 4999, image: '/product-images/laptop-office.svg', suitableFor: ['办公', '学习', '出差'] },
  P003: { productId: 'P003', name: 'YOGA Air 14', positioning: '高端创作', description: '翻转触控屏，适合创作、演示和高端商务。精湛工艺，极致轻薄。', specs: ['酷睿 Ultra 9', '32GB', '1TB SSD', '2.8K OLED 触控'], tags: ['触控', '翻转', '高端'], price: 8999, originalPrice: 9499, image: '/product-images/laptop-creative.svg', suitableFor: ['创作', '设计', '商务', '演示'] },
  P004: { productId: 'P004', name: 'ThinkPad X1 Carbon', positioning: '商务旗舰', description: '经典商务旗舰，军工品质，键盘手感出众。适合高频出差和商务会议。', specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.8K IPS'], tags: ['商务', '军工', '耐用'], price: 9999, image: '/product-images/laptop-business.svg', suitableFor: ['商务', '出差', '办公'] },
  P005: { productId: 'P005', name: 'ThinkBook 16+', positioning: '大屏高效', description: '16 英寸大屏，适合多任务处理、数据分析和桌面办公。接口齐全。', specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.5K IPS'], tags: ['大屏', '接口全', '性价比'], price: 6499, originalPrice: 6999, image: '/product-images/laptop-large.svg', suitableFor: ['办公', '数据分析', '开发'] },
  P006: { productId: 'P006', name: '拯救者 Y7000P', positioning: '电竞性能', description: '高性能电竞本，畅玩 3A 大作。强劲散热，稳定高帧率。', specs: ['酷睿 i9-14HX', 'RTX 4060', '32GB', '1TB SSD', '2.5K 165Hz'], tags: ['电竞', '独显', '高刷'], price: 8999, originalPrice: 9499, image: '/product-images/laptop-gaming.svg', suitableFor: ['游戏', '渲染', '开发'] },
  P007: { productId: 'P007', name: '拯救者 Y9000P', positioning: '旗舰电竞', description: '旗舰电竞本，顶级性能释放。适合重度游戏玩家和 3D 创作者。', specs: ['酷睿 i9-14HX', 'RTX 4070', '32GB', '1TB SSD', '2.5K 240Hz'], tags: ['旗舰', '独显', '高刷', '性能'], price: 11999, image: '/product-images/laptop-gaming-pro.svg', suitableFor: ['游戏', '3D 渲染', '视频剪辑'] },
  P008: { productId: 'P008', name: '小新 Pro 16 2026', positioning: '大屏全能', description: '16 英寸大屏全能本，兼顾性能与便携。适合需要大屏的开发者。', specs: ['酷睿 Ultra 7', '32GB', '1TB SSD', '2.5K IPS'], tags: ['大屏', 'AI PC', '全能'], price: 7299, originalPrice: 7799, image: '/product-images/laptop-dev.svg', suitableFor: ['开发', '办公', '数据分析'] },
}

const DEMO_PROMPTS = [
  '推荐几款适合软件开发和日常办公的笔记本，预算 5000 到 10000 元。',
  '我主要玩游戏，预算 10000 左右，帮我推荐几款性能强的电脑。',
  '想买一台轻薄一点的电脑，主要出差办公，预算 8000 左右。',
]

void main()