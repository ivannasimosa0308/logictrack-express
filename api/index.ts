import type { IncomingMessage, ServerResponse } from 'node:http';
import { app } from '../server/dist/app.js';

/**
 * Handler Serverless para Vercel (/api/*).
 * Importa el bundle compilado por tsc en server/dist/app.js, donde el middleware
 * de Express gestiona y captura cualquier error de conexión a MongoDB Atlas.
 */
export default function handler(
  req: IncomingMessage,
  res: ServerResponse,
): void {
  app(req, res);
}
