import { randomInt } from 'node:crypto';
import type { Config } from '../config.ts';
import type { Db } from '../db.ts';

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
