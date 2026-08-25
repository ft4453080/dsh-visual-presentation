/**
 * Visual Presentation Plugin — standalone client bundle build.
 *
 * Mirrors the harness client-plugin bundle contract (packages/client/tsdown.client.ts):
 * CJS artifact under lib/client.js that hands itself to
 * `window.__ModuleLoader__.load({ id, factory })`, with platform modules
 * (react, cordis, client-runtime, ui-conversation, ...) resolved as externals
 * from the loader module table and everything else inlined.
 *
 * This config is intentionally dependency-free of the harness build tree and
 * runs from this package root:
 *
 *   /path/to/deepseek-harness/node_modules/.bin/tsdown --config deepseekhtmlplugin/tsdown.client.config.ts
 *
 * (tsdown reads its binary from the harness pnpm store; the plugin package's
 * exports["./client"] points at the emitted lib/client.js.)
 */
import { defineConfig } from 'tsdown'

const PLUGIN_ID = '@deepseek-ai/dsh-html-view'

/** Platform modules the loader module table answers via require(). */
const CLIENT_EXTERNALS = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-web-react',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-attachment',
  '@deepseek-ai/dsh-client-schema-form',
  '@deepseek-ai/dsh-client-runtime/client',
  '@deepseek-ai/dsh-client-ui-conversation/client',
]

export default defineConfig({
  entry: { client: 'src/client.ts' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  dts: false,
  clean: false,
  external: CLIENT_EXTERNALS,
  noExternal: (id: string) => (CLIENT_EXTERNALS.includes(id) ? undefined : true),
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
  },
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(PLUGIN_ID)}, factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
})