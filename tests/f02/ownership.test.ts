import type { InjectOptions } from 'fastify';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { findOwned, publishEvent, updateEvent } from '../../src/events/events.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { createEventAs, eventRow, postForm, VALID_EVENT } from '../support/events.ts';

const MISSING = '/organizador/eventos/evt_naoexiste000';
const SECRET = { name: 'Evento secreto', location: 'Lugar secreto', capacity: '7319' };

let t: TestApp;
let b: string;
let participant: string;
let id: string;
let url: string;

beforeAll(async () => {
  t = await testApp();
  const a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  b = await t.loginAs('organizador.b@catraca.test', 'organizador-b');
  participant = await t.loginAs('participante@catraca.test', 'participante');
  id = await createEventAs(t, a, SECRET);
  url = `/organizador/eventos/${id}`;
});
afterAll(() => t.close());

const actions: [string, string, Record<string, string>][] = [
  ['edição válida', '', { ...VALID_EVENT, name: 'Invadido' }],
  ['edição inválida', '', { ...VALID_EVENT, name: '', capacity: '0' }],
  ['publicação', '/publicar', {}],
];

test('F02-09 a gestão de evento alheio responde igual à de evento inexistente', async () => {
  const headers = { cookie: b };
  const foreign = await t.app.inject({ url, headers });
  const missing = await t.app.inject({ url: MISSING, headers });

  expect(foreign.statusCode).toBe(404);
  expect(foreign.body).toBe(missing.body);
  for (const value of Object.values(SECRET)) expect(foreign.body).not.toContain(value);
});

test.each(actions)('F02-09 %s em evento alheio responde 404 sem efeito', async (...args) => {
  const [, path, fields] = args;
  const before = await eventRow(t, id);

  const foreign = await postForm(t, url + path, b, fields);
  const missing = await postForm(t, MISSING + path, b, fields);

  expect(foreign.statusCode).toBe(404);
  expect(foreign.body).toBe(missing.body);
  expect(await eventRow(t, id)).toEqual(before);
});

test.each(['published', 'cancelled'])(
  'F02-09 ações em evento alheio %s também respondem 404, nunca 409',
  async (status) => {
    await t.pool.query('UPDATE events SET status = $2 WHERE id = $1', [id, status]);
    const before = await eventRow(t, id);

    for (const [, path, fields] of actions) {
      expect((await postForm(t, url + path, b, fields)).statusCode).toBe(404);
    }
    expect(await eventRow(t, id)).toEqual(before);
    await t.pool.query("UPDATE events SET status = 'draft' WHERE id = $1", [id]);
  },
);

test('F02-09 as operações de domínio recusam quem não é dono', async () => {
  const before = await eventRow(t, id);
  const input = {
    name: 'Invadido',
    startsAt: new Date('2099-01-01T00:00:00Z'),
    location: 'x',
    capacity: 1,
    priceCents: 1,
  };

  expect(await findOwned(t.pool, 'usr_organizadorb', id)).toBeNull();
  expect(await updateEvent(t.pool, 'usr_organizadorb', id, input)).toBe('not_found');
  expect(await publishEvent(t.pool, 'usr_organizadorb', id)).toBe('not_found');
  expect(await eventRow(t, id)).toEqual(before);
});

test('F02-09 participante e visitante não veem nem mudam o evento', async () => {
  const before = await eventRow(t, id);
  const requests: InjectOptions[] = [
    { url },
    { method: 'POST', url, payload: { ...VALID_EVENT, name: 'Invadido' } },
    { method: 'POST', url: `${url}/publicar` },
  ];

  for (const request of requests) {
    const forbidden = await t.app.inject({ ...request, headers: { cookie: participant } });
    const visitor = await t.app.inject(request);

    expect(forbidden.statusCode).toBe(403);
    expect(visitor.statusCode).toBe(303);
    expect(visitor.headers.location).toBe('/entrar');
    for (const value of Object.values(SECRET)) {
      expect(forbidden.body + visitor.body).not.toContain(value);
    }
  }
  expect(await eventRow(t, id)).toEqual(before);
});

test.each(['EVT_ABC', 'evt_', "evt_a'--", 'evt_%00', 'x', 'evt_a%2Fb'])(
  'F02-09 id fora do formato (%s) é evento inexistente, na gestão e na vitrine',
  async (bad) => {
    const manage = await t.app.inject({
      url: `/organizador/eventos/${bad}`,
      headers: { cookie: b },
    });
    const publish = await postForm(t, `/organizador/eventos/${bad}/publicar`, b);

    expect(manage.statusCode).toBe(404);
    expect(publish.statusCode).toBe(404);
    expect((await t.app.inject({ url: `/eventos/${bad}` })).statusCode).toBe(404);
  },
);
