import { afterAll, beforeAll, expect, test } from 'vitest';
import { loadConfig } from '../../src/config.ts';
import { seatsOf } from '../../src/events/events.ts';
import { decide, deliverDue } from '../../src/gateway/simulated.ts';
import { findTicket, settleTicket } from '../../src/tickets/tickets.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent } from '../support/events.ts';
import { answerNow, buyOnWeb, buyTicket, CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const newEvent = (capacity = '100') => createPublishedEvent(t, organizer, { capacity });
const statusOf = async (id: string) => (await findTicket(t.pool, id))?.status;

test.each([
  ['4000000000000001', 'approved', 'fast'],
  ['4000000000000002', 'declined', 'fast'],
  ['4000000000000003', 'approved', 'slow'],
  ['4000000000000004', 'declined', 'slow'],
  ['4111111111111234', 'declined', 'fast'],
  ['4000000000010000', 'declined', 'fast'],
  ['0001000100010005', 'declined', 'fast'],
])('F03-03 cartão %s: %s, resposta %s', (card, outcome, speed) => {
  expect(decide(card)).toEqual({ outcome, speed });
});

test.each([
  ['0001 e 0002', [CARDS.approved, CARDS.declined, '4111111111111234'], 2, 5],
  ['0003 e 0004', [CARDS.slowApproved, CARDS.slowDeclined], 30, 40],
])('F03-03 finais %s respondem no prazo, com os atrasos padrão', async (_case, cards, min, max) => {
  const eventId = await newEvent();
  for (let i = 0; i < 60; i++) {
    const cardNumber = cards[i % cards.length];
    await buyTicket(t, { eventId, status: 'pending', cardNumber });
  }

  const { rows } = await t.pool.query(
    `SELECT extract(epoch FROM g.due_at - t.created_at)::float AS seconds
       FROM gateway_requests g JOIN tickets t ON t.id = g.ticket_id WHERE t.event_id = $1`,
    [eventId],
  );
  const seconds = rows.map((row) => row.seconds);
  expect(seconds).toHaveLength(60);
  expect(Math.min(...seconds)).toBeGreaterThanOrEqual(min);
  // Sobra 0,5 s para o worker, que busca respostas a cada 250 ms.
  expect(Math.max(...seconds)).toBeLessThanOrEqual(max - 0.5);
  expect(new Set(seconds.map(Math.round)).size).toBeGreaterThan(1);
});

test('F03-03 o worker aplica as respostas rápidas entre 2 e 5 s depois da compra', async () => {
  const live = await testApp({ runWorker: true });
  try {
    const cookie = await live.loginAs('organizador.a@catraca.test', 'organizador-a');
    const participant = await live.loginAs('participante@catraca.test', 'participante');
    const eventId = await createPublishedEvent(live, cookie);
    const cards = [CARDS.approved, CARDS.declined, '4111111111111234', CARDS.slowApproved];
    const start = Date.now();
    for (const card of cards) await buyOnWeb(live, participant, eventId, card);
    const statuses = async () => (await ticketRows(live, eventId)).map((row) => row.status);

    await new Promise((resolve) => setTimeout(resolve, 1900 - (Date.now() - start)));
    expect(await statuses()).toEqual(['pending', 'pending', 'pending', 'pending']);

    await expect
      .poll(statuses, { timeout: 5000 - (Date.now() - start) })
      .toEqual(['confirmed', 'declined', 'declined', 'pending']);
  } finally {
    await live.close();
  }
});

test('F03-03 os atrasos podem ser trocados pelo ambiente, e um valor inválido impede a subida', () => {
  const env = { GATEWAY_FAST_MS: '10-20', GATEWAY_SLOW_MS: '30-30' };
  expect(loadConfig(env)).toMatchObject({ gatewayFastMs: [10, 20], gatewaySlowMs: [30, 30] });
  expect(loadConfig({})).toMatchObject({ runWorker: true });

  for (const value of ['', '10', '20-10', '1.5-2', 'a-b']) {
    expect(() => loadConfig({ GATEWAY_FAST_MS: value })).toThrow(/2000-4000/);
  }
});

test('F03-04 aprovação confirma e mantém a vaga; recusa libera a vaga para nova compra', async () => {
  const eventId = await newEvent('2');
  const approved = await buyTicket(t, { eventId, status: 'pending' });
  const declined = await buyTicket(t, {
    eventId,
    status: 'pending',
    cardNumber: CARDS.slowDeclined,
  });
  expect(await seatsOf(t.pool, eventId)).toEqual({ occupied: 2, available: 0 });

  await answerNow(t, approved.id);
  expect(await statusOf(approved.id)).toBe('confirmed');
  expect(await statusOf(declined.id)).toBe('pending');
  expect(await seatsOf(t.pool, eventId)).toEqual({ occupied: 2, available: 0 });

  await answerNow(t, declined.id);
  expect(await statusOf(declined.id)).toBe('declined');
  expect(await seatsOf(t.pool, eventId)).toEqual({ occupied: 1, available: 1 });
  await buyTicket(t, { eventId });
  expect(await seatsOf(t.pool, eventId)).toEqual({ occupied: 2, available: 0 });
});

test('F03-04 respostas entregues por dois processos ao mesmo tempo valem uma vez cada', async () => {
  // Respostas de outros testes que vencessem agora entrariam na conta.
  await t.pool.query('DELETE FROM gateway_requests');
  const eventId = await newEvent();
  for (let i = 0; i < 20; i++) await buyTicket(t, { eventId, status: 'pending' });
  await t.pool.query(
    `UPDATE gateway_requests SET due_at = now()
      WHERE ticket_id IN (SELECT id FROM tickets WHERE event_id = $1)`,
    [eventId],
  );

  const delivered = await Promise.all([deliverDue(t.pool), deliverDue(t.pool)]);

  expect(delivered.reduce((sum, n) => sum + n)).toBe(20);
  const statuses = (await ticketRows(t, eventId)).map((row) => row.status);
  expect(new Set(statuses)).toEqual(new Set(['confirmed']));
  expect(await deliverDue(t.pool)).toBe(0);
});

test.each(['confirmed', 'declined', 'cancelled', 'refunded'])(
  'F03-22 resposta para ingresso %s não muda o status',
  async (status) => {
    const eventId = await newEvent();
    for (const cardNumber of [CARDS.slowApproved, CARDS.slowDeclined]) {
      const ticket = await buyTicket(t, { eventId, status: 'pending', cardNumber });
      await t.pool.query('UPDATE tickets SET status = $2 WHERE id = $1', [ticket.id, status]);

      await answerNow(t, ticket.id);

      expect(await statusOf(ticket.id)).toBe(status);
      const { rows } = await t.pool.query(
        'SELECT delivered_at FROM gateway_requests WHERE ticket_id = $1',
        [ticket.id],
      );
      expect(rows[0].delivered_at).not.toBeNull();
      await settleTicket(t.pool, ticket.id, 'approved');
      await settleTicket(t.pool, ticket.id, 'declined');
      expect(await statusOf(ticket.id)).toBe(status);
    }
  },
);
