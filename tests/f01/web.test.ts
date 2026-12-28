import { expect, test } from 'vitest';
import {
  formatBRL,
  formatDateTime,
  parseLocalDateTime,
  toIsoBrasilia,
} from '../../src/web/format.ts';
import { html, raw } from '../../src/web/html.ts';

test('F07-02 dinheiro sai com milhar, centavos e espaço comum', () => {
  expect(formatBRL(135000)).toBe('R$ 1.350,00');
  expect(formatBRL(0)).toBe('R$ 0,00');
  expect(formatBRL(1)).toBe('R$ 0,01');
});

test('F02-21 data digitada volta igual no horário de Brasília', () => {
  const date = parseLocalDateTime('2027-01-20T21:00');

  expect(date?.toISOString()).toBe('2027-01-21T00:00:00.000Z');
  expect(formatDateTime(date as Date)).toBe('20/01/2027 21:00');
  expect(toIsoBrasilia(date as Date)).toBe('2027-01-20T21:00:00-03:00');
});

test.each(['', 'amanhã', '2027-01-20', '2027-02-30T10:00', '2027-13-01T10:00', '2027-01-20T24:00'])(
  'F02-21 texto "%s" não é data e hora',
  (text) => {
    expect(parseLocalDateTime(text)).toBeNull();
  },
);

test('F02-26 html escapa valores interpolados e preserva Html aninhado', () => {
  const items = ['<b>', `"&'`].map((text) => html`<li>${text}</li>`);

  expect(html`<ul title="${'"x"'}">${items}${raw('<hr>')}${0}${null}</ul>`.value).toBe(
    '<ul title="&quot;x&quot;"><li>&lt;b&gt;</li><li>&quot;&amp;&#39;</li><hr>0</ul>',
  );
});
