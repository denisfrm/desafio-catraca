import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { dashboardAs, EMPTY_DASHBOARD } from '../support/dashboard.ts';
import { createEventAs, createPublishedEvent, postForm, VALID_EVENT } from '../support/events.ts';
import { buyTicket, insertTicket, type TicketStatus } from '../support/tickets.ts';

let t: TestApp;
let cookie: string;

beforeAll(async () => {
  t = await testApp();
  cookie = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

test('F07-01 cada número segue a definição de R12, com todos os status misturados', async () => {
  const eventId = await createPublishedEvent(t, cookie, { capacity: '20' });
  const other = await createPublishedEvent(t, cookie);
  await buyTicket(t, { eventId: other });
  // Quantidades diferentes por status, para uma troca entre eles aparecer.
  const amounts: [TicketStatus, number][] = [
    ['confirmed', 5],
    ['pending', 3],
    ['declined', 4],
    ['cancelled', 6],
    ['refunded', 7],
  ];
  for (const [status, amount] of amounts) {
    const ids: string[] = [];
    for (let i = 0; i < amount; i++) ids.push(await insertTicket(t.pool, { eventId, status }));
    if (status === 'confirmed' || status === 'refunded') {
      const used = ids.slice(0, 2);
      await t.pool.query('UPDATE tickets SET checked_in_at = now() WHERE id = ANY($1)', [used]);
    }
  }

  expect(await dashboardAs(t, cookie, eventId)).toEqual({
    Confirmados: '5',
    Pendentes: '3',
    'Check-ins': '2',
    'Vagas disponíveis': '12',
    Receita: 'R$ 500,00',
    Estornados: '7',
  });
});

test('F07-01 cada rótulo aparece uma única vez na página de gestão', async () => {
  const eventId = await createPublishedEvent(t, cookie);
  const url = `/organizador/eventos/${eventId}`;

  const { body } = await t.app.inject({ url, headers: { cookie } });

  for (const label of Object.keys(EMPTY_DASHBOARD)) {
    expect(body.split(`<dt>${label}</dt>`)).toHaveLength(2);
  }
});

test('F07-02 a receita sai no formato R$ 1.350,00, com espaço comum', async () => {
  const eventId = await createPublishedEvent(t, cookie);
  for (const priceCents of [100000, 34999, 1]) {
    await insertTicket(t.pool, { eventId, status: 'confirmed', priceCents });
  }

  expect((await dashboardAs(t, cookie, eventId)).Receita).toBe('R$ 1.350,00');
});

test('F07-02 a soma passa do maior inteiro de 32 bits sem erro', async () => {
  const eventId = await createPublishedEvent(t, cookie);
  for (let i = 0; i < 25; i++) {
    await insertTicket(t.pool, { eventId, status: 'confirmed', priceCents: 100_000_000 });
  }

  expect((await dashboardAs(t, cookie, eventId)).Receita).toBe('R$ 25.000.000,00');
});

test('F07-03 sem vendas, rascunho e publicado mostram zeros e a lotação inteira', async () => {
  const expected = { ...EMPTY_DASHBOARD, 'Vagas disponíveis': '5' };
  const eventId = await createEventAs(t, cookie, { capacity: '5' });
  expect(await dashboardAs(t, cookie, eventId)).toEqual(expected);

  await postForm(t, `/organizador/eventos/${eventId}/publicar`, cookie);
  expect(await dashboardAs(t, cookie, eventId)).toEqual(expected);
});

test('X-12 a receita soma o preço de cada compra, sem pendente nem recusado', async () => {
  const eventId = await createPublishedEvent(t, cookie, { capacity: '10', price: '100,00' });
  await buyTicket(t, { eventId });
  await buyTicket(t, { eventId });
  const raised = { ...VALID_EVENT, capacity: '10', price: '150,00' };
  const edit = await postForm(t, `/organizador/eventos/${eventId}`, cookie, raised);
  expect(edit.statusCode).toBe(303);
  await buyTicket(t, { eventId });
  await buyTicket(t, { eventId, status: 'pending' });
  await buyTicket(t, { eventId, status: 'declined' });

  expect(await dashboardAs(t, cookie, eventId)).toEqual({
    Confirmados: '3',
    Pendentes: '1',
    'Check-ins': '0',
    'Vagas disponíveis': '6',
    Receita: 'R$ 350,00',
    Estornados: '0',
  });
});
