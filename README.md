# LogiTrack Express — Panel de Control de Cinta

Aplicación full-stack (**React 18 + Ionic React v8 + TypeScript estricto** y **Node.js + Express + Mongoose + MongoDB Atlas**) para la actividad evaluable de *Desarrollo de Interfaces (0488)*, 2º CFGS DAM.

## Estructura del proyecto

```text
logictrack_express/
├── client/          # Frontend React 18 + Ionic React v8 + Vite + TS strict
├── server/          # API REST Express + Mongoose + MongoDB Atlas + TS strict
└── docs/MEMORIA/    # Material técnico para la memoria PDF y defensa oral
```

## Requisitos previos

- **Node.js** LTS o superior (probado en Node 24) y **npm**.
- Una cuenta y clúster activo en **MongoDB Atlas** (con IP permitida en *Network Access* y usuario de base de datos).

## 1. Configuración de variables de entorno

### Servidor (`server/.env`)

Copia el archivo de ejemplo y escribe tu URI real de MongoDB Atlas (el archivo `.env` está en `.gitignore` y nunca se sube a Git):

```powershell
Copy-Item server\.env.example server\.env
```

Edita `server/.env`:

```env
PORT=3001
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/logitrack_express?retryWrites=true&w=majority
CORS_ORIGINS=http://localhost:5173,http://localhost:4173
```

### Cliente (`client/.env`, opcional en local)

Por defecto apunta a `http://localhost:3001/api`. Si cambias el puerto del servidor, copia `client/.env.example` a `client/.env` y ajusta `VITE_API_URL`.

## 2. Instalación de dependencias

```powershell
npm --prefix server install
npm --prefix client install
```

## 3. Inicializar la base de datos (Seed idempotente) y comprobar índices

```powershell
# Carga los 8 paquetes iniciales y sincroniza los índices en Atlas
npm --prefix server run seed

# Muestra el plan de ejecución real (IXSCAN / COLLSCAN) con explain('executionStats')
npm --prefix server run explain
```

## 4. Arrancar la aplicación en desarrollo

Abre **dos terminales** desde la raíz del proyecto:

```powershell
# Terminal 1 — Servidor API (http://localhost:3001)
npm --prefix server run dev
```

```powershell
# Terminal 2 — Cliente React + Ionic (http://localhost:5173)
npm --prefix client run dev
```

## 5. Verificaciones de calidad (TypeScript estricto, ESLint y build)

```powershell
# Servidor
npm --prefix server run typecheck
npm --prefix server run lint
npm --prefix server run build

# Cliente
npm --prefix client run typecheck
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
```

## 6. Build de producción para auditoría Lighthouse (Fase 4)

```powershell
npm --prefix client run build
npm --prefix client run preview
```

Se servirá en `http://localhost:4173` (origen ya autorizado en `CORS_ORIGINS`).

## 7. Despliegue local con Docker Compose (un solo comando)

Requisitos: **Docker Desktop** con Docker Compose v2+.

```powershell
# Opcional: copiar variables por defecto de Docker Compose
Copy-Item .env.example .env

# Construir imágenes multi-stage y levantar mongo, api y web en segundo plano
docker compose up --build -d

# Comprobar que los 3 contenedores están en estado healthy
docker ps

# Poblar la base de datos del contenedor con los 8 paquetes iniciales (seed idempotente)
docker compose exec api npm run seed:prod
# (Alternativa vía HTTP a través del proxy Nginx):
# Invoke-RestMethod -Method Post http://localhost:8080/api/packages/reset
```

URLs del entorno Docker:
- **Aplicación web (Nginx + SPA + proxy `/api`):** `http://localhost:8080`
- **API REST directa / Healthcheck:** `http://localhost:3001/api/health`
- **MongoDB local contenedorizado:** `mongodb://localhost:27017/logitrack_express`

Comandos útiles de operación:

```powershell
# Ver logs en tiempo real de todos los servicios (o de uno concreto: docker compose logs -f api)
docker compose logs -f

# Consultar tamaño de las imágenes multi-stage generadas
docker images logitrack-express*

# Parar contenedores conservando los datos del volumen mongo_data
docker compose down

# Parar contenedores y resetear completamente el volumen de base de datos
docker compose down -v
```

## 8. Simulación de despliegue en AWS S3 + SSM (LocalStack sin cuenta AWS)

El proyecto incluye un perfil opcional `aws` en `docker-compose.yml` con **LocalStack (`3.8.1`)** que simula Amazon S3 (Static Website Hosting) y AWS Systems Manager Parameter Store (SSM) en local sin coste ni necesidad de cuenta AWS o `LOCALSTACK_AUTH_TOKEN`.

