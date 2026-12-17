#!/usr/bin/env bash
# Linux amd64. Run from the checkout with PostgreSQL binaries and Playwright installed.
# No hosted Supabase connection, linked project, API key or existing database is used.
set -eu -o pipefail
umask 077
cd "$(dirname "$0")/.."
for tool in initdb createdb pg_ctl psql node npm npx openssl curl tar xz sha256sum; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. Include the PostgreSQL bin directory in PATH." >&2; exit 1; }
done
work=$(mktemp -d /tmp/eclean-qa.XXXXXXXX)
trap 'exit 130' INT TERM
cleanup() {
  if [[ -n ${auth_pid:-} ]]; then kill "$auth_pid" 2>/dev/null || true; fi
  if [[ -n ${rest_pid:-} ]]; then kill "$rest_pid" 2>/dev/null || true; fi
  if [[ -f $work/pg/postmaster.pid ]]; then pg_ctl -D "$work/pg" -m fast stop; fi
  rm -r -- "$work"
}
trap cleanup EXIT

# Pin the self-hosted API releases and verify archives before executing them.
archive() {
  local url=$1 sha=$2 file=$work/${1##*/}
  if [[ -n ${ECLEAN_QA_ARCHIVES:-} ]]; then
    cp "$ECLEAN_QA_ARCHIVES/${url##*/}" "$file"
  else
    curl --fail --silent --show-error --location --retry 2 "$url" -o "$file"
  fi
  echo "$sha  $file" | sha256sum --check
  tar -xJf "$file" -C "$work"
}
archive https://github.com/supabase/auth/releases/download/v2.199.0/auth-v2.199.0-amd64.tar.xz \
  056ed85d91c2077746fbf639e19ffdd557460c561139dada217f9560606d6852
archive https://github.com/PostgREST/postgrest/releases/download/v14.18/postgrest-v14.18-linux-static-x86-64.tar.xz \
  98de1c0be7787aea5f5e11a25f303ea0077634d6fc1000b687bfa825fd27d299

unset PGSERVICE PGHOSTADDR PGOPTIONS PGPASSWORD
export PGHOST=$work PGPORT=55486 PGUSER=postgres PGDATABASE=eclean_qa PGDATA=$work/pg
initdb -U postgres --auth-local=trust --auth-host=scram-sha-256 --no-locale -E UTF8 -D "$PGDATA" >/dev/null
pg_ctl -D "$PGDATA" -l "$work/pg.log" -o "-k $PGHOST -p $PGPORT -h 127.0.0.1" start
createdb "$PGDATABASE"
auth_password=$(openssl rand -hex 28)
rest_password=$(openssl rand -hex 28)
psql -Xq -v ON_ERROR_STOP=1 <<SQL
create role anon nologin;
create role authenticated nologin;
create role authenticator noinherit login password '$rest_password';
grant anon, authenticated to authenticator;
create role supabase_auth_admin login password '$auth_password';
create schema auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path to auth;
grant usage on schema auth, public to anon, authenticated;
SQL

ready() {
  for _ in {1..40}; do
    kill -0 "$1" || break
    if curl --fail --silent "$2" >/dev/null; then return; fi
    sleep 0.25
  done
  echo "Isolated service failed to start at $2" >&2
  exit 1
}

secret=$(openssl rand -hex 36)
(
  cd "$work"
  export API_EXTERNAL_URL=http://127.0.0.1:55487
  export GOTRUE_API_HOST=127.0.0.1 GOTRUE_API_PORT=55487 GOTRUE_SITE_URL=http://127.0.0.1:4174
  export GOTRUE_DB_DRIVER=postgres GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:$auth_password@127.0.0.1:$PGPORT/$PGDATABASE?sslmode=disable
  export GOTRUE_JWT_SECRET=$secret GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
  export GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_DISABLE_SIGNUP=false
  if [[ ${ECLEAN_QA_CONFIRMATION:-0} == 1 ]]; then
    export GOTRUE_MAILER_AUTOCONFIRM=false GOTRUE_MAILER_URLPATHS_CONFIRMATION=/verify
    export GOTRUE_SMTP_MAX_FREQUENCY=1s
  fi
  export GOTRUE_SMTP_HOST=127.0.0.1 GOTRUE_SMTP_PORT=55489 GOTRUE_SMTP_ADMIN_EMAIL=local@example.com
  export GOTRUE_MAILER_URLPATHS_RECOVERY=/verify GOTRUE_URI_ALLOW_LIST=http://127.0.0.1:4174/?reset=1
  exec ./auth
) >"$work/auth.log" 2>&1 &
auth_pid=$!
ready "$auth_pid" http://127.0.0.1:55487/health

# GoTrue supplies real auth.users and auth.uid(). Only Storage metadata is simulated.
sed -n '/^create schema storage/,$p' tests/db/bootstrap.sql | psql -Xq -v ON_ERROR_STOP=1
for migration in supabase/migrations/*.sql; do
  psql -Xq -v ON_ERROR_STOP=1 -1 -f "$migration"
done
if [[ ${ECLEAN_QA_CANDIDATES:-0} == 1 ]]; then
  for candidate in supabase/candidates/*.sql; do
    psql -Xq -v ON_ERROR_STOP=1 -1 -f "$candidate"
  done
elif [[ ${ECLEAN_QA_DOCUMENTS:-0} == 1 ]]; then
  psql -Xq -v ON_ERROR_STOP=1 -1 -f supabase/candidates/*_13_*.sql
fi
(
  export PGRST_DB_URI=postgres://authenticator:$rest_password@127.0.0.1:$PGPORT/$PGDATABASE?sslmode=disable
  export PGRST_SERVER_HOST=127.0.0.1 PGRST_SERVER_PORT=55488 PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$secret
  exec "$work/postgrest"
) >"$work/rest.log" 2>&1 &
rest_pid=$!
ready "$rest_pid" 'http://127.0.0.1:55488/events?select=title'

export ECLEAN_QA_DIR=$work
# Test the default client against the nine hosted migrations, even if local
# development flags enable the pending count RPC or optional Storage writes.
export VITE_ENABLE_EVENT_AVAILABILITY=false VITE_ENABLE_PRIVATE_EVIDENCE=false
export VITE_ENABLE_EVENT_DOCUMENTS=false VITE_ENABLE_HOST_FEEDBACK=false VITE_ENABLE_LOCATION_EVIDENCE=false
if [[ ${ECLEAN_QA_CANDIDATES:-0} == 1 ]]; then
  export VITE_ENABLE_EVENT_AVAILABILITY=true VITE_ENABLE_HOST_FEEDBACK=true
  export VITE_ENABLE_EVENT_DOCUMENTS=true VITE_ENABLE_LOCATION_EVIDENCE=true VITE_ENABLE_PRIVATE_EVIDENCE=true
fi
if [[ ${ECLEAN_QA_DOCUMENTS:-0} == 1 ]]; then
  export VITE_ENABLE_EVENT_DOCUMENTS=true
fi
export VITE_SUPABASE_URL=https://eclean.invalid VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local_qa
npm run build -- --outDir "$work/dist" --bypass-lock
export ECLEAN_QA_PASSWORD=$(openssl rand -hex 28) ECLEAN_QA_ADMIN_PASSWORD=$(openssl rand -hex 28)
if [[ ${ECLEAN_QA_CONFIRMATION:-0} == 1 ]]; then
  # No auto-confirmed personas in this run. Only the loopback inbox is used.
  set -- -g 'M16 G confirmation'
else
  node browser/seed.mjs
fi
npx --no-install playwright test --config browser/playwright.config.mjs "$@"
