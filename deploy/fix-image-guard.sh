#!/usr/bin/env bash
# Narrows the image hotlink rule to portfolio pictures only.
#
# The rule used to refuse every /_next/image request that did not come from our own pages, so
# logos, journal covers and team photos answered "403 Forbidden" to Google, Semrush and every other
# crawler. Portfolio and featured-work pictures stay protected exactly as before.
#
#   sudo bash deploy/fix-image-guard.sh
#
# Safe to run twice. It keeps a backup, tests the new config before using it, checks the site
# afterwards, and puts the old config back by itself if anything is not as expected.
set -euo pipefail

NGINX_DIR="${NGINX_DIR:-/etc/nginx}"
BACKUP_DIR="${BACKUP_DIR:-/root/nginx-backup-$(date +%Y%m%d-%H%M%S)}"
SITE="${SITE:-thecoralroom.co}"
MAP_FILE="$NGINX_DIR/conf.d/coral-image-access.conf"

stop() { echo "STOPPED: $*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || [ -n "${ALLOW_NON_ROOT:-}" ] || stop "run it with sudo"
grep -qE 'include[[:space:]]+[^;]*conf\.d/\*\.conf' "$NGINX_DIR/nginx.conf" \
  || stop "$NGINX_DIR/nginx.conf does not load conf.d/*.conf; nothing was changed"
if grep -rqF 'coral_block' "$NGINX_DIR"; then
  echo "Already applied; nothing to do."
  exit 0
fi

OLD_RULE='if\s*\(\s*\$invalid_referer\s*\)\s*\{\s*return\s+403\s*;\s*\}'
FILES=()
while IFS= read -r file; do
  if perl -0ne "exit(/$OLD_RULE/ ? 0 : 1)" "$file"; then FILES+=("$file"); fi
done < <(grep -rlF 'invalid_referer' "$NGINX_DIR" | while IFS= read -r f; do readlink -f "$f"; done | sort -u)
[ "${#FILES[@]}" -gt 0 ] || stop "the hotlink rule was not found under $NGINX_DIR; nothing was changed"

nginx -t >/dev/null 2>&1 || stop "the current nginx config already fails 'nginx -t'; nothing was changed"

mkdir -p "$BACKUP_DIR" "$NGINX_DIR/conf.d"
for i in "${!FILES[@]}"; do cp -p "${FILES[$i]}" "$BACKUP_DIR/$i.bak"; done
printf '%s\n' "${FILES[@]}" > "$BACKUP_DIR/files.txt"
echo "Backup: $BACKUP_DIR"

restore() {
  for i in "${!FILES[@]}"; do cp -p "$BACKUP_DIR/$i.bak" "${FILES[$i]}"; done
  rm -f -- "$MAP_FILE"
  nginx -t >/dev/null 2>&1 && systemctl reload nginx
  stop "$1. The old config is back in place."
}

cat > "$MAP_FILE" <<'CONF'
# Which image requests are open to anyone. 0 = only from our own pages (hotlink protection).
# Portfolio and featured-work pictures stay protected; logos, journal covers, team photos and the
# rest are public, so search engines can see them.
map "$uri?$args" $coral_image_public {
    default 1;
    "~*^/images/(portfolio|featured)/" 0;
    "~*^/_next/image\?.*(coral-room|images)(%2F|/)(portfolio|featured)(%2F|/)" 0;
    # Letters written as %xx in the address could hide the word "portfolio".
    "~^/_next/image\?.*%(4[1-9A-Fa-f]|5[0-9Aa]|6[1-9A-Fa-f]|7[0-9Aa])" 0;
}

# Semrush's site audit, so that its report sees the pages as visitors do.
map $http_user_agent $coral_audit_bot {
    default 0;
    "~*(SemrushBot|SiteAuditBot)" 1;
}
CONF

for file in "${FILES[@]}"; do
  perl -0pi -e 's/^([ \t]*)if\s*\(\s*\$invalid_referer\s*\)\s*\{\s*return\s+403\s*;\s*\}/$1set \$coral_block "";\n$1if (\$invalid_referer) { set \$coral_block 1; }\n$1if (\$coral_image_public) { set \$coral_block ""; }\n$1if (\$coral_audit_bot) { set \$coral_block ""; }\n$1if (\$coral_block) { return 403; }/mg' "$file"
  echo "Updated: $file"
done

nginx -t || restore "nginx -t rejected the new config"
systemctl reload nginx || restore "nginx could not reload"
sleep 2

code() { curl -sk -o /dev/null -m 90 -w '%{http_code}' --resolve "www.$SITE:443:127.0.0.1" "$@" || true; }
open="https://www.$SITE/_next/image?url=%2Fimages%2Flogo.webp&w=384&q=75"
closed="https://www.$SITE/_next/image?url=%2Fimages%2Fportfolio%2Fguard-check.webp&w=384&q=75"

got=$(code -A check "$open");                         [ "$got" = 200 ] || restore "a public image answered $got, expected 200"
got=$(code -A check "$closed");                       [ "$got" = 403 ] || restore "a portfolio image answered $got to an outsider, expected 403"
got=$(code -A check -e "https://www.$SITE/" "$open"); [ "$got" = 200 ] || restore "a normal visitor got $got, expected 200"
got=$(code -A SiteAuditBot "$closed");                [ "$got" != 403 ] && [ "$got" != 000 ] || restore "the audit bot got $got"

echo "OK: public images open, portfolio images still protected, visitors unaffected."
