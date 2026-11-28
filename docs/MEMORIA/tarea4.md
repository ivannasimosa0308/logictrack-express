# Tarea 4 — Accesibilidad WCAG 2.1 AA, ergonomía y auditoría Lighthouse

## 1. Objetivo y criterios de rúbrica cubiertos

Auditar la aplicación compilada en producción mediante **Google Lighthouse (Accessibility)** sobre una línea base funcional real (**commit `T4-baseline`, `290c1df`**), documentar los incumplimientos reales de **WCAG 2.1 nivel AA** detectados (tanto automáticos como por revisión manual técnica), corregirlos (**commit `T4-fixed`**) y verificar **100/100** en Accesibilidad sobre la nueva build servida en `vite preview`.

- **RA4 — CE 4.a (Usabilidad):** ergonomía móvil/tablet en almacén con baja luminosidad, objetivos táctiles amplios (≥ 48 × 48 px), prevención de truncado en móvil (`Estándar`), alternativa completa por teclado y avisos no intrusivos.
- **RA4 — CE 4.b (Estándares WCAG 2.1 AA):** cumplimiento formal de criterios **1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.4.1, 2.4.2, 2.4.6, 2.4.7, 2.5.1, 2.5.3, 2.5.5/2.5.8, 3.1.1, 4.1.2 y 4.1.3**.
- **RA4 — CE 4.c (Herramientas de auditoría):** metodología reproducible en dos commits (`T4-baseline` → `T4-fixed`) con Lighthouse sobre `vite preview` (`http://localhost:4173`), ventana de incógnito y emulación móvil.

---

## 2. Qué se ha hecho: auditoría real `T4-baseline` y correcciones `T4-fixed`

### 2.1 Resultados reales obtenidos en `T4-baseline` (`290c1df`)

Ejecutado sobre `http://localhost:4173` (`vite preview`, build de producción) en Chrome **Incógnito**, emulación **Móvil**:

- **Rendimiento:** `100 / 100`
- **Accesibilidad:** **`94 / 100`**
- **Prácticas recomendadas:** `100 / 100`
- **SEO:** `82 / 100`
- **Fallo automático señalado por Lighthouse:**
  - *Nombres y etiquetas →* **`Los botones no tienen nombres accesibles`** (`button-name`, WCAG **4.1.2**): botones solo-icono sin `aria-label` (botón de restaurar en cabecera y los 2 botones `✓` / `✕` de cada `PackageCard`).
- **Incumplimientos reales adicionales detectados en auditoría manual (de los 10 puntos manuales que Lighthouse advierte revisar):**
  - `<html lang="en">` en una app completamente en español (**WCAG 3.1.1**).
  - Contraste límite en acciones primarias (`4.52:1`) y texto negro sobre rojo/azul en entorno oscuro (**WCAG 1.4.3 / 1.4.11**).
  - Ausencia de indicador `:focus-visible` de alto contraste unificado en Shadow DOM de Ionic (**WCAG 2.4.7**).
  - Objetivos táctiles de los botones solo-icono inferiores a `48 × 48 px` con solo `4 px` de separación (**WCAG 2.5.5 / 2.5.8**).
  - Falta de región viva `aria-live="polite"` para *"Mostrando X de Y paquetes"* y notificaciones de estado (**WCAG 4.1.3**).
  - Falta de landmark `<main>` y encabezado único `<h1>` en el light DOM (**WCAG 1.3.1 / 2.4.6**).
  - Truncado visual de `"ESTÁN..."` en el selector `IonSegment` a 412 px de ancho móvil (**CE 4.a usabilidad**).

### 2.2 Tabla formal de problemas, criterios WCAG 2.1 AA, impacto y soluciones (`T4-fixed`)

