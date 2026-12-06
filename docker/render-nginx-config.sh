#!/bin/sh
set -eu

template="/etc/nginx/custom-templates/http.conf.template"
if [ "${SSL_ENABLED:-false}" = "true" ]; then
  template="/etc/nginx/custom-templates/https.conf.template"
fi

envsubst '${SERVER_NAME} ${BACKEND_UPSTREAM} ${SSL_CERTIFICATE} ${SSL_CERTIFICATE_KEY}' \
  < "$template" \
  > /etc/nginx/conf.d/default.conf
