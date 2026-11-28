import { useCallback, useState, type MouseEvent } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonPage,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToast,
  IonToolbar,
} from '@ionic/react';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  cubeOutline,
  refreshOutline,
} from 'ionicons/icons';
import { PackageCard } from '../components/PackageCard/PackageCard';
import { usePackages } from '../hooks/usePackages';
import type {
  PackageStatus,
  PackageStatusChangeEvent,
  PriorityFilter,
} from '../models/package.model';
import './Home.css';

const PRIORITY_FILTER_VALUES: readonly PriorityFilter[] = [
  'ALL',
  'CRITICAL',
  'STANDARD',
  'LOW',
];

function isPriorityFilter(value: unknown): value is PriorityFilter {
  return (
    typeof value === 'string' &&
    (PRIORITY_FILTER_VALUES as readonly string[]).includes(value)
  );
}

const STATUS_TOAST_LABEL: Record<PackageStatus, string> = {
  IN_TRANSIT: 'en tránsito',
  INSPECTED: 'inspeccionado',
  REJECTED: 'rechazado',
};

/**
 * Cierra el elemento deslizable padre tras pulsar una opción de swipe.
 */
function closeParentSliding(event: MouseEvent<HTMLIonItemOptionElement>): void {
  const sliding = event.currentTarget.closest('ion-item-sliding');
  if (sliding && 'close' in sliding && typeof sliding.close === 'function') {
    void sliding.close();
  }
}

/**
 * Componente contenedor padre (Smart Component).
 * Posee el estado a través del ViewModel usePackages y delega la presentación
 * de cada bulto al componente hijo reutilizable PackageCard.
 */
