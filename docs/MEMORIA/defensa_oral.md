# Guion de Defensa Oral — 18 Preguntas Difíciles y Respuestas Modelo

Pensado para defender el proyecto con solvencia ante un profesor estricto que pregunta el **"por qué"** de cada decisión técnica.

---

## Bloque 1 — Arquitectura, React vs Angular y TypeScript estricto (RA1)

### 1. El enunciado pedía Angular con Standalone Components y Signals. ¿Cómo justificas que tu solución en React cumple la misma intención técnica?
- **Respuesta modelo:** Todos los principios evaluados en la rúbrica son arquitectónicos, no dependientes de un framework: en React los componentes función con ES modules ya funcionan sin módulos globales; `useState` inmutable y `useMemo` equivalen a `signal()` y `computed()`; un custom hook (`usePackages`) más una capa HTTP (`package.api.ts`) reproducen el patrón MVVM igual que un servicio inyectable; las props y callbacks equivalen a `@Input()`/`@Output()`; `React.memo` + `useCallback` replican `OnPush`; y `useDebouncedValue` + `AbortController` en el *cleanup* de `useEffect` equivalen a `debounceTime` + `switchMap` + `takeUntilDestroyed`. Además mantenemos **Ionic React v8** para usar el mismo sistema de componentes móviles.

### 2. ¿Por qué no has usado Redux, Zustand ni React Query?
- **Respuesta modelo:** Porque para una interfaz enfocada en una única entidad (`WarehousePackage`) y una pantalla operativa, una librería global añadiría complejidad y abstracción innecesarias. Con los hooks nativos de React (`useState`, `useMemo`, `useCallback`, `useEffect`, `useRef`) encapsulados en `usePackages`, el flujo de datos es 100 % transparente, sin dependencias extra y fácil de auditar. Si la app creciera a múltiples pantallas compartiendo caché compleja, migrar solo el interior del hook a React Query sería trivial gracias al desacoplamiento en capas.

### 3. ¿Qué diferencia real hay entre tener `"strict": true` y además activar `noUncheckedIndexedAccess` y `@typescript-eslint/no-explicit-any: "error"`?
- **Respuesta modelo:** `"strict": true` impide `any` implícitos y obliga a tratar `null`/`undefined`, pero permite escribir `any` explícito a mano o asumir que `array[0]` siempre existe. Añadir `@typescript-eslint/no-explicit-any: "error"` cierra la puerta trasera de `any`, y `noUncheckedIndexedAccess` obliga a comprobar si un acceso por índice es `undefined` antes de leer sus propiedades, previniendo `TypeError` en ejecución.

### 4. ¿Por qué tienes dos interfaces (`WarehousePackage` y `WarehousePackageDTO`) si tienen casi los mismos campos?
- **Respuesta modelo:** Porque JSON no soporta objetos `Date`; por red `timestamp` siempre llega como cadena ISO 8601 (`string`). Si tipara directamente la respuesta de `response.json()` como `WarehousePackage`, le estaría mintiendo a TypeScript y `Intl.DateTimeFormat.format(pkg.timestamp)` fallaría. Con `WarehousePackageDTO` fuerzo una función `hydratePackage` en `package.api.ts` que convierte explícitamente `string` → `new Date(...)`.

---

## Bloque 2 — Backend Express, Seguridad y MongoDB Atlas (RA1)

### 5. ¿Por qué no conectas React directamente a MongoDB Atlas en vez de levantar un servidor Express aparte?
- **Respuesta modelo:** Por tres motivos: primero **seguridad**, porque cualquier código del frontend es visible en el navegador y expondría la contraseña de la base de datos (mientras `server/.env` jamás sale del servidor); segundo **validación y control**, porque Express valida estados, escapa expresiones regulares y restringe CORS; y tercero **protocolo**, porque el navegador habla HTTP/JSON y no el protocolo binario de MongoDB.