| Problema real detectado | Criterio WCAG 2.1 | Impacto en el operario | Solución implementada (`T4-fixed`) |
|---|---|---|---|
| Botones solo-icono sin nombre accesible *(fallo directo de Lighthouse `94/100`)* | **4.1.2 Nombre, función, valor (A)** | Un lector de pantalla anuncia únicamente *"botón"* sin indicar si inspecciona, rechaza o reinicia, ni de qué paquete se trata. | `aria-label` dinámico en `PackageCard` (`"Marcar paquete LTK-4092-ES como inspeccionado"` / `"rechazado"`), `aria-label` en reset, segmento, buscador y opciones deslizables (respetando **2.5.3 Label in Name**), más `aria-hidden="true"` en iconos decorativos. |
| Contraste ajustado en tema oscuro estándar y fatiga en baja luminosidad | **1.4.3 Contraste mínimo (AA ≥ 4.5:1)** y **1.4.11 No textual (AA ≥ 3:1)** | En naves industriales oscuras o con reflejos, los textos secundarios e insignias mal contrastadas ralentizan la lectura en cinta. | Paleta oscura propia en `variables.css`, `PackageCard.css` y `Home.css` con **todos los pares verificados entre 6.13:1 y 17.46:1** (ver tabla §3). |
| `<html lang="en">` en una aplicación en español | **3.1.1 Idioma de la página (A)** | Los lectores de pantalla pronuncian los textos en español con fonética inglesa, volviendo incomprensible la interfaz. | Cambio a `<html lang="es">` y `<title>` descriptivo en `client/index.html` (+ `<meta name="description">` para subir SEO). |
| Sin foco visible de alto contraste en teclado (Ionic desactiva `outline` en `.button-native`) | **2.4.7 Foco visible (AA)** | Un operario que use teclado externo o escáner con navegación por `Tab` pierde la posición del cursor en pantalla oscura. | Reglas `:focus-visible`, `::part(native):focus-visible` e `ion-searchbar:focus-within` con borde sólido `3px #ffd54f` (**ratio 11.95:1**) + enlace `.skip-link` (**2.4.1**). |
| Botones de acción `< 48 px` y separados solo `4 px` | **2.5.8 Objetivo táctil (AA)** / **2.5.5 (AAA ≥ 48 px)** | Con guantes de almacén o en movimiento se pulsa *Rechazar* en lugar de *Inspeccionar* por error. | `min-width: 48px; min-height: 48px`, `gap: 8px` e iconos de `1.6rem` en `.pkg-action-btn` y botón reset. |
| Dependencia exclusiva de gesto de arrastre para acciones de cinta | **2.5.1 Gestos con puntero (A)** | Imposible operar con teclado, lectores de pantalla o usuarios con movilidad reducida si el *swipe* fuera la única vía. | Los dos botones de `PackageCard` duplican exactamente las acciones de `IonItemSliding` con un solo toque o `Tab + Enter/Espacio`. |
| Cambios dinámicos en resultados y toasts sin anuncio semántico | **4.1.3 Mensajes de estado (AA)** | Al filtrar o recibir un rollback optimista, tecnologías asistivas no se enteran sin mover el foco. | `role="status" aria-live="polite" aria-atomic="true"` en *"Mostrando X de Y paquetes"* y región viva `.sr-only` sincronizada con confirmaciones y errores, más `role="alert"` en errores de carga. |
| Sin `<main>` ni `<h1>` único en la página; etiqueta `"ESTÁN..."` cortada en móvil | **1.3.1 / 2.4.6 (A/AA)** y **CE 4.a Usabilidad** | Dificulta saltar al contenido principal con lectores de pantalla y corta la palabra *Estándar* en pantallas de 412 px. | Añadidos `<main id="main-content">` y `<h1 className="page-heading">`, y ajustado `.priority-segment` (`text-transform: none`, padding compacto) para legibilidad íntegra. |
| Comunicación del estado de cada paquete | **1.4.1 Uso del color (A)** | Un operario con daltonismo no puede distinguir estados si solo cambia el color del borde. | Mantenida la triple codificación: borde izquierdo (≥ 6.1:1) + insignia con texto explícito + icono único (`time`, `checkmark`, `close`). |

---

## 3. Tabla de ratios de contraste verificados (fórmula oficial WCAG 2.1)

Todos los pares de color de `T4-fixed` fueron calculados con la fórmula de luminancia relativa WCAG 2.1 (`(L1 + 0.05) / (L2 + 0.05)`):

