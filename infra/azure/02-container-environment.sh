#!/usr/bin/env bash
# Log Analytics workspace and the Container Apps environment.
# The workspace name is the one already attached to krepton-analytics-env.
# A second run does not create another workspace.

set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
require_command az

if ! resource_group_exists; then
  echo "Run 01-resource-group.sh first." >&2
  exit 1
fi

if ! log_analytics_exists; then
  az monitor log-analytics workspace create \
    --resource-group "$RESOURCE_GROUP" \
    --workspace-name "$LOG_ANALYTICS_WORKSPACE" \
    --location "$LOCATION" \
    --output none
  echo "Created Log Analytics workspace ${LOG_ANALYTICS_WORKSPACE}."
else
  echo "Log Analytics workspace ${LOG_ANALYTICS_WORKSPACE} already exists."
fi

if container_environment_exists; then
  echo "Container Apps environment ${CONTAINER_ENVIRONMENT} already exists."
  exit 0
fi

workspace_customer_id="$(az monitor log-analytics workspace show \
  --resource-group "$RESOURCE_GROUP" \
  --workspace-name "$LOG_ANALYTICS_WORKSPACE" \
  --query customerId \
  --output tsv)"
workspace_key="$(az monitor log-analytics workspace get-shared-keys \
  --resource-group "$RESOURCE_GROUP" \
  --workspace-name "$LOG_ANALYTICS_WORKSPACE" \
  --query primarySharedKey \
  --output tsv)"

az containerapp env create \
  --name "$CONTAINER_ENVIRONMENT" \
  --resource-group "$RESOURCE_GROUP" \
  --location "$LOCATION" \
  --enable-workload-profiles true \
  --logs-destination log-analytics \
  --logs-workspace-id "$workspace_customer_id" \
  --logs-workspace-key "$workspace_key" \
  --output none

unset workspace_key

echo "Created Container Apps environment ${CONTAINER_ENVIRONMENT}."
