import { afterAll, beforeAll, expect, test } from 'vitest';
import { checkIn } from '../../src/checkin/checkin.ts';
import { type TestApp, testApp } from '../support/app.ts';
import { ADMITTED, checkInAs, INVALID, postCheckin, ticketByCode } from '../support/checkin.ts';
import { createPublishedEvent } from '../support/events.ts';
import { buyTicket } from '../support/tickets.ts';

let t: TestApp;
let a: string;
let b: string;
let eventId: string;
let code: string;

beforeAll(async () => {
  t = await testApp();
  a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  b = await t.loginAs('organizador.b@catraca.test', 'organizador-b');
  eventId = await createPublishedEvent(t, a, { name: 'Evento secreto' });
  code = (await buyTicket(t, { eventId })).code;
});
afterAll(() => t.close());

const checkedInAt = async (of: string) => (await ticketByCode(t, of)).checked_in_at;

test('X-07 outro organizador recebe o mesmo 404 de evento inexistente, sem registrar', async () => {
  for (const typed of [code, 'ZZZZZZZZ', '']) {
    const foreign = await postCheckin(t, b, eventId, typed);
    const missing = await postCheckin(t, b, 'evt_naoexiste000', typed);

    expect(foreign.statusCode).toBe(404);
    expect(foreign.body).toBe(missing.body);
    expect(foreign.body).not.toContain('Evento secreto');
  }
  expect(await checkIn(t.pool, 'usr_organizadorb', eventId, code)).toBe('not_found');
  expect(await checkedInAt(code)).toBeNull();
});

test('X-07 participante recebe 403 e visitante vai para o login, sem registrar', async () => {
  const participant = await t.loginAs('participante@catraca.test', 'participante');

  const forbidden = await postCheckin(t, participant, eventId, code);
  const visitor = await postCheckin(t, '', eventId, code);

  expect(forbidden.statusCode).toBe(403);
  expect(visitor.statusCode).toBe(303);
  expect(visitor.headers.location).toBe('/entrar');
  expect(await checkedInAt(code)).toBeNull();
});

test('X-07 código de evento de outro organizador é inválido na página do próprio evento', async () => {
  const own = await createPublishedEvent(t, b);

  expect(await checkInAs(t, b, own, code)).toBe(INVALID);
  expect(await checkedInAt(code)).toBeNull();
  expect(await checkInAs(t, a, eventId, code)).toBe(ADMITTED);
});
