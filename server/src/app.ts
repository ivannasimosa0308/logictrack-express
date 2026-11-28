import cors from 'cors';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import mongoose from 'mongoose';
import { connectToDatabase } from './db.js';
import { packagesRouter } from './routes/packages.routes.js';

export function getAllowedOrigins(): string[] {
  const configured = (
    process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:4173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (process.env.VERCEL_URL) {
    const vercelOrigin = `https://${process.env.VERCEL_URL}`;
    if (!configured.includes(vercelOrigin)) {
      configured.push(vercelOrigin);
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    const prodOrigin = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    if (!configured.includes(prodOrigin)) {
      configured.push(prodOrigin);
    }
  }

  return configured;
}

export const app: Express = express();

// Restringimos CORS solo a los orígenes declarados en lista blanca (sin '*')
app.use(
  cors({
    origin: (origin, callback) => {
      const allowedOrigins = getAllowedOrigins();
      // Permitimos peticiones same-origin o sin cabecera Origin (p. ej. curl o healthchecks)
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

// Garantiza conexión activa a MongoDB antes de procesar rutas en modo Serverless
app.use('/api', async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    if (mongoose.connection.readyState !== 1 && process.env.MONGODB_URI) {
      await connectToDatabase();
    }
    next();
  } catch (error) {
    next(error);
  }
});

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
      res
        .status(400)
        .json({ error: 'JSON mal formado en el cuerpo de la petición.' });
      return;
    }

    if (err instanceof mongoose.Error.ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (
      err instanceof Error &&
      err.message.startsWith('Origen bloqueado por CORS')
    ) {
      res.status(403).json({ error: err.message });
      return;
    }

    console.error('[Server Error]', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  },
);
