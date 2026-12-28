import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createEventAs, createPublishedEvent, postForm } from '../support/events.ts';
import { partnerGet } from '../support/partner.ts';
import { insertTicket } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());
beforeEach(() => t.pool.query('TRUNCATE events CASCADE'));

test('F04-04 a listagem traz só os publicados, com exatamente os campos do contrato', async () => {
  await createEventAs(t, organizer, { name: 'Rascunho' });
  const cancelled = await createPublishedEvent(t, organizer, { name: 'Cancelado' });
  await t.pool.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [cancelled]);
  const id = await createPublishedEvent(t, organizer, {
    name: 'Jazz no "Porão" <b>',
    startsAt: '2099-01-20T21:00',
    price: '100,50',
    capacity: '6',
  });
  for (const status of ['pending', 'confirmed', 'declined', 'cancelled', 'refunded'] as const) {
    await insertTicket(t.pool, { eventId: id, status });
  }

  const response = await partnerGet(t, '/events');

  expect(response.statusCode).toBe(200);
  expect(response.headers['content-type']).toMatch(/^application\/json/);
  expect(response.json()).toEqual([
    {
      id,
      name: 'Jazz no "Porão" <b>',
      startsAt: '2099-01-20T21:00:00-03:00',
      priceCents: 10050,
      availableSeats: 4,
    },
  ]);
});

test('F04-04 sem evento à venda, a listagem é um array vazio', async () => {
  await createEventAs(t, organizer);

  const response = await partnerGet(t, '/events');

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual([]);
});

test('F04-04 evento esgotado ou já iniciado continua na listagem', async () => {
  const id = await createPublishedEvent(t, organizer, { capacity: '1' });
  await insertTicket(t.pool, { eventId: id, status: 'confirmed' });
  await t.pool.query("UPDATE events SET starts_at = now() - interval '1 day' WHERE id = $1", [id]);

  expect((await partnerGet(t, '/events')).json()).toMatchObject([{ id, availableSeats: 0 }]);
});

test('X-05 publicar na gestão põe o evento na API com o preço e as vagas da vitrine', async () => {
  const id = await createEventAs(t, organizer, { price: '1350,00', capacity: '7' });
  expect((await partnerGet(t, '/events')).json()).toEqual([]);

  await postForm(t, `/organizador/eventos/${id}/publicar`, organizer);
  await insertTicket(t.pool, { eventId: id, status: 'pending' });

  expect((await partnerGet(t, '/events')).json()).toMatchObject([
    { id, priceCents: 135000, availableSeats: 6 },
  ]);
  const showcase = (await t.app.inject({ url: '/' })).body;
  expect(showcase).toContain('R$ 1.350,00');
  expect(showcase).toContain('Vagas disponíveis: 6');
});
