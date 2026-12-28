import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import {
  ADMITTED,
  ALREADY_USED,
  checkInAs,
  EVENT_CANCELLED,
  INVALID,
  NOT_CONFIRMED,
  ticketByCode,
} from '../support/checkin.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyTicket, type TicketStatus } from '../support/tickets.ts';

let t: TestApp;
let a: string;

beforeAll(async () => {
  t = await testApp();
  a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

/** F06 é quem cancela; aqui o estado vai direto ao banco. */
const cancelEvent = (id: string) =>
  t.pool.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [id]);

const setStatus = (code: string, status: TicketStatus) =>
  t.pool.query('UPDATE tickets SET status = $2 WHERE code = $1', [code, status]);

const STATUSES: TicketStatus[] = ['pending', 'confirmed', 'declined', 'cancelled', 'refunded'];

test.each(STATUSES)(
  'F05-02 ingresso %s de evento cancelado exibe Evento cancelado',
  async (status) => {
    const eventId = await createPublishedEvent(t, a);
    const { code } = await buyTicket(t, { eventId });
    await setStatus(code, status);
    await cancelEvent(eventId);

    expect(await checkInAs(t, a, eventId, code)).toBe(EVENT_CANCELLED);
    expect(await ticketByCode(t, code)).toMatchObject({ status, checked_in_at: null });
  },
);

test('F05-02 ingresso já utilizado de evento cancelado exibe Evento cancelado', async () => {
  const eventId = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId });
  await checkInAs(t, a, eventId, code);
  await cancelEvent(eventId);

  expect(await checkInAs(t, a, eventId, code)).toBe(EVENT_CANCELLED);
});

test('F05-01 em evento cancelado, código que não é dele continua inválido', async () => {
  const eventId = await createPublishedEvent(t, a);
  const other = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId: other });
  await cancelEvent(eventId);

  for (const foreign of [code, 'ZZZZZZZZ', '']) {
    expect(await checkInAs(t, a, eventId, foreign)).toBe(INVALID);
  }
  expect((await ticketByCode(t, code)).checked_in_at).toBeNull();
});

test.each(['pending', 'declined'] as const)(
  'F05-03 ingresso %s não libera a entrada nem registra check-in',
  async (status) => {
    const eventId = await createPublishedEvent(t, a);
    const { code } = await buyTicket(t, { eventId, status });

    expect(await checkInAs(t, a, eventId, code)).toBe(NOT_CONFIRMED);
    expect(await ticketByCode(t, code)).toMatchObject({ status, checked_in_at: null });
  },
);

test.each(['cancelled', 'refunded'] as const)(
  'F05-03 ingresso %s em evento não cancelado não libera a entrada nem registra check-in',
  async (status) => {
    const eventId = await createPublishedEvent(t, a);
    const { code } = await buyTicket(t, { eventId });
    await setStatus(code, status);

    expect(await checkInAs(t, a, eventId, code)).toBe(NOT_CONFIRMED);
    expect(await ticketByCode(t, code)).toMatchObject({ status, checked_in_at: null });
  },
);

test('F05-03 ingresso já utilizado e depois estornado exibe Ingresso não confirmado', async () => {
  const eventId = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId });
  await checkInAs(t, a, eventId, code);
  await setStatus(code, 'refunded');

  expect(await checkInAs(t, a, eventId, code)).toBe(NOT_CONFIRMED);
});

test('F05-05 ingresso já utilizado não libera de novo e mantém o primeiro registro', async () => {
  const eventId = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId });
  expect(await checkInAs(t, a, eventId, code)).toBe(ADMITTED);
  const first = await ticketByCode(t, code);

  expect(await checkInAs(t, a, eventId, code)).toBe(ALREADY_USED);
  expect(await checkInAs(t, a, eventId, ` ${code.toLowerCase()} `)).toBe(ALREADY_USED);
  expect(await ticketByCode(t, code)).toEqual(first);
});
