import mongoose from 'mongoose';

interface MongooseGlobalCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __logitrackMongooseCache: MongooseGlobalCache | undefined;
}

const cached: MongooseGlobalCache = globalThis.__logitrackMongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.__logitrackMongooseCache = cached;

/**
 * Establece o reutiliza la conexión activa a MongoDB.
 * En entornos serverless (Vercel) reutiliza la promesa/conexión cacheada en globalThis
 * entre invocaciones warm para evitar fugas de conexiones en cold starts concurrentes.
 */
export async function connectToDatabase(uri?: string): Promise<typeof mongoose> {
  const mongoUri = uri ?? process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error(
      'Falta la variable de entorno MONGODB_URI para conectar con MongoDB.',
    );
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(mongoUri, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
      })
      .then((instance) => instance)
      .catch((error: unknown) => {
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
