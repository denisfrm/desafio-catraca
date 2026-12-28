import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { ADMITTED, ALREADY_USED, checkInAs } from '../support/checkin.ts';
import { dashboardAs, EMPTY_DASHBOARD } from '../support/dashboard.ts';
import { createPublishedEvent, postForm, VALID_EVENT } from '../support/events.ts';
import { buyOnPartner } from '../support/partner.ts';
import { answerNow, buyOnWeb, buyTicket, ticketRows } from '../support/tickets.ts';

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
const get = (url: string, cookie: string) => t.app.inject({ url, headers: { cookie } });

test('X-11 mudar a lotação na gestão muda as vagas disponíveis do painel', async () => {
  const eventId = await createPublishedEvent(t, a, { capacity: '5' });
  await buyTicket(t, { eventId });
  await buyTicket(t, { eventId, status: 'pending' });
  const before = await dashboardAs(t, a, eventId);
  expect(before['Vagas disponíveis']).toBe('3');

  for (const [capacity, available] of [
    ['7', '5'],
    ['2', '0'],
  ] as const) {
    const edit = await postForm(t, manageUrl(eventId), a, { ...VALID_EVENT, capacity });
    expect(edit.statusCode).toBe(303);
    expect(await dashboardAs(t, a, eventId)).toEqual({
      ...before,
      'Vagas disponíveis': available,
    });
  }
});

test('X-11 outro organizador recebe o 404 de evento inexistente, sem nenhum número', async () => {
  const eventId = await createPublishedEvent(t, a, { price: '123,45' });
  await buyTicket(t, { eventId });

  const foreign = await get(manageUrl(eventId), b);
  const missing = await get(manageUrl('evt_naoexiste000'), b);

  expect(foreign.statusCode).toBe(404);
  expect(foreign.body).toBe(missing.body);
  for (const text of ['Painel', '123,45', ...Object.keys(EMPTY_DASHBOARD)]) {
    expect(foreign.body).not.toContain(text);
  }
});

test('X-13 uma compra da vitrine e uma da API somam nos mesmos números', async () => {
  const eventId = await createPublishedEvent(t, a, { capacity: '5', price: '80,00' });
  expect((await buyOnWeb(t, participant, eventId)).statusCode).toBe(303);
  const raised = { ...VALID_EVENT, capacity: '5', price: '120,50' };
  await postForm(t, manageUrl(eventId), a, raised);
  expect((await buyOnPartner(t, eventId)).statusCode).toBe(202);
  const expected = { ...EMPTY_DASHBOARD, 'Vagas disponíveis': '3' };
  expect(await dashboardAs(t, a, eventId)).toEqual({ ...expected, Pendentes: '2' });

  const tickets = await ticketRows(t, eventId);
  expect(tickets.map(({ channel }) => channel).sort()).toEqual(['partner', 'web']);
  for (const { id } of tickets) await answerNow(t, id);

  expect(await dashboardAs(t, a, eventId)).toEqual({
    ...expected,
    Confirmados: '2',
    Receita: 'R$ 200,50',
  });
});

test('X-14 um check-in aumenta só Check-ins, e repetir o código não conta de novo', async () => {
  const eventId = await createPublishedEvent(t, a);
  const { code } = await buyTicket(t, { eventId });
  await buyTicket(t, { eventId });
  const before = await dashboardAs(t, a, eventId);
  expect(before).toMatchObject({ Confirmados: '2', 'Check-ins': '0', Receita: 'R$ 200,00' });

  expect(await checkInAs(t, a, eventId, code)).toBe(ADMITTED);
  expect(await dashboardAs(t, a, eventId)).toEqual({ ...before, 'Check-ins': '1' });

  expect(await checkInAs(t, a, eventId, code)).toBe(ALREADY_USED);
  expect(await dashboardAs(t, a, eventId)).toEqual({ ...before, 'Check-ins': '1' });
});

test('X-15 cancelar zera tudo, inclusive o check-in feito, e conta os estornados', async () => {
  const eventId = await createPublishedEvent(t, a, { capacity: '5' });
  const { code } = await buyTicket(t, { eventId });
  await buyTicket(t, { eventId });
  const pending = await buyTicket(t, { eventId, status: 'pending' });
  await checkInAs(t, a, eventId, code);
  expect(await dashboardAs(t, a, eventId)).toEqual({
    Confirmados: '2',
    Pendentes: '1',
    'Check-ins': '1',
    'Vagas disponíveis': '2',
    Receita: 'R$ 200,00',
    Estornados: '0',
  });

  expect((await postForm(t, `${manageUrl(eventId)}/cancelar`, a)).statusCode).toBe(303);

  const cancelled = { ...EMPTY_DASHBOARD, Estornados: '2' };
  expect(await dashboardAs(t, a, eventId)).toEqual(cancelled);
  await answerNow(t, pending.id);
  expect(await dashboardAs(t, a, eventId)).toEqual(cancelled);
});
