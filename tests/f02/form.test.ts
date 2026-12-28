import { afterAll, beforeAll, expect, test } from 'vitest';
import { formatDateTime } from '../../src/web/format.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { createEventAs, eventRow, postForm, VALID_EVENT } from '../support/events.ts';

let t: TestApp;
let cookie: string;

beforeAll(async () => {
  t = await testApp();
  cookie = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const DAY = 24 * 60 * 60 * 1000;
const localDaysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY - 3 * 60 * 60 * 1000).toISOString().slice(0, 16);

const countEvents = async () =>
  (await t.pool.query('SELECT count(*)::int AS n FROM events')).rows[0].n;

const errorCount = (body: string) => body.match(/role="alert"/g)?.length ?? 0;

/** Envia a mudança ao criar e ao editar, e confere que nada foi gravado. */
async function expectRejected(change: Record<string, string>) {
  const id = await createEventAs(t, cookie, { name: 'Original' });
  const before = { row: await eventRow(t, id), count: await countEvents() };
  const fields = { ...VALID_EVENT, name: 'Alterado', ...change };

  const bodies: string[] = [];
  for (const url of ['/organizador/eventos', `/organizador/eventos/${id}`]) {
    const response = await postForm(t, url, cookie, fields);
    expect(response.statusCode).toBe(422);
    bodies.push(response.body);
  }
  expect({ row: await eventRow(t, id), count: await countEvents() }).toEqual(before);
  return bodies;
}

test.each([
  ['nome vazio', { name: '' }],
  ['nome só com espaços', { name: '   ' }],
  ['nome com caractere nulo', { name: 'a\0b' }],
  ['local vazio', { location: '' }],
  ['local com caractere nulo', { location: '\0' }],
  ['data vazia', { startsAt: '' }],
  ['data inexistente', { startsAt: '2099-02-30T10:00' }],
  ['data de ontem', { startsAt: localDaysFromNow(-1) }],
  ['data no minuto atual', { startsAt: localDaysFromNow(0) }],
  ['lotação vazia', { capacity: '' }],
  ['lotação 0', { capacity: '0' }],
  ['lotação -1', { capacity: '-1' }],
  ['lotação 1.5', { capacity: '1.5' }],
  ['lotação 1e3', { capacity: '1e3' }],
  ['lotação acima do teto', { capacity: '1000001' }],
  ['lotação gigante', { capacity: '99999999999' }],
  ['preço vazio', { price: '' }],
  ['preço 0', { price: '0' }],
  ['preço 0,00', { price: '0,00' }],
  ['preço -5', { price: '-5' }],
  ['preço em texto', { price: 'cem' }],
  ['preço acima do teto', { price: '1000000,01' }],
  ['preço gigante', { price: '99999999999' }],
])('F02-02 F02-23 %s é rejeitado ao criar e ao editar, com uma mensagem', async (_case, change) => {
  for (const body of await expectRejected(change)) expect(errorCount(body)).toBe(1);
});

test.each(['name', 'location'])('F02-20 %s aceita 200 caracteres e rejeita 201', async (field) => {
  for (const body of await expectRejected({ [field]: 'x'.repeat(201) })) {
    expect(body).toContain('Use até 200 caracteres');
  }

  const id = await createEventAs(t, cookie, { [field]: 'é'.repeat(200) });
  expect((await eventRow(t, id))[field]).toBe('é'.repeat(200));
});

test('F02-02 lotação e preço nos limites e data de amanhã são aceitos', async () => {
  const lowest = await createEventAs(t, cookie, {
    capacity: '1',
    price: '0,01',
    startsAt: localDaysFromNow(1),
  });
  const highest = await createEventAs(t, cookie, { capacity: '1000000', price: '1000000,00' });

  expect(await eventRow(t, lowest)).toMatchObject({ capacity: 1, price_cents: 1 });
  expect(await eventRow(t, highest)).toMatchObject({ capacity: 1000000, price_cents: 100000000 });
});

test('F02-21 a data digitada é guardada e exibida no horário de Brasília', async () => {
  const next = `${new Date().getUTCFullYear() + 1}-01-20T21:00`;
  const id = await createEventAs(t, cookie, { startsAt: next });

  const { starts_at } = await eventRow(t, id);
  expect(starts_at.toISOString()).toBe(new Date(`${next}:00-03:00`).toISOString());
  const page = await t.app.inject({ url: `/organizador/eventos/${id}`, headers: { cookie } });
  expect(page.body).toContain(`20/01/${next.slice(0, 4)} 21:00`);
  expect(page.body).toContain(`value="${next}"`);
});

test('F02-21 a última data que o formato permite não vira erro interno', async () => {
  const id = await createEventAs(t, cookie, { startsAt: '9999-12-31T23:59' });

  expect(formatDateTime((await eventRow(t, id)).starts_at)).toBe('31/12/9999 23:59');
});

test('F02-23 o formulário rejeitado volta com os valores digitados e um erro por campo', async () => {
  const typed = {
    name: `${'n'.repeat(201)}"><b>`,
    startsAt: '2001-01-01T10:00',
    location: 'Lugar digitado',
    capacity: '1.5',
    price: '1.000',
  };
  for (const body of await expectRejected(typed)) {
    expect(body).toContain(`value="${'n'.repeat(201)}&quot;&gt;&lt;b&gt;"`);
    for (const value of [typed.startsAt, typed.location, typed.capacity, typed.price]) {
      expect(body).toContain(`value="${value}"`);
    }
    expect(errorCount(body)).toBe(4);
  }
});

test('F02-23 formulário sem corpo é rejeitado com uma mensagem por campo', async () => {
  const response = await t.app.inject({
    method: 'POST',
    url: '/organizador/eventos',
    headers: { cookie },
  });

  expect(response.statusCode).toBe(422);
  expect(errorCount(response.body)).toBe(5);
});

test.each(['100', '100,00', '100.00'])('F02-24 preço %s vale 10000 centavos', async (price) => {
  const id = await createEventAs(t, cookie, { price });

  expect((await eventRow(t, id)).price_cents).toBe(10000);
  const page = await t.app.inject({ url: `/organizador/eventos/${id}`, headers: { cookie } });
  expect(page.body).toContain('R$ 100,00');
});

test('F02-24 preço com separador de milhar é rejeitado', async () => {
  await expectRejected({ price: '1.000' });
});
