#!/usr/bin/env bash
# Binds the hostnames after DNS already points at the new resources.
# Set CONFIRM_CUSTOM_DOMAINS=true once the CNAME records exist. Otherwise this only prints them.

set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
require_command az

if ! container_app_exists || ! static_web_app_exists; then
  echo "Run 04-container-app.sh and 05-static-web-app.sh first." >&2
  exit 1
fi

api_fqdn="$(az containerapp show \
  --resource-group "$RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --query properties.configuration.ingress.fqdn \
  --output tsv)"
web_hostname="$(az staticwebapp show \
  --resource-group "$RESOURCE_GROUP" \
  --name "$STATIC_WEB_APP" \
  --query defaultHostname \
  --output tsv)"

echo "CNAME ${API_CUSTOM_HOSTNAME} -> ${api_fqdn}"
echo "CNAME ${WEB_CUSTOM_HOSTNAME} -> ${web_hostname}"

if [ "${CONFIRM_CUSTOM_DOMAINS:-false}" != "true" ]; then
  echo "DNS was not changed. Set CONFIRM_CUSTOM_DOMAINS=true after the CNAME records exist."
  exit 0
fi

az containerapp hostname bind \
  --resource-group "$RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --hostname "$API_CUSTOM_HOSTNAME" \
  --environment "$CONTAINER_ENVIRONMENT" \
  --output none

az staticwebapp hostname set \
  --resource-group "$RESOURCE_GROUP" \
  --name "$STATIC_WEB_APP" \
  --hostname "$WEB_CUSTOM_HOSTNAME" \
  --validation-method cname-delegation \
  --output none

echo "Bound ${API_CUSTOM_HOSTNAME} and ${WEB_CUSTOM_HOSTNAME}."
