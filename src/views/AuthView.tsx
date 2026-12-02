import React, { useState } from 'react';
import { ArrowLeft, Building2, LogIn, UserPlus, Lock, Mail, Phone, User, Loader2, AlertCircle, Sparkles, Eye, EyeOff, Scissors } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { AgencyCredit } from '../components/common/AgencyCredit';
import { BusinessType, Organization } from '../types';
import { INITIAL_SERVICES } from '../data/mockData';
import { CloudSyncPayload, loginBarbershop, registerBarbershop } from '../services/cloudSync';
import { getPublicAppOrigin } from '../config/urls';
import { TEAM_PLAN_PRICE_LABEL } from '../utils/tenantPlan';
import { formatPhoneBR } from '../utils/whatsapp';
import { BUSINESS_TYPE_OPTIONS, buildSalonInitialServices, getBusinessTerminology } from '../utils/businessType';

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
    <div className="auth-view w-full max-w-md mx-auto py-4 sm:py-10 animate-fadeIn px-2 sm:px-0">
      <div className="relative bg-[var(--app-surface-color)] border border-[var(--app-border-color)] rounded-[24px] p-5 sm:p-8 space-y-5 sm:space-y-6">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] text-[var(--app-text-muted)] transition hover:text-[var(--app-text-primary)] sm:left-5 sm:top-5 min-w-[44px] min-h-[44px]"
            aria-label="Voltar para a apresentação do AgendAI"
            title="Voltar"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>
        )}
        <div className="text-center space-y-2">
          <div className="auth-brand-logo w-20 h-20 bg-white rounded-full overflow-hidden flex items-center justify-center mx-auto border border-[var(--app-border-color)] p-2" aria-label="AgendAI">
            <BrandLogo variant="mark" className="w-full h-full" />
          </div>
          <h1 className="pt-1 text-xl font-bold text-[var(--app-text-primary)]">{mode === 'login' ? 'Acesse seu painel' : 'Crie sua conta'}</h1>
          <p className="text-sm text-[var(--app-text-muted)]">{mode === 'login' ? 'Entre para organizar sua operação.' : `Comece grátis com 1 ${term.professionalSingularLower}.`}</p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-[14px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-surface-dark)] p-1" role="tablist" aria-label="Alternar entre entrar e criar conta">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => { setMode('login'); setRegisterError(''); }}
            className={`min-h-[40px] rounded-[10px] text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mode === 'login'
                ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)] shadow-sm'
                : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" strokeWidth={2.25} />
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => { setMode('register'); setLoginError(''); }}
            className={`min-h-[40px] rounded-[10px] text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mode === 'register'
                ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)] shadow-sm'
                : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={2.25} />
            Criar conta
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4 animate-fadeIn">
            <div>
              <label htmlFor="auth-field-1" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> E-mail Cadastrado *
              </label>
              <input id="auth-field-1"
                type="email"
                required
                name="email"
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="seu-email@exemplo.com"
                className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] px-4 py-3 text-sm text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="auth-field-2" className="text-xs font-semibold text-[var(--app-text-primary)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> Senha *
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotHelp((prev) => !prev)}
                  className="text-[11px] font-semibold text-[var(--brand-accent-text)] hover:underline"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <input id="auth-field-2"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  name="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] pl-4 pr-11 py-3 text-sm text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showLoginPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] transition-colors"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" strokeWidth={2} /> : <Eye className="w-4 h-4" strokeWidth={2} />}
                </button>
              </div>
              {showForgotHelp && (
                <div className="mt-2 rounded-[10px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-support-soft)] px-3 py-2.5 text-[11px] text-[var(--app-text-secondary)] leading-relaxed animate-fadeIn">
                  Para redefinir sua senha com segurança, solicite a atualização junto ao suporte/administrador do AgendAI informando o e-mail cadastrado.
                </div>
              )}
            </div>

            {loginError && (
              <div role="alert" className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-[12px] text-rose-400 text-xs flex items-start gap-2 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoadingCloud}
              className="w-full py-3.5 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] font-bold rounded-[12px] text-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
            >
              {isLoadingCloud ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verificando Credenciais...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" strokeWidth={2.5} />
                  <span>Entrar no Painel</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                window.location.href = '/?demo=1';
              }}
              className="w-full py-3 bg-[var(--app-support-soft)] hover:brightness-95 text-[var(--app-text-primary)] border border-[var(--app-border-color)] font-bold rounded-[12px] text-xs transition-all flex items-center justify-center gap-2"
              title="Acessa o painel completo já logado com dados de teste"
            >
              <Sparkles className="w-4 h-4 text-[var(--brand-accent-text)]" strokeWidth={2.25} />
              <span>Acessar Modo Teste / Demonstração (Já Logado)</span>
            </button>
            <div className="border-t border-[var(--app-border-color)] pt-4 text-center">
              <p className="text-sm text-[var(--app-text-muted)]">Ainda não tem conta?</p>
              <button
                type="button"
                onClick={() => setMode('register')}
                className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] px-4 text-sm font-bold text-[var(--brand-accent-text)] transition hover:bg-[var(--brand-accent-soft)]"
              >
                <UserPlus className="h-4 w-4" strokeWidth={2.5} /> Criar conta grátis
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5 animate-fadeIn">
            <div>
              <span className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1.5">Tipo de estabelecimento *</span>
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
                      className={`text-left rounded-[14px] border p-3 transition-all ${
                        selected
                          ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)]'
                          : 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--app-text-primary)]">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-[var(--brand-accent-text)]' : 'text-[var(--app-text-muted)]'}`} strokeWidth={2.25} />
                        {option.label}
                      </span>
                      <span className="mt-1 block text-[10px] leading-snug text-[var(--app-text-muted)]">{option.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-support-soft)] p-3 text-xs leading-relaxed text-[var(--app-text-primary)]">
              Grátis para 1 {term.professionalSingularLower}, sem prazo de teste. Com 2 ou mais {term.professionalPluralLower}, plano Equipe por {TEAM_PLAN_PRICE_LABEL} para toda a equipe.
            </p>
            <div>
              <label htmlFor="auth-field-3" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> Nome {term.prepositionDaDo} *
              </label>
              <input id="auth-field-3"
                type="text"
                required
                name="organization"
                autoComplete="organization"
                value={salonName}
                onChange={handleNameChange}
                placeholder={businessType === 'salon' ? 'Ex: Studio Bela Forma' : 'Ex: Barbearia Dom Pedro'}
                className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] px-3.5 py-2.5 text-sm text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-field-4" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> Seu Nome (Administrador) *
              </label>
              <input id="auth-field-4"
                type="text"
                required
                name="name"
                autoComplete="name"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Ex: Felipe Mateus"
                className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] px-3.5 py-2.5 text-sm text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-field-5" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> WhatsApp {term.prepositionDaDo} *
              </label>
              <input id="auth-field-5"
                type="tel"
                inputMode="tel"
                maxLength={15}
                required
                name="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(formatPhoneBR(e.target.value))}
                placeholder="(84) 99999-0000"
                className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] px-3.5 py-2.5 text-sm text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-field-6" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> E-mail de Acesso *
              </label>
              <input id="auth-field-6"
                type="email"
                required
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] px-3.5 py-2.5 text-sm text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="auth-field-7" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> Senha *
                </label>
                <div className="relative">
                  <input id="auth-field-7"
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    name="new-password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] pl-3.5 pr-10 py-2.5 text-xs text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showRegPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] transition-colors"
                  >
                    {showRegPassword ? <EyeOff className="w-3.5 h-3.5" strokeWidth={2} /> : <Eye className="w-3.5 h-3.5" strokeWidth={2} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="auth-field-8" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-[var(--app-text-muted)]" strokeWidth={2} /> Confirmar *
                </label>
                <div className="relative">
                  <input id="auth-field-8"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    name="confirm-password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] pl-3.5 pr-10 py-2.5 text-xs text-[var(--app-text-primary)] focus:border-[var(--brand-color)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" strokeWidth={2} /> : <Eye className="w-3.5 h-3.5" strokeWidth={2} />}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="auth-slug-input" className="block text-xs font-semibold text-[var(--app-text-primary)] mb-1">
                Link Exclusivo (Slug)
              </label>
              <div className="flex items-center bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] rounded-[12px] px-3 text-xs text-[var(--app-text-muted)]">
                <span className="shrink-0 whitespace-nowrap text-[10px] sm:text-xs">{publicBookingBase}</span>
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
                  className="min-w-0 w-full bg-transparent border-0 text-[var(--brand-accent-text)] font-bold py-2.5 text-xs focus:outline-none font-mono"
                />
              </div>
            </div>

            {registerError && (
              <div role="alert" className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-[12px] text-rose-400 text-xs flex items-start gap-2 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{registerError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoadingCloud}
              className="w-full py-3.5 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] font-bold rounded-[12px] text-sm transition-all mt-2 active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoadingCloud ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Cadastrando na Nuvem...</span>
                </>
              ) : (
                <span>Criar Conta e Entrar</span>
              )}
            </button>
            <div className="border-t border-[var(--app-border-color)] pt-4 text-center">
              <p className="text-sm text-[var(--app-text-muted)]">Já possui uma conta?</p>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] px-4 text-sm font-bold text-[var(--brand-accent-text)] transition hover:bg-[var(--brand-accent-soft)]"
              >
                <LogIn className="h-4 w-4" strokeWidth={2.5} /> Entrar no painel
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 rounded-[12px] bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] px-4 py-4">
          <AgencyCredit centered />
        </div>
      </div>
    </div>
  );
};
