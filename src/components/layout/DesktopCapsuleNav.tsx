import React, { useMemo } from 'react';
import {
  Smartphone,
  LogOut,
  ArrowUpRight,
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
import { BrandLogo } from '../common/BrandLogo';
import { getClientBookingUrl } from '../../config/urls';
import { appConfirm } from '../common/ConfirmDialog';
import { getBusinessTerminology } from '../../utils/businessType';
import { GlassButton, GlassLayer } from '../liquid-glass';

interface DesktopCapsuleNavProps {
  currentTab: TabType;
  setCurrentTab: (tab: TabType) => void;
  org: Organization | null;
  onOpenFullSidebar?: () => void;
  onLogout: () => void;
  permissions?: StaffPermissions;
  pendingCount?: number;
}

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

export const DesktopCapsuleNav: React.FC<DesktopCapsuleNavProps> = ({
  currentTab,
  setCurrentTab,
  org,
  onLogout,
  permissions,
  pendingCount = 0,
}) => {

  const visibleItems = useMemo(() => {
    if (!permissions) return menuItems;
    return menuItems.filter((item) => permissions[item.permission] !== false);
  }, [permissions]);

  const term = getBusinessTerminology(org);
  const publicPageUrl = org ? getClientBookingUrl(org.slug) : '';

  return (
    <aside
      aria-label="Navegação principal"
      className="desktop-main-nav hidden md:flex flex-col justify-between w-[236px] shrink-0 bg-[var(--app-surface-color)] border-r border-[var(--app-border-color)] py-4 px-3 z-30 select-none"
    >
      {/* TOPO: Marca e Logo do AgendAI */}
      <div className="shrink-0 flex items-center gap-2.5 px-2 py-1">
        <button
          type="button"
          onClick={() => setCurrentTab('dashboard')}
          className="group relative w-11 h-11 rounded-[14px] bg-white border border-[var(--app-border-color)] flex items-center justify-center p-1.5 transition-transform hover:scale-105 active:scale-95"
          title="Início"
          aria-label="Ir para o Início"
        >
          <BrandLogo variant="mark" className="w-full h-full" />
        </button>
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-black tracking-tight text-[var(--app-text-primary)]">AgendAI</p>
          <p className="text-[10px] font-medium text-[var(--app-text-muted)]">Gestão de {term.businessShortLabel}</p>
        </div>
      </div>

      {/* Itens de navegação retos, sempre com rótulos visíveis */}
      <div className="my-5 py-1 w-full flex flex-col overflow-y-auto overflow-x-hidden max-h-[calc(100dvh-190px)] overscroll-contain no-scrollbar">
        <nav className="flex flex-col gap-1.5 w-full" aria-label="Abas principais">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            const showBadge = item.id === 'atendimentos' && pendingCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                data-glass-host={isActive ? '' : undefined}
                onClick={() => setCurrentTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                className={`group relative w-full min-h-12 px-3 rounded-[12px] border-l-[3px] flex items-center gap-3 text-left transition-colors ${
                  isActive
                    ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)] font-bold'
                    : 'border-transparent text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] hover:bg-[var(--app-support-soft)]'
                }`}
              >
                {isActive && <GlassLayer material="clear" tint={0.75} blur={3} swell={false} />}
                <div
                  className="relative flex items-center justify-center"
                >
                  <Icon
                    active={isActive}
                    className={`w-5 h-5 ${
                      isActive ? 'text-[var(--brand-accent-text)]' : 'text-[var(--app-text-muted)] group-hover:text-[var(--app-text-primary)]'
                    }`}
                  />
                  {showBadge && (
                    <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[var(--brand-color)] text-[var(--brand-contrast-color)] text-[8px] font-black flex items-center justify-center font-mono">
                      {pendingCount > 9 ? '9+' : pendingCount}
                    </span>
                  )}
                </div>

                <span className="text-sm tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* RODAPÉ: Ações Rápidas (Página do Cliente, Expandir Menu, Sair) */}
      <div className="shrink-0 flex flex-col gap-1 pt-3 px-1 border-t border-[var(--app-border-color)] w-full">
        {publicPageUrl && (
          <GlassButton
            asChild
            material="clear"
            tint={0.7}
            size="md"
            className="group relative !h-auto !min-h-11 w-full !justify-start !px-3 !rounded-[12px] bg-[var(--app-support-soft)] border border-[var(--app-border-color)] text-[var(--app-text-primary)] !gap-3 transition-colors hover:brightness-95"
          >
            <a
              href={publicPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Abrir página pública do cliente"
            >
              <Smartphone className="w-4 h-4 text-[var(--brand-accent-text)]" strokeWidth={2.25} />
              <span className="text-xs font-semibold">Página do cliente</span>
              <ArrowUpRight className="w-3.5 h-3.5 ml-auto opacity-70" strokeWidth={2.25} />
            </a>
          </GlassButton>
        )}

        {/* Botão de Sair do Sistema */}
        <button
          type="button"
          onClick={async () => {
            if (await appConfirm('Deseja realmente sair do sistema?')) {
              onLogout();
            }
          }}
          className="group relative min-h-11 px-3 rounded-[12px] text-[var(--app-text-muted)] hover:text-rose-500 hover:bg-rose-500/10 flex items-center gap-3 transition-colors active:scale-[0.98]"
          aria-label="Sair do sistema"
        >
          <LogOut className="w-4 h-4" strokeWidth={2} />
          <span className="text-xs font-medium">Sair do sistema</span>
        </button>
      </div>
    </aside>
  );
};
