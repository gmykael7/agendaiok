import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, CalendarCheck2, LocateFixed, MapPin, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { PublicThemeToggle } from '../components/common/PublicThemeToggle';
import { BRAZIL_STATES, type DirectoryEntry } from '../utils/directory';
import { getClientBookingUrl } from '../config/urls';
import type { AppThemeMode } from '../config/theme';
import { PageSeo } from '../components/common/PageSeo';
import { BackToTopButton } from '../components/common/BackToTopButton';
import { scrollPageToTop, shouldIgnoreHeaderScrollTap } from '../utils/scrollTop';
import { GlassButton } from '../components/liquid-glass';

type DirectoryResponse = { items?: DirectoryEntry[]; hasMore?: boolean; error?: string };
type DirectoryBusinessFilter = '' | 'barbershop' | 'salon';

const initialFilters = { q: '', city: '', state: '', neighborhood: '', type: '' as DirectoryBusinessFilter };

type DirectoryFilters = typeof initialFilters;
type DirectoryLocation = { latitude: number; longitude: number } | null;

const numberFromSearch = (value: string | null): number | null => {
  if (value === null || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const readBusinessFilter = (value: string | null): DirectoryBusinessFilter =>
  value === 'barbershop' || value === 'salon' ? value : '';

const readDirectoryUrlState = (): { filters: DirectoryFilters; page: number; location: DirectoryLocation } => {
  const params = new URLSearchParams(window.location.search);
  const latitude = numberFromSearch(params.get('latitude'));
  const longitude = numberFromSearch(params.get('longitude'));
  return {
    filters: {
      q: params.get('q') || '',
      city: params.get('city') || '',
      state: (params.get('state') || '').toUpperCase(),
      neighborhood: params.get('neighborhood') || '',
      type: readBusinessFilter(params.get('type')),
    },
    page: Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1),
    location: latitude === null || longitude === null ? null : { latitude, longitude },
  };
};

interface DirectoryViewProps {
  appThemeMode: AppThemeMode;
  onThemeModeChange: (mode: AppThemeMode) => void;
}

export const DirectoryView = ({ appThemeMode, onThemeModeChange }: DirectoryViewProps) => {
  const [filters, setFilters] = useState<DirectoryFilters>(() => readDirectoryUrlState().filters);
  const [appliedFilters, setAppliedFilters] = useState<DirectoryFilters>(() => readDirectoryUrlState().filters);
  const [items, setItems] = useState<DirectoryEntry[]>([]);
  const [page, setPage] = useState(() => readDirectoryUrlState().page);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [location, setLocation] = useState<DirectoryLocation>(() => readDirectoryUrlState().location);
  const [locationMessage, setLocationMessage] = useState('');
  const cityInputRef = useRef<HTMLInputElement>(null);

  const writeDirectoryUrl = useCallback((nextFilters: DirectoryFilters, nextPage: number, nextLocation: DirectoryLocation, method: 'pushState' | 'replaceState' = 'pushState') => {
    const params = new URLSearchParams();
    if (nextFilters.q.trim()) params.set('q', nextFilters.q.trim());
    if (nextFilters.city.trim()) params.set('city', nextFilters.city.trim());
    if (nextFilters.state.trim()) params.set('state', nextFilters.state.trim().toUpperCase());
    if (nextFilters.neighborhood.trim()) params.set('neighborhood', nextFilters.neighborhood.trim());
    if (nextFilters.type) params.set('type', nextFilters.type);
    if (nextPage > 1) params.set('page', String(nextPage));
    if (nextLocation) {
      params.set('latitude', String(nextLocation.latitude));
      params.set('longitude', String(nextLocation.longitude));
    }
    const query = params.toString();
    window.history[method]({ directory: true }, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, []);

  const query = useMemo(() => new URLSearchParams({
    ...appliedFilters,
    page: String(page),
    ...(location ? { latitude: String(location.latitude), longitude: String(location.longitude) } : {}),
  }), [appliedFilters, page, location]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void fetch(`/api/directory?${query.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const body = response.headers.get('content-type')?.includes('application/json')
          ? await response.json() as DirectoryResponse
          : {} as DirectoryResponse;
        if (!response.ok) throw new Error(body.error || 'Não foi possível carregar os estabelecimentos.');
        if (!Array.isArray(body.items)) throw new Error('O diretório estará disponível assim que o painel for publicado.');
        return body;
      })
      .then((body) => {
        if (controller.signal.aborted) return;
        const received = Array.isArray(body.items) ? body.items : [];
        setItems((current) => page === 1 ? received : [...current, ...received]);
        setHasMore(body.hasMore === true);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os estabelecimentos.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, query]);

  useEffect(() => {
    const restoreDirectoryState = () => {
      const next = readDirectoryUrlState();
      setFilters(next.filters);
      setAppliedFilters(next.filters);
      setPage(next.page);
      setLocation(next.location);
      setLocationMessage(next.location ? 'Mostrando estabelecimentos em até 50 km da sua localização.' : '');
    };
    window.addEventListener('popstate', restoreDirectoryState);
    return () => window.removeEventListener('popstate', restoreDirectoryState);
  }, []);

  const applyFilters = (event: React.FormEvent) => {
    event.preventDefault();
    const nextFilters = { ...filters, state: filters.state.toUpperCase() };
    writeDirectoryUrl(nextFilters, 1, location);
    setPage(1);
    setAppliedFilters(nextFilters);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Seu navegador não oferece localização. Use a busca por cidade.');
      return;
    }
    setLocationMessage('Solicitando sua localização…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nextLocation = { latitude: Number(coords.latitude.toFixed(6)), longitude: Number(coords.longitude.toFixed(6)) };
        writeDirectoryUrl(appliedFilters, 1, nextLocation);
        setPage(1);
        setLocation(nextLocation);
        setLocationMessage('Mostrando estabelecimentos em até 50 km da sua localização.');
      },
      () => setLocationMessage('Localização não autorizada. Você ainda pode buscar por cidade ou bairro.'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const showAll = () => {
    writeDirectoryUrl(appliedFilters, 1, null);
    setLocation(null);
    setLocationMessage('');
    setPage(1);
  };

  const selectBusinessType = (nextType: DirectoryBusinessFilter) => {
    const nextFilters = { ...appliedFilters, ...filters, state: filters.state.toUpperCase(), type: nextType };
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setPage(1);
    writeDirectoryUrl(nextFilters, 1, location);
  };

  const clearFilters = () => {
    const empty: DirectoryFilters = { q: '', city: '', state: '', neighborhood: '', type: '' };
    setFilters(empty);
    setAppliedFilters(empty);
    setLocation(null);
    setLocationMessage('');
    setPage(1);
    writeDirectoryUrl(empty, 1, null);
  };

  const hasActiveFilters = Boolean(
    appliedFilters.q ||
    appliedFilters.city ||
    appliedFilters.state ||
    appliedFilters.neighborhood ||
    appliedFilters.type ||
    filters.q ||
    filters.city ||
    filters.state ||
    filters.neighborhood ||
    filters.type ||
    location
  );

  const loadMore = () => {
    const nextPage = page + 1;
    writeDirectoryUrl(appliedFilters, nextPage, location);
    setPage(nextPage);
  };

  return (
    <main className="directory-view public-platform-view min-h-screen min-h-[100dvh] bg-[var(--public-page-bg)] text-[var(--public-text)]">
      <PageSeo
        title="Barbearias e salões perto de você | Agendamento online no AgendAI"
        description="Encontre barbearias e salões de beleza, conheça serviços e profissionais e faça seu agendamento online pelo AgendAI."
        path="/barbearias"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Diretório de barbearias e salões do AgendAI',
          url: 'https://meuagendai.fun/barbearias',
          description: 'Diretório de barbearias e salões de beleza com agendamento online.',
          inLanguage: 'pt-BR',
          isPartOf: { '@type': 'WebSite', name: 'AgendAI', url: 'https://meuagendai.fun/' },
        }}
      />
      <header
        onClick={(event) => {
          if (!shouldIgnoreHeaderScrollTap(event.target, event.currentTarget)) {
            scrollPageToTop();
          }
        }}
        className="directory-header sticky top-0 z-30 border-b border-white/10 bg-[var(--public-header-bg)] pt-[env(safe-area-inset-top,0px)] text-[var(--public-support-ink)]"
      >
        <div className="mx-auto flex min-h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="/" className="flex items-center gap-3" aria-label="Voltar ao AgendAI">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white p-1"><BrandLogo variant="mark" className="h-full w-full" /></span>
            <span className="text-sm font-black tracking-tight text-white">AgendAI <span className="font-medium text-white/70">para clientes</span></span>
          </a>
          <div className="flex items-center gap-2">
            <PublicThemeToggle mode={appThemeMode} onChange={onThemeModeChange} />
            <GlassButton
              key={`dir-home-${appThemeMode}`}
              asChild
              material={appThemeMode === 'light' ? 'tinted' : 'clear'}
              tint={appThemeMode === 'light' ? 0.9 : 0.24}
              size="md"
              className={`!h-10 !min-h-10 !gap-2 !rounded-full !px-4 !text-xs !font-bold transition ${
                appThemeMode === 'light'
                  ? 'border border-black/[0.12] bg-white/95 text-[#14213d] hover:bg-white'
                  : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <a href="/"><ArrowLeft className="h-4 w-4" strokeWidth={2.25} /> Área do negócio</a>
            </GlassButton>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pt-16">
        <div className="max-w-2xl animate-riseIn">
          <p className="text-[11px] font-black uppercase tracking-[.22em] text-[var(--public-muted)]">Encontre sua próxima experiência</p>
          <h1 className="font-display mt-3 text-4xl font-extrabold tracking-[-.035em] text-[var(--public-text)] sm:text-5xl">Barbearias e salões perto de você.</h1>
          <p className="mt-4 text-sm leading-relaxed text-[var(--public-muted)] sm:text-base">Explore estabelecimentos que escolheram aparecer no AgendAI. Abra a página e faça seu agendamento online.</p>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-2" aria-label="Filtrar por tipo e localização">
          <button type="button" onClick={() => selectBusinessType('')} aria-pressed={!appliedFilters.type} className={`directory-filter-chip inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-bold transition ${!appliedFilters.type ? 'directory-filter-chip--active border-transparent bg-[var(--public-accent)] text-[var(--public-accent-contrast)]' : 'border-[var(--public-border)] bg-[var(--public-surface)] text-[var(--public-text)] hover:bg-[var(--app-support-soft)]'}`}><Sparkles className="h-3.5 w-3.5" strokeWidth={2.25} /> Todos</button>
          <button type="button" onClick={() => selectBusinessType('barbershop')} aria-pressed={appliedFilters.type === 'barbershop'} className={`directory-filter-chip inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-bold transition ${appliedFilters.type === 'barbershop' ? 'directory-filter-chip--active border-transparent bg-[var(--public-accent)] text-[var(--public-accent-contrast)]' : 'border-[var(--public-border)] bg-[var(--public-surface)] text-[var(--public-text)] hover:bg-[var(--app-support-soft)]'}`}>Barbearias</button>
          <button type="button" onClick={() => selectBusinessType('salon')} aria-pressed={appliedFilters.type === 'salon'} className={`directory-filter-chip inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-bold transition ${appliedFilters.type === 'salon' ? 'directory-filter-chip--active border-transparent bg-[var(--public-accent)] text-[var(--public-accent-contrast)]' : 'border-[var(--public-border)] bg-[var(--public-surface)] text-[var(--public-text)] hover:bg-[var(--app-support-soft)]'}`}>Salões</button>
          <button type="button" onClick={useCurrentLocation} className={`directory-filter-chip directory-filter-chip--location inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-bold transition ${location ? 'directory-filter-chip--selected border-transparent bg-[var(--public-accent)] text-[var(--public-accent-contrast)]' : 'border-[var(--public-border)] bg-[var(--public-surface)] text-[var(--public-text)] hover:bg-[var(--app-support-soft)]'}`}><LocateFixed className="h-3.5 w-3.5" strokeWidth={2.25} /> Perto de mim</button>
          {location && (
            <button type="button" onClick={showAll} className="directory-filter-chip inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--public-border)] bg-[var(--public-surface)] px-4 text-xs font-bold text-[var(--public-text)] transition hover:bg-[var(--app-support-soft)]">Todas as cidades</button>
          )}
          <button type="button" onClick={() => cityInputRef.current?.focus()} className="directory-filter-chip inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--public-border)] bg-[var(--public-surface)] px-4 text-xs font-bold text-[var(--public-text)] transition hover:bg-[var(--app-support-soft)]"><MapPin className="h-3.5 w-3.5" strokeWidth={2.25} /> Buscar por cidade</button>
          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--public-border)] bg-[var(--public-surface)] px-4 text-xs font-semibold text-[var(--public-muted)] transition hover:text-[var(--public-text)]"><X className="h-3.5 w-3.5" strokeWidth={2} /> Limpar filtros</button>
          )}
        </div>

        <form onSubmit={applyFilters} className="directory-search-card mt-4 rounded-[24px] border border-[var(--public-border)] bg-[var(--public-surface)] p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_115px_minmax(0,1fr)_auto]">
            <label className="relative block"><span className="sr-only">Buscar estabelecimento</span><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--public-muted)]" strokeWidth={2} /><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Nome da barbearia ou salão" className="min-h-12 w-full rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] py-3 pl-10 pr-3 text-sm text-[var(--public-text)] outline-none transition placeholder:text-[var(--public-muted)] focus:border-[var(--public-accent)]" /></label>
            <label className="relative block"><span className="sr-only">Cidade</span><MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--public-muted)]" strokeWidth={2} /><input ref={cityInputRef} value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} placeholder="Cidade" className="min-h-12 w-full rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] py-3 pl-10 pr-3 text-sm text-[var(--public-text)] outline-none transition placeholder:text-[var(--public-muted)] focus:border-[var(--public-accent)]" /></label>
            <label><span className="sr-only">Estado</span><select value={filters.state} onChange={(e) => setFilters({ ...filters, state: e.target.value })} className="min-h-12 w-full rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] px-3 text-sm text-[var(--public-text)] outline-none transition focus:border-[var(--public-accent)]"><option value="">UF</option>{BRAZIL_STATES.map((state) => <option key={state} value={state}>{state}</option>)}</select></label>
            <label className="relative block"><span className="sr-only">Bairro</span><SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--public-muted)]" strokeWidth={2} /><input value={filters.neighborhood} onChange={(e) => setFilters({ ...filters, neighborhood: e.target.value })} placeholder="Bairro" className="min-h-12 w-full rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] py-3 pl-10 pr-3 text-sm text-[var(--public-text)] outline-none transition placeholder:text-[var(--public-muted)] focus:border-[var(--public-accent)]" /></label>
            <GlassButton type="submit" material="tinted" size="lg" className="directory-search-submit !h-auto !min-h-12 !gap-2 !rounded-[12px] bg-[var(--public-accent)] !px-5 !text-sm !font-black text-[var(--public-accent-contrast)] transition hover:brightness-105"><Search className="h-4 w-4" strokeWidth={2.5} /> Buscar</GlassButton>
          </div>
          {locationMessage && <p className="mt-3 text-xs text-[var(--public-muted)]">{locationMessage}</p>}
        </form>

        <div className="mt-8 flex items-center justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[var(--public-muted)]">{location ? 'Em sua região' : 'Agendamento online'}</p><h2 className="mt-1 text-lg font-black text-[var(--public-text)]">Estabelecimentos disponíveis</h2></div>{!loading && <p aria-live="polite" className="text-xs text-[var(--public-muted)]">{items.length} encontrado(s) nesta busca</p>}</div>
        {error && <div role="alert" className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">{error}</div>}
        {loading && page === 1 ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((key) => <div key={key} className="h-56 animate-pulse rounded-[24px] border border-[var(--public-border)] bg-[var(--public-surface)]" />)}</div> : (
          <>
            {!error && items.length === 0 && (
              <div className="mt-5 rounded-[24px] border border-dashed border-[var(--public-border)] bg-[var(--public-surface)] px-6 py-14 text-center">
                <Building2 className="mx-auto h-8 w-8 text-[var(--public-accent-text)]" />
                <h3 className="mt-4 font-bold text-[var(--public-text)]">Nenhum estabelecimento encontrado</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--public-muted)]">Tente outra cidade, bairro ou uma busca mais ampla.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-[12px] bg-[var(--public-accent)] px-4 text-xs font-black text-[var(--public-accent-contrast)] transition hover:brightness-105"
                  >
                    <X className="h-3.5 w-3.5" />
                    Limpar filtros
                  </button>
                )}
              </div>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((shop, index) => <article key={shop.slug} style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }} className="directory-card group flex min-h-60 animate-riseIn flex-col overflow-hidden rounded-[24px] border border-[var(--public-border)] bg-[var(--public-surface)] transition hover:-translate-y-1">
                <div className="directory-card-hero relative h-20 border-b border-white/10 bg-[var(--public-header-bg)]"><div className="absolute right-4 top-3.5 flex items-center gap-1.5"><span className="directory-card-badge inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white">{shop.business_type === 'salon' ? 'Salão de Beleza' : 'Barbearia'}</span><span className="directory-card-badge inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white"><CalendarCheck2 className="h-3 w-3" strokeWidth={2.25} /> Agenda online</span></div></div>
                <div className="relative flex flex-1 flex-col p-5"><div className="-mt-11 flex items-start gap-3"><div className="directory-card-logo organization-avatar relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-[var(--public-surface)] bg-[var(--public-header-bg)] text-sm font-black text-white"><span aria-hidden="true">{shop.name.slice(0, 2).toUpperCase()}</span>{shop.logo && <img src={shop.logo} alt={`Logo ${shop.name}`} className="profile-avatar absolute inset-0" loading="lazy" decoding="async" onError={({ currentTarget }) => { currentTarget.style.display = 'none'; }} />}</div><div className="min-w-0 pt-3"><h3 className="truncate font-black text-[var(--public-text)]">{shop.name}</h3><p className="mt-1 flex items-center gap-1 text-xs text-[var(--public-muted)]"><MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--public-muted)]" />{shop.city} · {shop.state}{shop.neighborhood ? ` · ${shop.neighborhood}` : ''}</p></div></div>
                {shop.address && <p className="mt-5 line-clamp-2 text-xs leading-relaxed text-[var(--public-muted)]">{shop.address}</p>}
                <a href={getClientBookingUrl(shop.slug)} className="directory-card-cta mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] bg-[var(--public-accent)] px-4 text-sm font-bold text-[var(--public-accent-contrast)] transition hover:brightness-105">Ver serviços e agendar <ArrowRight className="h-4 w-4" strokeWidth={2.5} /></a></div>
              </article>)}
            </div>
          </>
        )}
        {hasMore && !error && <div className="mt-8 text-center"><button type="button" disabled={loading} onClick={loadMore} className="min-h-11 rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface)] px-5 text-sm font-bold text-[var(--public-text)] transition hover:bg-[var(--app-support-soft)] disabled:opacity-50">{loading ? 'Carregando...' : 'Carregar mais estabelecimentos'}</button></div>}
      </section>
      <BackToTopButton />
    </main>
  );
};
