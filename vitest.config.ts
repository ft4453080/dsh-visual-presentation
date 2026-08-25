/**
 * Vitest config for the Visual Presentation Plugin.
 *
 * Reads a static alias map (tests/harness-aliases.json, generated from the
 * DeepSeek Harness tsconfig.base.json paths map) so tests can import
 * @deepseek-ai/* packages from source.
 *
 * Prerequisites:
 *   export DSH_HARNESS_ROOT=/path/to/deepseek-harness
 *   tsx scripts/generate-config.mts   # generates tsconfig.json + harness-aliases.json
 *
 * Run from the harness checkout:
 *   cd $DSH_HARNESS_ROOT
 *   ./node_modules/.bin/vitest run --configLoader runner \
 *     --config $PLUGIN_ROOT/vitest.config.ts
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { defineConfig } from 'vitest/config'

const harnessRoot = process.env.DSH_HARNESS_ROOT
if (!harnessRoot) {
  throw new Error('DSH_HARNESS_ROOT is not set')
}

const pluginRoot = dirname(fileURLToPath(import.meta.url))

const aliases = JSON.parse(
  readFileSync(`${pluginRoot}/tests/harness-aliases.json`, 'utf-8'),
) as Record<string, string>

// Bare packages that only exist in the harness pnpm store (not hoisted).
const harnessNodeModules = `${harnessRoot}/node_modules`
aliases.react = `${harnessNodeModules}/.pnpm/react@18.3.1/node_modules/react`
aliases['react/jsx-runtime'] = `${harnessNodeModules}/.pnpm/react@18.3.1/node_modules/react/jsx-runtime`
aliases['react/jsx-dev-runtime'] = `${harnessNodeModules}/.pnpm/react@18.3.1/node_modules/react/jsx-dev-runtime`

export default defineConfig({
  resolve: {
    alias: aliases,
  },
  test: {
    include: [`${pluginRoot}/tests/**/*.spec.ts`],
    environment: 'node',
  },
})