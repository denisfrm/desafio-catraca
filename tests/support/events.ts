import type { TestApp } from './app.ts';

export const VALID_EVENT = {
  name: 'Jazz no Porão',
  startsAt: '2099-01-20T21:00',
  location: 'Bar do Zé',
  capacity: '100',
  price: '100,00',
};

/** Envia um formulário, como o navegador faz. */
export function postForm(
  t: TestApp,
  url: string,
  cookie: string,
  fields: Record<string, string> = {},
) {
  return t.app.inject({
    method: 'POST',
    url,
    headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams(fields).toString(),
  });
}

/** Cria um evento pela tela e devolve o id. */
export async function createEventAs(
  t: TestApp,
  cookie: string,
  fields: Partial<typeof VALID_EVENT> = {},
): Promise<string> {
  const response = await postForm(t, '/organizador/eventos', cookie, { ...VALID_EVENT, ...fields });
  const id = /^\/organizador\/eventos\/(evt_[a-z0-9]+)$/.exec(response.headers.location ?? '')?.[1];
  if (!id) throw new Error(`Event not created: ${response.statusCode}\n${response.body}`);
  return id;
}

export async function createPublishedEvent(
  t: TestApp,
  cookie: string,
  fields: Partial<typeof VALID_EVENT> = {},
): Promise<string> {
  const id = await createEventAs(t, cookie, fields);
  const response = await postForm(t, `/organizador/eventos/${id}/publicar`, cookie);
  if (response.statusCode !== 303) throw new Error(`Event not published: ${response.statusCode}`);
  return id;
}

export async function eventRow(t: TestApp, id: string) {
  return (await t.pool.query('SELECT * FROM events WHERE id = $1', [id])).rows[0];
}

/** Consultas à espera de uma trava, para provar que uma operação concorrente parou nela. */
export async function blockedQueries(t: TestApp): Promise<number> {
  const { rows } = await t.pool.query(
    `SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`,
  );
  return rows[0].n;
}
