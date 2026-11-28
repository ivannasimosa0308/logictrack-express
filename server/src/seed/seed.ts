import 'dotenv/config';
import mongoose from 'mongoose';
import { resetPackagesCollection } from './seedData.js';

async function runSeed(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'Falta MONGODB_URI en server/.env. Copia server/.env.example a server/.env y añade tu cadena de MongoDB Atlas.',
    );
  }

  await mongoose.connect(uri);
  console.log('[Seed] Conectado a MongoDB.');

  const inserted = await resetPackagesCollection();
  console.log(
    `[Seed] Colección inicializada con ${inserted.length} paquetes e índices sincronizados.`,
  );

  await mongoose.disconnect();
  console.log('[Seed] Conexión cerrada correctamente.');
}

runSeed().catch(async (error: unknown) => {
  console.error('[Seed] Error al ejecutar el seed:', error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
