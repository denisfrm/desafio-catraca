// O Brasil não tem horário de verão desde 2019, então o deslocamento é fixo.
const OFFSET = '-03:00';
const OFFSET_MS = 3 * 60 * 60 * 1000;

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatBRL(cents: number): string {
  return BRL.format(cents / 100).replace(/\u00a0/g, ' ');
}

/** `AAAA-MM-DDTHH:MM:SS` no horário de Brasília. */
function localIso(date: Date): string {
  return new Date(date.getTime() - OFFSET_MS).toISOString().slice(0, 19);
}

export function formatDateTime(date: Date): string {
  const local = localIso(date);
  const [year, month, day] = local.slice(0, 10).split('-');
  return `${day}/${month}/${year} ${local.slice(11, 16)}`;
}

export function toIsoBrasilia(date: Date): string {
  return `${localIso(date)}${OFFSET}`;
}

export function parseLocalDateTime(text: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return null;
  const date = new Date(`${text}:00${OFFSET}`);
  if (Number.isNaN(date.getTime())) return null;
  // Datas como 30 de fevereiro rolam para o mês seguinte em vez de falhar.
  return localIso(date).slice(0, 16) === text ? date : null;
}
