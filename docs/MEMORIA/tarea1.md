# Tarea 1 — Andamiaje, arquitectura en capas, modelo de datos y persistencia en MongoDB

## 1. Objetivo y criterios de rúbrica cubiertos

Construir la base técnica de **LogiTrack Express** aplicando una arquitectura moderna desacoplada (*Component-Driven Architecture / MVVM*), con tipado estricto en TypeScript (`strict: true`, cero usos de `any`), modelo de dominio `WarehousePackage` exacto y una capa de datos real sobre **Node.js + Express + Mongoose + MongoDB Atlas** (con índices y agregaciones en base de datos) conectada al cliente mediante un *ViewModel* reactivo con estado inmutable (`usePackages`).

- **RA1 — CE 1.c (Patrón arquitectónico):** separación estricta en capas (`Vista → ViewModel → API Client → REST Express → MongoDB`) con flujo de dependencias unidireccional.
- **RA1 — CE 1.d (Separación de responsabilidades):** los componentes de interfaz no conocen `fetch`, ni URLs, ni el formato de red; el *hook* `usePackages` gestiona estado y reglas de negocio, `package.api.ts` hidrata tipos y Express/MongoDB ejecutan filtrado, validación y agregaciones.

---

## 2. Qué se ha hecho (paso a paso)

1. **Estructura del repositorio y seguridad inicial:**
   - Se inicializó Git en la raíz (`logictrack_express/`) con un `.gitignore` que bloquea `node_modules/`, compilados `dist/` y archivos `.env` para evitar exponer credenciales de MongoDB Atlas.
2. **Andamiaje del cliente (`client/`):**
   - Proyecto **Vite + React 18 + TypeScript** con **Ionic React v8** (`@ionic/react` e `ionicons`) y paleta oscura siempre activa (`dark.always.css`) orientada a entornos de almacén con baja luminosidad.
   - `tsconfig.json` unificado con `"strict": true`, `"noImplicitReturns": true`, `"noUncheckedIndexedAccess": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true` y `"noFallthroughCasesInSwitch": true`.
   - ESLint configurado con `@typescript-eslint/no-explicit-any: "error"` para prohibir cualquier escape de tipado.
3. **Modelo de dominio tipado (`client/src/models/package.model.ts`):**
   - Interfaz `WarehousePackage` fiel al enunciado más tipos unión literales (`PackagePriority`, `PackageStatus`, `PriorityFilter`), el contrato del evento hijo→padre (`PackageStatusChangeEvent`), las estadísticas (`PackageStats`) y el DTO de red (`WarehousePackageDTO`).
4. **Backend REST y MongoDB Atlas (`server/`):**
   - Esquema Mongoose (`server/src/models/Package.ts`) con `_id` tipo **UUID v4** (`randomUUID()`), expuesto como `id` en la serialización `toJSON`.
   - Validaciones en esquema: `trackingCode` con expresión regular `^LTK-\d{4}-ES$`, `weightKg > 0`, enumerados cerrados para `priority` y `status`.
   - **Índices:** índice único `{ trackingCode: 1 }` e índice compuesto `{ priority: 1, status: 1 }`.
   - **Seed idempotente (`npm run seed`)** con 8 paquetes realistas (incluyendo casos límite de peso: `0.15 kg` y `48.5 kg`) y script `npm run explain` para verificar el plan de ejecución (`IXSCAN` vs `COLLSCAN`).
   - **Endpoints REST** (`server/src/routes/packages.routes.ts`):
     - `GET /api/packages?search=&priority=` (filtrado en MongoDB + escape de regex contra ReDoS).
     - `GET /api/packages/stats` (aggregation pipeline con `$group`).
     - `PATCH /api/packages/:id/status` (validación 400, inexistencia 404, actualización de `status` y `timestamp`).
     - `POST /api/packages/reset` (restauración idempotente para pruebas/demo).
   - **Seguridad y robustez (`server/src/index.ts`):** CORS restringido a orígenes configurados en `.env` (`http://localhost:5173` y `http://localhost:4173`), endpoint `/api/health` y middleware central de errores.
5. **Capa API y ViewModel en React:**
   - `client/src/services/package.api.ts`: cliente HTTP tipado con `fetch`, soporte `AbortSignal` e hidratación explícita de `timestamp` (`string` ISO → `Date`).
   - `client/src/hooks/useDebouncedValue.ts`: *debounce* reutilizable con limpieza de temporizador.
   - `client/src/hooks/usePackages.ts`: estado inmutable, carga paralela de paquetes y estadísticas con cancelación mediante `AbortController`, y `changeStatus` con **actualización optimista + rollback selectivo** si la API falla.

