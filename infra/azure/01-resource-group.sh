#!/usr/bin/env bash
# Creates the resource group. A second run leaves the existing group as it is.

set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
require_command az

if resource_group_exists; then
  echo "Resource group ${RESOURCE_GROUP} already exists."
  exit 0
fi

az group create \
  --name "$RESOURCE_GROUP" \
  --location "$LOCATION" \
  --output none

echo "Created resource group ${RESOURCE_GROUP} in ${LOCATION}."
