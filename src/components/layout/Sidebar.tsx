import { appConfirm } from '../common/ConfirmDialog';
import React from 'react';
import {
  Building2,
  Smartphone,
  ArrowUpRight,
  X,
  LogOut,
  Download,
} from 'lucide-react';
import {
  IconlyHome,
  IconlyClipboard,
  IconlyCalendar,
  IconlyUsers,
  IconlyBag,
  IconlyWallet,
  IconlyReceipt,
  IconlyBadge,
  IconlyMegaphone,
  IconlyChart,
  IconlySetting,
  IconlyProps,
} from '../common/IconlyIcons';
import { Organization, StaffPermissions, TabType } from '../../types';
import { GlassButton, GlassLayer } from '../liquid-glass';
import { BrandLogo } from '../common/BrandLogo';
import { AgencyCredit } from '../common/AgencyCredit';
import { getClientBookingUrl } from '../../config/urls';
import { useDialog } from '../../hooks/useDialog';
import { getBusinessTerminology } from '../../utils/businessType';

interface SidebarProps {
  currentTab: TabType;
  setCurrentTab: (tab: TabType) => void;
  org: Organization | null;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (isOpen: boolean) => void;
  onLogout: () => void;
  permissions?: StaffPermissions;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  org,
  isSidebarOpen,
  setIsSidebarOpen,
  onLogout,
  permissions,
}) => {
  const drawerRef = useDialog(isSidebarOpen, () => setIsSidebarOpen(false));
  const term = getBusinessTerminology(org);
  const publicPageUrl = org ? getClientBookingUrl(org.slug) : '';
  const publicPageLabel = publicPageUrl.replace(/^https?:\/\//, '');

  const menuItems: { id: TabType; label: string; icon: React.FC<IconlyProps>; permission: keyof StaffPermissions }[] = [
    { id: 'dashboard', label: 'Início', icon: IconlyHome, permission: 'dashboard' },
    { id: 'atendimentos', label: 'Atender', icon: IconlyClipboard, permission: 'atendimentos' },
    { id: 'agenda', label: 'Agenda', icon: IconlyCalendar, permission: 'agenda' },
    { id: 'clientes', label: 'Clientes', icon: IconlyUsers, permission: 'clientes' },
    { id: 'produtos', label: 'Produtos', icon: IconlyBag, permission: 'products' },
    { id: 'caixa', label: 'Caixa', icon: IconlyWallet, permission: 'caixa' },
    { id: 'comandas', label: 'Comandas', icon: IconlyReceipt, permission: 'caixa' },
    { id: 'assinaturas', label: 'Assinaturas', icon: IconlyBadge, permission: 'ajustes' },
    { id: 'campanhas', label: 'Campanhas', icon: IconlyMegaphone, permission: 'clientes' },
    { id: 'relatorios', label: 'Relatórios', icon: IconlyChart, permission: 'relatorios' },
    { id: 'ajustes', label: 'Ajustes', icon: IconlySetting, permission: 'ajustes' },
  ];

  return (
    <>
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside
        id="app-sidebar"
        ref={drawerRef}
        role={isSidebarOpen ? 'dialog' : undefined}
        aria-modal={isSidebarOpen ? true : undefined}
        aria-label="Menu principal"
        tabIndex={-1}
        className={`app-sidebar fixed inset-y-0 left-0 z-50 w-72 min-h-0 shrink-0 overflow-hidden bg-[var(--app-surface-color)] border-r border-[var(--app-border-color)] flex flex-col justify-between transform transition-transform duration-300 ease-in-out ${
          isSidebarOpen ? 'translate-x-0 visible' : '-translate-x-full invisible pointer-events-none'
        }`}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="support-surface-block px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top,0px))] border-b border-white/10 flex items-center justify-between bg-[var(--app-support-surface)] text-[var(--app-support-ink)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-white/20 flex items-center justify-center overflow-hidden p-1 shrink-0">
                <BrandLogo variant="mark" className="w-full h-full" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-black tracking-tight text-[var(--app-support-ink)] leading-none">AgendAI</h1>
                <p className="text-[11px] text-[var(--app-support-ink)] opacity-75 font-medium mt-1">Gestão de {term.businessShortLabel}</p>
              </div>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-[var(--app-support-ink)] opacity-80 hover:opacity-100 p-1 rounded-lg min-w-[44px] min-h-[44px] inline-flex items-center justify-center" aria-label="Fechar menu">
              <X className="w-5 h-5" />
            </button>
          </div>

          {org && (
            <GlassButton
              asChild
              material="clear"
              tint={0.72}
              size="md"
              className="!h-auto !px-3.5 !py-3 mx-3 my-3 !rounded-[16px] border border-[var(--app-border-color)] bg-[var(--app-support-soft)] !justify-between !gap-2 w-[calc(100%-1.5rem)]"
            >
              <a
                href={publicPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Abrir página pública: ${publicPageLabel}`}
                aria-label={`Abrir página pública de ${org.name}`}
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="support-surface-block w-8 h-8 rounded-[10px] bg-[var(--app-support-surface)] text-[var(--app-support-ink)] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div className="truncate text-left">
                    <p className="text-xs font-semibold text-[var(--app-text-primary)] truncate">{org.name}</p>
                    <p className="text-[10px] text-[var(--app-text-muted)] truncate font-mono">{publicPageLabel}</p>
                  </div>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--app-text-muted)] shrink-0" strokeWidth={2} />
              </a>
            </GlassButton>
          )}

          <nav className="app-sidebar-nav px-3 space-y-1 mt-2" aria-label="Navegação principal">
            {menuItems.filter((item) => permissions?.[item.permission] !== false).map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;

              return (
                <button
                  key={item.id}
                  data-glass-host={isActive ? '' : undefined}
                  onClick={() => {
                    setCurrentTab(item.id);
                    setIsSidebarOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`app-sidebar-item relative w-full flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)] border border-[var(--brand-color)] font-semibold'
                      : 'text-[var(--app-text-muted)] hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {isActive && <GlassLayer material="clear" tint={0.75} blur={3} swell={false} />}
                  <span className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${isActive ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)]' : 'bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] text-[var(--app-text-muted)]'}`}>
                    <Icon active={isActive} className="w-[18px] h-[18px]" />
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] border-t border-[var(--app-border-color)] space-y-2.5">
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('agendai-request-install'));
              setIsSidebarOpen(false);
            }}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[14px] text-xs font-semibold bg-[var(--app-support-soft)] text-[var(--app-text-primary)] border border-[var(--app-border-color)] hover:brightness-95 active:scale-[0.98] transition-all"
          >
            <span className="flex items-center gap-2">
              <Download className="w-4 h-4 text-[var(--brand-accent-text)]" strokeWidth={2.25} />
              Instalar App no Celular
            </span>
            <span className="support-surface-block text-[10px] bg-[var(--app-support-surface)] px-1.5 py-0.5 rounded text-[var(--app-support-ink)] font-mono">PWA</span>
          </button>

          {publicPageUrl ? (
            <a
              href={publicPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsSidebarOpen(false)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[14px] text-xs font-bold bg-[var(--brand-color)] text-[var(--brand-contrast-color)] hover:brightness-105 transition-all"
            >
              <span className="flex items-center gap-2">
                <Smartphone className="w-4 h-4" strokeWidth={2.5} />
                Página do Cliente
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.5} />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCurrentTab('booking');
                setIsSidebarOpen(false);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[14px] text-xs font-bold bg-[var(--brand-color)] text-[var(--brand-contrast-color)] hover:brightness-105 transition-all"
            >
              <span className="flex items-center gap-2">
                <Smartphone className="w-4 h-4" strokeWidth={2.5} />
                Página do Cliente
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2.5} />
            </button>
          )}

          <button
            onClick={async () => {
              if (await appConfirm('Deseja realmente sair do sistema?')) {
                onLogout();
              }
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-[14px] text-xs font-medium text-[var(--app-text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-all"
          >
            <LogOut className="w-4 h-4" strokeWidth={2} />
            Sair do Sistema
          </button>

          <AgencyCredit compact className="pt-3" />
        </div>
      </aside>
    </>
  );
};