### 6. ¿Por qué usaste `PATCH /api/packages/:id/status` y no `PUT` o `POST`?
- **Respuesta modelo:** En REST, `PUT` indica reemplazar el recurso completo, mientras que `PATCH` representa una modificación parcial: aquí únicamente actualizamos `status` (y el servidor recalcula `timestamp`), dejando intactos `trackingCode`, `destinationHub`, `weightKg` y `priority`.

### 7. ¿Cómo demuestras que tus índices en MongoDB realmente se usan y no están de adorno?
- **Respuesta modelo:** Creé el script `npm --prefix server run explain` (`explainQueries.ts`), que ejecuta `.explain('executionStats')` contra MongoDB Atlas. Los resultados reales muestran **`EXPRESS_IXSCAN`** sobre `trackingCode_1` en búsquedas exactas (1 clave examinada, 1 doc), **`IXSCAN`** sobre `priority_1_status_1` tanto al filtrar solo por `priority` (regla del prefijo izquierdo) como por `priority + status`, y en regex anclada `^LTK-4` examina solo 2 claves frente a las 8 claves en subcadena libre `/4092/i` (evitando igualmente leer documentos innecesarios del disco).

### 8. ¿Qué pasaría si un usuario escribe `([a-z]+)+$` o simplemente `[` en el buscador si no escaparas la regex?
- **Respuesta modelo:** Sin `escapeRegex()`, un simple `[` provocaría un error de sintaxis regex (`500`) en MongoDB, y un patrón malicioso con cuantificadores anidados podría provocar *catastrophic backtracking* (ReDoS), bloqueando la CPU de la base de datos. Escapando metacaracteres y acotando a 50 caracteres convertimos la búsqueda en texto literal seguro.

### 9. ¿Por qué tu configuración de CORS incluye dos puertos (`5173` y `4173`) en vez de `cors()` abierto a todo?
- **Respuesta modelo:** Dejar CORS abierto a `*` permite peticiones desde cualquier dominio externo. Restringirlo por lista blanca en `.env` (`CORS_ORIGINS`) solo autoriza nuestro frontend en desarrollo (`5173`, `vite dev`) y en producción local (`4173`, `vite preview` para Lighthouse), y facilita añadir el dominio real al desplegar sin tocar código.

---

## Bloque 3 — Vista declarativa y Optimistic UI (RA2)

### 10. ¿Qué ocurre exactamente si el servidor se cae justo cuando el operario pulsa "Inspeccionar"?
- **Respuesta modelo:** Aplicamos **actualización optimista con rollback selectivo**: al pulsar, `usePackages` cambia inmediatamente el paquete y los contadores en memoria (0 ms de espera percibida). Cuando el `PATCH` falla por red, el bloque `catch` revierte **únicamente ese `id`** a su `previousPackage` (sin pisar cambios exitosos concurrentes de otros paquetes), revierte el delta de `stats`, y fija `actionError`, mostrando un `IonToast` rojo informativo sin borrar la lista visible.

### 11. ¿Por qué desactivaste el debounce interno de `IonSearchbar` poniendo `debounce={0}`?
- **Respuesta modelo:** Para mantener una sola fuente de verdad en el *ViewModel*: si dejara el debounce de Ionic además de `useDebouncedValue`, se sumarían dos retardos y la lógica reactiva quedaría acoplada al componente visual. Con `debounce={0}`, toda la reactividad vive en el hook, donde además está probada con Vitest.

### 12. ¿Por qué aparecen dos peticiones `(cancelada)` en rojo en la pestaña Red nada más cargar en modo desarrollo?
- **Respuesta modelo:** No es un error: en desarrollo está activo `<StrictMode>` de React 18, que monta, desmonta y vuelve a montar los componentes adrede para verificar que los efectos limpian recursos. Al desmontar el primer montaje, el *cleanup* de `useEffect` ejecuta `controller.abort()`, abortando limpiamente esas peticiones (Chrome muestra `(cancelada)` en rojo) sin provocar warnings ni fugas de memoria; inmediatamente el segundo montaje completa con `200 OK`. En `npm run build` / `preview` solo ocurre una carga.

---

## Bloque 4 — Componente Hijo Desacoplado Padre–Hijo (RA3)

