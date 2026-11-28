# Tarea 3 — Componente reutilizable desacoplado (`PackageCard`) y tests de contrato

## 1. Objetivo y criterios de rúbrica cubiertos

Crear el componente hijo autónomo [`PackageCard.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/components/PackageCard/PackageCard.tsx) totalmente desacoplado de servicios HTTP, hooks globales o contextos, capaz de renderizar cualquier `WarehousePackage` recibido por props y emitir el evento controlado `onStatusChange({ id, newStatus })` hacia el padre [`Home.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/pages/Home.tsx). Demostrar de forma objetiva su desacoplamiento mediante pruebas unitarias en [`PackageCard.test.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/components/PackageCard/PackageCard.test.tsx).

- **RA3 — CE 3.b (Propiedades y métodos del componente):** interfaz `PackageCardProps` estrictamente tipada (únicamente `packageData` y `onStatusChange`), sin copia de estado local (*lifting state up*) y optimizado con `React.memo`.
- **RA3 — CE 3.c (Eventos y comunicación hijo→padre):** emisión controlada mediante `emitStatusChange`, botones deshabilitados en el estado actual, guarda defensiva contra eventos redundantes y handler estable con `useCallback` en el padre.

> **Importancia en la rúbrica:** RA3 representa el **25 %** de la nota (el mayor peso individual del proyecto).

---

## 2. Qué se ha hecho (paso a paso)

1. **Creación del componente presentacional [`PackageCard.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/components/PackageCard/PackageCard.tsx) y [`PackageCard.css`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/components/PackageCard/PackageCard.css):**
   - **Cero dependencias externas de negocio:** revisando sus `import`, solo importa `memo` de React, componentes visuales de `@ionic/react`, iconos de `ionicons/icons` y tipos puros de `package.model.ts`. **No importa** `package.api.ts`, **ni** `usePackages`, **ni** `fetch`, **ni** ningún Context.
   - **Dos botones de acción:** `IonButton` verde con icono `checkmarkCircleOutline` (para `INSPECTED`) y `IonButton` rojo con icono `closeCircleOutline` (para `REJECTED`).
   - **Prevención de eventos redundantes:** cada botón se deshabilita (`disabled`) cuando `packageData.status` ya coincide con ese estado, y `emitStatusChange` comprueba además `if (packageData.status === newStatus) return;`.
   - **Optimización `React.memo`:** envuelto en `memo(PackageCardComponent)` con `displayName = 'PackageCard'`.
