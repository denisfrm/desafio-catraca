import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { ADMITTED, checkInAs, INVALID, postCheckin, ticketByCode } from '../support/checkin.ts';
import { createEventAs, createPublishedEvent, postForm } from '../support/events.ts';
import { buyTicket } from '../support/tickets.ts';

let t: TestApp;
let a: string;
let eventId: string;

beforeAll(async () => {
  t = await testApp();
  a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  eventId = await createPublishedEvent(t, a);
});
afterAll(() => t.close());

const manage = async (id: string) =>
  (await t.app.inject({ url: `/organizador/eventos/${id}`, headers: { cookie: a } })).body;

test('F05-04 ingresso confirmado libera a entrada e registra o check-in, sem mudar o status', async () => {
  const { code } = await buyTicket(t, { eventId });
  const before = await ticketByCode(t, code);

  const response = await postCheckin(t, a, eventId, code);

  expect(response.statusCode).toBe(200);
  expect(response.body).toContain(ADMITTED);
  expect(response.body).toContain(code);
  const after = await ticketByCode(t, code);
  expect(after).toEqual({ ...before, checked_in_at: expect.any(Date) });
  expect(after.status).toBe('confirmed');
  expect(Math.abs(Date.now() - after.checked_in_at.getTime())).toBeLessThan(60_000);
});

test('F05-04 o check-in de um ingresso não marca os outros do evento', async () => {
  const used = await buyTicket(t, { eventId });
  const other = await buyTicket(t, { eventId });

  expect(await checkInAs(t, a, eventId, used.code)).toBe(ADMITTED);

  expect((await ticketByCode(t, other.code)).checked_in_at).toBeNull();
});

test('F05-04 a página de gestão tem o campo de check-in, menos em rascunho', async () => {
  const action = (id: string) => `action="/organizador/eventos/${id}/checkin"`;
  const draft = await createEventAs(t, a);

  const page = await manage(eventId);
  expect(page).toContain(action(eventId));
  expect(page).toContain('name="code"');
  expect(await manage(draft)).not.toContain(action(draft));
});

test.each([
  ['inexistente', 'ZZZZZZZZ'],
  ['vazio', ''],
  ['só com espaços', '   '],
  ['com caractere nulo', 'ABCD\0EFG'],
  ['com aspas', "' OR '1'='1"],
  ['curinga', '%'],
])('F05-01 código %s é inválido para o evento', async (_case, code) => {
  await buyTicket(t, { eventId });

  expect(await checkInAs(t, a, eventId, code)).toBe(INVALID);
});

test('F05-01 pedido sem o campo de código é inválido para o evento', async () => {
  const response = await postForm(t, `/organizador/eventos/${eventId}/checkin`, a);

  expect(response.statusCode).toBe(200);
  expect(response.body).toContain(INVALID);
});

test('F05-01 código de outro evento é inválido e continua valendo no evento dele', async () => {
  const other = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId: other });

  expect(await checkInAs(t, a, eventId, code)).toBe(INVALID);
  expect((await ticketByCode(t, code)).checked_in_at).toBeNull();
  expect(await checkInAs(t, a, other, code)).toBe(ADMITTED);
});

test('F05-01 o código informado volta escapado na página', async () => {
  const { body } = await postCheckin(t, a, eventId, '<script>x</script>');

  expect(body).toContain('&lt;script&gt;');
  expect(body).not.toContain('<script>');
});

test.each([
  ['minúsculas', (code: string) => code.toLowerCase()],
  ['espaços nas pontas', (code: string) => `  ${code}\t `],
  ['minúsculas e espaços', (code: string) => ` ${code.toLowerCase()} `],
])('F05-20 código com %s vale como o original', async (_case, typed) => {
  const { code } = await buyTicket(t, { eventId });

  expect(await checkInAs(t, a, eventId, typed(code))).toBe(ADMITTED);
  expect((await ticketByCode(t, code)).checked_in_at).not.toBeNull();
});
