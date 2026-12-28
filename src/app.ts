import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import fastify, { type FastifyError, type FastifyInstance, type FastifyRequest } from 'fastify';
import type pg from 'pg';
import { accountRoutes } from './accounts/routes.ts';
import { SESSION_COOKIE, userFromSession } from './accounts/sessions.ts';
import type { User } from './accounts/users.ts';
import type { Config } from './config.ts';
import { eventRoutes } from './events/routes.ts';
import type { Gateway } from './gateway/simulated.ts';
import { registerOrganizerScope } from './organizer/scope.ts';
import { partnerRoutes } from './partner/routes.ts';
import { ticketRoutes } from './tickets/routes.ts';
import { html, layout, sendHtml, sendNotFound } from './web/html.ts';

declare module 'fastify' {
  interface FastifyRequest {
    user: User | null;
  }
}

export type Deps = { pool: pg.Pool; config: Config; gateway: Gateway };
export type FeatureRoutes = (scope: FastifyInstance, deps: Deps) => void;

export const publicRoutes: FeatureRoutes[] = [
  eventRoutes,
  accountRoutes,
  ticketRoutes,
  partnerRoutes,
];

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
  const app: FastifyInstance = fastify({
    logger: logger && LOGGER,
    // Acima do que o Node aceita em uma URL: id longo é só inexistente, e não 414 antes dos hooks.
    routerOptions: { maxParamLength: 16 * 1024 },
    rewriteUrl: (request) => escapeMalformedPath(request.url ?? '/'),
  });

  await app.register(cookie);
  await app.register(formbody);

  app.decorateRequest('user', null);
  app.addHook('onRequest', async (request) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) request.user = await userFromSession(deps.pool, token);
  });

  app.setNotFoundHandler(sendNotFound);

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
  await registerOrganizerScope(app, deps);

  return app;
}

/**
 * Escapa o `%` dos trechos do caminho que não decodificam. Sem isto, o Fastify responde 400 antes
 * dos hooks; com isto, o trecho vira um id inexistente.
 */
function escapeMalformedPath(url: string): string {
  const [path = ''] = url.split('?', 1);
  const escaped = path.split('/').map((segment) => {
    try {
      decodeURIComponent(segment);
      return segment;
    } catch {
      return segment.replaceAll('%', '%25');
    }
  });
  return escaped.join('/') + url.slice(path.length);
}
