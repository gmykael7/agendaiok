export type TenantPlan = 'free' | 'team' | 'trial' | 'basic' | 'professional' | 'premium';

export const TEAM_PLAN_PRICE_LABEL = 'R$ 59,90/mês';
export const WHATSAPP_ADDON_PRICE_LABEL = 'R$ 35,00/mês';
export const FREE_TEAM_LIMIT_MESSAGE = `O plano gratuito inclui 1 profissional ativo. Para adicionar mais profissionais, ative o plano Equipe por ${TEAM_PLAN_PRICE_LABEL} para toda a equipe com o suporte do AgendAI.`;
export const WHATSAPP_PLAN_REQUIRED_MESSAGE = `A ativação do WhatsApp Oficial está disponível a partir de 2 profissionais ativos ou com o adicional mensal de ${WHATSAPP_ADDON_PRICE_LABEL}.`;

type PlanAccount = { plan?: string; account_status?: string; whatsapp_paid_enabled?: boolean };
type Professional = { id?: string; active?: boolean };

export const hasPaidTeamPlan = (org?: PlanAccount | null): boolean =>
  org?.account_status !== 'suspended' && ['team', 'basic', 'professional', 'premium'].includes(org?.plan || '');

export const activeProfessionals = (barbers?: Professional[]): Professional[] =>
  (Array.isArray(barbers) ? barbers : []).filter(barber => barber && barber.active !== false);

// WhatsApp Oficial exige ao menos 2 profissionais ativos ou adicional mensal pago de R$ 35,00.
export const hasWhatsAppActivationAccess = (org?: PlanAccount | null, barbers?: Professional[]): boolean => {
  if (org?.account_status === 'suspended') return false;
  if (org?.whatsapp_paid_enabled === true) return true;
  return activeProfessionals(barbers).length >= 2;
};

// Equipes antigas mantêm a capacidade atual; ampliar exige um plano pago.
export const exceedsFreeTeamLimit = (org: PlanAccount | undefined, incoming: Professional[], current: Professional[] = []): boolean => {
  if (hasPaidTeamPlan(org)) return false;
  return activeProfessionals(incoming).length > Math.max(1, activeProfessionals(current).length);
};
