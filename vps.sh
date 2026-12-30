#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd -- "$(dirname -- "$0")"
die() { echo "$*" >&2; exit 1; }
action=${1:-help}
case "$action" in
  install|install-image|update|update-image|start|stop|status|logs|backup|disable-key) ;;
  *) echo "bash vps.sh install [domain] | install-image [domain] | update | update-image | start | stop | status | logs | backup | disable-key"; exit 2 ;;
esac
docker compose version >/dev/null || die "Нужен Docker Compose v2. См. docs/VPS.md"
docker info >/dev/null || die "Docker недоступен. Проверьте права и службу Docker."
unset S164_DB_PASSWORD S164_ADMIN_KEY S164_DOMAIN S164_PORT COMPOSE_PROFILES
envfile=.env.vps
if [[ ! -f $envfile ]]; then
  [[ $action == install || $action == install-image ]] || die "Нет .env.vps. Для первой установки выполните bash vps.sh install"
  domain=${2:-}
  if [[ -n $domain ]]; then
    [[ $domain =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$ ]] || die "Укажите домен без https:// и пути"
  fi
  if docker volume inspect shelter164_pg >/dev/null 2>&1; then
    die "Том уже существует. Восстановите исходный .env.vps из резервной копии."
  fi
  password=$(openssl rand -hex 32)
  key=$(openssl rand -hex 32)
  (set -C; printf 'S164_DB_PASSWORD=%s\nS164_ADMIN_KEY=%s\nS164_PORT=8164\nS164_DOMAIN=%s\n' "$password" "$key" "$domain" > "$envfile")
fi
chmod 600 "$envfile"
domain=$(sed -n 's/^S164_DOMAIN=//p' "$envfile")
if [[ -n ${2:-} && $domain != "$2" ]]; then die "Домен уже задан в .env.vps. Измените S164_DOMAIN вручную."; fi
dc=(docker compose --project-name shelter164 --env-file "$envfile" -f compose.vps.yaml)
if [[ -n $domain ]]; then dc+=(--profile https); fi
compose() { "${dc[@]}" "$@"; }
compose config --quiet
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
  stop) docker compose -p shelter164 --env-file "$envfile" -f compose.vps.yaml --profile https stop; exit ;;
  backup) backup; exit ;;
  update) backup; compose build shelter ;;
  install) compose build shelter ;;
  update-image|install-image)
    docker image inspect shelter164:local >/dev/null || die "Сначала выполните docker load -i shelter164.tar.gz"
    if [[ $action == update-image ]]; then backup; fi ;;

  disable-key) sed -i 's/^S164_ADMIN_KEY=.*/S164_ADMIN_KEY=/' "$envfile" ;;
esac
if [[ -z $domain ]]; then
  docker compose -p shelter164 --env-file "$envfile" -f compose.vps.yaml --profile https stop caddy
fi
compose up -d --no-build --wait --wait-timeout 150
compose exec -T shelter /app healthcheck
compose ps
if [[ -n $domain ]]; then
  echo "Сервер игры готов. Проверьте выдачу сертификата на https://$domain/"
else
  echo "Сервер игры готов. Настройте свой HTTPS-прокси на локальный порт из S164_PORT."
fi
echo "Администрирование: /#admin. Ключ первой привязки — S164_ADMIN_KEY в .env.vps."
