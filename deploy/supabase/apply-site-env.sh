#!/usr/bin/env sh
# Terapkan domain situs ke .env project Supabase self-hosted (dijalankan di
# folder supabase-project setelah setup.sh) dan aktifkan override Caddy.
# Pemakaian: sh apply-site-env.sh https://rustbase.icentersmart.my.id
set -eu

DOMAIN=$(printf '%s' "${1:-}" | sed -E 's#^https?://##; s#/.*$##')
if [ -z "$DOMAIN" ]; then
  echo "Pemakaian: sh apply-site-env.sh <domain>" >&2
  exit 1
fi

if [ ! -f .env ]; then
  echo "ERROR: .env tidak ditemukan. Jalankan dulu setup.sh di folder ini." >&2
  exit 1
fi

set_var() {
  key="$1"
  value="$2"
  if grep -q "^${key}=" .env; then
    sed -i "s|^${key}=.*|${key}=${value}|" .env
  else
    printf '%s=%s\n' "$key" "$value" >> .env
  fi
}

set_var SUPABASE_PUBLIC_URL "https://${DOMAIN}"
set_var API_EXTERNAL_URL "https://${DOMAIN}/auth/v1"
set_var SITE_URL "https://${DOMAIN}"
set_var PROXY_DOMAIN "${DOMAIN}"

if [ -f docker-compose.caddy.yml ] && [ ! -f docker-compose.override.yml ]; then
  cp docker-compose.caddy.yml docker-compose.override.yml
fi

echo "OK: domain diset ke ${DOMAIN} (Caddy override aktif)."
