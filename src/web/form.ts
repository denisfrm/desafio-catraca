import { type Html, html } from './html.ts';

/** Campo ausente, repetido ou que não é texto vira texto vazio. */
export function textField(body: unknown, name: string): string {
  if (typeof body !== 'object' || body === null) return '';
  const value = (body as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : '';
}

export function fieldError(message?: string): Html | undefined {
  return message ? html`<p class="error" role="alert">${message}</p>` : undefined;
}
