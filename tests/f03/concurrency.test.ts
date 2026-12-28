import { afterAll, beforeAll, expect, test } from 'vitest';
import { withTx } from '../../src/db.ts';
import { lockEvent, parseEventForm, seatsOf, updateEvent } from '../../src/events/events.ts';
import { purchaseTicket } from '../../src/tickets/purchase.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { blockedQueries, createPublishedEvent, eventRow, VALID_EVENT } from '../support/events.ts';
import { CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const ROUNDS = Array.from({ length: 10 }, (_, index) => index + 1);

const newEvent = (capacity: number) =>
  createPublishedEvent(t, organizer, { capacity: String(capacity) });

async function buy(eventId: string): Promise<string> {
  const result = await purchaseTicket(
    t.pool,
    {
      eventId,
      channel: 'web',
      buyerId: 'usr_participante',
      buyerEmail: 'participante@catraca.test',
      cardNumber: CARDS.approved,
    },
    t.deps.gateway,
  );
  return result.ok ? 'ok' : result.error;
}

function resize(eventId: string, capacity: number) {
  const form = parseEventForm({ ...VALID_EVENT, capacity: String(capacity) });
  if (!form.ok) throw new Error(JSON.stringify(form.errors));
  return updateEvent(t.pool, 'usr_organizadora', eventId, form.value);
}

const count = (results: string[], value: string) => results.filter((r) => r === value).length;

test.each(ROUNDS)('F03-06 30 compras simultâneas em lotação 5 vendem 5, evento %i', async () => {
  const id = await newEvent(5);

  const results = await Promise.all(Array.from({ length: 30 }, () => buy(id)));

  expect(count(results, 'ok')).toBe(5);
  expect(count(results, 'sold_out')).toBe(25);
  expect(await ticketRows(t, id)).toHaveLength(5);
  expect(await seatsOf(t.pool, id)).toEqual({ occupied: 5, available: 0 });
});

test.each(ROUNDS)(
  'F03-20 compras e reduções simultâneas respeitam a lotação, evento %i',
  async () => {
    const id = await newEvent(20);

    // Uma redução a cada 5 compras: 18, 15, 12, 9, 6 e 3 lugares.
    const operations = Array.from({ length: 30 }, (_, i) =>
      i % 5 === 4 ? resize(id, 18 - ((i - 4) / 5) * 3) : buy(id),
    );
    const results = await Promise.all(operations);

    const { capacity } = await eventRow(t, id);
    const { occupied } = await seatsOf(t.pool, id);
    expect(occupied).toBeLessThanOrEqual(capacity);
    expect(await ticketRows(t, id)).toHaveLength(occupied);
    // Os dois lados da disputa precisam ter tido efeito.
    expect(occupied).toBeGreaterThan(0);
    expect(capacity).toBeLessThan(20);
    expect(results).toContain('below_occupied');
  },
);

test('F03-20 compra que espera uma redução respeita a lotação nova', async () => {
  const id = await newEvent(2);
  expect(await buy(id)).toBe('ok');
  let purchase: Promise<string> | undefined;

  await withTx(t.pool, async (tx) => {
    await lockEvent(tx, id);
    purchase = buy(id);
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    await tx.query('UPDATE events SET capacity = 1 WHERE id = $1', [id]);
  });

  expect(await purchase).toBe('sold_out');
  expect(await seatsOf(t.pool, id)).toEqual({ occupied: 1, available: 0 });
});
