#!/usr/bin/env bash
# Static Web App, Free tier, East US 2. The site files are uploaded by deploy.yml.
# A second run does not print or rotate the deployment token.

set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
require_command az

if ! resource_group_exists; then
  echo "Run 01-resource-group.sh first." >&2
  exit 1
fi

if static_web_app_exists; then
  echo "Static Web App ${STATIC_WEB_APP} already exists."
  exit 0
fi

az staticwebapp create \
  --name "$STATIC_WEB_APP" \
  --resource-group "$RESOURCE_GROUP" \
  --location "$STATIC_WEB_LOCATION" \
  --sku "$STATIC_WEB_SKU" \
  --output none

echo "Created ${STATIC_WEB_APP} (${STATIC_WEB_SKU}) in ${STATIC_WEB_LOCATION}."
echo "Put the deployment token in GitHub secret AZURE_STATIC_WEB_APPS_API_TOKEN."
echo "Read it locally with: az staticwebapp secrets list -g ${RESOURCE_GROUP} -n ${STATIC_WEB_APP}"
echo "Do not commit that token."
