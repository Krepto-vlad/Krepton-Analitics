#!/usr/bin/env bash
# API container: external HTTPS ingress to port 3001, scale 0 to 3, 0.25 CPU, 0.5 Gi.
# Connection strings and signing secrets are Container App secrets. Plain settings stay env vars.
# A second run leaves the running app and its secrets unchanged.

set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
require_command az

if ! container_environment_exists || ! postgres_exists; then
  echo "Run 02-container-environment.sh and 03-postgres.sh first." >&2
  exit 1
fi

if container_app_exists; then
  echo "Container app ${CONTAINER_APP} already exists. Image and secrets were not changed."
  echo "Image rollouts stay in .github/workflows/deploy.yml."
  exit 0
fi

require_env POSTGRES_ADMIN_PASSWORD
require_env APP_WRITE_PASSWORD
require_env JWT_SECRET
require_env PORTFOLIO_SECRET
require_env GEMINI_API_KEY
require_env SMTP_PASSWORD
require_env SMTP_HOST
require_env SMTP_USER
require_env SMTP_FROM
require_env GOOGLE_CLIENT_ID
require_env GHCR_USERNAME
require_env GHCR_TOKEN

database_host="$(postgres_host)"
admin_password_encoded="$(urlencode "$POSTGRES_ADMIN_PASSWORD")"
app_write_password_encoded="$(urlencode "$APP_WRITE_PASSWORD")"
database_url="postgresql://${APP_WRITE_ROLE}:${app_write_password_encoded}@${database_host}:${POSTGRES_PORT}/${POSTGRES_DATABASE}?sslmode=require"
database_migrate_url="postgresql://${POSTGRES_ADMIN}:${admin_password_encoded}@${database_host}:${POSTGRES_PORT}/${POSTGRES_DATABASE}?sslmode=require"

az containerapp create \
  --name "$CONTAINER_APP" \
  --resource-group "$RESOURCE_GROUP" \
  --environment "$CONTAINER_ENVIRONMENT" \
  --image "$CONTAINER_IMAGE" \
  --registry-server ghcr.io \
  --registry-username "$GHCR_USERNAME" \
  --registry-password "$GHCR_TOKEN" \
  --ingress external \
  --target-port "$CONTAINER_TARGET_PORT" \
  --cpu "$CONTAINER_CPU" \
  --memory "$CONTAINER_MEMORY" \
  --min-replicas "$CONTAINER_MIN_REPLICAS" \
  --max-replicas "$CONTAINER_MAX_REPLICAS" \
  --secrets \
    "database-url=${database_url}" \
    "database-migrate-url=${database_migrate_url}" \
    "jwt-secret=${JWT_SECRET}" \
    "portfolio-secret=${PORTFOLIO_SECRET}" \
    "gemini-api-key=${GEMINI_API_KEY}" \
    "smtp-password=${SMTP_PASSWORD}" \
  --env-vars \
    "DATABASE_URL=secretref:database-url" \
    "DATABASE_MIGRATE_URL=secretref:database-migrate-url" \
    "JWT_SECRET=secretref:jwt-secret" \
    "PORTFOLIO_SECRET=secretref:portfolio-secret" \
    "GEMINI_API_KEY=secretref:gemini-api-key" \
    "SMTP_PASSWORD=secretref:smtp-password" \
    "NODE_ENV=${NODE_ENV_VALUE}" \
    "PORT=${CONTAINER_TARGET_PORT}" \
    "FRONTEND_URL=${FRONTEND_URL}" \
    "GEMINI_GROUNDING_ENABLED=${GEMINI_GROUNDING_ENABLED_VALUE}" \
    "SMTP_HOST=${SMTP_HOST}" \
    "SMTP_PORT=${SMTP_PORT_VALUE}" \
    "SMTP_USER=${SMTP_USER}" \
    "SMTP_FROM=${SMTP_FROM}" \
    "GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID}" \
  --output none

unset database_url database_migrate_url admin_password_encoded app_write_password_encoded

echo "Created ${CONTAINER_APP}. Ingress is external HTTPS to port ${CONTAINER_TARGET_PORT}."
echo "The default hostname is printed by: az containerapp show -g ${RESOURCE_GROUP} -n ${CONTAINER_APP} --query properties.configuration.ingress.fqdn -o tsv"
