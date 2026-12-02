import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { CurrentUser, Organization, TabType } from '../../types';
import type { SettingsSubTab } from '../../views/AjustesView';
import { getAuthToken } from '../../services/cloudSync';
import { getBusinessTerminology, type BusinessTerminology } from '../../utils/businessType';

/**
 * Assistente do proprietário/profissional, fase 1: perguntas prontas e IA guiada.
 */
interface OwnerAssistantQuestion {
  question: string;
  answer: string;
  tab: TabType;
  settingsTab?: SettingsSubTab;
  go: string;
}

const buildQuestions = (term: BusinessTerminology): OwnerAssistantQuestion[] => [
  {
    question: `Como cadastro um ${term.professionalSingularLower}?`,
    answer: `Em Ajustes, abra "${term.teamTitle}" e toque em "${term.addProfessional}". Preencha nome, telefone e comissão.`,
    tab: 'ajustes',
    settingsTab: 'team',
    go: 'Abrir Equipe',
  },
  {
    question: 'Como configuro a comissão?',
    answer: `Em "${term.teamTitle}", informe a porcentagem que o ${term.professionalSingularLower} recebe. Se o dono atende sozinho, marque "Atende sozinho": a comissão fica em 0% e o líquido é o que ele recebe.`,
    tab: 'ajustes',
    settingsTab: 'team',
    go: 'Abrir Equipe',
  },
  {
    question: 'Por que o líquido do caixa está zerado?',
    answer: `Geralmente a comissão do ${term.professionalSingularLower} está em 100%. Confira a porcentagem em "${term.teamTitle}". Se for o dono atendendo sozinho, marque "Atende sozinho".`,
    tab: 'caixa',
    go: 'Ver Caixa',
  },
  {
    question: 'Como cadastro serviços e preços?',
    answer: 'Em Ajustes, abra "Catálogo de Serviços" e toque em "Novo Serviço". Informe nome, preço e duração em minutos.',
    tab: 'ajustes',
    settingsTab: 'services',
    go: 'Abrir Serviços',
  },
  {
    question: 'Como libero o link para os clientes?',
    answer: 'No Início, use o botão "Link Cliente". Copie e envie no WhatsApp: o cliente agenda sozinho pelo link.',
    tab: 'dashboard',
    go: 'Voltar ao Início',
  },
  {
    question: 'Como faço um agendamento manual?',
    answer: `Em Atender, toque em "Novo atendimento". Escolha serviço, ${term.professionalSingularLower}, data, horário e cliente, e confirme.`,
    tab: 'atendimentos',
    go: 'Ir para Atender',
  },
];

