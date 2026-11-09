#!/usr/bin/env bash
# Isolated integration fixture: never uses or modifies the project's real database.
set -euo pipefail
root="$(mktemp -d /tmp/livingbook-production.XXXXXX)"
cleanup() {
  pg_ctl -D "$root/db" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$root"
}
trap cleanup EXIT
port="$(node --input-type=module -e 'import net from "node:net";const s=net.createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
initdb -D "$root/db" --auth=trust --no-locale --encoding=UTF8 >/dev/null
pg_ctl -D "$root/db" -l "$root/postgres.log" -o "-h 127.0.0.1 -p $port -k $root" -w start >/dev/null
export DATABASE_URL="postgresql://$(id -un)@127.0.0.1:$port/postgres"
node scripts/bootstrap-db.mjs
node scripts/bootstrap-db.mjs
node scripts/smoke-production.mjs --with-workers
