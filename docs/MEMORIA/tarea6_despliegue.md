# Tarea 6 — Despliegue Multi-Entorno: Docker, Emulador AWS (LocalStack), CI/CD y Vercel

---

## 1. Objetivo y encaje en el enunciado (Entregables 2 y 3)

Una vez verificados los requisitos funcionales, reactivos y de accesibilidad (RA1–RA4 + uso crítico de IA) de **LogiTrack Express**, esta sección documenta la ingeniería de despliegue y entrega continua que cubre los **Entregables 2 y 3**:

- **Entregable 2 — Despliegue local contenedorizado, simulación cloud en AWS y CI/CD:**
  - Empaquetado reproducible mediante imágenes **Docker multi-stage** y orquestación con **Docker Compose** (`mongo`, `api`, `web`).
  - Simulación de infraestructura en la nube sin coste ni credenciales reales con **LocalStack** (publicación del bundle estático en un bucket **Amazon S3** con *Static Website Hosting* y externalización de parámetros en **AWS SSM Parameter Store**).
  - Pipeline automatizado en **GitHub Actions** ([`.github/workflows/ci-cd.yml`](../../.github/workflows/ci-cd.yml)) que valida tipado estricto, linter, tests unitarios, compilación y construcción de imágenes antes de autorizar cualquier despliegue.
- **Entregable 3 — Despliegue público en producción (Vercel + MongoDB Atlas):**
  - Adaptación del servidor Express a **Serverless Functions** ([`api/index.ts`](../../api/index.ts)) con reutilización de conexión a MongoDB Atlas en `globalThis` ([`server/src/db.ts`](../../server/src/db.ts)) y reglas de enrutado SPA en [`vercel.json`](../../vercel.json).

---

## 2. Arquitectura de despliegue

El siguiente diagrama Mermaid resume las tres vías de ejecución del sistema y cómo el pipeline de CI/CD actúa como puerta de calidad única:

```mermaid
flowchart TD
  subgraph Git["Repositorio GitHub (develop / main)"]
    CODE["Código fuente (client/ + server/ + api/)"]
  end

  subgraph CICD["GitHub Actions (.github/workflows/ci-cd.yml)"]
    Q["Job 1: quality<br/>npm ci + tsc + eslint + vitest (9/9) + vite build"]
    DV["Job 2: docker-verify<br/>docker compose config + docker build multi-stage"]
    AWS_CD["Job 3: cd-aws-emulator<br/>LocalStack S3 Website + SSM Parameter Store"]
    VERCEL_CD["Job 4: cd-vercel (rama main)<br/>Despliegue a producción en Vercel"]
  end

  subgraph V1["Vía 1: Entorno Local Docker Compose"]
    WEB_C["Contenedor web (nginx:1.27-alpine :8080)<br/>SPA + try_files + proxy /api/"]
    API_C["Contenedor api (node:22-alpine :3001)<br/>USER node + HEALTHCHECK /api/health"]
    MONGO_C["Contenedor mongo (mongo:7.0 :27017)<br/>Volumen logitrack_mongo_data"]
    WEB_C -->|"http://api:3001/api/"| API_C --> MONGO_C
  end

  subgraph V2["Vía 2: Emulador AWS LocalStack (:4566)"]
    S3["Bucket S3: logitrack-express-web<br/>Static Website Hosting (index/error: index.html)"]
    SSM["SSM Parameter Store<br/>/logitrack/prod/mongodb_uri"]
  end

  subgraph V3["Vía 3: Producción Cloud (Vercel + Atlas)"]
    CDN["Vercel Edge Network<br/>client/dist (SPA estática)"]
    SF["Vercel Serverless Function<br/>/api/index.ts (Express + caché Mongoose)"]
    ATLAS[("MongoDB Atlas<br/>Cluster M0 + Índices B-Tree")]
    CDN -->|"/api/* (same-origin)"| SF -->|"TLS + globalThis cache"| ATLAS
  end

  CODE --> Q --> DV
  DV --> AWS_CD --> S3
  AWS_CD --> SSM
  DV --> VERCEL_CD --> CDN
  VERCEL_CD --> SF
```

---

## 3. Despliegue local con Docker y Docker Compose (Fase A)

### 3.1. Qué se implementó

