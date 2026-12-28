import type { InjectOptions } from 'fastify';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { organizerRoutes } from '../../src/organizer/scope.ts';
import { type TestApp, testApp } from '../support/app.ts';

let t: TestApp;
let participant: string;
let organizer: string;
let executions = 0;

beforeAll(async () => {
  organizerRoutes.push((scope) => {
    scope.post('/sonda', async () => {
      executions++;
      return 'executada';
    });
  });
  t = await testApp();
  participant = await t.loginAs('participante@catraca.test', 'participante');
  organizer = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());

const addresses: [NonNullable<InjectOptions['method']>, string][] = [
  ['GET', '/organizador'],
  ['GET', '/organizador/'],
  ['GET', '/organizador?a=1'],
  ['GET', '/organizador/qualquer'],
  ['GET', '/organizador/eventos/evt_x'],
  ['GET', '/organizador/%zz'],
  ['GET', '/organizador/eventos/%FF'],
  ['POST', '/organizador'],
  ['POST', '/organizador/eventos'],
  ['POST', '/organizador/sonda'],
  ['DELETE', '/organizador/eventos/evt_x'],
];

test.each(addresses)('F01-08 visitante em %s %s vai para o login', async (method, url) => {
  const response = await t.app.inject({ method, url });

  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe('/entrar');
  expect(executions).toBe(0);
});

test.each(addresses)('F01-08 participante em %s %s recebe 403', async (method, url) => {
  const response = await t.app.inject({ method, url, headers: { cookie: participant } });

  expect(response.statusCode).toBe(403);
  expect(response.body).toContain('Acesso negado');
  expect(executions).toBe(0);
});

test('F01-08 organizador abre a área, executa ações e recebe 404 no que não existe', async () => {
  const headers = { cookie: organizer };
  const home = await t.app.inject({ url: '/organizador', headers });
  const action = await t.app.inject({ method: 'POST', url: '/organizador/sonda', headers });
  const missing = await t.app.inject({ url: '/organizador/qualquer', headers });

  expect(home.statusCode).toBe(200);
  expect(home.body).toContain('<span>Organizador A</span>');
  expect(action.body).toBe('executada');
  expect(executions).toBe(1);
  expect(missing.statusCode).toBe(404);
});

test('F01-08 só o organizador vê o link da área na navegação', async () => {
  const home = async (cookie: string) =>
    (await t.app.inject({ url: '/', headers: { cookie } })).body;

  expect(await home(organizer)).toContain('href="/organizador"');
  expect(await home(participant)).not.toContain('href="/organizador"');
  expect(await home('')).not.toContain('href="/organizador"');
});
