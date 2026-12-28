import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import fastify, { type FastifyError, type FastifyInstance, type FastifyRequest } from 'fastify';
import type pg from 'pg';
import { accountRoutes } from './accounts/routes.ts';
import { SESSION_COOKIE, userFromSession } from './accounts/sessions.ts';
import type { User } from './accounts/users.ts';
import type { Config } from './config.ts';
import { html, layout, sendHtml } from './web/html.ts';

declare module 'fastify' {
  interface FastifyRequest {
    user: User | null;
  }
}

export type Deps = { pool: pg.Pool; config: Config };
export type FeatureRoutes = (scope: FastifyInstance, deps: Deps) => void;

const homeRoutes: FeatureRoutes = (scope) => {
  scope.get('/', (request, reply) =>
    sendHtml(
      reply,
      layout({
        title: 'Eventos',
        user: request.user,
        body: html`<p>Ingressos para eventos pequenos.</p>`,
      }),
    ),
  );
};

export const publicRoutes: FeatureRoutes[] = [homeRoutes, accountRoutes];

const LOGGER = {
  serializers: {
    // Sem a query string, que pode trazer campos de formulário.
    req: (request: FastifyRequest) => ({
      method: request.method,
      path: request.url.split('?')[0],
    }),
  },
};

export async function buildApp(
  deps: Deps,
  { logger = true }: { logger?: boolean } = {},
): Promise<FastifyInstance> {
  const app: FastifyInstance = fastify({ logger: logger && LOGGER });

  await app.register(cookie);
  await app.register(formbody);

  app.decorateRequest('user', null);
  app.addHook('onRequest', async (request) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) request.user = await userFromSession(deps.pool, token);
  });

  app.setNotFoundHandler((request, reply) =>
    sendHtml(
      reply,
      layout({
        title: 'Página não encontrada',
        user: request.user,
        body: html`<p>O endereço não existe.</p>`,
      }),
      404,
    ),
  );

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status < 500) {
      const body = html`<p>Não foi possível entender o pedido.</p>`;
      const page = layout({ title: 'Requisição inválida', user: request.user, body });
      return sendHtml(reply, page, status);
    }
    request.log.error({ err: error }, 'request failed');
    const body = html`<p>Algo deu errado. Tente de novo em instantes.</p>`;
    return sendHtml(reply, layout({ title: 'Erro interno', user: request.user, body }), 500);
  });

  app.get('/health', { logLevel: 'warn' }, async () => {
    await deps.pool.query('SELECT 1');
    return { status: 'ok' };
  });

  for (const routes of publicRoutes) routes(app, deps);

  return app;
}