Se diseñaron dos `Dockerfile` multietapa independientes acompañados de sus respectivos `.dockerignore` y un archivo [`docker-compose.yml`](../../docker-compose.yml) en la raíz que levanta la pila completa con un único comando (`docker compose up --build -d`).

#### Fragmento 1 — `server/Dockerfile` (multi-stage, usuario no root y `HEALTHCHECK`)

```dockerfile
# Etapa 1: compilación de TypeScript
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Etapa 2: imagen ligera de producción
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/index.js"]
```

#### Fragmento 2 — `client/nginx.conf` (proxy inverso `/api/` y fallback SPA)

```nginx
    # Proxy inverso hacia el contenedor de la API Express (evita CORS en despliegue Docker)
    location /api/ {
        proxy_pass http://api:3001/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Fallback SPA para rutas del cliente React + Ionic
    location / {
        try_files $uri $uri/ /index.html;
    }
```

#### Fragmento 3 — `docker-compose.yml` (dependencias condicionadas a `service_healthy`)

```yaml
  api:
    build:
      context: ./server
    depends_on:
      mongo:
        condition: service_healthy
    environment:
      NODE_ENV: production
      PORT: 3001
      MONGODB_URI: ${MONGODB_URI:-mongodb://mongo:27017/logitrack_express}
```

### 3.2. Decisiones técnicas de Docker

| Decisión | Alternativa descartada | Criterio técnico |
| :--- | :--- | :--- |
| **Build multi-stage (`node:22-alpine` → `runner` sin `devDependencies` / `nginx:1.27-alpine`)** | Imagen de una sola etapa con código `.ts`, `typescript`, `vitest` y `eslint` instalados. | Reducir el tamaño final (`75.1 MB` en `web` y `265 MB` en `api`) y eliminar herramientas de compilación en producción. |
| **`VITE_API_URL=/api` en tiempo de build + proxy inverso en Nginx** | Apuntar a `http://localhost:3001/api` desde el navegador o abrir CORS a `*`. | Las variables `VITE_*` se incrustan estáticamente al compilar. Con `/api`, el navegador habla con un único origen (`localhost:8080`) y Nginx enruta internamente a `http://api:3001/api/`. |
| **`USER node` + `HEALTHCHECK` + `depends_on: condition: service_healthy`** | Ejecutar como `root` y usar `depends_on` simple sin condición de salud. | Cumplir el principio de mínimo privilegio y garantizar que `api` solo arranque cuando `mongosh` responde `ping` y `web` cuando `/api/health` devuelve HTTP `200`. |

---

## 4. Simulación en la nube con AWS Emulator — LocalStack (Fase B)

### 4.1. Qué se simula y limitaciones frente a AWS real

Mediante el servicio `localstack` (`localstack/localstack:3.8.1`, bajo el perfil `aws` de Docker Compose) se emulan localmente dos servicios de Amazon Web Services en el puerto `4566`:
1. **Amazon S3 (Simple Storage Service):** creación del bucket `s3://logitrack-express-web`, configuración de **Static Website Hosting** (`--index-document index.html --error-document index.html`) y sincronización de `client/dist`.
2. **AWS Systems Manager Parameter Store (SSM):** almacenamiento del parámetro `/logitrack/prod/mongodb_uri` para demostrar cómo desacoplar la configuración del código fuente.

**Qué NO garantiza un emulador respecto a AWS real:**
- No evalúa con fidelidad total las políticas **IAM** reales, permisos entre cuentas ni *S3 Block Public Access*.
- No reproduce la latencia de red real, distribución CDN en bordes de **Amazon CloudFront**, propagación DNS ni certificados TLS de ACM.
- No ofrece durabilidad multi-AZ (`99.999999999 %`) ni escalado elástico real: los objetos residen en el volumen local del contenedor.

### 4.2. Fragmento del script reproducible (`scripts/deploy-local-aws.ps1`)

```powershell
Write-Host "==> [3/5] Creando bucket S3 ($BucketName) y configurando Static Website Hosting (SPA)..."
docker exec $ContainerName awslocal s3api head-bucket --bucket $BucketName 2>$null
if ($LASTEXITCODE -ne 0) {
    docker exec $ContainerName awslocal s3 mb "s3://$BucketName" --region eu-west-1
}
docker exec $ContainerName awslocal s3 website "s3://$BucketName" --index-document index.html --error-document index.html

Write-Host "==> [4/5] Sincronizando artefactos de client/dist al bucket S3..."
docker exec $ContainerName awslocal s3 sync /workspace/client-dist "s3://$BucketName" --delete

Write-Host "==> [5/5] Registrando parametro de configuracion en AWS SSM Parameter Store..."
docker exec $ContainerName awslocal ssm put-parameter `
    --name "/logitrack/prod/mongodb_uri" `
    --value "mongodb://mongo:27017/logitrack_express" `
    --type "String" --overwrite | Out-Null
