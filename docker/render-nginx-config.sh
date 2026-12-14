#!/bin/sh
set -eu

template="/etc/nginx/custom-templates/http.conf.template"
if [ "${SSL_ENABLED:-false}" = "true" ]; then
  template="/etc/nginx/custom-templates/https.conf.template"
fi

# 仅允许内部 HTTP(S) 服务根地址，避免污染生成的 Nginx 配置。
SCREENLINK_UPSTREAM="${SCREENLINK_UPSTREAM:-}"
if [ -n "$SCREENLINK_UPSTREAM" ]; then
  SCREENLINK_UPSTREAM="${SCREENLINK_UPSTREAM%/}"
  if ! printf '%s\n' "$SCREENLINK_UPSTREAM" | grep -Eq '^https?://([A-Za-z0-9._-]+|\[[0-9A-Fa-f:]+\])(:[0-9]+)?$'; then
    echo "SCREENLINK_UPSTREAM must be an HTTP(S) origin" >&2
    exit 1
  fi
fi
export SCREENLINK_UPSTREAM

envsubst '${SERVER_NAME} ${BACKEND_UPSTREAM} ${SCREENLINK_UPSTREAM}' \
  < "$template" \
  > /etc/nginx/conf.d/default.conf
