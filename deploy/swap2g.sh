#!/usr/bin/env bash
# Optional, run as root only on an ext4/XFS host without swap.
set -euo pipefail
umask 077
file=/swap-shelter164
[[ $EUID == 0 ]] || { echo "Запустите от root"; exit 1; }
case "$(findmnt -no FSTYPE -T /)" in
  ext4|xfs) ;;
  *) echo "Проверьте поддержку swap в файловой системе"; exit 1 ;;
esac
active=$(swapon --show=NAME --noheadings)
if [[ -n $active || -e $file || -L $file ]] || grep -Eq '^[[:space:]]*[^#[:space:]]+[[:space:]]+[^[:space:]]+[[:space:]]+swap([[:space:]]|$)' /etc/fstab; then
  echo "Уже есть swap, запись в fstab или файл $file. Изменений нет."
  exit 1
fi
available=$(df -B1 --output=avail / | tail -1)
(( available >= 5*1024*1024*1024 )) || { echo "Нужно хотя бы 5 ГиБ свободного места"; exit 1; }
dd if=/dev/zero of="$file" bs=1M count=2048 conv=excl,fsync status=progress
chmod 600 "$file"
mkswap "$file"
swapon "$file"
cp -p /etc/fstab "/etc/fstab.s164.$(date +%s).bak"
printf '\n%s none swap sw,nofail 0 0\n' "$file" >> /etc/fstab
swapon --show
df -h /
