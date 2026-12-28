import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { buildApp, type Deps } from '../../src/app.ts';
import { type Config, loadConfig } from '../../src/config.ts';
import { createPool, migrate } from '../../src/db.ts';
import { createSimulatedGateway, startWorker } from '../../src/gateway/simulated.ts';
import { seed } from '../../src/seed.ts';

export type TestApp = {
  app: FastifyInstance;
  deps: Deps;
  pool: pg.Pool;
  loginAs(email: string, password: string): Promise<string>;
  close(): Promise<void>;
};

export async function createDatabase(): Promise<{ url: string; drop(): Promise<void> }> {
  const adminUrl = loadConfig().databaseUrl;
  const name = `test_${randomBytes(8).toString('hex')}`;
  await runAsAdmin(adminUrl, `CREATE DATABASE ${name}`);
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  return {
    url: url.href,
    drop: () => runAsAdmin(adminUrl, `DROP DATABASE ${name} WITH (FORCE)`),
  };
}

async function runAsAdmin(url: string, sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/** Só inicia o worker do gateway com `runWorker: true`. */
export async function testApp(overrides: Partial<Config> = {}): Promise<TestApp> {
  const database = await createDatabase();
  const config: Config = {
    ...loadConfig(),
    databaseUrl: database.url,
    runWorker: false,
    ...overrides,
  };
  const pool = createPool(config.databaseUrl);
  await migrate(pool);
  await seed(pool, config);
  const deps: Deps = { pool, config, gateway: createSimulatedGateway(config) };
  const app = await buildApp(deps, { logger: false });
  const worker = config.runWorker ? startWorker(pool, app.log) : undefined;

  return {
    app,
    deps,
    pool,
    async loginAs(email, password) {
      const response = await app.inject({
        method: 'POST',
        url: '/entrar',
        payload: { email, password },
      });
      return sessionCookie(response);
    },
    async close() {
      await app.close();
      await worker?.stop();
      await pool.end();
      await database.drop();
    },
  };
}

/** Valor para o cabeçalho `cookie` a partir de uma resposta que abriu sessão. */
export function sessionCookie(response: {
  statusCode: number;
  cookies: { name: string; value: string }[];
}): string {
  const cookie = response.cookies.find(({ name }) => name === 'sid');
  if (!cookie) throw new Error(`No session cookie in the ${response.statusCode} response`);
  return `sid=${cookie.value}`;
}

/** Cria uma conta de participante pelo cadastro e devolve o cookie dela. */
export async function signUp(t: TestApp, email: string): Promise<string> {
  const response = await t.app.inject({
    method: 'POST',
    url: '/cadastro',
    payload: { name: email, email, password: 'senha-de-teste' },
  });
  return sessionCookie(response);
}
