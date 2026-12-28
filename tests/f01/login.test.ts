import { afterAll, beforeAll, expect, test } from 'vitest';
import { sessionCookie, type TestApp, testApp } from '../support/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await testApp();
});
afterAll(() => t.close());

const login = (email: string, password: string) =>
  t.app.inject({
    method: 'POST',
    url: '/entrar',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams({ email, password }).toString(),
  });

const countSessions = async () =>
  (await t.pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n;

test('F01-20 senha errada e e-mail inexistente recebem 401 com a mesma mensagem', async () => {
  const before = await countSessions();
  const wrongPassword = await login('participante@catraca.test', 'senha-errada');
  const unknownEmail = await login('ninguem@catraca.test', 'participante');

  for (const response of [wrongPassword, unknownEmail]) {
    expect(response.statusCode).toBe(401);
    expect(response.body).toContain('E-mail ou senha inválidos');
    expect(response.cookies).toEqual([]);
  }
  expect(await countSessions()).toBe(before);
});

test.each([
  ['campos ausentes', {}],
  ['caractere nulo no e-mail', { email: 'participante\0@catraca.test', password: 'participante' }],
  ['campos que não são texto', { email: ['participante@catraca.test'], password: { a: 1 } }],
])('F01-20 login com %s recebe 401, não erro interno', async (_case, payload) => {
  const response = await t.app.inject({ method: 'POST', url: '/entrar', payload });

  expect(response.statusCode).toBe(401);
  expect(response.body).toContain('E-mail ou senha inválidos');
});

test('F01-23 e-mail em outra combinação de maiúsculas entra na mesma conta', async () => {
  const response = await login('PARTICIPANTE@Catraca.TEST', 'participante');
  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe('/');

  const { rows } = await t.pool.query(
    'SELECT u.id FROM sessions s JOIN users u ON u.id = s.user_id',
  );
  expect(rows).toEqual([{ id: 'usr_participante' }]);

  const home = await t.app.inject({
    url: '/',
    headers: { cookie: sessionCookie(response) },
  });
  expect(home.body).toContain('<span>Participante</span>');
});

test.each([
  ['organizador.a@catraca.test', 'organizador-a', '/organizador'],
  ['organizador.b@catraca.test', 'organizador-b', '/organizador'],
  ['participante@catraca.test', 'participante', '/'],
])('F01-04 a conta %s da seed entra com a senha documentada', async (email, password, home) => {
  const response = await login(email, password);

  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe(home);
});
