#!/usr/bin/env bash
set -euo pipefail

# Enforce execution inside phase3a-portal/ (prevents overwriting site with root marketing app)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

NETLIFY_DEMO_SITE_ID="e2653a23-41aa-41bd-81a3-7195a455f1ab"
HISTORY_LOG=".netlify-demo-releases.log"

if [[ "${1:-}" == "rollback" ]]; then
  TARGET_DEPLOY_ID="${2:-}"
  if [[ -z "${TARGET_DEPLOY_ID}" ]]; then
    echo "Usage: ./deploy-demo.sh rollback <netlify_deploy_id>"
    if [[ -f "${HISTORY_LOG}" ]]; then
      echo ""
      echo "Recent demo releases:"
      tail -n 10 "${HISTORY_LOG}"
    fi
    exit 1
  fi

  echo "⏪ Rolling back securebase-demo (${NETLIFY_DEMO_SITE_ID}) to deploy ${TARGET_DEPLOY_ID}..."
  npx netlify api restoreSiteDeploy --data "{\"site_id\":\"${NETLIFY_DEMO_SITE_ID}\",\"deploy_id\":\"${TARGET_DEPLOY_ID}\"}"
  echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) | ROLLBACK | restored_deploy=${TARGET_DEPLOY_ID}" >> "${HISTORY_LOG}"
  echo "✅ Rollback complete: https://demo.securebase.tximhotep.com"
  exit 0
fi

GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo 'local')"
RELEASE_TAG="demo-${GIT_SHA}-$(date -u +%Y%m%d%H%M)"

echo "🚀 Building SecureBase Demo Portal (${RELEASE_TAG}) from ${SCRIPT_DIR}..."
export VITE_DEMO_MODE=true
export VITE_APP_VERSION="${RELEASE_TAG}"

if [[ -f ".env.demo" ]]; then
  cp .env.demo .env
fi

npm run build

echo "📦 Deploying atomic release ${RELEASE_TAG} to Netlify site ${NETLIFY_DEMO_SITE_ID}..."
DEPLOY_JSON="$(npx netlify deploy \
  --prod \
  --dir=dist \
  --site="${NETLIFY_DEMO_SITE_ID}" \
  --message="${RELEASE_TAG}" \
  --json)"

DEPLOY_ID="$(echo "${DEPLOY_JSON}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.deploy_id || '')")"
DEPLOY_URL="$(echo "${DEPLOY_JSON}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.deploy_url || 'https://demo.securebase.tximhotep.com')")"

echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) | DEPLOY | tag=${RELEASE_TAG} | deploy_id=${DEPLOY_ID} | url=${DEPLOY_URL}" >> "${HISTORY_LOG}"

echo ""
echo "✅ Deploy complete!"
echo "   Release Tag : ${RELEASE_TAG}"
echo "   Deploy ID   : ${DEPLOY_ID}"
echo "   Live URL    : https://demo.securebase.tximhotep.com"
echo ""
echo "⏪ To rollback instantly if needed:"
echo "   ./deploy-demo.sh rollback ${DEPLOY_ID}"
