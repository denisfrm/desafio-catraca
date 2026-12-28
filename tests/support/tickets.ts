import type { Db } from '../../src/db.ts';
import { newId } from '../../src/ids.ts';
import type { TicketStatus } from '../../src/tickets/tickets.ts';
import type { TestApp } from './app.ts';
import { postForm } from './events.ts';

export type { TicketStatus };

export const CARDS = {
  approved: '4000000000000001',
  declined: '4000000000000002',
  slowApproved: '4000000000000003',
  slowDeclined: '4000000000000004',
};

/** Cria um ingresso direto no banco, sem passar pela compra. */
export async function insertTicket(
  db: Db,
  {
    eventId,
    status,
    priceCents = 10000,
    channel = 'partner',
    buyerId = null,
    buyerEmail = 'comprador@example.com',
  }: {
    eventId: string;
    status: TicketStatus;
    priceCents?: number;
    channel?: 'web' | 'partner';
    buyerId?: string | null;
    buyerEmail?: string;
  },
): Promise<string> {
  const id = newId('tkt');
  await db.query(
    `INSERT INTO tickets
       (id, event_id, code, status, price_cents, channel, buyer_id, buyer_email, card_last4)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '0001')`,
    [id, eventId, id.slice(4).toUpperCase(), status, priceCents, channel, buyerId, buyerEmail],
  );
  return id;
}

/** Compra pela vitrine, como o navegador faz. */
export function buyOnWeb(t: TestApp, cookie: string, eventId: string, card = CARDS.approved) {
  return postForm(t, `/eventos/${eventId}/compras`, cookie, { cardNumber: card });
}

export async function ticketRows(t: TestApp, eventId: string) {
  const { rows } = await t.pool.query(
    'SELECT * FROM tickets WHERE event_id = $1 ORDER BY created_at, id',
    [eventId],
  );
  return rows;
}
