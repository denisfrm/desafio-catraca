import type { InjectOptions } from 'fastify';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { cancelEvent } from '../../src/cancellation/cancel.ts';
import { type TestApp, testApp } from '../support/app.ts';
import {
  createEventAs,
  createPublishedEvent,
  eventRow,
  postForm,
  VALID_EVENT,
} from '../support/events.ts';
import { buyOnWeb, buyTicket, ticketRows } from '../support/tickets.ts';

const MISSING = '/organizador/eventos/evt_naoexiste000/cancelar';

let t: TestApp;
let a: string;
let b: string;
let participant: string;

beforeAll(async () => {
  t = await testApp();
  a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  b = await t.loginAs('organizador.b@catraca.test', 'organizador-b');
  participant = await t.loginAs('participante@catraca.test', 'participante');
});
afterAll(() => t.close());

const manageUrl = (id: string) => `/organizador/eventos/${id}`;
const get = (url: string, cookie = '') => t.app.inject({ url, headers: { cookie } });
const cancel = (id: string, cookie = a) => postForm(t, `${manageUrl(id)}/cancelar`, cookie);

async function cancelledEvent(name = VALID_EVENT.name): Promise<string> {
  const id = await createPublishedEvent(t, a, { name });
  expect((await cancel(id)).statusCode).toBe(303);
  return id;
}

test('F06-02 compra com a página já aberta é recusada e não cria ingresso', async () => {
  const id = await createPublishedEvent(t, a);
  expect((await get(`/eventos/${id}`, participant)).body).toContain(
    `action="/eventos/${id}/compras"`,
  );
  await cancel(id);

  expect((await buyOnWeb(t, participant, id)).statusCode).toBe(404);
  expect((await buyOnWeb(t, participant, id, '123')).statusCode).toBe(404);

  expect(await ticketRows(t, id)).toEqual([]);
});

test('F06-02 evento cancelado sai da vitrine e da página pública', async () => {
  const id = await createPublishedEvent(t, a, { name: 'Some da vitrine' });
  expect((await get('/')).body).toContain('Some da vitrine');

  await cancel(id);

  expect((await get('/')).body).not.toContain('Some da vitrine');
  const page = await get(`/eventos/${id}`);
  expect(page.statusCode).toBe(404);
  expect(page.body).not.toContain('Some da vitrine');
});

test('F06-02 a gestão do cancelado não edita, não publica e não reativa', async () => {
  const id = await cancelledEvent();
  const before = await eventRow(t, id);
  const edits = [
    { ...VALID_EVENT, name: 'Editado' },
    { ...VALID_EVENT, name: '' },
    { ...VALID_EVENT, status: 'published' },
  ];

  for (const edit of edits)
    expect((await postForm(t, manageUrl(id), a, edit)).statusCode).toBe(409);
  expect((await postForm(t, `${manageUrl(id)}/publicar`, a)).statusCode).toBe(409);

  expect(await eventRow(t, id)).toEqual(before);
  const page = (await get(manageUrl(id), a)).body;
  expect(page).not.toContain('Editar evento');
  expect(page).not.toContain(`action="${manageUrl(id)}"`);
  expect(page).not.toContain('/publicar"');
  for (const field of Object.keys(VALID_EVENT)) expect(page).not.toContain(`name="${field}"`);
});

test('X-09 cancelar tira da vitrine, zera as vagas e recusa a edição que estava aberta', async () => {
  const id = await createPublishedEvent(t, a, { name: 'Aberto em outra aba', capacity: '7' });
  await buyTicket(t, { eventId: id });
  const open = (await get(manageUrl(id), a)).body;
  expect(open).toContain('<dt>Vagas disponíveis</dt><dd>6</dd>');
  expect(open).toContain(`action="${manageUrl(id)}"`);
  expect((await get('/')).body).toContain('Aberto em outra aba');

  await cancel(id);
  const cancelled = await eventRow(t, id);
  const saved = await postForm(t, manageUrl(id), a, { ...VALID_EVENT, name: 'Salvo tarde' });

  expect(saved.statusCode).toBe(409);
  expect(saved.body).toContain('Evento cancelado não pode ser editado');
  expect(await eventRow(t, id)).toEqual(cancelled);
  expect(cancelled).toMatchObject({ name: 'Aberto em outra aba', status: 'cancelled' });
  expect((await get('/')).body).not.toContain('Aberto em outra aba');
  expect((await get(manageUrl(id), a)).body).toContain('<dt>Vagas disponíveis</dt><dd>0</dd>');
});

test('F06-21 outro organizador recebe o 404 de evento inexistente, em qualquer estado', async () => {
  const draft = await createEventAs(t, a, { name: 'Evento secreto' });
  const published = await createPublishedEvent(t, a, { name: 'Evento secreto' });
  const cancelled = await cancelledEvent('Evento secreto');
  await buyTicket(t, { eventId: published });
  const state = async (id: string) => [await eventRow(t, id), await ticketRows(t, id)];
  const missing = await postForm(t, MISSING, b);
  expect(missing.statusCode).toBe(404);

  for (const id of [draft, published, cancelled]) {
    const before = await state(id);
    for (const response of [await cancel(id, b), await get(`${manageUrl(id)}/cancelar`, b)]) {
      expect(response.statusCode).toBe(404);
      expect(response.body).toBe(missing.body);
    }
    expect(await cancelEvent(t.pool, 'usr_organizadorb', id)).toBe('not_found');
    expect(await state(id)).toEqual(before);
  }
});

test('F06-21 participante recebe 403 e visitante vai para o login, sem efeito', async () => {
  const id = await createPublishedEvent(t, a, { name: 'Evento secreto' });
  await buyTicket(t, { eventId: id });
  const before = [await eventRow(t, id), await ticketRows(t, id)];
  const url = `${manageUrl(id)}/cancelar`;
  const requests: InjectOptions[] = [{ url }, { method: 'POST', url }];

  for (const request of requests) {
    const forbidden = await t.app.inject({ ...request, headers: { cookie: participant } });
    const visitor = await t.app.inject(request);

    expect(forbidden.statusCode).toBe(403);
    expect(visitor.statusCode).toBe(303);
    expect(visitor.headers.location).toBe('/entrar');
    expect(forbidden.body + visitor.body).not.toContain('Evento secreto');
  }
  expect([await eventRow(t, id), await ticketRows(t, id)]).toEqual(before);
});

test.each(['EVT_ABC', "evt_a'--", 'evt_%00', 'evt_naoexiste000'])(
  'F06-21 cancelar id inexistente ou fora do formato (%s) responde 404',
  async (id) => {
    expect((await cancel(id)).statusCode).toBe(404);
    expect((await get(`${manageUrl(id)}/cancelar`, a)).statusCode).toBe(404);
  },
);
