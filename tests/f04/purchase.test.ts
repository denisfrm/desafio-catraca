import { afterAll, beforeAll, expect, test } from 'vitest';
import { seatsOf } from '../../src/events/events.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { createEventAs, createPublishedEvent } from '../support/events.ts';
import { buyOnPartner, PARTNER_KEY, VALID_PURCHASE } from '../support/partner.ts';
import { CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const ticketCount = async () =>
  (await t.pool.query('SELECT count(*)::int AS n FROM tickets')).rows[0].n;

/** Envia o corpo como veio, sem o ajuste que o `inject` faz em objetos. */
function send(eventId: string, payload?: string, contentType?: string) {
  return t.app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers: { 'x-api-key': PARTNER_KEY, ...(contentType && { 'content-type': contentType }) },
    payload,
  });
}

test('F04-01 compra válida responde 202 com os campos do contrato, sem esperar o gateway', async () => {
  const id = await createPublishedEvent(t, organizer, { capacity: '3', price: '100,00' });

  const response = await buyOnPartner(t, id, { ...VALID_PURCHASE, cardNumber: CARDS.slowApproved });

  expect(response.statusCode).toBe(202);
  expect(response.headers['content-type']).toMatch(/^application\/json/);
  const [row, ...others] = await ticketRows(t, id);
  expect(others).toEqual([]);
  expect(response.json()).toEqual({ ticketId: row.id, code: row.code, status: 'pending' });
  expect(row).toMatchObject({
    status: 'pending',
    channel: 'partner',
    buyer_id: null,
    buyer_email: 'ana@example.com',
    card_last4: '0003',
    price_cents: 10000,
  });
  const { rows } = await t.pool.query(
    'SELECT outcome, delivered_at FROM gateway_requests WHERE ticket_id = $1',
    [row.id],
  );
  expect(rows).toEqual([{ outcome: 'approved', delivered_at: null }]);
  expect(await seatsOf(t.pool, id)).toEqual({ occupied: 1, available: 2 });
});

test('F04-01 campo a mais no corpo não muda a compra', async () => {
  const id = await createPublishedEvent(t, organizer);
  const extra = { buyerId: 'usr_participante', channel: 'web', eventId: 'evt_outro', status: 'x' };

  expect((await buyOnPartner(t, id, { ...extra, ...VALID_PURCHASE })).statusCode).toBe(202);

  expect(await ticketRows(t, id)).toMatchObject([
    { channel: 'partner', buyer_id: null, status: 'pending' },
  ]);
});

const body = (fields: object) => JSON.stringify({ ...VALID_PURCHASE, ...fields });
const JSON_TYPE = 'application/json';

const INVALID: [string, string | undefined, string | undefined][] = [
  ['ausente', undefined, undefined],
  ['ausente com Content-Type JSON', undefined, JSON_TYPE],
  ['vazio', '', JSON_TYPE],
  ['com JSON quebrado', '{"buyerEmail":', JSON_TYPE],
  ['array', '[]', JSON_TYPE],
  ['array com a compra dentro', `[${body({})}]`, JSON_TYPE],
  ['null', 'null', JSON_TYPE],
  ['texto JSON', '"compra"', JSON_TYPE],
  ['número', '1', JSON_TYPE],
  ['texto puro', 'olá', 'text/plain'],
  [
    'de formulário',
    new URLSearchParams(VALID_PURCHASE).toString(),
    'application/x-www-form-urlencoded',
  ],
  ['com Content-Type mal formado', 'olá', 'nada'],
  ['grande demais', body({ extra: 'x'.repeat(2 * 1024 * 1024) }), JSON_TYPE],
  ['sem campos', '{}', JSON_TYPE],
  ['sem buyerEmail', body({ buyerEmail: undefined }), JSON_TYPE],
  ['com buyerEmail null', body({ buyerEmail: null }), JSON_TYPE],
  ['com e-mail sem domínio', body({ buyerEmail: 'ana@' }), JSON_TYPE],
  ['com e-mail em lista', body({ buyerEmail: ['ana@example.com'] }), JSON_TYPE],
  ['com caractere nulo no e-mail', body({ buyerEmail: 'a\0na@example.com' }), JSON_TYPE],
  ['sem cardNumber', body({ cardNumber: undefined }), JSON_TYPE],
  ['com cartão curto', body({ cardNumber: '123' }), JSON_TYPE],
  ['com cartão de 17 dígitos', body({ cardNumber: '40000000000000001' }), JSON_TYPE],
  ['com cartão com espaços', body({ cardNumber: '4000 0000 0000 0001' }), JSON_TYPE],
  ['com cartão numérico', body({ cardNumber: 4000000000000001 }), JSON_TYPE],
];

test.each(INVALID)('F04-20 corpo %s responde 422 sem criar ingresso', async (_case, text, type) => {
  const id = await createPublishedEvent(t, organizer);

  const response = await send(id, text, type);

  expect(response.statusCode).toBe(422);
  expect(response.json()).toEqual({ error: 'invalid_request' });
  expect(await ticketRows(t, id)).toEqual([]);
});

test('F04-03 corpo inválido vem antes de evento fora de venda e de falta de vaga', async () => {
  const draft = await createEventAs(t, organizer);
  const soldOut = await createPublishedEvent(t, organizer, { capacity: '1' });
  expect((await buyOnPartner(t, soldOut)).statusCode).toBe(202);

  for (const id of ['evt_naoexiste000', draft, soldOut]) {
    const response = await buyOnPartner(t, id, { ...VALID_PURCHASE, cardNumber: '123' });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toEqual({ error: 'invalid_request' });
  }
});

test.each(['draft', 'cancelled'])(
  'F04-03 evento %s responde 404, mesmo sem vaga, e não vende',
  async (status) => {
    const id = await createPublishedEvent(t, organizer, { capacity: '1' });
    expect((await buyOnPartner(t, id)).statusCode).toBe(202);
    await t.pool.query('UPDATE events SET status = $2 WHERE id = $1', [id, status]);

    const response = await buyOnPartner(t, id);

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'event_not_available' });
    expect(await ticketRows(t, id)).toHaveLength(1);
  },
);

test('F04-03 evento inexistente ou com id mal formado responde 404', async () => {
  const before = await ticketCount();

  for (const id of ['evt_naoexiste000', 'nada', "x'%00", '%F0%9F%8E%AB', 'a'.repeat(500)]) {
    const response = await buyOnPartner(t, id);
    expect(response.statusCode, id).toBe(404);
    expect(response.json()).toEqual({ error: 'event_not_available' });
  }
  expect(await ticketCount()).toBe(before);
});

test('F04-03 evento sem vaga responde 409 e não cria ingresso', async () => {
  const id = await createPublishedEvent(t, organizer, { capacity: '1' });
  expect((await buyOnPartner(t, id)).statusCode).toBe(202);

  const response = await buyOnPartner(t, id);

  expect(response.statusCode).toBe(409);
  expect(response.json()).toEqual({ error: 'sold_out' });
  expect(await ticketRows(t, id)).toHaveLength(1);
});

test('F04-03 falha inesperada responde 500 em JSON, sem detalhe, e desfaz a compra', async () => {
  const id = await createPublishedEvent(t, organizer);
  await t.pool.query('ALTER TABLE gateway_requests RENAME TO gateway_offline');
  try {
    const response = await buyOnPartner(t, id);
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: 'internal_error' });
  } finally {
    await t.pool.query('ALTER TABLE gateway_offline RENAME TO gateway_requests');
  }
  expect(await ticketRows(t, id)).toEqual([]);
});
