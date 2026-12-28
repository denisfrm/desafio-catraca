import { afterAll, beforeAll, expect, test } from 'vitest';
import { type TestApp, testApp } from '../support/app.ts';
import { createEventAs, eventRow, postForm, VALID_EVENT } from '../support/events.ts';

let t: TestApp;
let a: string;
let b: string;

beforeAll(async () => {
  t = await testApp();
  a = await t.loginAs('organizador.a@catraca.test', 'organizador-a');
  b = await t.loginAs('organizador.b@catraca.test', 'organizador-b');
});
afterAll(() => t.close());

const get = (url: string, cookie: string) => t.app.inject({ url, headers: { cookie } });

test('F02-01 evento válido nasce rascunho, em nome do organizador, e abre a gestão', async () => {
  const response = await postForm(t, '/organizador/eventos', a, VALID_EVENT);

  expect(response.statusCode).toBe(303);
  const location = String(response.headers.location);
  expect(location).toMatch(/^\/organizador\/eventos\/evt_[a-z0-9]+$/);
  expect(await eventRow(t, location.split('/').at(-1) as string)).toMatchObject({
    organizer_id: 'usr_organizadora',
    name: 'Jazz no Porão',
    starts_at: new Date('2099-01-21T00:00:00Z'),
    location: 'Bar do Zé',
    capacity: 100,
    price_cents: 10000,
    status: 'draft',
  });
  const page = await get(location, a);
  expect(page.statusCode).toBe(200);
  for (const text of ['Jazz no Porão', '20/01/2099 21:00', 'Bar do Zé', 'R$ 100,00', 'Rascunho']) {
    expect(page.body).toContain(text);
  }
});

test('F02-01 estado e dono enviados no formulário são ignorados', async () => {
  const response = await postForm(t, '/organizador/eventos', a, {
    ...VALID_EVENT,
    status: 'published',
    organizerId: 'usr_organizadorb',
  });

  const id = String(response.headers.location).split('/').at(-1) as string;
  expect(await eventRow(t, id)).toMatchObject({
    status: 'draft',
    organizer_id: 'usr_organizadora',
  });
});

test('F02-07 cada evento tem a própria URL, onde o dono edita todos os campos', async () => {
  const id = await createEventAs(t, a);
  const other = await createEventAs(t, a, { name: 'Outro evento' });
  const otherBefore = await eventRow(t, other);

  const response = await postForm(t, `/organizador/eventos/${id}`, a, {
    name: 'Samba na Laje',
    startsAt: '2099-02-10T18:30',
    location: 'Laje da Ana',
    capacity: '30',
    price: '45,50',
  });

  expect(response.statusCode).toBe(303);
  expect(response.headers.location).toBe(`/organizador/eventos/${id}`);
  expect(await eventRow(t, id)).toMatchObject({
    name: 'Samba na Laje',
    starts_at: new Date('2099-02-10T21:30:00Z'),
    location: 'Laje da Ana',
    capacity: 30,
    price_cents: 4550,
    status: 'draft',
  });
  expect(await eventRow(t, other)).toEqual(otherBefore);

  const page = await get(`/organizador/eventos/${id}`, a);
  for (const value of ['Samba na Laje', '2099-02-10T18:30', 'Laje da Ana', '30', '45,50']) {
    expect(page.body).toContain(`value="${value}"`);
  }
  expect(page.body).not.toContain('Outro evento');
});

test('F02-08 X-01 evento criado por A fica na lista de A, com data e estado, e não na de B', async () => {
  const mine = await createEventAs(t, a, { name: 'Só da A', startsAt: '2099-03-01T20:00' });
  const theirs = await createEventAs(t, b, { name: 'Só do B' });

  const listA = (await get('/organizador', a)).body;
  const listB = (await get('/organizador', b)).body;

  const item = listA.split('<li>').find((part) => part.includes(mine));
  expect(item).toContain('Só da A');
  expect(item).toContain('01/03/2099 20:00');
  expect(item).toContain('Rascunho');
  expect(listA).not.toContain('Só do B');
  expect(listA).not.toContain(theirs);
  expect(listB).toContain('Só do B');
  expect(listB).not.toContain('Só da A');
  expect(listB).not.toContain(mine);
});