| Elemento | Primer plano | Fondo | Ratio calculado | Requisito WCAG AA | Nivel logrado |
|---|---|---|---|---|---|
| Texto principal de página | `#f5f7fa` | `#121212` | **17.46 : 1** | ≥ 4.5 : 1 | AAA |
| Código de seguimiento (`trackingCode`) | `#f5f7fa` | `#1b1d22` | **15.71 : 1** | ≥ 4.5 : 1 | AAA |
| Metadatos de tarjeta y etiquetas de contadores | `#d0d5e0` | `#1b1d22` | **11.46 : 1** | ≥ 4.5 : 1 | AAA |
| Texto de ayuda (`.swipe-hint`) | `#c8cfdd` | `#121212` | **11.98 : 1** | ≥ 4.5 : 1 | AAA |
| Segmento prioridad (inactivo / activo) | `#d1d5db` / `#93c5fd` | `#181a1f` | **11.81 : 1** / **9.65 : 1** | ≥ 4.5 : 1 | AAA |
| Insignia **Crítica** y **Rechazado** | `#ffffff` | `#b91c1c` | **6.47 : 1** | ≥ 4.5 : 1 | AA+ |
| Insignia **Estándar** | `#111318` | `#f5c542` | **11.46 : 1** | ≥ 4.5 : 1 | AAA |
| Insignia **Baja** | `#f5f7fa` | `#475569` | **7.06 : 1** | ≥ 4.5 : 1 | AAA |
| Insignia **En tránsito** | `#ffffff` | `#1d4ed8` | **6.70 : 1** | ≥ 4.5 : 1 | AA+ |
| Insignia **Inspeccionado** | `#0a2614` | `#4ade80` | **9.27 : 1** | ≥ 4.5 : 1 | AAA |
| Botón *Limpiar filtros* | `#7ab3ff` | `#121212` | **8.67 : 1** | ≥ 4.5 : 1 | AAA |
| Iconos de acción ✓ / ✕ sobre tarjeta | `#4ade80` / `#ff6b7a` | `#1b1d22` | **9.68 : 1** / **6.13 : 1** | ≥ 3.0 : 1 (UI) | AA / AAA |
| Anillo `:focus-visible` | `#ffd54f` | `#1b1d22` | **11.95 : 1** | ≥ 3.0 : 1 (UI) | AAA |
| Bordes dinámicos (tránsito / insp. / rech.) | `#60a5fa` / `#4ade80` / `#f87171` | `#1b1d22` | **6.63** / **9.68** / **6.10 : 1** | ≥ 3.0 : 1 (UI) | AAA |

---

## 4. Código relevante explicado

### 4.1 Botones solo-icono accesibles y ergonómicos (`PackageCard.tsx`)

```tsx
<IonButton
  fill="clear"
  className="pkg-action-btn pkg-action-btn--inspect"
  disabled={isInspected}
  aria-label={`Marcar paquete ${packageData.trackingCode} como inspeccionado`}
  data-testid="inspect-button"
  onClick={() => emitStatusChange('INSPECTED')}
>
  <IonIcon slot="icon-only" icon={checkmarkCircleOutline} aria-hidden="true" />
</IonButton>
```

- En Ionic v8, `<ion-button>` observa `aria-label` y lo propaga al `<button class="button-native">` interno del Shadow DOM, resolviendo de raíz la auditoría `button-name` de Lighthouse.
- Incluir `packageData.trackingCode` en el `aria-label` evita tener 8 botones indistinguibles llamados igual (*"Inspeccionar"*), permitiendo a un usuario de lector de pantalla saber con exactitud sobre qué bulto actúa.

### 4.2 Foco visible penetrando el Shadow DOM de Ionic (`variables.css`)

```css
ion-button::part(native):focus-visible,
ion-segment-button::part(native):focus-visible,
ion-item-option:focus-visible {
  outline: 3px solid var(--lt-focus-ring);
  outline-offset: 2px;
  border-radius: 6px;
}
```

- Ionic define `outline: none` sobre `.button-native` dentro de su Shadow DOM. Al usar el pseudoelemento estándar **`::part(native)`** que expone Ionic 8 junto con `:focus-visible`, devolvemos un foco nítido solo para navegación por teclado (sin ensuciar toques táctiles en pantalla).

### 4.3 Regiones vivas (`Home.tsx`)

```tsx
<span role="status" aria-live="polite" aria-atomic="true">
  Mostrando <strong>{packages.length}</strong> de <strong>{stats.total}</strong> paquetes
</span>

<div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
  {liveAnnouncement}
</div>
```

- `aria-live="polite"` anuncia el cambio cuando el lector de pantalla termina la frase actual, sin interrumpir bruscamente; `aria-atomic="true"` garantiza que lee la frase completa (*"Mostrando 1 de 8 paquetes"*) y no solo el número suelto `1`.

---

## 5. Cómo funciona por dentro (recorrido completo por teclado)

Sin tocar el ratón ni deslizar la pantalla táctil, un operario puede completar el 100 % del flujo:
1. `Tab` desde el inicio → aparece el enlace **Saltar al contenido principal** (`#main-content`).
2. `Tab` → botón **Restaurar lista inicial de paquetes** (`Enter`/`Espacio`).
3. `Tab` → **Selector de prioridad** (`←` / `→` + `Enter` para cambiar entre Todos / Crítica / Estándar / Baja).
4. `Tab` → **Buscador** (escribir código de seguimiento, `Esc` o botón limpiar).
5. `Tab` → recorre los botones accesibles de cada `PackageCard` (saltando automáticamente los botones `disabled`) y pulsa `Enter`/`Espacio` para marcar *Inspeccionado* o *Rechazado*.

---

## 6. Equivalencia con Angular (enunciado original)