interface OwnerAssistantProps {
  org?: Organization | null;
  permissions?: CurrentUser['permissions'];
  onNavigate: (tab: TabType) => void;
  onNavigateToSettings?: (tab: SettingsSubTab) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const OwnerAssistant: React.FC<OwnerAssistantProps> = ({
  org,
  permissions,
  onNavigate,
  onNavigateToSettings,
  open,
  onOpenChange,
}) => {
  const term = getBusinessTerminology(org);
  const questions = buildQuestions(term);
  const [active, setActive] = useState<number | null>(null);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState('');
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onOpenChange(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[aria-controls="owner-assistant-panel"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, onOpenChange]);

  const askAi = async (event: React.FormEvent) => {
    event.preventDefault();
    const question = aiQuestion.trim();
    if (!question || aiBusy) return;
    setAiBusy(true);
    setAiAnswer(null);
    setAiNotice('');
    try {
      const response = await fetch('/api/owner-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` },
        body: JSON.stringify({ question }),
      });
      const data = await response.json().catch(() => ({})) as { answer?: string | null; error?: string; reason?: string };
      if (response.status === 429) setAiNotice('Muitas perguntas em pouco tempo. Tente de novo em um minuto.');
      else if (response.status === 401) setAiNotice('Sua sessão expirou. Entre de novo para usar a ajuda.');
      else if (response.ok && data.answer) setAiAnswer(data.answer);
      else if (response.ok && data.reason === 'ai_disabled') setAiNotice('A pergunta livre ainda não está ativa. Use as perguntas prontas acima.');
      else setAiNotice('Não consegui responder agora. Use as perguntas prontas acima.');
    } catch {
      setAiNotice('Sem conexão. Use as perguntas prontas acima.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <>
      {open && (
        <section
          ref={panelRef}
          id="owner-assistant-panel"
          aria-label={`Ajuda para configurar ${term.definiteArticle}`}
          className="fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+4.75rem)] sm:inset-x-auto sm:right-6 sm:w-96 z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-3 text-[var(--app-text-primary)] shadow-2xl"
        >
          <div className="flex items-center justify-between px-1 mb-2.5">
            <p className="text-sm font-bold text-[var(--app-text-primary)]">Como posso ajudar?</p>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar ajuda"
              className="-mr-1 flex h-11 w-11 items-center justify-center rounded-[12px] text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)] active:scale-95"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
          <div className="space-y-2">
            {questions.map((item, index) => {
              const isOpen = active === index;
              const canOpen =
                (item.tab !== 'ajustes' || permissions?.ajustes !== false) &&
                (item.tab !== 'caixa' || permissions?.caixa !== false) &&
                (item.tab !== 'dashboard' || permissions?.dashboard !== false) &&
                (item.tab !== 'atendimentos' || permissions?.atendimentos !== false);

              const handleActionClick = () => {
                if (item.tab === 'ajustes' && item.settingsTab && onNavigateToSettings) {
                  onNavigateToSettings(item.settingsTab);
                } else {
                  onNavigate(item.tab);
                }
                onOpenChange(false);
              };

              return (
                <div key={item.question} className="rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-bg-color)]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setActive(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-semibold text-[var(--app-text-primary)] hover:text-[var(--brand-accent-text)] transition-colors"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[var(--brand-accent-text)]' : 'text-[var(--app-text-muted)]'}`}
                      strokeWidth={2}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 space-y-2">
                      <p className="text-xs text-[var(--app-text-muted)] leading-relaxed">{item.answer}</p>
                      {canOpen && (
                        <button
                          type="button"
                          onClick={handleActionClick}
                          className="min-h-9 px-3 py-1.5 rounded-[10px] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] border border-[var(--brand-color)] text-[11px] font-bold hover:brightness-95 transition"
                        >
                          {item.go}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <form onSubmit={askAi} className="mt-4 space-y-2 border-t border-[var(--app-border-color)] pt-3">
            <label className="block text-[11px] font-semibold text-[var(--app-text-primary)]" htmlFor="owner-assistant-question">Outra dúvida?</label>
            <div className="flex gap-2">
              <input
                id="owner-assistant-question"
                value={aiQuestion}
                onChange={event => setAiQuestion(event.target.value)}
                maxLength={300}
                placeholder="Ex.: como cadastro o horário de almoço?"
                className="min-w-0 flex-1 min-h-[42px] rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-bg-color)] px-3 py-2 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--brand-color)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiBusy || !aiQuestion.trim()}
                className="min-h-[42px] rounded-[12px] bg-[var(--brand-color)] px-3.5 text-xs font-bold text-[var(--brand-contrast-color)] hover:brightness-105 disabled:opacity-40 transition"
              >
                {aiBusy ? '...' : 'Perguntar'}
              </button>
            </div>
            {aiAnswer && (
              <p className="rounded-[12px] border border-[var(--brand-color)] bg-[var(--brand-accent-soft)] p-3 text-xs leading-relaxed text-[var(--app-text-primary)]">
                {aiAnswer}
              </p>
            )}
            {aiNotice && (
              <p className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-[var(--app-text-primary)]">
                {aiNotice}
              </p>
            )}
          </form>
          <p className="mt-3 text-[10px] text-[var(--app-text-muted)]">A assistente só explica. Nenhuma ação é feita por aqui.</p>
        </section>
      )}
    </>
  );
};

export default OwnerAssistant;
