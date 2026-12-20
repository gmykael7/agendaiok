import React, { useState } from 'react';
import { ArrowLeft, Loader2, AlertCircle, Sparkles, Eye, EyeOff, Scissors } from 'lucide-react';
import { BusinessType, Organization } from '../types';
import { INITIAL_SERVICES } from '../data/mockData';
import { CloudSyncPayload, loginBarbershop, registerBarbershop } from '../services/cloudSync';
import { getPublicAppOrigin } from '../config/urls';
import { TEAM_PLAN_PRICE_LABEL } from '../utils/tenantPlan';
import { formatPhoneBR } from '../utils/whatsapp';
import { BUSINESS_TYPE_OPTIONS, buildSalonInitialServices, getBusinessTerminology } from '../utils/businessType';
import { BrandLogo } from '../components/common/BrandLogo';
import { GlassButton, GlassCard } from '../components/liquid-glass';

interface AuthViewProps {
  onLogin: (data: CloudSyncPayload) => void;
  onRegister: (data: CloudSyncPayload) => void;
  savedOrganizations: Organization[];
  initialMode?: 'login' | 'register';
  onBack?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  onLogin,
  onRegister,
  savedOrganizations,
  initialMode = 'login',
  onBack,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const publicBookingBase = `${getPublicAppOrigin().replace(/^https?:\/\//, '')}/agendar/`;

  // Login Form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);

  // Register Form
  const [businessType, setBusinessType] = useState<BusinessType>('barbershop');
  const [salonName, setSalonName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const term = getBusinessTerminology(businessType);


  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSalonName(val);
    if (!slugManuallyEdited) {
      setSlug(generateSlug(val));
    }
  };

  // LOGIN: autenticação validada no servidor. Sem cadastro ou sem senha correta, não entra.
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const emailTrimmed = loginEmail.trim().toLowerCase();
    const passTrimmed = loginPassword.trim();

    if (!emailTrimmed) {
      setLoginError('Informe o e-mail de acesso.');
      return;
    }
    if (!passTrimmed) {
      setLoginError('Informe sua senha de acesso.');
      return;
    }