---

## 3. Decisiones técnicas y justificación

| Decisión | Alternativas consideradas | Criterio elegido |
|---|---|---|
| **MongoDB Atlas + Mongoose** en lugar de array mock en memoria | Array en memoria en React; MongoDB local en Docker | Consultas, filtros y agregaciones reales en BD con índices, sin obligar al corrector a levantar Docker. |
| **React 18 + Ionic React v8** sin Redux/Zustand | React 19; Redux Toolkit; Zustand | Compatibilidad consolidada con `@ionic/react` v8 y arquitectura simple basada en hooks nativos, 100 % explicable. |
| **Custom hook `usePackages` (MVVM)** + `package.api.ts` | Llamar a `fetch` directamente dentro de `Home.tsx` | Separación estricta de responsabilidades (CE 1.d): la vista solo declara UI y delega estado y red al ViewModel. |
| **Flags estrictos extra en `tsconfig.json`** (`noImplicitReturns`, `noUncheckedIndexedAccess`) | Solo `"strict": true` | Detecta retornos olvidados y accesos a índices de array posiblemente `undefined` en tiempo de compilación. |
| **UUID v4 en `_id` mapeado a `id` en `toJSON`** | Usar `ObjectId` por defecto de MongoDB | Cumple el requisito `id: string // UUID` del enunciado sin mantener dos campos identificadores duplicados. |
| **Actualización optimista con rollback selectivo** en `changeStatus` | Esperar respuesta HTTP antes de pintar el cambio (pesimista) | El operario en cinta necesita respuesta inmediata; si la red falla, se revierte solo el paquete afectado y se notifica el error. |
| **Escape de regex + límite de 50 chars en `search`** | Pasar `req.query.search` directo a `$regex` | Previene errores de sintaxis en regex (p. ej. buscar `[` o `(`) y ataques de backtracking (ReDoS). |

---

## 4. Código relevante explicado

### 4.1 Modelo del dominio (`client/src/models/package.model.ts`)

```ts
export type PackagePriority = 'CRITICAL' | 'STANDARD' | 'LOW';
export type PackageStatus = 'IN_TRANSIT' | 'INSPECTED' | 'REJECTED';
export type PriorityFilter = 'ALL' | PackagePriority;

export interface WarehousePackage {
  id: string;            // UUID
  trackingCode: string;  // formato LTK-XXXX-ES
  destinationHub: string;
  weightKg: number;
  priority: PackagePriority;
  status: PackageStatus;
  timestamp: Date;
}
```

- **Por qué dos tipos (`WarehousePackage` y `WarehousePackageDTO`):** JSON solo transporta cadenas, números, booleanos, objetos y arrays; **no existe un tipo `Date` en JSON**. El servidor serializa `Date` como cadena ISO 8601 (`"2026-11-28T08:15:00.000Z"`). Declarar `WarehousePackageDTO` con `timestamp: string` obliga a convertir explícitamente a `new Date(dto.timestamp)` en `package.api.ts` sin mentir al compilador.

### 4.2 Esquema e índices en MongoDB (`server/src/models/Package.ts`)

```ts
packageSchema.index({ trackingCode: 1 }, { unique: true });
packageSchema.index({ priority: 1, status: 1 });
```

- **`{ trackingCode: 1 }` único:** garantiza integridad (no puede haber dos paquetes con el mismo código) y permite búsquedas exactas (`EXPRESS_IXSCAN` en MongoDB 8) y por prefijo anclado (`^LTK-4`, acotando las claves examinadas en el B-Tree).
- **`{ priority: 1, status: 1 }` compuesto:** por la regla del **prefijo izquierdo (Leftmost Prefix)** en índices B-Tree de MongoDB, acelera tanto consultas que filtran solo por `priority` como las que combinan `priority` y `status`, evitando crear dos índices redundantes.
- **Matiz real sobre búsquedas parciales:** cuando el operario escribe un fragmento intermedio (p. ej. `4092`, regex `/4092/i` sin anclar al inicio), el planificador de MongoDB 8 aún puede hacer `IXSCAN` sobre `trackingCode_1` recorriendo **todas las claves del índice** (`totalKeysExamined = 8`), evitando así leer del disco los documentos que no coinciden (`totalDocsExamined = 1`). Con `npm run explain` se demuestra con cifras reales frente a la regex anclada `^LTK-4` (que examina solo 2 claves).

