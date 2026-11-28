# Glosario Técnico — LogiTrack Express

Definiciones claras y sin rodeos para dominar cada término durante la redacción de la memoria y la defensa oral.

---

### React y Arquitectura Frontend

- **Arquitectura MVVM (Model–View–ViewModel):** patrón que separa los datos puros (*Model*: `package.model.ts`), la interfaz declarativa (*View*: `Home.tsx`, `PackageCard.tsx`) y la lógica de presentación y estado (*ViewModel*: hook `usePackages.ts`). Permite cambiar la UI o la API sin mezclar responsabilidades.
- **Props (propiedades):** datos y funciones que un componente padre pasa hacia abajo a un componente hijo (equivalente a `@Input()` en Angular). En React son **de solo lectura**: el hijo nunca debe modificarlas directamente.
- **Callback prop:** una función pasada como prop del padre al hijo (`onStatusChange`) para que el hijo notifique un evento hacia arriba sin acoplarse al padre (equivalente a `@Output()` / `EventEmitter`).
- **Estado (`useState`):** memoria reactiva que pertenece a un componente o hook. Cuando se actualiza mediante su setter (`setPackages`), React programa un nuevo render para reflejar el cambio en pantalla.
- **Inmutabilidad:** regla de no modificar objetos ni arrays existentes (`pkg.status = ...`), sino crear copias nuevas (`prev.map(...)`, `{ ...pkg, status: newStatus }`). Permite que React y `React.memo` detecten cambios comparando únicamente referencias en memoria (`Object.is`).
- **Lifting state up (elevar el estado):** mover el estado compartido al ancestro común más bajo que lo necesite (`Home` vía `usePackages`), evitando duplicar copias del mismo dato dentro de los hijos (`PackageCard`).
- **Custom Hook (`usePackages`, `useDebouncedValue`):** función JavaScript cuyo nombre empieza por `use` y que encapsula hooks nativos de React para reutilizar lógica reactiva desacoplada de la vista.
- **Memoización (`React.memo`, `useMemo`, `useCallback`):** técnica para recordar resultados o referencias y evitar trabajo repetido:
  - `React.memo`: evita re-renderizar un componente hijo si sus props mantienen la misma referencia (≙ `OnPush`).
  - `useCallback`: mantiene estable la referencia de una función entre renders (`handleStatusChange`).
  - `useMemo`: guarda un valor derivado calculado a partir de otro estado (`hasActiveFilters`, ≙ `computed()`).
- **Reconciliación y `key`:** algoritmo con el que React compara el árbol virtual anterior y el nuevo. Una `key` estable y única (`pkg.id`, UUID) permite identificar exactamente cada fila de una lista al filtrar o reordenar; usar el índice del array provoca reutilización errónea del estado DOM.
- **`StrictMode` (React 18):** herramienta exclusiva de desarrollo que monta → desmonta → vuelve a montar los componentes adrede para comprobar que los `useEffect` limpian bien sus temporizadores y peticiones. No se ejecuta en `npm run build` / `vite preview`.

### Asincronía, Concurrencia y Memoria

- **Debounce (`useDebouncedValue`):** retardo que espera `N` milisegundos sin cambios nuevos antes de propagar el valor (300 ms en nuestro buscador). Evita lanzar una petición HTTP por cada pulsación de tecla (≙ `debounceTime`).
- **Race condition (condición de carrera):** error de concurrencia en el que dos peticiones asíncronas se solapan y la respuesta más antigua llega después que la más nueva, sobrescribiendo la pantalla con datos obsoletos.
- **`AbortController` / `AbortSignal`:** API estándar del navegador que permite cancelar una petición `fetch` en vuelo llamando a `controller.abort()` (≙ `switchMap`).
- **Memory leak (fuga de memoria):** recursos que siguen vivos después de dejar de necesitarse (temporizadores sin `clearTimeout`, listeners sin eliminar o peticiones abiertas tras desmontar un componente).
- **Cleanup de `useEffect`:** función `return () => { ... }` que React ejecuta antes de volver a lanzar el efecto o al desmontar el componente (≙ `takeUntilDestroyed`).
- **Actualización optimista y rollback:** reflejar el cambio en la interfaz inmediatamente al pulsar (0 ms de espera percibida) asumiendo que la petición tendrá éxito; si el servidor responde con error, se deshace el cambio (*rollback* selectivo) y se avisa al operario.
- **DTO (Data Transfer Object) e hidratación:** tipo que representa exactamente el formato que viaja por red (`WarehousePackageDTO` con `timestamp: string`, porque JSON no tiene tipo `Date`), transformado en la capa API a objetos reales del dominio (`WarehousePackage` con `timestamp: Date`).

### Backend, API REST y MongoDB

- **API REST y verbos HTTP:** arquitectura de comunicación sin estado sobre HTTP donde `GET` consulta, `POST` ejecuta acciones/creación y `PATCH` aplica modificaciones parciales (actualizar solo `status` y `timestamp`).
- **CORS (Cross-Origin Resource Sharing):** mecanismo de seguridad del navegador que impide a un origen (`http://localhost:5173`) leer respuestas de otro (`http://localhost:3001`) salvo que el servidor lo autorice explícitamente en sus cabeceras (`CORS_ORIGINS`).
- **Índice B-Tree (`IXSCAN` / `EXPRESS_IXSCAN` vs `COLLSCAN`):** estructura ordenada en MongoDB que evita leer todos los documentos de la colección (`COLLSCAN`) al buscar por `trackingCode` o filtrar por `priority` (`IXSCAN` / `EXPRESS_IXSCAN` en MongoDB 8).
- **Aggregation Pipeline (`$group`):** motor de procesamiento en el servidor de MongoDB que agrupa y cuenta documentos directamente en base de datos (`/api/packages/stats`) sin transferir toda la colección a Node.js.
- **ReDoS (Regular Expression Denial of Service) y escape de regex:** bloqueo del motor de expresiones regulares por patrones maliciosos o metacaracteres sin escapar introducidos por el usuario. Se previene con `escapeRegex()` y límite de longitud.
- **Seed idempotente:** script (`npm run seed`) que puede ejecutarse tantas veces como se quiera dejando siempre exactamente el mismo estado inicial limpio y los mismos índices en la base de datos.

### Accesibilidad y Estándares Web

- **WCAG 2.1 nivel AA:** estándar internacional de accesibilidad web (W3C) basado en 4 principios: *Perceptible, Operable, Comprensible y Robusto*. El nivel AA es el exigido habitualmente en normativa europea y entornos profesionales.
- **Ratio de contraste:** medida matemática entre la luminancia del texto y su fondo (mínimo `4.5:1` para texto normal AA, `7:1` para AAA y `3:1` para iconos/componentes gráficos).
- **ARIA (`aria-label`, `aria-live`, `aria-hidden`):** atributos HTML que completan la semántica para lectores de pantalla: `aria-label` da nombre accesible a botones solo-icono, `aria-live="polite"` anuncia cambios dinámicos sin interrumpir y `aria-hidden="true"` oculta iconos puramente decorativos.
- **Shadow DOM y `::part(native)`:** encapsulación interna usada por los Web Components de Ionic (`<ion-button>`). El pseudoelemento `::part(native)` permite estilizar de forma estándar elementos internos expuestos por Ionic, como el foco de teclado `:focus-visible`.
- **Lighthouse:** herramienta oficial de auditoría integrada en Chrome DevTools que evalúa Rendimiento, Accesibilidad, Prácticas Recomendadas y SEO sobre la página renderizada.
