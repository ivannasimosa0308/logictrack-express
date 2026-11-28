import { PackageModel, type PackageEntity } from '../models/Package.js';

// UUIDs v4 fijos para que el seed y el reset sean idempotentes y reproducibles en pruebas/capturas
export const INITIAL_PACKAGES: readonly PackageEntity[] = [
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000001',
    trackingCode: 'LTK-4092-ES',
    destinationHub: 'Madrid - Barajas Hub',
    weightKg: 2.4,
    priority: 'CRITICAL',
    status: 'IN_TRANSIT',
    timestamp: new Date('2026-11-28T08:15:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000002',
    trackingCode: 'LTK-1024-ES',
    destinationHub: 'Barcelona - ZAL Port',
    weightKg: 14.8,
    priority: 'CRITICAL',
    status: 'IN_TRANSIT',
    timestamp: new Date('2026-11-28T08:22:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000003',
    trackingCode: 'LTK-2048-ES',
    destinationHub: 'Valencia - Puerto Norte',
    weightKg: 0.15, // Caso límite: paquete ultraligero
    priority: 'STANDARD',
    status: 'INSPECTED',
    timestamp: new Date('2026-11-28T08:30:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000004',
    trackingCode: 'LTK-3105-ES',
    destinationHub: 'Sevilla - Plataforma Sur',
    weightKg: 48.5, // Caso límite: carga pesada industrial
    priority: 'STANDARD',
    status: 'IN_TRANSIT',
    timestamp: new Date('2026-11-28T08:40:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000005',
    trackingCode: 'LTK-5510-ES',
    destinationHub: 'Bilbao - Terminal Norte',
    weightKg: 6.2,
    priority: 'CRITICAL',
    status: 'REJECTED',
    timestamp: new Date('2026-11-28T08:45:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000006',
    trackingCode: 'LTK-6789-ES',
    destinationHub: 'Zaragoza - PLAZA Logística',
    weightKg: 9.75,
    priority: 'LOW',
    status: 'IN_TRANSIT',
    timestamp: new Date('2026-11-28T08:52:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000007',
    trackingCode: 'LTK-7421-ES',
    destinationHub: 'Málaga - Costa Tech Hub',
    weightKg: 3.1,
    priority: 'LOW',
    status: 'INSPECTED',
    timestamp: new Date('2026-11-28T09:05:00.000Z'),
  },
  {
    _id: '7f1a4b20-1c8e-4d9a-9f12-000000000008',
    trackingCode: 'LTK-8903-ES',
    destinationHub: 'A Coruña - Nodo Atlántico',
    weightKg: 11.3,
    priority: 'STANDARD',
    status: 'REJECTED',
    timestamp: new Date('2026-11-28T09:12:00.000Z'),
  },
];

/**
 * Restaura la colección de paquetes de forma idempotente y asegura los índices declarados.
 */
export async function resetPackagesCollection() {
  await PackageModel.deleteMany({});
  const inserted = await PackageModel.insertMany(INITIAL_PACKAGES);
  await PackageModel.syncIndexes();
  return inserted;
}
