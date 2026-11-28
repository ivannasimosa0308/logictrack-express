import { useState, type MouseEvent } from 'react';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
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
  IonLabel,
} from '@ionic/react';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  cubeOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';
import { usePackages } from '../hooks/usePackages';
import type {
  PackagePriority,
  PackageStatus,
  PriorityFilter,
  WarehousePackage,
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

const PRIORITY_META: Record<
  PackagePriority,
  { label: string; color: 'danger' | 'warning' | 'medium' }
> = {
  CRITICAL: { label: 'Crítica', color: 'danger' },
  STANDARD: { label: 'Estándar', color: 'warning' },
  LOW: { label: 'Baja', color: 'medium' },
};

const STATUS_META: Record<
  PackageStatus,
  {
    label: string;
    color: 'primary' | 'success' | 'danger';
    icon: string;
    cssClass: string;
  }
> = {
  IN_TRANSIT: {
    label: 'En tránsito',
    color: 'primary',
    icon: timeOutline,
    cssClass: 'package-item--in-transit',
  },
  INSPECTED: {
    label: 'Inspeccionado',
    color: 'success',
    icon: checkmarkCircleOutline,
    cssClass: 'package-item--inspected',
  },
  REJECTED: {
    label: 'Rechazado',
    color: 'danger',
    icon: closeCircleOutline,
    cssClass: 'package-item--rejected',
  },
};

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Cierra el elemento deslizable padre tras pulsar una opción de swipe.
 */
function closeParentSliding(event: MouseEvent<HTMLIonItemOptionElement>): void {
  const sliding = event.currentTarget.closest('ion-item-sliding');
  if (sliding && 'close' in sliding && typeof sliding.close === 'function') {
    void sliding.close();
  }
}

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

  const handleStatusAction = async (
    pkg: WarehousePackage,
    newStatus: PackageStatus,
  ): Promise<void> => {
    const ok = await changeStatus(pkg.id, newStatus);
    if (ok) {
      const targetLabel = STATUS_META[newStatus].label.toLowerCase();
      setSuccessMessage(`Paquete ${pkg.trackingCode} marcado como ${targetLabel}.`);
    }
  };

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

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar className="home-header-toolbar">
          <IonTitle>LogiTrack Express</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => void handleReset()}>
              <IonIcon slot="icon-only" icon={refreshOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>

        {/* Selector declarativo de prioridad sincronizado con el ViewModel */}
        <IonToolbar>
          <IonSegment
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

        {/* Búsqueda en tiempo real: debounce={0} porque el debounce vive en useDebouncedValue */}
        <IonToolbar>
          <IonSearchbar
            value={searchTerm}
            debounce={0}
            placeholder="Buscar por código (ej. LTK-4092-ES)"
            onIonInput={(event) => setSearchTerm(event.detail.value ?? '')}
            onIonClear={() => setSearchTerm('')}
          />
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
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

        <div className="results-summary">
          <span>
            Mostrando <strong>{packages.length}</strong> de{' '}
            <strong>{stats.total}</strong> paquetes
          </span>
          {hasActiveFilters && (
            <IonButton
              fill="clear"
              size="small"
              onClick={handleClearFilters}
            >
              Limpiar filtros
            </IonButton>
          )}
        </div>

        {/* Estado de carga (equivalente a @if (loading())) */}
        {loading && (
          <div className="state-panel">
            <IonSpinner name="crescent" />
            <IonText>Cargando paquetes de la cinta transportadora...</IonText>
          </div>
        )}

        {/* Estado de error con reintento (equivalente a @if (error())) */}
        {!loading && error && (
          <div className="state-panel">
            <IonIcon
              icon={alertCircleOutline}
              color="danger"
              className="state-panel-icon"
            />
            <IonText color="danger">
              <p>{error}</p>
            </IonText>
            <IonButton onClick={reload}>Reintentar</IonButton>
          </div>
        )}

        {/* Estado vacío (equivalente a @empty) */}
        {!loading && !error && packages.length === 0 && (
          <div className="state-panel">
            <IonIcon
              icon={cubeOutline}
              color="medium"
              className="state-panel-icon"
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

        {/* Listado declarativo con items deslizables (equivalente a @for (...; track pkg.id)) */}
        {!loading && !error && packages.length > 0 && (
          <>
            <p className="swipe-hint">
              Desliza un paquete hacia la izquierda para inspeccionar o rechazar.
            </p>
            <IonList className="packages-list" lines="none">
              {packages.map((pkg) => {
                const priorityMeta = PRIORITY_META[pkg.priority];
                const statusMeta = STATUS_META[pkg.status];

                return (
                  <IonItemSliding key={pkg.id} className="package-sliding">
                    <IonItem
                      className={`package-item ${statusMeta.cssClass}`}
                    >
                      <div className="package-row">
                        <div className="package-row-top">
                          <span className="package-tracking">
                            {pkg.trackingCode}
                          </span>
                          <div className="package-badges">
                            <IonBadge color={priorityMeta.color}>
                              {priorityMeta.label}
                            </IonBadge>
                            <IonBadge
                              color={statusMeta.color}
                              className="status-chip"
                            >
                              <IonIcon icon={statusMeta.icon} />
                              <span>{statusMeta.label}</span>
                            </IonBadge>
                          </div>
                        </div>

                        <div className="package-meta">
                          <span>Destino: {pkg.destinationHub}</span>
                          <span>Peso: {pkg.weightKg.toFixed(2)} kg</span>
                          <span>
                            Actualizado: {dateFormatter.format(pkg.timestamp)}
                          </span>
                        </div>
                      </div>
                    </IonItem>

                    <IonItemOptions side="end">
                      <IonItemOption
                        color="success"
                        disabled={pkg.status === 'INSPECTED'}
                        onClick={(event) => {
                          closeParentSliding(event);
                          void handleStatusAction(pkg, 'INSPECTED');
                        }}
                      >
                        <IonIcon slot="start" icon={checkmarkCircleOutline} />
                        Inspeccionar
                      </IonItemOption>
                      <IonItemOption
                        color="danger"
                        disabled={pkg.status === 'REJECTED'}
                        onClick={(event) => {
                          closeParentSliding(event);
                          void handleStatusAction(pkg, 'REJECTED');
                        }}
                      >
                        <IonIcon slot="start" icon={closeCircleOutline} />
                        Rechazar
                      </IonItemOption>
                    </IonItemOptions>
                  </IonItemSliding>
                );
              })}
            </IonList>
          </>
        )}

        {/* Feedback inmediato de confirmación */}
        <IonToast
          isOpen={successMessage !== null}
          message={successMessage ?? ''}
          duration={2200}
          color="success"
          position="bottom"
          onDidDismiss={() => setSuccessMessage(null)}
        />

        {/* Feedback inmediato en caso de rollback optimista o error de acción */}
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
