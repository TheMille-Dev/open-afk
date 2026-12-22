#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v node >/dev/null || { echo "Bitte Node.js 24 LTS von https://nodejs.org installieren."; exit 1; }
export PORT=3210 LIVE=0
if [ "$1" = live ]; then
  export LIVE=1
  if [ ! -f node_modules/mineflayer/package.json ]; then
    npm ci --omit=dev --no-audit --no-fund || exit 1
  fi
fi
exec node server.js --open
