import { afterAll, beforeAll, expect, test } from 'vitest';
import { withTx } from '../../src/db.ts';
import { lockEvent, seatsOf } from '../../src/events/events.ts';
import { purchaseTicket } from '../../src/tickets/purchase.ts';
import { type TestApp, testApp } from '../support/app.ts';
import {
  blockedQueries,
  createEventAs,
  createPublishedEvent,
  eventRow,
  postForm,
  VALID_EVENT,
} from '../support/events.ts';
import { buyOnWeb, CARDS, insertTicket, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let organizer: string;
let participant: string;

beforeAll(async () => {
  t = await testApp();
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  participant = await t.loginAs('participante@catraca.test', 'participante');
});
afterAll(() => t.close());

const visit = (id: string, cookie = '') =>
  t.app.inject({ url: `/eventos/${id}`, headers: { cookie } });
const edit = (id: string, fields: Partial<typeof VALID_EVENT>) =>
  postForm(t, `/organizador/eventos/${id}`, organizer, { ...VALID_EVENT, ...fields });

test('F03-05 sem vaga, a página já aberta recebe 409 e a página nova não tem formulário', async () => {
  const id = await createPublishedEvent(t, organizer, { capacity: '1' });
  expect((await visit(id, participant)).body).toContain('name="cardNumber"');
  expect((await visit(id)).body).toContain('Entre para comprar');
  expect((await buyOnWeb(t, participant, id)).statusCode).toBe(303);

  const late = await buyOnWeb(t, participant, id);

  expect(late.statusCode).toBe(409);
  expect(late.body).toContain('Ingressos esgotados');
  expect(await ticketRows(t, id)).toHaveLength(1);
  for (const { body } of [late, await visit(id, participant), await visit(id)]) {
    expect(body).toContain('Ingressos esgotados');
    expect(body).not.toContain('name="cardNumber"');
    expect(body).not.toContain('Entre para comprar');
  }
});

test('F03-08 cada ingresso guarda o preço vigente na compra', async () => {
  const id = await createPublishedEvent(t, organizer, { price: '100,00' });
  await buyOnWeb(t, participant, id);

  expect((await edit(id, { price: '150,00' })).statusCode).toBe(303);
  await buyOnWeb(t, participant, id);

  expect((await ticketRows(t, id)).map((row) => row.price_cents)).toEqual([10000, 15000]);
});

test('F03-08 compra que espera uma mudança de preço paga o preço novo', async () => {
  const id = await createPublishedEvent(t, organizer, { price: '100,00' });
  let purchase: ReturnType<typeof buyOnWeb> | undefined;

  await withTx(t.pool, async (tx) => {
    await lockEvent(tx, id);
    purchase = buyOnWeb(t, participant, id);
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    await tx.query('UPDATE events SET price_cents = 15000 WHERE id = $1', [id]);
  });

  expect((await purchase)?.statusCode).toBe(303);
  expect((await ticketRows(t, id))[0].price_cents).toBe(15000);
});

test('F03-10 visitante vai para o login e organizador recebe 403, sem criar ingresso', async () => {
  const id = await createPublishedEvent(t, organizer);

  const visitor = await buyOnWeb(t, '', id);
  expect(visitor.statusCode).toBe(303);
  expect(visitor.headers.location).toBe('/entrar');

  expect((await buyOnWeb(t, organizer, id)).statusCode).toBe(403);
  expect((await visit(id, organizer)).body).not.toContain('name="cardNumber"');
  expect(await ticketRows(t, id)).toEqual([]);
});

test.each(['draft', 'cancelled'])('F03-10 evento %s responde 404 e não vende', async (status) => {
  const id = await createEventAs(t, organizer, { name: 'Fora de venda' });
  await t.pool.query('UPDATE events SET status = $2 WHERE id = $1', [id, status]);

  for (const card of [CARDS.approved, 'inválido']) {
    const response = await buyOnWeb(t, participant, id, card);
    expect(response.statusCode).toBe(404);
    expect(response.body).not.toContain('Fora de venda');
  }
  expect(await ticketRows(t, id)).toEqual([]);
});

test('F03-10 evento inexistente responde 404 e não cria ingresso', async () => {
  const count = async () => (await t.pool.query('SELECT count(*) FROM tickets')).rows[0].count;
  const before = await count();

  for (const id of ['evt_naoexiste000', "x'%00", '%F0%9F%8E%AB']) {
    expect((await buyOnWeb(t, participant, id)).statusCode).toBe(404);
  }
  expect(await count()).toBe(before);
});

test('F03-10 compra que espera um cancelamento em andamento é recusada', async () => {
  const id = await createPublishedEvent(t, organizer);
  let purchase: ReturnType<typeof buyOnWeb> | undefined;

  await withTx(t.pool, async (tx) => {
    await lockEvent(tx, id);
    purchase = buyOnWeb(t, participant, id);
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    await tx.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [id]);
  });

  expect((await purchase)?.statusCode).toBe(404);
  expect(await ticketRows(t, id)).toEqual([]);
});

