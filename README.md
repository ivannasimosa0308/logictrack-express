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

## 8. Documentación de la memoria técnica

Todo el material para redactar `DI_P1_ApellidoNombre.pdf` está organizado en `docs/MEMORIA/`:

- `docs/MEMORIA/00_indice_y_rubrica.md` — matriz completa rúbrica ↔ evidencias.
- `docs/MEMORIA/tarea1.md` a `tarea5.md` — desarrollo, decisiones, equivalencias Angular→React, capturas y preguntas por tarea.
- `docs/MEMORIA/arquitectura.md` — diagramas Mermaid (capas, BD, optimismo/rollback, flujo Padre–Hijo).
- `docs/MEMORIA/decisiones.md` — registro de decisiones arquitectónicas.
- `docs/MEMORIA/glosario.md` y `estructura_pdf.md`.


