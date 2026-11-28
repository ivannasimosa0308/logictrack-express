import 'dotenv/config';
import mongoose from 'mongoose';
import { PackageModel } from '../models/Package.js';

interface WinningPlanNode {
  stage?: string;
  indexName?: string;
  inputStage?: WinningPlanNode;
}

interface ExplainResult {
  queryPlanner?: {
    winningPlan?: WinningPlanNode;
  };
  executionStats?: {
    nReturned?: number;
    totalDocsExamined?: number;
    totalKeysExamined?: number;
    executionTimeMillis?: number;
  };
}

function extractScanInfo(node?: WinningPlanNode): {
  stage: string;
  indexName: string;
} {
  if (!node) {
    return { stage: 'DESCONOCIDO', indexName: 'ninguno' };
  }
  if (
    node.stage === 'IXSCAN' ||
    node.stage === 'EXPRESS_IXSCAN' ||
    node.stage === 'COLLSCAN'
  ) {
    return {
      stage: node.stage,
      indexName: node.indexName ?? 'ninguno',
    };
  }
  if (node.inputStage) {
    return extractScanInfo(node.inputStage);
  }
  return {
    stage: node.stage ?? 'DESCONOCIDO',
    indexName: node.indexName ?? 'ninguno',
  };
}

async function inspectQuery(
  label: string,
  filter: Record<string, unknown>,
): Promise<void> {
  const explainRaw = (await PackageModel.find(filter).explain(
    'executionStats',
  )) as unknown as ExplainResult;

  const scan = extractScanInfo(explainRaw.queryPlanner?.winningPlan);
  const stats = explainRaw.executionStats;

  console.log(`\n=== ${label} ===`);
  console.log('Filtro:', JSON.stringify(filter));
  console.log(`Etapa ganadora: ${scan.stage} | Índice: ${scan.indexName}`);
  console.log(
    `Devueltos: ${stats?.nReturned ?? 0} | Claves examinadas: ${stats?.totalKeysExamined ?? 0} | Docs examinados: ${stats?.totalDocsExamined ?? 0} | Tiempo: ${stats?.executionTimeMillis ?? 0} ms`,
  );
}

async function runExplain(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Falta MONGODB_URI en server/.env.');
  }

  await mongoose.connect(uri);
  await PackageModel.syncIndexes();

  await inspectQuery('1. Búsqueda exacta por trackingCode (índice único)', {
    trackingCode: 'LTK-4092-ES',
  });

  await inspectQuery('2. Filtro por prioridad (prefijo del índice compuesto)', {
    priority: 'CRITICAL',
  });

  await inspectQuery('3. Filtro por prioridad + estado (índice compuesto)', {
    priority: 'CRITICAL',
    status: 'IN_TRANSIT',
  });

  await inspectQuery(
    '4. Regex anclada por prefijo case-sensitive (acota el rango del índice)',
    {
      trackingCode: { $regex: '^LTK-4' },
    },
  );

  await inspectQuery(
    '5. Regex subcadena case-insensitive (recorre todas las claves del índice, evita leer todos los docs)',
    {
      trackingCode: { $regex: '4092', $options: 'i' },
    },
  );

  await mongoose.disconnect();
}

runExplain().catch(async (error: unknown) => {
  console.error('[Explain] Error:', error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
