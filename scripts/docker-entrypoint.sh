#!/bin/sh
set -eu
if [ "${DB_BOOTSTRAP:-true}" = "true" ]; then
  node scripts/bootstrap-db.mjs
fi
exec "$@"
