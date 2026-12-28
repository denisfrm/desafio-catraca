import { randomInt } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type pg from 'pg';
import type { Config } from '../config.ts';
import { type Db, withTx } from '../db.ts';
import { settleTicket } from '../tickets/tickets.ts';

const POLL_MS = 250;

export type Outcome = 'approved' | 'declined';

export interface Gateway {
  /** Registra o pedido na transação da compra e volta sem esperar a resposta. */
  submit(tx: Db, ticketId: string, cardNumber: string): Promise<void>;
}

export function decide(cardNumber: string): { outcome: Outcome; speed: 'fast' | 'slow' } {
  switch (cardNumber.slice(-4)) {
    case '0001':
      return { outcome: 'approved', speed: 'fast' };
    case '0003':
      return { outcome: 'approved', speed: 'slow' };
    case '0004':
      return { outcome: 'declined', speed: 'slow' };
    default:
      return { outcome: 'declined', speed: 'fast' };
  }
}

export function createSimulatedGateway({
  gatewayFastMs,
  gatewaySlowMs,
}: Pick<Config, 'gatewayFastMs' | 'gatewaySlowMs'>): Gateway {
  return {
    async submit(tx, ticketId, cardNumber) {
      const { outcome, speed } = decide(cardNumber);
      const [min, max] = speed === 'fast' ? gatewayFastMs : gatewaySlowMs;
      // `now()` é o início da transação, que pode ter esperado a trava do evento.
      await tx.query(
        `INSERT INTO gateway_requests (ticket_id, outcome, due_at)
         VALUES ($1, $2, clock_timestamp() + $3 * interval '1 millisecond')`,
        [ticketId, outcome, randomInt(min, max + 1)],
      );
    },
  };
}

/** Entrega as respostas vencidas, uma por transação, e devolve quantas foram. */
export async function deliverDue(pool: pg.Pool): Promise<number> {
  let delivered = 0;
  while (await deliverNext(pool)) delivered++;
  return delivered;
}

function deliverNext(pool: pg.Pool): Promise<boolean> {
  return withTx(pool, async (tx) => {
    const { rows } = await tx.query<{ ticketId: string; outcome: Outcome }>(
      `SELECT ticket_id AS "ticketId", outcome FROM gateway_requests
        WHERE delivered_at IS NULL AND due_at <= now()
        ORDER BY due_at LIMIT 1 FOR UPDATE SKIP LOCKED`,
    );
    const due = rows[0];
    if (!due) return false;
    await settleTicket(tx, due.ticketId, due.outcome);
    await tx.query('UPDATE gateway_requests SET delivered_at = now() WHERE ticket_id = $1', [
      due.ticketId,
    ]);
    return true;
  });
}

/** Começa entregando o que venceu enquanto o app esteve parado. */
export function startWorker(
  pool: pg.Pool,
  log: Pick<FastifyBaseLogger, 'error'>,
): { stop(): Promise<void> } {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let running: Promise<void>;

  const tick = async () => {
    try {
      await deliverDue(pool);
    } catch (error) {
      log.error({ err: error }, 'gateway delivery failed');
    }
    if (!stopped) timer = setTimeout(run, POLL_MS);
  };
  const run = () => {
    running = tick();
  };
  run();

  return {
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await running;
    },
  };
}
