import { afterAll, beforeAll, expect, test } from 'vitest';
import { sessionCookie, type TestApp, testApp } from '../support/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await testApp();
});
afterAll(() => t.close());

const signup = (fields: Record<string, string>) =>
  t.app.inject({
    method: 'POST',
    url: '/cadastro',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams(fields).toString(),
  });

const findUser = async (email: string) =>
  (await t.pool.query('SELECT * FROM users WHERE email = $1', [email])).rows[0];

const countUsers = async () =>
  (await t.pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n;

test('F01-05 cadastro válido cria participante, já logado', async () => {
  const response = await signup({
    name: 'Ana Souza',
    email: 'Ana@Example.com',
    password: 'segredo-da-ana',
  });

  expect(response.statusCode).toBe(303);
  expect(await findUser('ana@example.com')).toMatchObject({
    name: 'Ana Souza',
    role: 'participant',
  });
  const home = await t.app.inject({ url: '/', headers: { cookie: sessionCookie(response) } });
  expect(home.body).toContain('<span>Ana Souza</span>');
  expect(home.body).toContain('Sair');
});

test('F01-05 a senha vira hash com sal, diferente para senhas iguais', async () => {
  await signup({ name: 'Um', email: 'um@example.com', password: 'mesma-senha' });
  await signup({ name: 'Dois', email: 'dois@example.com', password: 'mesma-senha' });

  const [one, two] = [await findUser('um@example.com'), await findUser('dois@example.com')];
  expect(JSON.stringify([one, two])).not.toContain('mesma-senha');
  expect(one.password_hash).not.toBe(two.password_hash);
});

test('F01-05 o cookie da sessão não é legível por script e o banco não guarda o token', async () => {
  const response = await signup({ name: 'Bia', email: 'bia@example.com', password: '12345678' });
  const cookie = response.cookies.find(({ name }) => name === 'sid');

  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
  const { rows } = await t.pool.query('SELECT token_hash FROM sessions');
  expect(rows.map((row) => row.token_hash)).not.toContain(cookie?.value);
});

test.each([
  ['nome vazio', { name: '' }, 'Informe o nome'],
  ['nome só com espaços', { name: '   ' }, 'Informe o nome'],
  ['nome com caractere nulo', { name: 'a\0b' }, 'Nome inválido'],
  ['e-mail vazio', { email: '' }, 'E-mail inválido'],
  ['e-mail sem domínio', { email: 'ana@' }, 'E-mail inválido'],
  ['e-mail sem arroba', { email: 'ana.example.com' }, 'E-mail inválido'],
  ['e-mail com caractere nulo', { email: 'a\0@example.com' }, 'E-mail inválido'],
  ['e-mail já usado', { email: 'participante@catraca.test' }, 'Este e-mail já está em uso'],
  [
    'e-mail já usado em maiúsculas',
    { email: 'PARTICIPANTE@catraca.test' },
    'Este e-mail já está em uso',
  ],
  ['senha de 7 caracteres', { password: '1234567' }, 'pelo menos 8 caracteres'],
  ['senha com caractere nulo', { password: '12345678\0' }, 'Senha inválida'],
])('F01-06 cadastro com %s é rejeitado sem criar conta', async (_case, change, message) => {
  const before = await countUsers();
  const response = await signup({
    name: 'Válido',
    email: 'valido@example.com',
    password: '12345678',
    ...change,
  });

  expect(response.statusCode).toBe(422);
  expect(response.body).toContain(message);
  expect(response.cookies).toEqual([]);
  expect(await countUsers()).toBe(before);
});

test('F01-06 cadastro sem corpo é rejeitado com a mensagem de cada campo', async () => {
  const response = await t.app.inject({ method: 'POST', url: '/cadastro' });

  expect(response.statusCode).toBe(422);
  for (const message of ['Informe o nome', 'E-mail inválido', 'pelo menos 8 caracteres']) {
    expect(response.body).toContain(message);
  }
});

test('F01-06 o formulário rejeitado volta com nome escapado e sem a senha', async () => {
  const response = await signup({ name: '"><script>', email: 'x', password: 'nao-me-repita' });

  expect(response.body).toContain('value="&quot;&gt;&lt;script&gt;"');
  expect(response.body).not.toContain('nao-me-repita');
});

test('F01-06 dois cadastros simultâneos com o mesmo e-mail criam uma única conta', async () => {
  const fields = { name: 'Gêmeo', email: 'gemeo@example.com', password: '12345678' };
  const before = await countUsers();
  const responses = await Promise.all([signup(fields), signup(fields)]);

  expect(responses.map((response) => response.statusCode).sort()).toEqual([303, 422]);
  expect(await countUsers()).toBe(before + 1);
});

test('F01-07 campo de papel no cadastro é ignorado', async () => {
  const response = await signup({
    name: 'Esperto',
    email: 'esperto@example.com',
    password: '12345678',
    role: 'organizer',
  });

  expect(response.statusCode).toBe(303);
  expect((await findUser('esperto@example.com')).role).toBe('participant');
});
