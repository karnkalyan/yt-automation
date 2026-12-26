#!/bin/sh
set -e

if [ "${AUTO_DB_PUSH:-false}" = "true" ]; then
  echo "[backend] Syncing Prisma schema to external MySQL..."
  npx prisma db push --skip-generate
fi

exec node src/app.js
