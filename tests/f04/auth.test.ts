import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyOnPartner, PARTNER_KEY, partnerGet } from '../support/partner.ts';
import { insertTicket, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let eventId: string;
let ticketId: string;

beforeAll(async () => {
  t = await testApp();
  const organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  eventId = await createPublishedEvent(t, organizer);
  ticketId = await insertTicket(t.pool, { eventId, status: 'confirmed' });
});
afterAll(() => t.close());

const json = { 'content-type': 'application/json' };
const valid = '{"buyerEmail":"ana@example.com","cardNumber":"4000000000000001"}';

test.each<[string, Record<string, string>]>([
  ['sem chave', {}],
  ['com chave vazia', { 'x-api-key': '' }],
  ['com chave errada', { 'x-api-key': 'errada' }],
  ['com a chave em outra caixa', { 'x-api-key': PARTNER_KEY.toUpperCase() }],
])('F04-02 %s, toda rota responde 401 antes de olhar corpo e ids', async (_case, headers) => {
  const post = (id: string, payload: string) => ({
    method: 'POST' as const,
    url: `/api/partner/events/${id}/purchases`,
    headers: { ...headers, ...json },
    payload,
  });
  const requests = [
    { url: '/api/partner/events', headers },
    post(eventId, valid),
    post(eventId, '{quebrado'),
    post(eventId, 'x'.repeat(2 * 1024 * 1024)),
    post('evt_naoexiste000', valid),
    { url: `/api/partner/tickets/${ticketId}`, headers },
    { url: '/api/partner/tickets/tkt_nada', headers },
    { url: `/api/partner/tickets/${'a'.repeat(500)}`, headers },
    { url: '/api/partner/nada', headers },
  ];

  for (const request of requests) {
    const response = await t.app.inject(request);
    expect(response.statusCode, request.url).toBe(401);
    expect(response.json()).toEqual({ error: 'unauthorized' });
  }
  expect(await ticketRows(t, eventId)).toHaveLength(1);
});

test('F04-02 a sessão do organizador não substitui a chave', async () => {
  const cookie = await t.loginAs('organizador.a@catraca.test', 'organizador-a');

  const response = await t.app.inject({ url: '/api/partner/events', headers: { cookie } });

  expect(response.statusCode).toBe(401);
});

test('X-03 a chave da seed é aceita nas três rotas', async () => {
  expect((await partnerGet(t, '/events')).statusCode).toBe(200);
  expect((await buyOnPartner(t, eventId)).statusCode).toBe(202);
  expect((await partnerGet(t, `/tickets/${ticketId}`)).statusCode).toBe(200);
});

test('X-03 com a chave da seed, rota inexistente responde 404 em JSON', async () => {
  const response = await partnerGet(t, '/nada');

  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({ error: 'not_found' });
});
