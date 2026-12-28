import type { Db } from '../../src/db.ts';
import { deliverDue } from '../../src/gateway/simulated.ts';
import { newId } from '../../src/ids.ts';
import { purchaseTicket } from '../../src/tickets/purchase.ts';
import { findTicket, type Ticket, type TicketStatus } from '../../src/tickets/tickets.ts';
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

/**
 * Compra de verdade e deixa o ingresso no status pedido, sem esperar o gateway.
 * O pendente usa cartão de resposta lenta, que só vence em 31 s ou mais.
 */
export async function buyTicket(
  t: TestApp,
  {
    eventId,
    status = 'confirmed',
    channel = 'partner',
    buyerId = null,
    buyerEmail = 'comprador@example.com',
    cardNumber = PURCHASE_CARDS[status],
  }: {
    eventId: string;
    status?: 'pending' | 'confirmed' | 'declined';
    channel?: 'web' | 'partner';
    buyerId?: string | null;
    buyerEmail?: string;
    cardNumber?: string;
  },
): Promise<Ticket> {
  const input = { eventId, channel, buyerId, buyerEmail, cardNumber };
  const result = await purchaseTicket(t.pool, input, t.deps.gateway);
  if (!result.ok) throw new Error(`Ticket not sold: ${result.error}`);
  if (status !== 'pending') await answerNow(t, result.ticket.id);
  const ticket = await findTicket(t.pool, result.ticket.id);
  if (ticket?.status !== status) throw new Error(`Expected ${status}, got ${ticket?.status}`);
  return ticket;
}

const PURCHASE_CARDS = {
  pending: CARDS.slowApproved,
  confirmed: CARDS.approved,
  declined: CARDS.declined,
};

/** Antecipa a resposta do gateway a um ingresso e a entrega. */
export async function answerNow(t: TestApp, ticketId: string): Promise<void> {
  await t.pool.query('UPDATE gateway_requests SET due_at = now() WHERE ticket_id = $1', [ticketId]);
  await deliverDue(t.pool);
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
