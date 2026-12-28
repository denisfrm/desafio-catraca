import type { Db } from '../../src/db.ts';
import { newId } from '../../src/ids.ts';

export type TicketStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';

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
