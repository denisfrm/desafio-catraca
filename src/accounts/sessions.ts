import { randomBytes } from 'node:crypto';
import type { Db } from '../db.ts';
import { sha256 } from './tokens.ts';
import type { User } from './users.ts';

export const SESSION_COOKIE = 'sid';

export async function createSession(db: Db, userId: string, days: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), userId, days],
  );
  return token;
}

export async function userFromSession(db: Db, token: string): Promise<User | null> {
  const { rows } = await db.query<User>(
    `SELECT u.id, u.name, u.email, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
}
