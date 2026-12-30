#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd -- "$(dirname -- "$0")"
die() { echo "$*" >&2; exit 1; }
action=${1:-help}
case "$action" in
  shared|shared-image|check|reload-tls|install|install-image|update|update-image|start|stop|status|logs|backup|disable-key) ;;
  *) echo "bash vps.sh check [port] | shared domain [port] | shared-image domain [port] | reload-tls | install [domain] | install-image [domain] | update | update-image | start | stop | status | logs | backup | disable-key"; exit 2 ;;
esac
valid_port() {
  [[ $1 =~ ^[1-9][0-9]{3,4}$ ]] && (( $1 >= 1024 && $1 <= 65535 && $1 != 8080 )) || die "Нужен порт 1024–65535, кроме 8080"
}
free_port() {
  local sockets published
  sockets=$(ss -H -ltn "sport = :$1") || die "Нужна команда ss (iproute2)"
  [[ -z $sockets ]] || die "TCP $1 занят. Никакие службы не остановлены."
  if command -v docker >/dev/null; then
    published=$(docker ps --format '{{.Ports}}') || die "Не удалось проверить публикации Docker"
    if grep -Fq ":$1->" <<<"$published"; then die "Порт $1 опубликован Docker"; fi
  fi
}
if [[ $action == check ]]; then
  port=${2:-8443}
  valid_port "$port"
  free -h
  df -h .
  free_port "$port"
  echo "TCP $port свободен на момент проверки"
  docker compose version || die "Проверьте установку Docker и Compose"
  docker info --format 'Docker {{.ServerVersion}}'
  exit
fi
docker compose version >/dev/null || die "Нужен Docker Compose v2. См. docs/VPS.md"
docker info >/dev/null || die "Docker недоступен. Проверьте права и службу Docker."
unset S164_TLS_PORT S164_DB_PASSWORD S164_ADMIN_KEY S164_DOMAIN S164_PORT COMPOSE_PROFILES
envfile=.env.vps
if [[ $action == shared || $action == shared-image ]]; then
  [[ -n ${2:-} ]] || die "Укажите домен игры"
  if [[ -f $envfile ]]; then
    grep -q '^S164_TLS_PORT=[0-9]' "$envfile" || die "Уже есть другая установка. Не меняю её."
    if [[ -n ${3:-} ]]; then grep -Fxq "S164_TLS_PORT=$3" "$envfile" || die "Порт уже задан в .env.vps"; fi
  fi
fi
if [[ ! -f $envfile ]]; then
  [[ $action == install || $action == install-image || $action == shared || $action == shared-image ]] || die "Нет .env.vps. Для первой установки выполните bash vps.sh install"
  domain=${2:-}
  domain=${domain,,}
  if [[ -n $domain ]]; then
    [[ $domain =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$ ]] || die "Укажите домен без https:// и пути"
  fi
  if docker volume inspect shelter164_pg >/dev/null 2>&1; then
    die "Том уже существует. Восстановите исходный .env.vps из резервной копии."
  fi
  port=""
  if [[ $action == shared || $action == shared-image ]]; then
    port=${3:-8443}
    valid_port "$port"
    free_port "$port"
    [[ -z $(docker ps -aq --filter label=com.docker.compose.project=shelter164) ]] || die "Уже есть контейнеры проекта shelter164"
  fi
  password=$(openssl rand -hex 32)
  key=$(openssl rand -hex 32)
  (set -C; printf 'S164_DB_PASSWORD=%s\nS164_ADMIN_KEY=%s\nS164_PORT=8164\nS164_DOMAIN=%s\nS164_TLS_PORT=%s\n' "$password" "$key" "$domain" "$port" > "$envfile")
fi
chmod 600 "$envfile"
domain=$(sed -n 's/^S164_DOMAIN=//p' "$envfile")
if [[ -n ${2:-} && $domain != "${2,,}" ]]; then die "Домен уже задан в .env.vps. Измените S164_DOMAIN вручную."; fi
dc=(docker compose --project-name shelter164 --env-file "$envfile" -f compose.vps.yaml)
port=$(sed -n 's/^S164_TLS_PORT=//p' "$envfile")
if [[ -n $port ]]; then
  valid_port "$port"
  [[ $domain =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || die "Проверьте домен в .env.vps, используйте строчные буквы"
  dc+=(-f compose.shared.yaml)
elif [[ -n $domain ]]; then dc+=(--profile https); fi
compose() { "${dc[@]}" "$@"; }
compose config --quiet
if [[ -n $port && ! $action =~ ^(stop|status|logs|backup)$ ]]; then
  tls=/etc/shelter164/tls
  [[ -s $tls/fullchain.pem && -s $tls/privkey.pem ]] || die "Нужны fullchain.pem и privkey.pem в $tls"
  openssl x509 -in "$tls/fullchain.pem" -noout -checkend 0 || die "Сертификат просрочен"
  openssl x509 -in "$tls/fullchain.pem" -noout -checkhost "$domain" | grep -q 'does match' || die "Домен не совпадает с сертификатом"
  certpub=$(openssl x509 -in "$tls/fullchain.pem" -noout -pubkey)
  keypub=$(openssl pkey -in "$tls/privkey.pem" -passin pass: -pubout)
  [[ $certpub == "$keypub" ]] || die "Ключ не соответствует сертификату"
  if [[ $(compose port edge 8443 2>/dev/null || true) != *":$port" ]]; then free_port "$port"; fi
fi
backup() {
  mkdir -p backups
  local file="backups/shelter-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
  compose exec -T db pg_dump -U shelter -d shelter -Fc > "$file.part"
  compose exec -T db pg_restore --list < "$file.part" >/dev/null
  mv "$file.part" "$file"
  echo "База сохранена в $file. Храните .env.vps отдельно."
}
case "$action" in
  status) compose ps -a; exit ;;
  logs) compose logs --tail=100 -f; exit ;;
  stop) compose stop; exit ;;
  reload-tls) [[ -n $port ]] || die "Только для shared"; compose exec -T edge nginx -t; compose exec -T edge nginx -s reload; exit ;;
  backup) backup; exit ;;
  update) backup; compose build shelter ;;
  shared|install) compose build shelter ;;
  shared-image|update-image|install-image)
    docker image inspect shelter164:local >/dev/null || die "Сначала выполните docker load -i shelter164.tar"
    if [[ $action == update-image ]]; then backup; fi ;;

  disable-key) sed -i 's/^S164_ADMIN_KEY=.*/S164_ADMIN_KEY=/' "$envfile" ;;
esac
if [[ -z $domain && -z $port ]]; then
  docker compose -p shelter164 --env-file "$envfile" -f compose.vps.yaml --profile https stop caddy
fi
compose up -d --no-build --wait --wait-timeout 150
compose exec -T shelter /app healthcheck
compose ps
if [[ -n $port ]]; then
  curl --noproxy '*' --resolve "$domain:$port:127.0.0.1" --max-time 10 -fsS "https://$domain:$port/healthz" >/dev/null
  echo "HTTPS проверен локально. Адрес игры https://$domain:$port/"
elif [[ -n $domain ]]; then
  echo "Сервер игры готов. Проверьте выдачу сертификата на https://$domain/"
else
  echo "Сервер игры готов. Настройте свой HTTPS-прокси на локальный порт из S164_PORT."
fi
echo "Администрирование: /#admin. Ключ первой привязки — S164_ADMIN_KEY в .env.vps."
