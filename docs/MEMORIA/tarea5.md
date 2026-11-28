# Tarea 5 — Uso crítico de IA y refactorización reactiva segura

## 1. Objetivo y criterios de rúbrica cubiertos

Demostrar **pensamiento crítico frente al código generado por IA** implementando el filtrado reactivo de paquetes por `trackingCode` con equivalentes en React de `debounceTime`, `distinctUntilChanged` y `switchMap`: detectar errores reales de **fugas de memoria (*memory leaks*)**, **condiciones de carrera (*race conditions*)**, pérdida de tipado (`any`) y alternativas innecesariamente complejas, para refactorizar hacia la solución limpia y segura del proyecto ([`useDebouncedValue.ts`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/hooks/useDebouncedValue.ts) + [`usePackages.ts`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/hooks/usePackages.ts)).

- **Transversal — Uso crítico de IA (15 % de la nota):** identificar con precisión problemas de concurrencia, memoria y tipado en una respuesta real de IA, refactorizar justificadamente y comparar con estado derivado memoizado (`useMemo` ≙ `computed()`).

> [!IMPORTANT]
> **INSTRUCCIÓN OBLIGATORIA ANTES DE ENTREGAR TU PDF:**
> El profesor exige **"prompt exacto y respuesta textual"** de una IA real.
> **DEBES copiar el prompt del apartado §2, enviárselo tú misma a una IA real (ChatGPT, Claude, Gemini, etc.) y pegar su respuesta textual literal en tu memoria PDF.**
> El código defectuoso del apartado §3 está marcado explícitamente como **EJEMPLO ILUSTRATIVO DE APOYO** para que sepas exactamente qué fallos buscar cuando analices la respuesta real que te devuelva tu IA. **Nunca lo presentes como respuesta real.**

---

## 2. Prompt exacto para enviar a tu IA real

Copia y pega este prompt **literalmente** en la IA que elijas (captura también el prompt + respuesta completa para tu PDF):

```text
Estoy desarrollando una aplicación de logística ("LogiTrack Express") en React 18 con TypeScript.
Necesito implementar un buscador en tiempo real por código de seguimiento (trackingCode) que filtre paquetes llamando a mi endpoint REST GET /api/packages?search=<texto>&priority=<prioridad>.

Quiero un filtrado reactivo que cumpla los equivalentes de RxJS en React:
1. debounceTime(300): esperar 300 ms tras dejar de escribir antes de llamar a la API.
2. distinctUntilChanged(): no repetir peticiones si el término efectivo no cambia (por ejemplo, si el usuario solo añade espacios).
3. switchMap(): cancelar la petición HTTP anterior si el usuario escribe algo nuevo antes de que termine.

Dame el código completo del hook o componente en React + TypeScript para integrarlo en mi pantalla principal.
```

---

## 3. EJEMPLO ILUSTRATIVO DE APOYO (patrones defectuosos típicos de una IA)

> [!WARNING]
> **ETIQUETA EXPLÍCITA: EJEMPLO ILUSTRATIVO (NO ES UNA RESPUESTA REAL DE IA).**
> Este fragmento sintetiza los errores más frecuentes que suelen aparecer en respuestas rápidas generadas por IA, para que los uses como referencia al auditar la respuesta real que obtengas.

