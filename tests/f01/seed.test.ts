import { afterAll, beforeAll, expect, test } from 'vitest';
import { partnerFromKey } from '../../src/accounts/partners.ts';
import { migrate, withTx } from '../../src/db.ts';
import { seed } from '../../src/seed.ts';
import { type TestApp, testApp } from '../support/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await testApp();
});
afterAll(() => t.close());

test('F01-04 migrations e seed rodadas de novo mantêm as mesmas contas e a mesma chave', async () => {
  const snapshot = async () => ({
    users: (await t.pool.query('SELECT * FROM users ORDER BY id')).rows,
    partners: (await t.pool.query('SELECT * FROM partners')).rows,
  });
  const before = await snapshot();

  await migrate(t.pool);
  await seed(t.pool, t.deps.config);

  const after = await snapshot();
  expect(after).toEqual(before);
  expect(after.users.map(({ email, role }) => ({ email, role }))).toEqual([
    { email: 'organizador.a@catraca.test', role: 'organizer' },
    { email: 'organizador.b@catraca.test', role: 'organizer' },
    { email: 'participante@catraca.test', role: 'participant' },
  ]);
  expect(after.partners).toHaveLength(1);
});

test('F01-04 falha dentro de withTx desfaz tudo e mantém a conta da seed', async () => {
  await expect(
    withTx(t.pool, async (tx) => {
      await tx.query("DELETE FROM users WHERE id = 'usr_participante'");
      throw new Error('desfaz');
    }),
  ).rejects.toThrow('desfaz');

  const { rows } = await t.pool.query("SELECT id FROM users WHERE id = 'usr_participante'");
  expect(rows).toHaveLength(1);
});

test('F01-04 a chave da seed identifica o parceiro, outra chave não', async () => {
  expect(await partnerFromKey(t.pool, 'catraca-parceiro-local')).toEqual({ id: 'prt_local' });
  expect(await partnerFromKey(t.pool, 'outra-chave')).toBeNull();
  expect(await partnerFromKey(t.pool, '')).toBeNull();

  const { rows } = await t.pool.query('SELECT key_hash FROM partners');
  expect(rows[0].key_hash).not.toContain('catraca-parceiro-local');
});
