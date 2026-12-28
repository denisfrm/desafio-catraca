import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createPool, migrate } from './db.ts';
import { createSimulatedGateway } from './gateway/simulated.ts';
import { seed } from './seed.ts';

const config = loadConfig();
const pool = createPool(config.databaseUrl);

await migrate(pool);
await seed(pool, config);

const app = await buildApp({ pool, config, gateway: createSimulatedGateway(config) });
await app.listen({ host: '0.0.0.0', port: config.port });

async function shutdown() {
  await app.close();
  await pool.end();
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
