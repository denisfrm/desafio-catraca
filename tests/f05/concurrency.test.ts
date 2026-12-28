import { afterAll, beforeAll, expect, test } from 'vitest';
import { withTx } from '../../src/db.ts';
import { lockEvent } from '../../src/events/events.ts';
import { type TestApp, testApp } from '../support/app.ts';
import {
  ADMITTED,
  ALREADY_USED,
  checkInAs,
  EVENT_CANCELLED,
  ticketByCode,
} from '../support/checkin.ts';
import { blockedQueries, createPublishedEvent } from '../support/events.ts';
import { buyTicket } from '../support/tickets.ts';

let t: TestApp;
let a: string;

beforeAll(async () => {
  t = await testApp();
  a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const ROUNDS = Array.from({ length: 10 }, (_, index) => index + 1);

test.each(ROUNDS)('F05-06 10 check-ins simultâneos liberam uma entrada, ingresso %i', async () => {
  const eventId = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId });

  const results = await Promise.all(
    Array.from({ length: 10 }, () => checkInAs(t, a, eventId, code)),
  );

  expect(results.filter((result) => result === ADMITTED)).toHaveLength(1);
  expect(results.filter((result) => result === ALREADY_USED)).toHaveLength(9);
  expect(await ticketByCode(t, code)).toMatchObject({
    status: 'confirmed',
    checked_in_at: expect.any(Date),
  });
});

test('F05-06 check-ins simultâneos de ingressos diferentes liberam todos', async () => {
  const eventId = await createPublishedEvent(t, a);
  const tickets = await Promise.all(
    Array.from({ length: 10 }, () => buyTicket(t, { eventId, status: 'pending' })),
  );
  await t.pool.query("UPDATE tickets SET status = 'confirmed' WHERE event_id = $1", [eventId]);

  const results = await Promise.all(tickets.map(({ code }) => checkInAs(t, a, eventId, code)));

  expect(results).toEqual(Array(10).fill(ADMITTED));
});

test('F05-02 check-in que espera um cancelamento encontra o evento cancelado', async () => {
  const eventId = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId });
  let checkin: Promise<string | undefined> | undefined;

  await withTx(t.pool, async (tx) => {
    await lockEvent(tx, eventId);
    checkin = checkInAs(t, a, eventId, code);
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    await tx.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [eventId]);
  });

  expect(await checkin).toBe(EVENT_CANCELLED);
  expect((await ticketByCode(t, code)).checked_in_at).toBeNull();
});
