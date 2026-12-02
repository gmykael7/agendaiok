import type { Organization, Service } from '../types';

export type BusinessType = 'barbershop' | 'salon';

export interface BusinessTypeOption {
  id: BusinessType;
  label: string;
  shortLabel: string;
  description: string;
}

export const BUSINESS_TYPE_OPTIONS: BusinessTypeOption[] = [
  {
    id: 'barbershop',
    label: 'Barbearia',
    shortLabel: 'Barbearia',
    description: 'Cortes, barba, combos e atendimento por barbeiro.',
  },
  {
    id: 'salon',
    label: 'Salão de Beleza',
    shortLabel: 'Salão',
    description: 'Cabelo, escova, unhas, sobrancelhas e estética.',
  },
];

export interface BusinessTerminology {
  type: BusinessType;
  isSalon: boolean;
  businessLabel: string;
  businessLower: string;
  businessShortLabel: string;
  businessShortLower: string;
  businessPlural: string;
  prepositionDaDo: string;
  prepositionNaNo: string;
  prepositionPelaPelo: string;
  prepositionAAo: string;
  definiteArticle: string;
  definiteArticleCap: string;
  professionalSingular: string;
  professionalSingularLower: string;
  professionalPlural: string;
  professionalPluralLower: string;
  teamTitle: string;
  addProfessional: string;
  defaultRole: string;
  rolePlaceholder: string;
  loyaltyExample: string;
  namePlaceholder: string;
  slugPlaceholder: string;
}

const BARBERSHOP_TERMINOLOGY: BusinessTerminology = {
  type: 'barbershop',
  isSalon: false,
  businessLabel: 'Barbearia',
  businessLower: 'barbearia',
  businessShortLabel: 'Barbearia',
  businessShortLower: 'barbearia',
  businessPlural: 'barbearias',
  prepositionDaDo: 'da barbearia',
  prepositionNaNo: 'na barbearia',
  prepositionPelaPelo: 'pela barbearia',
  prepositionAAo: 'à barbearia',
  definiteArticle: 'a barbearia',
  definiteArticleCap: 'A barbearia',
  professionalSingular: 'Barbeiro',
  professionalSingularLower: 'barbeiro',
  professionalPlural: 'Barbeiros',
  professionalPluralLower: 'barbeiros',
  teamTitle: 'Barbeiros & Comissões',
  addProfessional: 'Adicionar Barbeiro',
  defaultRole: 'Barbeiro',
  rolePlaceholder: 'Ex: Barbeiro Sênior, Especialista em Degradê...',
  loyaltyExample: '1 Corte Grátis',
  namePlaceholder: 'Ex: Barbearia Vanguarda',
  slugPlaceholder: 'barbearia-vanguarda',
};

const SALON_TERMINOLOGY: BusinessTerminology = {
  type: 'salon',
  isSalon: true,
  businessLabel: 'Salão de Beleza',
  businessLower: 'salão de beleza',
  businessShortLabel: 'Salão',
  businessShortLower: 'salão',
  businessPlural: 'salões de beleza',
  prepositionDaDo: 'do salão',
  prepositionNaNo: 'no salão',
  prepositionPelaPelo: 'pelo salão',
  prepositionAAo: 'ao salão',
  definiteArticle: 'o salão',
  definiteArticleCap: 'O salão',
  professionalSingular: 'Profissional',
  professionalSingularLower: 'profissional',
  professionalPlural: 'Profissionais',
  professionalPluralLower: 'profissionais',
  teamTitle: 'Profissionais & Comissões',
  addProfessional: 'Adicionar Profissional',
  defaultRole: 'Cabeleireiro(a)',
  rolePlaceholder: 'Ex: Cabeleireira, Manicure, Designer de Sobrancelhas...',
  loyaltyExample: '1 Serviço Grátis',
  namePlaceholder: 'Ex: Studio Bela Forma',
  slugPlaceholder: 'studio-bela-forma',
};

export function normalizeBusinessType(value?: unknown): BusinessType {
  return value === 'salon' ? 'salon' : 'barbershop';
}

export function isSalonBusiness(
  orgOrType?: Pick<Organization, 'business_type'> | BusinessType | null,
): boolean {
  if (typeof orgOrType === 'string') return orgOrType === 'salon';
  return orgOrType?.business_type === 'salon';
}

export function getBusinessTerminology(
  orgOrType?: Pick<Organization, 'business_type'> | BusinessType | null,
): BusinessTerminology {
  return isSalonBusiness(orgOrType) ? SALON_TERMINOLOGY : BARBERSHOP_TERMINOLOGY;
}

const SALON_SERVICE_TEMPLATES: Omit<Service, 'org_id'>[] = [
  { id: 's1', name: 'Corte Feminino', description: 'Corte personalizado com finalização.', price: 65, duration_minutes: 50, category: 'Cabelo', active: true },
  { id: 's2', name: 'Escova Modelada', description: 'Lavagem, proteção térmica e escova.', price: 55, duration_minutes: 45, category: 'Cabelo', active: true },
  { id: 's3', name: 'Hidratação & Reconstrução', description: 'Tratamento nutritivo para brilho e maciez.', price: 80, duration_minutes: 50, category: 'Tratamentos', active: true },
  { id: 's4', name: 'Manicure & Pedicure', description: 'Cutilagem, hidratação e esmaltação.', price: 60, duration_minutes: 60, category: 'Unhas', active: true },
  { id: 's5', name: 'Design de Sobrancelhas', description: 'Mapeamento facial e alinhamento dos fios.', price: 40, duration_minutes: 30, category: 'Sobrancelhas', active: true },
];

export function buildSalonInitialServices(orgId: string): Service[] {
  return SALON_SERVICE_TEMPLATES.map((service) => ({ ...service, org_id: orgId }));
}
