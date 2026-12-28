import type { FastifyReply, FastifyRequest } from 'fastify';
import type { User } from '../accounts/users.ts';

export class Html {
  readonly value: string;
  constructor(value: string) {
    this.value = value;
  }
}

type HtmlValue = Html | string | number | null | undefined | false | HtmlValue[];

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function raw(value: string): Html {
  return new Html(value);
}

/** Escapa todo valor interpolado, exceto `Html`. Nulo, indefinido e falso somem. */
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): Html {
  return new Html(String.raw({ raw: strings }, ...values.map(render)));
}

function render(value: HtmlValue): string {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof Html) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}

export function layout({
  title,
  user,
  body,
}: {
  title: string;
  user: User | null;
  body: Html;
}): string {
  return html`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} - Catraca</title>
<style>
body { font-family: system-ui, sans-serif; max-width: 48rem; margin: 0 auto; padding: 1rem; line-height: 1.5; }
nav { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; border-bottom: 1px solid #ccc; padding-bottom: 1rem; }
nav form { margin: 0; }
label { display: block; margin-top: 1rem; }
input { display: block; font: inherit; padding: 0.4rem; }
button { font: inherit; padding: 0.4rem 1rem; }
form > button { margin-top: 1rem; }
nav form > button { margin-top: 0; }
.error { color: #a40000; }
</style>
</head>
<body>
${navigation(user)}
<main>
<h1>${title}</h1>
${body}
</main>
</body>
</html>`.value;
}

function navigation(user: User | null): Html {
  return html`<nav>
<a href="/">Catraca</a>
${
  user
    ? html`${
        user.role === 'organizer'
          ? raw('<a href="/organizador">Área do organizador</a>')
          : raw('<a href="/meus-ingressos">Meus ingressos</a>')
      }
<span>${user.name}</span>
<form method="post" action="/sair"><button>Sair</button></form>`
    : html`<a href="/entrar">Entrar</a>
<a href="/cadastro">Criar conta</a>`
}
</nav>`;
}

export function sendHtml(reply: FastifyReply, page: string, status = 200): FastifyReply {
  return reply.code(status).type('text/html; charset=utf-8').send(page);
}

export function sendForbidden(
  request: FastifyRequest,
  reply: FastifyReply,
  message: string,
): FastifyReply {
  const body = html`<p>${message}</p>`;
  return sendHtml(reply, layout({ title: 'Acesso negado', user: request.user, body }), 403);
}

export function sendNotFound(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const body = html`<p>O endereço não existe.</p>`;
  return sendHtml(reply, layout({ title: 'Página não encontrada', user: request.user, body }), 404);
}