export function Home() {
  const {
    packages,
    stats,
    loading,
    error,
    actionError,
    clearActionError,
    searchTerm,
    setSearchTerm,
    priority,
    setPriority,
    hasActiveFilters,
    changeStatus,
    reset,
    reload,
  } = usePackages();

  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Referencia estable mediante useCallback para que React.memo en PackageCard evite re-renders innecesarios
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

  const handleReset = async (): Promise<void> => {
    const ok = await reset();
    if (ok) {
      setSuccessMessage('Datos iniciales restaurados correctamente.');
    }
  };

  const handleClearFilters = (): void => {
    setSearchTerm('');
    setPriority('ALL');
  };

  const liveAnnouncement = actionError ?? successMessage ?? '';

  return (
    <IonPage>
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      <IonHeader>
        <IonToolbar className="home-header-toolbar">
          <IonTitle>LogiTrack Express</IonTitle>
          <IonButtons slot="end">
            <IonButton
              className="header-reset-btn"
              aria-label="Restaurar lista inicial de paquetes"
              onClick={() => void handleReset()}
            >
              <IonIcon
                slot="icon-only"
                icon={refreshOutline}
                aria-hidden="true"
              />
            </IonButton>
          </IonButtons>
        </IonToolbar>

        {/* Selector declarativo de prioridad sincronizado con el ViewModel */}
        <IonToolbar>
          <IonSegment
            className="priority-segment"
            aria-label="Filtrar paquetes por prioridad"
            value={priority}
            onIonChange={(event) => {
              const nextValue = event.detail.value;
              if (isPriorityFilter(nextValue)) {
                setPriority(nextValue);
              }
            }}
          >
            <IonSegmentButton value="ALL">
              <IonLabel>Todos</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="CRITICAL">
              <IonLabel>Crítica</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="STANDARD">
              <IonLabel>Estándar</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="LOW">
              <IonLabel>Baja</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>

        {/* Búsqueda en tiempo real: debounce={0} porque el retardo vive en useDebouncedValue */}
        <IonToolbar>
          <IonSearchbar
            className="home-searchbar"
            value={searchTerm}
            debounce={0}
            aria-label="Buscar paquetes por código de seguimiento"
            placeholder="Buscar por código (ej. LTK-4092-ES)"
            onIonInput={(event) => setSearchTerm(event.detail.value ?? '')}
            onIonClear={() => setSearchTerm('')}
          />
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <main id="main-content">
          <h1 className="page-heading">Control de cinta transportadora</h1>

          {/* Contadores globales calculados en MongoDB mediante aggregation ($group) */}
          <section className="home-stats-grid" aria-label="Resumen de estados">
            <div className="stat-box">
              <span className="stat-value">{stats.total}</span>
              <span className="stat-label">Total</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.inTransit}</span>
              <span className="stat-label">En tránsito</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.inspected}</span>
              <span className="stat-label">Inspeccionados</span>
            </div>
            <div className="stat-box">
              <span className="stat-value">{stats.rejected}</span>
              <span className="stat-label">Rechazados</span>
            </div>
          </section>

          {/* Región viva WCAG 4.1.3 para anunciar cambios dinámicos en el conteo de resultados */}
          <div className="results-summary">
            <span role="status" aria-live="polite" aria-atomic="true">
              Mostrando <strong>{packages.length}</strong> de{' '}
              <strong>{stats.total}</strong> paquetes
            </span>
            {hasActiveFilters && (
              <IonButton
                className="clear-filters-btn"
                fill="clear"
                size="small"
                onClick={handleClearFilters}
              >
                Limpiar filtros
              </IonButton>
            )}
          </div>

          {/* Región viva WCAG 4.1.3 sincronizada con las notificaciones toast */}
          <div
            className="sr-only"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {liveAnnouncement}
          </div>

          {/* Estado de carga */}
          {loading && (
            <div className="state-panel" role="status" aria-live="polite">
              <IonSpinner name="crescent" aria-hidden="true" />
              <IonText>Cargando paquetes de la cinta transportadora...</IonText>
            </div>
          )}

          {/* Estado de error con reintento */}
          {!loading && error && (
            <div className="state-panel" role="alert">
              <IonIcon
                icon={alertCircleOutline}
                color="danger"
                className="state-panel-icon"
                aria-hidden="true"
              />
              <IonText>
                <p>{error}</p>
              </IonText>
              <IonButton onClick={reload}>Reintentar</IonButton>
            </div>
          )}

          {/* Estado vacío */}
          {!loading && !error && packages.length === 0 && (
            <div className="state-panel" role="status" aria-live="polite">
              <IonIcon
                icon={cubeOutline}
                color="medium"
                className="state-panel-icon"
                aria-hidden="true"
              />
              <IonText>
                <p>No hay paquetes que coincidan con los criterios actuales.</p>
              </IonText>
              {hasActiveFilters && (
                <IonButton fill="outline" onClick={handleClearFilters}>
                  Ver todos los paquetes
                </IonButton>
              )}
            </div>
          )}

          {/* Listado con ítems deslizables y componente hijo desacoplado PackageCard */}
          {!loading && !error && packages.length > 0 && (
            <>
              <p className="swipe-hint">
                Desliza hacia la izquierda o usa los botones accesibles de cada
                tarjeta para inspeccionar o rechazar.
              </p>
              <IonList
                className="packages-list"
                lines="none"
                aria-label="Listado de paquetes en cinta"
              >
                {packages.map((pkg) => (
                  <IonItemSliding key={pkg.id} className="package-sliding">
                    <IonItem className="package-item-wrapper">
                      <PackageCard
                        packageData={pkg}
                        onStatusChange={handleStatusChange}
                      />
                    </IonItem>

                    <IonItemOptions side="end">
                      <IonItemOption
                        color="success"
                        disabled={pkg.status === 'INSPECTED'}
                        aria-label={`Inspeccionar paquete ${pkg.trackingCode}`}
                        onClick={(event) => {
                          closeParentSliding(event);
                          handleStatusChange({
                            id: pkg.id,
                            newStatus: 'INSPECTED',
                          });
                        }}
                      >
                        <IonIcon
                          slot="start"
                          icon={checkmarkCircleOutline}
                          aria-hidden="true"
                        />
                        Inspeccionar
                      </IonItemOption>
                      <IonItemOption
                        color="danger"
                        disabled={pkg.status === 'REJECTED'}
                        aria-label={`Rechazar paquete ${pkg.trackingCode}`}
                        onClick={(event) => {
                          closeParentSliding(event);
                          handleStatusChange({
                            id: pkg.id,
                            newStatus: 'REJECTED',
                          });
                        }}
                      >
                        <IonIcon
                          slot="start"
                          icon={closeCircleOutline}
                          aria-hidden="true"
                        />
                        Rechazar
                      </IonItemOption>
                    </IonItemOptions>
                  </IonItemSliding>
                ))}
              </IonList>
            </>
          )}
        </main>

        {/* Feedback inmediato de confirmación */}
        <IonToast
          isOpen={successMessage !== null}
          message={successMessage ?? ''}
          duration={2200}
          color="success"
          position="bottom"
          onDidDismiss={() => setSuccessMessage(null)}
        />

        {/* Feedback inmediato en caso de rollback optimista */}
        <IonToast
          isOpen={actionError !== null}
          message={actionError ?? ''}
          duration={4000}
          color="danger"
          position="bottom"
          onDidDismiss={clearActionError}
        />
      </IonContent>
    </IonPage>
  );
}
