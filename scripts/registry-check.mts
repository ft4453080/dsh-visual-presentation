/**
 * Verify render_html_page is registered in the REAL Agent Tool Registry.
 */
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { loadLayeredEnv } from '@deepseek-ai/dsh-app-boot'

const HARNESS_ROOT = process.env.DSH_HARNESS_ROOT
if (!HARNESS_ROOT) {
  console.error('DSH_HARNESS_ROOT is not set')
  process.exit(1)
}
const { runProfile } = await import(`${HARNESS_ROOT}/apps/cli/src/profile-boot.ts`)

const PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PATCH = `${PLUGIN_ROOT}/cordis.yml`
const { ctx } = await runProfile({
  environment: loadLayeredEnv('dsh'),
  profile: 'web',
  patchFiles: [PATCH],
  args: ['--port', '3084'],
})
// access the tool registry directly (host side)
const tools = ctx.tools as {
  get(name: string): { name: string; description?: string; parameters?: unknown; output?: unknown } | undefined
}
const mine = tools.get('render_html_page')
console.log('render_html_page found:', mine !== undefined)
if (mine) {
  console.log('name:', mine.name)
  console.log('description:', mine.description)
  console.log('parameters:', JSON.stringify(mine.parameters))
  console.log('output:', JSON.stringify(mine.output))
}
process.exit(0)
