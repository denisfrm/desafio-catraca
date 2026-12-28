import type { FastifyReply, FastifyRequest } from 'fastify';
import type { User } from '../../accounts/users.ts';
import type { FeatureRoutes } from '../../app.ts';
import { fieldError } from '../../web/form.ts';
import { formatDateTime } from '../../web/format.ts';
import { html, layout, sendHtml, sendNotFound } from '../../web/html.ts';
import {
  createEvent,
  type EventWithSeats,
  findOwned,
  listOwned,
  parseEventForm,
  publishEvent,
  updateEvent,
} from '../events.ts';
import { type EventFormState, eventForm, submittedValues } from '../form.ts';
import { renderManagePage, STATUS_LABELS } from './page.ts';

const CANNOT_EDIT = 'Evento cancelado não pode ser editado';
const CANNOT_PUBLISH = 'Só um rascunho pode ser publicado';

type ById = { Params: { id: string } };

export const manageRoutes: FeatureRoutes = (scope, { pool }) => {
  // O escopo só deixa passar organizador logado.
  const organizerId = (request: FastifyRequest) => (request.user as User).id;

  scope.get('/', async (request, reply) => {
    const events = await listOwned(pool, organizerId(request));
    return sendHtml(reply, listPage(request, events));
  });

  scope.get('/eventos/novo', (request, reply) => sendHtml(reply, createPage(request)));

  scope.post('/eventos', async (request, reply) => {
    const form = parseEventForm(request.body);
    if (!form.ok) {
      const state = { values: submittedValues(request.body), errors: form.errors };
      return sendHtml(reply, createPage(request, state), 422);
    }
    const event = await createEvent(pool, organizerId(request), form.value);
    return reply.redirect(`/organizador/eventos/${event.id}`, 303);
  });

  scope.get<ById>('/eventos/:id', async (request, reply) => {
    const event = await findOwned(pool, organizerId(request), request.params.id);
    if (!event) return sendNotFound(request, reply);
    return sendHtml(reply, await renderManagePage({ db: pool, event, user: request.user }));
  });

  scope.post<ById>('/eventos/:id', async (request, reply) => {
    const { id } = request.params;
    const event = await findOwned(pool, organizerId(request), id);
    if (!event) return sendNotFound(request, reply);
    if (event.status === 'cancelled') return sendConflict(request, reply, id, CANNOT_EDIT);

    const reject = async (event: EventWithSeats, errors: EventFormState['errors']) => {
      const form = { values: submittedValues(request.body), errors };
      const ctx = { db: pool, event, user: request.user };
      return sendHtml(reply, await renderManagePage(ctx, { form }), 422);
    };
    const form = parseEventForm(request.body);
    if (!form.ok) return reject(event, form.errors);

    const result = await updateEvent(pool, organizerId(request), id, form.value);
    if (result === 'not_found') return sendNotFound(request, reply);
    if (result === 'cancelled') return sendConflict(request, reply, id, CANNOT_EDIT);
    if (result === 'below_occupied') {
      // Relido, porque uma venda pode ter ocupado vagas durante o pedido.
      const current = (await findOwned(pool, organizerId(request), id)) ?? event;
      const capacity = `A lotação não pode ser menor que as vagas ocupadas (${current.occupied})`;
      return reject(current, { capacity });
    }
    return reply.redirect(`/organizador/eventos/${id}`, 303);
  });

  scope.post<ById>('/eventos/:id/publicar', async (request, reply) => {
    const { id } = request.params;
    const result = await publishEvent(pool, organizerId(request), id);
    if (result === 'not_found') return sendNotFound(request, reply);
    if (result === 'not_draft') return sendConflict(request, reply, id, CANNOT_PUBLISH);
    return reply.redirect(`/organizador/eventos/${id}`, 303);
  });

  /** 409 com a página de gestão relida, porque o estado pode ter mudado durante o pedido. */
  async function sendConflict(
    request: FastifyRequest,
    reply: FastifyReply,
    id: string,
    message: string,
  ) {
    const event = await findOwned(pool, organizerId(request), id);
    if (!event) return sendNotFound(request, reply);
    const notice = fieldError(message);
    const ctx = { db: pool, event, user: request.user };
    return sendHtml(reply, await renderManagePage(ctx, { notice }), 409);
  }
};

function listPage(request: FastifyRequest, events: EventWithSeats[]): string {
  const items = events.map(
    (event) => html`<li><a href="/organizador/eventos/${event.id}">${event.name}</a>,
${formatDateTime(event.startsAt)}, ${STATUS_LABELS[event.status]}</li>
`,
  );
  return layout({
    title: 'Área do organizador',
    user: request.user,
    body: html`<p><a href="/organizador/eventos/novo">Criar evento</a></p>
${items.length > 0 ? html`<ul>${items}</ul>` : html`<p>Você ainda não tem eventos.</p>`}`,
  });
}

const EMPTY: EventFormState = {
  values: { name: '', startsAt: '', location: '', capacity: '', price: '' },
  errors: {},
};

function createPage(request: FastifyRequest, state = EMPTY): string {
  return layout({
    title: 'Criar evento',
    user: request.user,
    body: eventForm({ action: '/organizador/eventos', submit: 'Criar rascunho', ...state }),
  });
}
