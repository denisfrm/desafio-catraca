import type { FastifyRequest } from 'fastify';
import type { FeatureRoutes } from '../app.ts';
import { formatBRL, formatDateTime } from '../web/format.ts';
import { type Html, html, layout, sendHtml, sendNotFound } from '../web/html.ts';
import { type EventWithSeats, findOnSale, listOnSale } from './events.ts';

export const eventRoutes: FeatureRoutes = (scope, { pool }) => {
  scope.get('/', async (request, reply) =>
    sendHtml(reply, showcasePage(request, await listOnSale(pool))),
  );

  scope.get<{ Params: { id: string } }>('/eventos/:id', async (request, reply) => {
    const event = await findOnSale(pool, request.params.id);
    if (!event) return sendNotFound(request, reply);
    return sendHtml(reply, layout({ title: event.name, user: request.user, body: details(event) }));
  });
};

function showcasePage(request: FastifyRequest, events: EventWithSeats[]): string {
  const items = events.map(
    (event) => html`<article>
<h2><a href="/eventos/${event.id}">${event.name}</a></h2>
${details(event)}
</article>
`,
  );
  return layout({
    title: 'Eventos',
    user: request.user,
    body: items.length > 0 ? html`${items}` : html`<p>Nenhum evento à venda no momento</p>`,
  });
}

function details(event: EventWithSeats): Html {
  return html`<p>${formatDateTime(event.startsAt)}, ${event.location}</p>
<p>${formatBRL(event.priceCents)}</p>
<p>Vagas disponíveis: ${event.available}</p>
${event.available === 0 && html`<p><strong>Ingressos esgotados</strong></p>`}`;
}
