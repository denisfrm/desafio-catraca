import type { TestApp } from './app.ts';

export const EMPTY_DASHBOARD = {
  Confirmados: '0',
  Pendentes: '0',
  'Check-ins': '0',
  'Vagas disponíveis': '0',
  Receita: 'R$ 0,00',
  Estornados: '0',
};

/** Lê o painel em uma página de gestão: cada rótulo com o valor exibido ao lado. */
export function readDashboard(page: string): Record<string, string> {
  const list = /<h2>Painel<\/h2>\s*<dl>([\s\S]*?)<\/dl>/.exec(page)?.[1] ?? '';
  const pairs = [...list.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)];
  return Object.fromEntries(pairs.map(([, label, value]) => [label, value]));
}

export async function dashboardAs(
  t: TestApp,
  cookie: string,
  eventId: string,
): Promise<Record<string, string>> {
  const url = `/organizador/eventos/${eventId}`;
  const { statusCode, body } = await t.app.inject({ url, headers: { cookie } });
  if (statusCode !== 200) throw new Error(`Manage page answered ${statusCode}\n${body}`);
  return readDashboard(body);
}
