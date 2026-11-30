#!/usr/bin/env bash
# Local schema tests: fresh Postgres DB = shim + production baseline +
# every migration from 2026-11-30 onward + every supabase/tests/*.test.sql.
# Usage: PGHOST=/tmp PGPORT=5499 PGUSER=postgres supabase/tests/run.sh
# Needs a local Postgres 15+ with citext / uuid-ossp / pgcrypto contrib.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="cc_schema_test"
PSQL=(psql -X -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
"${PSQL[@]}" -d "$DB" -f supabase/tests/shim.sql
"${PSQL[@]}" -d "$DB" -f supabase/baseline/20261130_live_schema.sql
for f in $(ls supabase/migrations/2026113*.sql supabase/migrations/2026120*.sql 2>/dev/null | sort); do
  echo "migrate: $f"
  "${PSQL[@]}" -d "$DB" -f "$f"
  # Every migration must be re-runnable (idempotent).
  "${PSQL[@]}" -d "$DB" -f "$f"
done
for t in $(ls supabase/tests/*.test.sql 2>/dev/null | sort); do
  echo "test:    $t"
  "${PSQL[@]}" -d "$DB" -f "$t" >/dev/null
done
echo "OK"
