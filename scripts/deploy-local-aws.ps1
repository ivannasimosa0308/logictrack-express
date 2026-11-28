param(
    [string]$BucketName = "logitrack-express-web",
    [string]$ApiUrl = "http://localhost:3001/api",
    [string]$ContainerName = "logitrack-localstack"
)

$ErrorActionPreference = "Stop"

Write-Host "==> [1/5] Compilando cliente React + Ionic con VITE_API_URL=$ApiUrl..." -ForegroundColor Cyan
$env:VITE_API_URL = $ApiUrl
npm --prefix client run build
if ($LASTEXITCODE -ne 0) {
    throw "Error al compilar el cliente."
}

Write-Host "==> [2/5] Levantando emulador LocalStack (perfil aws) y actualizando CORS de API..." -ForegroundColor Cyan
docker compose --profile aws up -d localstack api
if ($LASTEXITCODE -ne 0) {
    throw "Error al iniciar el contenedor de LocalStack."
}

Write-Host "==> Esperando a que LocalStack este en estado healthy..." -ForegroundColor Yellow
for ($i = 1; $i -le 20; $i++) {
    $status = docker inspect --format "{{.State.Health.Status}}" $ContainerName 2>$null
    if ($status -eq "healthy") {
        break
    }
    Start-Sleep -Seconds 2
}

Write-Host "==> [3/5] Creando bucket S3 ($BucketName) y configurando Static Website Hosting (SPA)..." -ForegroundColor Cyan
docker exec $ContainerName awslocal s3api head-bucket --bucket $BucketName 2>$null
if ($LASTEXITCODE -ne 0) {
    docker exec $ContainerName awslocal s3 mb "s3://$BucketName" --region eu-west-1
}
docker exec $ContainerName awslocal s3 website "s3://$BucketName" --index-document index.html --error-document index.html

Write-Host "==> [4/5] Sincronizando artefactos de client/dist al bucket S3..." -ForegroundColor Cyan
docker exec $ContainerName awslocal s3 sync /workspace/client-dist "s3://$BucketName" --delete

Write-Host "==> [5/5] Registrando parametro de configuracion en AWS SSM Parameter Store..." -ForegroundColor Cyan
docker exec $ContainerName awslocal ssm put-parameter `
    --name "/logitrack/prod/mongodb_uri" `
    --value "mongodb://mongo:27017/logitrack_express" `
    --type "String" `
    --overwrite | Out-Null

Write-Host "`n--- Verificacion de objetos en S3 ---" -ForegroundColor Green
docker exec $ContainerName awslocal s3 ls "s3://$BucketName" --recursive

Write-Host "`n--- Verificacion de parametro en SSM Parameter Store ---" -ForegroundColor Green
docker exec $ContainerName awslocal ssm get-parameter --name "/logitrack/prod/mongodb_uri" --query "Parameter.{Name:Name,Type:Type,Value:Value}" --output table

$s3WebsiteUrl = "http://$BucketName.s3-website.localhost.localstack.cloud:4566/"
$s3PathUrl = "http://localhost:4566/$BucketName/index.html"

Write-Host "`n================================================================" -ForegroundColor Green
Write-Host "Despliegue en emulador AWS S3 completado correctamente." -ForegroundColor Green
Write-Host "URL S3 Website (SPA) : $s3WebsiteUrl" -ForegroundColor Yellow
Write-Host "URL S3 Path-style    : $s3PathUrl" -ForegroundColor Yellow
Write-Host "================================================================" -ForegroundColor Green
