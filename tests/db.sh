#!/usr/bin/env bash
# Starts a throwaway Postgres, loads the schema (twice) and runs the security tests.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DIR=$(mktemp -d); PORT=${PORT:-54329}
RUN=(); [ "$(id -u)" = 0 ] && { chown postgres "$DIR"; RUN=(runuser -u postgres --); }
"${RUN[@]}" "$PGBIN/initdb" -D "$DIR/data" -U postgres >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR" -l "$DIR/log" -w start >/dev/null
[ "${KEEP:-}" ] || trap '"${RUN[@]}" "$PGBIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null' EXIT
P=(psql -h 127.0.0.1 -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q postgres)
"${P[@]}" -f tests/supabase-shim.sql
"${P[@]}" -f supabase/schema.sql
"${P[@]}" -f supabase/schema.sql 2>/dev/null
[ "${KEEP:-}" ] || "${P[@]}" -f tests/security.sql
