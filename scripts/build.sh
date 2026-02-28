#!/usr/bin/env bash
set -euo pipefail

# run from repo root regardless of caller
cd "$(dirname "$0")/.."

cd backend/lambda

# install deps
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

# build and zip using your package.json scripts
npm run package
