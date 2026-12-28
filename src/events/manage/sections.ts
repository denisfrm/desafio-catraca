import { cancellationSection } from '../../cancellation/section.ts';
import { checkinSection } from '../../checkin/section.ts';
import { dashboardSection } from '../../dashboard/section.ts';
import type { Db } from '../../db.ts';
import type { Html } from '../../web/html.ts';
import type { EventWithSeats } from '../events.ts';

export type ManageContext = { db: Db; event: EventWithSeats };
export type ManageSection = (ctx: ManageContext) => Promise<Html | null>;

/** Partes da página de gestão, na ordem em que aparecem, antes da edição. */
export const sections: ManageSection[] = [dashboardSection, checkinSection, cancellationSection];
