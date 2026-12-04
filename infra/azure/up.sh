#!/usr/bin/env bash
# Stands up the Azure resources. Does not deploy a new image and does not bind DNS.
# Image rollouts stay in .github/workflows/deploy.yml.
# Custom hostnames are 06-custom-domains.sh, after the CNAME records exist.
#
# Required only when a resource is missing:
#   POSTGRES_ADMIN_PASSWORD, APP_WRITE_PASSWORD, CLIENT_IP
#   JWT_SECRET, PORTFOLIO_SECRET, GEMINI_API_KEY
#   SMTP_PASSWORD, SMTP_HOST, SMTP_USER, SMTP_FROM, GOOGLE_CLIENT_ID
#   GHCR_USERNAME, GHCR_TOKEN
# Optional: GEMINI_GROUNDING_ENABLED (default true), SMTP_PORT (default 587)

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

"$script_dir/01-resource-group.sh"
"$script_dir/02-container-environment.sh"
"$script_dir/03-postgres.sh"
"$script_dir/04-container-app.sh"
"$script_dir/05-static-web-app.sh"

echo "Azure resources are in place. Point DNS, then run 06-custom-domains.sh."
