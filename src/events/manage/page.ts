import type { User } from '../../accounts/users.ts';
import { formatBRL, formatDateTime } from '../../web/format.ts';
import { type Html, html, layout } from '../../web/html.ts';
import type { EventWithSeats } from '../events.ts';
import { type EventFormState, eventForm, valuesOf } from '../form.ts';
import { type ManageContext, sections } from './sections.ts';

export const STATUS_LABELS = { draft: 'Rascunho', published: 'Publicado', cancelled: 'Cancelado' };

export async function renderManagePage(
  ctx: ManageContext & { user: User | null },
  { notice, form }: { notice?: Html; form?: EventFormState } = {},
): Promise<string> {
  const { event, user } = ctx;
  const parts: (Html | null)[] = [];
  for (const section of sections) parts.push(await section(ctx));

  return layout({
    title: event.name,
    user,
    body: html`${notice}
<dl>
<dt>Estado</dt><dd>${STATUS_LABELS[event.status]}</dd>
<dt>Data</dt><dd>${formatDateTime(event.startsAt)}</dd>
<dt>Local</dt><dd>${event.location}</dd>
<dt>Lotação</dt><dd>${event.capacity}</dd>
<dt>Preço</dt><dd>${formatBRL(event.priceCents)}</dd>
<dt>Vagas disponíveis</dt><dd>${event.available}</dd>
</dl>
${
  event.status === 'draft' &&
  html`<form method="post" action="/organizador/eventos/${event.id}/publicar">
<button>Publicar</button>
</form>`
}
${parts}
${event.status !== 'cancelled' && editSection(event, form)}`,
  });
}

function editSection(event: EventWithSeats, form?: EventFormState): Html {
  return html`<h2>Editar evento</h2>
${eventForm({
  action: `/organizador/eventos/${event.id}`,
  submit: 'Salvar',
  ...(form ?? { values: valuesOf(event), errors: {} }),
})}`;
}
