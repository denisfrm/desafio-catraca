import { afterAll, beforeAll, expect, test } from 'vitest';
import { seatsOf } from '../../src/events/events.ts';
import { signUp, type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent, postForm } from '../support/events.ts';
import { buyOnWeb, CARDS, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;
let participant: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  participant = await t.loginAs('participante@catraca.test', 'participante');
});
afterAll(() => t.close());

test('F03-01 o formulário do evento cria um ingresso pendente, que já ocupa vaga', async () => {
  const id = await createPublishedEvent(t, organizer, { capacity: '3' });
  const page = await t.app.inject({ url: `/eventos/${id}`, headers: { cookie: participant } });
  expect(page.body).toContain(`action="/eventos/${id}/compras"`);
  expect(page.body).toContain('name="cardNumber"');

  const response = await buyOnWeb(t, participant, id, CARDS.approved);

  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe('/meus-ingressos');
  const rows = await ticketRows(t, id);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    status: 'pending',
    channel: 'web',
    buyer_id: 'usr_participante',
    buyer_email: 'participante@catraca.test',
    card_last4: '0001',
    price_cents: 10000,
    checked_in_at: null,
  });
  expect(await seatsOf(t.pool, id)).toEqual({ occupied: 1, available: 2 });
});

test.each([
  ['com 15 dígitos', '400000000000001'],
  ['com 17 dígitos', '40000000000000001'],
  ['com letra', '400000000000000a'],
  ['com espaços', '4000 0000 0000 0001'],
  ['com espaço na ponta', ' 4000000000000001'],
  ['com quebra de linha', '4000000000000001\n'],
  ['com dígitos de outro alfabeto', '٤٠٠٠٠٠٠٠٠٠٠٠٠٠٠١'],
  ['vazio', ''],
])('F03-02 cartão %s responde 422 e não cria ingresso', async (_case, card) => {
  const id = await createPublishedEvent(t, organizer);

  const response = await buyOnWeb(t, participant, id, card);

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain('O número do cartão precisa ter exatamente 16 dígitos');
  expect(response.body).toContain('name="cardNumber"');
  expect(await ticketRows(t, id)).toEqual([]);
});

test('F03-02 compra sem o campo do cartão responde 422 e não cria ingresso', async () => {
  const id = await createPublishedEvent(t, organizer);

  expect((await postForm(t, `/eventos/${id}/compras`, participant)).statusCode).toBe(422);
  expect(await ticketRows(t, id)).toEqual([]);
});

test('X-02 conta recém-criada compra e só ela vê o ingresso', async () => {
  const id = await createPublishedEvent(t, organizer, { name: 'Só da conta nova' });
  const newcomer = await signUp(t, 'nova@example.com');

  expect((await buyOnWeb(t, newcomer, id)).statusCode).toBe(303);

  const [{ code }] = await ticketRows(t, id);
  const tickets = async (cookie: string) =>
    (await t.app.inject({ url: '/meus-ingressos', headers: { cookie } })).body;
  expect(await tickets(newcomer)).toContain('Só da conta nova');
  expect(await tickets(newcomer)).toContain(code);
  expect(await tickets(participant)).not.toContain('Só da conta nova');
  expect(await tickets(participant)).not.toContain(code);
});
