import React, { useState } from 'react';
import { CheckCircle2, Circle, Scissors, UsersRound, Clock3, Share2, X, Check } from 'lucide-react';
import { Barber, Organization, Service } from '../../types';
import { getClientBookingUrl } from '../../config/urls';
import { useClipboard } from '../../hooks/useClipboard';
import { appToast } from './ConfirmDialog';
import { getBusinessTerminology } from '../../utils/businessType';

interface OnboardingChecklistProps {
  org: Organization;
  barbers: Barber[];
  services: Service[];
  onNavigateToSettings: (tab: 'team' | 'services' | 'general') => void;
  onDismiss: () => void;
}

export const OnboardingChecklist: React.FC<OnboardingChecklistProps> = ({
  org,
  barbers,
  services,
  onNavigateToSettings,
  onDismiss,
}) => {
  const { copy, error } = useClipboard();
  const [linkShared, setLinkShared] = useState(false);

  const steps = [
    { label: 'Cadastre sua equipe', done: barbers.length > 0, icon: UsersRound, tab: 'team' as const },
    { label: 'Cadastre seus serviços', done: services.length > 0, icon: Scissors, tab: 'services' as const },
    { label: 'Configure seus horários', done: Boolean(org.open_hour && org.close_hour), icon: Clock3, tab: 'general' as const },
    { label: linkShared ? 'Link copiado!' : 'Compartilhe seu link', done: linkShared, icon: linkShared ? Check : Share2, tab: null },
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const nextStepIndex = steps.findIndex((step) => !step.done);
  const allDone = completedCount === steps.length;

  const copyLink = async () => {
    if (await copy(getClientBookingUrl(org.slug))) {
      setLinkShared(true);
      appToast('Link copiado! Agora basta enviar no WhatsApp dos clientes.');
    }
  };

  const runStep = (index: number) => {
    const step = steps[index];
    if (!step) return;
    if (step.tab) onNavigateToSettings(step.tab);
    else void copyLink();
  };

  return (
    <section className="onboarding-checklist rounded-[20px] border border-[rgb(255_255_255/0.12)] bg-[#0d1728] p-4 sm:p-5" aria-labelledby="onboarding-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-300">Configuração inicial · {completedCount} de {steps.length}</p>
          <h3 id="onboarding-title" className="mt-1 text-base font-bold text-white sm:text-lg">
            Prepare {getBusinessTerminology(org).isSalon ? 'seu salão' : 'sua barbearia'} para receber agendamentos
          </h3>
          <p className="mt-1 hidden text-sm text-slate-400 sm:block">Conclua as etapas essenciais antes de compartilhar sua página.</p>
        </div>
        <button type="button" onClick={onDismiss} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Fechar primeiros passos">
          <X className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>

      {error && <p role="status" className="mt-3 text-xs text-rose-400">{error}</p>}
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
        <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-200" style={{ width: `${(completedCount / steps.length) * 100}%` }} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isNext = !step.done && index === nextStepIndex;
          return (
            <button
              key={step.label}
              type="button"
              onClick={() => runStep(index)}
              className={`flex items-center gap-3 rounded-[14px] border p-3.5 text-left transition-colors sm:block ${
                isNext
                  ? 'border-emerald-500/60 bg-slate-900 hover:border-emerald-400'
                  : 'border-[rgb(255_255_255/0.12)] bg-slate-950/35 hover:border-slate-500 hover:bg-slate-900'
              }`}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 sm:w-full">
                <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${step.done ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </span>
                <span className="hidden sm:inline-flex">
                  {step.done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" strokeWidth={2} /> : <Circle className="w-4 h-4 text-slate-600" strokeWidth={2} />}
                </span>
              </div>
              <div className="min-w-0 flex-1 sm:mt-3">
                <p className="text-[11px] text-slate-400">Etapa {index + 1}{isNext ? ' · Próxima' : ''}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-white">{step.label}</p>
              </div>
              <span className="shrink-0 sm:hidden">
                {step.done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" strokeWidth={2} /> : <Circle className="w-4 h-4 text-slate-600" strokeWidth={2} />}
              </span>
            </button>
          );
        })}
      </div>

      {allDone && (
        <div className="mt-3 flex items-center justify-end">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-10 rounded-[12px] bg-emerald-500 px-4 text-xs font-black text-slate-950 transition hover:bg-emerald-400"
          >
            Concluir guia
          </button>
        </div>
      )}
    </section>
  );
};
