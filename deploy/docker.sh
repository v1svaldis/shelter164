#!/usr/bin/env bash
# Optional bootstrap for a fresh Debian/Ubuntu host only.
set -Eeuo pipefail
[[ $EUID == 0 ]] || { echo "Запустите от root"; exit 1; }
. /etc/os-release
case "$ID" in
  debian|ubuntu) ;;
  *) echo "Поддерживаются только Debian и Ubuntu"; exit 1 ;;
esac
if command -v docker >/dev/null; then
  echo "Docker уже установлен. Существующую установку не меняю."
  docker compose version
  exit
fi
for package in containerd runc podman-docker docker.io docker-compose docker-compose-v2; do
  if [[ $(dpkg-query -W -f='${Status}' "$package" 2>/dev/null || true) == "install ok installed" ]]; then
    echo "Уже установлен $package. Проверьте конфликты пакетов по официальной инструкции Docker."
    exit 1
  fi
done
suite=${UBUNTU_CODENAME:-${VERSION_CODENAME:?}}
base=https://download.docker.com/linux/$ID
key=/etc/apt/keyrings/docker.asc
sourcefile=/etc/apt/sources.list.d/docker.sources
if [[ -e "$sourcefile" || -e /etc/apt/sources.list.d/docker.list || -e "$key" ]]; then
  echo "Найдена конфигурация Docker APT. Проверьте её перед ручной установкой."
  exit 1
fi
apt-get update
apt-get install -y ca-certificates curl openssl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL "$base/gpg" -o "$key"
chmod 0644 "$key"
cat > "$sourcefile" <<EOF
Types: deb
URIs: $base
Suites: $suite
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: $key
EOF
chmod 0644 "$sourcefile"
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker compose version
