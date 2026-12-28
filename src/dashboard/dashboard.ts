import type { Db } from '../db.ts';

export type Dashboard = {
  confirmed: number;
  pending: number;
  checkins: number;
  revenueCents: number;
  refunded: number;
};

/** Os números de R12, contados na leitura. As vagas vêm de `EventWithSeats`. */
export async function dashboardOf(db: Db, eventId: string): Promise<Dashboard> {
  // O cancelamento mantém `checked_in_at` no estornado, então check-in também exige `confirmed`.
  const { rows } = await db.query<Record<keyof Dashboard, string | null>>(
    `SELECT count(*) FILTER (WHERE status = 'confirmed') AS confirmed,
            count(*) FILTER (WHERE status = 'pending') AS pending,
            count(*) FILTER (WHERE status = 'confirmed' AND checked_in_at IS NOT NULL) AS checkins,
            sum(price_cents) FILTER (WHERE status = 'confirmed') AS "revenueCents",
            count(*) FILTER (WHERE status = 'refunded') AS refunded
       FROM tickets
      WHERE event_id = $1`,
    [eventId],
  );
  const row = rows[0] as (typeof rows)[number];
  // `count` e `sum` chegam como texto, e `sum` sem linhas é nulo, que vira zero.
  return {
    confirmed: Number(row.confirmed),
    pending: Number(row.pending),
    checkins: Number(row.checkins),
    revenueCents: Number(row.revenueCents),
    refunded: Number(row.refunded),
  };
}
