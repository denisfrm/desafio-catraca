import { afterAll, beforeAll, expect, test } from 'vitest';
import { createPool } from '../../src/db.ts';
import { createDatabase } from '../support/app.ts';
import { VALID_EVENT } from '../support/events.ts';
import { type ServerProcess, startServer } from '../support/server.ts';

const CARD = '4929123456780001';
const SLOW_CARD = '4929123456780003';
const ENV = { GATEWAY_FAST_MS: '1500-1500', GATEWAY_SLOW_MS: '7000-7000' };

let database: Awaited<ReturnType<typeof createDatabase>>;
let pool: ReturnType<typeof createPool>;
let server: ServerProcess;

beforeAll(async () => {
  database = await createDatabase();
  pool = createPool(database.url);
  server = await startServer(database.url, ENV);
});
afterAll(async () => {
  await server?.stop('SIGKILL');
  await pool.end();
  await database.drop();
});

const post = (path: string, fields: Record<string, string>, cookie = '') =>
  fetch(server.url + path, {
    method: 'POST',
    headers: { cookie },
    body: new URLSearchParams(fields),
    redirect: 'manual',
  });

async function login(email: string, password: string): Promise<string> {
  const response = await post('/entrar', { email, password });
  return response.headers.get('set-cookie')?.split(';')[0] ?? '';
}

async function publishedEvent(): Promise<string> {
  const cookie = await login('organizador.a@catraca.test', 'organizador-a');
  const manage = (await post('/organizador/eventos', VALID_EVENT, cookie)).headers.get('location');
  expect((await post(`${manage}/publicar`, {}, cookie)).status).toBe(303);
  return manage?.split('/').pop() ?? '';
}

async function requestFor(last4: string) {
  const { rows } = await pool.query(
    `SELECT t.status, g.due_at, g.delivered_at
       FROM tickets t JOIN gateway_requests g ON g.ticket_id = t.id WHERE t.card_last4 = $1`,
    [last4],
  );
  return rows[0];
}

const until = (time: number) =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, time - Date.now())));

test('F03-09 depois de cair, o app aplica a resposta vencida em 1 s e a outra no prazo', async () => {
  const eventId = await publishedEvent();
  const buyer = await login('participante@catraca.test', 'participante');
  for (const cardNumber of [CARD, SLOW_CARD]) {
    expect((await post(`/eventos/${eventId}/compras`, { cardNumber }, buyer)).status).toBe(303);
  }

  await server.stop('SIGKILL');
  const overdue = await requestFor('0001');
  const { due_at: originalDueAt } = await requestFor('0003');
  expect(overdue.status).toBe('pending');
  await until(overdue.due_at.getTime() + 500);
  expect((await requestFor('0001')).status).toBe('pending');

  server = await startServer(database.url, ENV);
  await expect
    .poll(async () => (await requestFor('0001')).status, { timeout: 1000 })
    .toBe('confirmed');
  expect(await requestFor('0003')).toMatchObject({ status: 'pending', due_at: originalDueAt });

  await until(originalDueAt.getTime());
  await expect
    .poll(async () => (await requestFor('0003')).status, { timeout: 1000 })
    .toBe('confirmed');
  const { delivered_at: deliveredAt } = await requestFor('0003');
  expect(deliveredAt.getTime()).toBeGreaterThanOrEqual(originalDueAt.getTime());
});

test('F03-11 o número completo do cartão não vai para o banco nem para os logs', async () => {
  const eventId = await publishedEvent();
  const path = `/eventos/${eventId}/compras`;
  const buyer = await login('participante@catraca.test', 'participante');
  expect((await post(path, { cardNumber: CARD }, buyer)).status).toBe(303);
  expect((await post(path, { cardNumber: `${CARD}9` }, buyer)).status).toBe(422);
  expect((await post(path, { cardNumber: CARD })).status).toBe(303);
  expect((await post(`${path}?cardNumber=${CARD}`, { cardNumber: CARD }, buyer)).status).toBe(303);
  // Falha inesperada no meio da compra, que registra o erro.
  await pool.query('ALTER TABLE gateway_requests RENAME TO unavailable');
  expect((await post(path, { cardNumber: CARD }, buyer)).status).toBe(500);
  await pool.query('ALTER TABLE unavailable RENAME TO gateway_requests');

  const { rows: tables } = await pool.query(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public'",
  );
  const contents = await Promise.all(
    tables.map(({ name }) => pool.query(`SELECT r::text AS row FROM "${name}" r`)),
  );
  const dump = contents.flatMap(({ rows }) => rows.map(({ row }) => row)).join('\n');
  expect(dump).toContain('participante@catraca.test');
  expect(dump).not.toContain(CARD.slice(0, 12));
  const { rows: tickets } = await pool.query('SELECT card_last4 FROM tickets WHERE event_id = $1', [
    eventId,
  ]);
  expect(tickets).toEqual([{ card_last4: '0001' }, { card_last4: '0001' }]);

  await server.stop('SIGTERM');
  expect(server.logs()).toContain(`"path":"${path}"`);
  expect(server.logs()).toContain('request failed');
  expect(server.logs()).not.toContain(CARD.slice(0, 12));
});