### 4.3 Aggregation Pipeline de estadísticas (`server/src/routes/packages.routes.ts`)

```ts
const grouped = await PackageModel.aggregate<StatusAggregationRow>([
  {
    $group: {
      _id: '$status',
      count: { $sum: 1 },
    },
  },
]);
```

- En lugar de descargar todos los documentos a Node.js y contarlos con `.filter().length`, delegamos la agregación al motor de MongoDB. Solo viajan por red como máximo 3 documentos pequeños (uno por estado).

### 4.4 Actualización optimista con rollback selectivo (`client/src/hooks/usePackages.ts`)

```ts
// 1. Actualización optimista inmutable
setPackages((prev) =>
  prev.map((pkg) =>
    pkg.id === id ? { ...pkg, status: newStatus, timestamp: new Date() } : pkg,
  ),
);
setStats((prev) => adjustStats(prev, previousPackage.status, newStatus));

try {
  // 2. Persistencia real
  const updatedFromServer = await updatePackageStatus(id, newStatus);
  // 3. Reconciliación con el timestamp exacto del servidor
  setPackages((prev) =>
    prev.map((pkg) => (pkg.id === id ? updatedFromServer : pkg)),
  );
  return true;
} catch (err: unknown) {
  // 4. Rollback selectivo solo del paquete fallido
  setPackages((prev) =>
    prev.map((pkg) => (pkg.id === id ? previousPackage : pkg)),
  );
  setStats((prev) => adjustStats(prev, newStatus, previousPackage.status));
  ...
}
```

- **Por qué rollback selectivo en lugar de restaurar toda la lista anterior:** si el operario pulsa rápido dos paquetes seguidos (A y B) y solo falla A, restaurar un *snapshot* global del array desharía por error el cambio exitoso de B. Revertir solo el `id` fallido evita esa condición de carrera.
- **Inmutabilidad:** nunca hacemos `pkg.status = newStatus`; creamos un nuevo array con `.map()` y un nuevo objeto con `{ ...pkg }`, permitiendo a React y a `React.memo` detectar exactamente qué elemento cambió por referencia.

---

## 5. Cómo funciona por dentro

### 5.1 Flags de TypeScript añadidos

- `"strict": true`: activa `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `noImplicitThis`, `alwaysStrict` y `useUnknownInCatchVariables`.
- `"noImplicitReturns": true`: obliga a que todas las ramas de una función con tipo de retorno devuelvan valor explícito.
- `"noUncheckedIndexedAccess": true`: al acceder a `arr[0]` o `obj[clave]`, TypeScript infiere `T | undefined`, obligando a comprobar existencia antes de usar el valor.
- `"noUnusedLocals": true` y `"noUnusedParameters": true`: evita código muerto.

### 5.2 Flujo HTTP y diseño REST

| Método y ruta | Propósito | Códigos de respuesta |
|---|---|---|
| `GET /api/health` | Comprobar estado del servidor y conexión a Atlas | `200 OK`, `503 Service Unavailable` |
| `GET /api/packages?search=&priority=` | Listar paquetes filtrados en MongoDB | `200 OK`, `400 Bad Request` (prioridad inválida o búsqueda > 50 chars) |
| `GET /api/packages/stats` | Contadores por estado mediante `$group` | `200 OK` |
| `PATCH /api/packages/:id/status` | Modificación parcial de `status` y `timestamp` | `200 OK`, `400 Bad Request` (`newStatus` inválido), `404 Not Found` |
| `POST /api/packages/reset` | Restaurar los 8 paquetes iniciales | `200 OK` |

> **Por qué `PATCH` y no `PUT`:** `PUT` semánticamente reemplaza el recurso completo; aquí solo modificamos el campo `status` (y el servidor recalcula `timestamp`), por lo que `PATCH` es el verbo REST correcto.

> **Orden de rutas en Express:** `/stats` y `/reset` se registran antes que `/:id/status` para evitar que rutas dinámicas con parámetros capturen segmentos literales en futuras ampliaciones.

---

## 6. Equivalencia con Angular (enunciado original)

| Requisito Angular | Implementación React en este proyecto | Por qué cumple la misma intención |
|---|---|---|
| Proyecto Ionic Standalone sin `NgModule` | Vite + React 18 + `@ionic/react` v8 (componentes función + ES modules) | Sin contenedores globales de módulos; cada archivo declara explícitamente sus `import`. |
| Servicio inyectable con `signal()` inmutable | Custom hook `usePackages` (`useState` inmutable) + `package.api.ts` | Mantiene el estado reactivo desacoplado de la vista (patrón MVVM). |
| `computed()` | `useMemo` (`hasActiveFilters`) | Valor derivado recalculado solo si cambian sus dependencias. |
| Servicio con datos mockeados | MongoDB Atlas + `npm run seed` idempotente | Evoluciona los mocks a persistencia real sin perder la reproducibilidad del conjunto inicial. |

---

## 7. Evidencias a capturar al finalizar Fase 1

1. **Terminal — Verificación de tipado y linter (cero errores y cero `any`):**
   - Ejecutar `npm run typecheck` y `npm run lint` en `server/` y en `client/`. Capturar la salida limpia.
2. **Terminal — Seed en MongoDB Atlas:**
   - Ejecutar `npm run seed` en `server/` y capturar el mensaje de confirmación de los 8 paquetes insertados e índices sincronizados.
3. **Terminal — Verificación de índices (`explain()`):**
   - Ejecutar `npm run explain` en `server/` y capturar la salida donde se aprecia `IXSCAN` para `trackingCode_1` y `priority_1_status_1` frente a `COLLSCAN` en subcadena sin anclar.
4. **Terminal / Navegador — Pruebas de API REST:**
   - Capturar respuesta JSON de `GET http://localhost:3001/api/packages`, `GET http://localhost:3001/api/packages/stats` y una prueba de validación `400`/`404` en `PATCH`.
