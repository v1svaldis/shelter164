#!/usr/bin/env bash
# Ubuntu 24.04, Certbot from apt. Use one hostname per Shelter deployment.
set -euo pipefail
umask 077
export LC_ALL=C
die() { echo "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die 'Run as root'
base=/etc/shelter164
tls=$base/tls
hook=/etc/letsencrypt/renewal-hooks/deploy/80-shelter164
cred=$base/cloudflare.ini

deploy_cert() {
  local src=$1 domain=$2 id pub key
  openssl x509 -in "$src/fullchain.pem" -noout -checkend 0
  openssl x509 -in "$src/fullchain.pem" -noout -checkhost "$domain" | grep -q 'does match' || die 'Wrong certificate host'
  pub=$(openssl x509 -in "$src/fullchain.pem" -noout -pubkey)
  key=$(openssl pkey -in "$src/privkey.pem" -passin pass: -pubout)
  [[ $pub == "$key" ]] || die 'Certificate and key mismatch'
  install -d -m 700 "$tls"
  install -m 600 "$src/privkey.pem" "$tls/.key.new"
  install -m 644 "$src/fullchain.pem" "$tls/.cert.new"
  mv -f "$tls/.key.new" "$tls/privkey.pem"
  mv -f "$tls/.cert.new" "$tls/fullchain.pem"
  id=$(docker ps -q --filter label=com.docker.compose.project=shelter164 --filter label=com.docker.compose.service=edge)
  if [[ -n $id ]]; then
    docker exec "$id" nginx -t
    docker exec "$id" nginx -s reload
  fi
}

# The installed copy is independent of files in the Git checkout.
if [[ $0 == "$hook" || -n ${RENEWED_LINEAGE:-} ]]; then
  domain=$(cat "$base/cert-domain")
  [[ ${RENEWED_LINEAGE:-} == "/etc/letsencrypt/live/shelter164-$domain" ]] || exit 0
  deploy_cert "$RENEWED_LINEAGE" "$domain"
  exit 0
fi

domain=${1:-}
[[ $domain =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || die 'Usage: bash deploy/ssl.sh game.example.org [--new-token]'
[[ -x /usr/bin/certbot ]] || die 'Install certbot and python3-certbot-dns-cloudflare'
docker info >/dev/null
install -d -m 700 "$base"
name=shelter164-$domain
src=/etc/letsencrypt/live/$name
if [[ -f $base/cert-domain ]]; then
  [[ $(cat "$base/cert-domain") == "$domain" ]] || die 'Another game domain is already configured'
elif [[ -e $tls/privkey.pem || -e $tls/fullchain.pem || -e $src || -e $hook ]]; then
  die 'Existing TLS files found. Check them before enabling automation.'
fi
if [[ ! -s $cred || ${2:-} == --new-token ]]; then
  read -rsp 'Cloudflare API token (hidden): ' token
  echo
  [[ -n $token && $token != *[[:space:]]* ]] || die 'Missing or malformed token'
  printf 'dns_cloudflare_api_token = %s\n' "$token" > "$cred"
  unset token
fi
chmod 600 "$cred"
printf '%s\n' "$domain" > "$base/cert-domain"
/usr/bin/certbot certonly --dns-cloudflare --dns-cloudflare-credentials "$cred" \
  --dns-cloudflare-propagation-seconds 60 --cert-name "$name" -d "$domain" --keep-until-expiring
install -d /etc/letsencrypt/renewal-hooks/deploy
install -m 700 "$0" "$hook"
deploy_cert "$src" "$domain"
systemctl enable --now certbot.timer
systemctl is-active certbot.timer
openssl x509 -in "$tls/fullchain.pem" -noout -subject -issuer -dates
