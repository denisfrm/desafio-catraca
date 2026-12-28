import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { partnerFromKey } from '../../src/accounts/partners.ts';
import { type TestApp, testApp } from '../support/app.ts';

let t: TestApp;
let readme: string;
let agents: string;

beforeAll(async () => {
  t = await testApp();
  readme = await readFile('README.md', 'utf8');
  agents = await readFile('AGENTS.md', 'utf8');
});
afterAll(() => t.close());

test('F01-24 README e AGENTS.md trazem os comandos de subir, derrubar e gates', async () => {
  const { scripts } = JSON.parse(await readFile('package.json', 'utf8'));

  for (const name of ['up', 'down', 'gates']) {
    expect(scripts).toHaveProperty(name);
    expect(readme).toContain(`npm run ${name}`);
    expect(agents).toContain(`npm run ${name}`);
  }
});

test('F01-24 AGENTS.md tem regras e mapa, e o README tem as seções da entrega', () => {
  expect(agents).toContain('## Mapa dos artefatos');
  expect(agents).toContain('## Processo');
  for (const section of [
    'Como rodar',
    'Endereços',
    'Credenciais',
    'Mapa dos artefatos',
    'Decisões',
  ]) {
    expect(readme).toContain(`\n## ${section}\n`);
  }
  expect(readme).toContain('http://localhost:3000');
});

test('F01-24 as credenciais e a chave escritas no README funcionam', async () => {
  const accounts = [...readme.matchAll(/^\| (.+?) \| `(\S+@\S+)` \| `(\S+)` \|$/gm)];
  expect(accounts.map(([, account]) => account)).toEqual([
    'Organizador A',
    'Organizador B',
    'Participante',
  ]);
  for (const [, , email = '', password = ''] of accounts) {
    await expect(t.loginAs(email, password)).resolves.toMatch(/^sid=./);
  }

  const key = readme.match(/^Chave de parceiro .*: `(\S+)`$/m)?.[1] ?? '';
  expect(await partnerFromKey(t.pool, key)).not.toBeNull();
});
