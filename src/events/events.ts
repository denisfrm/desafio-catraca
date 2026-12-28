import type pg from 'pg';
import { type Db, withTx } from '../db.ts';
import { newId } from '../ids.ts';
import { textField } from '../web/form.ts';
import { parseLocalDateTime } from '../web/format.ts';

export type Event = {
  id: string;
  organizerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  priceCents: number;
  status: 'draft' | 'published' | 'cancelled';
};

export type Seats = { occupied: number; available: number };
export type EventWithSeats = Event & Seats;
export type EventInput = Pick<Event, 'name' | 'startsAt' | 'location' | 'capacity' | 'priceCents'>;

const COLUMNS = `e.id, e.organizer_id AS "organizerId", e.name, e.starts_at AS "startsAt",
  e.location, e.capacity, e.price_cents AS "priceCents", e.status`;

const SELECT_WITH_SEATS = `SELECT ${COLUMNS}, s.occupied, s.available
  FROM events e JOIN event_seats s ON s.event_id = e.id`;

const isEventId = (id: string) => /^evt_[a-z0-9]+$/.test(id);

export function parseEventForm(
  body: unknown,
): { ok: true; value: EventInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const field = (name: string) => textField(body, name).trim();

  const name = field('name');
  if (name === '') errors.name = 'Informe o nome';

  const startsAt = parseLocalDateTime(field('startsAt'));
  if (!startsAt) errors.startsAt = 'Informe a data e a hora de início';

  const location = field('location');
  if (location === '') errors.location = 'Informe o local';

  const capacity = parseCapacity(field('capacity'));
  if (capacity === null) errors.capacity = 'Informe a lotação';

  const priceCents = parsePrice(field('price'));
  if (priceCents === null) errors.price = 'Informe o preço';

  if (!startsAt || capacity === null || priceCents === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { name, startsAt, location, capacity, priceCents } };
}

function parseCapacity(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null;
}

/** Centavos, a partir de reais com vírgula ou ponto decimal. */
function parsePrice(text: string): number | null {
  const match = /^(\d+)(?:[.,](\d{2}))?$/.exec(text);
  return match ? Number(match[1]) * 100 + Number(match[2] ?? 0) : null;
}

export async function createEvent(db: Db, organizerId: string, input: EventInput): Promise<Event> {
  const { rows } = await db.query<Event>(
    `INSERT INTO events AS e (id, organizer_id, name, starts_at, location, capacity, price_cents)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNS}`,
    [
      newId('evt'),
      organizerId,
      input.name,
      input.startsAt,
      input.location,
      input.capacity,
      input.priceCents,
    ],
  );
  return rows[0] as Event;
}

export async function updateEvent(
  pool: pg.Pool,
  organizerId: string,
  id: string,
  input: EventInput,
): Promise<'ok' | 'not_found'> {
  return withTx(pool, async (tx) => {
    const event = await lockOwned(tx, organizerId, id);
    if (!event) return 'not_found';
    await tx.query(
      `UPDATE events SET name = $2, starts_at = $3, location = $4, capacity = $5, price_cents = $6
        WHERE id = $1`,
      [id, input.name, input.startsAt, input.location, input.capacity, input.priceCents],
    );
    return 'ok';
  });
}

/** Trava a linha do evento até o fim da transação. */
export async function lockEvent(tx: Db, id: string): Promise<Event | null> {
  if (!isEventId(id)) return null;
  const { rows } = await tx.query<Event>(
    `SELECT ${COLUMNS} FROM events e WHERE e.id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

async function lockOwned(tx: Db, organizerId: string, id: string): Promise<Event | null> {
  if (!isEventId(id)) return null;
  const { rows } = await tx.query<Event>(
    `SELECT ${COLUMNS} FROM events e WHERE e.id = $1 AND e.organizer_id = $2 FOR UPDATE`,
    [id, organizerId],
  );
  return rows[0] ?? null;
}

export async function listOwned(db: Db, organizerId: string): Promise<EventWithSeats[]> {
  const { rows } = await db.query<EventWithSeats>(
    `${SELECT_WITH_SEATS} WHERE e.organizer_id = $1 ORDER BY e.starts_at, e.id`,
    [organizerId],
  );
  return rows;
}

export async function findOwned(
  db: Db,
  organizerId: string,
  id: string,
): Promise<EventWithSeats | null> {
  if (!isEventId(id)) return null;
  const { rows } = await db.query<EventWithSeats>(
    `${SELECT_WITH_SEATS} WHERE e.id = $1 AND e.organizer_id = $2`,
    [id, organizerId],
  );
  return rows[0] ?? null;
}
