import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { ADMITTED, checkInAs, NOT_CONFIRMED } from '../support/checkin.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyOnPartner, partnerGet } from '../support/partner.ts';
import { answerNow } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

test('X-16 ingresso vendido pela API passa no check-in, e a consulta mostra a entrada', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const sale = await buyOnPartner(t, eventId);
  expect(sale.statusCode).toBe(202);
  const { ticketId, code } = sale.json();
  const lookup = async () => (await partnerGet(t, `/tickets/${ticketId}`)).json();

  expect(await checkInAs(t, organizer, eventId, code)).toBe(NOT_CONFIRMED);
  expect(await lookup()).toMatchObject({ status: 'pending', checkedIn: false });

  await answerNow(t, ticketId);
  expect(await lookup()).toMatchObject({ status: 'confirmed', checkedIn: false });

  expect(await checkInAs(t, organizer, eventId, code)).toBe(ADMITTED);
  expect(await lookup()).toEqual({ ticketId, code, eventId, status: 'confirmed', checkedIn: true });
});
