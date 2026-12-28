import type { TestApp } from './app.ts';
import { CARDS } from './tickets.ts';

export const PARTNER_KEY = 'catraca-parceiro-local';

export const VALID_PURCHASE = { buyerEmail: 'ana@example.com', cardNumber: CARDS.approved };

/** Consulta a API de parceiros. O caminho é relativo a `/api/partner`. */
export function partnerGet(t: TestApp, path: string) {
  return t.app.inject({ url: `/api/partner${path}`, headers: { 'x-api-key': PARTNER_KEY } });
}

/** Compra pela API de parceiros. */
export function buyOnPartner(t: TestApp, eventId: string, body: object = VALID_PURCHASE) {
  return t.app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers: { 'x-api-key': PARTNER_KEY },
    payload: body,
  });
}
