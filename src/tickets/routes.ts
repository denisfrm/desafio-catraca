import type { FastifyReply, FastifyRequest } from 'fastify';
import type { User } from '../accounts/users.ts';
import type { FeatureRoutes } from '../app.ts';
import { findOnSale } from '../events/events.ts';
import { eventPage } from '../events/routes.ts';
import { textField } from '../web/form.ts';
import { formatDateTime } from '../web/format.ts';
import { html, layout, sendForbidden, sendHtml, sendNotFound } from '../web/html.ts';
import { isValidCard, purchaseTicket } from './purchase.ts';
import { listByBuyer, statusLabel } from './tickets.ts';

export const ticketRoutes: FeatureRoutes = (scope, { pool, gateway }) => {
  const participantOnly = { onRequest: requireParticipant };

  scope.post<{ Params: { id: string } }>(
    '/eventos/:id/compras',
    participantOnly,
    async (request, reply) => {
      const eventId = request.params.id;
      const buyer = request.user as User;
      const cardNumber = textField(request.body, 'cardNumber');

      if (!isValidCard(cardNumber)) {
        const event = await findOnSale(pool, eventId);
        if (!event) return sendNotFound(request, reply);
        const error = 'O número do cartão precisa ter exatamente 16 dígitos, sem espaços';
        return sendHtml(reply, eventPage(request, event, error), 422);
      }

      const result = await purchaseTicket(
        pool,
        { eventId, channel: 'web', buyerId: buyer.id, buyerEmail: buyer.email, cardNumber },
        gateway,
      );
      if (result.ok) return reply.redirect('/meus-ingressos', 303);
      const event = result.error === 'sold_out' && (await findOnSale(pool, eventId));
      if (!event) return sendNotFound(request, reply);
      // Zero é o que a compra encontrou; uma recusa pode ter liberado vaga desde então.
      return sendHtml(reply, eventPage(request, { ...event, available: 0 }), 409);
    },
  );

  scope.get('/meus-ingressos', participantOnly, async (request, reply) => {
    const tickets = await listByBuyer(pool, (request.user as User).id);
    return sendHtml(reply, ticketsPage(request, tickets));
  });
};

async function requireParticipant(request: FastifyRequest, reply: FastifyReply) {
  if (!request.user) return reply.redirect('/entrar', 303);
  if (request.user.role !== 'participant') {
    return sendForbidden(request, reply, 'Só participantes compram ingressos.');
  }
}

function ticketsPage(
  request: FastifyRequest,
  tickets: Awaited<ReturnType<typeof listByBuyer>>,
): string {
  const items = tickets.map(
    (ticket) => html`<article>
<h2>${ticket.eventName}</h2>
<p>${formatDateTime(ticket.startsAt)}</p>
<p>Status: ${statusLabel(ticket.status)}</p>
<p>Código: <code>${ticket.code}</code></p>
</article>
`,
  );
  return layout({
    title: 'Meus ingressos',
    user: request.user,
    body: items.length > 0 ? html`${items}` : html`<p>Você ainda não comprou ingressos</p>`,
  });
}
