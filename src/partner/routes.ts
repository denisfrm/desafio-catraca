import type { FastifyReply } from 'fastify';
import { partnerFromKey } from '../accounts/partners.ts';
import type { FeatureRoutes } from '../app.ts';
import { listOnSale } from '../events/events.ts';
import { toIsoBrasilia } from '../web/format.ts';

export const partnerRoutes: FeatureRoutes = (scope, { pool }) => {
  scope.register(
    async (api) => {
      api.addHook('onRequest', async (request, reply) => {
        const key = request.headers['x-api-key'];
        const partner = typeof key === 'string' && (await partnerFromKey(pool, key));
        if (!partner) return sendError(reply, 401, 'unauthorized');
      });

      // Sem isto, rota inexistente cai no 404 da raiz e o hook acima não roda.
      api.setNotFoundHandler((_request, reply) => sendError(reply, 404, 'not_found'));

      api.setErrorHandler((error, request, reply) => {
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
    },
    { prefix: '/api/partner' },
  );
};

function sendError(reply: FastifyReply, status: number, error: string) {
  return reply.code(status).send({ error });
}
