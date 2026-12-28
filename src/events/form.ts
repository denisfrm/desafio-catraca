import { fieldError, textField } from '../web/form.ts';
import { toIsoBrasilia } from '../web/format.ts';
import { type Html, html } from '../web/html.ts';
import type { Event } from './events.ts';

const FIELDS = ['name', 'startsAt', 'location', 'capacity', 'price'] as const;

/** Valores como texto, do jeito que foram digitados. */
export type EventFormValues = Record<(typeof FIELDS)[number], string>;
export type EventFormState = { values: EventFormValues; errors: Record<string, string> };

export function submittedValues(body: unknown): EventFormValues {
  const values = FIELDS.map((name) => [name, textField(body, name)]);
  return Object.fromEntries(values) as EventFormValues;
}

export function valuesOf(event: Event): EventFormValues {
  return {
    name: event.name,
    startsAt: toIsoBrasilia(event.startsAt).slice(0, 16),
    location: event.location,
    capacity: String(event.capacity),
    price: (event.priceCents / 100).toFixed(2).replace('.', ','),
  };
}

export function eventForm({
  action,
  submit,
  values,
  errors,
}: EventFormState & { action: string; submit: string }): Html {
  return html`<form method="post" action="${action}">
<label>Nome <input name="name" value="${values.name}" required></label>
${fieldError(errors.name)}
<label>Data e hora de início, no horário de Brasília <input type="datetime-local" name="startsAt" value="${values.startsAt}" required></label>
${fieldError(errors.startsAt)}
<label>Local <input name="location" value="${values.location}" required></label>
${fieldError(errors.location)}
<label>Lotação <input name="capacity" inputmode="numeric" value="${values.capacity}" required></label>
${fieldError(errors.capacity)}
<label>Preço em reais <input name="price" inputmode="decimal" placeholder="100,00" value="${values.price}" required></label>
${fieldError(errors.price)}
<button>${submit}</button>
</form>`;
}
