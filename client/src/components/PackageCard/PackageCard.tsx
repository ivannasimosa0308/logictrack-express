import { memo } from 'react';
import { IonBadge, IonButton, IonIcon } from '@ionic/react';
import {
  checkmarkCircleOutline,
  closeCircleOutline,
  timeOutline,
} from 'ionicons/icons';
import type {
  PackagePriority,
  PackageStatus,
  PackageStatusChangeEvent,
  WarehousePackage,
} from '../../models/package.model';
import './PackageCard.css';

export interface PackageCardProps {
  packageData: WarehousePackage;
  onStatusChange: (event: PackageStatusChangeEvent) => void;
}

const PRIORITY_META: Record<
  PackagePriority,
  { label: string; badgeClass: string }
> = {
  CRITICAL: { label: 'Crítica', badgeClass: 'pkg-priority-badge--critical' },
  STANDARD: { label: 'Estándar', badgeClass: 'pkg-priority-badge--standard' },
  LOW: { label: 'Baja', badgeClass: 'pkg-priority-badge--low' },
};

const STATUS_META: Record<
  PackageStatus,
  {
    label: string;
    icon: string;
    cardClass: string;
    badgeClass: string;
  }
> = {
  IN_TRANSIT: {
    label: 'En tránsito',
    icon: timeOutline,
    cardClass: 'pkg-card--in-transit',
    badgeClass: 'pkg-status-badge--in-transit',
  },
  INSPECTED: {
    label: 'Inspeccionado',
    icon: checkmarkCircleOutline,
    cardClass: 'pkg-card--inspected',
    badgeClass: 'pkg-status-badge--inspected',
  },
  REJECTED: {
    label: 'Rechazado',
    icon: closeCircleOutline,
    cardClass: 'pkg-card--rejected',
    badgeClass: 'pkg-status-badge--rejected',
  },
};

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Componente presentacional reutilizable y 100 % desacoplado (RA3) con cumplimiento WCAG 2.1 AA (RA4).
 * No importa servicios HTTP, hooks globales ni contextos: recibe props y emite callbacks.
 */
function PackageCardComponent({
  packageData,
  onStatusChange,
}: PackageCardProps) {
  const priorityMeta = PRIORITY_META[packageData.priority];
  const statusMeta = STATUS_META[packageData.status];

  const isInspected = packageData.status === 'INSPECTED';
  const isRejected = packageData.status === 'REJECTED';

  const emitStatusChange = (newStatus: PackageStatus): void => {
    // Evita emitir eventos redundantes si el paquete ya se encuentra en ese estado
    if (packageData.status === newStatus) {
      return;
    }
    onStatusChange({
      id: packageData.id,
      newStatus,
    });
  };

  return (
    <article
      className={`pkg-card ${statusMeta.cardClass}`}
      aria-label={`Paquete ${packageData.trackingCode}, prioridad ${priorityMeta.label}, estado ${statusMeta.label}`}
    >
      <div className="pkg-card-info">
        <div className="pkg-card-header">
          <span className="pkg-card-tracking">{packageData.trackingCode}</span>
          <div className="pkg-card-badges">
            <IonBadge
              className={`pkg-priority-badge ${priorityMeta.badgeClass}`}
            >
              {priorityMeta.label}
            </IonBadge>
            <IonBadge className={`pkg-status-badge ${statusMeta.badgeClass}`}>
              <IonIcon icon={statusMeta.icon} aria-hidden="true" />
              <span>{statusMeta.label}</span>
            </IonBadge>
          </div>
        </div>

        <div className="pkg-card-meta">
          <span>Destino: {packageData.destinationHub}</span>
          <span>Peso: {packageData.weightKg.toFixed(2)} kg</span>
          <span>Actualizado: {dateFormatter.format(packageData.timestamp)}</span>
        </div>
      </div>

      {/* Alternativa accesible por teclado y un solo toque al gesto deslizante (WCAG 2.5.1 y 4.1.2) */}
      <div className="pkg-card-actions">
        <IonButton
          fill="clear"
          className="pkg-action-btn pkg-action-btn--inspect"
          disabled={isInspected}
          aria-label={`Marcar paquete ${packageData.trackingCode} como inspeccionado`}
          data-testid="inspect-button"
          onClick={() => emitStatusChange('INSPECTED')}
        >
          <IonIcon
            slot="icon-only"
            icon={checkmarkCircleOutline}
            aria-hidden="true"
          />
        </IonButton>

        <IonButton
          fill="clear"
          className="pkg-action-btn pkg-action-btn--reject"
          disabled={isRejected}
          aria-label={`Marcar paquete ${packageData.trackingCode} como rechazado`}
          data-testid="reject-button"
          onClick={() => emitStatusChange('REJECTED')}
        >
          <IonIcon
            slot="icon-only"
            icon={closeCircleOutline}
            aria-hidden="true"
          />
        </IonButton>
      </div>
    </article>
  );
}

// React.memo evita re-renderizar tarjetas cuyo packageData y callback no hayan cambiado (equivalente a OnPush)
export const PackageCard = memo(PackageCardComponent);
PackageCard.displayName = 'PackageCard';
