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
    cssClass: 'pkg-card--in-transit',
  },
  INSPECTED: {
    label: 'Inspeccionado',
    color: 'success',
    icon: checkmarkCircleOutline,
    cssClass: 'pkg-card--inspected',
  },
  REJECTED: {
    label: 'Rechazado',
    color: 'danger',
    icon: closeCircleOutline,
    cssClass: 'pkg-card--rejected',
  },
};

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Componente presentacional reutilizable y 100 % desacoplado (RA3).
 * No importa servicios HTTP, hooks de estado global ni contextos: solo recibe
 * datos por props (flujo descendente) y emite eventos mediante callback (flujo ascendente).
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
    <article className={`pkg-card ${statusMeta.cssClass}`}>
      <div className="pkg-card-info">
        <div className="pkg-card-header">
          <span className="pkg-card-tracking">{packageData.trackingCode}</span>
          <div className="pkg-card-badges">
            <IonBadge color={priorityMeta.color}>{priorityMeta.label}</IonBadge>
            <IonBadge color={statusMeta.color} className="pkg-status-badge">
              <IonIcon icon={statusMeta.icon} />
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

      <div className="pkg-card-actions">
        <IonButton
          fill="clear"
          color="success"
          disabled={isInspected}
          data-testid="inspect-button"
          onClick={() => emitStatusChange('INSPECTED')}
        >
          <IonIcon slot="icon-only" icon={checkmarkCircleOutline} />
        </IonButton>

        <IonButton
          fill="clear"
          color="danger"
          disabled={isRejected}
          data-testid="reject-button"
          onClick={() => emitStatusChange('REJECTED')}
        >
          <IonIcon slot="icon-only" icon={closeCircleOutline} />
        </IonButton>
      </div>
    </article>
  );
}

// React.memo evita re-renderizar tarjetas cuyo packageData y callback no hayan cambiado (equivalente a OnPush)
export const PackageCard = memo(PackageCardComponent);
PackageCard.displayName = 'PackageCard';
