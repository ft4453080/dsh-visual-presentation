#!/usr/bin/env bash
# Visual Presentation Plugin — First-time setup
#
# Usage:
#   export DSH_HARNESS_ROOT=/path/to/deepseek-harness
#   bash setup.sh
set -euo pipefail

if [ -z "${DSH_HARNESS_ROOT:-}" ]; then
  echo "Error: DSH_HARNESS_ROOT is not set."
  echo ""
  echo "Export it to point at your deepseek-harness checkout:"
  echo "  export DSH_HARNESS_ROOT=/path/to/deepseek-harness"
  exit 1
fi

if [ ! -d "$DSH_HARNESS_ROOT" ]; then
  echo "Error: DSH_HARNESS_ROOT ($DSH_HARNESS_ROOT) does not exist."
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== Visual Presentation Plugin Setup ==="
echo "Plugin root:  $SCRIPT_DIR"
echo "Harness root: $DSH_HARNESS_ROOT"
echo ""

# 1. Generate config files
echo "[1/2] Generating tsconfig.json + harness-aliases.json..."
cd "$DSH_HARNESS_ROOT"
node --import tsx/esm "$SCRIPT_DIR/scripts/generate-config.mts"

# 2. Build client bundle
echo "[2/2] Building client bundle (lib/client.js)..."
./node_modules/.bin/tsdown --config "$SCRIPT_DIR/tsdown.client.config.ts"

echo ""
echo "=== Setup complete ==="
echo ""
echo "Run tests:"
echo "  cd \$DSH_HARNESS_ROOT"
echo "  ./node_modules/.bin/vitest run --configLoader runner --config \$PLUGIN_ROOT/vitest.config.ts"
echo ""
echo "Start demo:"
echo "  cd \$DSH_HARNESS_ROOT"
echo "  DSH_HOME=\$PLUGIN_ROOT/.dsh-home node --import tsx/esm \$PLUGIN_ROOT/integration-driver.mts --port 3083 --benefit-e2e"
echo ""
echo "Open: http://127.0.0.1:3083"