import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  Check,
  DollarSign,
  Globe2,
  LogIn,
  MonitorPlay,
  Sparkles,
  UserPlus,
  UserRoundCheck,
  UsersRound,
  Megaphone,
  ClipboardList,
  CreditCard,
  ShoppingBag,
  HeartHandshake,
  Gift,
  MapPin,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { AgencyCredit } from '../components/common/AgencyCredit';
import { LandingProductPreview } from '../components/common/LandingProductPreview';
import { LandingPromoVideo } from '../components/common/LandingPromoVideo';
import { PublicThemeToggle } from '../components/common/PublicThemeToggle';
import { PageSeo } from '../components/common/PageSeo';
import { BackToTopButton } from '../components/common/BackToTopButton';
import { GlassButton, GlassCard } from '../components/liquid-glass';
import { scrollPageToTop, shouldIgnoreHeaderScrollTap } from '../utils/scrollTop';
import type { AppThemeMode } from '../config/theme';
import { TEAM_UPGRADE_URL } from '../config/urls';
import { TEAM_PLAN_PRICE_LABEL } from '../utils/tenantPlan';

interface LandingViewProps {
  onLogin: () => void;
  onRegister: () => void;
  appThemeMode: AppThemeMode;
  onThemeModeChange: (mode: AppThemeMode) => void;
}

const features = [
  {
    Icon: Megaphone,
    title: 'Campanhas por público',
    description: 'Separe inativos, assinantes e Pai & Filho. Personalize a mensagem e revise antes de abrir o WhatsApp. Rascunhos salvos neste navegador.',
  },
  {
    Icon: ClipboardList,
    title: 'Comandas organizadas',
    description: 'Reúna serviços e produtos por atendimento e acompanhe as comandas da sua operação.',
  },
  {
    Icon: CreditCard,
    title: 'Planos e assinaturas',
    description: 'Cadastre planos, vincule clientes e acompanhe os serviços utilizados em cada ciclo.',
  },
  {
    Icon: CalendarCheck2,
    title: 'Agenda inteligente',
    description: 'Organize horários, profissionais, serviços e intervalos em uma visão simples.',
  },
  {
    Icon: UserRoundCheck,
    title: 'Atendimento em tempo real',
    description: 'Acompanhe quem chegou, quem está sendo atendido e o que vem a seguir.',
  },
  {
    Icon: UsersRound,
    title: 'Relacionamento com clientes',
    description: 'Histórico, preferências e mensagens prontas para confirmação e retorno.',
  },
  {
    Icon: DollarSign,
    title: 'Caixa e resultados',
    description: 'Visualize faturamento, comissões, serviços e produtos em um só lugar.',
  },
  {
    Icon: Globe2,
    title: 'Página pública própria',
    description: 'Receba agendamentos online com a identidade visual do seu estabelecimento.',
  },
  {
    Icon: MonitorPlay,
    title: 'AgendAI TV',
    description: 'Transforme a TV da recepção em um painel moderno para clientes e equipe.',
  },
  {
    Icon: ShoppingBag,
    title: 'Produtos e estoque',
    description: 'Organize o catálogo, acompanhe o estoque e disponibilize produtos na página do seu estabelecimento.',
  },
  {
    Icon: HeartHandshake,
    title: 'Pai & Filho e Day Spa',
    description: 'Use os modelos de experiências como ponto de partida. Defina serviços, preços e duração antes de ativá-los.',
  },
  {
    Icon: Gift,
    title: 'Fidelidade e relacionamento',
    description: 'Registre pontos no perfil do cliente e organize as recompensas de acordo com as regras do seu negócio.',
  },
];

const steps = [
  ['01', 'Crie sua conta', 'Cadastre sua barbearia ou salão de beleza e personalize as cores, a logo e os horários.'],
  ['02', 'Monte sua operação', 'Adicione profissionais, serviços, produtos e regras de atendimento.'],
  ['03', 'Compartilhe e gerencie', 'Envie seu link aos clientes e acompanhe tudo pelo painel.'],
];

