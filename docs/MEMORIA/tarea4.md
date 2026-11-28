# Tarea 4 — Accesibilidad WCAG 2.1 AA, ergonomía y auditoría Lighthouse

## 1. Objetivo y criterios de rúbrica cubiertos

Auditar la aplicación compilada en producción mediante **Google Lighthouse (Accessibility)** sobre una línea base funcional real (**commit `T4-baseline`**), identificar al menos 2 incumplimientos reales de **WCAG 2.1 nivel AA**, corregirlos junto con mejoras ergonómicas para entornos de almacén (**commit `T4-fixed`**) y verificar una puntuación real de **100/100**.

- **RA4 — CE 4.a (Usabilidad):** ergonomía móvil/tablet en almacén con baja luminosidad, objetivos táctiles amplios (≥ 48 px), alternativa completa por teclado al gesto táctil y mensajes claros de estado.
- **RA4 — CE 4.b (Estándares de accesibilidad WCAG 2.1 AA):** cumplimiento formal de criterios 1.4.1, 1.4.3, 2.4.7, 2.5.1, 2.5.8, 3.1.1, 4.1.2 y 4.1.3.
- **RA4 — CE 4.c (Herramientas de auditoría):** metodología rigurosa en dos commits (`T4-baseline` → `T4-fixed`) con Lighthouse sobre build de producción (`vite preview`), ventana de incógnito y emulación móvil.

---

## 2. Protocolo exacto para ejecutar la auditoría Lighthouse (Baseline y Post-corrección)

> **Por qué sobre `vite preview` y en incógnito:**
> - En `npm run dev` (puerto `5173`) Vite inyecta código de *Hot Module Replacement* y React ejecuta `<StrictMode>` doble, lo que distorsiona las métricas. Compilar con `npm run build` y servir con `npm run preview` (puerto `4173`) evalúa el **código real de producción**.
> - El modo **incógnito** desactiva extensiones del navegador (bloqueadores de anuncios, gestores de contraseñas, lectores) que alteran el DOM y ensucian las auditorías de Lighthouse.

### Pasos exactos

1. **Asegúrate de que el servidor Express está corriendo** (`http://localhost:3001`) y pulsa **↻** si necesitas restaurar los 8 paquetes iniciales variados (4 en tránsito, 2 inspeccionados, 2 rechazados).
   - Recuerda que `server/.env` ya autoriza `http://localhost:4173` en `CORS_ORIGINS`.
2. **Compila la build de producción y sírvela con `vite preview`** en un terminal desde `logictrack_express`:
   ```powershell
   npm --prefix client run build
   npm --prefix client run preview
   ```
   Verás en consola: `Local: http://localhost:4173/`.
3. **Abre una ventana de incógnito en Google Chrome** (`Ctrl + Shift + N`) y entra en `http://localhost:4173`.
   - Comprueba que cargan los 8 paquetes reales (no una pantalla de error ni cargando).
4. **Abre DevTools (`F12`) → pestaña `Lighthouse`:**
   - **Modo:** Navegación (*Navigation*)
   - **Dispositivo:** **Móvil (*Mobile*)**
   - **Categorías:** marca al menos **Accesibilidad (*Accessibility*)** *(puedes desmarcar las demás para ir más rápido y enfocar la captura)*.
5. **Pulsa `Analizar carga de la página` (*Analyze page load*).**
6. **Captura las evidencias del estado inicial (`T4-baseline`):**
   - **Captura 1 (Antes — Resumen):** puntuación numérica real obtenida en *Accessibility* con la URL `http://localhost:4173` visible.
   - **Captura 2 (Antes — Detalle de fallos):** lista desplegada de cada auditoría fallida con los elementos afectados señalados por Lighthouse.

---

## 3. Resultados reales de la auditoría `T4-baseline` *(pendiente de medición real del alumno)*

> **Regla de honestidad técnica:** no se fabrican ni estiman puntuaciones. Esta sección y la tabla comparativa *Antes vs Después* se completarán en el commit `T4-fixed` con la puntuación y los fallos exactos reportados por Lighthouse en tu ejecución real.

- **Commit baseline:** `T4-baseline`
- **Entorno:** Chrome Incógnito · Dispositivo Móvil · `http://localhost:4173` (`vite preview`)
- **Puntuación Accessibility (antes):** *(rellenar tras ejecutar Lighthouse)*
- **Fallos detectados por Lighthouse:** *(rellenar tras ejecutar Lighthouse)*

---

## 4. Correcciones aplicadas (`T4-fixed`) y tabla WCAG 2.1 AA

> *(Se completará en Fase 4B tras recibir los resultados reales de tu auditoría `T4-baseline`, incluyendo ratios de contraste calculados para cada par de colores, correcciones WCAG 1.4.3, 4.1.2, 1.4.1, 2.4.7, 2.5.1, 2.5.8, 3.1.1, 4.1.3, navegación completa por teclado y el informe final 100/100).*
