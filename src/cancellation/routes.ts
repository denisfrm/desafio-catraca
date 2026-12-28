import type { FastifyReply, FastifyRequest } from 'fastify';
import type { User } from '../accounts/users.ts';
import type { FeatureRoutes } from '../app.ts';
import { type EventWithSeats, findOwned } from '../events/events.ts';
import { renderManagePage } from '../events/manage/page.ts';
import { fieldError } from '../web/form.ts';
import { html, layout, sendHtml, sendNotFound } from '../web/html.ts';
import { cancelEvent } from './cancel.ts';

type ById = { Params: { id: string } };

export const cancellationRoutes: FeatureRoutes = (scope, { pool }) => {
  // O escopo só deixa passar organizador logado.
  const organizerId = (request: FastifyRequest) => (request.user as User).id;

  scope.get<ById>('/eventos/:id/cancelar', async (request, reply) => {
    const event = await findOwned(pool, organizerId(request), request.params.id);
    if (!event) return sendNotFound(request, reply);
    if (event.status !== 'published') return sendConflict(request, reply, event);
    return sendHtml(reply, confirmationPage(request, event));
  });

  scope.post<ById>('/eventos/:id/cancelar', async (request, reply) => {
    const { id } = request.params;
    const result = await cancelEvent(pool, organizerId(request), id);
    if (result === 'ok') return reply.redirect(`/organizador/eventos/${id}`, 303);
    const event = result === 'not_published' && (await findOwned(pool, organizerId(request), id));
    if (!event) return sendNotFound(request, reply);
    return sendConflict(request, reply, event);
  });

  async function sendConflict(request: FastifyRequest, reply: FastifyReply, event: EventWithSeats) {
    const notice = fieldError('Só um evento publicado pode ser cancelado');
    const ctx = { db: pool, event, user: request.user };
    return sendHtml(reply, await renderManagePage(ctx, { notice }), 409);
  }
};

function confirmationPage(request: FastifyRequest, event: EventWithSeats): string {
  const manage = `/organizador/eventos/${event.id}`;
  return layout({
    title: 'Cancelar evento',
    user: request.user,
    body: html`<p>Você vai cancelar o evento <strong>${event.name}</strong>.</p>
<p>Esta ação é irreversível: o evento sai de venda e não pode mais ser editado nem publicado. Os ingressos confirmados são estornados e os pendentes, cancelados.</p>
<form method="post" action="${manage}/cancelar">
<button>Confirmar cancelamento</button>
</form>
<p><a href="${manage}">Voltar sem cancelar</a></p>`,
  });
}
