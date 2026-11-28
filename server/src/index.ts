import 'dotenv/config';
import mongoose from 'mongoose';
import { app, getAllowedOrigins } from './app.js';
import { connectToDatabase } from './db.js';

const PORT = Number(process.env.PORT) || 3001;
const MONGODB_URI = process.env.MONGODB_URI;

async function startServer(): Promise<void> {
  if (!MONGODB_URI) {
    console.error(
      '[Server] Falta MONGODB_URI en server/.env. Copia server/.env.example a server/.env y añade tu URI de MongoDB Atlas.',
    );
    process.exit(1);
  }

  await connectToDatabase(MONGODB_URI);
  console.log('[Server] Conectado a MongoDB.');

  const server = app.listen(PORT, () => {
    console.log(
      `[Server] API LogiTrack Express escuchando en http://localhost:${PORT}`,
    );
    console.log(
      `[Server] Orígenes CORS permitidos: ${getAllowedOrigins().join(', ')}`,
    );
  });

  const shutdown = async () => {
    console.log('\n[Server] Cerrando servidor y conexión a MongoDB...');
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((error: unknown) => {
  console.error('[Server] Error fatal al iniciar:', error);
  process.exit(1);
});

export { app };
