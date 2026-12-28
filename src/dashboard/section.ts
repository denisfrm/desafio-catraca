import type { ManageSection } from '../events/manage/sections.ts';
import { formatBRL } from '../web/format.ts';
import { html } from '../web/html.ts';
import { dashboardOf } from './dashboard.ts';

export const dashboardSection: ManageSection = async ({ db, event }) => {
  const { confirmed, pending, checkins, revenueCents, refunded } = await dashboardOf(db, event.id);
  return html`<h2>Painel</h2>
<dl>
<dt>Confirmados</dt><dd>${confirmed}</dd>
<dt>Pendentes</dt><dd>${pending}</dd>
<dt>Check-ins</dt><dd>${checkins}</dd>
<dt>Vagas disponíveis</dt><dd>${event.available}</dd>
<dt>Receita</dt><dd>${formatBRL(revenueCents)}</dd>
<dt>Estornados</dt><dd>${refunded}</dd>
</dl>
`;
};