Las normas **WCAG 2.1 AA**, los atributos **ARIA**, `::part(native):focus-visible`, el tamaño táctil de 48 px y la auditoría **Lighthouse** son **estándares web independientes del framework**: se aplican de forma idéntica en Ionic React que en Ionic Angular. Además, se añadió un 7.º test en [`PackageCard.test.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/components/PackageCard/PackageCard.test.tsx) verificando `getByLabelText(...)` para evitar regresiones futuras de WCAG 4.1.2.

---

## 7. Evidencias a capturar tras el commit `T4-fixed`

1. **Recompilar y servir la nueva build de producción:**
   ```powershell
   npm --prefix client run build
   npm --prefix client run preview
   ```
2. **En Chrome Incógnito (`http://localhost:4173`) — pulsa ↻ primero para mostrar los 3 estados variados:**
   - **Captura 3 (Después — Lighthouse `T4-fixed`):** repite Lighthouse en modo **Móvil · Accesibilidad** y captura el **100/100** *(y comprueba también la mejora de SEO a 100/100)*.
   - **Captura 4 (Navegación por teclado):** pulsa `Tab` varias veces sobre `http://localhost:4173` hasta enfocar un botón de `PackageCard` y captura el anillo amarillo de alto contraste (`#ffd54f`) claramente visible.
   - **Captura 5 (Terminal — tests y build):** ejecuta `npm --prefix client test` mostrando ahora **7 / 7 tests en verde** (incluyendo el nuevo test WCAG 4.1.2).

### Resultados reales verificados en `T4-fixed` (`65578cf`, Chrome Incógnito · Móvil · `http://localhost:4173`)

| Categoría Lighthouse | `T4-baseline` (`290c1df`) | `T4-fixed` (`65578cf`) | Variación |
|---|---|---|---|
| **Accesibilidad** | `94 / 100` *(fallo `button-name`)* | **`100 / 100`** | **+6 puntos (objetivo cumplido)** |
| **Rendimiento** | `100 / 100` | **`100 / 100`** | Mantenido al máximo |
| **Prácticas recomendadas** | `100 / 100` | **`100 / 100`** | Mantenido al máximo |
| **SEO** | `82 / 100` | **`91 / 100`** | +9 puntos (meta description) |

---

## 8. Posibles preguntas del profesor (y respuesta modelo)

1. **¿Por qué Lighthouse te dio 94 y no detectó `lang="en"` ni la falta de `:focus-visible`?**
   - *Respuesta:* Porque las herramientas automáticas como Lighthouse solo pueden verificar aproximadamente un 30–40 % de los criterios WCAG (por ejemplo comprueban que el atributo `lang` exista y sea válido, pero no si coincide con el idioma real del texto visible). Por eso el propio Lighthouse lista 10 comprobaciones manuales y nosotros complementamos la auditoría con verificación manual y cálculo matemático de ratios.
2. **¿Por qué ejecutas Lighthouse sobre `vite preview` en incógnito y no sobre `npm run dev`?**
   - *Respuesta:* Porque `npm run dev` incluye código de desarrollo (HMR, sourcemaps sin minificar y `<StrictMode>`), y las extensiones del navegador inyectan elementos extra en el DOM. `vite preview` sobre `npm run build` en incógnito audita fielmente el artefacto real de producción.
3. **Si el componente deslizable `IonItemSliding` ya permite inspeccionar y rechazar, ¿por qué los botones de `PackageCard` son obligatorios por accesibilidad?**
   - *Respuesta:* Por el criterio **WCAG 2.5.1 (Gestos con puntero)**: toda acción que dependa de un gesto complejo (arrastrar/deslizar) debe tener una alternativa accionable con un solo toque o mediante teclado.
4. **¿Por qué usas `::part(native):focus-visible` en vez de solo `:focus`?**
   - *Respuesta:* Primero porque `<ion-button>` encapsula su `<button>` real dentro de Shadow DOM con `outline: none`, y `::part(native)` permite estilizarlo legalmente; y segundo porque `:focus-visible` muestra el anillo solo al navegar por teclado sin dejar bordes molestos tras un toque con el dedo.
5. **¿Cuál es la diferencia entre `aria-live="polite"` y `role="alert"` (`assertive`) en tu aplicación?**
   - *Respuesta:* Usamos `aria-live="polite"` en el contador de resultados y toasts informativos para anunciar cambios sin cortar lo que está leyendo el lector de pantalla; reservamos `role="alert"` para errores críticos de carga que bloquean la lista.
6. **¿Por qué el `aria-label` del botón dice `"Marcar paquete LTK-4092-ES como inspeccionado"` y no simplemente `"Inspeccionar"`?**
   - *Respuesta:* Porque en una lista con 8 tarjetas, un usuario ciego que navega saltando de botón en botón necesita contexto único en cada control para saber exactamente qué paquete va a inspeccionar antes de pulsar `Enter`.
