import type { Db } from '../db.ts';
import { verifyPassword } from './password.ts';

export type User = {
  id: string;
  name: string;
  email: string;
  role: 'participant' | 'organizer';
};

export function isValidEmail(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 254 &&
    !value.includes('\0') &&
    /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value)
  );
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function authenticate(db: Db, email: string, password: string): Promise<User | null> {
  const normalized = normalizeEmail(email);
  const { rows } = isValidEmail(normalized)
    ? await db.query<User & { password_hash: string }>(
        'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
        [normalized],
      )
    : { rows: [] };
  const found = rows[0];
  if (!(await verifyPassword(password, found?.password_hash ?? null)) || !found) return null;
  return { id: found.id, name: found.name, email: found.email, role: found.role };
}
