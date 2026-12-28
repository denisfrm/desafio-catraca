import type { Db } from '../db.ts';

export type TicketStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';

export type Ticket = {
  id: string;
  eventId: string;
  code: string;
  status: TicketStatus;
  priceCents: number;
  checkedIn: boolean;
};

export const TICKET_COLUMNS = `t.id, t.event_id AS "eventId", t.code, t.status,
  t.price_cents AS "priceCents", t.checked_in_at IS NOT NULL AS "checkedIn"`;

const STATUS_LABELS: Record<TicketStatus, string> = {
  pending: 'pendente',
  confirmed: 'confirmado',
  declined: 'recusado',
  cancelled: 'cancelado',
  refunded: 'estornado',
};

export function statusLabel(status: TicketStatus): string {
  return STATUS_LABELS[status];
}

export async function findTicket(db: Db, id: string): Promise<Ticket | null> {
  if (!/^tkt_[a-z0-9]+$/.test(id)) return null;
  const { rows } = await db.query<Ticket>(
    `SELECT ${TICKET_COLUMNS} FROM tickets t WHERE t.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

/** Único caminho da resposta do gateway até o ingresso. Se ele já não está pendente, nada muda. */
export async function settleTicket(
  tx: Db,
  ticketId: string,
  outcome: 'approved' | 'declined',
): Promise<void> {
  await tx.query("UPDATE tickets SET status = $2 WHERE id = $1 AND status = 'pending'", [
    ticketId,
    outcome === 'approved' ? 'confirmed' : 'declined',
  ]);
}

export async function listByBuyer(
  db: Db,
  userId: string,
): Promise<(Ticket & { eventName: string; startsAt: Date })[]> {
  const { rows } = await db.query<Ticket & { eventName: string; startsAt: Date }>(
    `SELECT ${TICKET_COLUMNS}, e.name AS "eventName", e.starts_at AS "startsAt"
       FROM tickets t JOIN events e ON e.id = t.event_id
      WHERE t.buyer_id = $1
      ORDER BY t.created_at DESC, t.id`,
    [userId],
  );
  return rows;
}
