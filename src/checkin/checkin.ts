import type pg from 'pg';
import { withTx } from '../db.ts';
import { lockEvent } from '../events/events.ts';
import type { TicketStatus } from '../tickets/tickets.ts';

export type CheckinResult =
  'invalid' | 'event_cancelled' | 'not_confirmed' | 'already_used' | 'admitted';

export const messages: Record<CheckinResult, string> = {
  invalid: 'Ingresso inválido para este evento',
  event_cancelled: 'Evento cancelado',
  not_confirmed: 'Ingresso não confirmado',
  already_used: 'Ingresso já utilizado',
  admitted: 'Entrada liberada',
};

/**
 * Decide pela primeira situação verdadeira, na ordem de R10, com evento e ingresso travados.
 * `not_found` é evento inexistente ou de outro organizador.
 */
export async function checkIn(
  pool: pg.Pool,
  organizerId: string,
  eventId: string,
  rawCode: string,
): Promise<CheckinResult | 'not_found'> {
  const code = rawCode.trim().toUpperCase();
  return withTx(pool, async (tx) => {
    const event = await lockEvent(tx, eventId);
    if (event?.organizerId !== organizerId) return 'not_found';
    // Fora deste formato não há código, e o Postgres recusa caractere nulo.
    if (!/^[A-Z0-9]+$/.test(code)) return 'invalid';

    const { rows } = await tx.query<{ id: string; status: TicketStatus; checkedIn: boolean }>(
      `SELECT id, status, checked_in_at IS NOT NULL AS "checkedIn"
         FROM tickets WHERE code = $1 AND event_id = $2 FOR UPDATE`,
      [code, eventId],
    );
    const ticket = rows[0];
    if (!ticket) return 'invalid';
    if (event.status === 'cancelled') return 'event_cancelled';
    if (ticket.status !== 'confirmed') return 'not_confirmed';
    if (ticket.checkedIn) return 'already_used';

    await tx.query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [ticket.id]);
    return 'admitted';
  });
}