```tsx
// EJEMPLO ILUSTRATIVO CON DEFECTOS TÍPICOS (NO USAR EN PRODUCCIÓN)
import { useEffect, useState } from 'react';

export function usePackageSearchBad(search: string, priority: string) {
  const [packages, setPackages] = useState<any[]>([]);           // ❌ Defecto 1: uso de any
  const [filteredCount, setFilteredCount] = useState(0);         // ❌ Defecto 2: estado derivado duplicado
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    // ❌ Defecto 3: temporizador sin clearTimeout -> memory leak y múltiples peticiones disparadas
    setTimeout(async () => {
      // ❌ Defecto 4: fetch sin AbortController -> race condition (respuestas desordenadas)
      // ❌ Defecto 5: sin normalizar .trim() -> espacios finales relanzan fetch
      const res = await fetch(
        `http://localhost:3001/api/packages?search=${search}&priority=${priority}`
      );
      const data: any = await res.json();                        // ❌ Defecto 1b: any + timestamp queda string
      // ❌ Defecto 6: setState sin comprobar si el componente sigue montado
      setPackages(data);
      setFilteredCount(data.length);
      setLoading(false);
    }, 300);
    // ❌ Defecto 7: falta función de cleanup en useEffect
  }, [search]);                                                  // ❌ Defecto 8: falta `priority` en dependencias
}
```

---

## 4. Guía de análisis crítico (checklist para auditar la respuesta REAL de tu IA)

Cuando obtengas la respuesta literal de tu IA, revísala punto por punto con esta tabla y redacta tus conclusiones con tus propias palabras:

| Qué comprobar en la respuesta de tu IA | Qué riesgo técnico provoca si falla | Pregunta clave para tu análisis |
|---|---|---|
| **1. Fugas de memoria (*memory leaks*)** | Temporizadores `setTimeout`, listeners o suscripciones que nunca se limpian al desmontar el componente siguen ocupando memoria y ejecutando callbacks huérfanos. | ¿Devuelve el `useEffect` una función `return () => { clearTimeout(...); controller.abort(); }`? |
| **2. Condiciones de carrera (*race conditions*)** | Si escribes `"4"` (tarda 800 ms) y luego `"4092"` (tarda 80 ms), la respuesta vieja de `"4"` llega *después* y **sobrescribe** el resultado correcto de `"4092"` en pantalla. | ¿Pasa `signal: controller.signal` a `fetch` y llama a `controller.abort()` en el *cleanup* (o ignora `AbortError`)? |
| **3. `setState` tras desmontaje / efecto obsoleto** | Si la promesa resuelve justo cuando el componente se desmontó o cambió el filtro, actualiza estado de una ejecución vieja. | ¿Comprueba una bandera `isActive` o `controller.signal.aborted` antes de hacer `setPackages` / `setLoading`? |
| **4. Tipado débil (`any` o `as`) y fechas** | `any[]` anula `"strict": true`; además `response.json()` deja `timestamp` como `string`, rompiendo `.format(pkg.timestamp)`. | ¿Usa `WarehousePackageDTO` e hidrata `timestamp` a `new Date(...)` sin ningún `any`? |
| **5. Duplicación de estado derivado** | Guardar `filteredCount` o `hasActiveFilters` en `useState` sincronizado con otro `useEffect` provoca renders extra y riesgo de desincronización. | ¿Calcula valores derivados con `useMemo` o expresiones puras en vez de duplicarlos en `useState`? |
| **6. Dependencias de `useEffect` y `distinctUntilChanged`** | Omitir `priority` en dependencias deja datos obsoletos; no aplicar `.trim()` antes del debounce lanza peticiones repetidas al pulsar espacio. | ¿Están todas las dependencias completas y normalizadas antes de disparar la red? |
| **7. Sobreingeniería (instalar RxJS en React)** | Si la IA propone instalar `rxjs` + `BehaviorSubject` en una app React sencilla, añade complejidad y peso innecesarios cuando hooks nativos + `AbortController` resuelven exactamente lo mismo. | ¿Es la solución más simple, mantenible y explicable? |

---

## 5. Nuestra refactorización final y `diff` técnico

### 5.1 Código real del proyecto

1. **Debounce reutilizable con limpieza de temporizador ([`useDebouncedValue.ts`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/hooks/useDebouncedValue.ts)):**

```ts
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
```

2. **Normalización + cancelación con `AbortController` + guardia `isActive` + estado derivado con `useMemo` ([`usePackages.ts`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/hooks/usePackages.ts)):**

```ts
const normalizedSearch = searchTerm.trim();
const debouncedSearch = useDebouncedValue(normalizedSearch, 300);

