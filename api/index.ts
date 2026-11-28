import type { IncomingMessage, ServerResponse } from 'node:http';
import { app } from '../server/src/app.js';
import { connectToDatabase } from '../server/src/db.js';

/**
 * Handler Serverless para Vercel (/api/*).
 * Reutiliza la conexión de Mongoose cacheada en globalThis entre invocaciones warm.
 */
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await connectToDatabase();
  app(req, res);
}