En **Windows (PowerShell)**, ejecuta el script automatizado desde la raíz:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-local-aws.ps1
```

*(En Linux/macOS o GitHub Actions: `bash ./scripts/deploy-local-aws.sh`)*.

El script realiza automáticamente:
1. Compila `client/dist` apuntando a `VITE_API_URL=http://localhost:3001/api`.
2. Levanta el servicio `localstack` (`docker compose --profile aws up -d localstack`).
3. Crea el bucket `s3://logitrack-express-web`, activa **Static Website Hosting** con documento índice y de error `index.html` (para enrutado SPA) y sincroniza el `dist` usando credenciales ficticias (`test`/`test`).
4. Registra el parámetro `/logitrack/prod/mongodb_uri` en **SSM Parameter Store**.

Comandos de verificación manual:

```powershell
# Listar buckets y objetos publicados en S3 local
docker exec logitrack-localstack awslocal s3 ls
docker exec logitrack-localstack awslocal s3 ls s3://logitrack-express-web --recursive

# Consultar parámetro almacenado en SSM Parameter Store
docker exec logitrack-localstack awslocal ssm get-parameter --name "/logitrack/prod/mongodb_uri"
```

URL del sitio estático en el bucket S3 local:
- **S3 Website Endpoint:** `http://logitrack-express-web.s3-website.localhost.localstack.cloud:4566/`

## 9. Integración y Despliegue Continuo (CI/CD con GitHub Actions)

El workflow [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) se ejecuta en cada `push` y `pull_request` sobre `develop` y `main`:

1. **`quality` (CI):** Instala con `npm ci` (caché de lockfiles), valida `tsc --noEmit`, `eslint`, tests de `vitest` (9/9) y `build` en servidor y cliente, publicando el artefacto `logitrack-client-dist`.
2. **`docker-verify` (CI, `needs: quality`):** Valida `docker compose config` y construye las imágenes multi-stage `logitrack-express-api:ci` y `logitrack-express-web:ci`.
3. **`cd-aws-emulator` (CD, `needs: [quality, docker-verify]`):** Levanta LocalStack en el runner, despliega el build en el bucket S3, escribe en SSM Parameter Store y verifica HTTP `200 OK`.
4. **`cd-vercel` (CD en `main`, `needs: [quality, docker-verify]`):** Despliega a producción en Vercel tras superar todos los controles de calidad.

## 10. Despliegue en producción con Vercel + MongoDB Atlas (Entregable 3)

La aplicación se despliega como **un único proyecto unificado en Vercel** gracias a [`vercel.json`](vercel.json) y al adaptador Serverless [`api/index.ts`](api/index.ts), que reutiliza [`server/src/app.ts`](server/src/app.ts) y cachea la conexión de Mongoose en `globalThis` ([`server/src/db.ts`](server/src/db.ts)).

Pasos para desplegar desde GitHub en Vercel:

1. **En MongoDB Atlas (*Network Access*):** autoriza `0.0.0.0/0` (las Serverless Functions de Vercel emplean IPs dinámicas) manteniendo un usuario de base de datos con rol de mínimo privilegio (`readWrite` sobre `logitrack_express`).
2. **En Vercel ([https://vercel.com/new](https://vercel.com/new)):** importa el repositorio `ivannasimosa0308/logictrack-express`.
3. **Configuración del proyecto (detectada automáticamente desde `vercel.json`):**
   - **Root Directory:** `./`
   - **Build Command:** `VITE_API_URL=/api npm --prefix client install && VITE_API_URL=/api npm --prefix client run build`
   - **Output Directory:** `client/dist`
4. **Variables de entorno en Vercel (*Environment Variables* para *Production* y *Preview*):**
   - `MONGODB_URI`: tu cadena `mongodb+srv://...` de MongoDB Atlas.
   - `CORS_ORIGINS` *(opcional)*: el servidor autoriza automáticamente `https://${VERCEL_URL}` y `https://${VERCEL_PROJECT_PRODUCTION_URL}`; puedes añadir dominios personalizados separados por comas.
5. Pulsa **Deploy**. Todas las rutas `/api/*` se sirven desde la Serverless Function y el resto de rutas se redirigen a `/index.html` (SPA).

## 11. Documentación de la memoria técnica

Todo el material para redactar `DI_P1_ApellidoNombre.pdf` está organizado en `docs/MEMORIA/`:

- `docs/MEMORIA/00_indice_y_rubrica.md` — matriz completa rúbrica ↔ evidencias.
- `docs/MEMORIA/tarea1.md` a `tarea5.md` — desarrollo, decisiones, equivalencias Angular→React, capturas y preguntas por tarea.
- `docs/MEMORIA/tarea6_despliegue.md` — arquitectura y evidencias de Docker, Emulador AWS (LocalStack), CI/CD y Vercel.
- `docs/MEMORIA/arquitectura.md` — diagramas Mermaid (capas, BD, optimismo/rollback, flujo Padre–Hijo).
- `docs/MEMORIA/decisiones.md` — registro de decisiones arquitectónicas.
- `docs/MEMORIA/glosario.md` y `estructura_pdf.md`.





