import type { TestApp } from './app.ts';
import { postForm } from './events.ts';

export const INVALID = 'Ingresso inválido para este evento';
export const EVENT_CANCELLED = 'Evento cancelado';
export const NOT_CONFIRMED = 'Ingresso não confirmado';
export const ALREADY_USED = 'Ingresso já utilizado';
export const ADMITTED = 'Entrada liberada';

export function postCheckin(t: TestApp, cookie: string, eventId: string, code: string) {
  return postForm(t, `/organizador/eventos/${eventId}/checkin`, cookie, { code });
}

/** Faz o check-in pela tela e devolve o resultado exibido. */
export async function checkInAs(
  t: TestApp,
  cookie: string,
  eventId: string,
  code: string,
): Promise<string | undefined> {
  const { statusCode, body } = await postCheckin(t, cookie, eventId, code);
  if (statusCode !== 200) throw new Error(`Check-in answered ${statusCode}\n${body}`);
  return /role="status"><strong>([^<]*)</.exec(body)?.[1];
}

export async function ticketByCode(t: TestApp, code: string) {
  return (await t.pool.query('SELECT * FROM tickets WHERE code = $1', [code])).rows[0];
}
