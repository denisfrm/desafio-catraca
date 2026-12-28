import { afterAll, beforeAll, expect, test } from 'vitest';
import { signUp, type TestApp, testApp } from '../support/app.ts';
import { ADMITTED, checkInAs, NOT_CONFIRMED, ticketByCode } from '../support/checkin.ts';
import { createPublishedEvent } from '../support/events.ts';
import { answerNow, buyOnWeb, CARDS } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

/** Compra na vitrine e lê o código onde o participante o vê. */
async function buyAndReadCode(email: string, eventId: string, card: string): Promise<string> {
  const buyer = await signUp(t, email);
  await buyOnWeb(t, buyer, eventId, card);
  const { body } = await t.app.inject({ url: '/meus-ingressos', headers: { cookie: buyer } });
  const code = /Código: <code>([^<]+)<\/code>/.exec(body)?.[1];
  if (!code) throw new Error(`No code in the page\n${body}`);
  return code;
}

test('X-08 o código de "Meus ingressos" só libera a entrada depois da aprovação', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const code = await buyAndReadCode('ana@example.com', eventId, CARDS.slowApproved);

  expect(await checkInAs(t, organizer, eventId, code)).toBe(NOT_CONFIRMED);
  expect(await ticketByCode(t, code)).toMatchObject({ status: 'pending', checked_in_at: null });

  await answerNow(t, (await ticketByCode(t, code)).id);

  expect(await checkInAs(t, organizer, eventId, code)).toBe(ADMITTED);
  expect(await ticketByCode(t, code)).toMatchObject({
    status: 'confirmed',
    checked_in_at: expect.any(Date),
  });
});

test('X-08 o código de "Meus ingressos" não libera a entrada depois da recusa', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const code = await buyAndReadCode('bia@example.com', eventId, CARDS.declined);

  await answerNow(t, (await ticketByCode(t, code)).id);

  expect(await checkInAs(t, organizer, eventId, code)).toBe(NOT_CONFIRMED);
  expect(await ticketByCode(t, code)).toMatchObject({ status: 'declined', checked_in_at: null });
});