useEffect(() => {
  const controller = new AbortController();
  let isActive = true;

  async function loadPackages(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const fetchedPackages = await fetchPackages({
        search: debouncedSearch,
        priority,
        signal: controller.signal,
      });
      if (!isActive) return;
      setPackages(fetchedPackages);
    } catch (err: unknown) {
      if (!isActive || isAbortError(err)) return;
      setError(getErrorMessage(err, 'No se pudo conectar con el servidor...'));
    } finally {
      if (isActive) setLoading(false);
    }
  }

  void loadPackages();

  return () => {
    isActive = false;
    controller.abort();
  };
}, [debouncedSearch, priority, reloadTick]);

// Estado derivado memoizado (equivalente a computed() en Angular Signals)
const hasActiveFilters = useMemo(
  () => normalizedSearch.length > 0 || priority !== 'ALL',
  [normalizedSearch, priority],
);
```

### 5.2 `diff` frente al ejemplo defectuoso

```diff
- const [packages, setPackages] = useState<any[]>([]);
- const [filteredCount, setFilteredCount] = useState(0);
+ const [packages, setPackages] = useState<WarehousePackage[]>([]);
+ const normalizedSearch = searchTerm.trim();
+ const debouncedSearch = useDebouncedValue(normalizedSearch, 300);
+ const hasActiveFilters = useMemo(
+   () => normalizedSearch.length > 0 || priority !== 'ALL',
+   [normalizedSearch, priority],
+ );

  useEffect(() => {
-   setLoading(true);
-   setTimeout(async () => {
-     const res = await fetch(`.../packages?search=${search}&priority=${priority}`);
-     const data: any = await res.json();
-     setPackages(data);
-     setFilteredCount(data.length);
-     setLoading(false);
-   }, 300);
- }, [search]);
+   const controller = new AbortController();
+   let isActive = true;
+   async function loadPackages(): Promise<void> {
+     setLoading(true);
+     setError(null);
+     try {
+       const fetchedPackages = await fetchPackages({
+         search: debouncedSearch,
+         priority,
+         signal: controller.signal,
+       });
+       if (!isActive) return;
+       setPackages(fetchedPackages);
+     } catch (err: unknown) {
+       if (!isActive || isAbortError(err)) return;
+       setError(getErrorMessage(err, 'No se pudo conectar con el servidor...'));
+     } finally {
+       if (isActive) setLoading(false);
+     }
+   }
+   void loadPackages();
+   return () => {
+     isActive = false;
+     controller.abort();
+   };
+ }, [debouncedSearch, priority, reloadTick]);
```

### 5.3 Paralelismo con Signals / `computed()` del enunciado

El enunciado original pide valorar si para estado derivado o filtrado síncrono es más limpio usar **Signals + `computed()`** que cadenas complejas de RxJS. En React existe exactamente el mismo principio arquitectónico:
- **Nunca guardar en `useState` lo que se puede derivar de otro estado:** en lugar de crear `const [hasActiveFilters, setHasActiveFilters] = useState(false)` y sincronizarlo con un `useEffect`, lo calculamos de forma declarativa con **`useMemo`** (`hasActiveFilters`), igual que `computed()` en Angular Signals.
- Reservamos los efectos (`useEffect` + `AbortController`) exclusivamente para **efectos secundarios reales** (sincronización con red/servidor Express y temporizadores).
- Además, separar la carga de `/stats` en su propio `useEffect([reloadTick])` evita repetir peticiones innecesarias de estadísticas cada vez que el operario escribe una letra en el buscador.

---

## 6. Equivalencia con Angular / RxJS (enunciado original)

| Operador RxJS / Angular | Equivalente en nuestro proyecto React | Qué garantiza |
|---|---|---|
| `debounceTime(300)` | `useDebouncedValue(normalizedSearch, 300)` | Agrupa pulsaciones rápidas en una sola petición tras 300 ms de pausa (probado con `vi.useFakeTimers()` en `useDebouncedValue.test.ts`). |
| `distinctUntilChanged()` | `searchTerm.trim()` + comparación `Object.is` de `useState` y dependencias de `useEffect` | Escribir espacios al final o volver al mismo texto antes de 300 ms no dispara una nueva petición HTTP. |
| `switchMap(term => http.get(...))` | `AbortController` + `controller.abort()` en el *cleanup* de `useEffect` | Cancela la petición HTTP en vuelo anterior; elimina *race conditions* de respuestas desordenadas. |
| `takeUntilDestroyed()` | Función de limpieza (`return () => { isActive = false; controller.abort(); }`) + `clearTimeout` | Libera temporizadores y cancela red al desmontar el componente; cero *memory leaks*. |
| `computed(() => ...)` (Signals) | `useMemo(() => ..., [deps])` | Estado derivado puro sin `useState` redundante ni riesgo de desincronización. |

---

## 7. Evidencias a capturar para tu PDF (Tarea 5)

1. **Captura 1 — Interacción real con tu IA:** captura del prompt exacto (§2) y la respuesta textual íntegra que te devolvió la IA real.
2. **Captura 2 — DevTools Red demostrando cancelación real (`AbortController`):**
   - Pon DevTools → **Red** en **3G lento** (*Slow 3G*) para ver el efecto con claridad.
   - Escribe `4`, espera medio segundo y escribe `092` (`4092`): verás la petición vieja de `search=4` marcada como **`(cancelada)`** (equivalente real de `switchMap`) y solo la de `search=4092` completando con **`200`**. Luego vuelve a **Sin limitaciones**.
3. **Captura 3 — Terminal con tests de `useDebouncedValue.test.ts` + `PackageCard.test.tsx`:**
   - Ejecuta `npm --prefix client test` y captura los **9 tests en verde** (7 de `PackageCard` + 2 de `useDebouncedValue` verificando el retardo de 300 ms y el `clearTimeout` al desmontar).

---

## 8. Posibles preguntas del profesor (y respuesta modelo)

1. **¿Qué es exactamente una *race condition* en un buscador y cómo la evita tu código?**
   - *Respuesta:* Ocurre cuando dos peticiones HTTP se cruzan y la más antigua tarda más en llegar que la más reciente, sobrescribiendo la pantalla con datos viejos. Lo evitamos creando un `AbortController` en cada ejecución de `useEffect` y llamando a `controller.abort()` en la función de *cleanup* en cuanto cambia `debouncedSearch` o `priority`.
2. **¿Por qué necesitas tanto `controller.abort()` como la bandera `let isActive = true`?**
   - *Respuesta:* `controller.abort()` cancela la descarga HTTP y libera el socket de red; `isActive` añade una segunda barrera por si la promesa ya se había resuelto justo en el microtask previo al desmontaje, impidiendo cualquier `setState` obsoleto.
3. **Si `controller.abort()` lanza un error (`AbortError`), ¿por qué no aparece una pantalla de error roja al escribir rápido?**
   - *Respuesta:* Porque en el bloque `catch` comprobamos `if (!isActive || isAbortError(err)) return;`, distinguiendo una cancelación intencionada por nueva búsqueda de un error real de red o del servidor.
4. **¿Cómo cumple tu solución el equivalente a `distinctUntilChanged()`?**
   - *Respuesta:* Aplicando `searchTerm.trim()` antes de `useDebouncedValue` y confiando en la comparación por igualdad (`Object.is`) que hace React en el `setState` y en el array de dependencias `[debouncedSearch, priority, reloadTick]` de `useEffect`: si el valor normalizado no cambia, el efecto no vuelve a ejecutarse.
5. **¿Por qué no instalaste la librería `rxjs` en React si el enunciado mencionaba `debounceTime` y `switchMap`?**
   - *Respuesta:* Porque en React los hooks nativos (`useEffect` con *cleanup* + `useDebouncedValue`) junto con el estándar web `AbortController` replican exactamente la misma semántica con ~30 líneas de código, cero dependencias externas y sin mezclar dos modelos de reactividad distintos.
6. **¿Qué ventaja tiene haber separado la petición de `/stats` de la de `/packages` en `usePackages.ts`?**
   - *Respuesta:* Los contadores globales (`$group`) no dependen del texto de búsqueda ni de la prioridad seleccionada. Separarlos en su propio `useEffect([reloadTick])` reduce a la mitad las peticiones HTTP mientras el operario teclea en el buscador.
