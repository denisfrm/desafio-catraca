import type { ManageSection } from '../events/manage/sections.ts';
import { html } from '../web/html.ts';

export const cancellationSection: ManageSection = async ({ event }) =>
  event.status === 'published'
    ? html`<p><a href="/organizador/eventos/${event.id}/cancelar">Cancelar evento</a></p>
`
    : null;
