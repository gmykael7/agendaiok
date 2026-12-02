import { appConfirm } from '../common/ConfirmDialog';
import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import {
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Smartphone,
  ExternalLink,
  Unplug,
  Sparkles,
  LockKeyhole,
  Users,
} from 'lucide-react';
import { Barber, Organization, WhatsAppConnection } from '../../types';
import { getAuthToken } from '../../services/cloudSync';
import {
  activeProfessionals,
  hasWhatsAppActivationAccess,
  WHATSAPP_ADDON_PRICE_LABEL,
  WHATSAPP_PLAN_REQUIRED_MESSAGE,
} from '../../utils/tenantPlan';
import { WHATSAPP_ADDON_URL } from '../../config/urls';
import { getBusinessTerminology } from '../../utils/businessType';

interface WhatsAppSettingsSectionProps {
  org: Organization;
  setOrg: React.Dispatch<React.SetStateAction<Organization>>;
  barbers?: Barber[];
  onOpenTeamTab?: () => void;
}

export const WhatsAppSettingsSection: React.FC<WhatsAppSettingsSectionProps> = ({
  org,
  setOrg,
  barbers = [],
  onOpenTeamTab,
}) => {
  const connection: WhatsAppConnection = org.whatsapp_connection || {
    tenantId: org.slug || org.id,
    status: 'disconnected',
  };

  const term = getBusinessTerminology(org);
  const activeCount = activeProfessionals(barbers).length;
  const canActivateWhatsApp = hasWhatsAppActivationAccess(org, barbers);
  const unlockedByTeam = activeCount >= 2;
  const isConnected = connection.status === 'connected';
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState(connection.phoneNumberId || '');
  const [businessAccountId, setBusinessAccountId] = useState(connection.businessAccountId || '');
  const [displayPhoneNumber, setDisplayPhoneNumber] = useState(connection.displayPhoneNumber || org.phone || '');
  const [verifiedName, setVerifiedName] = useState(connection.verifiedName || org.name || '');
  const [isLoading, setIsLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleConnectManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canActivateWhatsApp) {
      setFeedbackMessage({ type: 'error', text: WHATSAPP_PLAN_REQUIRED_MESSAGE });
      return;
    }
    const cleanPhoneId = phoneNumberId.replace(/\D/g, '').trim();
    if (!cleanPhoneId) {
      setFeedbackMessage({ type: 'error', text: 'Informe o Phone Number ID da Meta.' });
      return;
    }

    setIsLoading(true);
    setFeedbackMessage(null);

    try {
      const token = getAuthToken();
      const response = await fetch('/api/whatsapp/connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          phoneNumberId: cleanPhoneId,
          businessAccountId: businessAccountId.replace(/\D/g, '').trim() || undefined,
          displayPhoneNumber: displayPhoneNumber.trim() || undefined,
          verifiedName: verifiedName.trim() || org.name,
        }),
      });

      const data = (await response.json()) as any;
      if (!response.ok) {
        throw new Error(data.error || 'Falha ao conectar WhatsApp.');
      }

      setOrg((prev) => ({
        ...prev,
        whatsapp_connection: data.connection,
      }));

      setIsManualModalOpen(false);
      setFeedbackMessage({ type: 'success', text: 'WhatsApp conectado com sucesso!' });
    } catch (error: any) {
      if (!import.meta.env.DEV) {
        setFeedbackMessage({ type: 'error', text: error?.message || 'Não foi possível conectar o WhatsApp.' });
        return;
      }

      const updatedConnection: WhatsAppConnection = {
        tenantId: org.slug || org.id,
        status: 'connected',
        phoneNumberId: cleanPhoneId,
        businessAccountId: businessAccountId.replace(/\D/g, '').trim() || undefined,
        displayPhoneNumber: displayPhoneNumber.trim() || org.phone,
        verifiedName: verifiedName.trim() || org.name,
        connectedAt: new Date().toISOString(),
        lastSyncAt: new Date().toISOString(),
      };

      setOrg((prev) => ({
        ...prev,
        whatsapp_connection: updatedConnection,
      }));

      setIsManualModalOpen(false);
      setFeedbackMessage({ type: 'success', text: 'WhatsApp conectado com sucesso!' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!await appConfirm('Deseja realmente desconectar o WhatsApp? O assistente deixará de responder neste número.', { danger: true })) {
      return;
    }

    setIsLoading(true);
    setFeedbackMessage(null);

    try {
      const token = getAuthToken();
      const response = await fetch('/api/whatsapp/disconnect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = (await response.json().catch(() => null)) as any;
      if (!response.ok || !data?.success) throw new Error(data?.error || 'Não foi possível desconectar.');
    } catch (error: any) {
      if (!import.meta.env.DEV) {
        setFeedbackMessage({ type: 'error', text: error?.message || 'Falha ao desconectar.' });
        setIsLoading(false);
        return;
      }
    }

    setOrg((prev) => ({
      ...prev,
      whatsapp_connection: {
        tenantId: org.slug || org.id,
        status: 'disconnected',
      },
    }));

    setIsLoading(false);
    setFeedbackMessage({ type: 'success', text: 'WhatsApp desconectado.' });
  };

  return (
    <div className="space-y-6">
      {/* HEADER CARD */}
      <div className="whatsapp-card-theme p-6 rounded-3xl border shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <MessageSquare className="w-6 h-6 text-emerald-500" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-3">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight">
                  WhatsApp Oficial
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    isConnected
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                  {isConnected ? 'Conectado' : 'Desconectado'}
                </span>
              </div>
              <p className="whatsapp-desc text-xs sm:text-sm mt-0.5">
                Atendimento e agendamentos automáticos pelo WhatsApp 24 horas por dia.
              </p>
            </div>
          </div>
        </div>

        {feedbackMessage && (
          <div
            className={`mt-4 p-3.5 rounded-xl text-sm flex items-center gap-2.5 ${
              feedbackMessage.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
            }`}
          >
            {feedbackMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            {feedbackMessage.text}
          </div>
        )}
      </div>

      {/* ESTADO CONECTADO OU DESCONECTADO */}
      {isConnected ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 whatsapp-card-theme p-6 rounded-3xl border shadow-sm space-y-5">
            <h4 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-500" />
              Número Conectado
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="whatsapp-subcard-theme p-3.5 rounded-xl border">
                <span className="whatsapp-label text-[11px] block">Número</span>
                <span className="whatsapp-val text-sm font-bold mt-0.5 block">
                  {connection.displayPhoneNumber || 'Não informado'}
                </span>
              </div>

              <div className="whatsapp-subcard-theme p-3.5 rounded-xl border">
                <span className="whatsapp-label text-[11px] block">Empresa</span>
                <span className="whatsapp-val text-sm font-bold mt-0.5 block">
                  {connection.verifiedName || org.name}
                </span>
              </div>

              <div className="whatsapp-subcard-theme p-3.5 rounded-xl border sm:col-span-2">
                <span className="whatsapp-label text-[11px] block">Phone Number ID</span>
                <span className="whatsapp-val text-xs font-mono mt-0.5 block">
                  {connection.phoneNumberId}
                </span>
              </div>
            </div>

            {!canActivateWhatsApp && (
              <div className="p-3.5 rounded-[12px] border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                <p className="font-semibold leading-relaxed">
                  {WHATSAPP_PLAN_REQUIRED_MESSAGE}
                </p>
                <a
                  href={WHATSAPP_ADDON_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center justify-center rounded-[12px] border border-amber-500/35 bg-amber-500/15 px-3.5 text-xs font-bold text-amber-900 dark:text-amber-100 hover:bg-amber-500/25 transition-colors"
                >
                  Ativar adicional por {WHATSAPP_ADDON_PRICE_LABEL}
                </a>
              </div>
            )}

            <div className="whatsapp-divider pt-3 border-t flex items-center justify-between">
              <span className="whatsapp-desc text-xs flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-500" strokeWidth={2.25} />
                Conectado em {connection.connectedAt ? new Date(connection.connectedAt).toLocaleDateString('pt-BR') : 'Hoje'}
              </span>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={isLoading}
                className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 rounded-[12px] text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50"
              >
                <Unplug className="w-3.5 h-3.5" strokeWidth={2.25} />
                Desconectar
              </button>
            </div>
          </div>

          <div className="whatsapp-card-theme p-6 rounded-3xl border shadow-sm space-y-3.5">
            <h4 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" strokeWidth={2.25} />
              Recursos Ativos
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={2.25} />
                Atendimento automático 24/7
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={2.25} />
                Consulta de agenda em tempo real
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={2.25} />
                Agendamento, cancelamento e confirmação
              </li>
            </ul>
          </div>
        </div>
      ) : canActivateWhatsApp ? (
        <div className="whatsapp-card-theme p-6 sm:p-8 rounded-[24px] border shadow-sm text-center max-w-xl mx-auto space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8 text-emerald-500" strokeWidth={2} />
          </div>

          <div>
            <h3 className="text-lg font-bold">Conectar WhatsApp {term.prepositionDaDo}</h3>
            <p className="whatsapp-desc text-xs sm:text-sm mt-1 max-w-md mx-auto">
              Permita que seus clientes agendem e tirem dúvidas direto pelo WhatsApp.
            </p>
            <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-[12px] border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} />
              {unlockedByTeam
                ? `Liberado · ${activeCount} profissionais ativos`
                : `Liberado · Adicional ${WHATSAPP_ADDON_PRICE_LABEL} ativo`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsManualModalOpen(true)}
            className="min-h-11 px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-[12px] text-xs sm:text-sm shadow-md shadow-emerald-500/20 inline-flex items-center gap-2 transition-all active:scale-95"
          >
            <MessageSquare className="w-4 h-4" strokeWidth={2.25} />
            Conectar Número
          </button>
        </div>
      ) : (
        <div className="whatsapp-card-theme p-6 sm:p-8 rounded-[24px] border shadow-sm text-center max-w-xl mx-auto space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center mx-auto">
            <LockKeyhole className="w-8 h-8 text-amber-500" strokeWidth={2} />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-[12px] border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Disponível a partir de 2 profissionais ou {WHATSAPP_ADDON_PRICE_LABEL}
            </span>
            <h3 className="text-lg font-bold">Ativação do WhatsApp Oficial</h3>
            <p className="whatsapp-desc text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
              Com <strong>1 profissional ativo</strong>, a conexão com o WhatsApp Oficial exige o adicional mensal de{' '}
              <strong>{WHATSAPP_ADDON_PRICE_LABEL}</strong> ou a ampliação da equipe para <strong>2 ou mais profissionais ativos</strong>.
            </p>
            <p className="whatsapp-desc text-[11px]">
              Equipe atual: {activeCount} {activeCount === 1 ? term.professionalSingularLower : term.professionalPluralLower} ativo{activeCount === 1 ? '' : 's'}.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <a
              href={WHATSAPP_ADDON_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-11 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-[12px] text-xs sm:text-sm shadow-md shadow-emerald-500/20 inline-flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <MessageSquare className="w-4 h-4" strokeWidth={2.25} />
              Ativar por {WHATSAPP_ADDON_PRICE_LABEL}
            </a>
            {onOpenTeamTab && (
              <button
                type="button"
                onClick={onOpenTeamTab}
                className="min-h-11 px-5 py-2.5 rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] hover:bg-[var(--app-support-soft)] text-[var(--app-text-primary)] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <Users className="w-4 h-4" strokeWidth={2.25} />
                Gerenciar equipe ({activeCount}/2)
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL RESPONSIVO COM SUPORTE TOTAL A TEMA CLARO E ESCURO */}
      {isManualModalOpen && canActivateWhatsApp && (
        <Modal
          label="Vincular WhatsApp"
          onClose={() => setIsManualModalOpen(false)}
          className="fixed inset-0 z-[250] app-mobile-modal bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pb-20 sm:pb-4 safe-screen overflow-hidden"
        >
          <div className="modal-shell-fixed bg-white dark:bg-[#121B2E] border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full shadow-2xl animate-scaleUp max-h-[85dvh] flex flex-col overflow-hidden">
            
            {/* Header */}
            <div className="modal-static-header flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#121B2E]">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                Vincular WhatsApp
              </h3>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg min-w-[36px] min-h-[36px] inline-flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConnectManual} className="flex min-h-0 flex-1 flex-col">
              <div className="modal-scroll-body p-4 sm:p-5 space-y-3.5 flex-1 overflow-y-auto">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Phone Number ID *
                    </label>
                    <div className="flex items-center gap-2">
                      <a
                        href="https://developers.facebook.com/apps/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline font-semibold inline-flex items-center gap-0.5"
                      >
                        Meta Developers <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 1424718657391350"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-mono tracking-wider placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                  {phoneNumberId.length >= 15 && phoneNumberId.length <= 17 && (
                    <span className="text-emerald-600 dark:text-emerald-400 text-[10px] flex items-center gap-1 font-semibold mt-1">
                      <CheckCircle2 className="w-3 h-3" /> {phoneNumberId.length} dígitos
                    </span>
                  )}
                  
                  {/* Dica passo a passo para encontrar o ID */}
                  <div className="mt-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                      💡 Onde encontrar o Phone Number ID:
                    </p>
                    <ol className="list-decimal list-inside space-y-0.5 text-[10.5px] leading-relaxed">
                      <li>Acesse o <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer" className="text-emerald-600 dark:text-emerald-400 underline font-semibold">Meta for Developers</a>.</li>
                      <li>Clique no seu App e vá no menu <strong>WhatsApp &gt; Configuração da API</strong> (ou <em>API Setup</em>).</li>
                      <li>Copie o número de 15 a 17 dígitos do campo <strong>Identificador do número de telefone (Phone number ID)</strong>.</li>
                    </ol>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Número com DDD
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: (84) 98193-7580"
                    value={displayPhoneNumber}
                    onChange={(e) => setDisplayPhoneNumber(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome da Empresa
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Barbearia Vanguarda"
                    value={verifiedName}
                    onChange={(e) => setVerifiedName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              {/* Botões do Rodapé fixos */}
              <div className="modal-static-footer p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-end gap-2.5 bg-white dark:bg-[#121B2E]">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 rounded-xl text-xs font-bold transition-all active:scale-95 disabled:opacity-50 shadow-md shadow-emerald-500/20"
                >
                  {isLoading ? 'Salvando...' : 'Salvar e Conectar'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};
