import { randomInt } from 'node:crypto';
import type pg from 'pg';
import { type Db, withTx } from '../db.ts';
import { lockEvent, seatsOf } from '../events/events.ts';
import type { Gateway } from '../gateway/simulated.ts';
import { newId } from '../ids.ts';
import { TICKET_COLUMNS, type Ticket } from './tickets.ts';

export type PurchaseInput = {
  eventId: string;
  channel: 'web' | 'partner';
  buyerId: string | null;
  buyerEmail: string;
  cardNumber: string;
};

export type PurchaseResult =
  { ok: true; ticket: Ticket } | { ok: false; error: 'event_not_available' | 'sold_out' };

// Sem I, O, 0 e 1, que se confundem na leitura.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

export function isValidCard(value: unknown): value is string {
  return typeof value === 'string' && /^\d{16}$/.test(value);
}

/** Única forma de vender, nos dois canais. O cartão já chega validado por `isValidCard`. */
export async function purchaseTicket(
  pool: pg.Pool,
  input: PurchaseInput,
  gateway: Gateway,
): Promise<PurchaseResult> {
  return withTx(pool, async (tx): Promise<PurchaseResult> => {
    const event = await lockEvent(tx, input.eventId);
    if (event?.status !== 'published') return { ok: false, error: 'event_not_available' };
    // Em outro comando, para contar as compras confirmadas durante a espera pela trava.
    const { available } = await seatsOf(tx, event.id);
    if (available < 1) return { ok: false, error: 'sold_out' };

    const ticket = await insertPending(tx, input, event.priceCents);
    await gateway.submit(tx, ticket.id, input.cardNumber);
    return { ok: true, ticket };
  });
}

async function insertPending(tx: Db, input: PurchaseInput, priceCents: number): Promise<Ticket> {
  for (;;) {
    const { rows } = await tx.query<Ticket>(
      `INSERT INTO tickets AS t
         (id, event_id, code, status, price_cents, channel, buyer_id, buyer_email, card_last4)
       VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, $8)
       ON CONFLICT (code) DO NOTHING
       RETURNING ${TICKET_COLUMNS}`,
      [
        newId('tkt'),
        input.eventId,
        newCode(),
        priceCents,
        input.channel,
        input.buyerId,
        input.buyerEmail,
        input.cardNumber.slice(-4),
      ],
    );
    // Sem linha, o código sorteado já existia.
    if (rows[0]) return rows[0];
  }
}

function newCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}
