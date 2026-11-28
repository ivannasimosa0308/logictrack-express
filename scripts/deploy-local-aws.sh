#!/usr/bin/env bash
set -euo pipefail

BUCKET_NAME="${1:-logitrack-express-web}"
API_URL="${2:-http://localhost:3001/api}"
CONTAINER_NAME="logitrack-localstack"

echo "==> [1/5] Compilando cliente React + Ionic con VITE_API_URL=${API_URL}..."
VITE_API_URL="${API_URL}" npm --prefix client run build

echo "==> [2/5] Levantando emulador LocalStack (perfil aws)..."
docker compose --profile aws up -d localstack

echo "==> Esperando a que LocalStack esté en estado healthy..."
for _ in {1..20}; do
  status="$(docker inspect --format '{{.State.Health.Status}}' "${CONTAINER_NAME}" 2>/dev/null || true)"
  if [[ "${status}" == "healthy" ]]; then
    break
  fi
  sleep 2
done

echo "==> [3/5] Creando bucket S3 (${BUCKET_NAME}) y configurando Static Website Hosting..."
if ! docker exec "${CONTAINER_NAME}" awslocal s3api head-bucket --bucket "${BUCKET_NAME}" 2>/dev/null; then
  docker exec "${CONTAINER_NAME}" awslocal s3 mb "s3://${BUCKET_NAME}" --region eu-west-1
fi
docker exec "${CONTAINER_NAME}" awslocal s3 website "s3://${BUCKET_NAME}" --index-document index.html --error-document index.html

echo "==> [4/5] Sincronizando artefactos de client/dist al bucket S3..."
docker exec "${CONTAINER_NAME}" awslocal s3 sync /workspace/client-dist "s3://${BUCKET_NAME}" --delete

echo "==> [5/5] Registrando parámetro de configuración en AWS SSM Parameter Store..."
docker exec "${CONTAINER_NAME}" awslocal ssm put-parameter \
  --name "/logitrack/prod/mongodb_uri" \
  --value "mongodb://mongo:27017/logitrack_express" \
  --type "String" \
  --overwrite >/dev/null

echo "--- Verificación de objetos en S3 ---"
docker exec "${CONTAINER_NAME}" awslocal s3 ls "s3://${BUCKET_NAME}" --recursive

echo "--- Verificación de parámetro en SSM Parameter Store ---"
docker exec "${CONTAINER_NAME}" awslocal ssm get-parameter \
  --name "/logitrack/prod/mongodb_uri" \
  --query "Parameter.{Name:Name,Type:Type,Value:Value}" \
  --output table

echo "Despliegue en S3 completado:"
echo "  - S3 Website: http://${BUCKET_NAME}.s3-website.localhost.localstack.cloud:4566/"
echo "  - Path-style: http://localhost:4566/${BUCKET_NAME}/index.html"
