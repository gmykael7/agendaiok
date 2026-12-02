import { TEAM_PLAN_PRICE_LABEL, WHATSAPP_ADDON_PRICE_LABEL } from '../utils/tenantPlan';

export const CANONICAL_APP_ORIGIN = 'https://meuagendai.fun';
export const TEAM_UPGRADE_URL = 'https://wa.me/5584981937580?text=' + encodeURIComponent(`Olá! Quero ativar o plano Equipe do AgendAI por ${TEAM_PLAN_PRICE_LABEL} para toda a equipe.`);
export const WHATSAPP_ADDON_URL = 'https://wa.me/5584981937580?text=' + encodeURIComponent(`Olá! Quero ativar o WhatsApp Oficial do AgendAI com o adicional mensal de ${WHATSAPP_ADDON_PRICE_LABEL}.`);

const isLocalDevelopmentHost = (hostname: string) =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname.endsWith('.localhost');

/**
 * URL pública oficial do AgendaAI.
 * Em desenvolvimento local, preserva a origem local para facilitar testes.
 * Em produção/preview, todos os links compartilhados usam o domínio oficial.
 */
export const getPublicAppOrigin = (): string => {
  if (typeof window !== 'undefined' && isLocalDevelopmentHost(window.location.hostname)) {
    return window.location.origin;
  }
  return CANONICAL_APP_ORIGIN;
};

export const getClientBookingUrl = (slug: string): string =>
  `${getPublicAppOrigin()}/agendar/${encodeURIComponent(slug)}`;

export const getTvDisplayUrl = (slug: string): string =>
  `${getPublicAppOrigin()}/tv/${encodeURIComponent(slug)}`;

export const getAdminAppUrl = (pathname = '/'): string => {
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${getPublicAppOrigin()}${normalizedPath}`;
};

export const getAppointmentAgendaUrl = (appointmentId: string): string => {
  const url = new URL(getAdminAppUrl('/'));
  url.searchParams.set('tab', 'agenda');
  url.searchParams.set('appointment', appointmentId);
  url.hash = 'login';
  return url.toString();
};
