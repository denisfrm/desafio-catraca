import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';

export type ServerProcess = {
  url: string;
  logs(): string;
  /** Resolve quando o processo já fechou as saídas, com todo o log recebido. */
  stop(signal: NodeJS.Signals): Promise<void>;
};

/** Sobe `src/server.ts` como processo próprio, para testar reinício e logs. */
export async function startServer(
  databaseUrl: string,
  env: NodeJS.ProcessEnv = {},
): Promise<ServerProcess> {
  const port = await freePort();
  const server: ChildProcess = spawn(process.execPath, ['src/server.ts'], {
    env: { ...process.env, ...env, DATABASE_URL: databaseUrl, PORT: String(port) },
  });
  let logs = '';
  await new Promise<void>((resolve, reject) => {
    const collect = (chunk: Buffer) => {
      logs += chunk;
      if (logs.includes('Server listening')) resolve();
    };
    server.stdout?.on('data', collect);
    server.stderr?.on('data', collect);
    server.once('exit', () => reject(new Error(`Server exited early:\n${logs}`)));
  });

  return {
    url: `http://127.0.0.1:${port}`,
    logs: () => logs,
    async stop(signal) {
      if (server.exitCode !== null || server.signalCode !== null) return;
      const closed = once(server, 'close');
      server.kill(signal);
      await closed;
    },
  };
}

async function freePort(): Promise<number> {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const address = probe.address();
  probe.close();
  await once(probe, 'close');
  if (address === null || typeof address === 'string') throw new Error('No port available');
  return address.port;
}
