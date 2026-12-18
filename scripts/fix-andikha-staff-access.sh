#!/usr/bin/env bash
# ============================================================
# Fix login Andikha Dwi Sukarno (andikhadwisukarno@gmail.com)
# Menambahkan email ke dua sumber cek staf saat Google Sign-In:
#   1. D1  : tabel authorized_staff  (via Worker API, role TU)
#   2. Firestore : koleksi authorizedStaff (dibaca build produksi lama)
# Jalankan:  bash scripts/fix-andikha-staff-access.sh
# ============================================================
set -euo pipefail

UID_FIREBASE="hTUyDY7gx8eLYjrJ4p1X2J9YJgM2"
EMAIL="andikhadwisukarno@gmail.com"
NAME="Andikha Dwi Sukarno"
FIREBASE_API_KEY="AIzaSyAlJ-om8j_KBErCvfk5sS8dnD5YyJCKUxs"
WORKER="https://sipaksa.azaseradigital.workers.dev"

echo "==> 1/2 Menambahkan ke D1 authorized_staff ..."
curl -sS -X POST "${WORKER}/api/staff" \
  -H "Content-Type: application/json" \
  -d "{\"id\":\"${UID_FIREBASE}\",\"name\":\"${NAME}\",\"email\":\"${EMAIL}\",\"role\":\"tu\",\"position\":\"TU\",\"institution\":\"SDITA\",\"authUid\":\"${UID_FIREBASE}\",\"source\":\"manual_fix\"}"
echo

echo "==> 2/2 Menambahkan ke Firestore authorizedStaff ..."
curl -sS -X POST \
  "https://firestore.googleapis.com/v1/projects/sipaksa-icentre-874ee/databases/(default)/documents/authorizedStaff?documentId=${UID_FIREBASE}&key=${FIREBASE_API_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"fields\":{\"email\":{\"stringValue\":\"${EMAIL}\"},\"name\":{\"stringValue\":\"${NAME}\"},\"displayName\":{\"stringValue\":\"${NAME}\"},\"role\":{\"stringValue\":\"tu\"},\"position\":{\"stringValue\":\"TU\"},\"institution\":{\"stringValue\":\"SDITA\"},\"authUid\":{\"stringValue\":\"${UID_FIREBASE}\"},\"uid\":{\"stringValue\":\"${UID_FIREBASE}\"}}}"
echo

echo "==> Verifikasi D1 ..."
curl -sS "${WORKER}/api/staff?email=${EMAIL}"
echo
echo "Selesai. Minta beliau login ulang dengan Google."
