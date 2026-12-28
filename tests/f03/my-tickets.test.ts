import { afterAll, beforeAll, expect, test } from 'vitest';
import { signUp, type TestApp, testApp } from '../support/app.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyOnWeb, insertTicket, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const myTickets = (cookie: string) => t.app.inject({ url: '/meus-ingressos', headers: { cookie } });

test('F03-07 lista evento, status e código, do mais novo ao mais antigo, só os próprios', async () => {
  const ana = await signUp(t, 'ana@example.com');
  const bia = await signUp(t, 'bia@example.com');
  const first = await createPublishedEvent(t, organizer, { name: 'Primeira compra' });
  const second = await createPublishedEvent(t, organizer, { name: 'Segunda compra' });
  const other = await createPublishedEvent(t, organizer, { name: 'Compra da Bia' });
  await buyOnWeb(t, ana, first);
  await buyOnWeb(t, bia, other);
  await buyOnWeb(t, ana, second);
  await insertTicket(t.pool, { eventId: other, status: 'confirmed' });

  const { statusCode, body } = await myTickets(ana);

  expect(statusCode).toBe(200);
  const articles = body.split('<article>').slice(1);
  expect(articles).toHaveLength(2);
  const [newest, oldest] = articles;
  expect(newest).toContain('Segunda compra');
  expect(newest).toContain('pendente');
  expect(newest).toContain((await ticketRows(t, second))[0].code);
  expect(oldest).toContain('Primeira compra');
  expect(oldest).toContain((await ticketRows(t, first))[0].code);
});

test.each([
  ['pending', 'pendente'],
  ['confirmed', 'confirmado'],
  ['declined', 'recusado'],
  ['cancelled', 'cancelado'],
  ['refunded', 'estornado'],
] as const)('F03-07 ingresso %s aparece como %s', async (status, label) => {
  const email = `${status}@example.com`;
  const cookie = await signUp(t, email);
  const { rows } = await t.pool.query('SELECT id FROM users WHERE email = $1', [email]);
  const eventId = await createPublishedEvent(t, organizer);
  await insertTicket(t.pool, { eventId, status, buyerId: rows[0].id });

  expect((await myTickets(cookie)).body).toContain(`Status: ${label}`);
});

test('F03-07 visitante vai para o login e organizador recebe 403', async () => {
  const visitor = await t.app.inject({ url: '/meus-ingressos' });
  expect(visitor.statusCode).toBe(303);
  expect(visitor.headers.location).toBe('/entrar');

  expect((await myTickets(organizer)).statusCode).toBe(403);
});

test('F03-23 participante sem ingresso vê que ainda não comprou', async () => {
  const cookie = await signUp(t, 'sem.compra@example.com');
  const empty = 'Você ainda não comprou ingressos';
  expect((await myTickets(cookie)).body).toContain(empty);

  await buyOnWeb(t, cookie, await createPublishedEvent(t, organizer));
  expect((await myTickets(cookie)).body).not.toContain(empty);
});
