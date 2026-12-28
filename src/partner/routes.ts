import type { FastifyError, FastifyReply } from 'fastify';
import { partnerFromKey } from '../accounts/partners.ts';
import { isValidEmail } from '../accounts/users.ts';
import type { FeatureRoutes } from '../app.ts';
import { listOnSale } from '../events/events.ts';
import { isValidCard, purchaseTicket } from '../tickets/purchase.ts';
import { findTicket } from '../tickets/tickets.ts';
import { toIsoBrasilia } from '../web/format.ts';

export const partnerRoutes: FeatureRoutes = (scope, { pool, gateway }) => {
  scope.register(
    async (api) => {
      api.addHook('onRequest', async (request, reply) => {
        const key = request.headers['x-api-key'];
        const partner = typeof key === 'string' && (await partnerFromKey(pool, key));
        if (!partner) return sendError(reply, 401, 'unauthorized');
      });

      // Sem isto, rota inexistente cai no 404 da raiz e o hook acima não roda.
      api.setNotFoundHandler((_request, reply) => sendError(reply, 404, 'not_found'));

      // Corpo ilegível é corpo inválido, seja qual for o Content-Type.
      api.removeAllContentTypeParsers();
      api.addContentTypeParser('*', { parseAs: 'string' }, (_request, body, done) =>
        done(null, parseJson(body as string)),
      );

      api.setErrorHandler<FastifyError>((error, request, reply) => {
        // Erros 4xx do Fastify vêm da leitura do corpo, como o grande demais.
        if ((error.statusCode ?? 500) < 500) return sendError(reply, 422, 'invalid_request');
        request.log.error({ err: error }, 'partner request failed');
        return sendError(reply, 500, 'internal_error');
      });

      api.get('/events', async () =>
        (await listOnSale(pool)).map((event) => ({
          id: event.id,
          name: event.name,
          startsAt: toIsoBrasilia(event.startsAt),
          priceCents: event.priceCents,
          availableSeats: event.available,
        })),
      );

      api.post<{ Params: { id: string } }>('/events/:id/purchases', async (request, reply) => {
        const purchase = parsePurchase(request.body);
        if (!purchase) return sendError(reply, 422, 'invalid_request');

        const result = await purchaseTicket(
          pool,
          { ...purchase, eventId: request.params.id, channel: 'partner', buyerId: null },
          gateway,
        );
        if (!result.ok) {
          return sendError(reply, result.error === 'sold_out' ? 409 : 404, result.error);
        }
        const { id, code, status } = result.ticket;
        return reply.code(202).send({ ticketId: id, code, status });
      });

      api.get<{ Params: { id: string } }>('/tickets/:id', async (request, reply) => {
        const ticket = await findTicket(pool, request.params.id);
        if (!ticket) return sendError(reply, 404, 'ticket_not_found');
        const { id, code, eventId, status, checkedIn } = ticket;
        return { ticketId: id, code, eventId, status, checkedIn };
      });
    },
    { prefix: '/api/partner' },
  );
};

function sendError(reply: FastifyReply, status: number, error: string) {
  return reply.code(status).send({ error });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function parsePurchase(body: unknown): { buyerEmail: string; cardNumber: string } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { buyerEmail, cardNumber } = body as Record<string, unknown>;
  return isValidEmail(buyerEmail) && isValidCard(cardNumber) ? { buyerEmail, cardNumber } : null;
}
