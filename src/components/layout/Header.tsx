import React, { useMemo, useState, useRef, useEffect } from 'react';
import { IS_DEMO } from '../../utils/demoSandbox';
import {
  Search,
  X,
  UserRound,
  CalendarDays,
  Scissors,
  Menu,
  Settings,
  LayoutGrid,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { NotificationBell } from '../common/NotificationBell';
import { AgendaiMascot } from '../common/AgendaiMascot';
import { NotificationCenterModal } from '../notifications/NotificationCenterModal';
import { unreadNotificationCount } from '../../utils/notificationBell';
import { AppNotification, Appointment, Barber, Client, Organization, TabType } from '../../types';
import { setAgendaFocus } from '../../utils/agendaFocus';
import { setBarberSearchFocus, setClientSearchFocus } from '../../utils/searchFocus';
import { scrollPageToTop, shouldIgnoreHeaderScrollTap } from '../../utils/scrollTop';
import { GlassCard, GlassLayer } from '../liquid-glass';

interface HeaderProps {
  org: Organization | null;
  onOpenSidebar?: () => void;
  onNavigateToBooking?: () => void;
  pendingAppointmentsCount?: number;
  syncTone?: 'ok' | 'saved' | 'warn' | 'offline';
  onLogout?: () => void;
  clients?: Client[];
  appointments?: Appointment[];
  barbers?: Barber[];
  notifications?: AppNotification[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onNavigate?: (tab: TabType) => void;
  onNavigateToSettings?: (tab: 'team' | 'services' | 'products' | 'general' | 'appearance' | 'users' | 'whatsapp') => void;
  assistantOpen?: boolean;
  onAssistantToggle?: () => void;
}

type SearchItem = {
  id: string;
  targetId?: string;
  type: 'client' | 'appointment' | 'barber' | 'navigation';
  title: string;
  subtitle: string;
  tab: TabType;
  settingsTab?: 'team' | 'services' | 'products' | 'general' | 'appearance' | 'users' | 'whatsapp';
};

const SEARCH_NAVIGATION: SearchItem[] = [
  { id: 'nav-dashboard', type: 'navigation', title: 'Início', subtitle: 'Menu principal • painel', tab: 'dashboard' },
  { id: 'nav-atendimentos', type: 'navigation', title: 'Atender', subtitle: 'Menu principal • atendimentos', tab: 'atendimentos' },
  { id: 'nav-agenda', type: 'navigation', title: 'Agenda', subtitle: 'Menu principal • horários e agendamentos', tab: 'agenda' },
  { id: 'nav-clientes', type: 'navigation', title: 'Clientes', subtitle: 'Menu principal • cadastro e histórico', tab: 'clientes' },
  { id: 'nav-produtos', type: 'navigation', title: 'Produtos', subtitle: 'Menu principal • estoque e vendas', tab: 'produtos' },
  { id: 'nav-caixa', type: 'navigation', title: 'Caixa', subtitle: 'Menu principal • financeiro', tab: 'caixa' },
  { id: 'nav-comandas', type: 'navigation', title: 'Comandas', subtitle: 'Menu principal • consumo e pagamento', tab: 'comandas' },
  { id: 'nav-assinaturas', type: 'navigation', title: 'Assinaturas', subtitle: 'Menu principal • planos', tab: 'assinaturas' },
  { id: 'nav-campanhas', type: 'navigation', title: 'Campanhas', subtitle: 'Menu principal • divulgação', tab: 'campanhas' },
  { id: 'nav-relatorios', type: 'navigation', title: 'Relatórios', subtitle: 'Menu principal • resultados', tab: 'relatorios' },
  { id: 'nav-ajustes', type: 'navigation', title: 'Ajustes', subtitle: 'Menu principal • configurações gerais', tab: 'ajustes', settingsTab: 'general' },
  { id: 'setting-profile', type: 'navigation', title: 'Perfil do estabelecimento', subtitle: 'Ajustes • nome, contato e endereço', tab: 'ajustes', settingsTab: 'general' },
  { id: 'setting-hours', type: 'navigation', title: 'Horários de funcionamento', subtitle: 'Ajustes • abertura, fechamento e pausas', tab: 'ajustes', settingsTab: 'general' },
  { id: 'setting-appearance', type: 'navigation', title: 'Aparência e tema', subtitle: 'Ajustes • cores e identidade visual', tab: 'ajustes', settingsTab: 'appearance' },
  { id: 'setting-team', type: 'navigation', title: 'Equipe e comissões', subtitle: 'Ajustes • profissionais e comissões', tab: 'ajustes', settingsTab: 'team' },
  { id: 'setting-services', type: 'navigation', title: 'Catálogo de serviços', subtitle: 'Ajustes • serviços e preços', tab: 'ajustes', settingsTab: 'services' },
  { id: 'setting-products', type: 'navigation', title: 'Produtos e estoque', subtitle: 'Ajustes • produtos cadastrados', tab: 'ajustes', settingsTab: 'products' },
  { id: 'setting-users', type: 'navigation', title: 'Usuários e permissões', subtitle: 'Ajustes • acessos da equipe', tab: 'ajustes', settingsTab: 'users' },
  { id: 'setting-whatsapp', type: 'navigation', title: 'WhatsApp', subtitle: 'Ajustes • conexão e mensagens', tab: 'ajustes', settingsTab: 'whatsapp' },
];

const normalizeSearchText = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('pt-BR')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

export const Header: React.FC<HeaderProps> = ({
  org,
  syncTone = 'ok',
  onOpenSidebar,
  clients = [],
  appointments = [],
  barbers = [],
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigate,
  onNavigateToSettings,
  assistantOpen = false,
  onAssistantToggle,
}) => {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const normalizedQuery = normalizeSearchText(query);
  const establishmentName = org?.name?.trim() || 'AgendAI';
  useEffect(() => {
    if (isSearchExpanded) {
      searchInputRef.current?.focus();
    }
  }, [isSearchExpanded]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsSearchExpanded(true);
      } else if (event.key === 'Escape' && isSearchExpanded) {
        setQuery('');
        setIsSearchExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchExpanded]);

  useEffect(() => {
    if (!isSearchExpanded) return;
    const onPointerDown = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchExpanded(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isSearchExpanded]);

  const searchResults = useMemo<SearchItem[]>(() => {
    if (normalizedQuery.length < 2) return [];

    const terms = normalizedQuery.split(/\s+/).filter(Boolean);
    const matches = (value: string) => {
      const normalized = normalizeSearchText(value);
      return terms.every((term) => normalized.includes(term));
    };
    const result: SearchItem[] = SEARCH_NAVIGATION.filter((item) => matches(`${item.title} ${item.subtitle}`));

    clients.forEach((client) => {
      if (matches(`${client.name} ${client.phone}`)) {
        result.push({
          id: `client-${client.id}`,
          targetId: client.id,
          type: 'client',
          title: client.name,
          subtitle: client.phone || 'Cliente cadastrado',
          tab: 'clientes',
        });
      }
    });

    appointments.forEach((app) => {
      if (matches(`${app.client_name} ${app.client_phone} ${app.service_name} ${app.barber_name} ${app.start_time}`)) {
        result.push({
          id: `appointment-${app.id}`,
          targetId: app.id,
          type: 'appointment',
          title: `${app.client_name} • ${app.start_time}`,
          subtitle: `${app.service_name} com ${app.barber_name}`,
          tab: 'agenda',
        });
      }
    });

    barbers.forEach((barber) => {
      if (matches(`${barber.full_name} ${barber.phone} ${barber.role}`)) {
        result.push({
          id: `barber-${barber.id}`,
          targetId: barber.id,
          type: 'barber',
          title: barber.full_name,
          subtitle: barber.role || 'Profissional',
          tab: 'agenda',
        });
      }
    });

    const score = (item: SearchItem) => {
      const title = normalizeSearchText(item.title);
      return title === normalizedQuery ? 0 : title.startsWith(normalizedQuery) ? 1 : item.type === 'navigation' ? 2 : 3;
    };
    return result.sort((a, b) => score(a) - score(b)).slice(0, 12);
  }, [normalizedQuery, clients, appointments, barbers]);

  const handleResultClick = (item: SearchItem) => {
    if (item.type === 'appointment' && item.targetId) setAgendaFocus(item.targetId);
    if (item.type === 'client' && item.targetId) setClientSearchFocus(item.targetId);
    if (item.type === 'barber' && item.targetId) setBarberSearchFocus(item.targetId);
    if (item.settingsTab) onNavigateToSettings?.(item.settingsTab);
    else onNavigate?.(item.tab);
    setQuery('');
    setIsSearchExpanded(false);
  };

  const unreadCount = unreadNotificationCount(notifications);
  const syncMeta = {
    ok: {
      dot: 'bg-emerald-500',
      text: 'text-[var(--app-text-muted)]',
      label: 'Sincronizado',
      sub: 'Painel online',
      pulse: false,
    },
    saved: {
      dot: 'bg-emerald-500',
      text: 'text-emerald-600 dark:text-emerald-300',
      label: 'Salvo',
      sub: 'Alterações salvas',
      pulse: false,
    },
    warn: {
      dot: 'bg-amber-500',
      text: 'text-amber-700 dark:text-amber-300',
      label: IS_DEMO ? 'Demonstração' : 'Pendente',
      sub: IS_DEMO ? 'Modo demonstração' : 'Pendência ao sincronizar',
      pulse: true,
    },
    offline: {
      dot: 'bg-rose-500',
      text: 'text-rose-600 dark:text-rose-300',
      label: 'Sem conexão',
      sub: 'Sem conexão com a nuvem',
      pulse: true,
    },
  }[syncTone];

  return (
    <header
      onClick={(event) => {
        if (!shouldIgnoreHeaderScrollTap(event.target, event.currentTarget)) {
          scrollPageToTop();
        }
      }}
      className="app-header safe-header sticky top-0 z-40 shrink-0 border-b border-slate-800 px-3 py-2.5 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-[1600px] min-w-0 items-center justify-between gap-2 sm:gap-3">
        {/* LADO ESQUERDO: MENU + IDENTIFICAÇÃO */}
        <div className={`min-w-0 items-center gap-2.5 sm:gap-3 ${isSearchExpanded ? 'hidden sm:flex sm:shrink-0' : 'flex flex-1'}`}>
          {onOpenSidebar && (
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Abrir menu principal"
              aria-controls="app-sidebar"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => scrollPageToTop()}
            title="Voltar ao topo da página"
            aria-label={`${establishmentName} — voltar ao topo`}
            className="header-organization flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 rounded-[12px] py-0.5 text-left transition-opacity active:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-color)]"
          >
            <div className={`organization-avatar relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/95 ring-1 ring-slate-200/80 sm:h-11 sm:w-11 ${org?.logo_image_url ? 'p-0' : 'p-1'}`}>
              {org?.logo_image_url ? (
                <>
                  <BrandLogo variant="mark" className="w-full h-full p-1" alt="" />
                  <img src={org.logo_image_url} alt={`Logo ${establishmentName}`} loading="lazy" decoding="async" className="profile-avatar absolute inset-0" onError={({ currentTarget }) => { currentTarget.style.display = 'none'; }} />
                </>
              ) : (
                <BrandLogo variant="mark" className="w-full h-full" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h1
                className="truncate text-sm font-bold leading-tight tracking-tight text-[var(--app-text-primary)] sm:text-lg"
                title={establishmentName}
              >
                {establishmentName}
              </h1>
              <p className="header-organization-status mt-0.5 hidden min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-muted)] sm:flex">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${syncMeta.dot} ${syncMeta.pulse ? 'animate-pulse' : ''}`} aria-hidden="true" />
                <span className="truncate">{syncMeta.sub}</span>
              </p>
            </div>
          </button>
        </div>

        {/* CENTRO / EXPANSÍVEL: BUSCA FLUIDA */}
        {isSearchExpanded ? (
          <div ref={searchContainerRef} className="relative flex-1 max-w-xl mx-auto animate-fadeIn">
            <div
              data-glass-host=""
              className="relative flex items-center rounded-[14px] bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] focus-within:border-[var(--brand-color)]"
            >
              <GlassLayer material="clear" tint={0.78} blur={4} swell={false} />
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" strokeWidth={2} />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Pesquisar páginas, ajustes, clientes, agendamentos ou profissionais"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Busque uma tela, ajuste, cliente ou horário..."
                className="relative z-10 w-full rounded-[14px] bg-transparent pl-10 pr-10 py-2.5 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] border-0 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Fechar pesquisa"
                onClick={() => {
                  setQuery('');
                  setIsSearchExpanded(false);
                }}
                className="relative z-10 absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] rounded-[10px] hover:bg-[var(--app-support-soft)] transition-colors min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            {normalizedQuery.length >= 2 && (
              <GlassCard
                material="clear"
                tint={0.86}
                blur={6}
                className="!absolute top-full left-0 right-0 mt-2 !rounded-[16px] bg-[var(--app-surface-elevated)] border border-[var(--app-border-elevated)] p-2 shadow-xl z-50 max-h-[60dvh] overflow-y-auto animate-scaleUp"
              >
                {searchResults.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-[var(--app-text-muted)]">Nenhum resultado encontrado.</p>
                ) : (
                  searchResults.map((item) => {
                    const Icon = item.type === 'client' ? UserRound : item.type === 'appointment' ? CalendarDays : item.type === 'barber' ? Scissors : item.settingsTab ? Settings : LayoutGrid;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleResultClick(item)}
                        className="w-full flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-left hover:bg-[var(--app-support-soft)] transition-colors"
                      >
                        <span className="w-8 h-8 rounded-[8px] bg-[var(--app-support-soft)] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-[var(--app-text-primary)]" strokeWidth={2} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-[var(--app-text-primary)] truncate">{item.title}</span>
                          <span className="block text-[10px] text-[var(--app-text-muted)] truncate">{item.subtitle}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </GlassCard>
            )}
          </div>
        ) : null}

        {/* LADO DIREITO: AÇÕES ESSENCIAIS */}
        <div className="header-action-cluster flex shrink-0 items-center gap-0.5 sm:gap-1 sm:rounded-[14px] sm:border sm:border-[var(--app-border-color)] sm:bg-[var(--app-surface-dark)] sm:p-1">
          {!isSearchExpanded && (
            <span
              role="status"
              aria-live="polite"
              title={syncMeta.label}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--app-support-soft)] px-2.5 py-1 text-[11px] font-semibold ${syncMeta.text}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${syncMeta.dot} ${syncMeta.pulse ? 'animate-pulse' : ''}`} aria-hidden="true" />
              {syncMeta.label}
            </span>
          )}
          {!isSearchExpanded && (
            <button
              type="button"
              onClick={() => setIsSearchExpanded(true)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[10px] lg:px-2.5 text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)]"
              title="Pesquisar no sistema (Ctrl+K / ⌘K)"
              aria-label="Abrir pesquisa"
            >
              <Search className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span className="hidden lg:inline text-xs font-medium">Buscar</span>
              <kbd className="hidden xl:inline-flex items-center rounded border border-[var(--app-border-color)] px-1.5 py-0.5 text-[10px] font-mono opacity-75">⌘K</kbd>
            </button>
          )}

          {!isSearchExpanded && onAssistantToggle && (
            <button
              type="button"
              onClick={onAssistantToggle}
              className={`group flex h-11 min-w-11 items-center justify-center gap-2 rounded-[10px] px-2.5 transition-colors ${assistantOpen ? 'bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)]' : 'text-[var(--app-text-muted)] hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)]'}`}
              title="Como posso ajudar?"
              aria-label="Abrir assistente: Como posso ajudar?"
              aria-expanded={assistantOpen}
              aria-controls="owner-assistant-panel"
            >
              <AgendaiMascot size={30} interactive={false} label="" />
              <span className="hidden xl:inline text-xs font-semibold whitespace-nowrap">Como posso ajudar?</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            className="relative h-11 w-11 rounded-[10px] flex items-center justify-center transition-all duration-200 active:scale-95 bg-[var(--app-support-soft)] text-[var(--app-text-primary)] hover:brightness-95"
            title="Central de notificações"
            aria-label={unreadCount > 0 ? `Central de notificações, ${unreadCount} não lidas` : 'Central de notificações'}
            aria-expanded={notificationsOpen}
          >
            <NotificationBell key={org?.id || 'no-org'} notifications={notifications} open={notificationsOpen} />
          </button>
        </div>
      </div>

      <NotificationCenterModal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        org={org}
        notifications={notifications}
        onMarkNotificationRead={onMarkNotificationRead}
        onMarkAllNotificationsRead={onMarkAllNotificationsRead}
        onNavigate={onNavigate}
      />
    </header>
  );
};
