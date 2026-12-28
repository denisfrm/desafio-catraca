import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createEventAs, createPublishedEvent, eventRow, postForm } from '../support/events.ts';
import { buyTicket, ticketRows } from '../support/tickets.ts';

let t: TestApp;
let cookie: string;

beforeAll(async () => {
  t = await testApp();
  cookie = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const manageUrl = (id: string) => `/organizador/eventos/${id}`;
const get = (url: string) => t.app.inject({ url, headers: { cookie } });
const confirm = (id: string) => postForm(t, `${manageUrl(id)}/cancelar`, cookie);
const statusesById = async (eventId: string) =>
  Object.fromEntries((await ticketRows(t, eventId)).map((row) => [row.id, row.status]));

test('F06-20 "Cancelar evento" abre uma confirmação que avisa e não cancela nada', async () => {
  const id = await createPublishedEvent(t, cookie, { name: 'Jazz <ao vivo>' });
  const ticket = await buyTicket(t, { eventId: id });
  const link = /<a href="([^"]+)">Cancelar evento<\/a>/.exec((await get(manageUrl(id))).body)?.[1];
  expect(link).toBe(`${manageUrl(id)}/cancelar`);

  const page = await get(String(link));

  expect(page.statusCode).toBe(200);
  expect(page.body).toContain('Jazz &lt;ao vivo&gt;');
  expect(page.body).toContain('irreversível');
  expect(page.body).toContain(`<form method="post" action="${link}">`);
  expect((await eventRow(t, id)).status).toBe('published');
  expect(await statusesById(id)).toEqual({ [ticket.id]: 'confirmed' });
});

test('F06-20 a gestão só oferece o cancelamento em evento publicado', async () => {
  const id = await createEventAs(t, cookie);
  expect((await get(manageUrl(id))).body).not.toContain('Cancelar evento');

  await postForm(t, `${manageUrl(id)}/publicar`, cookie);
  expect((await get(manageUrl(id))).body).toContain('Cancelar evento');

  await confirm(id);
  expect((await get(manageUrl(id))).body).not.toContain('Cancelar evento');
});

test('F06-01 confirmar cancela só este evento e volta para a gestão', async () => {
  const id = await createPublishedEvent(t, cookie);
  const other = await createPublishedEvent(t, cookie);
  const otherTicket = await buyTicket(t, { eventId: other });
  const before = await eventRow(t, id);

  const response = await confirm(id);

  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe(manageUrl(id));
  expect(await eventRow(t, id)).toEqual({ ...before, status: 'cancelled' });
  expect((await get(manageUrl(id))).body).toContain('<dd>Cancelado</dd>');
  expect((await eventRow(t, other)).status).toBe('published');
  expect(await statusesById(other)).toEqual({ [otherTicket.id]: 'confirmed' });
});

test('F06-01 rascunho não pode ser cancelado: 409 e nada muda', async () => {
  const id = await createEventAs(t, cookie);
  const before = await eventRow(t, id);

  expect((await confirm(id)).statusCode).toBe(409);
  expect((await get(`${manageUrl(id)}/cancelar`)).statusCode).toBe(409);

  expect(await eventRow(t, id)).toEqual(before);
});

test('F06-01 evento já cancelado não é cancelado de novo: 409 e nada muda', async () => {
  const id = await createPublishedEvent(t, cookie);
  await buyTicket(t, { eventId: id });
  await buyTicket(t, { eventId: id, status: 'pending' });
  await confirm(id);
  const event = await eventRow(t, id);
  const tickets = await ticketRows(t, id);

  expect((await confirm(id)).statusCode).toBe(409);

  expect(await eventRow(t, id)).toEqual(event);
  expect(await ticketRows(t, id)).toEqual(tickets);
});

test('F06-03 confirmados viram estornados, pendentes viram cancelados, recusados ficam', async () => {
  const eventId = await createPublishedEvent(t, cookie);
  const confirmed = await buyTicket(t, { eventId });
  const used = await buyTicket(t, { eventId, channel: 'web', buyerId: 'usr_participante' });
  await t.pool.query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [used.id]);
  const pending = await buyTicket(t, { eventId, status: 'pending' });
  const declined = await buyTicket(t, { eventId, status: 'declined' });
  const before = await ticketRows(t, eventId);

  expect((await confirm(eventId)).statusCode).toBe(303);

  // Já na resposta, sem esperar os 10 s. Código, valor pago e check-in continuam registrados.
  const expected: Record<string, string> = {
    [confirmed.id]: 'refunded',
    [used.id]: 'refunded',
    [pending.id]: 'cancelled',
    [declined.id]: 'declined',
  };
  expect(await ticketRows(t, eventId)).toEqual(
    before.map((row) => ({ ...row, status: expected[row.id] })),
  );
});
