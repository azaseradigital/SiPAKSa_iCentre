#!/usr/bin/env sh
# Pasang Supabase self-hosted di VPS (Ubuntu 22.04/24.04) pada satu domain.
# Jalankan di VPS: sudo sh install.sh rustbase.icentersmart.my.id
#
# Prasyarat: DNS A record domain -> IP VPS, port 80/443 terbuka, >= 4 GB RAM.
set -eu

DOMAIN_RAW="${1:-}"
if [ -z "$DOMAIN_RAW" ]; then
  echo "Pemakaian: sudo sh install.sh <domain>   (mis. rustbase.icentersmart.my.id)" >&2
  exit 1
fi
DOMAIN=$(printf '%s' "$DOMAIN_RAW" | sed -E 's#^https?://##; s#/.*$##')
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
PROJECT_DIR="${SUPABASE_HOME:-$HOME}/supabase-project"

if [ "$(id -u)" != "0" ]; then
  echo "Jalankan dengan sudo (butuh install Docker & akses volume)." >&2
  exit 1
fi

if [ ! -d "$PROJECT_DIR" ]; then
  echo "===> 1/4 Setup resmi Supabase (Docker + kunci rahasia) di $PROJECT_DIR"
  (cd "$(dirname "$PROJECT_DIR")" && curl -fsSL https://supabase.link/setup.sh | sh -s -- -y)
else
  echo "===> 1/4 $PROJECT_DIR sudah ada, lewati setup.sh"
fi

echo "===> 2/4 Set domain $DOMAIN di .env + aktifkan Caddy"
(cd "$PROJECT_DIR" && sh "$SCRIPT_DIR/apply-site-env.sh" "$DOMAIN")

echo "===> 3/4 Jalankan stack Supabase"
(cd "$PROJECT_DIR" && sh run.sh start)

echo "===> 4/4 Pasang skema tabel santri + RLS"
(cd "$PROJECT_DIR" && docker compose exec -T db psql -U postgres -d postgres < "$SCRIPT_DIR/schema.sql")

echo
echo "Selesai. Buka https://$DOMAIN/ lalu login dengan DASHBOARD_USERNAME /"
echo "DASHBOARD_PASSWORD dari:  cd $PROJECT_DIR && sh run.sh secrets"
echo "Ambil SUPABASE_SECRET_KEY dari perintah yang sama untuk Worker."
