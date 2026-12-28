import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await testApp();
});
afterAll(() => t.close());

const isLoggedIn = async (cookie: string) => {
  const { body } = await t.app.inject({ url: '/', headers: { cookie } });
  return body.includes('<span>Participante</span>');
};

test('F01-21 sair invalida a sessão no servidor, só a dela', async () => {
  const cookie = await t.loginAs('participante@catraca.test', 'participante');
  const otherDevice = await t.loginAs('participante@catraca.test', 'participante');
  expect(await isLoggedIn(cookie)).toBe(true);

  const response = await t.app.inject({ method: 'POST', url: '/sair', headers: { cookie } });

  expect(response.statusCode).toBe(303);
  expect(await isLoggedIn(cookie)).toBe(false);
  expect(await isLoggedIn(otherDevice)).toBe(true);
});

test('F01-21 formulário de sair enviado sem corpo por visitante não falha', async () => {
  const response = await t.app.inject({
    method: 'POST',
    url: '/sair',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  });

  expect(response.statusCode).toBe(303);
});

test('F01-22 a sessão vale até 7 dias e depois disso o portador é visitante', async () => {
  const cookie = await t.loginAs('participante@catraca.test', 'participante');
  const age = (interval: string) =>
    t.pool.query('UPDATE sessions SET expires_at = expires_at - $1::interval', [interval]);

  await age('6 days 23 hours');
  expect(await isLoggedIn(cookie)).toBe(true);

  await age('1 hour');
  expect(await isLoggedIn(cookie)).toBe(false);
});
