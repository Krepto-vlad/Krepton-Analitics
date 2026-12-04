#!/usr/bin/env bash
# PostgreSQL Flexible Server: Burstable B1ms, 32 GB, 7-day backup, no high availability.
# Public network stays on. The firewall allows Azure services. CLIENT_IP is required only when this script creates the server.
# A second run does not reset the admin password or the app_write password.

set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
require_command az

if ! resource_group_exists; then
  echo "Run 01-resource-group.sh first." >&2
  exit 1
fi

azure_services_rule_name="allow-azure-services"
operator_rule_name="operator-client"

firewall_rule_exists() {
  local rule_name="$1"
  az postgres flexible-server firewall-rule show \
    --resource-group "$RESOURCE_GROUP" \
    --server-name "$POSTGRES_SERVER" \
    --rule-name "$rule_name" \
    --query name --output tsv >/dev/null 2>&1
}

azure_services_rule_present() {
  local match_count
  match_count="$(az postgres flexible-server firewall-rule list \
    --resource-group "$RESOURCE_GROUP" \
    --server-name "$POSTGRES_SERVER" \
    --query "[?startIpAddress=='0.0.0.0' && endIpAddress=='0.0.0.0'] | length(@)" \
    --output tsv)"
  [ "$match_count" != "0" ]
}

created_server="false"
if ! postgres_exists; then
  require_env POSTGRES_ADMIN_PASSWORD
  require_env APP_WRITE_PASSWORD
  require_env CLIENT_IP
  created_server="true"

  az postgres flexible-server create \
    --resource-group "$RESOURCE_GROUP" \
    --name "$POSTGRES_SERVER" \
    --location "$LOCATION" \
    --version "$POSTGRES_VERSION" \
    --tier "$POSTGRES_TIER" \
    --sku-name "$POSTGRES_SKU" \
    --storage-size "$POSTGRES_STORAGE_GB" \
    --backup-retention "$POSTGRES_BACKUP_RETENTION_DAYS" \
    --high-availability Disabled \
    --public-access 0.0.0.0 \
    --admin-user "$POSTGRES_ADMIN" \
    --admin-password "$POSTGRES_ADMIN_PASSWORD" \
    --database-name "$POSTGRES_DATABASE" \
    --yes \
    --output none

  echo "Created ${POSTGRES_SERVER}. Firewall allows Azure services on port ${POSTGRES_PORT}."
else
  echo "PostgreSQL server ${POSTGRES_SERVER} already exists. Password was not changed."
fi

if ! azure_services_rule_present; then
  az postgres flexible-server firewall-rule create \
    --resource-group "$RESOURCE_GROUP" \
    --server-name "$POSTGRES_SERVER" \
    --rule-name "$azure_services_rule_name" \
    --start-ip-address 0.0.0.0 \
    --end-ip-address 0.0.0.0 \
    --output none
  echo "Added the Azure services firewall rule."
fi

if [ "$created_server" = "true" ]; then
  if ! firewall_rule_exists "$operator_rule_name"; then
    az postgres flexible-server firewall-rule create \
      --resource-group "$RESOURCE_GROUP" \
      --server-name "$POSTGRES_SERVER" \
      --rule-name "$operator_rule_name" \
      --start-ip-address "$CLIENT_IP" \
      --end-ip-address "$CLIENT_IP" \
      --output none
    echo "Added operator firewall rule ${operator_rule_name} for ${CLIENT_IP}."
    echo "Remove that rule after the role setup if this address should not keep access."
  fi
fi

# The migration creates app_write as NOLOGIN. The API connects as a LOGIN user.
# Password is set only for a server this run just created.
if [ "$created_server" = "true" ]; then
  require_command psql
  sql_password="${APP_WRITE_PASSWORD//\'/\'\'}"
  PGPASSWORD="$POSTGRES_ADMIN_PASSWORD" psql \
    "host=$(postgres_host) port=${POSTGRES_PORT} user=${POSTGRES_ADMIN} dbname=${POSTGRES_DATABASE} sslmode=require" \
    --set=ON_ERROR_STOP=1 \
    --quiet \
    <<SQL
DO \$do\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${APP_WRITE_ROLE}') THEN
    CREATE ROLE ${APP_WRITE_ROLE} LOGIN PASSWORD '${sql_password}';
  ELSE
    ALTER ROLE ${APP_WRITE_ROLE} WITH LOGIN PASSWORD '${sql_password}';
  END IF;
END
\$do\$;
SQL
  unset sql_password
  echo "app_write can log in. The password was not printed."
fi
