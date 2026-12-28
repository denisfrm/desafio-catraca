import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createPool, migrate } from './db.ts';
import { createSimulatedGateway, startWorker } from './gateway/simulated.ts';
import { seed } from './seed.ts';

const config = loadConfig();
const pool = createPool(config.databaseUrl);

await migrate(pool);
await seed(pool, config);

const app = await buildApp({ pool, config, gateway: createSimulatedGateway(config) });
const worker = config.runWorker ? startWorker(pool, app.log) : undefined;
await app.listen({ host: '0.0.0.0', port: config.port });

async function shutdown() {
  await app.close();
  await worker?.stop();
  await pool.end();
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
