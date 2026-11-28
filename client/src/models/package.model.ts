export type PackagePriority = 'CRITICAL' | 'STANDARD' | 'LOW';

export type PackageStatus = 'IN_TRANSIT' | 'INSPECTED' | 'REJECTED';

export type PriorityFilter = 'ALL' | PackagePriority;

/**
 * Modelo principal exigido por el dominio de LogiTrack Express.
 */
export interface WarehousePackage {
  id: string; // UUID
  trackingCode: string; // formato LTK-XXXX-ES
  destinationHub: string;
  weightKg: number;
  priority: PackagePriority;
  status: PackageStatus;
  timestamp: Date;
}

/**
 * Representación JSON que viaja por HTTP (JSON no tiene tipo nativo Date).
 */
export interface WarehousePackageDTO {
  id: string;
  trackingCode: string;
  destinationHub: string;
  weightKg: number;
  priority: PackagePriority;
  status: PackageStatus;
  timestamp: string;
}

/**
 * Evento emitido por el componente hijo PackageCard hacia el contenedor padre.
 */
export interface PackageStatusChangeEvent {
  id: string;
  newStatus: PackageStatus;
}

/**
 * Contadores agregados calculados por MongoDB ($group).
 */
export interface PackageStats {
  total: number;
  inTransit: number;
  inspected: number;
  rejected: number;
}
