import type { Db } from '../db.ts';
import { sha256 } from './tokens.ts';

export async function partnerFromKey(db: Db, key: string): Promise<{ id: string } | null> {
  const { rows } = await db.query<{ id: string }>('SELECT id FROM partners WHERE key_hash = $1', [
    sha256(key),
  ]);
  return rows[0] ?? null;
}
