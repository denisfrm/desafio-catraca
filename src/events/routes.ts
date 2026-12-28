import type { FastifyRequest } from 'fastify';
import type { User } from '../accounts/users.ts';
import type { FeatureRoutes } from '../app.ts';
import { fieldError } from '../web/form.ts';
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
    return sendHtml(reply, eventPage(request, event));
  });
};

export function eventPage(request: FastifyRequest, event: EventWithSeats, error?: string): string {
  const { user } = request;
  return layout({
    title: event.name,
    user,
    body: html`${details(event)}
${fieldError(error)}
${event.available > 0 && purchaseSection(event.id, user)}`,
  });
}

function purchaseSection(eventId: string, user: User | null): Html | false {
  if (!user) return html`<p><a href="/entrar">Entre para comprar</a></p>`;
  if (user.role !== 'participant') return false;
  return html`<form method="post" action="/eventos/${eventId}/compras">
<label>Número do cartão, com 16 dígitos <input name="cardNumber" inputmode="numeric" pattern="[0-9]{16}" required></label>
<button>Comprar</button>
</form>`;
}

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
