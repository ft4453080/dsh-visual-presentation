/**
 * Visual Presentation Plugin — Host entry point.
 *
 * Registers:
 * 1. The web server route for serving HTML pages to the browser
 * 2. The render_html_page tool (free-form HTML escape hatch)
 * 3. Re-exports for all Presentation Tools (built-in + extensions)
 *
 * This plugin is loaded via the --patch mechanism:
 *   pnpm dsh web --patch ./cordis.yml
 */

import type { Context } from '@deepseek-ai/cordis'
import { registerHtmlRoute } from './html-storage.ts'

// Re-export tool so it can be loaded as a separate plugin
export { apply as toolApply, name as toolName, inject as toolInject } from './tool.ts'
// Re-export visual tool
export { apply as visualToolApply, name as visualToolName, inject as visualToolInject } from './visual-block/tool.ts'
// Re-export product recommendation tool
export { apply as productToolApply, name as productToolName, inject as productToolInject } from './product-recommendation/tool.ts'
// Re-export order logistics tool
export { apply as orderToolApply, name as orderToolName, inject as orderToolInject } from './order-logistics/tool.ts'
// Re-export benefit eligibility tool
export { apply as benefitToolApply, name as benefitToolName, inject as benefitToolInject } from './benefit-eligibility/tool.ts'
// Re-export test-notice tool (conformance extension)
export { apply as testNoticeToolApply, name as testNoticeToolName, inject as testNoticeToolInject } from './test-notice/tool.ts'
// Re-export benefits-list tool
export { apply as benefitsListToolApply, name as benefitsListToolName, inject as benefitsListToolInject } from './benefits-list/tool.ts'

export const name = 'html-view'
export const inject = ['webServer']

export function apply(ctx: Context): void {
  // Register the web server route for serving HTML pages
  ctx.effect(() => registerHtmlRoute(ctx), 'html-view: web route')
}