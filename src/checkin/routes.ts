import type { User } from '../accounts/users.ts';
import type { FeatureRoutes } from '../app.ts';
import { findOwned } from '../events/events.ts';
import { renderManagePage } from '../events/manage/page.ts';
import { textField } from '../web/form.ts';
import { html, sendHtml, sendNotFound } from '../web/html.ts';
import { checkIn, messages } from './checkin.ts';

export const checkinRoutes: FeatureRoutes = (scope, { pool }) => {
  scope.post<{ Params: { id: string } }>('/eventos/:id/checkin', async (request, reply) => {
    const { id } = request.params;
    const organizerId = (request.user as User).id;
    const code = textField(request.body, 'code');

    const result = await checkIn(pool, organizerId, id, code);
    const event = result !== 'not_found' && (await findOwned(pool, organizerId, id));
    if (!event) return sendNotFound(request, reply);

    // Sem redirecionar: um resultado na URL, reaberto, pareceria uma nova liberação.
    const notice = html`<p role="status"><strong>${messages[result]}</strong></p>
<p>Código informado: <code>${code}</code></p>`;
    return sendHtml(
      reply,
      await renderManagePage({ db: pool, event, user: request.user }, { notice }),
    );
  });
};
