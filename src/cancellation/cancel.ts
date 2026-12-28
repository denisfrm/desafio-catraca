import type pg from 'pg';
import { withTx } from '../db.ts';
import { lockEvent } from '../events/events.ts';

/** Muda o evento e os ingressos dele juntos: ninguém enxerga um sem o outro. */
export async function cancelEvent(
  pool: pg.Pool,
  organizerId: string,
  id: string,
): Promise<'ok' | 'not_found' | 'not_published'> {
  return withTx(pool, async (tx) => {
    const event = await lockEvent(tx, id);
    if (event?.organizerId !== organizerId) return 'not_found';
    if (event.status !== 'published') return 'not_published';
    await tx.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [id]);
    // Um comando só: se o gateway está respondendo a um ingresso, ele espera e relê o status novo.
    await tx.query(
      `UPDATE tickets
          SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END
        WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
      [id],
    );
    return 'ok';
  });
}
