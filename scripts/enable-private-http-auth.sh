#!/usr/bin/env bash
set -euo pipefail

if [[ $(id -un) != student18 ]]; then
  echo 'Run this script as student18 on the Beauty Academy VM.' >&2
  exit 1
fi

env_file=/etc/beauty-academy.env
active_config=$(sudo nginx -T 2>&1) || {
  printf '%s\n' "$active_config" >&2
  exit 1
}
mapfile -t configs < <(awk '
  /^# configuration file / { file = $4; sub(/:$/, "", file) }
  /^[[:space:]]*proxy_pass[[:space:]]+http:\/\/127\.0\.0\.1:8001\/?;/ && file ~ /\/beauty-academy(\.conf)?$/ { print file }
' <<<"$active_config" | sort -u)
if (( ${#configs[@]} != 1 )); then
  echo 'Could not identify exactly one active Beauty Academy nginx config on backend port 8001.' >&2
  exit 1
fi
config=$(sudo readlink -f -- "${configs[0]}")

backup=$(sudo mktemp -d /var/tmp/beauty-http.XXXXXXXX)
sudo cp -p -- "$env_file" "$backup/service.env"
sudo cp -p -- "$config" "$backup/nginx.conf"
rollback() {
  sudo cp -p -- "$backup/service.env" "$env_file"
  sudo cp -p -- "$backup/nginx.conf" "$config"
  sudo systemctl restart beauty-academy || true
  sudo nginx -t && sudo systemctl reload nginx || true
  printf 'Restored the original configuration. Backup: %s\n' "$backup" >&2
}
trap rollback ERR

sudo sed -i -E '/^[[:space:]]*(BEAUTY_PUBLIC_ORIGIN|BEAUTY_ALLOW_PRIVATE_HTTP_AUTH)[[:space:]]*=/d' "$env_file"
printf '\n%s\n' 'BEAUTY_PUBLIC_ORIGIN=http://192.168.145.6:19018' 'BEAUTY_ALLOW_PRIVATE_HTTP_AUTH=1' |
  sudo tee -a "$env_file" >/dev/null

sudo tee "$config" >/dev/null <<'NGINX'
server {
    listen 8080;
    server_name 192.168.145.6;

    location / {
        proxy_pass http://127.0.0.1:8001;
        proxy_http_version 1.1;
        proxy_set_header Host 192.168.145.6:19018;
        proxy_read_timeout 65s;
    }
}
NGINX

sudo nginx -t
sudo systemctl restart beauty-academy
sudo systemctl reload nginx

/opt/beauty-node-v24.23.0/bin/node --input-type=module - <<'NODE'
import { get } from "node:http";
import { setTimeout } from "node:timers/promises";

for (let attempt = 0; attempt < 10; attempt++) {
  const session = await new Promise((resolve) => {
    const request = get("http://127.0.0.1:8080/api/session", {
      headers: { Host: "192.168.145.6:19018" },
    }, (response) => {
      let body = "";
      response.setEncoding("utf8").on("data", (chunk) => { body += chunk; });
      response.on("error", () => resolve(null));
      response.on("end", () => {
        try { resolve(response.statusCode === 200 ? JSON.parse(body) : null); }
        catch { resolve(null); }
      });
    });
    request.setTimeout(1500, () => request.destroy());
    request.on("error", () => resolve(null));
  });
  if (session?.privateHttpAuth === true) {
    console.log("HTTP http://192.168.145.6:19018/ | Existing account:", session.hasAccount ? "yes" : "no");
    process.exit(0);
  }
  await setTimeout(1000);
}
console.error("The nginx session check failed.");
process.exitCode = 1;
NODE

trap - ERR
printf 'Configuration backup: %s\n' "$backup"
