#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

export PORT="${PORT:-39525}"
echo "Starting ASM InstaBox Render Worker on port ${PORT}..."
exec node instabox-worker/render-server.mjs
