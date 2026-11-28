import 'dotenv/config';
import cors from 'cors';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import mongoose from 'mongoose';
import { packagesRouter } from './routes/packages.routes.js';

const PORT = Number(process.env.PORT) || 3001;
const MONGODB_URI = process.env.MONGODB_URI;

const allowedOrigins = (
  process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:4173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

const app = express();

// Restringimos CORS solo a los orígenes declarados del cliente (desarrollo y preview)
app.use(
  cors({
    origin: (origin, callback) => {
      // Permitimos peticiones sin cabecera Origin (p. ej. curl, Postman o health checks)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origen bloqueado por CORS: ${origin}`));
    },
    methods: ['GET', 'PATCH', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  }),
);

app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
  });
});

app.use('/api/packages', packagesRouter);

// Ruta no encontrada (404)
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

// Middleware central de gestión de errores
app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'JSON mal formado en el cuerpo de la petición.' });
      return;
    }

    if (err instanceof mongoose.Error.ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (err instanceof Error && err.message.startsWith('Origen bloqueado por CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }

    console.error('[Server Error]', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  },
);

async function startServer(): Promise<void> {
  if (!MONGODB_URI) {
    console.error(
      '[Server] Falta MONGODB_URI en server/.env. Copia server/.env.example a server/.env y añade tu URI de MongoDB Atlas.',
    );
    process.exit(1);
  }

  await mongoose.connect(MONGODB_URI);
  console.log('[Server] Conectado a MongoDB Atlas.');

  const server = app.listen(PORT, () => {
    console.log(`[Server] API LogiTrack Express escuchando en http://localhost:${PORT}`);
    console.log(`[Server] Orígenes CORS permitidos: ${allowedOrigins.join(', ')}`);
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
