import { afterAll, beforeAll, expect, test } from 'vitest';
import { settleTicket, statusLabel } from '../../src/tickets/tickets.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent, postForm } from '../support/events.ts';
import { answerNow, buyOnWeb, buyTicket, CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  // Respostas de verdade, pelo worker, com o atraso lento encurtado.
  t = await testApp({ runWorker: true, gatewayFastMs: [10, 20], gatewaySlowMs: [1500, 1500] });
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const cancel = (id: string) => postForm(t, `/organizador/eventos/${id}/cancelar`, organizer);
const statuses = async (id: string) => (await ticketRows(t, id)).map((row) => row.status);

async function unanswered(eventId: string): Promise<number> {
  const { rows } = await t.pool.query(
    `SELECT count(*)::int AS n FROM gateway_requests g JOIN tickets t ON t.id = g.ticket_id
      WHERE t.event_id = $1 AND g.delivered_at IS NULL`,
    [eventId],
  );
  return rows[0].n;
}

test('F06-04 aprovação ou recusa depois do cancelamento não muda nenhum ingresso', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const confirmed = await buyTicket(t, { eventId });
  const declined = await buyTicket(t, { eventId, status: 'declined' });
  const approvedLate = await buyTicket(t, { eventId, status: 'pending' });
  const declinedLate = await buyTicket(t, {
    eventId,
    status: 'pending',
    cardNumber: CARDS.slowDeclined,
  });
  expect((await cancel(eventId)).statusCode).toBe(303);
  const after = await ticketRows(t, eventId);
  expect(Object.fromEntries(after.map((row) => [row.id, row.status]))).toEqual({
    [confirmed.id]: 'refunded',
    [declined.id]: 'declined',
    [approvedLate.id]: 'cancelled',
    [declinedLate.id]: 'cancelled',
  });

  for (const { id } of [approvedLate, declinedLate]) await answerNow(t, id);
  await expect.poll(() => unanswered(eventId), { timeout: 5000 }).toBe(0);
  expect(await ticketRows(t, eventId)).toEqual(after);

  // Uma resposta repetida, a qualquer um deles, também não muda nada.
  for (const { id } of after) {
    await settleTicket(t.pool, id, 'approved');
    await settleTicket(t.pool, id, 'declined');
  }
  expect(await ticketRows(t, eventId)).toEqual(after);
});

test('X-10 confirmado e pendente do 0003 viram estornado e cancelado, e a resposta tardia não muda', async () => {
  const participant = await t.loginAs('participante@catraca.test', 'participante');
  const eventId = await createPublishedEvent(t, organizer);
  await buyOnWeb(t, participant, eventId, CARDS.slowApproved);
  await buyOnWeb(t, participant, eventId, CARDS.approved);
  await expect
    .poll(() => statuses(eventId), { timeout: 1400, interval: 20 })
    .toEqual(['pending', 'confirmed']);

  expect((await cancel(eventId)).statusCode).toBe(303);

  expect(await statuses(eventId)).toEqual(['cancelled', 'refunded']);
  expect(await unanswered(eventId)).toBe(1);
  await expect.poll(() => unanswered(eventId), { timeout: 5000 }).toBe(0);
  expect(await statuses(eventId)).toEqual(['cancelled', 'refunded']);
  const page = await t.app.inject({ url: '/meus-ingressos', headers: { cookie: participant } });
  for (const status of ['cancelled', 'refunded'] as const) {
    expect(page.body).toContain(`Status: ${statusLabel(status)}`);
  }
});
