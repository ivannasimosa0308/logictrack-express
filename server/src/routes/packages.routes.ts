import { Router, type NextFunction, type Request, type Response } from 'express';
import type { FilterQuery } from 'mongoose';
import {
  PACKAGE_PRIORITIES,
  PACKAGE_STATUSES,
  PackageModel,
  type PackageEntity,
  type PackagePriority,
  type PackageStatus,
} from '../models/Package.js';
import { resetPackagesCollection } from '../seed/seedData.js';

export const packagesRouter = Router();

interface StatusAggregationRow {
  _id: PackageStatus;
  count: number;
}

interface PackageStatsResponse {
  total: number;
  inTransit: number;
  inspected: number;
  rejected: number;
}

/**
 * Escapa metacaracteres de expresión regular en la entrada del usuario
 * para evitar inyección de patrones o denegación de servicio por backtracking (ReDoS).
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isPackagePriority(value: string): value is PackagePriority {
  return (PACKAGE_PRIORITIES as readonly string[]).includes(value);
}

function isPackageStatus(value: unknown): value is PackageStatus {
  return (
    typeof value === 'string' &&
    (PACKAGE_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * GET /api/packages?search=&priority=
 * Filtra en MongoDB por prioridad exacta y búsqueda parcial case-insensitive en trackingCode.
 */
packagesRouter.get(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawSearch =
        typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const rawPriority =
        typeof req.query.priority === 'string'
          ? req.query.priority.trim().toUpperCase()
          : '';

      if (rawSearch.length > 50) {
        res.status(400).json({
          error: 'El término de búsqueda no puede superar los 50 caracteres.',
        });
        return;
      }

      const filter: FilterQuery<PackageEntity> = {};

      if (rawPriority !== '' && rawPriority !== 'ALL') {
        if (!isPackagePriority(rawPriority)) {
          res.status(400).json({
            error: `Prioridad no válida: "${rawPriority}". Valores permitidos: ALL, ${PACKAGE_PRIORITIES.join(', ')}.`,
          });
          return;
        }
        filter.priority = rawPriority;
      }

      if (rawSearch !== '') {
        filter.trackingCode = {
          $regex: escapeRegex(rawSearch),
          $options: 'i',
        };
      }

      const packages = await PackageModel.find(filter).sort({ timestamp: -1 });
      res.status(200).json(packages);
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/packages/stats
 * Calcula contadores por estado directamente en MongoDB mediante aggregation pipeline ($group).
 */
packagesRouter.get(
  '/stats',
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const grouped = await PackageModel.aggregate<StatusAggregationRow>([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]);

      const stats: PackageStatsResponse = {
        total: 0,
        inTransit: 0,
        inspected: 0,
        rejected: 0,
      };

      for (const row of grouped) {
        stats.total += row.count;
        if (row._id === 'IN_TRANSIT') stats.inTransit = row.count;
        if (row._id === 'INSPECTED') stats.inspected = row.count;
        if (row._id === 'REJECTED') stats.rejected = row.count;
      }

      res.status(200).json(stats);
    } catch (error) {
      next(error);
    }
  },
);

/**
 * POST /api/packages/reset
 * Restaura los datos iniciales de demostración de forma idempotente.
 */
packagesRouter.post(
  '/reset',
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const packages = await resetPackagesCollection();
      res.status(200).json({
        message: 'Base de datos restaurada al estado inicial.',
        count: packages.length,
        packages,
      });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * PATCH /api/packages/:id/status
 * Actualiza únicamente el estado de un paquete y refresca su timestamp.
 */
packagesRouter.patch(
  '/:id/status',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const body = req.body as Record<string, unknown> | undefined;
      const newStatus = body?.newStatus;

      if (!id || id.trim() === '') {
        res.status(400).json({ error: 'El parámetro id es obligatorio.' });
        return;
      }

      if (!isPackageStatus(newStatus)) {
        res.status(400).json({
          error: `newStatus debe ser uno de: ${PACKAGE_STATUSES.join(', ')}.`,
        });
        return;
      }

      const updated = await PackageModel.findByIdAndUpdate(
        id,
        {
          status: newStatus,
          timestamp: new Date(),
        },
        {
          new: true,
          runValidators: true,
        },
      );

      if (!updated) {
        res.status(404).json({
          error: `No se encontró ningún paquete con id "${id}".`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error) {
      next(error);
    }
  },
);
