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

## 4. Flujo Padre–Hijo (RA3)

> *(Se completará en la Fase 3 al implementar `PackageCard.tsx` y sus tests de contrato, junto con la traza paso a paso).*
