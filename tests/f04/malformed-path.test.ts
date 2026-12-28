import { afterAll, beforeAll, expect, test } from 'vitest';
import { publicRoutes } from '../../src/app.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyOnPartner, partnerGet, VALID_PURCHASE } from '../support/partner.ts';
import { insertTicket } from '../support/tickets.ts';

let t: TestApp;
let ticketId: string;

beforeAll(async () => {
  publicRoutes.push((scope) => {
    scope.get<{ Params: { id: string } }>('/sonda/:id', (request) => ({
      id: request.params.id,
      query: request.query,
    }));
  });
  t = await testApp();
  const organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  const eventId = await createPublishedEvent(t, organizer);
  ticketId = await insertTicket(t.pool, { eventId, status: 'confirmed' });
});
afterAll(() => t.close());

const MALFORMED = ['%FF', '%zz', '%', '%C3', 'tkt_%25%FF', '%FF?a=%zz'];

test.each(MALFORMED)('F04-02 id mal codificado "%s" sem chave válida responde 401', async (id) => {
  const [path, query = ''] = id.split('?');
  for (const headers of [{}, { 'x-api-key': 'errada' }]) {
    for (const request of [
      { url: `/api/partner/tickets/${id}`, headers },
      {
        method: 'POST' as const,
        url: `/api/partner/events/${path}/purchases?${query}`,
        headers,
        payload: VALID_PURCHASE,
      },
    ]) {
      const response = await t.app.inject(request);
      expect(response.statusCode, request.url).toBe(401);
      expect(response.json()).toEqual({ error: 'unauthorized' });
    }
  }
});

test.each(MALFORMED)('F04-05 consulta com id mal codificado "%s" responde 404', async (id) => {
  const response = await partnerGet(t, `/tickets/${id}`);

  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({ error: 'ticket_not_found' });
});

test.each(['%FF', '%zz'])(
  'F04-03 compra com id mal codificado "%s" responde 422 ou 404, conforme o corpo',
  async (id) => {
    const invalid = await buyOnPartner(t, id, {});
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json()).toEqual({ error: 'invalid_request' });

    const valid = await buyOnPartner(t, id);
    expect(valid.statusCode).toBe(404);
    expect(valid.json()).toEqual({ error: 'event_not_available' });
  },
);

test('F04-05 id bem codificado e query string mal codificada não atrapalham a consulta', async () => {
  for (const path of [ticketId, ticketId.replace('t', '%74'), `${ticketId}?a=%zz`]) {
    const response = await partnerGet(t, `/tickets/${path}`);
    expect(response.statusCode, path).toBe(200);
    expect(response.json().ticketId).toBe(ticketId);
  }
});

test.each([
  ['caf%C3%A9', 'café', {}],
  ['a%2Fb%25c', 'a/b%c', {}],
  ['%00', '\0', {}],
  ['%25FF?b=x%2Fy%20z&c=/%25', '%FF', { b: 'x/y z', c: '/%' }],
  ['%FF?b=x%2Fy%20z', '%FF', { b: 'x/y z' }],
])('F04-05 "%s" chega à rota com id e query string íntegros', async (path, id, query) => {
  const response = await t.app.inject({ url: `/sonda/${path}` });

  expect(response.json()).toEqual({ id, query });
});