### 13. ¿Cómo puedes asegurarme sin lugar a dudas que `PackageCard` no depende de ningún servicio global ni muta props?
- **Respuesta modelo:** Con dos pruebas objetivas: primero, inspeccionando sus `import` se ve que solo importa `memo`, componentes de Ionic, iconos y tipos puros (`package.model.ts`); segundo, `PackageCard.test.tsx` renderiza `<PackageCard />` completamente aislado sin backend ni providers y pasa el paquete congelado con `Object.freeze(...)`: los 7 tests pasan en verde en ~100 ms.

### 14. ¿Qué papel exacto juegan `React.memo`, `useCallback` y `packagesRef` juntos?
- **Respuesta modelo:** Al cambiar el estado de 1 paquete, `usePackages` crea un objeto nuevo solo para ese `id` y mantiene la referencia intacta de los otros 7 paquetes. Para que `React.memo` en `PackageCard` evite re-renderizar esas 7 tarjetas, el callback `onStatusChange` (`handleStatusChange`) también debe mantener siempre la misma referencia. Lo logramos con `useCallback` en `Home` y `useCallback(..., [])` en `changeStatus`, apoyándonos en `packagesRef` para leer el paquete previo sin meter `packages` como dependencia.

### 15. ¿Por qué `IonItemSliding` está en `Home.tsx` y no dentro de `PackageCard.tsx`?
- **Respuesta modelo:** Porque `IonItemSliding` exige estar dentro de un `<IonList>` de Ionic. Dejándolo en el padre `Home` (responsable de la lista), `PackageCard` queda como una tarjeta 100 % autónoma reutilizable en modales, grids o tests aislados, y sus dos botones garantizan además la alternativa accesible al deslizamiento (WCAG 2.5.1).

---

## Bloque 5 — Accesibilidad WCAG 2.1 AA y Uso Crítico de IA (RA4 + Transversal)

### 16. Lighthouse te dio 94 en `T4-baseline` solo por los botones sin nombre accesible, pero tú has corregido 7 cosas más. ¿Por qué?
- **Respuesta modelo:** Porque Lighthouse solo puede auditar automáticamente ~30–40 % de los criterios WCAG y él mismo lista 10 verificaciones manuales obligatorias. Por ejemplo, Lighthouse no detectó que `index.html` tenía `lang="en"` siendo una app en español (WCAG 3.1.1), ni la falta de `:focus-visible` dentro del Shadow DOM de Ionic (WCAG 2.4.7), ni los botones menores de 48 px para uso con guantes (WCAG 2.5.5/2.5.8), ni la ausencia de `aria-live="polite"` (WCAG 4.1.3). Corregir todo ello elevó Lighthouse a **100/100** y aseguró cumplimiento AA real.

### 17. ¿Por qué necesitabas `::part(native):focus-visible` para el foco en los botones de Ionic?
- **Respuesta modelo:** Porque `<ion-button>` renderiza el `<button>` real dentro de su Shadow DOM con `outline: none`, por lo que un CSS normal no llega hasta él. Ionic 8 expone el part `native`, permitiendo aplicar un anillo amarillo `#ffd54f` (ratio `11.95:1`) únicamente cuando el usuario navega con teclado (`:focus-visible`).

### 18. ¿Qué diferencias clave hay entre `useDebouncedValue` + `AbortController` y el código típico que genera una IA sin supervisión?
- **Respuesta modelo:** Las respuestas rápidas de IA suelen olvidar `clearTimeout` (fuga de temporizadores), omitir `AbortController` (generando *race conditions* si la respuesta vieja llega después de la nueva), hacer `setState` tras desmontar, abusar de `any` rompiendo `strict: true` o duplicar valores calculables en `useState` en vez de derivarlos con `useMemo`. Nuestra implementación limpia tanto el temporizador como la petición HTTP en el *cleanup* de `useEffect`, añade la guardia `isActive`, mantiene tipado estricto y separa `/stats` en su propio efecto para no repetir llamadas innecesarias al teclear.
