import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createDatabase } from '../support/app.ts';

const PORT = 3999;
const WEB = `http://127.0.0.1:${PORT}`;

let database: Awaited<ReturnType<typeof createDatabase>>;
let server: ChildProcess;
let logs = '';

beforeAll(async () => {
  database = await createDatabase();
  server = spawn(process.execPath, ['src/server.ts'], {
    env: { ...process.env, DATABASE_URL: database.url, PORT: String(PORT) },
  });
  const ready = new Promise<void>((resolve, reject) => {
    const collect = (chunk: Buffer) => {
      logs += chunk;
      if (logs.includes('Server listening')) resolve();
    };
    server.stdout?.on('data', collect);
    server.stderr?.on('data', collect);
    server.once('exit', () => reject(new Error(`Server exited early:\n${logs}`)));
  });
  await ready;
});

afterAll(async () => {
  if (server.exitCode === null) {
    server.kill('SIGKILL');
    await once(server, 'exit');
  }
  await database.drop();
});

test('F01-05 a senha não aparece nos logs do servidor, nem quando o pedido falha', async () => {
  const password = 'senha-que-nao-pode-vazar';
  const post = (path: string, type: string, body: string) =>
    fetch(WEB + path, {
      method: 'POST',
      headers: { 'content-type': type },
      body,
      redirect: 'manual',
    });
  const form = 'application/x-www-form-urlencoded';
  const fields = new URLSearchParams({ name: 'Ana', email: 'ana@example.com', password });

  expect((await post('/cadastro', form, `${fields}`)).status).toBe(303);
  expect((await post('/entrar', form, `${fields}`)).status).toBe(303);
  expect((await post('/entrar', 'application/json', `{"password":"${password}`)).status).toBe(400);
  expect((await fetch(`${WEB}/entrar?password=${password}`)).status).toBe(200);

  // Só depois de o processo fechar as saídas é certo que todo o log chegou.
  server.kill('SIGTERM');
  const [exitCode] = await once(server, 'close');

  expect(exitCode).toBe(0);
  expect(logs.match(/"path":"\/entrar"/g)).toHaveLength(3);
  expect(logs).toContain('"path":"/cadastro"');
  expect(logs).not.toContain(password);
});
