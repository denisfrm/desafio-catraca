import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent, postForm } from '../support/events.ts';
import { buyOnPartner, partnerGet } from '../support/partner.ts';
import { answerNow, buyOnWeb, CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const cancel = (id: string) => postForm(t, `/organizador/eventos/${id}/cancelar`, organizer);
const listedIds = async () =>
  (await partnerGet(t, '/events')).json().map(({ id }: { id: string }) => id);

async function buy(eventId: string, cardNumber: string): Promise<string> {
  const response = await buyOnPartner(t, eventId, { buyerEmail: 'ana@example.com', cardNumber });
  expect(response.statusCode).toBe(202);
  return response.json().ticketId;
}

test('X-17 evento cancelado some da listagem e a compra responde 404 event_not_available', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const other = await createPublishedEvent(t, organizer);
  expect(await listedIds()).toEqual(expect.arrayContaining([eventId, other]));

  expect((await cancel(eventId)).statusCode).toBe(303);

  expect(await listedIds()).toEqual([other]);
  const purchase = await buyOnPartner(t, eventId);
  expect(purchase.statusCode).toBe(404);
  expect(purchase.json()).toEqual({ error: 'event_not_available' });
  expect(await ticketRows(t, eventId)).toEqual([]);
});

test('X-17 a consulta mostra refunded e cancelled, dos dois canais, e a resposta tardia não muda', async () => {
  const participant = await t.loginAs('participante@catraca.test', 'participante');
  const eventId = await createPublishedEvent(t, organizer);
  const confirmed = await buy(eventId, CARDS.approved);
  const declined = await buy(eventId, CARDS.declined);
  const pending = await buy(eventId, CARDS.slowApproved);
  expect((await buyOnWeb(t, participant, eventId, CARDS.approved)).statusCode).toBe(303);
  const web = (await ticketRows(t, eventId)).find((row) => row.channel === 'web').id;
  for (const id of [confirmed, declined, web]) await answerNow(t, id);
  const query = async () => {
    const responses = await Promise.all(
      [confirmed, web, pending, declined].map((id) => partnerGet(t, `/tickets/${id}`)),
    );
    return responses.map((response) => response.json().status);
  };
  expect(await query()).toEqual(['confirmed', 'confirmed', 'pending', 'declined']);

  expect((await cancel(eventId)).statusCode).toBe(303);

  expect(await query()).toEqual(['refunded', 'refunded', 'cancelled', 'declined']);
  await answerNow(t, pending);
  expect(await query()).toEqual(['refunded', 'refunded', 'cancelled', 'declined']);
});
