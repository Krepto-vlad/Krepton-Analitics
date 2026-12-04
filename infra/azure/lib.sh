#!/usr/bin/env bash
# Shared names for the live Krepton Analytics Azure group.
# Secrets stay in the shell that runs these scripts. Nothing here is a password.

set -euo pipefail

RESOURCE_GROUP="krepton-analytics-rg"
LOCATION="northeurope"
STATIC_WEB_LOCATION="eastus2"

POSTGRES_SERVER="krepton-analytics-db"
POSTGRES_ADMIN="kreptonadmin"
POSTGRES_DATABASE="krepton_analytics"
POSTGRES_VERSION="16"
POSTGRES_TIER="Burstable"
POSTGRES_SKU="Standard_B1ms"
POSTGRES_STORAGE_GB="32"
POSTGRES_BACKUP_RETENTION_DAYS="7"
POSTGRES_PORT="5432"
APP_WRITE_ROLE="app_write"

LOG_ANALYTICS_WORKSPACE="workspacekreptonanalyticsrga8fa"
CONTAINER_ENVIRONMENT="krepton-analytics-env"
CONTAINER_APP="krepton-analytics-api"
CONTAINER_CPU="0.25"
CONTAINER_MEMORY="0.5Gi"
CONTAINER_MIN_REPLICAS="0"
CONTAINER_MAX_REPLICAS="3"
CONTAINER_TARGET_PORT="3001"
CONTAINER_IMAGE="${CONTAINER_IMAGE:-ghcr.io/krepto-vlad/krepton-analytics-api:latest}"

STATIC_WEB_APP="krepton-analytics-web"
STATIC_WEB_SKU="Free"

API_CUSTOM_HOSTNAME="api.kreptonanalytics.com"
WEB_CUSTOM_HOSTNAME="www.kreptonanalytics.com"
FRONTEND_URL="https://www.kreptonanalytics.com"
NODE_ENV_VALUE="production"
GEMINI_GROUNDING_ENABLED_VALUE="${GEMINI_GROUNDING_ENABLED:-true}"
SMTP_PORT_VALUE="${SMTP_PORT:-587}"

require_command() {
  local command_name="$1"
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Missing command: $command_name" >&2
    exit 1
  fi
}

require_env() {
  local variable_name="$1"
  if [ -z "${!variable_name:-}" ]; then
    echo "Set ${variable_name} in the shell before running this script. Do not write it into the file." >&2
    exit 1
  fi
}

resource_group_exists() {
  az group show --name "$RESOURCE_GROUP" --query name --output tsv >/dev/null 2>&1
}

log_analytics_exists() {
  az monitor log-analytics workspace show \
    --resource-group "$RESOURCE_GROUP" \
    --workspace-name "$LOG_ANALYTICS_WORKSPACE" \
    --query name --output tsv >/dev/null 2>&1
}

container_environment_exists() {
  az containerapp env show \
    --resource-group "$RESOURCE_GROUP" \
    --name "$CONTAINER_ENVIRONMENT" \
    --query name --output tsv >/dev/null 2>&1
}

postgres_exists() {
  az postgres flexible-server show \
    --resource-group "$RESOURCE_GROUP" \
    --name "$POSTGRES_SERVER" \
    --query name --output tsv >/dev/null 2>&1
}

container_app_exists() {
  az containerapp show \
    --resource-group "$RESOURCE_GROUP" \
    --name "$CONTAINER_APP" \
    --query name --output tsv >/dev/null 2>&1
}

static_web_app_exists() {
  az staticwebapp show \
    --resource-group "$RESOURCE_GROUP" \
    --name "$STATIC_WEB_APP" \
    --query name --output tsv >/dev/null 2>&1
}

postgres_host() {
  echo "${POSTGRES_SERVER}.postgres.database.azure.com"
}

urlencode() {
  require_command python3
  python3 -c 'import urllib.parse, sys; print(urllib.parse.quote(sys.argv[1], safe=""))' "$1"
}
