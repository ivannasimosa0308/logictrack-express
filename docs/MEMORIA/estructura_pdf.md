# Estructura Sugerida para la Memoria PDF (`DI_P1_ApellidoNombre.pdf`)

Guion práctico listo para trasladar el material de `docs/MEMORIA/` y tus capturas reales a Word, Google Docs o Markdown→PDF. **Extensión orientativa total: 18–24 páginas** (denso en evidencias y justificaciones, cero relleno).

---

## Esquema sección por sección

| Sección | Páginas est. | Contenido exacto a incluir | Fuente en `docs/MEMORIA/` y capturas |
|---|---|---|---|
| **Portada** | 1 | Título (*Actividad Evaluable P1 — LogiTrack Express*), módulo *Desarrollo de Interfaces (0488)*, 2º CFGS DAM, nombre y apellidos, fecha, enlace al repositorio GitHub (`main` / `develop`). | Datos propios |
| **Índice** | 1 | Tabla de contenidos automática + mini tabla resumen de cobertura de la rúbrica (RA1–RA4 + IA). | `00_indice_y_rubrica.md` |
| **1. Introducción, contexto y adaptación Angular → React** | 1,5 | Problema operativo de *LogiTrack Express* (baja luminosidad, rapidez en cinta, accesibilidad AA), stack elegido (React 18 + Ionic React v8 + TS `strict` + Express + MongoDB Atlas) y **justificación honesta** de la equivalencia Angular → React. | Tabla de equivalencias + `arquitectura.md` §1 |
| **2. Tarea 1 — Andamiaje, arquitectura en capas, modelo y MongoDB Atlas (RA1)** | 3–4 | Arquitectura MVVM (diagrama Mermaid de capas), flags de `tsconfig.json` + ESLint sin `any`, interfaz `WarehousePackage` vs `DTO`, esquema Mongoose + índices + `$group` + escape de regex + actualización optimista/rollback. | `tarea1.md`, `arquitectura.md` §1–3. **Capturas:** `tsc`/`eslint` limpios, `seed` + `explain` (`EXPRESS_IXSCAN`/`IXSCAN`), JSON `/stats` y vista verificación Fase 1. |
| **3. Tarea 2 — Vista declarativa, control de flujo y data binding (RA2)** | 2,5–3 | Estructura `IonHeader`/`IonSegment`/`IonSearchbar` (`debounce={0}`), 4 estados mutuamente excluyentes, `key={pkg.id}`, `IonItemSliding`, estilos dinámicos (no solo color) y `IonToast`. | `tarea2.md`. **Capturas:** vista completa + consola 0 warnings, filtro `Crítica` + `4092` en Red, estado vacío `9999`, deslizamiento + Inspector (`<ion-item-sliding>` + `pkg-card--inspected`), y **rollback optimista en Offline**. |
| **4. Tarea 3 — Componente reutilizable `PackageCard` y tests de contrato (RA3)** | 3–4 | Contrato estricto de props (`packageData`, `onStatusChange`), desacoplamiento total, *lifting state up*, `React.memo` + `useCallback`, **diagrama Mermaid Padre–Hijo + traza paso a paso**, y pruebas unitarias con Vitest + `Object.freeze`. | `tarea3.md`, `arquitectura.md` §4. **Capturas:** `npm test` (tests en verde), cabecera de imports de `PackageCard.tsx`, botones en acción + Consola a 0 warnings. |
| **5. Tarea 4 — Accesibilidad WCAG 2.1 AA, ergonomía y Lighthouse (RA4)** | 3–4 | Metodología en dos commits (`T4-baseline` → `T4-fixed`) sobre `vite preview` incógnito móvil, análisis real de **`94/100` → `100/100`**, tabla formal (*Problema · WCAG · Impacto · Solución*), tabla de **14 ratios de contraste calculados**, `::part(native):focus-visible`, objetivos ≥ 48 px y navegación por teclado (WCAG 2.5.1). | `tarea4.md`. **Capturas:** Lighthouse `94/100` + fallo `button-name` desplegado, Lighthouse **`100/100`** (`T4-fixed`), *(opcional: foco amarillo con `Tab`)*. |
| **6. Tarea 5 — Uso crítico de IA y refactorización reactiva (Transversal)** | 2,5–3 | **Prompt exacto** + **respuesta textual literal de tu IA real** (obligatorio), tu análisis crítico propio (fugas de memoria, *race conditions*, `any`, estado derivado duplicado), `diff` frente a nuestra solución (`useDebouncedValue` + `AbortController` + `isActive` + `useMemo`) y separación de `/stats`. | `tarea5.md` + tu interacción real con IA. **Capturas:** prompt + respuesta literal de tu IA, petición `(cancelada)` en Red, y `npm test` (9/9 tests). |
| **7. Conclusiones y líneas de mejora futuras** | 1 | Valoración de lo aprendido (arquitectura en capas, concurrencia, accesibilidad real) + **hoja de ruta de mejoras profesionales**: escáner QR/código de barras (cámara Capacitor o lector Bluetooth conectado a `searchTerm`), motivo y foto obligatoria en rechazos + historial `statusHistory[]` y autenticación JWT de operario, sincronización multi-operario vía WebSockets/SSE con bloqueo optimista, modo offline real PWA + IndexedDB y feedback háptico/sonoro. | Propio + lista de mejoras acordadas |
| **Anexo A — Matriz de rúbrica, decisiones e historial Git** | 1,5 | Tabla compacta de `00_indice_y_rubrica.md`, resumen de `decisiones.md` y captura de `git log --oneline --graph` mostrando la evolución por fases (`t1` → `t2` → `t3` → `T4-baseline` → `T4-fixed` → `t5` → merge `develop` → `main`). | `00_indice_y_rubrica.md`, `decisiones.md`, salida de `git log` |

---

## Consejos finales de presentación para un 9–10

1. **Pasa los textos a tus propias palabras:** usa `docs/MEMORIA/` como guion técnico y redáctalo en tu estilo natural (especialmente el análisis crítico de Tarea 5 sobre la respuesta real que te dé tu IA).
2. **Solo código relevante:** nunca pegues archivos completos de 300 líneas; inserta únicamente los bloques de 10–25 líneas comentados que demuestran cada criterio y referencia la ruta del archivo en tu repositorio.
3. **Capturas legibles:** recorta bordes sobrantes para que la Consola, la pestaña Red, el Inspector y los números de Lighthouse se lean sin hacer zoom extremo.
4. **Revisa la terminología con `glosario.md`:** asegurarte de emplear con precisión términos como `AbortController`, `React.memo + useCallback`, `Object.freeze`, `EXPRESS_IXSCAN`, `::part(native):focus-visible` y *rollback* selectivo refuerza el rigor técnico de la memoria.
