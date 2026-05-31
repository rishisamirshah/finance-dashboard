#!/usr/bin/env bash
set -euo pipefail

# A persistent volume is expected at /data. On first boot it's empty;
# seed it from the image's bundled defaults, then symlink the live write
# paths into the volume so your data and certs survive restarts/redeploys.

VOL=/data
mkdir -p "$VOL/src-data" "$VOL/certs"

# --- seed src/data/*.json on first boot only ----------------------
if [ -z "$(ls -A "$VOL/src-data" 2>/dev/null || true)" ] && [ -d /app/src/data ]; then
  echo "[entrypoint] seeding /data/src-data from image defaults"
  cp -a /app/src/data/. "$VOL/src-data/"
fi

# --- swap src/data with a symlink to the volume -------------------
rm -rf /app/src/data
ln -s "$VOL/src-data" /app/src/data

# --- swap certs/ with a symlink to the volume ---------------------
rm -rf /app/certs
ln -s "$VOL/certs" /app/certs

# --- hydrate Teller certs from env vars (base64) on every boot --------------
# When you can't drop PEM files on disk (e.g. a hosted deploy), set these env
# vars to the base64 of each file and they'll be decoded into /data/certs.
#   TELLER_CERT_B64   -> certificate.pem
#   TELLER_KEY_B64    -> private_key.pem
#   TELLER_TOKENS_B64 -> teller_tokens.json (your saved bank tokens)
hydrate_cert() {
  local var="$1" out="$2" value
  value="${!var:-}"
  if [ -n "$value" ]; then
    printf '%s' "$value" | base64 -d > "$out"
    chmod 600 "$out"
    echo "[entrypoint] hydrated $out from $var ($(wc -c < "$out") bytes)"
  fi
}
hydrate_cert TELLER_CERT_B64   "$VOL/certs/certificate.pem"
hydrate_cert TELLER_KEY_B64    "$VOL/certs/private_key.pem"
hydrate_cert TELLER_TOKENS_B64 "$VOL/certs/teller_tokens.json"

if [ ! -f "$VOL/certs/certificate.pem" ] || [ ! -f "$VOL/certs/private_key.pem" ]; then
  echo "[entrypoint] NOTE: Teller certs not found in /data/certs."
  echo "[entrypoint]       Bank sync stays disabled until you add certificate.pem + private_key.pem"
  echo "[entrypoint]       (mount them on the volume, or set TELLER_CERT_B64 / TELLER_KEY_B64)."
fi

exec "$@"
