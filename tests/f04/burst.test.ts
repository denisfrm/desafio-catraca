import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent } from '../support/events.ts';
import { PARTNER_KEY, partnerGet, VALID_PURCHASE } from '../support/partner.ts';
import { ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;
let address: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  // Porta real: o `inject` não passa pela rede.
  address = await t.app.listen({ host: '127.0.0.1', port: 0 });
});
afterAll(() => t.close());

async function buy(eventId: string, index: number) {
  const response = await fetch(`${address}/api/partner/events/${eventId}/purchases`, {
    method: 'POST',
    headers: { 'x-api-key': PARTNER_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ ...VALID_PURCHASE, buyerEmail: `carga${index}@example.com` }),
  });
  const body = (await response.json()) as { ticketId?: string; error?: string };
  return { status: response.status, body };
}

test.each([1, 2, 3, 4, 5])(
  'F04-06 30 compras simultâneas por HTTP em lotação 5 dão 5 vezes 202 e 25 vezes 409, evento %i',
  async () => {
    const id = await createPublishedEvent(t, organizer, { capacity: '5' });

    const responses = await Promise.all(Array.from({ length: 30 }, (_, i) => buy(id, i)));

    const sold = responses.filter(({ status }) => status === 202);
    const refused = responses.filter(({ status }) => status === 409);
    expect(sold).toHaveLength(5);
    expect(refused).toHaveLength(25);
    for (const { body } of refused) expect(body).toEqual({ error: 'sold_out' });
    const rows = await ticketRows(t, id);
    expect(rows.map((row) => row.id).sort()).toEqual(sold.map(({ body }) => body.ticketId).sort());
    expect((await partnerGet(t, '/events')).json()).toContainEqual(
      expect.objectContaining({ id, availableSeats: 0 }),
    );
  },
);
