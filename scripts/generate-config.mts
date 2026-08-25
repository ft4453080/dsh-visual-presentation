#!/usr/bin/env tsx
/**
 * Generate tsconfig.json and tests/harness-aliases.json from the
 * DeepSeek Harness checkout.
 *
 * Usage:
 *   DSH_HARNESS_ROOT=/path/to/deepseek-harness tsx scripts/generate-config.mts
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HARNESS_ROOT = process.env.DSH_HARNESS_ROOT
if (!HARNESS_ROOT) {
  console.error('DSH_HARNESS_ROOT is not set. Export it to point at your deepseek-harness checkout.')
  process.exit(1)
}

const PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

// Simple JSONC → JSON converter: strips comments and trailing commas.
// Avoids external dependencies for portability.
function jsoncToJson(input: string): string {
  let out = ''
  let inString = false
  let inLineComment = false
  let inBlockComment = false
  let prev = ''
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    const next = input[i + 1] ?? ''

    if (inLineComment) {
      if (ch === '\n') { inLineComment = false; out += ch }
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++ }
      continue
    }
    if (inString) {
      out += ch
      if (ch === '"' && prev !== '\\') inString = false
      prev = ch
      continue
    }

    if (ch === '"') { inString = true; out += ch; prev = ch; continue }
    if (ch === '/' && next === '/') { inLineComment = true; i++; continue }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue }

    // Skip trailing commas before ] or }
    if (ch === ',' && (next === ']' || next === '}')) continue

    out += ch
    prev = ch
  }
  return out
}

// ── 1. Generate tsconfig.json ──────────────────────────────────────

const template = readFileSync(resolve(PLUGIN_ROOT, 'tsconfig.template.json'), 'utf-8')
const tsconfig = template.replace(/\{\{DSH_HARNESS_ROOT\}\}/g, HARNESS_ROOT)
writeFileSync(resolve(PLUGIN_ROOT, 'tsconfig.json'), tsconfig, 'utf-8')
console.log('[generate-config] tsconfig.json generated')

// ── 2. Generate tests/harness-aliases.json ─────────────────────────

const baseTsconfigPath = resolve(HARNESS_ROOT, 'tsconfig.base.json')
if (!existsSync(baseTsconfigPath)) {
  console.error(`[generate-config] tsconfig.base.json not found at ${baseTsconfigPath}`)
  process.exit(1)
}

const raw = readFileSync(baseTsconfigPath, 'utf-8')
const baseTsconfig = JSON.parse(jsoncToJson(raw))
const paths = (baseTsconfig.compilerOptions?.paths ?? {}) as Record<string, string[]>
const baseUrl = resolve(HARNESS_ROOT, baseTsconfig.compilerOptions?.baseUrl ?? '.')

const aliases: Record<string, string> = {}
const seenBase = new Set<string>()
for (const [pkg, targets] of Object.entries(paths)) {
  // Only map @deepseek-ai/* packages; skip generic patterns
  if (!pkg.startsWith('@deepseek-ai/')) continue
  const resolved = resolve(baseUrl, targets[0])
  aliases[pkg] = resolved

  // Also add the base package name (without subpath) if not yet seen.
  // e.g., @deepseek-ai/dsh-agent/types → @deepseek-ai/dsh-agent
  const slashIdx = pkg.indexOf('/', '@deepseek-ai/'.length)
  if (slashIdx > 0) {
    const base = pkg.slice(0, slashIdx)
    if (!seenBase.has(base)) {
      seenBase.add(base)
      const srcIdx = resolved.lastIndexOf('/src/')
      if (srcIdx >= 0) {
        aliases[base] = resolved.slice(0, srcIdx + 4) // includes /src
      }
    }
  }
}

const aliasesDir = resolve(PLUGIN_ROOT, 'tests')
if (!existsSync(aliasesDir)) mkdirSync(aliasesDir, { recursive: true })
writeFileSync(resolve(aliasesDir, 'harness-aliases.json'), JSON.stringify(aliases, null, 2), 'utf-8')
console.log(`[generate-config] harness-aliases.json generated (${Object.keys(aliases).length} entries)`)

// ── 3. Fallback: packages not in tsconfig paths ────────────────────

// Some @deepseek-ai/* packages are resolved via package.json "main" rather
// than tsconfig compilerOptions.paths. Add them manually.
const fallbackPackages: Record<string, string> = {
  '@deepseek-ai/dsh-system-prompt': `${HARNESS_ROOT}/packages/core/system-prompt/src`,
}

for (const [pkg, resolved] of Object.entries(fallbackPackages)) {
  if (!aliases[pkg] && existsSync(resolved)) {
    aliases[pkg] = resolved
  }
}
writeFileSync(resolve(aliasesDir, 'harness-aliases.json'), JSON.stringify(aliases, null, 2), 'utf-8')

console.log(`[generate-config] harness-aliases.json updated (${Object.keys(aliases).length} entries)`)
console.log('[generate-config] done')