# Arquitectura del Sistema — LogiTrack Express

Este documento recoge los diagramas de arquitectura, modelo de datos y flujos clave del proyecto. Se ampliará en la Fase 3 con el diagrama detallado del flujo **Padre–Hijo** y su traza paso a paso.

---

## 1. Arquitectura en capas y dirección de dependencias (RA1)

Las dependencias apuntan estrictamente en una sola dirección: las capas superiores consumen contratos de las inferiores, nunca al revés.

```mermaid
flowchart LR
  subgraph Client["Cliente (React 18 + Ionic React v8 + TS strict)"]
    Home["Vista Contenedora (Home.tsx)"]
    Card["Componente Presentacional (PackageCard.tsx)"]
    Hook["ViewModel (usePackages.ts + useDebouncedValue.ts)"]
    Api["Capa API HTTP (package.api.ts)"]
    Model["Modelo Dominio (package.model.ts)"]
  end

  subgraph Server["Servidor (Node.js + Express + TS strict)"]
    Index["Servidor HTTP + CORS + Error Middleware (index.ts)"]
    Routes["Rutas REST (packages.routes.ts)"]
    Schema["Esquema Mongoose + Índices (Package.ts)"]
  end

  DB[("MongoDB Atlas\nColección: packages")]

  Home --> Card
  Home --> Hook
  Hook --> Api
  Home -. "tipos" .-> Model
  Card -. "tipos" .-> Model
  Hook -. "tipos" .-> Model
  Api -. "tipos" .-> Model

  Api -- "HTTP / JSON (fetch + AbortSignal)" --> Index
  Index --> Routes
  Routes --> Schema
  Schema -- "Consultas + Índices + $group" --> DB
```

---

## 2. Modelo de datos en MongoDB e índices

```mermaid
erDiagram
  PACKAGES {
    string _id PK "UUID v4 (expuesto como id en JSON)"
    string trackingCode UK "Formato ^LTK-\\d{4}-ES$ (Índice único)"
    string destinationHub "Centro logístico de destino"
    number weightKg "Peso > 0 kg"
    string priority "CRITICAL | STANDARD | LOW (Índice compuesto 1)"
    string status "IN_TRANSIT | INSPECTED | REJECTED (Índice compuesto 2)"
    date timestamp "Última actualización (ISO 8601 en JSON)"
  }
```

**Índices definidos en `server/src/models/Package.ts`:**
1. `trackingCode_1` (`{ trackingCode: 1 }, { unique: true }`): garantiza unicidad y acelera búsquedas exactas o por prefijo anclado.
2. `priority_1_status_1` (`{ priority: 1, status: 1 }`): acelera filtros por `priority` (prefijo izquierdo) y combinaciones `priority + status`.

---

## 3. Secuencia de actualización optimista y rollback (`changeStatus`)

```mermaid
sequenceDiagram
  actor Op as Operario
  participant View as Home / PackageCard
  participant VM as usePackages (ViewModel)
  participant API as package.api.ts
  participant BE as Express + MongoDB Atlas

  Op->>View: Pulsa "Inspeccionado" en LTK-4092-ES
  View->>VM: changeStatus(id, "INSPECTED")
  VM->>VM: Guarda previousPackage (ref)
  VM-->>View: Actualización optimista inmutable (packages + stats)
  Note over Op,View: Feedback instantáneo (0 ms de espera percibida)
  VM->>API: updatePackageStatus(id, "INSPECTED")
  API->>BE: PATCH /api/packages/:id/status

  alt Éxito (200 OK)
    BE-->>API: Paquete persistido con nuevo timestamp
    API-->>VM: WarehousePackage hidratado (Date)
    VM-->>View: Reconcilia timestamp exacto del servidor
  else Error de red o HTTP 4xx/5xx
    BE-->>API: Error / timeout / sin conexión
    API-->>VM: Lanza Error
    VM->>VM: Rollback selectivo de ese id + reversión de stats
    VM-->>View: Restaura estado previo + muestra actionError
  end
```

---

## 4. Flujo Padre–Hijo y ciclo de re-render selectivo (RA3)

