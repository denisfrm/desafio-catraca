import type { FastifyInstance } from 'fastify';
import type { Deps, FeatureRoutes } from '../app.ts';
import { html, layout, sendHtml, sendNotFound } from '../web/html.ts';

const homeRoutes: FeatureRoutes = (scope) => {
  scope.get('/', (request, reply) =>
    sendHtml(
      reply,
      layout({
        title: 'Área do organizador',
        user: request.user,
        body: html`<p>Você ainda não tem eventos.</p>`,
      }),
    ),
  );
};

/** Os caminhos são relativos a `/organizador`, e `request.user` é sempre organizador. */
export const organizerRoutes: FeatureRoutes[] = [homeRoutes];

export async function registerOrganizerScope(app: FastifyInstance, deps: Deps): Promise<void> {
  await app.register(
    async (scope) => {
      scope.addHook('onRequest', async (request, reply) => {
        if (!request.user) return reply.redirect('/entrar', 303);
        if (request.user.role !== 'organizer') {
          const body = html`<p>Esta área é só para organizadores.</p>`;
          const page = layout({ title: 'Acesso negado', user: request.user, body });
          return sendHtml(reply, page, 403);
        }
      });

      // Sem isto, rota inexistente cai no 404 da raiz e o hook acima não roda.
      scope.setNotFoundHandler(sendNotFound);

      for (const routes of organizerRoutes) routes(scope, deps);
    },
    { prefix: '/organizador' },
  );
}
