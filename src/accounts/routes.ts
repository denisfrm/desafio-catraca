import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Deps, FeatureRoutes } from '../app.ts';
import { textField } from '../web/form.ts';
import { html, layout, sendHtml } from '../web/html.ts';
import { createSession, SESSION_COOKIE } from './sessions.ts';
import { authenticate, type User } from './users.ts';

export const accountRoutes: FeatureRoutes = (scope, deps) => {
  scope.get('/entrar', (request, reply) => sendHtml(reply, loginPage(request)));

  scope.post('/entrar', async (request, reply) => {
    const email = textField(request.body, 'email');
    const user = await authenticate(deps.pool, email, textField(request.body, 'password'));
    if (!user) {
      return sendHtml(reply, loginPage(request, email, 'E-mail ou senha inválidos'), 401);
    }
    await startSession(deps, reply, user);
    return reply.redirect(user.role === 'organizer' ? '/organizador' : '/', 303);
  });
};

async function startSession({ pool, config }: Deps, reply: FastifyReply, user: User) {
  const token = await createSession(pool, user.id, config.sessionDays);
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: config.sessionDays * 24 * 60 * 60,
  });
}

function loginPage(request: FastifyRequest, email = '', error?: string): string {
  return layout({
    title: 'Entrar',
    user: request.user,
    body: html`${error && html`<p class="error" role="alert">${error}</p>`}
<form method="post" action="/entrar">
<label>E-mail <input type="email" name="email" value="${email}" required></label>
<label>Senha <input type="password" name="password" required></label>
<button>Entrar</button>
</form>`,
  });
}