2. **Integración Padre–Hijo en [`Home.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/pages/Home.tsx):**
   - `Home` mantiene el rol de contenedor (*Smart Component*): controla `IonList` + `IonItemSliding` y renderiza `<PackageCard packageData={pkg} onStatusChange={handleStatusChange} />` dentro de cada `IonItem`.
   - `handleStatusChange` está envuelto en `useCallback(..., [changeStatus])` y `changeStatus` en `usePackages` devuelve el paquete actualizado (`Promise<WarehousePackage | null>`) usando `useCallback(..., [])`, de modo que la referencia del callback **nunca cambia** entre renders.
3. **Batería de tests unitarios de contrato (`Vitest` + `React Testing Library`):**
   - [`PackageCard.test.tsx`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/client/src/components/PackageCard/PackageCard.test.tsx) ejecuta **6 tests** que renderizan `<PackageCard />` completamente aislado (sin servidor, sin BD, sin Context Providers, sin mocks de red) verificando renderizado, emisión de `{ id, newStatus }`, deshabilitado por estado actual e inmutabilidad (`Object.freeze`).

---

## 3. Decisiones técnicas y justificación

| Decisión | Alternativas consideradas | Criterio elegido |
|---|---|---|
| **Contrato minimalista: solo `packageData` y `onStatusChange`** | Pasar además `stats`, `loading`, o llamar a `usePackages()` dentro del hijo | Garantizar desacoplamiento total y reutilización real en cualquier pantalla o test (CE 3.b, CE 3.c). |
| **No guardar `packageData` en `useState` dentro del hijo** | Copiar `const [status, setStatus] = useState(packageData.status)` en `PackageCard` | *Lifting state up*: una sola fuente de verdad en el padre; evita desincronizaciones tras un rollback optimista o un reset. |
| **Envolver el hijo en `React.memo` + estabilizar `handleStatusChange` con `useCallback`** | Re-renderizar las 8 tarjetas cada vez que cambia 1 paquete | Equivalente exacto a `ChangeDetectionStrategy.OnPush`: solo se re-renderiza la tarjeta cuyo `packageData` cambió de referencia. |
| **Devolver `Promise<WarehousePackage | null>` desde `changeStatus`** | Leer `packages` dentro de `handleStatusChange` en `Home` | Evitar incluir `packages` en el array de dependencias de `useCallback` (lo cual recrearía la función en cada cambio y anularía `React.memo`). |
| **Guarda defensiva en `emitStatusChange` además del atributo `disabled`** | Confiar únicamente en `disabled` del botón | Evita emitir eventos redundantes incluso si se dispara el clic programáticamente o en entornos de test `jsdom`. |
| **Tests de contrato con Vitest + React Testing Library + `Object.freeze`** | Probar solo manualmente en navegador | Evidencia objetiva e irrebatible de desacoplamiento y de no mutación de props (RA3). |

---

## 4. Código relevante explicado

### 4.1 Contrato de props y emisión controlada (`PackageCard.tsx`)

```tsx
export interface PackageCardProps {
  packageData: WarehousePackage;
  onStatusChange: (event: PackageStatusChangeEvent) => void;
}

function PackageCardComponent({
  packageData,
  onStatusChange,
}: PackageCardProps) {
  const isInspected = packageData.status === 'INSPECTED';
  const isRejected = packageData.status === 'REJECTED';

  const emitStatusChange = (newStatus: PackageStatus): void => {
    if (packageData.status === newStatus) {
      return;
    }
    onStatusChange({
      id: packageData.id,
      newStatus,
    });
  };
  ...
}

export const PackageCard = memo(PackageCardComponent);
PackageCard.displayName = 'PackageCard';
```

- **Flujo unidireccional:** los datos bajan por `packageData` (solo lectura) y las intenciones de cambio suben invocando `onStatusChange({ id, newStatus })`.
- **Por qué `displayName`:** al envolver una función en `memo(...)`, fijar `PackageCard.displayName = 'PackageCard'` hace que en React DevTools aparezca claramente el nombre del componente.

### 4.2 Conexión estable en el padre (`Home.tsx`)

```tsx
const handleStatusChange = useCallback(
  (event: PackageStatusChangeEvent): void => {
    void changeStatus(event.id, event.newStatus).then((updated) => {
      if (updated) {
        setSuccessMessage(
          `Paquete ${updated.trackingCode} marcado como ${STATUS_TOAST_LABEL[updated.status]}.`,
        );
      }
    });
  },
  [changeStatus],
);
```

- Al actualizar 1 paquete en `usePackages`, `prev.map(...)` crea un objeto nuevo **solo para ese `id`** y conserva intactas las referencias de los otros 7 paquetes. Como `handleStatusChange` tampoco cambia de referencia, `React.memo` realiza una comparación superficial (`Object.is`) de `packageData` y `onStatusChange` y **omite el re-render de las 7 tarjetas sin cambios**.

### 4.3 Prueba objetiva de desacoplamiento e inmutabilidad (`PackageCard.test.tsx`)

```tsx
it('no muta el objeto packageData recibido por props (flujo unidireccional)', () => {
  const frozenPkg = Object.freeze(createSamplePackage({ status: 'IN_TRANSIT' }));
  const onStatusChange = vi.fn();

  render(
    <PackageCard packageData={frozenPkg} onStatusChange={onStatusChange} />,
  );

  fireEvent.click(screen.getByTestId('inspect-button'));

  expect(frozenPkg.status).toBe('IN_TRANSIT');
  expect(onStatusChange).toHaveBeenCalledWith({
    id: frozenPkg.id,
    newStatus: 'INSPECTED',
  });
});
```

- Renderizar `<PackageCard />` sin ningún Provider ni servidor arrancado y con `Object.freeze(...)` demuestra mecánicamente dos requisitos de la rúbrica:
  1. Cero acoplamiento a servicios globales.
  2. El hijo nunca muta sus props (si intentara hacer `packageData.status = ...`, JavaScript lanzaría `TypeError` en modo estricto).

---

## 5. Cómo funciona por dentro

El diagrama Mermaid completo del flujo **clic en botón del hijo → callback → padre → hook → API → MongoDB → estado → nuevo render selectivo del hijo** y su traza detallada paso a paso están documentados en [`docs/MEMORIA/arquitectura.md`](file:///c:/Users/ivann/Documents/FP/desarrolloInterfaces/actividades_evaluables/logictrack_express/docs/MEMORIA/arquitectura.md#L78-L132).

Resumen de principios aplicados:
- **Smart vs Dumb Components:** `Home` sabe *de dónde vienen* los datos y *cómo persistirlos*; `PackageCard` solo sabe *cómo pintar un paquete* y *avisar de qué botón se ha pulsado*.
- **Lifting state up:** el estado vive en el ancestro común (`Home` vía `usePackages`), porque tanto los contadores superiores (`/stats`), como las opciones de deslizamiento (`IonItemOptions`), como la tarjeta (`PackageCard`) necesitan ver exactamente la misma verdad en todo momento.

---

## 6. Equivalencia con Angular (enunciado original)

| Concepto Angular | Equivalente React en `PackageCard` | Justificación |
|---|---|---|
| `@Input({ required: true }) packageData` / `input.required<WarehousePackage>()` | Prop obligatoria tipada `packageData: WarehousePackage` | Flujo de datos descendente verificado en tiempo de compilación por TS estricto. |
| `@Output() statusChange = new EventEmitter<...>()` / `output<...>()` | Callback prop `onStatusChange: (e: PackageStatusChangeEvent) => void` | Flujo ascendente explícito sin acoplamiento al padre. |
| `ChangeDetectionStrategy.OnPush` | `React.memo(PackageCardComponent)` + `useCallback` en el padre | Solo re-renderiza el hijo cuando cambia la referencia de sus props de entrada. |
| `TestBed` con componente aislado | `Vitest` + `@testing-library/react` (`render(<PackageCard ... />)`) | Prueba el contrato público del componente sin levantar servicios ni backend. |

---

## 7. Evidencias a capturar al finalizar Fase 3

1. **Terminal — Tests unitarios pasando (`PackageCard.test.tsx`):**
   - Ejecutar `npm --prefix client test` y capturar los **6 tests en verde** (prueba objetiva de desacoplamiento).
2. **Terminal — TypeScript estricto y ESLint limpios:**
   - Ejecutar `npm --prefix client run typecheck` y `npm --prefix client run lint`.
3. **Código — Cabecera de `PackageCard.tsx`:**
   - Captura de los `import` de `PackageCard.tsx` mostrando que no importa `package.api.ts`, `usePackages` ni ningún contexto.
4. **Navegador con DevTools (Consola + Inspector visibles):**
   - Abrir `http://localhost:5173`, comprobar que cada tarjeta muestra los dos botones de icono (`checkmark-circle-outline` verde y `close-circle-outline` rojo), que el botón del estado actual aparece deshabilitado, que pulsar el botón habilitado actualiza al instante tanto la tarjeta como los contadores superiores, y que la **Consola sigue a 0 warnings**.

---

## 8. Posibles preguntas del profesor (y respuesta modelo)

1. **¿Por qué `PackageCard` no llama directamente a `updatePackageStatus()` de la API al pulsar el botón?**
   - *Respuesta:* Porque entonces quedaría acoplado a nuestra API concreta y a la lógica optimista de `Home`. Al emitir solo `onStatusChange({ id, newStatus })`, podemos reutilizar `PackageCard` en una pantalla de historial, en un modo solo-lectura o en tests unitarios con `vi.fn()` sin tocar una línea del componente.
2. **¿Qué ocurriría si olvidaras `useCallback` en `handleStatusChange` dentro de `Home.tsx`?**
   - *Respuesta:* En cada render de `Home` se crearía una función nueva con distinta dirección de memoria. Al pasarla como prop `onStatusChange`, la comparación superficial de `React.memo` vería una prop distinta y volvería a renderizar todas las tarjetas de la lista, anulando el beneficio de `React.memo`.
3. **¿Por qué no guardas una copia del estado en `useState` dentro de `PackageCard` para actualizar el color al instante?**
   - *Respuesta:* Porque duplicaría la fuente de verdad. Si `usePackages` hace un *rollback* porque falló la red o el usuario pulsa *Reset*, el estado interno del hijo quedaría desincronizado respecto al padre y a los contadores globales. La actualización optimista ya ocurre en el padre de forma inmediata y baja por props.
4. **¿Cómo demuestras que el componente hijo nunca muta los datos del padre?**
   - *Respuesta:* Primero porque el código nunca asigna propiedades de `packageData`, y segundo porque en `PackageCard.test.tsx` congelamos el objeto con `Object.freeze(pkg)` antes de renderizar y pulsar los botones; cualquier mutación accidental lanzaría un `TypeError` y fallaría el test.
5. **¿Por qué dejaste `IonItemSliding` en `Home.tsx` y no dentro de `PackageCard.tsx`?**
   - *Respuesta:* Porque `IonItemSliding` obliga a vivir dentro de un `<IonList>` de Ionic. Manteniéndolo en `Home`, `PackageCard` sigue siendo una tarjeta independiente reutilizable en grids, modales o listas normales, y además sus botones sirven como alternativa accesible por teclado al gesto táctil de deslizar (WCAG 2.5.1).
6. **¿Por qué los botones de `PackageCard` comprueban `packageData.status === newStatus` si ya tienen el atributo `disabled`?**
   - *Respuesta:* Como programación defensiva: garantiza el contrato de no emitir eventos redundantes aunque alguien dispare un clic sintético o un test interactúe con el Web Component `<ion-button>` en `jsdom`.
