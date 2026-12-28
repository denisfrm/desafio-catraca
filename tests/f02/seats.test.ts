import { afterAll, beforeAll, expect, test } from 'vitest';
import { withTx } from '../../src/db.ts';
import { findOnSale, findOwned, listOnSale, lockEvent, seatsOf } from '../../src/events/events.ts';
import { type TestApp, testApp } from '../support/app.ts';
import {
  blockedQueries,
  createEventAs,
  eventRow,
  postForm,
  VALID_EVENT,
} from '../support/events.ts';
import { insertTicket, type TicketStatus } from '../support/tickets.ts';

let t: TestApp;
let cookie: string;

beforeAll(async () => {
  t = await testApp();
  cookie = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const ALL: TicketStatus[] = ['pending', 'confirmed', 'declined', 'cancelled', 'refunded'];

async function eventWith(capacity: string, tickets: TicketStatus[]) {
  const id = await createEventAs(t, cookie, { capacity });
  await postForm(t, `/organizador/eventos/${id}/publicar`, cookie);
  for (const status of tickets) await insertTicket(t.pool, { eventId: id, status });
  return id;
}

const edit = (id: string, fields: Partial<typeof VALID_EVENT>) =>
  postForm(t, `/organizador/eventos/${id}`, cookie, { ...VALID_EVENT, ...fields });

test('F02-05 só pendentes e confirmados ocupam vaga, igual em toda consulta e página', async () => {
  const id = await eventWith('5', ALL);
  await eventWith('5', ['confirmed']);
  const expected = { occupied: 2, available: 3 };

  expect(await seatsOf(t.pool, id)).toEqual(expected);
  expect(await findOnSale(t.pool, id)).toMatchObject(expected);
  expect(await findOwned(t.pool, 'usr_organizadora', id)).toMatchObject(expected);
  expect((await listOnSale(t.pool)).find((event) => event.id === id)).toMatchObject(expected);

  const article = (await t.app.inject({ url: '/' })).body
    .split('<article>')
    .find((part) => part.includes(id));
  expect(article).toContain('Vagas disponíveis: 3');
  const manage = await t.app.inject({ url: `/organizador/eventos/${id}`, headers: { cookie } });
  expect(manage.body).toContain('<dt>Vagas disponíveis</dt><dd>3</dd>');
});

test('F02-05 evento cancelado tem zero vagas, mesmo com lotação livre', async () => {
  const id = await eventWith('5', ['refunded', 'cancelled']);
  await t.pool.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [id]);

  expect((await seatsOf(t.pool, id)).available).toBe(0);
  const manage = await t.app.inject({ url: `/organizador/eventos/${id}`, headers: { cookie } });
  expect(manage.body).toContain('<dt>Vagas disponíveis</dt><dd>0</dd>');
});

test('F02-06 lotação abaixo das ocupadas não grava nada; igual e maior são aceitas', async () => {
  const id = await eventWith('5', ALL);
  const before = await eventRow(t, id);

  const below = await edit(id, { capacity: '1', name: 'Outro nome', price: '7' });
  expect(below.statusCode).toBe(422);
  expect(below.body).toContain('A lotação não pode ser menor que as vagas ocupadas (2)');
  expect(below.body).toContain('value="Outro nome"');
  expect(await eventRow(t, id)).toEqual(before);

  expect((await edit(id, { capacity: '2' })).statusCode).toBe(303);
  expect((await eventRow(t, id)).capacity).toBe(2);
  expect((await seatsOf(t.pool, id)).available).toBe(0);

  expect((await edit(id, { capacity: '3' })).statusCode).toBe(303);
  expect((await eventRow(t, id)).capacity).toBe(3);
  expect((await seatsOf(t.pool, id)).available).toBe(1);
});

test('F02-06 redução simultânea a uma venda espera por ela e conta a vaga vendida', async () => {
  const id = await eventWith('2', ['confirmed']);
  let reduction: ReturnType<typeof edit> | undefined;

  await withTx(t.pool, async (tx) => {
    expect((await lockEvent(tx, id))?.capacity).toBe(2);
    reduction = edit(id, { capacity: '1' });
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    await insertTicket(tx, { eventId: id, status: 'pending' });
  });

  expect((await reduction)?.statusCode).toBe(422);
  expect((await eventRow(t, id)).capacity).toBe(2);
  expect(await seatsOf(t.pool, id)).toEqual({ occupied: 2, available: 0 });
});
