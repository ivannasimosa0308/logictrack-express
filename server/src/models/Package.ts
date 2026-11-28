import { randomUUID } from 'node:crypto';
import mongoose, { Schema, type Model } from 'mongoose';

export const PACKAGE_PRIORITIES = ['CRITICAL', 'STANDARD', 'LOW'] as const;
export type PackagePriority = (typeof PACKAGE_PRIORITIES)[number];

export const PACKAGE_STATUSES = ['IN_TRANSIT', 'INSPECTED', 'REJECTED'] as const;
export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

export interface PackageEntity {
  _id: string;
  trackingCode: string;
  destinationHub: string;
  weightKg: number;
  priority: PackagePriority;
  status: PackageStatus;
  timestamp: Date;
}

export interface WarehousePackageJSON {
  id: string;
  trackingCode: string;
  destinationHub: string;
  weightKg: number;
  priority: PackagePriority;
  status: PackageStatus;
  timestamp: Date;
}

const TRACKING_CODE_REGEX = /^LTK-\d{4}-ES$/;

const packageSchema = new Schema<PackageEntity>(
  {
    // Usamos UUID v4 como clave primaria para coincidir con el contrato del dominio (id: UUID)
    _id: {
      type: String,
      default: () => randomUUID(),
    },
    trackingCode: {
      type: String,
      required: [true, 'El código de seguimiento es obligatorio'],
      trim: true,
      uppercase: true,
      match: [
        TRACKING_CODE_REGEX,
        'El trackingCode debe cumplir el formato LTK-XXXX-ES',
      ],
    },
    destinationHub: {
      type: String,
      required: [true, 'El centro de destino es obligatorio'],
      trim: true,
      minlength: [2, 'El centro de destino debe tener al menos 2 caracteres'],
    },
    weightKg: {
      type: Number,
      required: [true, 'El peso es obligatorio'],
      validate: {
        validator: (value: number): boolean =>
          Number.isFinite(value) && value > 0,
        message: 'El peso (weightKg) debe ser estrictamente mayor que 0',
      },
    },
    priority: {
      type: String,
      required: [true, 'La prioridad es obligatoria'],
      enum: {
        values: PACKAGE_PRIORITIES,
        message: 'Prioridad no válida: {VALUE}',
      },
    },
    status: {
      type: String,
      required: [true, 'El estado es obligatorio'],
      enum: {
        values: PACKAGE_STATUSES,
        message: 'Estado no válido: {VALUE}',
      },
      default: 'IN_TRANSIT',
    },
    timestamp: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  {
    versionKey: false,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        // Exponemos _id como id para respetar exactamente la interfaz WarehousePackage
        ret.id = ret._id;
        delete ret._id;
        return ret;
      },
    },
  },
);

// Índice único: impide duplicados de trackingCode y acelera búsquedas por código
packageSchema.index({ trackingCode: 1 }, { unique: true });

// Índice compuesto: acelera filtros por prioridad (prefijo izquierdo) y prioridad+estado
packageSchema.index({ priority: 1, status: 1 });

export const PackageModel: Model<PackageEntity> = mongoose.model<PackageEntity>(
  'Package',
  packageSchema,
);