```

### 4.3. Decisiones técnicas del emulador AWS

| Decisión | Alternativa descartada | Criterio técnico |
| :--- | :--- | :--- |
| **Fijar `localstack/localstack:3.8.1` con credenciales ficticias (`test`/`test`)** | `localstack/localstack:latest` (exige cuenta y `LOCALSTACK_AUTH_TOKEN` desde marzo de 2026); MinIO (carece de S3 Website y SSM). | Garantizar que el proyecto y el pipeline de GitHub Actions funcionen de forma 100 % autónoma sin tokens propietarios ni instalar AWS CLI en Windows (usa `awslocal` dentro del contenedor). |
| **Montar `./client/dist:/workspace/client-dist:ro` en solo lectura** | Copiar archivos manualmente con `docker cp` en cada build. | Sincronización inmediata (`awslocal s3 sync`) tras compilar con Vite, preservando la inmutabilidad del host (`:ro`). |

---

## 5. Pipeline de CI/CD con GitHub Actions (Fase C)

### 5.1. Diagrama de encadenamiento de jobs

```mermaid
flowchart LR
  PUSH["push / pull_request<br/>(develop, main)"] --> J1["Job 1: quality<br/>tsc + eslint + vitest + build<br/>+ upload-artifact"]
  J1 --> J2["Job 2: docker-verify<br/>compose config + build api & web"]
  J2 --> J3["Job 3: cd-aws-emulator<br/>S3 website + SSM + curl 200"]
  J2 -->|"Solo en push a main"| J4["Job 4: cd-vercel<br/>Despliegue a producción"]
```

### 5.2. Fragmento clave de `.github/workflows/ci-cd.yml`

```yaml
permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  quality:
    name: "CI: Calidad, Tests y Build"
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: "npm"
          cache-dependency-path: |
            server/package-lock.json
            client/package-lock.json
      - working-directory: server
        run: npm ci && npm run typecheck && npm run lint && npm run build
      - working-directory: client
        env:
          VITE_API_URL: /api
        run: npm ci && npm run typecheck && npm run lint && npm test && npm run build
