import { afterAll, beforeAll, expect, test } from 'vitest';
import { cancelEvent } from '../../src/cancellation/cancel.ts';
import { checkIn } from '../../src/checkin/checkin.ts';
import { withTx } from '../../src/db.ts';
import { settleTicket } from '../../src/tickets/tickets.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { ADMITTED, checkInAs, EVENT_CANCELLED, ticketByCode } from '../support/checkin.ts';
import { blockedQueries, createPublishedEvent, postForm } from '../support/events.ts';
import { buyOnPartner } from '../support/partner.ts';
import { answerNow, buyTicket, CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const ROUNDS = Array.from({ length: 10 }, (_, index) => index + 1);

const newEvent = () => createPublishedEvent(t, organizer);
const cancel = (id: string) => postForm(t, `/organizador/eventos/${id}/cancelar`, organizer);
const enter = (eventId: string, code: string) => checkInAs(t, organizer, eventId, code);

test('X-18 códigos vendidos pela API resultam em Evento cancelado, sem registrar check-in', async () => {
  const eventId = await newEvent();
  for (const cardNumber of [CARDS.approved, CARDS.slowApproved, CARDS.declined]) {
    const body = { buyerEmail: 'ana@example.com', cardNumber };
    const { ticketId } = (await buyOnPartner(t, eventId, body)).json();
    if (cardNumber !== CARDS.slowApproved) await answerNow(t, ticketId);
  }
  expect((await cancel(eventId)).statusCode).toBe(303);
  const before = await ticketRows(t, eventId);
  expect(before.map((row) => row.status)).toEqual(['refunded', 'cancelled', 'declined']);

  for (const { code } of before) expect(await enter(eventId, code)).toBe(EVENT_CANCELLED);

  expect(await ticketRows(t, eventId)).toEqual(before);
});

test('X-18 quem já tinha entrado também vê Evento cancelado, e o registro da entrada fica', async () => {
  const eventId = await newEvent();
  const { code } = await buyTicket(t, { eventId });
  expect(await enter(eventId, code)).toBe(ADMITTED);
  const { checked_in_at: enteredAt } = await ticketByCode(t, code);

  await cancel(eventId);

  expect(await enter(eventId, code)).toBe(EVENT_CANCELLED);
  expect(await ticketByCode(t, code)).toMatchObject({
    status: 'refunded',
    checked_in_at: enteredAt,
  });
});

test('X-18 check-in que chega com o cancelamento em andamento espera e é recusado', async () => {
  const eventId = await newEvent();
  const { code } = await buyTicket(t, { eventId });
  const answering = await buyTicket(t, { eventId, status: 'pending' });
  let cancelling: ReturnType<typeof cancel> | undefined;
  let entering: ReturnType<typeof enter> | undefined;

  // A resposta do gateway a outro ingresso segura o cancelamento, já com o evento travado.
  await withTx(t.pool, async (tx) => {
    await settleTicket(tx, answering.id, 'approved');
    cancelling = Promise.resolve(cancel(eventId));
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    entering = enter(eventId, code);
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(2);
  });

  expect((await cancelling)?.statusCode).toBe(303);
  expect(await entering).toBe(EVENT_CANCELLED);
  expect(await ticketByCode(t, code)).toMatchObject({ status: 'refunded', checked_in_at: null });
});

test.each(ROUNDS)('X-18 check-ins simultâneos ao cancelamento, evento %i', async (round) => {
  const eventId = await newEvent();
  const codes: string[] = [];
  for (let i = 0; i < 40; i++) codes.push((await buyTicket(t, { eventId })).code);
  let cancelled = false;
  const lateAdmissions: string[] = [];
  const results = new Map<string, string>();
  const operations = codes.map((code) => async () => {
    const result = await checkIn(t.pool, 'usr_organizadora', eventId, code);
    if (cancelled && result === 'admitted') lateAdmissions.push(code);
    results.set(code, result);
  });
  // Depois de 10, para algum check-in já ter terminado: o pool tem 10 conexões.
  operations.splice(9 + round, 0, async () => {
    expect(await cancelEvent(t.pool, 'usr_organizadora', eventId)).toBe('ok');
    cancelled = true;
  });

  await Promise.all(operations.map((run) => run()));

  expect(lateAdmissions).toEqual([]);
  // Os dois lados da disputa precisam ter tido efeito, e só eles.
  expect(new Set(results.values())).toEqual(new Set(['admitted', 'event_cancelled']));
  for (const row of await ticketRows(t, eventId)) {
    expect(row.status).toBe('refunded');
    expect(row.checked_in_at !== null).toBe(results.get(row.code) === 'admitted');
  }
});