test('F03-21 duas compras do mesmo participante criam dois ingressos com códigos diferentes', async () => {
  const id = await createPublishedEvent(t, organizer);

  await buyOnWeb(t, participant, id);
  await buyOnWeb(t, participant, id);

  const rows = await ticketRows(t, id);
  expect(rows.map((row) => row.buyer_id)).toEqual(['usr_participante', 'usr_participante']);
  expect(new Set(rows.map((row) => row.code)).size).toBe(2);
  for (const { code } of rows) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
});

test('F03-21 código sorteado que já existe é trocado por outro, sem falhar a compra', async () => {
  const id = await createPublishedEvent(t, organizer);
  const taken = await insertTicket(t.pool, { eventId: id, status: 'confirmed' });
  // Só a primeira inserção sai com o código que já existe.
  await t.pool.query(`
    CREATE SEQUENCE attempts;
    CREATE FUNCTION repeat_code() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF nextval('attempts') = 1 THEN
        NEW.code := (SELECT code FROM tickets WHERE id = '${taken}');
      END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER repeat_code BEFORE INSERT ON tickets
      FOR EACH ROW EXECUTE FUNCTION repeat_code();`);
  try {
    expect((await buyOnWeb(t, participant, id)).statusCode).toBe(303);
    const { rows } = await t.pool.query('SELECT last_value::int AS n FROM attempts');
    expect(rows[0].n).toBe(2);
  } finally {
    await t.pool.query('DROP FUNCTION repeat_code CASCADE; DROP SEQUENCE attempts');
  }

  const codes = (await ticketRows(t, id)).map((row) => row.code);
  expect(codes).toHaveLength(2);
  expect(new Set(codes).size).toBe(2);
});

test('F03-01 falha ao registrar o pedido no gateway desfaz o ingresso', async () => {
  const eventId = await createPublishedEvent(t, organizer);
  const input = {
    eventId,
    channel: 'web' as const,
    buyerId: 'usr_participante',
    buyerEmail: 'participante@catraca.test',
    cardNumber: CARDS.approved,
  };
  const broken = { submit: () => Promise.reject(new Error('gateway unavailable')) };

  await expect(purchaseTicket(t.pool, input, broken)).rejects.toThrow('gateway unavailable');

  expect(await ticketRows(t, eventId)).toEqual([]);
});

test('X-04 aumentar a lotação libera nova compra, e reduzir abaixo do vendido é rejeitado', async () => {
  const id = await createPublishedEvent(t, organizer, { capacity: '1' });
  await buyOnWeb(t, participant, id);
  expect((await buyOnWeb(t, participant, id)).statusCode).toBe(409);

  expect((await edit(id, { capacity: '2' })).statusCode).toBe(303);
  expect((await buyOnWeb(t, participant, id)).statusCode).toBe(303);

  expect((await edit(id, { capacity: '1' })).statusCode).toBe(422);
  expect((await eventRow(t, id)).capacity).toBe(2);
  expect(await seatsOf(t.pool, id)).toEqual({ occupied: 2, available: 0 });
});
