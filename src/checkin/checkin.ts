import type pg from 'pg';
import { withTx } from '../db.ts';
import { lockEvent } from '../events/events.ts';

export type CheckinResult = 'invalid' | 'admitted';

export const messages: Record<CheckinResult, string> = {
  invalid: 'Ingresso inválido para este evento',
  admitted: 'Entrada liberada',
};

/** `not_found` é evento inexistente ou de outro organizador. */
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

    const { rowCount } = await tx.query(
      `UPDATE tickets SET checked_in_at = now()
        WHERE code = $1 AND event_id = $2 AND status = 'confirmed' AND checked_in_at IS NULL`,
      [code, eventId],
    );
    return rowCount === 1 ? 'admitted' : 'invalid';
  });
}
