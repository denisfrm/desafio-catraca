import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import {
  blockedQueries,
  createEventAs,
  eventRow,
  postForm,
  VALID_EVENT,
} from '../support/events.ts';
import { insertTicket } from '../support/tickets.ts';

let t: TestApp;
let cookie: string;

beforeAll(async () => {
  t = await testApp();
  cookie = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
});
afterAll(() => t.close());
beforeEach(() => t.pool.query('TRUNCATE events CASCADE'));

const visit = (url: string) => t.app.inject({ url });
const publish = (id: string) => postForm(t, `/organizador/eventos/${id}/publicar`, cookie);
const setStatus = (id: string, status: string) =>
  t.pool.query('UPDATE events SET status = $2 WHERE id = $1', [id, status]);

async function publishedEvent(fields: Partial<typeof VALID_EVENT> = {}) {
  const id = await createEventAs(t, cookie, fields);
  expect((await publish(id)).statusCode).toBe(303);
  return id;
}

test('F02-03 rascunho fica fora da vitrine e da página pública até ser publicado', async () => {
  const id = await createEventAs(t, cookie, { name: 'Segredo' });

  expect((await visit('/')).body).not.toContain('Segredo');
  const draft = await visit(`/eventos/${id}`);
  expect(draft.statusCode).toBe(404);
  expect(draft.body).not.toContain('Segredo');

  const response = await publish(id);

  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe(`/organizador/eventos/${id}`);
  expect((await eventRow(t, id)).status).toBe('published');
  expect((await visit('/')).body).toContain(`<a href="/eventos/${id}">Segredo</a>`);
  const page = await visit(`/eventos/${id}`);
  expect(page.statusCode).toBe(200);
  expect(page.body).toContain('Segredo');
});

test.each(['%ff', '%zz', '%'])('F02-03 id mal codificado "%s" mostra a página 404', async (id) => {
  const response = await visit(`/eventos/${id}`);

  expect(response.statusCode).toBe(404);
  expect(response.headers['content-type']).toMatch(/^text\/html/);
  expect(response.body).toBe((await visit('/eventos/evt_naoexiste000')).body);
});

test('F02-07 a página de gestão do rascunho publica o evento, e a do publicado ainda edita', async () => {
  const id = await createEventAs(t, cookie);
  const manage = async () =>
    (await t.app.inject({ url: `/organizador/eventos/${id}`, headers: { cookie } })).body;
  expect(await manage()).toContain(`action="/organizador/eventos/${id}/publicar"`);

  await publish(id);

  const page = await manage();
  expect(page).toContain('Publicado');
  expect(page).not.toContain('/publicar"');
  expect(page).toContain(`action="/organizador/eventos/${id}"`);
  const edit = { ...VALID_EVENT, name: 'Editado depois' };
  expect((await postForm(t, `/organizador/eventos/${id}`, cookie, edit)).statusCode).toBe(303);
  expect(await eventRow(t, id)).toMatchObject({ name: 'Editado depois', status: 'published' });
});

test('F02-04 a vitrine traz nome, data, local, preço e vagas, por data de início', async () => {
  await publishedEvent({ name: 'Terceiro', startsAt: '2099-03-01T10:00' });
  await publishedEvent({
    name: 'Primeiro',
    startsAt: '2099-01-01T10:30',
    location: 'Porão',
    capacity: '7',
    price: '1350',
  });
  await publishedEvent({ name: 'Segundo', startsAt: '2099-02-01T10:00' });
  const cancelled = await publishedEvent({ name: 'Cancelado' });
  await setStatus(cancelled, 'cancelled');

  const { statusCode, body } = await visit('/');

  expect(statusCode).toBe(200);
  const names = [...body.matchAll(/<a href="\/eventos\/evt_[a-z0-9]+">(.+?)<\/a>/g)];
  expect(names.map(([, name]) => name)).toEqual(['Primeiro', 'Segundo', 'Terceiro']);
  const first = body.split('<article>')[1];
  for (const text of ['01/01/2099 10:30', 'Porão', 'R$ 1.350,00', 'Vagas disponíveis: 7']) {
    expect(first).toContain(text);
  }
  expect(body).not.toContain('Ingressos esgotados');
  expect((await visit(`/eventos/${cancelled}`)).statusCode).toBe(404);
});