```mermaid
flowchart TD
  Click["1. Operario pulsa botón Inspeccionar en PackageCard (Hijo)"]
  Guard{"2. Guarda en PackageCard:\npackageData.status === newStatus?"}
  Noop["No emite evento\n(botón ya deshabilitado)"]
  Emit["3. Hijo invoca callback prop:\nonStatusChange({ id, newStatus })"]
  Parent["4. Home (Padre) ejecuta\nhandleStatusChange (useCallback estable)"]
  VM["5. usePackages.changeStatus(id, newStatus)"]
  Opt["6. Estado inmutable optimista:\n- packages: nuevo objeto solo para ese id\n- stats: ajusta contadores"]
  Render1["7. Re-render de Home:\n- Solo la tarjeta modificada cambia de ref\n- React.memo omite las otras 7 tarjetas"]
  Api["8. package.api.ts -> PATCH /api/packages/:id/status"]
  Mongo[("9. Express valida y actualiza\nstatus + timestamp en MongoDB Atlas")]
  Ok{"10. ¿Respuesta 200 OK?"}
  Reconcile["11a. Reconcilia timestamp del servidor\ny muestra IonToast verde"]
  Rollback["11b. Rollback selectivo solo de ese id,\nrevierte stats y muestra IonToast rojo"]

  Click --> Guard
  Guard -- "Sí" --> Noop
  Guard -- "No" --> Emit
  Emit --> Parent
  Parent --> VM
  VM --> Opt
  Opt --> Render1
  VM --> Api
  Api --> Mongo
  Mongo --> Ok
  Ok -- "Sí" --> Reconcile
  Ok -- "No" --> Rollback
```

### Traza paso a paso de una inspección (`LTK-4092-ES`: `IN_TRANSIT` → `INSPECTED`)

1. **Interacción en el hijo (`PackageCard.tsx`):** el operario pulsa el botón `checkmarkCircleOutline` en la tarjeta del paquete `LTK-4092-ES`.
2. **Validación local sin mutación:** `emitStatusChange('INSPECTED')` comprueba que el estado actual (`IN_TRANSIT`) es distinto de `'INSPECTED'`. El hijo **no modifica** `packageData` ni tiene `useState` propio.
3. **Flujo ascendente (evento → callback):** el hijo llama a `onStatusChange({ id: '7f1a4b20-...0001', newStatus: 'INSPECTED' })`.
4. **Recepción en el padre (`Home.tsx`):** se ejecuta `handleStatusChange` (referencia estable creada con `useCallback`), que delega la operación de negocio al *ViewModel*: `changeStatus(event.id, event.newStatus)`.
5. **Captura del estado previo (`usePackages.ts`):** el hook lee el objeto previo desde `packagesRef.current` para poder revertirlo si fallara la red.
6. **Actualización optimista inmutable:** `setPackages` crea un nuevo array con `.map()` generando una **nueva referencia de objeto únicamente para el paquete `...0001`** (los otros 7 paquetes conservan su referencia intacta en memoria). En paralelo, `setStats` resta `1` a `inTransit` y suma `1` a `inspected`.
7. **Re-render selectivo (`React.memo`):** React re-renderiza `Home`, actualiza los contadores superiores y compara props en cada `<PackageCard />`:
   - En las 7 tarjetas sin cambios, `Object.is(prev.packageData, next.packageData)` y `Object.is(prev.onStatusChange, next.onStatusChange)` son `true` → **`React.memo` evita re-renderizarlas**.
   - Solo la tarjeta de `LTK-4092-ES` se re-renderiza, mostrando borde verde, icono/texto *"Inspeccionado"* y el botón verde ahora deshabilitado.
8. **Persistencia en red (`package.api.ts`):** en segundo plano se lanza `PATCH http://localhost:3001/api/packages/7f1a4b20-...0001/status` con `{ "newStatus": "INSPECTED" }`.
9. **Persistencia en BD (`packages.routes.ts` → MongoDB Atlas):** Express valida `newStatus` contra el `enum`, ejecuta `PackageModel.findByIdAndUpdate(...)` actualizando `status` y `timestamp`, y devuelve `200 OK` con el documento JSON (`id` en lugar de `_id`).
10. **Hidratación y cierre:**
    - **Si hay éxito:** `package.api.ts` convierte el `timestamp` ISO a `Date`, `usePackages` reconcilia esa tarjeta con la fecha oficial del servidor y `Home` dispara el `IonToast` verde de confirmación.
    - **Si falla la red o el servidor:** `usePackages` restaura solo el paquete `...0001` a `previousPackage`, revierte `stats` y establece `actionError`, disparando el `IonToast` rojo de aviso mientras la lista sigue usable.
