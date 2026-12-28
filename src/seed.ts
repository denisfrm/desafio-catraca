import type pg from 'pg';
import { hashPassword } from './accounts/password.ts';
import { sha256 } from './accounts/tokens.ts';
import type { Config } from './config.ts';

const ACCOUNTS = [
  {
    id: 'usr_organizadora',
    name: 'Organizador A',
    email: 'organizador.a@catraca.test',
    password: 'organizador-a',
    role: 'organizer',
  },
  {
    id: 'usr_organizadorb',
    name: 'Organizador B',
    email: 'organizador.b@catraca.test',
    password: 'organizador-b',
    role: 'organizer',
  },
  {
    id: 'usr_participante',
    name: 'Participante',
    email: 'participante@catraca.test',
    password: 'participante',
    role: 'participant',
  },
];

export async function seed(pool: pg.Pool, config: Config): Promise<void> {
  for (const account of ACCOUNTS) {
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
      [account.id, account.name, account.email, await hashPassword(account.password), account.role],
    );
  }
  await pool.query(
    `INSERT INTO partners (id, name, key_hash)
     VALUES ('prt_local', 'Parceiro local', $1) ON CONFLICT DO NOTHING`,
    [sha256(config.partnerKey)],
  );
}