export const LandingView: React.FC<LandingViewProps> = ({ onLogin, onRegister, appThemeMode, onThemeModeChange }) => (
  <div className="landing-view public-platform-view min-h-screen min-h-[100svh] overflow-x-clip bg-[var(--public-page-bg)] text-[var(--public-text)] font-sans selection:bg-[var(--brand-color)] selection:text-[var(--brand-contrast-color)]">
    <PageSeo
      title="AgendAI | Gestão e agendamento para barbearias e salões"
      description="Organize agenda, clientes, atendimentos, caixa, comandas, equipe e painel de TV da sua barbearia ou salão de beleza em uma única plataforma."
      path="/"
      structuredData={{
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'AgendAI',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: 'https://meuagendai.fun/',
        description: 'Plataforma de gestão e agendamento online para barbearias e salões de beleza.',
        inLanguage: 'pt-BR',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL', description: 'Grátis para 1 profissional, sem prazo de teste. Equipes com 2 ou mais profissionais precisam de um plano pago.' },
      }}
    />

    {/* Barra superior: 30% Suporte estrutural (Marinho/Grafite), 10% Destaque no CTA principal */}
    <header
      onClick={(event) => {
        if (!shouldIgnoreHeaderScrollTap(event.target, event.currentTarget)) {
          scrollPageToTop();
        }
      }}
      className="landing-header sticky top-0 z-30 border-b border-white/10 bg-[var(--public-header-bg)] pt-[env(safe-area-inset-top,0px)] text-[var(--public-support-ink)]"
    >
      <div className="mx-auto flex min-h-[72px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a href="#inicio" onClick={(event) => { event.preventDefault(); scrollPageToTop(); }} className="flex items-center gap-2.5 sm:gap-3" aria-label="AgendAI — início">
          <span className="inline-flex items-center py-1">
            <span className="landing-brand-word" aria-label="AgendAI">AgendAI</span>
          </span>
        </a>

        <nav className="hidden items-center gap-7 text-xs font-semibold text-white/75 md:flex" aria-label="Navegação da apresentação">
          <a href="/barbearias" className="transition hover:text-white">Barbearias e salões</a>
          <a href="#recursos" className="transition hover:text-white">Serviços do sistema</a>
          <a href="#novidades" className="transition hover:text-white">Novidades</a>
          <a href="#como-funciona" className="transition hover:text-white">Como funciona</a>
          <a href="#comecar" className="transition hover:text-white">Começar</a>
        </nav>

        <div className="flex items-center gap-2">
          <PublicThemeToggle mode={appThemeMode} onChange={onThemeModeChange} />
          <a
            href="/?demo=1"
            className="landing-header-secondary-action hidden min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/15 sm:inline-flex sm:px-4"
            title="Acessar o painel completo já logado para testes"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2.25} />
            <span>Painel Demo</span>
          </a>
          <GlassButton
            key={`header-login-${appThemeMode}`}
            type="button"
            onClick={onLogin}
            material={appThemeMode === 'light' ? 'tinted' : 'clear'}
            tint={appThemeMode === 'light' ? 0.9 : 0.24}
            size="md"
            icon={<LogIn className="h-4 w-4" strokeWidth={2.25} />}
            iconPosition="start"
            pull={false}
            aria-label="Entrar na minha conta"
            className={`landing-header-secondary-action !h-10 !min-h-10 !gap-1.5 !rounded-full !px-3 !text-xs !font-bold transition sm:!gap-2 sm:!px-5 ${
              appThemeMode === 'light'
                ? 'border border-black/[0.12] bg-white/95 text-[#14213d] hover:bg-white'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Entrar
          </GlassButton>
          <GlassButton
            type="button"
            onClick={onRegister}
            material="tinted"
            size="md"
            icon={<UserPlus className="h-4 w-4" strokeWidth={2.5} />}
            iconPosition="start"
            pull={false}
            className="landing-header-primary-action !h-10 !min-h-10 !gap-1.5 whitespace-nowrap !rounded-full bg-[var(--public-accent)] !px-3 !text-xs !font-black text-[var(--public-accent-contrast)] transition hover:brightness-105 sm:!gap-2 sm:!px-5"
          >
            Criar conta
          </GlassButton>
        </div>
      </div>
      <nav className="md:hidden border-t border-white/10 px-4 py-2 flex gap-4 overflow-x-auto scrollbar-none mask-scroll-x text-xs font-semibold text-white/80" aria-label="Atalhos mobile">
        <a href="/barbearias" className="shrink-0 whitespace-nowrap transition hover:text-white">Barbearias e salões</a>
        <a href="#recursos" className="shrink-0 whitespace-nowrap transition hover:text-white">Serviços</a>
        <a href="#novidades" className="shrink-0 whitespace-nowrap transition hover:text-white">Novidades</a>
        <a href="#como-funciona" className="shrink-0 whitespace-nowrap transition hover:text-white">Como funciona</a>
        <a href="#comecar" className="shrink-0 whitespace-nowrap transition hover:text-white">Planos</a>
      </nav>
    </header>

    <main className="relative z-10">
      <section id="inicio" className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.02fr_.98fr] lg:px-8 lg:pb-28 lg:pt-24">
        <div className="min-w-0 max-w-2xl animate-riseIn">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--public-border)] bg-[var(--public-surface)] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--public-text)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--public-accent-text)]" strokeWidth={2.25} />
            Conheça o AgendAI
          </div>
          <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--public-text)] sm:text-5xl lg:text-[3.75rem]">
            Você cuida do estilo. <span className="text-[var(--public-accent-text)]">O AgendAI organiza o resto.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--public-muted)] sm:text-lg">
            Da primeira reserva ao próximo retorno: agenda, clientes, comandas, assinaturas e campanhas em um só sistema para sua barbearia ou salão de beleza.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <GlassButton
              type="button"
              onClick={onRegister}
              material="tinted"
              size="lg"
              icon={<ArrowRight className="h-4 w-4" strokeWidth={2.5} />}
              iconPosition="end"
              className="!h-auto !min-h-[52px] !gap-2 !rounded-full bg-[var(--public-accent)] !px-6 !py-3.5 !text-sm !font-black text-[var(--public-accent-contrast)] transition hover:brightness-105"
            >
              Começar grátis
            </GlassButton>
            <GlassButton
              key={`hero-directory-${appThemeMode}`}
              asChild
              material="clear"
              tint={0.72}
              size="lg"
              icon={<MapPin className="h-4 w-4" strokeWidth={2.25} />}
              iconPosition="end"
              className="!h-auto !min-h-[52px] !gap-2 !rounded-full border border-[var(--public-border)] bg-[var(--public-surface)] !px-6 !py-3.5 !text-sm !font-bold text-[var(--public-text)] transition hover:bg-[var(--app-support-soft)]"
            >
              <a href="/barbearias">Encontrar barbearias e salões</a>
            </GlassButton>
            <GlassButton
              key={`hero-login-${appThemeMode}`}
              type="button"
              onClick={onLogin}
              material="clear"
              tint={0.55}
              size="lg"
              className="!h-auto !min-h-[52px] !gap-2 !rounded-full border border-[var(--public-border)] bg-transparent !px-6 !py-3.5 !text-sm !font-bold text-[var(--public-text)] transition hover:bg-[var(--public-surface)]"
            >
              Já tenho uma conta
            </GlassButton>
          </div>

          <p className="mt-4 text-sm font-semibold text-[var(--public-text)]">Grátis para 1 profissional, sem prazo de teste. Com 2 ou mais, {TEAM_PLAN_PRICE_LABEL} para toda a equipe.</p>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[var(--public-muted)]">
            {['Acesso pelo celular', 'Página própria', 'Dados sincronizados'].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--public-accent-text)]" strokeWidth={2.5} />
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* Cartão hero: 30% Suporte estrutural com raio concêntrico (28px externo, 16px p-3 -> 16px/12px interno) */}
        <figure className="relative mx-auto w-full max-w-[590px]">
          <div className="public-dark-surface relative overflow-hidden rounded-[28px] border border-[var(--public-border)] bg-[var(--public-header-bg)] text-[var(--public-support-ink)] p-3">
            <div className="relative overflow-hidden rounded-[16px]">
              <picture>
                <source
                  type="image/webp"
                  srcSet="/images/barbershop-services-768.webp 768w, /images/barbershop-services.webp 1536w"
                  sizes="(max-width: 639px) 100vw, (max-width: 1023px) 590px, 590px"
                />
                <img
                  src="/images/barbershop-services.png"
                  width={1536}
                  height={1024}
                  alt="Ambiente ilustrativo de atendimento para barbearia e salão de beleza"
                  className="aspect-[4/3] w-full object-cover"
                  decoding="async"
                  loading="eager"
                  fetchPriority="high"
                />
              </picture>
              <GlassCard
                material="clear"
                tint={0.28}
                blur={4}
                className="!absolute right-3 top-3 !rounded-full px-3 py-1 text-[10px] font-semibold text-white"
              >
                <figcaption>Imagem ilustrativa</figcaption>
              </GlassCard>
            </div>
            <div className="relative p-4 sm:p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/75">Sua operação, conectada</p>
              <h2 className="font-display mt-1.5 text-xl font-bold text-white">Da cadeira ao controle do negócio.</h2>
              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center text-[11px] font-medium text-white/90">
                {[[CalendarCheck2, 'Agenda'], [ClipboardList, 'Comandas'], [Megaphone, 'Campanhas']].map(([Icon, label]) => {
                  const FeatureIcon = Icon as typeof CalendarCheck2;
                  return (
                    <div key={String(label)} className="rounded-[12px] border border-white/15 bg-white/[0.08] p-3">
                      <FeatureIcon className="mx-auto mb-1.5 h-5 w-5 text-white" strokeWidth={2} />
                      {String(label)}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </figure>
      </section>

      <LandingPromoVideo />

      <LandingProductPreview />

      <section id="recursos" className="border-y border-[var(--public-border)] bg-[var(--public-surface-muted)] py-20 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--public-muted)]">Tudo conectado</p>
            <h2 className="font-display mt-3 text-3xl font-extrabold tracking-[-0.035em] text-[var(--public-text)] sm:text-4xl">Menos improviso. Mais controle.</h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--public-muted)]">As ferramentas essenciais para cuidar da operação e da experiência dos seus clientes.</p>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ Icon, title, description }) => (
              <article key={title} className="group rounded-[24px] border border-[var(--public-border)] bg-[var(--public-surface)] p-5 transition hover:-translate-y-0.5 sm:p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--public-border)] bg-[var(--app-support-soft)] text-[var(--public-text)]">
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </div>
                <h3 className="mt-5 text-base font-extrabold text-[var(--public-text)]">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--public-muted)]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="novidades" className="mx-auto w-full max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="public-dark-surface grid gap-8 rounded-[28px] border border-[var(--public-border)] bg-[var(--public-header-bg)] text-[var(--public-support-ink)] p-6 sm:p-10 lg:grid-cols-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-white/75">Novidades para sua rotina</p>
            <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white">Mais relacionamento.<br />Mais possibilidades.</h2>
            <p className="mt-4 text-sm leading-relaxed text-white/80">Organize campanhas para cada público e transforme suas ideias de atendimento em serviços que os clientes podem reservar.</p>
              <GlassButton
                type="button"
                onClick={onRegister}
                material="tinted"
                size="lg"
                icon={<ArrowRight className="h-4 w-4" strokeWidth={2.5} />}
                iconPosition="end"
                className="mt-6 !h-auto !min-h-12 !gap-2 !rounded-full bg-[var(--public-accent)] !px-5 !py-3 !text-sm !font-black text-[var(--public-accent-contrast)] transition hover:brightness-105"
              >
                Cadastrar meu negócio
              </GlassButton>
            </div>
            <div className="space-y-3">
              {[
                ['Campanhas com revisão', 'Prepare mensagens para inativos, assinantes ou todos os clientes. O envio é manual, confirmado por você no WhatsApp.'],
                ['Experiências personalizáveis', 'Pai & Filho, Day Spa e cuidados especiais: configure a oferta conforme a estrutura e os serviços do seu estabelecimento.'],
                ['Planos e fidelidade', 'Organize assinantes, acompanhe usos do plano e registre pontos. Você define os benefícios e as regras.'],
              ].map(([title, text]) => (
              <article key={title} className="rounded-[14px] border border-white/15 bg-white/[0.07] p-5">
                <h3 className="text-sm font-bold text-white">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-white/75">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[.72fr_1.28fr] lg:items-start">
          <div className="lg:sticky lg:top-28">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--public-muted)]">Comece com facilidade</p>
            <h2 className="font-display mt-3 text-3xl font-extrabold tracking-[-0.035em] text-[var(--public-text)] sm:text-4xl">Da conta criada à agenda funcionando.</h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--public-muted)]">Uma configuração direta para colocar sua operação no lugar e começar a receber clientes.</p>
          </div>

          <div className="space-y-3">
            {steps.map(([number, title, description]) => (
              <article key={number} className="flex gap-4 rounded-[24px] border border-[var(--public-border)] bg-[var(--public-surface)] p-5 sm:gap-5 sm:p-6">
                <span className="public-dark-surface flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--public-header-bg)] text-xs font-black text-[var(--public-support-ink)]">{number}</span>
                <div>
                  <h3 className="text-base font-extrabold text-[var(--public-text)]">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--public-muted)]">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="comecar" className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] border border-[var(--public-border)] bg-[var(--public-surface)] px-5 py-10 text-center sm:px-10 sm:py-14">
          <div className="relative">
            <BadgeCheck className="mx-auto h-9 w-9 text-[var(--public-accent-text)]" strokeWidth={2} />
            <h2 className="font-display mx-auto mt-4 max-w-2xl text-3xl font-extrabold tracking-[-0.035em] text-[var(--public-text)] sm:text-4xl">Pronto para modernizar seu negócio?</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[var(--public-muted)]">Comece grátis com 1 profissional, sem prazo de teste. Ative um plano pago quando sua equipe crescer.</p>
            <div className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-[16px] border border-[var(--public-border)] bg-[var(--public-page-bg)] p-5">
                <div>
                  <p className="text-sm font-bold text-[var(--public-text)]">Individual</p>
                  <p className="mt-2 text-2xl font-black text-[var(--public-text)]">Grátis</p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--public-muted)]">1 profissional ativo, sem prazo de teste.</p>
                </div>
                <button
                  type="button"
                  onClick={onRegister}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 text-xs font-bold text-[var(--public-accent-text)] hover:underline w-fit"
                >
                  Começar grátis <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>
              <div className="public-dark-surface flex flex-col justify-between rounded-[16px] border border-[var(--public-border)] bg-[var(--public-header-bg)] text-[var(--public-support-ink)] p-5">
                <div>
                  <p className="text-sm font-bold text-[var(--public-accent)]">Equipe</p>
                  <p className="mt-2 text-2xl font-black text-[var(--public-support-ink)]">{TEAM_PLAN_PRICE_LABEL}</p>
                  <p className="mt-2 text-xs leading-relaxed text-white/80">2 ou mais profissionais. Um valor mensal para toda a equipe.</p>
                </div>
                <a href={TEAM_UPGRADE_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-2 text-xs font-bold text-[var(--public-accent)] hover:underline w-fit">
                  Ativar pelo WhatsApp <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
                </a>
              </div>
            </div>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <GlassButton type="button" onClick={onRegister} material="tinted" size="lg" icon={<ArrowRight className="h-4 w-4" strokeWidth={2.5} />} iconPosition="end" className="!h-auto !min-h-12 !gap-2 !rounded-full bg-[var(--public-accent)] !px-6 !text-sm !font-black text-[var(--public-accent-contrast)] transition hover:brightness-105">
                Criar conta agora
              </GlassButton>
              <GlassButton key={`cta-login-${appThemeMode}`} type="button" onClick={onLogin} material="clear" tint={0.72} size="lg" icon={<LogIn className="h-4 w-4" strokeWidth={2.25} />} iconPosition="start" className="!h-auto !min-h-12 !gap-2 !rounded-full border border-[var(--public-border)] bg-[var(--public-page-bg)] !px-6 !text-sm !font-bold text-[var(--public-text)] transition hover:bg-[var(--app-support-soft)]">
                Entrar no painel
              </GlassButton>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer className="public-dark-surface relative z-10 border-t border-white/10 bg-[var(--public-header-bg)] text-[var(--public-support-ink)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-5 sm:flex-row">
        <div className="flex items-center gap-3">
          <BrandLogo variant="full" tone="dark" className="h-7 w-auto" />
          <span className="hidden text-[11px] text-white/75 sm:inline">Gestão &amp; agendamento para barbearias e salões</span>
        </div>
        <AgencyCredit compact centered tone="dark" className="border-0 pt-0" />
      </div>
    </footer>
    <BackToTopButton />
  </div>
);
