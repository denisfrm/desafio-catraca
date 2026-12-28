import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Deps, FeatureRoutes } from '../app.ts';
import { textField } from '../web/form.ts';
import { html, layout, sendHtml } from '../web/html.ts';
import { createSession, deleteSession, SESSION_COOKIE } from './sessions.ts';
import {
  authenticate,
  createParticipant,
  isValidEmail,
  normalizeEmail,
  type User,
} from './users.ts';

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

  scope.get('/cadastro', (request, reply) => sendHtml(reply, signupPage(request)));

  scope.post('/cadastro', async (request, reply) => {
    const values = {
      name: textField(request.body, 'name').trim(),
      email: normalizeEmail(textField(request.body, 'email')),
    };
    const password = textField(request.body, 'password');

    const errors = validateSignup({ ...values, password });
    if (Object.keys(errors).length > 0) {
      return sendHtml(reply, signupPage(request, values, errors), 422);
    }
    const user = await createParticipant(deps.pool, { ...values, password });
    if (user === 'email_taken') {
      const taken = { email: 'Este e-mail já está em uso' };
      return sendHtml(reply, signupPage(request, values, taken), 422);
    }
    await startSession(deps, reply, user);
    return reply.redirect('/', 303);
  });

  scope.post('/sair', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await deleteSession(deps.pool, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.redirect('/', 303);
  });
};

type SignupErrors = { name?: string; email?: string; password?: string };

function validateSignup(input: { name: string; email: string; password: string }): SignupErrors {
  const errors: SignupErrors = {};
  if (input.name === '') errors.name = 'Informe o nome';
  else if (input.name.includes('\0')) errors.name = 'Nome inválido';
  if (!isValidEmail(input.email)) errors.email = 'E-mail inválido';
  if ([...input.password].length < 8) {
    errors.password = 'A senha precisa ter pelo menos 8 caracteres';
  } else if (input.password.includes('\0')) errors.password = 'Senha inválida';
  return errors;
}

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
    body: html`${fieldError(error)}
<form method="post" action="/entrar">
<label>E-mail <input type="email" name="email" value="${email}" required></label>
<label>Senha <input type="password" name="password" required></label>
<button>Entrar</button>
</form>`,
  });
}

function signupPage(
  request: FastifyRequest,
  values = { name: '', email: '' },
  errors: SignupErrors = {},
): string {
  return layout({
    title: 'Criar conta',
    user: request.user,
    body: html`<form method="post" action="/cadastro">
<label>Nome <input name="name" value="${values.name}" required></label>
${fieldError(errors.name)}
<label>E-mail <input type="email" name="email" value="${values.email}" required></label>
${fieldError(errors.email)}
<label>Senha <input type="password" name="password" minlength="8" required></label>
${fieldError(errors.password)}
<button>Criar conta</button>
</form>`,
  });
}

function fieldError(message?: string) {
  return message && html`<p class="error" role="alert">${message}</p>`;
}
