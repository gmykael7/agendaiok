import React, { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { 
  Settings, Users, Scissors, Building2, Palette,
  ShieldCheck, Boxes, MessageSquare
} from 'lucide-react';
import { Organization, Service, Barber, Appointment, CurrentUser, Product, ProductSale } from '../types';
import { LoadingState } from '../components/common/LoadingState';
import { AppThemeMode, AppThemePreference } from '../config/theme';
import { getBusinessTerminology } from '../utils/businessType';
import { GlassCard } from '../components/liquid-glass';

const TeamView = lazy(() => import('./TeamView').then(m => ({ default: m.TeamView })));
const ServicesView = lazy(() => import('./ServicesView').then(m => ({ default: m.ServicesView })));
const SettingsView = lazy(() => import('./SettingsView').then(m => ({ default: m.SettingsView })));
const UsersPermissionsView = lazy(() => import('./UsersPermissionsView').then(m => ({ default: m.UsersPermissionsView })));
const ProductsView = lazy(() => import('./ProductsView').then(m => ({ default: m.ProductsView })));
const WhatsAppSettingsSection = lazy(() => import('../components/settings/WhatsAppSettingsSection').then(m => ({ default: m.WhatsAppSettingsSection })));


export type SettingsSubTab = 'team' | 'services' | 'products' | 'general' | 'appearance' | 'users' | 'whatsapp';

interface AjustesViewProps {
  initialTab?: SettingsSubTab;
  initialTabNonce?: number;
  org: Organization;
  setOrg: React.Dispatch<React.SetStateAction<Organization>>;
  services: Service[];
  setServices: React.Dispatch<React.SetStateAction<Service[]>>;
  barbers: Barber[];
  setBarbers: React.Dispatch<React.SetStateAction<Barber[]>>;
  appointments: Appointment[];
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  productSales: ProductSale[];
  setProductSales: React.Dispatch<React.SetStateAction<ProductSale[]>>;
  onLoadDemo: (demoData: {
    org: Organization;
    services: Service[];
    barbers: Barber[];
    appointments: Appointment[];
  }) => void;
  onResetAll: () => void;
  currentUser?: CurrentUser;
  appThemeMode: AppThemeMode;
  setAppThemeMode: React.Dispatch<React.SetStateAction<AppThemeMode>>;
  appThemePreference: AppThemePreference;
  followSystemTheme: () => void;
}

export const AjustesView: React.FC<AjustesViewProps> = ({
  initialTab = 'general',
  initialTabNonce = 0,
  org,
  setOrg,
  services,
  setServices,
  barbers,
  setBarbers,
  appointments,
  products,
  setProducts,
  productSales,
  setProductSales,
  onLoadDemo,
  onResetAll,
  currentUser,
  appThemeMode,
  setAppThemeMode,
  appThemePreference,
  followSystemTheme,
}) => {
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialTab);
  const contentRef = useRef<HTMLDivElement>(null);
  const stickyBarRef = useRef<HTMLDivElement>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef<Partial<Record<SettingsSubTab, HTMLButtonElement | null>>>({});

  useEffect(() => setSubTab(initialTab), [initialTab, initialTabNonce]);

  useEffect(() => {
    const list = tabListRef.current;
    const activeButton = tabButtonRefs.current[subTab];
    if (!list || !activeButton) return;

    const targetLeft =
      activeButton.offsetLeft - (list.clientWidth - activeButton.offsetWidth) / 2;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    list.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [subTab]);

  const navigateToSubTab = (tab: SettingsSubTab) => {
    setSubTab(tab);
    requestAnimationFrame(() => {
      const scrollContainer = document.querySelector<HTMLElement>('.admin-scroll-content');
      const content = contentRef.current;
      if (!scrollContainer || !content) return;

      const stickyHeight = stickyBarRef.current?.offsetHeight ?? 0;
      const topClearance = stickyHeight > 0 ? stickyHeight + 12 : 16;
      const contentOffsetTop =
        scrollContainer.scrollTop
        + content.getBoundingClientRect().top
        - scrollContainer.getBoundingClientRect().top;
      const desiredScrollTop = Math.max(0, contentOffsetTop - topClearance);

      // Só reposiciona o scroll se o topo da seção já estiver coberto pelo deslocamento atual
      if (scrollContainer.scrollTop <= desiredScrollTop) return;

      scrollContainer.scrollTo({
        top: desiredScrollTop,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    });
  };

  const term = getBusinessTerminology(org);
  const subTabs = [
    { id: 'general' as const, label: `Perfil ${term.prepositionDaDo} & Horários`, shortLabel: 'Perfil & Horários', icon: Building2, badge: undefined as number | undefined, visible: true },
    { id: 'team' as const, label: term.teamTitle, shortLabel: term.teamTitle, icon: Users, badge: barbers.length, visible: true },
    { id: 'services' as const, label: 'Catálogo de Serviços', shortLabel: 'Catálogo de Serviços', icon: Scissors, badge: services.length, visible: true },
    { id: 'products' as const, label: 'Produtos & Estoque', shortLabel: 'Produtos & Estoque', icon: Boxes, badge: products.length, visible: currentUser?.permissions?.products !== false },
    { id: 'users' as const, label: 'Usuários & Permissões', shortLabel: 'Usuários & Permissões', icon: ShieldCheck, badge: undefined as number | undefined, visible: currentUser?.permissions?.usuarios !== false },
    { id: 'appearance' as const, label: 'Aparência', shortLabel: 'Aparência', icon: Palette, badge: undefined as number | undefined, visible: true },
    { id: 'whatsapp' as const, label: 'WhatsApp Oficial', shortLabel: 'WhatsApp Oficial', icon: MessageSquare, badge: undefined as number | undefined, visible: true },
  ].filter((item) => item.visible);

  return (
    <div className="app-view space-y-3 lg:space-y-6 animate-fadeIn">
      {/* CABEÇALHO GERAL DE AJUSTES (compacto no mobile, card completo no desktop) */}
      <GlassCard
        material="clear"
        tint={0.84}
        blur={4}
        className="px-3 py-2.5 lg:bg-[var(--app-surface-color)] lg:p-6 !rounded-[20px] lg:!rounded-[24px] border border-[var(--app-border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-1 lg:gap-4"
      >
        <div>
          <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--app-text-primary)] tracking-tight flex items-center gap-2 lg:gap-2.5">
            <Settings className="w-5 h-5 lg:w-6 lg:h-6 text-[var(--app-text-muted)] shrink-0" strokeWidth={2.25} />
            <span>Painel de Ajustes & Configurações</span>
          </h2>
          <p className="text-xs lg:text-sm text-[var(--app-text-muted)] mt-0.5 lg:mt-1 line-clamp-1 lg:line-clamp-none">
            Gerencie equipe, serviços, produtos, estoque, comissões e dados {term.prepositionDaDo}.
          </p>
        </div>
      </GlassCard>

      {/* STICKY MOBILE STRIP COM MÁSCARA DE ROLAGEM HORIZONTAL */}
      <div
        ref={stickyBarRef}
        className="sticky top-0 z-20 -mx-3 sm:-mx-5 px-3 sm:px-5 py-1.5 bg-[var(--app-bg-color)] border-b border-[var(--app-border-color)] lg:hidden"
      >
        <div
          ref={tabListRef}
          role="tablist"
          aria-label="Seções de ajustes"
          className="mask-scroll-x relative flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-4"
        >
          {subTabs.map((item) => {
            const Icon = item.icon;
            const isActive = subTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => { tabButtonRefs.current[item.id] = el; }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => navigateToSubTab(item.id)}
                className={`min-h-10 shrink-0 inline-flex items-center gap-1.5 rounded-[12px] border px-3 py-2 text-xs font-bold whitespace-nowrap transition-all active:scale-95 ${
                  isActive
                    ? 'bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)] border-[var(--brand-color)]'
                    : 'bg-[var(--app-surface-color)] text-[var(--app-text-muted)] border-[var(--app-border-color)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[var(--brand-accent-text)]' : ''}`} strokeWidth={2.25} />
                <span>{item.shortLabel}</span>
                {typeof item.badge === 'number' && (
                  <span className="text-[10px] opacity-75 font-mono">({item.badge})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="settings-workspace lg:flex lg:items-start lg:gap-5 xl:gap-6">
        {/* NAVEGAÇÃO POR SUB-ABAS DESKTOP */}
        <aside className="hidden lg:flex lg:w-56 xl:w-64 shrink-0 flex-col gap-1.5 rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-3 lg:sticky lg:top-4" aria-label="Seções de ajustes">
          <div className="px-2 pt-1 pb-2">
            <p className="text-xs font-black text-[var(--app-text-primary)]">Ajustes</p>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Escolha uma seção para configurar.</p>
          </div>
          {subTabs.map((item) => {
            const Icon = item.icon;
            const isActive = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSubTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-left text-xs font-bold transition-all active:scale-95 ${
                  isActive
                    ? 'bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)] border border-[var(--brand-color)]'
                    : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] hover:bg-[var(--app-support-soft)]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[var(--brand-accent-text)]' : ''}`} strokeWidth={2.25} />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span className="ml-auto text-[10px] opacity-70">{item.badge}</span>
                )}
              </button>
            );
          })}
        </aside>

      {/* CONTEÚDO DA SUB-ABA */}
      <div ref={contentRef} className="min-w-0 flex-1 pt-2 lg:pt-0">
        <Suspense fallback={<LoadingState />}>
          {subTab === 'team' && (
            <TeamView
              org={org}
              barbers={barbers}
              setBarbers={setBarbers}
              appointments={appointments}
            />
          )}

          {subTab === 'services' && (
            <ServicesView
              org={org}
              services={services}
              setServices={setServices}
            />
          )}

          {subTab === 'products' && currentUser?.permissions?.products !== false && (
            <ProductsView
              org={org}
              products={products}
              setProducts={setProducts}
              productSales={productSales}
              setProductSales={setProductSales}
            />
          )}

          {subTab === 'users' && currentUser?.permissions?.usuarios !== false && (
            <UsersPermissionsView barbers={barbers} currentUser={currentUser} org={org} />
          )}

          {subTab === 'general' && (
            <SettingsView
              section="general"
              org={org}
              setOrg={setOrg}
              onLoadDemo={onLoadDemo}
              onResetAll={onResetAll}
              appThemeMode={appThemeMode}
              setAppThemeMode={setAppThemeMode}
              appThemePreference={appThemePreference}
              followSystemTheme={followSystemTheme}
            />
          )}

          {subTab === 'appearance' && (
            <SettingsView
              section="appearance"
              org={org}
              setOrg={setOrg}
              onLoadDemo={onLoadDemo}
              onResetAll={onResetAll}
              appThemeMode={appThemeMode}
              setAppThemeMode={setAppThemeMode}
              appThemePreference={appThemePreference}
              followSystemTheme={followSystemTheme}
            />
          )}

          {subTab === 'whatsapp' && (
            <WhatsAppSettingsSection
              org={org}
              setOrg={setOrg}
              barbers={barbers}
              onOpenTeamTab={() => navigateToSubTab('team')}
            />
          )}
        </Suspense>
      </div>
      </div>
    </div>
  );
};
