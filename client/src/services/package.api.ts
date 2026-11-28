import type {
  PackageStats,
  PackageStatus,
  PriorityFilter,
  WarehousePackage,
  WarehousePackageDTO,
} from '../models/package.model';

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ||
  'http://localhost:3001/api';

interface ApiErrorPayload {
  error?: string;
}

interface ResetPackagesResponseDTO {
  message: string;
  count: number;
  packages: WarehousePackageDTO[];
}

/**
 * Convierte el timestamp ISO recibido en JSON a una instancia real de Date.
 */
function hydratePackage(dto: WarehousePackageDTO): WarehousePackage {
  return {
    ...dto,
    timestamp: new Date(dto.timestamp),
  };
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
      return payload.error;
    }
  } catch {
    // Si el servidor no devolvió JSON (p. ej. fallo de proxy), usamos el estado HTTP
  }
  return `Error HTTP ${response.status}: ${response.statusText || 'fallo de comunicación'}`;
}

export interface FetchPackagesParams {
  search?: string;
  priority?: PriorityFilter;
  signal?: AbortSignal;
}

export async function fetchPackages({
  search = '',
  priority = 'ALL',
  signal,
}: FetchPackagesParams = {}): Promise<WarehousePackage[]> {
  const params = new URLSearchParams();
  const trimmedSearch = search.trim();

  if (trimmedSearch.length > 0) {
    params.set('search', trimmedSearch);
  }
  if (priority !== 'ALL') {
    params.set('priority', priority);
  }

  const query = params.toString();
  const url = `${API_BASE_URL}/packages${query ? `?${query}` : ''}`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  const data = (await response.json()) as WarehousePackageDTO[];
  return data.map(hydratePackage);
}

export async function fetchPackageStats(
  signal?: AbortSignal,
): Promise<PackageStats> {
  const response = await fetch(`${API_BASE_URL}/packages/stats`, { signal });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  return (await response.json()) as PackageStats;
}

export async function updatePackageStatus(
  id: string,
  newStatus: PackageStatus,
  signal?: AbortSignal,
): Promise<WarehousePackage> {
  const response = await fetch(
    `${API_BASE_URL}/packages/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ newStatus }),
      signal,
    },
  );

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  const dto = (await response.json()) as WarehousePackageDTO;
  return hydratePackage(dto);
}

export async function resetPackages(
  signal?: AbortSignal,
): Promise<WarehousePackage[]> {
  const response = await fetch(`${API_BASE_URL}/packages/reset`, {
    method: 'POST',
    signal,
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  const payload = (await response.json()) as ResetPackagesResponseDTO;
  return payload.packages.map(hydratePackage);
}
