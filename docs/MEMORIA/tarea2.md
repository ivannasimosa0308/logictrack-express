# Tarea 2 — Vista declarativa, control de flujo y data binding (`Home.tsx`)

## 1. Objetivo y criterios de rúbrica cubiertos

Construir la vista principal declarativa [`Home.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/pages/Home.tsx) con componentes Ionic React v8 conectados al *ViewModel* `usePackages`: cabecera con selector de prioridad (`IonSegment`), barra de búsqueda en tiempo real (`IonSearchbar`), panel de contadores desde MongoDB (`/stats`), lista con elementos deslizables (`IonList` + `IonItemSliding`), gestión explícita de estados (carga, error con reintento y vacío), estilos dinámicos según estado sin depender solo del color y **consola del navegador completamente limpia (0 warnings)**.

- **RA2 — CE 2.b (Estructura declarativa):** la interfaz es una función pura del estado (`loading`, `error`, `packages`, `stats`, `priority`, `searchTerm`), sin manipulación imperativa del DOM.
- **RA2 — CE 2.c (Data binding):** enlace bidireccional controlado en `IonSegment` y `IonSearchbar`, iteración estable con `key={pkg.id}`, estilos dinámicos basados en `pkg.status` y retroalimentación inmediata con `IonToast`.

---

## 2. Qué se ha hecho (paso a paso)

1. **Cabecera estructurada en 3 `IonToolbar` dentro de `IonHeader`:**
   - Título *LogiTrack Express* y botón de restauración de datos iniciales (`handleReset`).
   - `IonSegment` con 4 opciones (`ALL`, `CRITICAL`, `STANDARD`, `LOW`) enlazado al estado `priority` del hook `usePackages`, validado mediante el *type guard* `isPriorityFilter` (cero `any`).
   - `IonSearchbar` enlazado a `searchTerm` con `debounce={0}`, delegando el retardo de 300 ms exclusivamente a `useDebouncedValue` dentro del *ViewModel*.
2. **Resumen de contadores de MongoDB (`$group`):**
   - Rejilla con 4 indicadores (`Total`, `En tránsito`, `Inspeccionados`, `Rechazados`) alimentados por `stats` (`GET /api/packages/stats`) más contador de resultados visibles (`Mostrando X de Y paquetes`) y acceso rápido a *"Limpiar filtros"*.
3. **Control de flujo declarativo completo (`@if` / `@for` / `@empty`):**
   - **Carga:** `loading && (...)` muestra `IonSpinner` y mensaje informativo.
   - **Error:** `!loading && error && (...)` muestra el motivo del fallo y el botón **Reintentar** (`reload`).
   - **Vacío:** `!loading && !error && packages.length === 0 && (...)` informa de que no hay coincidencias y ofrece *"Ver todos los paquetes"* cuando existen filtros activos.
   - **Listado:** `!loading && !error && packages.length > 0` renderiza `<IonList>` iterando `packages.map((pkg) => ...)` con **`key={pkg.id}`**.
4. **Ítems deslizables (`IonItemSliding`) y estilos dinámicos por estado:**
   - Cada paquete se envuelve en `IonItemSliding` con `IonItemOptions side="end"` (`Inspeccionar` y `Rechazar`), deshabilitando la opción redundante si el paquete ya está en ese estado y cerrando el deslizable automáticamente al pulsar.
   - Clases CSS condicionales (`package-item--in-transit`, `package-item--inspected`, `package-item--rejected`) aplicadas al borde izquierdo, **siempre combinadas con texto e icono** (`timeOutline`, `checkmarkCircleOutline`, `closeCircleOutline`) para cumplir WCAG 1.4.1 (*no transmitir información solo por color*).
5. **Retroalimentación inmediata y gestión de rollback (`IonToast`):**
   - Toast verde de confirmación cuando un cambio se persiste y toast rojo ligado a `actionError` cuando una petición `PATCH` falla y el hook revierte el cambio optimista.

---

## 3. Decisiones técnicas y justificación

| Decisión | Alternativas consideradas | Criterio elegido |
|---|---|---|
| **`debounce={0}` en `IonSearchbar` y debounce en `useDebouncedValue`** | Usar el atributo `debounce={300}` propio de `IonSearchbar` | Evitar doble debounce y mantener la lógica reactiva en el *ViewModel* (reutilizable, testeable y alineada con Tarea 5), nunca en el JSX. |
| **Usar `key={pkg.id}` (UUID) y nunca el índice del array** | `key={index}` en `.map((pkg, index) => ...)` | Con filtrado y ordenación dinámicos, usar el índice rompe la reconciliación de React y puede reutilizar estado interno de `IonItemSliding` en el paquete equivocado. |
| **Transmitir estado mediante borde + insignia + icono + texto** | Cambiar únicamente el color del borde o de un punto de color | Cumplimiento de accesibilidad WCAG 1.4.1 (operarios con daltonismo o reflejos en pantalla). |
| **Importar iconos como objeto desde `ionicons/icons`** | Pasar el nombre en string (`name="checkmark-circle-outline"`) | Evita peticiones HTTP dinámicas por cada SVG y elimina warnings/404 en consola de Ionicons. |
| **Deshabilitar `IonItemOption` del estado actual y cerrar el sliding al pulsar** | Dejar siempre activas ambas opciones y el panel abierto | Evita peticiones `PATCH` redundantes y ofrece una ergonomía limpia en pantalla táctil. |

---

## 4. Código relevante explicado

### 4.1 Enlace controlado en `IonSegment` e `IonSearchbar` (`Home.tsx`)

```tsx
<IonSegment
  value={priority}
  onIonChange={(event) => {
    const nextValue = event.detail.value;
    if (isPriorityFilter(nextValue)) {
      setPriority(nextValue);
    }
  }}
>
...
<IonSearchbar
  value={searchTerm}
  debounce={0}
  placeholder="Buscar por código (ej. LTK-4092-ES)"
  onIonInput={(event) => setSearchTerm(event.detail.value ?? '')}
  onIonClear={() => setSearchTerm('')}
/>
```

- **`isPriorityFilter(nextValue)`:** Ionic tipa `event.detail.value` como `string | number | undefined`. En lugar de usar `as PriorityFilter` (que silencia al compilador), validamos en tiempo de ejecución con un *type guard* y TypeScript estrecha el tipo con seguridad.
- **`onIonInput` + `debounce={0}`:** el componente controlado actualiza `searchTerm` inmediatamente (el input nunca se siente lento al escribir), mientras `usePackages` aplica `useDebouncedValue(searchTerm.trim(), 300)` antes de lanzar `fetch`.

### 4.2 Control de flujo y `key={pkg.id}` (`Home.tsx`)

```tsx
{loading && <div className="state-panel">...</div>}
{!loading && error && <div className="state-panel">...</div>}
{!loading && !error && packages.length === 0 && <div className="state-panel">...</div>}
{!loading && !error && packages.length > 0 && (
  <IonList className="packages-list" lines="none">
    {packages.map((pkg) => {
      const statusMeta = STATUS_META[pkg.status];
      return (
        <IonItemSliding key={pkg.id} className="package-sliding">
          <IonItem className={`package-item ${statusMeta.cssClass}`}>
            ...
```

- **Estados mutuamente excluyentes:** en cualquier instante la vista solo está en uno de los 4 estados posibles (`loading`, `error`, `vacío` o `datos`), haciendo imposible que aparezca el mensaje "sin resultados" mientras todavía está cargando.
- **`STATUS_META[pkg.status]`:** diccionario tipado (`Record<PackageStatus, ...>`) que centraliza etiqueta en español, color, icono y clase CSS, evitando `if/else` repetitivos en el JSX.

---

## 5. Cómo funciona por dentro

### 5.1 Qué ocurre al teclear `"4092"` en el buscador
1. Cada pulsación dispara `onIonInput` → `setSearchTerm("4")`, `"40"`, `"409"`, `"4092"`. El input se actualiza al instante.
2. En `useDebouncedValue`, cada nuevo carácter ejecuta el *cleanup* (`clearTimeout`) del temporizador anterior y programa uno nuevo de 300 ms.
3. Solo 300 ms después de la última tecla cambia `debouncedSearch` a `"4092"`.
4. Se dispara el `useEffect` de `usePackages`, cancelando mediante `AbortController` cualquier petición anterior que siguiera en vuelo, y envía una única petición `GET /api/packages?search=4092` a Express → MongoDB Atlas.
5. Express responde con `[LTK-4092-ES]`, `usePackages` actualiza `packages` de forma inmutable y React re-renderiza solo la vista con ese resultado.

### 5.2 Por qué nunca usar `index` como `key`
React usa `key` para asociar cada nodo del árbol virtual anterior con el nuevo. Si filtramos la lista y el paquete que ocupaba el índice `3` pasa a ser el índice `0`, con `key={index}` React creerá que es el mismo elemento y reutilizará su estado DOM interno (por ejemplo, dejando deslizado un `IonItemSliding` equivocado). Con `key={pkg.id}` (UUID inmutable), React identifica inequívocamente cada paquete.

---

## 6. Equivalencia con Angular (enunciado original)

| Concepto Angular | Equivalente React en `Home.tsx` | Explicación |
|---|---|---|
| `@for (pkg of packages(); track pkg.id)` | `{packages.map((pkg) => <IonItemSliding key={pkg.id}>...)}` | `key={pkg.id}` cumple exactamente el mismo papel de reconciliación que `track pkg.id`. |
| `@empty { ... }` | `{!loading && !error && packages.length === 0 && (...)}` | Renderizado condicional explícito del estado sin resultados. |
| `@if (loading()) { ... }` | `{loading && (...)}` | Control declarativo de carga y error. |
| `[ngClass]` / `[class.inspected]` | ``className={`package-item ${statusMeta.cssClass}`}`` | Clases dinámicas derivadas del estado del paquete. |
| `(ionChange)` / `(ionInput)` | `onIonChange` / `onIonInput` | Eventos de los Web Components de Ionic expuestos como props en `@ionic/react`. |

---

## 7. Evidencias a capturar al finalizar Fase 2

Con ambos servidores activos (`server` en `:3001` y `client` en `:5173`), abre `http://localhost:5173` con **DevTools abierto (Consola + Inspector o Network)**:

1. **Captura 1 — Vista principal completa + Consola limpia:**
   - Todos los paquetes visibles, contadores superiores (`8 / 4 / 2 / 2`), bordes de color + icono + texto, y **Consola con 0 errores y 0 warnings**.
2. **Captura 2 — Filtrado por prioridad + búsqueda en tiempo real + pestaña Network:**
   - Selecciona **Crítica** y escribe `4092` en el buscador; captura mostrando que aparece solo `LTK-4092-ES`, el contador *"Mostrando 1 de 8 paquetes"* y la petición `GET /api/packages?search=4092&priority=CRITICAL` en Network.
3. **Captura 3 — Estado vacío:**
   - Escribe `9999` en el buscador para mostrar el panel de estado vacío con el botón *"Ver todos los paquetes"*.
4. **Captura 4 — Deslizamiento (`IonItemSliding`) + actualización optimista + Inspector:**
   - Desliza un paquete hacia la izquierda y márcalo como **Inspeccionado**; abre el Inspector sobre el `<ion-item>` para mostrar la clase dinámica `package-item--inspected` y el toast de confirmación.
5. **Captura 5 — Prueba de rollback optimista (muy valorada por el profesor):**
   - En DevTools → pestaña **Network**, activa el desplegable **Offline** (o detén un momento el servidor Express).
   - Desliza un paquete e intenta cambiar su estado: verás que **cambia al instante**, falla el `PATCH` en rojo en Network, **revierte automáticamente** a su estado original y aparece el `IonToast` rojo de aviso. Captura ese instante con Network visible y luego vuelve a poner **No throttling** (Online).

---

## 8. Posibles preguntas del profesor (y respuesta modelo)

1. **¿Por qué pones `debounce={0}` en `IonSearchbar` si Ionic ya trae debounce integrado?**
   - *Respuesta:* Para no duplicar responsabilidades ni encadenar dos temporizadores. La lógica de debounce pertenece al *ViewModel* (`useDebouncedValue`), lo que permite reutilizarla, probarla y explicarla sin depender del componente visual concreto.
2. **¿Qué pasa si usas `key={index}` en vez de `key={pkg.id}` al filtrar?**
   - *Respuesta:* React empareja los elementos por posición y no por identidad. Al cambiar el orden o filtrar, puede reutilizar estado interno de un componente (como un `IonItemSliding` abierto) sobre un paquete diferente, causando bugs visuales y renders ineficientes.
3. **¿Cómo sabes que los contadores superiores no se calculan en el cliente con `.filter().length`?**
   - *Respuesta:* Porque `stats` procede de `GET /api/packages/stats`, donde MongoDB ejecuta un *aggregation pipeline* con `$group`. Además, cuando filtro la lista a 1 paquete en pantalla, los contadores globales siguen reflejando los 8 paquetes reales de la base de datos.
4. **¿Por qué muestras icono y texto además del color de borde en cada estado?**
   - *Respuesta:* Para cumplir WCAG 1.4.1 (*Uso del color*): un operario con daltonismo o trabajando con reflejos en pantalla debe poder distinguir *En tránsito*, *Inspeccionado* y *Rechazado* sin depender exclusivamente de la percepción cromática.
5. **¿Cómo garantizas que no hay warnings de React en consola?**
   - *Respuesta:* Usando `key` únicas y estables (`pkg.id`), pasando iconos importados como objeto desde `ionicons/icons`, evitando mutaciones y respetando `<StrictMode>` con *cleanup* en todos los `useEffect`.
6. **¿Por qué los paquetes deslizables aún no tienen botones visibles dentro de la tarjeta en este commit?**
   - *Respuesta:* Porque la Tarea 2 construye la vista declarativa y la lista deslizable en `Home`, mientras que la Tarea 3 extrae el componente reutilizable `PackageCard` totalmente desacoplado con los dos botones de acción (`checkmark-circle-outline` y `close-circle-outline`) y sus tests unitarios.
