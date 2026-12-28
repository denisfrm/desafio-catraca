import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyOnPartner, partnerGet, VALID_PURCHASE } from '../support/partner.ts';
import { answerNow, buyOnWeb, CARDS, insertTicket, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;
let participant: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  participant = await t.loginAs('participante@catraca.test', 'participante');
});
afterAll(() => t.close());

async function availableSeats(eventId: string): Promise<number | undefined> {
  const events: { id: string; availableSeats: number }[] = (await partnerGet(t, '/events')).json();
  return events.find(({ id }) => id === eventId)?.availableSeats;
}

test('F04-05 ingresso da API e da vitrine respondem 200 com exatamente os campos do contrato', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  await buyOnPartner(t, eventId);
  await buyOnWeb(t, participant, eventId);

  const rows = await ticketRows(t, eventId);
  expect(rows.map(({ channel }) => channel).sort()).toEqual(['partner', 'web']);
  for (const { id, code } of rows) {
    const response = await partnerGet(t, `/tickets/${id}`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      ticketId: id,
      code,
      eventId,
      status: 'pending',
      checkedIn: false,
    });
  }
});

test.each(['pending', 'confirmed', 'declined', 'cancelled', 'refunded'] as const)(
  'F04-05 status %s sai com o valor da API',
  async (status) => {
    const eventId = await createPublishedEvent(t, organizer);
    const id = await insertTicket(t.pool, { eventId, status });

    expect((await partnerGet(t, `/tickets/${id}`)).json()).toMatchObject({ ticketId: id, status });
  },
);

test('F04-05 ingresso que já entrou responde checkedIn true, sem mudar o status', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const id = await insertTicket(t.pool, { eventId, status: 'confirmed' });
  await t.pool.query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [id]);

  expect((await partnerGet(t, `/tickets/${id}`)).json()).toMatchObject({
    status: 'confirmed',
    checkedIn: true,
  });
});

test.each(['tkt_nada', '%00', "x'--", '%F0%9F%8E%AB', 'a'.repeat(500)])(
  'F04-05 ingresso inexistente "%s" responde 404',
  async (id) => {
    const response = await partnerGet(t, `/tickets/${id}`);

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'ticket_not_found' });
  },
);

test('X-06 a compra da vitrine reduz as vagas na API, e a da API esgota a vitrine', async () => {
  const eventId = await createPublishedEvent(t, organizer, { capacity: '2' });
  expect(await availableSeats(eventId)).toBe(2);

  expect((await buyOnWeb(t, participant, eventId)).statusCode).toBe(303);
  expect(await availableSeats(eventId)).toBe(1);

  expect((await buyOnPartner(t, eventId)).statusCode).toBe(202);
  expect(await availableSeats(eventId)).toBe(0);
  const page = await t.app.inject({ url: `/eventos/${eventId}`, headers: { cookie: participant } });
  expect(page.body).toContain('Ingressos esgotados');
  expect(page.body).not.toContain('name="cardNumber"');
  expect((await buyOnWeb(t, participant, eventId)).statusCode).toBe(409);
  expect((await buyOnPartner(t, eventId)).statusCode).toBe(409);
  expect(await ticketRows(t, eventId)).toHaveLength(2);
});

test.each([
  ['confirmed', CARDS.approved, 0],
  ['declined', CARDS.declined, 1],
])('X-06 a consulta mostra %s depois da resposta do gateway', async (status, cardNumber, seats) => {
  const eventId = await createPublishedEvent(t, organizer, { capacity: '1' });
  const { ticketId } = (await buyOnPartner(t, eventId, { ...VALID_PURCHASE, cardNumber })).json();
  expect((await partnerGet(t, `/tickets/${ticketId}`)).json().status).toBe('pending');
  expect(await availableSeats(eventId)).toBe(0);

  await answerNow(t, ticketId);

  expect((await partnerGet(t, `/tickets/${ticketId}`)).json().status).toBe(status);
  expect(await availableSeats(eventId)).toBe(seats);
});
