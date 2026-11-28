import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  PackageStats,
  PackageStatus,
  PriorityFilter,
  WarehousePackage,
} from '../models/package.model';
import {
  fetchPackageStats,
  fetchPackages,
  resetPackages,
  updatePackageStatus,
} from '../services/package.api';
import { useDebouncedValue } from './useDebouncedValue';

const EMPTY_STATS: PackageStats = {
  total: 0,
  inTransit: 0,
  inspected: 0,
  rejected: 0,
};

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Ajusta los contadores de estado de forma inmutable al realizar una transición optimista o un rollback.
 */
function adjustStats(
  current: PackageStats,
  fromStatus: PackageStatus,
  toStatus: PackageStatus,
): PackageStats {
  if (fromStatus === toStatus) {
    return current;
  }

  const next: PackageStats = { ...current };

  if (fromStatus === 'IN_TRANSIT') next.inTransit = Math.max(0, next.inTransit - 1);
  if (fromStatus === 'INSPECTED') next.inspected = Math.max(0, next.inspected - 1);
  if (fromStatus === 'REJECTED') next.rejected = Math.max(0, next.rejected - 1);

  if (toStatus === 'IN_TRANSIT') next.inTransit += 1;
  if (toStatus === 'INSPECTED') next.inspected += 1;
  if (toStatus === 'REJECTED') next.rejected += 1;

  return next;
}

export interface UsePackagesResult {
  packages: WarehousePackage[];
  stats: PackageStats;
  loading: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  priority: PriorityFilter;
  setPriority: (priority: PriorityFilter) => void;
  hasActiveFilters: boolean;
  changeStatus: (
    id: string,
    newStatus: PackageStatus,
  ) => Promise<WarehousePackage | null>;
  reset: () => Promise<boolean>;
  reload: () => void;
}

/**
 * ViewModel de la pantalla principal (patrón MVVM).
 * Desacopla la vista de los detalles de red, caché, debounce y actualización optimista.
 */
export function usePackages(): UsePackagesResult {
  const [packages, setPackages] = useState<WarehousePackage[]>([]);
  const [stats, setStats] = useState<PackageStats>(EMPTY_STATS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [priority, setPriority] = useState<PriorityFilter>('ALL');
  const [reloadTick, setReloadTick] = useState<number>(0);

  // Recortar espacios antes del debounce evita peticiones duplicadas si el usuario solo añade espacios
  const normalizedSearch = searchTerm.trim();
  const debouncedSearch = useDebouncedValue(normalizedSearch, 300);

  // Referencia sincronizada para leer el paquete previo dentro de changeStatus sin romper su identidad en useCallback
  const packagesRef = useRef<WarehousePackage[]>(packages);
  useEffect(() => {
    packagesRef.current = packages;
  }, [packages]);

  // Contadores globales ($group en MongoDB): solo se recargan al iniciar, reintentar o resetear
  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadStats(): Promise<void> {
      try {
        const fetchedStats = await fetchPackageStats(controller.signal);
        if (!isActive) return;
        setStats(fetchedStats);
      } catch (err: unknown) {
        if (!isActive || isAbortError(err)) {
          return;
        }
        // Si falla el servidor, el efecto principal de paquetes ya muestra el estado de error y reintento
      }
    }

    void loadStats();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadTick]);

  // Listado reactivo filtrado en MongoDB con debounce + cancelación de petición previa (switchMap + takeUntilDestroyed)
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
        if (!isActive || isAbortError(err)) {
          return;
        }
        setError(
          getErrorMessage(
            err,
            'No se pudo conectar con el servidor de LogiTrack Express.',
          ),
        );
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    void loadPackages();

    // Cleanup: cancela la petición en vuelo y evita setState tras desmontaje
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [debouncedSearch, priority, reloadTick]);

  const changeStatus = useCallback(
    async (
      id: string,
      newStatus: PackageStatus,
    ): Promise<WarehousePackage | null> => {
      const previousPackage = packagesRef.current.find((pkg) => pkg.id === id);
      if (!previousPackage || previousPackage.status === newStatus) {
        return null;
      }

      setActionError(null);

      // 1. Actualización optimista inmutable para dar feedback instantáneo al operario en cinta
      setPackages((prev) =>
        prev.map((pkg) =>
          pkg.id === id
            ? { ...pkg, status: newStatus, timestamp: new Date() }
            : pkg,
        ),
      );
      setStats((prev) => adjustStats(prev, previousPackage.status, newStatus));

      try {
        // 2. Persistencia real en Express + MongoDB
        const updatedFromServer = await updatePackageStatus(id, newStatus);

        // 3. Reconciliación con el timestamp exacto asignado por el servidor
        setPackages((prev) =>
          prev.map((pkg) => (pkg.id === id ? updatedFromServer : pkg)),
        );
        return updatedFromServer;
      } catch (err: unknown) {
        // 4. Rollback selectivo solo del paquete fallido y reversión de contadores
        setPackages((prev) =>
          prev.map((pkg) => (pkg.id === id ? previousPackage : pkg)),
        );
        setStats((prev) => adjustStats(prev, newStatus, previousPackage.status));
        setActionError(
          `No se pudo actualizar ${previousPackage.trackingCode}. Cambio revertido (${getErrorMessage(err, 'error de red')}).`,
        );
        return null;
      }
    },
    [],
  );

  const reset = useCallback(async (): Promise<boolean> => {
    setActionError(null);
    try {
      await resetPackages();
      setSearchTerm('');
      setPriority('ALL');
      setReloadTick((prev) => prev + 1);
      return true;
    } catch (err: unknown) {
      setActionError(
        `No se pudieron restaurar los datos iniciales (${getErrorMessage(err, 'error de red')}).`,
      );
      return false;
    }
  }, []);

  const reload = useCallback((): void => {
    setReloadTick((prev) => prev + 1);
  }, []);

  const clearActionError = useCallback((): void => {
    setActionError(null);
  }, []);

  // Estado derivado memoizado (equivalente a computed() en Angular Signals)
  const hasActiveFilters = useMemo(
    () => normalizedSearch.length > 0 || priority !== 'ALL',
    [normalizedSearch, priority],
  );

  return {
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
  };
}