test('F02-04 evento sem vagas continua na vitrine como esgotado, só ele', async () => {
  const soldOut = await publishedEvent({ name: 'Lotado', capacity: '1' });
  await publishedEvent({ name: 'Com vaga', capacity: '1' });
  await insertTicket(t.pool, { eventId: soldOut, status: 'confirmed' });

  const articles = (await visit('/')).body.split('<article>').slice(1);

  expect(articles).toHaveLength(2);
  for (const article of articles) {
    expect(article.includes('Ingressos esgotados')).toBe(article.includes('Lotado'));
  }
  expect((await visit(`/eventos/${soldOut}`)).body).toContain('Ingressos esgotados');
});

test('F02-04 evento publicado continua à venda depois da data de início', async () => {
  const id = await publishedEvent({ name: 'Já começou' });
  await t.pool.query("UPDATE events SET starts_at = now() - interval '1 day' WHERE id = $1", [id]);

  expect((await visit('/')).body).toContain('Já começou');
  expect((await visit(`/eventos/${id}`)).statusCode).toBe(200);
});

test('F02-22 rascunho com data vencida pode ser publicado', async () => {
  const id = await createEventAs(t, cookie);
  await t.pool.query("UPDATE events SET starts_at = now() - interval '1 day' WHERE id = $1", [id]);

  expect((await publish(id)).statusCode).toBe(303);
  expect((await eventRow(t, id)).status).toBe('published');
});

test.each(['published', 'cancelled'])('F02-22 publicar evento %s responde 409', async (status) => {
  const id = await createEventAs(t, cookie);
  await setStatus(id, status);
  const before = await eventRow(t, id);

  const response = await publish(id);

  expect(response.statusCode).toBe(409);
  expect(response.body).toContain('Só um rascunho pode ser publicado');
  expect(await eventRow(t, id)).toEqual(before);
});

test('F02-22 duas publicações simultâneas: uma publica e a outra recebe 409', async () => {
  const id = await createEventAs(t, cookie);
  const responses = await Promise.all([publish(id), publish(id)]);

  expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([303, 409]);
  expect((await eventRow(t, id)).status).toBe('published');
});

test.each([
  ['válida', { ...VALID_EVENT, name: 'Mudado' }],
  ['inválida', { ...VALID_EVENT, name: '' }],
])('F02-22 edição %s de evento cancelado responde 409, sem formulário', async (_case, fields) => {
  const id = await createEventAs(t, cookie);
  await setStatus(id, 'cancelled');
  const before = await eventRow(t, id);

  const response = await postForm(t, `/organizador/eventos/${id}`, cookie, fields);

  expect(response.statusCode).toBe(409);
  expect(response.body).toContain('Cancelado');
  expect(response.body).not.toContain('name="capacity"');
  expect(await eventRow(t, id)).toEqual(before);
});

test('F02-22 edição que espera um cancelamento em andamento responde 409', async () => {
  const id = await createEventAs(t, cookie);
  const tx = await t.pool.connect();
  let response: Awaited<ReturnType<typeof postForm>>;
  try {
    await tx.query('BEGIN');
    await tx.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [id]);
    const edit = postForm(t, `/organizador/eventos/${id}`, cookie, {
      ...VALID_EVENT,
      name: 'Tarde demais',
    });
    await expect.poll(() => blockedQueries(t), { timeout: 5000 }).toBe(1);
    await tx.query('COMMIT');
    response = await edit;
  } finally {
    tx.release();
  }

  expect(response.statusCode).toBe(409);
  expect(await eventRow(t, id)).toMatchObject({ name: VALID_EVENT.name, status: 'cancelled' });
});

test('F02-25 vitrine sem evento à venda diz isso', async () => {
  await createEventAs(t, cookie);
  expect((await visit('/')).body).toContain('Nenhum evento à venda no momento');

  await publishedEvent();
  expect((await visit('/')).body).not.toContain('Nenhum evento à venda no momento');
});

test('F02-26 nome e local com HTML aparecem como texto em todas as páginas', async () => {
  const id = await publishedEvent({
    name: '<script>alert(1)</script>',
    location: '<img src=x onerror=alert(2)>',
  });
  const manage = { url: `/organizador/eventos/${id}`, headers: { cookie } };
  const list = { url: '/organizador', headers: { cookie } };

  for (const request of [{ url: '/' }, { url: `/eventos/${id}` }, manage]) {
    const { body } = await t.app.inject(request);
    expect(body).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(body).toContain('&lt;img src=x onerror=alert(2)&gt;');
    expect(body).not.toMatch(/<script|<img/);
  }
  const { body } = await t.app.inject(list);
  expect(body).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  expect(body).not.toContain('<script');
});