    setIsLoadingCloud(true);
    try {
      const { data } = await loginBarbershop(emailTrimmed, passTrimmed);
      if (!data.org) throw new Error('Cadastro não encontrado.');

      localStorage.setItem('agendai_current_org', JSON.stringify(data.org));
      localStorage.setItem('agendai_all_orgs', JSON.stringify(data.savedOrgs || [data.org]));
      localStorage.setItem('agendai_services', JSON.stringify(data.services || []));
      localStorage.setItem('agendai_barbers', JSON.stringify(data.barbers || []));
      localStorage.setItem('agendai_appointments', JSON.stringify(data.appointments || []));
      localStorage.setItem('agendai_clients', JSON.stringify(data.clients || []));
      localStorage.setItem('agendai_session_active', 'true');
      if (data.current_user) localStorage.setItem('agendai_current_user', JSON.stringify(data.current_user));

      onLogin(data);
    } catch (error: any) {
      // Migração segura de cadastro antigo salvo neste aparelho: só migra se a senha antiga existir e for exatamente igual.
      const currentLocal = (() => {
        try {
          return JSON.parse(localStorage.getItem('agendai_current_org') || 'null') as Organization | null;
        } catch {
          return null;
        }
      })();
      const legacyOrg = savedOrganizations.find(org => org.email?.toLowerCase() === emailTrimmed)
        || (currentLocal?.email?.toLowerCase() === emailTrimmed ? currentLocal : null);

      if (error?.message === 'Cadastro não encontrado.' && legacyOrg?.password && legacyOrg.password === passTrimmed) {
        try {
          const cleanLegacyOrg: Organization = { ...legacyOrg };
          delete cleanLegacyOrg.password;
          const legacyPayload = {
            org: cleanLegacyOrg,
            savedOrgs: [cleanLegacyOrg],
            services: JSON.parse(localStorage.getItem('agendai_services') || '[]'),
            barbers: JSON.parse(localStorage.getItem('agendai_barbers') || '[]'),
            appointments: JSON.parse(localStorage.getItem('agendai_appointments') || '[]'),
            clients: JSON.parse(localStorage.getItem('agendai_clients') || '[]'),
          };
          const { data } = await registerBarbershop(legacyPayload, passTrimmed);
          if (data.org) {
            localStorage.setItem('agendai_current_org', JSON.stringify(data.org));
            localStorage.setItem('agendai_all_orgs', JSON.stringify(data.savedOrgs || [data.org]));
            localStorage.setItem('agendai_session_active', 'true');
            onLogin(data);
            return;
          }
        } catch (migrationError: any) {
          setLoginError(migrationError?.message || 'Não foi possível migrar o cadastro antigo.');
          return;
        }
      }

      localStorage.removeItem('agendai_session_active');
      localStorage.removeItem('agendai_current_org');
      setLoginError(error?.message || 'E-mail ou senha incorretos.');
    } finally {
      setIsLoadingCloud(false);
    }
  };

  // CADASTRO: conta criada no servidor, com verificação de e-mail/slug duplicado e senha protegida.
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError('');

    const emailTrimmed = email.trim().toLowerCase();
    const passTrimmed = password.trim();

    if (!salonName.trim() || !ownerName.trim() || !phone.trim() || !emailTrimmed || !passTrimmed) {
      setRegisterError('Preencha todos os campos obrigatórios.');
      return;
    }
    if (passTrimmed.length < 6) {
      setRegisterError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setRegisterError('As senhas digitadas não coincidem.');
      return;
    }

    const newOrg: Organization = {
      id: 'org-' + Date.now(),
      name: salonName.trim(),
      business_type: businessType,
      owner_name: ownerName.trim(),
      email: emailTrimmed,
      slug: slug.trim().toLowerCase() || generateSlug(salonName),
      phone: phone.trim(),
      plan: 'free',
      account_status: 'active',
      primary_color: '#FFB020',
      theme_palette: 'linen-navy-amber',
      loyalty_reward_description: term.loyaltyExample,
      open_hour: '08:00',
      close_hour: '20:00',
      break_enabled: false,
      break_start: '12:00',
      break_end: '14:00',
      closed_periods: [],
      tv_enabled: false,
      tv_paid_enabled: false,
      whatsapp_paid_enabled: false,
      tv_media_type: 'institutional',
      tv_visual_mode: 'brand_products_queue',
      tv_animations: true,
      tv_show_client_names: false,
      tv_show_prices: false,
      tv_sound_enabled: true,
      tv_sound_volume: 70,
      tv_sound_style: 'bell',
      tv_notice: 'Obrigado pela preferência. Aguarde seu atendimento e fique à vontade!',
    };

    const initialServicesWithOrg = businessType === 'salon'
      ? buildSalonInitialServices(newOrg.id)
      : INITIAL_SERVICES.map(s => ({ ...s, org_id: newOrg.id }));
    const initialBarbersWithOrg = [{
      id: 'b-' + Date.now(),
      org_id: newOrg.id,
      full_name: ownerName.trim(),
      role: term.defaultRole,
      commission_rate: 0,
      solo_owner: true,
      phone: phone.trim(),
      active: true,
    }];
    const payload = {
      org: newOrg,
      savedOrgs: [newOrg],
      services: initialServicesWithOrg,
      barbers: initialBarbersWithOrg,
      appointments: [],
      clients: [],
    };

    setIsLoadingCloud(true);
    try {
      const { data } = await registerBarbershop(payload, passTrimmed);
      if (!data.org) throw new Error('Não foi possível concluir o cadastro.');

      localStorage.setItem('agendai_current_org', JSON.stringify(data.org));
      localStorage.setItem('agendai_all_orgs', JSON.stringify(data.savedOrgs || [data.org]));
      localStorage.setItem('agendai_services', JSON.stringify(data.services || []));
      localStorage.setItem('agendai_barbers', JSON.stringify(data.barbers || []));
      localStorage.setItem('agendai_appointments', JSON.stringify(data.appointments || []));
      localStorage.setItem('agendai_clients', JSON.stringify(data.clients || []));
      localStorage.setItem('agendai_session_active', 'true');

      onRegister(data);
    } catch (error: any) {
      localStorage.removeItem('agendai_session_active');
      localStorage.removeItem('agendai_current_org');
      setRegisterError(error?.message || 'Não foi possível criar a conta.');
    } finally {
      setIsLoadingCloud(false);
    }
  };

  return (
    <div className="auth-view w-full max-w-[440px] mx-auto py-4 sm:py-8 px-2 sm:px-0">
      <GlassCard
        material="clear"
        tint={0.84}
        blur={4}
        className="bg-[var(--app-surface-color)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] !rounded-[24px] p-5 sm:p-7 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <BrandLogo variant="full" className="h-7 w-auto" />
          {onBack && (
            <GlassButton
              type="button"
              onClick={onBack}
              material="clear"
              tint={0.7}
              size="sm"
              className="!h-auto !min-h-[36px] !gap-1.5 !rounded-[10px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-surface-dark)] !px-3 !text-xs !font-medium text-[var(--app-text-muted)] transition-colors hover:text-[var(--app-text-primary)]"
              aria-label="Voltar para a apresentação do AgendAI"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Voltar</span>
            </GlassButton>
          )}
        </div>

        <div className="space-y-1">
          <h1 className="text-[22px] leading-tight font-bold tracking-[-0.025em] text-[var(--app-text-primary)]">
            {mode === 'login' ? 'Entrar no AgendAI' : 'Criar conta'}
          </h1>
          <p className="text-[13px] leading-relaxed text-[var(--app-text-muted)]">
            {mode === 'login'
              ? 'Use o e-mail e a senha do seu estabelecimento.'
              : `Grátis para 1 ${term.professionalSingularLower}, sem prazo de teste. Equipe por ${TEAM_PLAN_PRICE_LABEL}.`}
          </p>
        </div>

        <div
          className="grid grid-cols-2 gap-1 rounded-[14px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-surface-dark)] p-1"
          role="tablist"
          aria-label="Alternar entre entrar e criar conta"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => { setMode('login'); setRegisterError(''); }}
            className={`min-h-[38px] rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center ${
              mode === 'login'
                ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)]'
                : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => { setMode('register'); setLoginError(''); }}
            className={`min-h-[38px] rounded-[10px] text-xs font-semibold transition-colors flex items-center justify-center ${
              mode === 'register'
                ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)]'
                : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            Criar conta
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-field-1" className="block text-xs font-medium text-[var(--app-text-primary)]">
                E-mail
              </label>
              <input
                id="auth-field-1"
                type="email"
                required
                name="email"
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="seu-email@exemplo.com"
                className="w-full h-11 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] px-3.5 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-field-2" className="text-xs font-medium text-[var(--app-text-primary)]">
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotHelp((prev) => !prev)}
                  className="text-xs font-medium text-[var(--brand-accent-text)] hover:underline underline-offset-4"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <input
                  id="auth-field-2"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  name="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="w-full h-11 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] pl-3.5 pr-11 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showLoginPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] transition-colors"
                >
                  <span className="relative w-4 h-4 flex items-center justify-center">
                    <Eye
                      className={`w-4 h-4 absolute transition-[opacity,filter] duration-200 motion-reduce:transition-none ${
                        showLoginPassword ? 'opacity-0 blur-[4px]' : 'opacity-100 blur-0'
                      }`}
                      strokeWidth={1.75}
                    />
                    <EyeOff
                      className={`w-4 h-4 absolute transition-[opacity,filter] duration-200 motion-reduce:transition-none ${
                        showLoginPassword ? 'opacity-100 blur-0' : 'opacity-0 blur-[4px]'
                      }`}
                      strokeWidth={1.75}
                    />
                  </span>
                </button>
              </div>
              {showForgotHelp && (
                <div className="mt-2 rounded-[10px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-support-soft)] px-3 py-2.5 text-xs text-[var(--app-text-muted)] leading-relaxed">
                  Para redefinir sua senha, entre em contato com o suporte do AgendAI informando o e-mail cadastrado.
                </div>
              )}
            </div>

            {loginError && (
              <div role="alert" className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-[12px] text-rose-400 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" strokeWidth={2} />
                <span>{loginError}</span>
              </div>
            )}

            <GlassButton
              type="submit"
              disabled={isLoadingCloud}
              material="tinted"
              size="md"
              className="w-full !h-11 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] !font-bold !rounded-[12px] !text-sm !gap-2"
            >
              {isLoadingCloud ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.25} />
                  <span>Entrando...</span>
                </>
              ) : (
                <span>Entrar</span>
              )}
            </GlassButton>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--app-text-primary)]">Tipo de estabelecimento</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de estabelecimento">
                {BUSINESS_TYPE_OPTIONS.map((option) => {
                  const selected = businessType === option.id;
                  const Icon = option.id === 'salon' ? Sparkles : Scissors;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setBusinessType(option.id)}
                      className={`text-left rounded-[14px] border p-3 transition-colors ${
                        selected
                          ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)]'
                          : 'border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-surface-dark)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--app-text-primary)]">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-[var(--brand-accent-text)]' : 'text-[var(--app-text-muted)]'}`}
                          strokeWidth={2}
                        />
                        {option.label}
                      </span>
                      <span className="mt-1 block text-[11px] leading-snug text-[var(--app-text-muted)]">{option.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-field-3" className="block text-xs font-medium text-[var(--app-text-primary)]">
                Nome {term.prepositionDaDo}
              </label>
              <input
                id="auth-field-3"
                type="text"
                required
                name="organization"
                autoComplete="organization"
                value={salonName}
                onChange={handleNameChange}
                placeholder={businessType === 'salon' ? 'Ex: Studio Bela Forma' : 'Ex: Barbearia Dom Pedro'}
                className="w-full h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] px-3.5 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="auth-field-4" className="block text-xs font-medium text-[var(--app-text-primary)]">
                  Seu nome
                </label>
                <input
                  id="auth-field-4"
                  type="text"
                  required
                  name="name"
                  autoComplete="name"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Ex: Felipe Mateus"
                  className="w-full h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] px-3.5 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="auth-field-5" className="block text-xs font-medium text-[var(--app-text-primary)]">
                  WhatsApp
                </label>
                <input
                  id="auth-field-5"
                  type="tel"
                  inputMode="tel"
                  maxLength={15}
                  required
                  name="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneBR(e.target.value))}
                  placeholder="(84) 99999-0000"
                  className="w-full h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] px-3.5 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-field-6" className="block text-xs font-medium text-[var(--app-text-primary)]">
                E-mail de acesso
              </label>
              <input
                id="auth-field-6"
                type="email"
                required
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] px-3.5 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="auth-field-7" className="block text-xs font-medium text-[var(--app-text-primary)]">
                  Senha
                </label>
                <div className="relative">
                  <input
                    id="auth-field-7"
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    name="new-password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mín. 6 caracteres"
                    className="w-full h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] pl-3.5 pr-10 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showRegPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] transition-colors"
                  >
                    <span className="relative w-3.5 h-3.5 flex items-center justify-center">
                      <Eye
                        className={`w-3.5 h-3.5 absolute transition-[opacity,filter] duration-200 motion-reduce:transition-none ${
                          showRegPassword ? 'opacity-0 blur-[4px]' : 'opacity-100 blur-0'
                        }`}
                        strokeWidth={1.75}
                      />
                      <EyeOff
                        className={`w-3.5 h-3.5 absolute transition-[opacity,filter] duration-200 motion-reduce:transition-none ${
                          showRegPassword ? 'opacity-100 blur-0' : 'opacity-0 blur-[4px]'
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="auth-field-8" className="block text-xs font-medium text-[var(--app-text-primary)]">
                  Confirmar senha
                </label>
                <div className="relative">
                  <input
                    id="auth-field-8"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    name="confirm-password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] pl-3.5 pr-10 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]/70 focus:border-[var(--brand-color)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] transition-colors"
                  >
                    <span className="relative w-3.5 h-3.5 flex items-center justify-center">
                      <Eye
                        className={`w-3.5 h-3.5 absolute transition-[opacity,filter] duration-200 motion-reduce:transition-none ${
                          showConfirmPassword ? 'opacity-0 blur-[4px]' : 'opacity-100 blur-0'
                        }`}
                        strokeWidth={1.75}
                      />
                      <EyeOff
                        className={`w-3.5 h-3.5 absolute transition-[opacity,filter] duration-200 motion-reduce:transition-none ${
                          showConfirmPassword ? 'opacity-100 blur-0' : 'opacity-0 blur-[4px]'
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-slug-input" className="block text-xs font-medium text-[var(--app-text-primary)]">
                Link de agendamento
              </label>
              <div className="flex items-center h-10 bg-[var(--app-surface-dark)] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] rounded-[12px] px-3 text-xs text-[var(--app-text-muted)] focus-within:border-[var(--brand-color)]">
                <span className="shrink-0 whitespace-nowrap text-[11px]">{publicBookingBase}</span>
                <input
                  id="auth-slug-input"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                    setSlug(cleaned);
                    setSlugManuallyEdited(cleaned.length > 0);
                  }}
                  className="min-w-0 w-full bg-transparent border-0 text-[var(--brand-accent-text)] font-semibold py-2 text-xs focus:outline-none"
                />
              </div>
            </div>

            {registerError && (
              <div role="alert" className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-[12px] text-rose-400 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" strokeWidth={2} />
                <span>{registerError}</span>
              </div>
            )}

            <GlassButton
              type="submit"
              disabled={isLoadingCloud}
              material="tinted"
              size="md"
              className="w-full !h-11 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] !font-bold !rounded-[12px] !text-sm mt-1 !gap-2"
            >
              {isLoadingCloud ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.25} />
                  <span>Criando conta...</span>
                </>
              ) : (
                <span>Criar conta e entrar</span>
              )}
            </GlassButton>
          </form>
        )}
      </GlassCard>
    </div>
  );
};