```

### 5.3. Buenas prácticas y gestión de secretos aplicadas

1. **`permissions: contents: read`:** restringe el `GITHUB_TOKEN` a solo lectura siguiendo el principio de mínimo privilegio.
2. **Acciones con versión mayor fijada (`@v4`):** evita roturas imprevistas y riesgos de cadena de suministro.
3. **`concurrency` con `cancel-in-progress: true`:** cancela ejecuciones obsoletas si se envían varios commits seguidos a la misma rama.
4. **`npm ci` en lugar de `npm install`:** garantiza instalaciones deterministas basadas estrictamente en `package-lock.json`.
5. **Puerta de calidad con `needs:`:** ni `cd-aws-emulator` ni `cd-vercel` pueden ejecutarse si falla un solo test de Vitest, una regla de ESLint, el chequeo `tsc --noEmit` o la compilación de los `Dockerfile`.
6. **Secretos fuera del código:** ninguna credencial real reside en el workflow ni en el repositorio; los secretos se inyectan exclusivamente desde **GitHub Secrets** / **Vercel Environment Variables**.

---

## 6. Despliegue en Producción con Vercel y MongoDB Atlas (Fase D)

### 6.1. Arquitectura elegida: Proyecto unificado (Static SPA + Serverless API)

Se eligió desplegar **un único proyecto en Vercel** que sirve el bundle estático (`client/dist`) desde la CDN de Vercel y ejecuta la API Express como **Serverless Function** en [`api/index.ts`](../../api/index.ts) bajo el mismo dominio (`/api/*`). Esto elimina problemas de CORS en producción (*same-origin*) y mantiene una única URL pública.

#### Fragmento 1 — `vercel.json` (rewrites de `/api/*` y fallback SPA)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "VITE_API_URL=/api npm --prefix client install && VITE_API_URL=/api npm --prefix client run build",
  "outputDirectory": "client/dist",
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/index.ts" },
    { "source": "/((?!api/).*)", "destination": "/index.html" }
  ]
}
```

#### Fragmento 2 — `server/src/db.ts` (caché global de conexión Mongoose en Serverless)

```typescript
const cached: MongooseGlobalCache = globalThis.__logitrackMongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__logitrackMongooseCache = cached;

export async function connectToDatabase(uri?: string): Promise<typeof mongoose> {
  const mongoUri = uri ?? process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('Falta la variable de entorno MONGODB_URI para conectar con MongoDB.');
  }
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }
  if (!cached.promise) {
    cached.promise = mongoose.connect(mongoUri, {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}
```

### 6.2. Seguridad en MongoDB Atlas y CORS

- **Network Access en Atlas (`0.0.0.0/0`) y mitigación:** Vercel Serverless ejecuta las funciones en contenedores efímeros con direcciones IP dinámicas de AWS Lambda. Al no disponer de IP fija en el plan Hobby, es necesario autorizar `0.0.0.0/0` en la lista de IPs de MongoDB Atlas. Este riesgo se mitiga mediante tres controles:
  1. Conexión cifrada obligatoria por **TLS/SSL** (`mongodb+srv://`).
  2. Usuario de base de datos con **permisos mínimos** (`readWrite` restringido únicamente a la base de datos `logitrack_express`, nunca rol `atlasAdmin`).
  3. Contraseña robusta almacenada exclusivamente como variable de entorno cifrada en Vercel (`MONGODB_URI`).
- **CORS sin `*`:** [`server/src/app.ts`](../../server/src/app.ts) valida el origen contra la lista blanca `CORS_ORIGINS` e incorpora automáticamente los dominios inyectados por Vercel (`https://${process.env.VERCEL_URL}` y `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`).

---

## 7. Resultados y evidencias para la memoria PDF

La memoria actual contiene 16 figuras (Figura 1 a Figura 16). Si se incluye la captura adicional de navegación o se continúa la numeración directamente, las figuras de despliegue se numeran a partir de la **Figura 17 / Figura 18**:

| Evidencia exigida | Dónde se verifica | Archivo de captura sugerido | Pie de figura propuesto para la memoria PDF |
| :--- | :--- | :--- | :--- |
| Arranque de Docker Compose y seed inicial | Terminal PowerShell (`docker compose up --build -d` + `seed:prod`) | `T6_01_docker_up.png` | **Figura 18.** Construcción multi-stage, arranque de los servicios `mongo`, `api` y `web` con Docker Compose y carga idempotente de los 8 paquetes iniciales. |
| Contenedores `healthy` y tamaño de imágenes | Terminal (`docker ps` + `docker images logitrack-express*`) | `T6_02_docker_ps_images.png` | **Figura 19.** Verificación del estado `(healthy)` en los tres contenedores y tamaño optimizado de las imágenes multi-stage (`75,1 MB` cliente Nginx y `265 MB` API Node). |
| App funcionando en contenedor Docker | Navegador en `http://localhost:8080` con pestaña Red/Consola | `T6_03_docker_web_8080.png` | **Figura 20.** Aplicación LogiTrack Express servida desde el contenedor Nginx en `http://localhost:8080` enrutando peticiones `/api/packages` hacia el contenedor Express. |
| Despliegue S3 + SSM en emulador AWS | Terminal ejecutando `scripts/deploy-local-aws.ps1` | `T6_04_aws_s3_deploy_ls.png` | **Figura 21.** Publicación automatizada del bundle en el bucket S3 `logitrack-express-web`, listado de objetos (`awslocal s3 ls`) y parámetro `/logitrack/prod/mongodb_uri` en SSM Parameter Store. |
| App servida desde el bucket S3 local | Navegador en `http://logitrack-express-web.s3-website.localhost.localstack.cloud:4566/` | `T6_05_aws_s3_browser.png` | **Figura 22.** Interfaz de LogiTrack Express cargada desde el endpoint de Static Website Hosting del bucket S3 en LocalStack conectada a la API local. |
| Pipeline CI/CD en verde en GitHub Actions | Pestaña *Actions* del repositorio GitHub (vista general y artefacto) | `T6_06_ci_cd_overview.png` | **Figura 23.** Ejecución exitosa del pipeline CI/CD en GitHub Actions mostrando el encadenamiento de jobs (`quality` → `docker-verify` → `cd-aws-emulator`) y el artefacto `logitrack-client-dist`. |
| Detalle de pasos del job de calidad en CI | Pestaña *Actions* → detalle de pasos de `CI: Calidad, Tests y Build` | `T6_07_ci_cd_steps.png` | **Figura 24.** Detalle de los pasos de verificación continua superados en GitHub Actions (`npm ci`, `tsc --noEmit`, `ESLint`, `Vitest` 9/9 y `vite build`). |
| Proyecto desplegado en Vercel (*Ready*) y variables | Panel de Vercel (*Deployments* + *Environment Variables* con valores ocultos) | `T6_08_vercel_dashboard_env.png` | **Figura 25.** Panel de Vercel mostrando el despliegue en estado *Ready* y las variables de entorno configuradas (`MONGODB_URI`, `CORS_ORIGINS`) con sus valores ocultos. |
| App en producción en la URL pública de Vercel | Navegador en `https://<tu-proyecto>.vercel.app` con consola limpia | `T6_09_vercel_live_app.png` | **Figura 26.** Aplicación funcionando de extremo a extremo en la URL pública de Vercel conectada a MongoDB Atlas con 0 errores ni advertencias en consola. |
| Auditoría Lighthouse en producción (Vercel) | Chrome DevTools Lighthouse (Incógnito, Móvil) sobre la URL de Vercel | `T6_10_vercel_lighthouse_100.png` | **Figura 27.** Auditoría Lighthouse ejecutada sobre la URL pública de producción en Vercel confirmando el mantenimiento del `100 / 100` en Accesibilidad. |

---

## 8. Problemas reales encontrados y cómo se resolvieron

1. **Conflicto de puerto `3001` al levantar el contenedor `logitrack-api`:**
   - *Síntoma:* Durante el primer `docker compose up -d`, `logitrack-mongo` pasó a estado `healthy`, pero `logitrack-api` falló con `bind: Only one usage of each socket address (0.0.0.0:3001) is normally permitted`.
   - *Causa:* Había un proceso `node.exe` local (del servidor de desarrollo `npm run dev`) ocupando el puerto `3001` en Windows.
   - *Solución:* Se identificó el PID con `Get-NetTCPConnection -LocalPort 3001`, se detuvo el proceso local y se parametrizó `API_PORT` en `docker-compose.yml` (`${API_PORT:-3001}:3001`).
2. **Política de autenticación de `localstack:latest` en 2026 e idempotencia del bucket S3:**
   - *Síntoma:* La imagen `localstack/localstack:latest` exige desde marzo de 2026 una cuenta activa y `LOCALSTACK_AUTH_TOKEN`. Además, al ejecutar `awslocal s3 mb` por segunda vez sobre un volumen persistente, S3 devolvía `BucketAlreadyOwnedByYou`.
   - *Solución:* Se fijó la versión comunitaria abierta `localstack/localstack:3.8.1` (que no requiere token externo ni en local ni en GitHub Actions) y se añadió la comprobación previa `awslocal s3api head-bucket` en `deploy-local-aws.ps1` y `deploy-local-aws.sh` para garantizar idempotencia total.
3. **Acoplamiento de `app.listen()` y conexiones en entorno Serverless (Vercel):**
   - *Síntoma:* El archivo original `server/src/index.ts` ejecutaba `mongoose.connect()` y `app.listen(PORT)` en el nivel superior al importarse, patrón incompatible con las Serverless Functions de Vercel.
   - *Solución:* Se separó la definición de rutas y middlewares en `server/src/app.ts`, se creó el gestor de conexión con caché en `globalThis.__logitrackMongooseCache` en `server/src/db.ts` y se expuso el handler serverless en `api/index.ts`.

---

## 9. Relación con la rúbrica de evaluación

| Resultado de Aprendizaje / Criterio | Cómo lo refuerza el despliegue (Tarea 6) |
| :--- | :--- |
| **RA1 (CE 1.c / CE 1.d) — Arquitectura y separación de responsabilidades** | Desacopla completamente la configuración por entorno (`.env`, argumentos de build `VITE_API_URL`, SSM Parameter Store) y separa la aplicación Express (`app.ts`) del adaptador de red (`index.ts` tradicional vs `api/index.ts` serverless). |
| **RA3 (CE 3.c) — Verificación automatizada de componentes** | Los 9 tests automatizados de Vitest (`PackageCard.test.tsx` y `useDebouncedValue.test.ts`) se ejecutan automáticamente en cada `push` dentro de GitHub Actions, bloqueando el despliegue si se rompe el contrato del componente. |
| **RA4 (CE 4.c) — Auditoría sobre entorno real de producción** | Permite verificar con Lighthouse que el `100 / 100` en Accesibilidad se mantiene en una URL pública real con HTTPS y compresión en CDN (Vercel). |

---

## 10. Posibles preguntas del profesor (con respuesta técnica modelo)

1. **¿Qué diferencia hay entre una imagen Docker y un contenedor?**
   Una **imagen** es un paquete inmutable de solo lectura formado por capas superpuestas (sistema de archivos base, dependencias instaladas y código compilado). Un **contenedor** es una instancia en ejecución de esa imagen a la que el kernel aisla sus procesos y red, añadiendo una capa superior de escritura efímera.
2. **¿Qué aporta un Dockerfile multi-stage frente a uno de una sola etapa?**
   Permite compilar el código TypeScript y el bundle de Vite en una etapa temporal (`builder`) que contiene todas las `devDependencies`, y copiar a la imagen final (`runner`) únicamente los archivos compilados (`dist/`). Así la imagen del cliente pesa solo `75,1 MB` (con Nginx Alpine) en lugar de más de `400 MB` con Node y `node_modules`.
3. **¿Por qué ejecutamos el contenedor del servidor con `USER node` y no por defecto?**
   Por defecto Docker ejecuta el proceso principal como `root` (UID 0). Si existiera una vulnerabilidad en una librería, el atacante tendría permisos de superusuario dentro del contenedor. Usar `USER node` aplica el principio de mínimo privilegio.
4. **¿Por qué `depends_on` necesita `condition: service_healthy` junto a un `HEALTHCHECK`?**
   Un `depends_on` normal solo comprueba que el contenedor ha arrancado, no que el motor de MongoDB o el servidor Express ya acepten conexiones. Con `HEALTHCHECK` y `service_healthy`, Docker espera a que `mongosh` responda `ping` antes de iniciar `api`, y a que `/api/health` devuelva HTTP `200` antes de iniciar `web`.
5. **¿Por qué usamos un emulador (LocalStack) y qué NO garantiza frente a AWS real?**
   Permite validar scripts de aprovisionamiento (creación de buckets S3, configuración de hosting estático y parámetros SSM) en local y en CI a coste cero y sin exponer credenciales reales. No garantiza la evaluación estricta de políticas IAM reales, ni los tiempos de propagación de CloudFront/Route53, ni la durabilidad multi-AZ de AWS.
6. **¿Qué diferencia hay entre CI y CD, y qué ocurre en nuestro pipeline si falla un test?**
   **CI (Integración Continua)** verifica automáticamente que cada cambio compila, respeta los tipos (`tsc`), el linter (`ESLint`), los tests (`Vitest`) y los `Dockerfile`. **CD (Entrega/Despliegue Continuo)** publica automáticamente el artefacto validado. Como los jobs de CD declaran `needs: [quality, docker-verify]`, si falla un test o un tipo, GitHub Actions cancela el despliegue.
7. **¿Por qué usamos `npm ci` en GitHub Actions y en los Dockerfile en vez de `npm install`?**
   `npm ci` elimina cualquier `node_modules` previo e instala las versiones exactas de `package-lock.json` sin modificarlo. Si el `package.json` y el lockfile no están sincronizados, aborta con error, garantizando builds 100 % reproducibles.
8. **¿Cómo se protegen los secretos en las tres vías de despliegue?**
   Los archivos `.env` están excluidos en `.gitignore` y `.dockerignore`; en el repositorio solo existe `.env.example` con plantillas sin credenciales. En CI/CD se inyectan mediante **GitHub Secrets** (`secrets.*`), en producción mediante **Vercel Environment Variables** cifradas y en la simulación cloud mediante **SSM Parameter Store**.
9. **¿Por qué una función Serverless en Vercel necesita cachear la conexión de Mongoose en `globalThis`?**
   Porque en serverless cada invocación puede reutilizar un contenedor tibio (*warm start*) o levantar varios en paralelo (*cold starts*). Sin caché en `globalThis`, cada petición HTTP llamaría a `mongoose.connect()`, multiplicando la latencia de handshake TLS y agotando el límite de 500 conexiones simultáneas del cluster M0 de MongoDB Atlas.

---

## 11. Checklist de capturas que debes tener (Tarea 6)

| Nº | Nombre sugerido | Qué debe verse claramente | Qué tapar / ocultar |
| :---: | :--- | :--- | :--- |
| 1 | `T6_01_docker_up.png` | Terminal con `docker compose up --build -d` y `docker compose exec api npm run seed:prod` inicializando los 8 paquetes. | Nada (usa Mongo local del contenedor). |
| 2 | `T6_02_docker_ps_images.png` | Salida de `docker ps` con los 3 contenedores `(healthy)` y `docker images logitrack-express*` (`75.1MB` y `265MB`). | Nada. |
| 3 | `T6_03_docker_web_8080.png` | Navegador en `http://localhost:8080` con los paquetes y DevTools mostrando `/api/packages` con `200 OK`. | Nada. |
| 4 | `T6_04_aws_s3_deploy_ls.png` *(ya tomada)* | Terminal con la salida de `deploy-local-aws.ps1`: subida a S3, `awslocal s3 ls`, tabla `GetParameter` de SSM y URLs del bucket. | Nada (usa credenciales ficticias `test`/`test`). |
| 5 | `T6_05_aws_s3_browser.png` | Navegador en `http://logitrack-express-web.s3-website.localhost.localstack.cloud:4566/` mostrando la app cargada desde S3. | Nada. |
| 6 | `T6_06_ci_cd_overview.png` | GitHub → pestaña *Actions* → grafo de jobs en verde y artefacto `logitrack-client-dist`. | Nada. |
| 7 | `T6_07_ci_cd_steps.png` | GitHub → pestaña *Actions* → pasos desplegados en verde de `CI: Calidad, Tests y Build`. | Nada. |
| 8 | `T6_08_vercel_dashboard_env.png` | Panel de Vercel con el despliegue en estado **Ready** y pantalla de *Environment Variables* (`MONGODB_URI`). | **Asegúrate de que el valor de `MONGODB_URI` aparezca oculto con puntos (`••••••`)**. |
| 9 | `T6_09_vercel_live_app.png` | Navegador en tu URL pública `https://logictrack-express...vercel.app` con los paquetes reales de Atlas y Consola limpia. | Nada. |
| 10 | `T6_10_vercel_lighthouse_100.png` | Auditoría Lighthouse (Móvil, Incógnito) ejecutada sobre la URL pública `https://...vercel.app` con **Accesibilidad 100**. | Nada. |

---

## 12. Lista de pasos manuales que debes hacer tú en Atlas y Vercel (5 minutos)

1. **En MongoDB Atlas (*Network Access*):**
   - Entra en tu proyecto de MongoDB Atlas → menú izquierdo **Security → Network Access**.
   - Si no tienes `0.0.0.0/0` (Allow Access from Anywhere), pulsa **+ ADD IP ADDRESS** → **ALLOW ACCESS FROM ANYWHERE** (`0.0.0.0/0`) → **Confirm** (necesario porque las Serverless Functions de Vercel usan IPs dinámicas).
2. **En Vercel (Importar el repositorio):**
   - Entra en [https://vercel.com/new](https://vercel.com/new) con tu cuenta enlazada a GitHub.
   - Selecciona el repositorio **`ivannasimosa0308/logictrack-express`** → pulsa **Import**.
   - Deja **Root Directory** en `./` (la raíz; Vercel detectará automáticamente nuestro [`vercel.json`](../../vercel.json)).
   - Despliega la sección **Environment Variables** y añade:
     - **Key:** `MONGODB_URI`
     - **Value:** *(copia y pega exactamente el valor de `MONGODB_URI` que tienes en tu archivo local `server/.env`)*
   - Pulsa **Deploy**.
3. **Al terminar el deploy en Vercel (~1 minuto):**
   - Abre la URL pública `https://...vercel.app`.
   - Si la base de datos de Atlas tuviera menos de 8 paquetes o quisieras dejarla en el estado inicial limpio, pulsa el botón **"Restaurar datos"** de la barra superior (o lanza `Invoke-RestMethod -Method Post https://<tu-url>.vercel.app/api/packages/reset`).
   - Toma las capturas `T6_08`, `T6_09` y `T6_10` (Lighthouse en ventana de incógnito sobre la URL de Vercel).