5. **Navegador con DevTools (Consola + Network visibles):**
   - Abrir `http://localhost:5173`, comprobar la vista de verificación de Fase 1 mostrando los 8 paquetes y los contadores reales, con **0 errores y 0 warnings en Consola** y las peticiones `200 OK` en la pestaña Network.

---

## 8. Posibles preguntas del profesor (y respuesta modelo)

1. **¿Por qué has separado `package.api.ts` del hook `usePackages.ts` si ambos están en el cliente?**
   - *Respuesta:* Por responsabilidad única (CE 1.d). `package.api.ts` solo sabe hablar HTTP, construir query strings, propagar `AbortSignal` y convertir `timestamp` de `string` a `Date`. `usePackages.ts` gestiona el ciclo de vida de React, el debounce, el estado de carga/error y el rollback optimista. Si mañana cambiamos `fetch` por Axios o GraphQL, solo tocamos `package.api.ts`.
2. **¿Por qué necesitas `WarehousePackageDTO` si la interfaz ya es `WarehousePackage`?**
   - *Respuesta:* Porque JSON no soporta objetos `Date`. Lo que devuelve `response.json()` tiene `timestamp: string`. Usar un DTO intermedio evita mentir a TypeScript y nos obliga a hidratar explícitamente con `new Date(dto.timestamp)`.
3. **¿Qué ventaja y qué riesgo tiene la actualización optimista frente a esperar al servidor?**
   - *Respuesta:* La ventaja es latencia percibida cero para un operario en una cinta en movimiento. El riesgo es mostrar brevemente un estado que el servidor luego rechaza; lo mitigamos capturando el paquete previo, haciendo *rollback* selectivo del elemento fallido, revirtiendo los contadores y mostrando un aviso claro al usuario.
4. **¿Por qué escapas la cadena `search` antes de usar `$regex` en MongoDB?**
   - *Respuesta:* Porque si un usuario escribe caracteres especiales de regex como `(`, `[` o `.*+`, la consulta fallaría con error de sintaxis o podría provocar *catastrophic backtracking* (ReDoS), bloqueando el motor de base de datos. Escapar los metacaracteres hace que se busquen como texto literal.
5. **¿Para qué sirve el índice compuesto `{ priority: 1, status: 1 }` si en el listado filtramos solo por `priority`?**
   - *Respuesta:* En índices B-Tree de MongoDB rige la regla del prefijo izquierdo: el índice `{ priority: 1, status: 1 }` acelera consultas por `priority` sola y también futuras consultas que filtren por `priority` y `status` a la vez, evitando crear dos índices redundantes.
6. **¿Qué protege `useRef` dentro de `usePackages.ts`?**
   - *Respuesta:* Permite que `changeStatus` consulte la versión más reciente del paquete antes de hacer la actualización optimista sin incluir `packages` en el array de dependencias de `useCallback`. Así la función conserva siempre la misma referencia en memoria y no rompe la optimización de `React.memo` en las tarjetas hijas.
