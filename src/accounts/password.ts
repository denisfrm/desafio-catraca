import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify<string, Buffer, number, Buffer>(scrypt);
const SALT_BYTES = 16;
const KEY_BYTES = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, KEY_BYTES);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

/** Sem hash guardado, gasta o mesmo tempo e devolve falso. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [salt = '', key = ''] = stored?.split(':') ?? [];
  const expected = stored === null ? Buffer.alloc(KEY_BYTES) : Buffer.from(key, 'hex');
  const actual = await derive(password, Buffer.from(salt, 'hex'), KEY_BYTES);
  return stored !== null && timingSafeEqual(actual, expected);
}
