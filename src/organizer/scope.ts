import type { FastifyInstance } from 'fastify';
import type { Deps, FeatureRoutes } from '../app.ts';
import { cancellationRoutes } from '../cancellation/routes.ts';
import { checkinRoutes } from '../checkin/routes.ts';
import { manageRoutes } from '../events/manage/routes.ts';
import { sendForbidden, sendNotFound } from '../web/html.ts';

/** Os caminhos são relativos a `/organizador`, e `request.user` é sempre organizador. */
export const organizerRoutes: FeatureRoutes[] = [manageRoutes, checkinRoutes, cancellationRoutes];

export async function registerOrganizerScope(app: FastifyInstance, deps: Deps): Promise<void> {
  await app.register(
    async (scope) => {
      scope.addHook('onRequest', async (request, reply) => {
        if (!request.user) return reply.redirect('/entrar', 303);
        if (request.user.role !== 'organizer') {
          return sendForbidden(request, reply, 'Esta área é só para organizadores.');
        }
      });

      // Sem isto, rota inexistente cai no 404 da raiz e o hook acima não roda.
      scope.setNotFoundHandler(sendNotFound);

      for (const routes of organizerRoutes) routes(scope, deps);
    },
    { prefix: '/organizador' },
  );
}
