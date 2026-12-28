import { afterAll, beforeAll, expect, test } from 'vitest';
import { cancelEvent } from '../../src/cancellation/cancel.ts';
import { createPool, withTx } from '../../src/db.ts';
import { type Gateway, startWorker } from '../../src/gateway/simulated.ts';
import { purchaseTicket } from '../../src/tickets/purchase.ts';
import { settleTicket } from '../../src/tickets/tickets.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { blockedQueries, createPublishedEvent, eventRow } from '../support/events.ts';
import { buyTicket, CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;
let workerPool: ReturnType<typeof createPool>;
let worker: ReturnType<typeof startWorker>;

beforeAll(async () => {
  // Atraso mínimo, para o worker responder durante a disputa e não só depois dela.
  t = await testApp({ gatewayFastMs: [0, 20] });
  // Com conexões próprias: no pool das compras, ele ficaria na fila até a disputa acabar.
  workerPool = createPool(t.deps.config.databaseUrl);
  worker = startWorker(workerPool, t.app.log);
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(async () => {
  await worker?.stop();
  await workerPool?.end();
  await t.close();
});

const ROUNDS = Array.from({ length: 10 }, (_, index) => index + 1);

const newEvent = () => createPublishedEvent(t, organizer, { capacity: '500' });
const cancel = (id: string) => cancelEvent(t.pool, 'usr_organizadora', id);
const cardOf = (index: number) => (index % 3 === 2 ? CARDS.declined : CARDS.approved);
const count = (values: string[], value: string) => values.filter((v) => v === value).length;
const statuses = async (id: string): Promise<string[]> =>
  (await ticketRows(t, id)).map((row) => row.status);

async function buy(
  eventId: string,
  cardNumber: string,
  gateway: Gateway = t.deps.gateway,
): Promise<string> {
  const input = {
    eventId,
    channel: 'partner' as const,
    buyerId: null,
    buyerEmail: 'comprador@example.com',
    cardNumber,
  };
  const result = await purchaseTicket(t.pool, input, gateway);
  return result.ok ? 'ok' : result.error;
}

/**
 * 40 compras, com o cancelamento no meio da fila. O pool tem 10 conexões: a partir da posição 10,
 * alguma compra já terminou quando o cancelamento começa.
 */
async function buyWhileCancelling(eventId: string, round: number): Promise<string[]> {
  const operations = Array.from({ length: 40 }, (_, i) => () => buy(eventId, cardOf(i)));
  operations.splice(9 + round, 0, async () => `cancel ${await cancel(eventId)}`);
  return Promise.all(operations.map((run) => run()));
}

async function answers(eventId: string): Promise<{ delivered: number; waiting: number }> {
  const { rows } = await t.pool.query(
    `SELECT count(g.delivered_at)::int AS delivered,
            (count(*) - count(g.delivered_at))::int AS waiting
       FROM gateway_requests g JOIN tickets t ON t.id = g.ticket_id WHERE t.event_id = $1`,
    [eventId],
  );
  return rows[0];
}

/** `total` ingressos pendentes com a resposta já vencida, e o worker no meio da entrega deles. */
async function whileAnswering(eventId: string, total: number): Promise<void> {
  const cards = Array.from({ length: total }, (_, i) =>
    i % 3 === 2 ? CARDS.slowDeclined : CARDS.slowApproved,
  );
  await Promise.all(
    cards.map((cardNumber) => buyTicket(t, { eventId, status: 'pending', cardNumber })),
  );
  await t.pool.query(
    `UPDATE gateway_requests SET due_at = now()
      WHERE ticket_id IN (SELECT id FROM tickets WHERE event_id = $1)`,
    [eventId],
  );
  while ((await answers(eventId)).delivered < 5);
}

/** Vale assim que o cancelamento volta e continua valendo depois da última resposta. */
async function expectNoValidTicket(eventId: string): Promise<string[]> {
  const settled = await statuses(eventId);
  expect(new Set(settled)).not.toContain('pending');
  expect(new Set(settled)).not.toContain('confirmed');
  expect((await eventRow(t, eventId)).status).toBe('cancelled');
  await expect.poll(async () => (await answers(eventId)).waiting, { timeout: 5000 }).toBe(0);
  expect(await statuses(eventId)).toEqual(settled);
  return settled;
}

test.each(ROUNDS)('F06-05 compras simultâneas ao cancelamento, evento %i', async (round) => {
  const eventId = await newEvent();

  const results = await buyWhileCancelling(eventId, round);

  expect(count(results, 'cancel ok')).toBe(1);
  // Os dois lados da disputa precisam ter tido efeito.
  expect(count(results, 'ok')).toBeGreaterThan(0);
  expect(count(results, 'event_not_available')).toBeGreaterThan(0);
  expect(await expectNoValidTicket(eventId)).toHaveLength(count(results, 'ok'));
});

test.each(ROUNDS)('F06-05 cancelamento durante respostas do gateway, evento %i', async () => {
  const eventId = await newEvent();
  await whileAnswering(eventId, 60);

  expect(await cancel(eventId)).toBe('ok');

  const settled = await expectNoValidTicket(eventId);
  expect(settled).toHaveLength(60);
  expect(count(settled, 'refunded')).toBeGreaterThan(0);
  expect(count(settled, 'cancelled')).toBeGreaterThan(0);
});

test.each(ROUNDS)(
  'F06-05 compras e respostas simultâneas ao cancelamento, evento %i',
  async (round) => {
    const eventId = await newEvent();
    await whileAnswering(eventId, 200);

    const results = await buyWhileCancelling(eventId, round);

    expect(count(results, 'cancel ok')).toBe(1);
    expect(count(results, 'ok')).toBeGreaterThan(0);
    expect(count(results, 'event_not_available')).toBeGreaterThan(0);
    const settled = await expectNoValidTicket(eventId);
    expect(settled).toHaveLength(200 + count(results, 'ok'));
    expect(count(settled, 'refunded')).toBeGreaterThan(0);
    // Mais cancelados que compras novas: o worker ainda não tinha terminado os 200.
    expect(count(settled, 'cancelled')).toBeGreaterThan(count(results, 'ok'));
  },
);

test('F06-05 cancelamento que espera uma compra alcança o ingresso dela', async () => {
  const eventId = await newEvent();
  let cancelling: Promise<string> | undefined;
  // Pausa a compra com o ingresso já criado e a transação ainda aberta.
  const paused: Gateway = {
    async submit(...args) {
      cancelling = cancel(eventId);
      await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
      await t.deps.gateway.submit(...args);
    },
  };

  expect(await buy(eventId, CARDS.approved, paused)).toBe('ok');

  expect(await cancelling).toBe('ok');
  expect(await expectNoValidTicket(eventId)).toEqual(['cancelled']);
});

test.each([
  ['approved', 'refunded'],
  ['declined', 'declined'],
] as const)(
  'F06-05 cancelamento que espera a resposta %s termina em %s, e compra que o espera é recusada',
  async (outcome, final) => {
    const eventId = await newEvent();
    const ticket = await buyTicket(t, { eventId, status: 'pending' });
    let cancelling: Promise<string> | undefined;
    let purchase: Promise<string> | undefined;

    await withTx(t.pool, async (tx) => {
      await settleTicket(tx, ticket.id, outcome);
      cancelling = cancel(eventId);
      await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
      purchase = buy(eventId, CARDS.approved);
      await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(2);
      // Quem consulta durante a espera ainda vê o evento e o ingresso como estavam.
      expect((await eventRow(t, eventId)).status).toBe('published');
      expect(await statuses(eventId)).toEqual(['pending']);
    });

    expect(await cancelling).toBe('ok');
    expect(await purchase).toBe('event_not_available');
    expect(await statuses(eventId)).toEqual([final]);
  },
);

test('F06-01 dois cancelamentos simultâneos: só um cancela', async () => {
  const eventId = await newEvent();
  await buyTicket(t, { eventId, status: 'pending' });

  const results = await Promise.all([cancel(eventId), cancel(eventId)]);

  expect(results.sort()).toEqual(['not_published', 'ok']);
  expect(await statuses(eventId)).toEqual(['cancelled']);
});
