import type { ManageSection } from '../events/manage/sections.ts';
import { html } from '../web/html.ts';

export const checkinSection: ManageSection = async ({ event }) => {
  if (event.status === 'draft') return null;
  return html`<h2>Check-in</h2>
<form method="post" action="/organizador/eventos/${event.id}/checkin">
<label>Código do ingresso <input name="code" autocomplete="off" autocapitalize="characters" required></label>
<button>Validar entrada</button>
</form>`;
};
