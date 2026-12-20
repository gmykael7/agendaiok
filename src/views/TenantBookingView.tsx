import React, { useCallback, useEffect, useState, useMemo, useRef, lazy, Suspense } from 'react';
import { 
  CheckCircle, Clock, Calendar, 
  MapPin, Phone, MessageSquare, ArrowLeft, User, 
  Sparkles, Check, ChevronLeft, ChevronRight, AlertCircle, Share2, Plus, CheckSquare, Square, Lock, ShoppingBag, ShoppingCart, Minus, PackageCheck, Image as ImageIcon,
  Zap, Gift, Award, UserCheck, Smartphone, MapPinned, Globe2, Instagram, Facebook, AtSign, Youtube, LogOut, X
} from 'lucide-react';
import { Organization, Service, Barber, Appointment, Product, WaitlistEntry, RecurringSchedule } from '../types';
import { LoyaltyCardWidget } from '../components/loyalty/LoyaltyCardWidget';
import { pushAppointmentToCloud, pushProductOrderToCloud } from '../services/cloudSync';
import { BarberAvatar } from '../components/common/BarberAvatar';
import { BrandLogo } from '../components/common/BrandLogo';
import { ActionButton } from '../components/common/ActionButton';
import { AgencyCredit } from '../components/common/AgencyCredit';
import { PublicShowcase } from '../components/common/PublicShowcase';
import { PageSeo } from '../components/common/PageSeo';
const PublicWaitlistModal = lazy(() => import('../components/waitlist/PublicWaitlistModal').then(m => ({ default: m.PublicWaitlistModal })));
import { TurnstileWidget, type TurnstileWidgetHandle } from '../components/common/TurnstileWidget';
import { generateBusinessSlots, getBusinessClosureAtTime, getBusinessClosuresForDate, isBookableBusinessDateTime, isBookableBusinessTime, isBusinessClosedAllDay, overlapsBusinessClosure, timeToMinutes } from '../utils/scheduling';
import { getPublicBookingDateStatus, isPublicTimeSlotOccupied } from '../utils/publicBookingAvailability';
import { buildWhatsAppUrl, formatPhoneBR } from '../utils/whatsapp';
import { filterServiceCatalog } from '../utils/serviceCatalog';
import { buildGoogleCalendarUrl, downloadIcsFile } from '../utils/calendarLinks';
import { localDateKey } from '../utils/localDate';
import { getAppointmentAgendaUrl } from '../config/urls';
import { gsap, MOTION_ALLOWED_QUERY, useGSAP } from '../utils/motion';
import type { AppThemeMode } from '../config/theme';
import { RecurringClientScheduleWidget } from '../components/public/RecurringClientScheduleWidget';
import { getBusinessTerminology } from '../utils/businessType';
import { BackToTopButton } from '../components/common/BackToTopButton';
import { GlassButton, GlassCard } from '../components/liquid-glass';
import { scrollPageToTop, shouldIgnoreHeaderScrollTap } from '../utils/scrollTop';

interface TenantBookingViewProps {
  org: Organization;
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  recurringSchedules?: RecurringSchedule[];
  products?: Product[];
  onProductsChanged?: (products: Product[]) => void;
  onAddAppointment: (newApp: Omit<Appointment, 'id'> & { id?: string }) => Appointment | void;
  onRefreshAppointments?: () => Promise<void> | void;
  onAddWaitlist?: (entry: WaitlistEntry) => void;
  onBackToAdmin?: () => void;
  isStandalone?: boolean;
  appThemeMode?: AppThemeMode;
  onThemeModeChange?: (mode: AppThemeMode) => void;
}

// Verifica se um slot de horário está ocupado por agendamento existente ou cliente fixo
export const isTimeSlotOccupied = (
  slotTime: string,
  candidateDurationMinutes: number,
  barberId: string,
  dateStr: string,
  allAppointments: Appointment[],
  excludeAppointmentId?: string,
  recurringSchedules?: RecurringSchedule[],
  services?: Service[]
): boolean => isPublicTimeSlotOccupied(slotTime, candidateDurationMinutes, barberId, dateStr, allAppointments, excludeAppointmentId, recurringSchedules, services);


const getLocalDateStr = (now = new Date(), timeZone?: string): string =>
  localDateKey(now, timeZone);

const getLocalTimeStr = (now = new Date()): string =>
  now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false });

const closureLabel = (period: { all_day?: boolean; start?: string; end?: string; reason?: string }): string => {
  const reason = period.reason || 'Fechado excepcionalmente';
  if (period.all_day) return reason;
  return `${reason} • ${period.start || '--:--'} às ${period.end || '--:--'}`;
};

const addDaysToDate = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setHours(12, 0, 0, 0);
  next.setDate(next.getDate() + days);
  return next;
};

const toLocalDateKey = (date: Date): string => localDateKey(date);

const CLIENT_PROFILE_STORAGE_KEY = 'agendai_client_profile';
const CLIENT_PHONE_STORAGE_KEY = 'agendai_client_phone';
const CLIENT_NAME_STORAGE_KEY = 'agendai_client_name';
const clientStorageKey = (key: string): string => {
  if (typeof window === 'undefined') return key;
  const scope = window.location.pathname.replace(/[^a-z0-9]+/gi, '_').toLowerCase() || 'public';
  return `${key}_${scope}`;
};

const getSavedClientProfile = (): { name: string; phone: string } => {
  if (typeof window === 'undefined') return { name: '', phone: '' };
  try {
    const raw = localStorage.getItem(clientStorageKey(CLIENT_PROFILE_STORAGE_KEY));
    if (raw) {
      const parsed = JSON.parse(raw);
      const name = typeof parsed?.name === 'string' ? parsed.name.trim() : '';
      const phone = typeof parsed?.phone === 'string' ? parsed.phone.trim() : '';
      if (name || phone) return { name, phone };
    }
    const phone = localStorage.getItem(clientStorageKey(CLIENT_PHONE_STORAGE_KEY)) || '';
    const name = localStorage.getItem(clientStorageKey(CLIENT_NAME_STORAGE_KEY)) || '';
    if (phone || name) {
      return { name: name.trim(), phone: phone.trim() };
    }
  } catch {}
  return { name: '', phone: '' };
};

const saveClientProfile = (name: string, phone: string): void => {
  if (typeof window === 'undefined') return;
  try {
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanDigits = cleanPhone.replace(/\D/g, '');
    if (cleanName || cleanPhone) {
      localStorage.setItem(clientStorageKey(CLIENT_PROFILE_STORAGE_KEY), JSON.stringify({ name: cleanName, phone: cleanPhone }));
      if (cleanDigits) localStorage.setItem(clientStorageKey(CLIENT_PHONE_STORAGE_KEY), cleanDigits);
      if (cleanName) localStorage.setItem(clientStorageKey(CLIENT_NAME_STORAGE_KEY), cleanName);
    }
  } catch {}
};

const clearClientProfile = (): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(clientStorageKey(CLIENT_PROFILE_STORAGE_KEY));
    localStorage.removeItem(clientStorageKey(CLIENT_PHONE_STORAGE_KEY));
    localStorage.removeItem(clientStorageKey(CLIENT_NAME_STORAGE_KEY));
  } catch {}
};

// Fluxo progressivo natural: O quê -> Com quem -> Quando (dia & hora) -> Quem é você & confirmar.
const DEFAULT_BOOKING_STEP_LABELS = ['Serviço', 'Barbeiro', 'Data', 'Horário', 'Confirmar'];
const BOOKING_STEP_HINTS = [
  'O que você gostaria de fazer hoje?',
  'Quem vai cuidar do seu visual?',
  'Qual dia fica melhor para você?',
  'Escolha o horário que combina com sua rotina.',
  'Confira os detalhes e informe seus dados para confirmar.',
];

const BookingProgressStepper: React.FC<{
  currentStep: number;
  maxReachableStep: number;
  onSelectStep: (step: 1 | 2 | 3 | 4 | 5) => void;
  onTopTap?: () => void;
  stepLabels?: string[];
}> = ({ currentStep, maxReachableStep, onSelectStep, onTopTap, stepLabels = DEFAULT_BOOKING_STEP_LABELS }) => {
  return (
    <GlassCard
      material="clear"
      tint={0.74}
      blur={6}
      onClick={(event) => {
        if (!shouldIgnoreHeaderScrollTap(event.target, event.currentTarget)) {
          onTopTap?.();
        }
      }}
      className="booking-progress-stepper sticky top-2 z-20 mb-1 select-none !rounded-[16px] border border-[rgb(255_255_255_/_0.12)] bg-[#121B2E]/95 px-3 py-2.5 backdrop-blur-md shadow-sm"
      role="group"
      aria-label={`Etapa ${currentStep} de ${stepLabels.length}: ${stepLabels[currentStep - 1]}`}
    >
      <div className="flex w-full items-center justify-center">
        {stepLabels.map((label, idx) => {
          const stepNumber = (idx + 1) as 1 | 2 | 3 | 4 | 5;
          const isCompleted = stepNumber < currentStep;
          const isActive = stepNumber === currentStep;
          const isReachable = stepNumber <= maxReachableStep;
          const isLast = idx === stepLabels.length - 1;

          return (
            <React.Fragment key={label}>
              <button
                type="button"
                disabled={!isReachable}
                onClick={() => isReachable && onSelectStep(stepNumber)}
                className={`flex flex-col items-center gap-1 shrink-0 focus:outline-none ${isReachable ? 'cursor-pointer' : 'cursor-default opacity-70'}`}
                aria-current={isActive ? 'step' : undefined}
              >
                <span
                  className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] font-bold border transition-all duration-300 ${
                    isCompleted
                      ? 'bg-[var(--brand-color)] border-[var(--brand-color)] text-[var(--brand-contrast-color)]'
                      : isActive
                        ? 'bg-[var(--brand-accent-soft)] border-[var(--brand-color)] text-[var(--app-text-primary)] scale-110 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]'
                        : 'bg-[#0B1120] border-slate-700 text-slate-400'
                  }`}
                >
                  {isCompleted ? (
                    <Check key="check" className="w-3.5 h-3.5 stroke-[3] animate-popIn" />
                  ) : (
                    <span>{stepNumber}</span>
                  )}
                </span>
                <span className={`hidden sm:block text-[9px] font-semibold tracking-wide uppercase transition-colors duration-300 ${
                  isActive ? 'text-[var(--brand-accent-text)]' : isCompleted ? 'text-slate-300' : 'text-slate-500'
                }`}>
                  {label}
                </span>
              </button>

              {!isLast && (
                <div className="flex-1 h-[2px] min-w-2 bg-slate-800 mx-1 sm:mx-1.5 rounded-full overflow-hidden -mt-4 sm:-mt-4">
                  <div
                    className="h-full bg-[var(--brand-color)] booking-progress-fill rounded-full"
                    style={{ width: stepNumber < currentStep ? '100%' : '0%' }}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </GlassCard>
  );
};

export const TenantBookingView: React.FC<TenantBookingViewProps> = ({
  org,
  services,
  barbers,
  appointments,
  recurringSchedules = [],
  products = [],
  onProductsChanged,
  onAddAppointment,
  onRefreshAppointments,
  onAddWaitlist,
  onBackToAdmin,
  isStandalone = false,
  appThemeMode = 'dark',
  onThemeModeChange,
}) => {
  const term = getBusinessTerminology(org);
  const bookingStepLabels = useMemo(
    () => ['Serviço', term.professionalSingular, 'Data', 'Horário', 'Confirmar'],
    [term.professionalSingular],
  );
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [serviceQuery, setServiceQuery] = useState('');
  const [serviceCategory, setServiceCategory] = useState('');
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward');
  const goToStep = (next: 1 | 2 | 3 | 4 | 5) => {
    setStepDirection(next >= step ? 'forward' : 'backward');
    setStep(next);
    const panelClassByStep: Record<number, string> = {
      1: 'booking-panel-services',
      2: 'booking-panel-barber',
      3: 'booking-panel-date',
      4: 'booking-panel-time',
      5: 'booking-panel-confirm',
    };
    const targetPanelClass = panelClassByStep[next];
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const panel = bookingRootRef.current?.querySelector<HTMLElement>(`[data-booking-panel].${targetPanelClass}`);
        if (!panel) return;
        const stepper = bookingRootRef.current?.querySelector<HTMLElement>('.booking-progress-stepper');
        const stepperHeight = stepper ? Math.ceil(stepper.getBoundingClientRect().height) : 56;
        const offset = 8 + stepperHeight + 16;
        panel.style.scrollMarginTop = `${offset}px`;
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr(new Date(), org.timezone));
  const [selectedServices, setSelectedServices] = useState<Service[]>([]);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const savedProfile = useMemo(() => getSavedClientProfile(), []);
  const [clientName, setClientName] = useState(() => savedProfile.name);
  const [clientPhone, setClientPhone] = useState(() => savedProfile.phone ? formatPhoneBR(savedProfile.phone) : '');
  const [isClientIdentified, setIsClientIdentified] = useState(() => Boolean(savedProfile.phone && savedProfile.phone.replace(/\D/g, '').length >= 10));
  const [phoneInput, setPhoneInput] = useState(() => savedProfile.phone ? formatPhoneBR(savedProfile.phone) : '');
  const [nameInput, setNameInput] = useState(() => savedProfile.name);
  const [isIdentifyingClient, setIsIdentifyingClient] = useState(false);
  const [askNameForNewClient, setAskNameForNewClient] = useState(false);
  const [identifyError, setIdentifyError] = useState('');
  const [identifySuccessMsg, setIdentifySuccessMsg] = useState('');
  const [showManualEditClient, setShowManualEditClient] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [lastCreatedAppointment, setLastCreatedAppointment] = useState<Appointment | null>(null);
  const [bookingError, setBookingError] = useState<string>('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [bookingButtonStatus, setBookingButtonStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const [statusClock, setStatusClock] = useState(() => new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1, 12, 0, 0, 0);
  });
  const [publicMode, setPublicMode] = useState<'services' | 'products'>('services');
  const [showClientSchedule, setShowClientSchedule] = useState(false);
  const [productCart, setProductCart] = useState<Record<string, number>>({});
  const [productCustomerName, setProductCustomerName] = useState(() => savedProfile.name);
  const [productCustomerPhone, setProductCustomerPhone] = useState(() => savedProfile.phone ? formatPhoneBR(savedProfile.phone) : '');
  const [productOrderError, setProductOrderError] = useState('');
  const [productOrderSuccess, setProductOrderSuccess] = useState(false);
  const [lastProductWhatsAppUrl, setLastProductWhatsAppUrl] = useState('');
  const [showWaitlistModal, setShowWaitlistModal] = useState(false);
  const [isSubmittingProductOrder, setIsSubmittingProductOrder] = useState(false);
  const [clientLoyalty, setClientLoyalty] = useState<{ loyalty_stamps?: number; loyalty_rewards?: number }>({});
  const [bookingTurnstileToken, setBookingTurnstileToken] = useState('');
  const [productTurnstileToken, setProductTurnstileToken] = useState('');
  const bookingRootRef = useRef<HTMLDivElement | null>(null);
  const bookingTurnstileRef = useRef<TurnstileWidgetHandle | null>(null);
  const productTurnstileRef = useRef<TurnstileWidgetHandle | null>(null);

  const handleBookingTurnstileToken = useCallback((token: string) => {
    setBookingTurnstileToken(token);
    if (token) setBookingError((current) => current.includes('verificação de segurança') ? '' : current);
  }, []);

  const handleProductTurnstileToken = useCallback((token: string) => {
    setProductTurnstileToken(token);
    if (token) setProductOrderError((current) => current.includes('verificação de segurança') ? '' : current);
  }, []);

  // Busca automática do nome e pontos de fidelidade do cliente na nuvem se apenas o telefone estiver salvo
  useEffect(() => {
    if (isClientIdentified && clientPhone) {
      const clean = clientPhone.replace(/\D/g, '');
      if (clean.length >= 10) {
        fetch('/api/public/client-identify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenant_id: org.slug || org.id,
            phone: clean,
          }),
        })
          .then((res) => res.json())
          .then((data: any) => {
            if (data?.success) {
              const resolvedName = data.client_name || clientName;
              if (data.client_name && !clientName) {
                setClientName(data.client_name);
                setProductCustomerName(data.client_name);
              }
              if (resolvedName) saveClientProfile(resolvedName, clean);
              const stamps = data.loyalty_stamps ?? data.client?.loyalty_stamps;
              const rewards = data.loyalty_rewards ?? data.client?.loyalty_rewards;
              if (stamps !== undefined || rewards !== undefined) {
                setClientLoyalty({
                  loyalty_stamps: Number(stamps || 0),
                  loyalty_rewards: Number(rewards || 0),
                });
              }
            }
          })
          .catch(() => {});
      }
    }
  }, [isClientIdentified, clientPhone, clientName, org.slug, org.id]);

  const handlePhoneIdentify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIdentifyError('');
    setIdentifySuccessMsg('');
    const sourcePhone = phoneInput || clientPhone;
    const clean = sourcePhone.replace(/\D/g, '');
    if (clean.length < 10) {
      setIdentifyError('Informe seu WhatsApp com DDD completo (mínimo 10 dígitos).');
      return;
    }

    setIsIdentifyingClient(true);
    try {
      const res = await fetch('/api/public/client-identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: org.slug || org.id,
          phone: clean,
          name: (nameInput || clientName).trim() || undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json() as any;
        if (data.success) {
          const stamps = data.loyalty_stamps ?? data.client?.loyalty_stamps;
          const rewards = data.loyalty_rewards ?? data.client?.loyalty_rewards;
          if (stamps !== undefined || rewards !== undefined) {
            setClientLoyalty({
              loyalty_stamps: Number(stamps || 0),
              loyalty_rewards: Number(rewards || 0),
            });
          }
          const foundName = (data.client_name || nameInput || clientName).trim();
          if (foundName) {
            setClientName(foundName);
            setClientPhone(formatPhoneBR(clean));
            setPhoneInput(formatPhoneBR(clean));
            setNameInput(foundName);
            setProductCustomerName(foundName);
            setProductCustomerPhone(formatPhoneBR(clean));
            saveClientProfile(foundName, clean);
            setIsClientIdentified(true);
            setShowManualEditClient(false);
            setAskNameForNewClient(false);
            setIdentifySuccessMsg(`Dados encontrados! Bem-vindo(a) de volta, ${foundName}.`);
          } else {
            setAskNameForNewClient(true);
            setIdentifySuccessMsg('Primeiro acesso! Informe seu nome abaixo para concluir.');
          }
        } else {
          setAskNameForNewClient(true);
        }
      } else {
        setAskNameForNewClient(true);
      }
    } catch {
      setIdentifyError('Não foi possível consultar agora, mas você pode preencher seu nome manualmente abaixo.');
    } finally {
      setIsIdentifyingClient(false);
    }
  };

  const handleFinishRegistration = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIdentifyError('');
    const clean = (phoneInput || clientPhone).replace(/\D/g, '');
    const cleanName = (nameInput || clientName).trim();
    if (!cleanName) {
      setIdentifyError('Por favor, informe seu nome completo.');
      return;
    }
    if (clean.length < 10) {
      setIdentifyError('Informe seu WhatsApp completo com DDD.');
      return;
    }

    setIsIdentifyingClient(true);
    try {
      await fetch('/api/public/client-identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: org.slug || org.id,
          phone: clean,
          name: cleanName,
        }),
      }).catch(() => {});
    } finally {
      setIsIdentifyingClient(false);
      setClientName(cleanName);
      setClientPhone(formatPhoneBR(clean));
      setProductCustomerName(cleanName);
      setProductCustomerPhone(formatPhoneBR(clean));
      saveClientProfile(cleanName, clean);
      setIsClientIdentified(true);
      setShowManualEditClient(false);
      setAskNameForNewClient(false);
      setIdentifySuccessMsg(`Cadastro salvo! Bem-vindo(a), ${cleanName}!`);
    }
  };

  const handleSwitchClient = () => {
    clearClientProfile();
    setClientName('');
    setClientPhone('');
    setPhoneInput('');
    setNameInput('');
    setClientLoyalty({});
    setIsClientIdentified(false);
    setAskNameForNewClient(false);
    setIdentifyError('');
    setIdentifySuccessMsg('');
    setShowManualEditClient(true);
  };

  const socialLinks = useMemo(() => {
    const raw = (org.social_links || {}) as Record<string, string | undefined>;
    const links: Array<{ key: string; label: string; url: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }> }> = [];

    const rawInsta = raw.instagram || (org as any).instagram;
    const instaUrl = rawInsta ? (rawInsta.startsWith('http') ? rawInsta : `https://instagram.com/${rawInsta.replace(/^@/, '')}`) : undefined;
    if (instaUrl) {
      links.push({ key: 'instagram', label: 'Instagram', url: instaUrl, icon: Instagram });
    }
    if (raw.facebook) {
      links.push({ key: 'facebook', label: 'Facebook', url: raw.facebook, icon: Facebook });
    }
    if (raw.tiktok) {
      links.push({ key: 'tiktok', label: 'TikTok', url: raw.tiktok, icon: AtSign });
    }
    if (raw.youtube) {
      links.push({ key: 'youtube', label: 'YouTube', url: raw.youtube, icon: Youtube });
    }
    if (raw.website) {
      links.push({ key: 'website', label: 'Site', url: raw.website, icon: Globe2 });
    }

    return links;
  }, [org.social_links]);

  const mapsUrl = useMemo(() => {
    const raw = (org.social_links || {}) as Record<string, string | undefined>;
    if (raw.maps) return raw.maps;
    if (org.address) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${org.name} ${org.address} ${org.city || ''}`)}`;
    }
    return '';
  }, [org.social_links, org.name, org.address, org.city]);

  useEffect(() => {
    const timer = window.setInterval(() => setStatusClock(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_ALLOWED_QUERY, () => {
      const shell = bookingRootRef.current?.querySelector('[data-booking-shell]');
      if (!shell) return;
      return gsap.from(shell, {
        autoAlpha: 0,
        y: 18,
        scale: 0.992,
        duration: 0.62,
        ease: 'power3.out',
        clearProps: 'opacity,visibility,transform',
      });
    });
    return () => media.revert();
  }, { scope: bookingRootRef });

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_ALLOWED_QUERY, () => {
      const panel = bookingRootRef.current?.querySelector<HTMLElement>('[data-booking-panel]');
      if (!panel) return;

      const horizontalOffset = publicMode === 'services'
        ? (stepDirection === 'forward' ? 24 : -24)
        : 0;
      const timeline = gsap.timeline();
      timeline.fromTo(panel,
        { autoAlpha: 0, x: horizontalOffset, y: publicMode === 'products' ? 14 : 0 },
        { autoAlpha: 1, x: 0, y: 0, duration: 0.4, ease: 'power3.out', clearProps: 'opacity,visibility,transform' },
      );
      timeline.fromTo(Array.from(panel.children),
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.035, ease: 'power2.out', clearProps: 'opacity,visibility,transform' },
        '-=0.24',
      );
      return timeline;
    });
    return () => media.revert();
  }, {
    scope: bookingRootRef,
    dependencies: [step, stepDirection, publicMode, confirmed, productOrderSuccess],
    revertOnUpdate: true,
  });

  // Calendário público: permite agendamentos futuros por até 90 dias,
  // incluindo o mês seguinte sem transformar a escolha de data em uma lista enorme.
  const bookingWindow = useMemo(() => {
    const today = new Date(statusClock.getFullYear(), statusClock.getMonth(), statusClock.getDate(), 12, 0, 0, 0);
    const maxDate = addDaysToDate(today, 90);
    return {
      today,
      todayKey: toLocalDateKey(today),
      maxDate,
      maxDateKey: toLocalDateKey(maxDate),
      minMonth: new Date(today.getFullYear(), today.getMonth(), 1, 12, 0, 0, 0),
      maxMonth: new Date(maxDate.getFullYear(), maxDate.getMonth(), 1, 12, 0, 0, 0),
    };
  }, [statusClock]);

  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1, 12, 0, 0, 0);
    const lastDay = new Date(year, month + 1, 0, 12, 0, 0, 0);
    const leading = firstDay.getDay();
    const cells: Array<{ dateStr: string; day: number; disabledByRange: boolean } | null> = [];

    for (let i = 0; i < leading; i += 1) cells.push(null);
    for (let day = 1; day <= lastDay.getDate(); day += 1) {
      const date = new Date(year, month, day, 12, 0, 0, 0);
      const dateStr = toLocalDateKey(date);
      cells.push({
        dateStr,
        day,
        disabledByRange: dateStr < bookingWindow.todayKey || dateStr > bookingWindow.maxDateKey,
      });
    }
    return cells;
  }, [visibleMonth, bookingWindow.todayKey, bookingWindow.maxDateKey]);

  const visibleMonthLabel = useMemo(
    () => visibleMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
    [visibleMonth],
  );

  const canGoPreviousMonth = visibleMonth.getTime() > bookingWindow.minMonth.getTime();
  const canGoNextMonth = visibleMonth.getTime() < bookingWindow.maxMonth.getTime();

  const moveCalendarMonth = (direction: -1 | 1) => {
    setVisibleMonth((current) => {
      const candidate = new Date(current.getFullYear(), current.getMonth() + direction, 1, 12, 0, 0, 0);
      if (candidate < bookingWindow.minMonth) return bookingWindow.minMonth;
      if (candidate > bookingWindow.maxMonth) return bookingWindow.maxMonth;
      return candidate;
    });
  };

  // Slots de 30 min respeitando abertura, fechamento e intervalo de descanso.
  const timeSlots = useMemo(() => generateBusinessSlots(org, 30, 30), [
    org.open_hour,
    org.close_hour,
    org.break_enabled,
    org.break_start,
    org.break_end,
  ]);

  // No dia atual, horários que já passaram não devem continuar aparecendo para o cliente.
  // Ex.: às 17:00, 08:00–17:00 desaparecem e o próximo slot futuro permanece disponível.
  const visibleTimeSlots = useMemo(() => {
    if (selectedDate !== bookingWindow.todayKey) return timeSlots;
    const nowMinutes = statusClock.getHours() * 60 + statusClock.getMinutes();
    return timeSlots.filter((time) => timeToMinutes(time) > nowMinutes);
  }, [timeSlots, selectedDate, bookingWindow.todayKey, statusClock]);

  const selectedDateClosures = useMemo(
    () => getBusinessClosuresForDate(org, selectedDate),
    [org.closed_periods, selectedDate],
  );
  const selectedDateFullyClosed = useMemo(
    () => isBusinessClosedAllDay(org, selectedDate),
    [org.closed_periods, selectedDate],
  );
  const currentClosure = useMemo(() => {
    const today = getLocalDateStr(statusClock, org.timezone);
    return getBusinessClosureAtTime(org, today, getLocalTimeStr(statusClock));
  }, [org.closed_periods, org.timezone, statusClock]);

  // Serviços ativos
  const activeServices = useMemo(() => {
    return services.filter(s => s.active !== false);
  }, [services]);

  const publicProducts = useMemo(() => products.filter((product) => product.active !== false && product.public_visible !== false && Number(product.stock || 0) > 0), [products]);
  const serviceCategories = [...new Set(activeServices.map(service => service.category).filter(Boolean))];
  const effectiveServiceCategory = serviceCategories.includes(serviceCategory) ? serviceCategory : '';
  const visibleServices = filterServiceCatalog(activeServices, serviceQuery, effectiveServiceCategory);

  const productCartItems = useMemo(() => Object.entries(productCart).map(([productId, quantity]) => {
    const product = publicProducts.find((item) => item.id === productId);
    return product && quantity > 0 ? { product, quantity } : null;
  }).filter(Boolean) as Array<{ product: Product; quantity: number }>, [productCart, publicProducts]);

  const productCartTotal = useMemo(() => productCartItems.reduce((sum, item) => sum + Number(item.product.price || 0) * item.quantity, 0), [productCartItems]);
  const productCartCount = useMemo(() => productCartItems.reduce((sum, item) => sum + item.quantity, 0), [productCartItems]);
  const maxReachableStep = useMemo(() => {
    if (selectedServices.length === 0) return 1;
    if (!selectedBarber) return 2;
    if (!selectedDate) return 3;
    if (!selectedTime) return 4;
    return 5;
  }, [selectedServices.length, selectedBarber, selectedDate, selectedTime]);

  const changeProductCart = (product: Product, delta: number) => {
    setProductCart((current) => {
      const next = { ...current };
      const quantity = Math.max(0, Math.min(Number(product.stock || 0), Number(current[product.id] || 0) + delta));
      if (quantity <= 0) delete next[product.id];
      else next[product.id] = quantity;
      return next;
    });
    setProductOrderError('');
  };

  const productWhatsAppUrl = () => {
    const phoneDigits = String(org.phone || '').replace(/\D/g, '');
    const phone = phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`;
    const lines = productCartItems.map(({ product, quantity }) => `• ${quantity}x ${product.name} - R$ ${(product.price * quantity).toFixed(2)}`);
    const text = [
      `*Pedido de produtos - ${org.name}*`,
      '',
      ...lines,
      '',
      `*Total:* R$ ${productCartTotal.toFixed(2)}`,
      org.pix_key ? `*Pix:* ${org.pix_key}${org.pix_holder ? ` (${org.pix_holder})` : ''}` : '',
      '',
      `Cliente: ${productCustomerName}`,
      `WhatsApp: ${productCustomerPhone}`,
    ].filter(Boolean).join('\n');
    return buildWhatsAppUrl(phone, text);
  };

  const submitProductOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    setProductOrderError('');
    if (!productCustomerName.trim() || !productCustomerPhone.trim()) {
      setProductOrderError('Informe seu nome e WhatsApp para concluir o pedido.');
      return;
    }
    const productPhoneDigits = productCustomerPhone.replace(/\D/g, '');
    if (productPhoneDigits.length < 10) {
      setProductOrderError('Informe seu WhatsApp completo com DDD (ex: 84 99999-0000).');
      return;
    }
    if (productCartItems.length === 0) {
      setProductOrderError('Adicione pelo menos um produto ao carrinho.');
      return;
    }
    if (!productTurnstileToken) {
      setProductOrderError('Aguarde ou conclua a verificação de segurança para enviar o pedido.');
      return;
    }
    setIsSubmittingProductOrder(true);
    const waUrl = productWhatsAppUrl();
    const result = await pushProductOrderToCloud({
      org_slug: org.slug,
      customer_name: productCustomerName.trim(),
      customer_phone: productCustomerPhone.trim(),
      items: productCartItems.map(({ product, quantity }) => ({ product_id: product.id, quantity })),
    }, productTurnstileToken);
    setIsSubmittingProductOrder(false);
    productTurnstileRef.current?.reset();
    if (!result.ok) {
      setProductOrderError(result.error || 'Não foi possível concluir o pedido.');
      return;
    }
    if (result.products) onProductsChanged?.(result.products);
    saveClientProfile(productCustomerName, productCustomerPhone);
    setClientName((current) => current || productCustomerName.trim());
    setClientPhone((current) => current || formatPhoneBR(productPhoneDigits));
    setIsClientIdentified(true);
    setLastProductWhatsAppUrl(waUrl);
    setProductOrderSuccess(true);
    setProductCart({});
    if (result.checkout_url) {
      window.location.assign(result.checkout_url);
      return;
    }
  };

  // Barbeiros ativos
  const activeBarbers = useMemo(() => {
    return barbers.filter(b => b.active !== false);
  }, [barbers]);

  // Totais calculados dos serviços selecionados
  const totalPrice = useMemo(() => {
    return selectedServices.reduce((sum, s) => sum + s.price, 0);
  }, [selectedServices]);

  const totalDuration = useMemo(() => {
    return selectedServices.reduce((sum, s) => sum + (s.duration_minutes || 30), 0);
  }, [selectedServices]);

  const calendarDateStatuses = useMemo(() => {
    const statuses = new Map<string, ReturnType<typeof getPublicBookingDateStatus>>();
    const targetBarbers = selectedBarber ? [selectedBarber] : activeBarbers;
    calendarDays.forEach((cell) => {
      if (!cell || cell.disabledByRange) return;
      statuses.set(cell.dateStr, getPublicBookingDateStatus({
        org,
        services: activeServices,
        barbers: targetBarbers,
        appointments,
        dateStr: cell.dateStr,
        now: statusClock,
        recurringSchedules,
        durationMinutes: totalDuration > 0 ? totalDuration : undefined,
      }));
    });
    return statuses;
  }, [calendarDays, org, activeServices, activeBarbers, selectedBarber, appointments, statusClock, recurringSchedules, totalDuration]);

  // Alternar seleção de serviço (suporte a múltiplos serviços)
  const toggleService = (service: Service) => {
    setSelectedTime('');
    setSelectedServices(prev => {
      const isSelected = prev.some(s => s.id === service.id);
      if (isSelected) {
        return prev.filter(s => s.id !== service.id);
      } else {
        return [...prev, service];
      }
    });
  };

  // Gerar link direto do WhatsApp da Barbearia com a mensagem formatada incluindo todos os serviços
  const generateWhatsAppUrl = (app: Appointment) => {
    const cleanPhone = (org.phone || '').replace(/\D/g, '');
    const formattedSelectedDate = new Date((app.date || selectedDate) + 'T00:00:00').toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });

    const servicesListText = (app.services && app.services.length > 0)
      ? app.services.map(s => `• ${s.name} - R$ ${Number(s.price || 0).toFixed(2)} (${s.duration_minutes} min)`).join('\n')
      : `• ${app.service_name} - R$ ${Number(app.price || 0).toFixed(2)}`;

    const textLines = [
      `*NOVO AGENDAMENTO ONLINE - ${org.name.toUpperCase()}*`,
      '',
      `• *Cliente:* ${app.client_name}`,
      `• *WhatsApp:* ${app.client_phone}`,
      '',
      `• *Serviços Agendados (${app.services?.length || 1}):*`,
      servicesListText,
      '',
      `• *Valor Total:* R$ ${Number(app.price || 0).toFixed(2)} (${app.duration_minutes || totalDuration} min)`,
      `• *Profissional:* ${app.barber_name}`,
      `• *Data:* ${formattedSelectedDate}`,
      `• *Horário:* às ${app.start_time}`,
      '',
      `*Abrir no AgendAI:* ${getAppointmentAgendaUrl(app.id)}`,
      '',
      `_Agendamento registrado no sistema AgendAI._`
    ];

    const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
    return buildWhatsAppUrl(fullPhone, textLines.join('\n'));
  };

  const handleFinishBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError('');

    if (selectedServices.length === 0) {
      setBookingError('Escolha pelo menos um serviço para continuar.');
      goToStep(1);
      return;
    }
    if (!selectedBarber) {
      setBookingError('Escolha o profissional que vai realizar seu atendimento.');
      goToStep(2);
      return;
    }
    if (!selectedTime) {
      setBookingError('Escolha um horário disponível antes de confirmar.');
      goToStep(4);
      return;
    }

    const trimmedClientName = clientName.trim();
    const bookingPhoneDigits = clientPhone.replace(/\D/g, '');
    if (!trimmedClientName) {
      setBookingError('Informe seu nome completo para concluir o agendamento.');
      return;
    }
    if (bookingPhoneDigits.length < 10) {
      setBookingError('Informe seu número de WhatsApp completo com DDD (ex: 84 99999-0000).');
      return;
    }

    if (!bookingTurnstileToken) {
      setBookingError('Aguarde ou conclua a verificação de segurança para confirmar o agendamento.');
      return;
    }

    if (!isBookableBusinessDateTime(selectedTime, totalDuration, selectedDate, org)) {
      const exceptionalClosure = selectedDateClosures.find((period) => {
        if (period.all_day) return true;
        return overlapsBusinessClosure(selectedTime, totalDuration, selectedDate, { ...org, closed_periods: [period] });
      });
      if (exceptionalClosure) {
        setBookingError(`⚠️ ${closureLabel(exceptionalClosure)}. Escolha outro horário ou outra data.`);
      } else {
        setBookingError(org.break_enabled
          ? `⚠️ Esse horário entra no período de descanso ${term.prepositionDaDo} (${org.break_start || '12:00'} às ${org.break_end || '14:00'}). Escolha outro horário.`
          : `⚠️ Esse horário está fora do expediente ${term.prepositionDaDo}.`);
      }
      goToStep(4);
      setSelectedTime('');
      return;
    }

    // VERIFICAÇÃO RIGOROSA DE DISPONIBILIDADE ANTES DE CONFIRMAR
    const isOccupied = isTimeSlotOccupied(
      selectedTime,
      totalDuration,
      selectedBarber.id,
      selectedDate,
      appointments,
      undefined,
      recurringSchedules,
      services
    );

    if (isOccupied) {
      setBookingError(`⚠️ O horário das ${selectedTime} já foi reservado ou colide com outro agendamento. Por favor, escolha outro horário livre.`);
      goToStep(4);
      setSelectedTime('');
      return;
    }

    const joinedNames = selectedServices.map(s => s.name).join(' + ');

    const newApp: Omit<Appointment, 'id'> = {
      org_id: org.id,
      client_name: trimmedClientName,
      client_phone: clientPhone.trim(),
      service_id: selectedServices[0]?.id || '',
      service_name: joinedNames,
      services: selectedServices.map(s => ({
        id: s.id,
        name: s.name,
        price: s.price,
        duration_minutes: s.duration_minutes || 30,
        category: s.category,
      })),
      duration_minutes: totalDuration,
      barber_id: selectedBarber.id,
      barber_name: selectedBarber.full_name,
      start_time: selectedTime,
      price: totalPrice,
      status: 'scheduled',
      date: selectedDate,
    };

    const fullApp: Appointment = {
      ...newApp,
      id: 'app-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      created_at: new Date().toISOString(),
    };

    // Confirma primeiro no servidor. Assim o cliente nunca recebe uma confirmação falsa
    // quando outro aparelho acabou de reservar o mesmo horário.
    setIsSubmittingBooking(true);
    setBookingButtonStatus('loading');
    const cloudResult = await pushAppointmentToCloud(fullApp, org.slug, bookingTurnstileToken);
    setIsSubmittingBooking(false);
    bookingTurnstileRef.current?.reset();

    if (!cloudResult.ok) {
      setBookingButtonStatus('idle');
      if (cloudResult.status === 409) {
        setSelectedTime('');
        if (onRefreshAppointments) {
          try {
            await onRefreshAppointments();
          } catch (e) {
            console.debug('Falha ao atualizar disponibilidade após conflito:', e);
          }
        }
        setBookingError(cloudResult.error || 'Este horário acabou de ser reservado por outro cliente. Por favor, escolha outro horário disponível.');
        goToStep(4);
      } else {
        setBookingError(cloudResult.error || 'Não foi possível confirmar o agendamento. Tente novamente.');
      }
      return;
    }

    // Mostra o check por um instante antes de trocar para a tela de confirmação.
    setBookingButtonStatus('success');
    await new Promise((resolve) => window.setTimeout(resolve, 650));

    const savedAppointment = cloudResult.appointment || fullApp;
    const created = onAddAppointment(savedAppointment);
    const confirmedApp = (created && created.id) ? created : savedAppointment;
    setLastCreatedAppointment(confirmedApp);
    setConfirmed(true);
    saveClientProfile(trimmedClientName, clientPhone);
    setPhoneInput(formatPhoneBR(bookingPhoneDigits));
    setNameInput(trimmedClientName);
    setProductCustomerName(trimmedClientName);
    setProductCustomerPhone(formatPhoneBR(bookingPhoneDigits));
    setIsClientIdentified(true);
    setShowManualEditClient(false);
  };

  const bookingStructuredData = useMemo(() => ({
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: org.name,
    url: `https://meuagendai.fun/agendar/${encodeURIComponent(org.slug)}`,
    telephone: org.phone || undefined,
    image: org.logo_image_url || org.cover_image_url || undefined,
    address: org.address ? {
      '@type': 'PostalAddress',
      streetAddress: org.address,
      addressLocality: org.city || undefined,
      addressRegion: org.state || undefined,
      addressCountry: 'BR',
    } : undefined,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Serviços',
      itemListElement: services.filter((service) => service.active !== false).slice(0, 30).map((service) => ({
        '@type': 'Offer',
        price: Number(service.price).toFixed(2),
        priceCurrency: 'BRL',
        itemOffered: { '@type': 'Service', name: service.name, description: service.description || undefined },
      })),
    },
    potentialAction: {
      '@type': 'ReserveAction',
      target: `https://meuagendai.fun/agendar/${encodeURIComponent(org.slug)}`,
      result: { '@type': 'Reservation', name: 'Agendamento de serviço' },
    },
  }), [org, services]);

  return (
    <div ref={bookingRootRef} className={`booking-view w-full ${isStandalone ? 'booking-standalone min-h-screen min-h-[100dvh] bg-[#070B14] py-4 sm:py-8 lg:py-12 px-2 sm:px-4 lg:px-8 flex items-start justify-center' : 'max-w-xl mx-auto py-2 sm:py-4 animate-fadeIn'}`}>
      <PageSeo title={`${org.name} | Agendamento online`} description={`Veja serviços, ${term.professionalPluralLower} e horários disponíveis e agende seu atendimento online ${term.prepositionNaNo} ${org.name}.`} path={`/agendar/${org.slug}`} structuredData={bookingStructuredData} noIndex={!isStandalone} />
      <div className={`booking-public-content w-full ${publicMode === 'products' ? 'max-w-7xl' : 'max-w-6xl'}`}>
        {/* BOTÃO DE RETORNO AO PAINEL (APENAS PARA O ADMINISTRADOR) */}
        {!isStandalone && onBackToAdmin && (
          <div className="flex justify-between items-center mb-3">
            <button
              onClick={onBackToAdmin}
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 font-medium bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl transition-colors active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Regressar ao Painel
            </button>
            <span className="text-[10px] text-slate-500 font-mono">Modo Cliente</span>
          </div>
        )}

        <div data-booking-shell className="booking-card-shell bg-[#121B2E] border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
          <header
            onClick={(event) => {
              if (!shouldIgnoreHeaderScrollTap(event.target, event.currentTarget)) {
                scrollPageToTop(bookingRootRef.current?.closest('.admin-scroll-content'));
              }
            }}
            className="booking-mobile-header support-surface-block"
          >
            {/* VITRINE DO ESTABELECIMENTO */}
          <div className="booking-showcase-header booking-reference-showcase border-b border-[rgb(255_255_255/0.12)] bg-[var(--app-support-surface)]">
            <div className="relative px-5 sm:px-7 lg:px-10 py-5 sm:py-6 bg-transparent">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 pt-7 sm:gap-x-4 sm:pt-0">
                <div className={`organization-avatar w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-white border-4 border-[rgb(255_255_255/0.2)] flex items-center justify-center shadow-2xl shadow-black/30 shrink-0 ${org.logo_image_url ? 'p-0' : 'p-2'}`}>
                  {org.logo_image_url ? (
                    <img
                      src={org.logo_image_url}
                      alt={`Logo ${org.name}`}
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full rounded-full object-cover object-center"
                    />
                  ) : (
                    <BrandLogo variant="mark" className="w-full h-full" />
                  )}
                </div>
                <h1 className="booking-cover-title min-w-0 font-display text-xl sm:text-3xl font-normal text-[#ffffff] tracking-tight">{org.name}</h1>
                <p className="col-span-2 text-center text-[11px] sm:text-xs lg:text-sm text-[var(--app-support-muted)] font-semibold">Agende seus serviços ou compre produtos físicos na mesma página.</p>
              </div>
            </div>
            </div>

            <PublicShowcase org={org} hideSocial />

            <div className="booking-public-nav mx-4 sm:mx-6 mt-3 grid grid-cols-3 gap-1 rounded-[16px] p-1.5" role="tablist" aria-label="Opções da página pública">
              <button
                type="button"
                role="tab"
                aria-selected={publicMode === 'services' && !showClientSchedule}
                onClick={() => { setPublicMode('services'); setShowClientSchedule(false); setProductOrderError(''); }}
                className={`min-w-0 min-h-[42px] rounded-[10px] px-1.5 py-2 text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-2 text-center leading-tight transition-colors ${publicMode === 'services' && !showClientSchedule ? 'booking-nav-selected' : 'booking-nav-unselected'}`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0 sm:w-4 sm:h-4" strokeWidth={2.25} />
                <span>Agendar</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showClientSchedule}
                onClick={() => { setPublicMode('services'); setShowClientSchedule(true); setProductOrderError(''); }}
                className={`min-w-0 min-h-[42px] rounded-[10px] px-1.5 py-2 text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-2 text-center leading-tight transition-colors ${showClientSchedule ? 'booking-nav-selected' : 'booking-nav-unselected'}`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0 sm:w-4 sm:h-4" strokeWidth={2.25} />
                <span>Meus horários</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={publicMode === 'products'}
                onClick={() => { setPublicMode('products'); setShowClientSchedule(false); setBookingError(''); }}
                className={`min-w-0 min-h-[42px] rounded-[10px] px-1.5 py-2 text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 sm:gap-2 text-center leading-tight transition-colors ${publicMode === 'products' ? 'booking-nav-selected' : 'booking-nav-unselected'}`}
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0 sm:w-4 sm:h-4" strokeWidth={2.25} />
                <span>Produtos</span>
                {productCartCount > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black tabular-nums">
                    {productCartCount}
                  </span>
                )}
              </button>
            </div>
          </header>

          {publicMode === 'services' && !showClientSchedule && currentClosure && (
            <div className={`mx-4 sm:mx-6 mt-4 rounded-2xl border p-4 flex items-start gap-3 ${currentClosure.all_day ? 'border-rose-400/30 bg-rose-400/10' : 'border-amber-400/30 bg-amber-400/10'}`}>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${currentClosure.all_day ? 'bg-rose-400/15' : 'bg-amber-400/15'}`}>
                <Lock className={`w-4 h-4 ${currentClosure.all_day ? 'text-rose-300' : 'text-amber-300'}`} />
              </div>
              <div className="min-w-0">
                <p className={`text-sm font-black tracking-wide ${currentClosure.all_day ? 'text-rose-200' : 'text-amber-200'}`}>
                  {currentClosure.all_day ? 'FECHADO HOJE' : 'FECHADO AGORA'}
                </p>
                <p className="text-[11px] text-slate-300 mt-1">{currentClosure.reason || 'Fechado excepcionalmente'}.</p>
                <p className="text-[11px] font-semibold text-slate-200 mt-1.5">
                  {currentClosure.all_day
                    ? 'Hoje não teremos atendimento. Escolha outra data disponível.'
                    : `Retornamos às ${currentClosure.end || '--:--'}. Você pode agendar normalmente para depois desse horário.`}
                </p>
              </div>
            </div>
          )}

          {/* MENSAGEM DE ERRO/ALERTA DE HORÁRIO OCUPADO */}
          {publicMode === 'services' && !showClientSchedule && bookingError && (
            <div role="alert" className="mx-4 sm:mx-6 mt-4 p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-2xl text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{bookingError}</span>
            </div>
          )}

          {publicMode === 'products' && productOrderError && (
            <div role="alert" className="mx-4 sm:mx-6 mt-4 p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-2xl text-rose-300 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{productOrderError}</div>
          )}

          {/* SERVIÇOS, MEUS HORÁRIOS E PRODUTOS FICAM EM FLUXOS SEPARADOS */}
          {publicMode === 'products' ? (
            productOrderSuccess ? (
              <div data-booking-panel className="p-6 sm:p-8 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 mx-auto flex items-center justify-center"><PackageCheck className="w-8 h-8" /></div>
                <div><h2 className="text-xl font-black text-white">Pedido recebido!</h2><p className="text-xs text-slate-400 mt-1">{term.definiteArticleCap} recebeu seu pedido e os itens foram reservados no estoque.</p></div>
                {lastProductWhatsAppUrl && (
                  <a
                    href={lastProductWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 bg-[#25D366] hover:bg-[#20bd5a] text-slate-950 font-black rounded-[14px] transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-emerald-500/20"
                  >
                    <MessageSquare className="w-4 h-4 fill-slate-950" />
                    Enviar resumo no WhatsApp
                  </a>
                )}
                <button type="button" onClick={() => setProductOrderSuccess(false)} className="w-full min-h-[44px] rounded-[14px] bg-slate-800 hover:bg-slate-700 px-4 py-3 text-xs font-black text-white transition-colors">Fazer outro pedido</button>
              </div>
            ) : (
              <div data-booking-panel className="p-4 sm:p-6 grid xl:grid-cols-[1fr_300px] gap-5">
                <div className="space-y-3">
                  <div><h2 className="text-sm font-black text-white flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-cyan-300" />Produtos disponíveis</h2><p className="text-[11px] text-slate-500 mt-1">Produtos físicos separados do catálogo de serviços.</p></div>
                  {publicProducts.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center"><ShoppingBag className="w-8 h-8 text-slate-700 mx-auto" /><p className="text-sm font-bold text-white mt-3">Nenhum produto disponível agora</p><p className="text-[11px] text-slate-500 mt-1">A vitrine será atualizada quando o estabelecimento cadastrar produtos com estoque.</p></div>
                  ) : (
                    <div className="products-catalog-grid">{publicProducts.map((product) => { const qty = productCart[product.id] || 0; return (
                      <div key={product.id} className="min-w-0 rounded-[16px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5">
                        <div>
                          <div style={{ isolation: 'isolate' }} className="product-image-card aspect-[4/3] rounded-[10px] overflow-hidden bg-slate-50 border border-[rgb(0_0_0_/_0.08)] flex items-center justify-center">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" decoding="async" className="product-image-multiply w-full h-full object-cover" /> : <ImageIcon className="w-8 h-8 text-slate-400" />}</div>
                          <p className="text-[9px] uppercase tracking-widest text-[var(--app-text-muted)] mt-3 truncate">{product.category}</p><h4 className="font-black text-[var(--app-text-primary)] mt-0.5 truncate">{product.name}</h4>{product.description && <p className="text-[10px] text-[var(--app-text-muted)] mt-1 line-clamp-2">{product.description}</p>}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="text-sm sm:text-base font-black text-[var(--brand-accent-text)] font-mono">R$ {product.price.toFixed(2)}</p><p className={`text-[9px] font-bold ${Number(product.stock) <= 3 ? 'text-amber-500' : 'text-[var(--app-text-muted)]'}`}>{Number(product.stock) <= 3 ? 'Últimas unidades' : 'Em estoque'}</p></div><div role="group" aria-label={`Quantidade de ${product.name}`} className="flex items-center justify-between gap-1 rounded-[10px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] p-1 w-full sm:w-auto"><button type="button" disabled={!qty} aria-label={`Remover uma unidade de ${product.name}`} onClick={() => changeProductCart(product, -1)} className="h-9 w-9 flex items-center justify-center rounded-[7px] text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)] disabled:opacity-30"><Minus className="w-3.5 h-3.5" /></button><span aria-live="polite" aria-atomic="true" className="w-6 text-center text-xs font-black text-[var(--app-text-primary)] tabular-nums">{qty}</span><button type="button" disabled={qty >= Number(product.stock)} aria-label={`Adicionar uma unidade de ${product.name}`} onClick={() => changeProductCart(product, 1)} className="h-9 w-9 rounded-[7px] bg-[var(--brand-accent-soft)] flex items-center justify-center text-[var(--brand-accent-text)] transition-colors hover:brightness-95 disabled:opacity-30"><Plus className="w-3.5 h-3.5" /></button></div></div>
                      </div>
                    ); })}</div>
                  )}
                </div>

                {productCartItems.length > 0 && (
                  <GlassCard
                    material="clear"
                    tint={0.72}
                    blur={6}
                    className="xl:hidden sticky bottom-3 z-20 !rounded-[16px] border border-[rgb(255_255_255_/_0.14)] bg-[#0B1120]/95 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-xl"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-300">{productCartCount} {productCartCount === 1 ? 'item' : 'itens'} no carrinho</p>
                      <p className="text-sm font-black text-emerald-300 font-mono">R$ {productCartTotal.toFixed(2)}</p>
                    </div>
                    <GlassButton
                      type="button"
                      material="tinted"
                      size="md"
                      pull={false}
                      onClick={() => document.getElementById('product-checkout-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                      className="!h-auto !min-h-[40px] !px-4 !rounded-full bg-[var(--brand-color)] text-[var(--brand-contrast-color)] !text-xs !font-black shrink-0"
                    >
                      Finalizar pedido
                    </GlassButton>
                  </GlassCard>
                )}

                <form id="product-checkout-form" onSubmit={submitProductOrder} aria-labelledby="product-checkout-title" className="rounded-[20px] border border-[rgb(255_255_255_/_0.12)] bg-slate-950/45 p-4 h-fit space-y-3 xl:sticky xl:top-4">
                  <div className="flex items-center justify-between"><h3 id="product-checkout-title" className="text-sm font-black text-white flex items-center gap-2"><ShoppingCart className="w-4 h-4 text-cyan-300" />Seu carrinho</h3><span aria-live="polite" aria-atomic="true" className="text-[10px] text-slate-400">{productCartCount} {productCartCount === 1 ? 'item' : 'itens'}</span></div>
                  {productCartItems.length === 0 ? <p className="rounded-[12px] border border-dashed border-slate-700 p-4 text-center text-[10px] text-slate-500">Adicione um produto para começar.</p> : <div className="space-y-2 max-h-48 overflow-y-auto">{productCartItems.map(({ product, quantity }) => <div key={product.id} className="rounded-[12px] border border-slate-800 bg-[#0B1120] px-3 py-2 text-[11px] flex items-center justify-between gap-2"><span className="text-white truncate">{quantity}× {product.name}</span><strong className="text-emerald-300 font-mono shrink-0">R$ {(product.price * quantity).toFixed(2)}</strong></div>)}</div>}
                  <div className="border-t border-slate-800 pt-3 flex justify-between items-center"><span className="text-xs text-slate-400">Total</span><strong aria-live="polite" aria-atomic="true" className="text-xl text-emerald-300 font-black font-mono">R$ {productCartTotal.toFixed(2)}</strong></div>
                  <div>
                    <label htmlFor="product-customer-name" className="mb-1.5 block text-xs font-semibold text-slate-300">Seu nome</label>
                    <input id="product-customer-name" name="customer_name" autoComplete="name" required value={productCustomerName} onChange={(e) => setProductCustomerName(e.target.value)} placeholder="Como devemos chamar você?" className="min-h-11 w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5 text-xs text-white" />
                  </div>
                  <div>
                    <label htmlFor="product-customer-phone" className="mb-1.5 block text-xs font-semibold text-slate-300">Seu WhatsApp com DDD</label>
                    <input id="product-customer-phone" name="customer_phone" autoComplete="tel-national" inputMode="tel" required type="tel" maxLength={15} value={productCustomerPhone} onChange={(e) => setProductCustomerPhone(formatPhoneBR(e.target.value))} placeholder="(84) 99999-0000" className="min-h-11 w-full rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5 text-xs text-white" />
                  </div>
                  {org.pix_key && <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-[10px] text-slate-300"><strong className="text-emerald-300 block">Pagamento via Pix disponível</strong>{org.pix_key}</div>}
                  <TurnstileWidget ref={productTurnstileRef} action="product_order" onTokenChange={handleProductTurnstileToken} />
                  <GlassButton
                    disabled={!productCartItems.length || isSubmittingProductOrder}
                    type="submit"
                    material="tinted"
                    size="md"
                    pull={false}
                    className="!h-auto !min-h-11 w-full !rounded-full bg-[var(--brand-color)] !py-3 !text-xs !font-black text-[var(--brand-contrast-color)] hover:brightness-105"
                  >
                    {isSubmittingProductOrder ? 'Preparando pedido...' : org.infinitepay_handle ? 'Pagar com InfinitePay' : `Enviar pedido ${term.prepositionAAo}`}
                  </GlassButton>
                  <p className="text-[9px] text-center text-slate-500">O pedido entra no painel como pendente e os itens ficam reservados no estoque.</p>
                </form>
              </div>
            )
          ) : showClientSchedule ? (
            <RecurringClientScheduleWidget
              org={org}
              services={services}
              barbers={barbers}
              appointments={appointments}
              recurringSchedules={recurringSchedules}
              onRefreshData={onRefreshAppointments}
              clientPhone={clientPhone}
              clientName={clientName}
              onClearProfile={handleSwitchClient}
              onGoToBooking={() => { setShowClientSchedule(false); setPublicMode('services'); }}
              onClientIdentified={({ name, phone }) => {
                if (name) {
                  setClientName(name);
                  setNameInput(name);
                  setProductCustomerName(name);
                }
                if (phone) {
                  setClientPhone(phone);
                  setPhoneInput(phone);
                  setProductCustomerPhone(phone);
                }
                if (name || phone) saveClientProfile(name, phone);
                setIsClientIdentified(Boolean(phone.replace(/\D/g, '').length >= 10));
              }}
            />
          ) : activeServices.length === 0 || activeBarbers.length === 0 ? (
            <div data-booking-panel className="p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 bg-amber-500/10 text-amber-400 rounded-xl flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">{term.businessLabel} em Configuração</h2>
                <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                  Este estabelecimento ainda está configurando os serviços e a equipe. Tente novamente em alguns minutos.
                </p>
              </div>
              {!isStandalone && onBackToAdmin && (
                <button
                  onClick={onBackToAdmin}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition-colors"
                >
                  Configurar no Painel
                </button>
              )}
            </div>
          ) : confirmed && lastCreatedAppointment ? (
            /* TELA DE SUCESSO E ENVIO AO WHATSAPP */
            <div data-booking-panel className="p-5 sm:p-8 text-center space-y-5 sm:space-y-6">
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 mx-auto">
                {/* Anel pulsante de celebração */}
                <span className="absolute inset-0 rounded-full bg-emerald-400/40 animate-ringPulse" />
                <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ringPulse" style={{ animationDelay: '0.4s' }} />
                {/* Partículas leves ao redor do ícone */}
                {[...Array(6)].map((_, i) => {
                  const angle = (i / 6) * Math.PI * 2;
                  const dx = Math.cos(angle) * 34;
                  const dy = Math.sin(angle) * 34 - 10;
                  return (
                    <span
                      key={i}
                      className="booking-particle w-1.5 h-1.5 bg-emerald-300"
                      style={{
                        left: '50%',
                        top: '50%',
                        '--dx': `${dx}px`,
                        '--dy': `${dy}px`,
                        animationDelay: `${0.1 + i * 0.05}s`,
                      } as React.CSSProperties}
                    />
                  );
                })}
                <div className="relative w-full h-full bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center border border-emerald-500/30 shadow-lg shadow-emerald-500/10 animate-checkPop">
                  <CheckCircle className="w-9 h-9 sm:w-10 sm:h-10" />
                </div>
              </div>

              <div className="animate-riseIn" style={{ animationDelay: '0.1s' }}>
                <h2 className="text-xl sm:text-2xl font-bold text-white">Agendamento Confirmado!</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Seu horário foi salvo e sincronizado no sistema {term.prepositionDaDo}.
                </p>
              </div>

              {/* CARD DETALHADO DO AGENDAMENTO */}
              <div className="bg-[#0B1120] p-4 sm:p-5 rounded-2xl border border-slate-800 text-left space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Cliente:</span>
                  <span className="text-white font-bold">{lastCreatedAppointment.client_name}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-400">{term.professionalSingular}:</span>
                  <span className="text-white font-bold">{lastCreatedAppointment.barber_name}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-400">Data e Horário:</span>
                  <span className="text-emerald-400 font-bold font-mono text-xs sm:text-sm">
                    {new Date((lastCreatedAppointment.date || selectedDate) + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às {lastCreatedAppointment.start_time}
                  </span>
                </div>

                {/* LISTA DE SERVIÇOS INCLUSOS */}
                <div className="border-t border-slate-800/80 pt-2 space-y-1">
                  <span className="text-slate-400 font-semibold block">Serviços Selecionados:</span>
                  {lastCreatedAppointment.services && lastCreatedAppointment.services.length > 0 ? (
                    lastCreatedAppointment.services.map((srv, idx) => (
                      <div key={idx} className="flex justify-between items-center text-slate-300 bg-slate-900/60 px-2 py-1 rounded-lg border border-slate-800/60">
                        <span>• {srv.name} <span className="text-[10px] text-slate-500">({srv.duration_minutes}m)</span></span>
                        <span className="font-mono font-bold text-white">R$ {srv.price.toFixed(2)}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex justify-between items-center text-slate-300">
                      <span>• {lastCreatedAppointment.service_name}</span>
                      <span className="font-mono font-bold text-white">R$ {lastCreatedAppointment.price.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-between border-t border-slate-800/80 pt-2 font-bold">
                  <div>
                    <span className="text-slate-400 block">Total a Pagar:</span>
                    <span className="text-[10px] text-slate-500">Duração: {lastCreatedAppointment.duration_minutes || totalDuration} min</span>
                  </div>
                  <span className="text-emerald-400 font-black font-mono text-base sm:text-lg">R$ {lastCreatedAppointment.price.toFixed(2)}</span>
                </div>
              </div>

              {/* BOTÃO EM DESTAQUE DO WHATSAPP DA BARBEARIA */}
              <div className="space-y-2.5 pt-1">
                <a
                  href={generateWhatsAppUrl(lastCreatedAppointment)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 sm:py-4 bg-[#25D366] hover:bg-[#20bd5a] text-slate-950 font-black rounded-2xl transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/20 text-sm active:scale-98"
                >
                  <MessageSquare className="w-5 h-5 fill-slate-950" />
                  Enviar no WhatsApp {term.prepositionDaDo}
                </a>

                <p className="text-[10px] sm:text-[11px] text-slate-400">
                  Clique no botão para abrir o WhatsApp e avisar {term.definiteArticle} sobre sua chegada.
                </p>

                {/* CARTÃO FIDELIDADE DO CLIENTE */}
                {org.loyalty_enabled !== false && (
                  <div className="pt-2 border-t border-slate-800/80 text-left">
                    <LoyaltyCardWidget
                      client={{
                        name: lastCreatedAppointment.client_name,
                        phone: lastCreatedAppointment.client_phone,
                        loyalty_stamps: clientLoyalty.loyalty_stamps ?? 0,
                        loyalty_rewards_available: clientLoyalty.loyalty_rewards ?? 0,
                      }}
                      org={org}
                      compact
                    />
                  </div>
                )}

                {/* BOTÕES ADICIONAR AO CALENDÁRIO */}
                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <span className="text-xs font-semibold text-slate-300 block text-center sm:text-left">
                    Salvar na sua Agenda:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={buildGoogleCalendarUrl(org, lastCreatedAppointment)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/60 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
                    >
                      <Calendar className="w-4 h-4 text-emerald-400" />
                      Google Agenda
                    </a>

                    <button
                      type="button"
                      onClick={() => downloadIcsFile(org, lastCreatedAppointment)}
                      className="py-2.5 px-3 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/60 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
                    >
                      <Clock className="w-4 h-4 text-cyan-400" />
                      Apple / Outlook (.ics)
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmed(false);
                    setBookingButtonStatus('idle');
                    goToStep(1);
                    const now = new Date();
                    setSelectedDate(getLocalDateStr(now, org.timezone));
                    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1, 12, 0, 0, 0));
                    setSelectedServices([]);
                    setSelectedBarber(null);
                    setSelectedTime('');
                    const currentProfile = getSavedClientProfile();
                    setClientName(currentProfile.name);
                    setClientPhone(currentProfile.phone ? formatPhoneBR(currentProfile.phone) : '');
                    setIsClientIdentified(Boolean(currentProfile.phone && currentProfile.phone.replace(/\D/g, '').length >= 10));
                    setShowManualEditClient(false);
                    setBookingError('');
                  }}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold text-xs transition-colors"
                >
                  Fazer Outro Agendamento
                </button>
              </div>
            </div>
          ) : (
            /* PASSO A PASSO (1 a 5: Serviço -> Barbeiro -> Data -> Horário -> Confirmar) */
            <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 booking-anim booking-step-stack">
              <BookingProgressStepper
                currentStep={step}
                maxReachableStep={maxReachableStep}
                onSelectStep={goToStep}
                onTopTap={() => scrollPageToTop(bookingRootRef.current?.closest('.admin-scroll-content'))}
                stepLabels={bookingStepLabels}
              />

              <div className="booking-step-welcome" aria-live="polite">
                <p className="booking-step-count">ETAPA {step} DE 5</p>
                <p className="booking-step-prompt">{BOOKING_STEP_HINTS[step - 1]}</p>
              </div>

              {(selectedServices.length > 0 || selectedBarber || step > 3 || selectedTime) && (
                <div className="flex flex-wrap gap-1.5 text-[10px]" aria-label="Resumo clicável da seleção">
                  {selectedServices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="rounded-full border border-[rgb(255_255_255_/_0.14)] bg-slate-900/70 hover:border-[var(--brand-color)] px-2.5 py-1 font-semibold text-slate-200 transition-colors"
                    >
                      {selectedServices.length === 1 ? selectedServices[0].name : `${selectedServices.length} serviços`} ({totalDuration}m)
                    </button>
                  )}
                  {selectedBarber && (
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="rounded-full border border-emerald-500/25 bg-emerald-500/10 hover:border-emerald-400 px-2.5 py-1 font-semibold text-emerald-300 transition-colors"
                    >
                      {selectedBarber.full_name}
                    </button>
                  )}
                  {step > 3 && (
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="rounded-full border border-slate-700 bg-slate-900/70 hover:border-slate-500 px-2.5 py-1 font-semibold text-slate-300 transition-colors"
                    >
                      {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                    </button>
                  )}
                  {selectedTime && (
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="rounded-full border border-cyan-500/25 bg-cyan-500/10 hover:border-cyan-400 px-2.5 py-1 font-semibold text-cyan-300 transition-colors"
                    >
                      {selectedTime}
                    </button>
                  )}
                </div>
              )}

              {/* ETAPA 1: SERVIÇOS (MÚLTIPLA ESCOLHA) */}
              {step >= 1 && (
                <div key="step-1" data-booking-panel className="booking-panel-services space-y-3.5 sm:space-y-4">
                  <div className="flex justify-between items-center gap-2">
                    <div>
                      <h2 className="booking-section-title flex items-center gap-3">
                        <span className="booking-section-number">1</span>
                        SERVIÇOS
                      </h2>
                      <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                        Escolha um ou mais serviços para calcularmos o tempo e a disponibilidade exata.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1" htmlFor="public-service-search">Buscar serviço</label>
                    <div className="relative">
                      <input
                        id="public-service-search"
                        type="search"
                        value={serviceQuery}
                        onChange={event => setServiceQuery(event.target.value)}
                        placeholder={term.isSalon ? 'Ex.: corte, escova, maquiagem…' : 'Ex.: corte, barba, Pai & Filho…'}
                        className="w-full rounded-[12px] border border-slate-700 bg-slate-950 p-3 pr-10 text-sm text-white"
                      />
                      {serviceQuery && (
                        <button
                          type="button"
                          aria-label="Limpar busca de serviço"
                          onClick={() => setServiceQuery('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {serviceCategories.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1 mask-scroll-x" role="radiogroup" aria-label="Categorias de serviços">
                      {['', ...serviceCategories].map(category => (
                        <button
                          key={category}
                          type="button"
                          role="radio"
                          aria-checked={effectiveServiceCategory === category}
                          onClick={() => setServiceCategory(category)}
                          className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            effectiveServiceCategory === category
                              ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)] border-[var(--brand-color)]'
                              : 'border-[var(--app-border-color)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                          }`}
                        >
                          {category || 'Todos'}
                        </button>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-slate-400" role="status">{visibleServices.length} serviço(s) encontrado(s). A busca não remove serviços já selecionados.</p>
                  {!visibleServices.length && (
                    <button type="button" onClick={() => { setServiceQuery(''); setServiceCategory(''); }} className="text-sm text-[var(--brand-accent-text)] font-semibold">
                      Nenhum resultado. Limpar filtros
                    </button>
                  )}

                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1 booking-scroll" role="group" aria-label="Escolher um ou mais serviços">
                    {visibleServices.map((service, index) => {
                      const isSelected = selectedServices.some(s => s.id === service.id);

                      return (
                        <div
                          key={service.id}
                          role="checkbox"
                          tabIndex={0}
                          aria-checked={isSelected}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault(); toggleService(service);
                            }
                          }}
                          onClick={() => toggleService(service)}
                          style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                          className={`stagger-item booking-card gap-2 p-3.5 rounded-[14px] border cursor-pointer flex justify-between items-center group active:scale-98 ${
                            isSelected
                              ? 'bg-[var(--brand-accent-soft)] border-[var(--brand-color)] shadow-sm'
                              : 'bg-[var(--app-surface-color)] border-[var(--app-border-color)] hover:border-[var(--brand-color)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div aria-hidden="true" className={`shrink-0 w-5 h-5 rounded-[6px] flex items-center justify-center border transition-all ${
                              isSelected
                                ? 'bg-[var(--brand-color)] border-[var(--brand-color)] text-[var(--brand-contrast-color)] booking-check-pop'
                                : 'border-[var(--app-border-strong)] bg-transparent text-transparent'
                            }`}>
                              <Check className="w-3.5 h-3.5" strokeWidth={3} />
                            </div>

                            <div>
                              <h4 className={`font-bold text-xs sm:text-sm transition-colors ${
                                isSelected ? 'text-[var(--app-text-primary)]' : 'text-white'
                              }`}>
                                {service.name}
                              </h4>
                              <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-500" /> {service.duration_minutes} min • {service.category}
                              </p>
                              {(service.badge || service.description) && (
                                <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                                  {service.badge ? <span className="mr-1 font-bold text-[var(--brand-accent-text)]">{service.badge}:</span> : null}
                                  {service.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <span className={`shrink-0 whitespace-nowrap text-xs sm:text-sm font-bold font-mono px-2.5 py-1 rounded-[10px] border transition-all ${
                            isSelected
                              ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)] border-[var(--brand-color)]'
                              : 'bg-[var(--app-support-soft)] text-[var(--app-text-primary)] border-[var(--app-border-color)]'
                          }`}>
                            R$ {service.price.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* BARRA DE RESUMO E AVANÇO PARA BARBEIRO */}
                  {selectedServices.length > 0 ? (
                    <div className="bg-[#0B1120] p-3.5 rounded-[16px] border border-emerald-500/30 space-y-2.5 pt-3">
                      <div className="flex justify-between items-center text-xs">
                        <div>
                          <span className="font-bold text-white text-xs">{selectedServices.length} serviço(s) selecionado(s)</span>
                          <p className="text-[10px] text-slate-400">Duração total: {totalDuration} min</p>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400 text-[9px] uppercase tracking-wider block">Subtotal</span>
                          <span className="text-sm sm:text-base font-black text-emerald-400 font-mono">R$ {totalPrice.toFixed(2)}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => goToStep(2)}
                        className="w-full min-h-12 py-3 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] font-black rounded-[12px] text-sm transition-all flex items-center justify-center gap-1.5 shadow-lg active:scale-98"
                      >
                        Escolher {term.professionalSingularLower}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-center text-xs text-amber-400/90 py-2">
                      Selecione um ou mais serviços acima para escolher {term.isSalon ? 'o profissional' : 'o barbeiro'}.
                    </p>
                  )}
                </div>
              )}

              {/* ETAPA 2: PROFISSIONAL */}
              {step >= 2 && (
                <div key="step-2" data-booking-panel className="booking-panel-barber space-y-3.5 sm:space-y-4">
                  <div className="flex justify-between items-center gap-2">
                    <h2 className="booking-section-title flex items-center gap-3">
                      <span className="booking-section-number">2</span>
                      {term.professionalSingular.toUpperCase()}
                    </h2>
                    <button type="button" onClick={() => goToStep(1)} className="text-sm text-emerald-400 hover:underline shrink-0">
                      Alterar serviço
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5" role="radiogroup" aria-label={`Escolher ${term.professionalSingularLower}`}>
                    {activeBarbers.map((barber, index) => {
                      const isSelected = selectedBarber?.id === barber.id;
                      return (
                        <div
                          key={barber.id}
                          role="radio"
                          tabIndex={0}
                          aria-checked={isSelected}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              if (selectedBarber?.id !== barber.id) setSelectedTime('');
                              setSelectedBarber(barber);
                              goToStep(3);
                            }
                          }}
                          onClick={() => {
                            if (selectedBarber?.id !== barber.id) setSelectedTime('');
                            setSelectedBarber(barber);
                            goToStep(3);
                          }}
                          style={{ animationDelay: `${index * 50}ms` }}
                          className={`stagger-item booking-card p-3.5 rounded-[14px] border cursor-pointer flex items-center justify-between gap-3 group ${
                            isSelected
                              ? 'bg-[var(--brand-accent-soft)] border-[var(--brand-color)]'
                              : 'bg-[var(--app-surface-color)] border-[var(--app-border-color)] hover:border-[var(--brand-color)]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="transition-transform duration-200 group-hover:scale-105 shrink-0">
                              <BarberAvatar
                                name={barber.full_name}
                                avatarUrl={barber.avatar_url}
                                size="md"
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-bold text-white transition-colors text-xs sm:text-sm truncate">{barber.full_name}</h4>
                              <p className="text-[11px] text-slate-400">{barber.role}</p>
                              {barber.bio && <p className="mt-1.5 text-xs text-slate-300 break-words">{barber.bio}</p>}
                              {!!barber.specialties?.length && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {barber.specialties.map(specialty => (
                                    <span key={specialty} className="rounded-full bg-[var(--app-support-soft)] border border-[var(--app-border-color)] px-2 py-0.5 text-[10px] font-medium text-[var(--app-text-primary)]">
                                      {specialty}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                              isSelected
                                ? 'border-[var(--brand-color)] bg-[var(--brand-color)]'
                                : 'border-[var(--app-border-strong)] bg-transparent'
                            }`}
                          >
                            {isSelected && <span className="h-2 w-2 rounded-full bg-[var(--brand-contrast-color)]" />}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ETAPA 3: DATA */}
              {step >= 3 && (
                <div key="step-3" data-booking-panel className="booking-panel-date space-y-3.5 sm:space-y-4">
                  <div className="flex justify-between items-center gap-2">
                    <h2 className="booking-section-title flex items-center gap-3">
                      <span className="booking-section-number">3</span>
                      DATA
                    </h2>
                    <button type="button" onClick={() => goToStep(2)} className="text-sm text-emerald-400 hover:underline shrink-0">
                      Alterar {term.professionalSingularLower}
                    </button>
                  </div>

                  <div className="booking-calendar rounded-[20px] border border-slate-800 bg-[#0A1324]/70 p-2.5 sm:p-3 relative overflow-hidden">
                    <div className="flex items-center justify-between gap-3 mb-2.5">
                      <button
                        type="button"
                        disabled={!canGoPreviousMonth}
                        onClick={() => moveCalendarMonth(-1)}
                        className="w-9 h-9 rounded-xl border border-slate-700 bg-slate-900/80 text-slate-300 flex items-center justify-center disabled:opacity-25 disabled:cursor-not-allowed hover:border-cyan-400/40 min-w-[44px] min-h-[44px]"
                        aria-label="Mês anterior"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="text-center min-w-0">
                        <p className="text-sm sm:text-base font-black text-white capitalize">{visibleMonthLabel}</p>
                        <p className="text-[9px] sm:text-[10px] text-slate-500">Agendamentos disponíveis pelos próximos 90 dias</p>
                      </div>
                      <button
                        type="button"
                        disabled={!canGoNextMonth}
                        onClick={() => moveCalendarMonth(1)}
                        className="w-9 h-9 rounded-xl border border-slate-700 bg-slate-900/80 text-slate-300 flex items-center justify-center disabled:opacity-25 disabled:cursor-not-allowed hover:border-cyan-400/40 min-w-[44px] min-h-[44px]"
                        aria-label="Próximo mês"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
                      {['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map((weekday) => (
                        <span key={weekday} className="py-1 text-[8px] sm:text-[9px] font-bold tracking-wide text-slate-600">{weekday}</span>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="radiogroup" aria-label="Escolher data do atendimento">
                      {calendarDays.map((cell, index) => {
                        if (!cell) return <div key={`empty-${index}`} className="min-h-[52px] sm:min-h-[62px]" aria-hidden="true" />;

                        const isToday = cell.dateStr === bookingWindow.todayKey;
                        const isSelected = selectedDate === cell.dateStr;
                        const dateStatus = calendarDateStatuses.get(cell.dateStr) || 'available';
                        const fullDayClosed = dateStatus === 'closed';
                        const hasNoAvailability = dateStatus === 'unavailable';
                        const closuresForDay = getBusinessClosuresForDate(org, cell.dateStr);
                        const hasSpecialClosure = !fullDayClosed && closuresForDay.length > 0;
                        const closedNow = isToday && Boolean(currentClosure) && !currentClosure?.all_day;
                        const disabled = cell.disabledByRange || fullDayClosed;
                        const statusLabel = cell.disabledByRange
                          ? (cell.dateStr < bookingWindow.todayKey ? 'DIA PASSADO' : 'FORA DO PERÍODO')
                          : fullDayClosed
                          ? (isToday ? 'NÃO ATENDE HOJE' : 'NÃO ATENDE')
                          : hasNoAvailability
                            ? 'LOTADO · FILA'
                          : closedNow
                            ? 'FECHADO AGORA'
                            : hasSpecialClosure
                              ? 'HORÁRIO ESPECIAL'
                              : '';

                        return (
                          <button
                            key={cell.dateStr}
                            type="button"
                            role="radio"
                            aria-label={`${new Date(cell.dateStr + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${statusLabel ? `, ${statusLabel}` : ''}`}
                            aria-checked={isSelected}
                            disabled={disabled}
                            onClick={() => {
                              if (disabled) return;
                              if (selectedDate !== cell.dateStr) setSelectedTime('');
                              setSelectedDate(cell.dateStr);
                              setBookingError('');
                              goToStep(4);
                            }}
                            style={{ animationDelay: `${Math.min(index, 20) * 12}ms` }}
                            className={`booking-calendar-day stagger-item relative min-h-[52px] sm:min-h-[62px] rounded-xl border px-1 py-1.5 sm:py-2 text-center transition-all duration-200 flex flex-col items-center justify-center ${
                              cell.disabledByRange
                                ? 'booking-calendar-day--past bg-slate-950/20 text-slate-700 border-slate-900/50 cursor-not-allowed'
                                : fullDayClosed
                                  ? 'booking-calendar-day--closed bg-slate-900/45 text-slate-500 border-slate-700/60 cursor-not-allowed'
                                  : hasNoAvailability
                                    ? 'booking-calendar-day--full booking-date-unavailable text-rose-700 border-rose-400/50 bg-rose-50 hover:border-rose-500 hover:bg-rose-100 cursor-pointer'
                                  : isSelected
                                    ? 'booking-calendar-day--selected bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20 font-bold scale-105 active:scale-95'
                                    : closedNow
                                      ? 'bg-amber-950/25 text-slate-200 border-amber-400/40 hover:border-amber-300/60 hover:-translate-y-0.5 active:scale-95'
                                      : hasSpecialClosure
                                        ? 'bg-amber-950/15 text-slate-300 border-amber-500/25 hover:border-amber-400/50 hover:-translate-y-0.5 active:scale-95'
                                : 'booking-calendar-day--available bg-[#0B1120] text-slate-300 border-slate-800 hover:border-emerald-500/50 hover:-translate-y-0.5 active:scale-95'
                            }`}
                          >
                            {isToday && !cell.disabledByRange && (
                              <span className={`text-[7px] sm:text-[8px] font-black uppercase tracking-wide ${isSelected ? 'text-slate-800/70' : 'text-cyan-300'}`}>Hoje</span>
                            )}
                            <span className="text-sm sm:text-base font-black leading-none">{cell.day}</span>
                            {statusLabel && (
                              <span className={`mt-1 text-[5.5px] sm:text-[7px] leading-tight font-black uppercase tracking-[0.02em] ${
                                isSelected ? 'text-slate-900/80' : fullDayClosed ? 'text-slate-400' : hasNoAvailability ? 'text-rose-300' : 'text-amber-300'
                              }`}>
                                {statusLabel}
                              </span>
                            )}
                            {closedNow && currentClosure?.end && (
                              <span className={`mt-0.5 text-[5.5px] sm:text-[6.5px] leading-tight font-semibold ${isSelected ? 'text-slate-900/70' : 'text-slate-400'}`}>
                                Retorna {currentClosure.end}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-slate-800/70 pt-3 text-[9px] sm:text-[10px] font-semibold text-slate-400" aria-label="Legenda do calendário">
                      <span className="flex items-center gap-1.5"><span className="booking-date-unavailable h-3.5 w-5 rounded border border-rose-400/35" aria-hidden="true" />Sem horário livre</span>
                      <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded border border-slate-700/60 bg-slate-900/45" aria-hidden="true" />{term.businessLabel} não atende</span>
                      <span className="flex items-center gap-1.5"><span className="booking-calendar-legend-past h-3.5 w-5 rounded border border-slate-300 bg-slate-100" aria-hidden="true" />Dia passado</span>
                    </div>
                    <p className="mt-2 text-center text-[10px] font-semibold text-rose-500">Dias marcados como “Lotado · fila” permitem entrar na fila de espera.</p>
                  </div>
                </div>
              )}

              {/* ETAPA 4: HORÁRIO */}
              {step >= 4 && (
                <div key="step-4" data-booking-panel className="booking-panel-time space-y-3.5 sm:space-y-4">
                  <div className="flex justify-between items-center gap-2">
                    <h2 className="booking-section-title flex items-center gap-3">
                      <span className="booking-section-number">4</span>
                      HORÁRIO
                    </h2>
                    <button type="button" onClick={() => goToStep(3)} className="text-sm text-emerald-400 hover:underline shrink-0">
                      Alterar data
                    </button>
                  </div>

                  <div className="bg-[#0B1120] p-2.5 rounded-[12px] border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
                    <span>Profissional: <strong className="text-white">{selectedBarber?.full_name}</strong></span>
                    <span className="text-emerald-400 font-semibold font-mono">{totalDuration} min de atendimento</span>
                  </div>

                  {selectedDateClosures.length > 0 && (
                    <div className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${selectedDateFullyClosed ? 'border-rose-400/30 bg-rose-400/10' : 'border-amber-400/30 bg-amber-400/10'}`}>
                      <Lock className={`w-4 h-4 shrink-0 mt-0.5 ${selectedDateFullyClosed ? 'text-rose-300' : 'text-amber-300'}`} />
                      <div className="min-w-0">
                        <p className={`text-xs font-black ${selectedDateFullyClosed ? 'text-rose-200' : 'text-amber-200'}`}>
                          {selectedDateFullyClosed ? 'FECHADO NESTA DATA' : 'HORÁRIO ESPECIAL NESTA DATA'}
                        </p>
                        <div className="mt-1.5 space-y-1">
                          {selectedDateClosures.map((period) => (
                            <p key={period.id} className="text-[11px] text-slate-200 leading-relaxed">
                              {period.all_day
                                ? `${period.reason || 'Não haverá atendimento'} neste dia.`
                                : `${selectedDate === bookingWindow.todayKey ? 'Hoje' : 'Neste dia'} não haverá atendimento das ${period.start || '--:--'} às ${period.end || '--:--'}.${period.reason ? ` ${period.reason}.` : ''}`}
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Dia: <strong className="text-emerald-400">{new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</strong>
                    </span>
                    <span className="flex items-center gap-2 text-[10px]">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400"></span> Livre</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-600"></span> Ocupado</span>
                    </span>
                  </div>

                  {selectedDateFullyClosed ? (
                    <div className="rounded-2xl border border-rose-800/50 bg-rose-950/20 p-6 text-center">
                      <Lock className="w-7 h-7 text-rose-300 mx-auto" />
                      <p className="text-sm font-black text-white mt-2">Estabelecimento fechado nesta data</p>
                      <p className="text-[11px] text-slate-400 mt-1">Escolha outra data para visualizar os horários disponíveis.</p>
                      <button type="button" onClick={() => goToStep(3)} className="mt-3 min-h-11 px-4 py-2 rounded-xl bg-slate-800 text-sm font-bold text-white hover:bg-slate-700">Escolher outra data</button>
                    </div>
                  ) : (
                    <>
                    {visibleTimeSlots.length === 0 ? (
                      <div className="rounded-2xl border border-slate-800 bg-[#0B1120]/60 p-6 text-center">
                        <Clock className="w-7 h-7 text-slate-500 mx-auto" />
                        <p className="text-sm font-black text-white mt-2">Não há mais horários disponíveis nesta data</p>
                        <p className="text-[11px] text-slate-400 mt-1">Os horários que já passaram são ocultados automaticamente. Escolha outra data ou entre na fila de espera.</p>
                        <button type="button" onClick={() => goToStep(3)} className="mt-3 min-h-11 px-4 py-2 rounded-xl bg-slate-800 text-sm font-bold text-white hover:bg-slate-700">Escolher outra data</button>
                      </div>
                    ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1 booking-scroll" role="radiogroup" aria-label="Escolher horário">
                      {visibleTimeSlots.map((time, index) => {
                        const isOccupied = isTimeSlotOccupied(
                          time,
                          totalDuration,
                          selectedBarber?.id || '',
                          selectedDate,
                          appointments,
                          undefined,
                          recurringSchedules,
                          services
                        );
                        const isOutsideBusinessTime = !isBookableBusinessTime(time, totalDuration, org);
                        const isExceptionalClosure = overlapsBusinessClosure(time, totalDuration, selectedDate, org);
                        const isUnavailable = isOccupied || isOutsideBusinessTime || isExceptionalClosure;
                        const isSelectedTime = !isUnavailable && selectedTime === time;

                        return (
                          <button
                            key={time}
                            type="button"
                            role="radio"
                            aria-checked={isSelectedTime}
                            disabled={isUnavailable}
                            onClick={() => {
                              setSelectedTime(time);
                              setBookingError('');
                              goToStep(5);
                            }}
                            style={{ animationDelay: `${Math.min(index, 16) * 20}ms` }}
                            className={`stagger-item min-h-12 py-2.5 px-2 rounded-[12px] font-mono text-sm font-bold border transition-all duration-150 flex items-center justify-center gap-1 ${
                              isExceptionalClosure
                                ? 'bg-amber-950/20 text-amber-700 border-amber-900/30 cursor-not-allowed line-through opacity-70'
                                : isUnavailable
                                  ? 'bg-[var(--app-surface-dark)] text-[var(--app-text-muted)] border-[var(--app-border-color)] cursor-not-allowed line-through opacity-50'
                                  : isSelectedTime
                                    ? 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)] border-[var(--brand-color)]'
                                    : 'bg-[var(--app-surface-color)] text-[var(--app-text-primary)] border-[var(--app-border-color)] hover:border-[var(--brand-color)] hover:-translate-y-0.5 cursor-pointer active:scale-95'
                            }`}
                            title={isExceptionalClosure ? 'Estabelecimento fechado neste período' : isOutsideBusinessTime ? 'Fora do expediente ou período de descanso' : isOccupied ? 'Horário indisponível' : 'Horário livre'}
                          >
                            {isUnavailable && <Lock className={`w-3 h-3 shrink-0 ${isExceptionalClosure ? 'text-amber-600' : 'text-slate-500'}`} />}
                            <span>{time}</span>
                          </button>
                        );
                      })}
                    </div>
                    )}
                    </>
                  )}

                  {/* CARD DE CONVITE PARA A LISTA DE ESPERA RELÂMPAGO */}
                  <div className="public-waitlist-invite-card mt-4 p-3.5 sm:p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="waitlist-invite-icon w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0 mt-0.5 shadow-sm">
                        <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
                      </div>
                      <div className="min-w-0">
                        <p className="waitlist-invite-title text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                          Não encontrou seu horário ideal?
                          <span className="waitlist-invite-tag text-[9px] px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 font-extrabold border border-amber-400/30">
                            VAGA RELÂMPAGO
                          </span>
                        </p>
                        <p className="waitlist-invite-text text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                          Entre na nossa Fila de Espera: se alguém desmarcar, avisamos você imediatamente no WhatsApp!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowWaitlistModal(true)}
                      className="waitlist-invite-btn w-full sm:w-auto px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-all shadow-md active:scale-95 shrink-0 flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
                      Entrar na Fila
                    </button>
                  </div>
                </div>
              )}

              {/* ETAPA 5: IDENTIFICAÇÃO E CONFIRMAÇÃO */}
              {step >= 5 && (
                <form onSubmit={handleFinishBooking} key="step-5" data-booking-panel className="booking-panel-confirm space-y-3.5 sm:space-y-4">
                  <div className="flex justify-between items-center gap-2">
                    <h2 className="booking-section-title flex items-center gap-3">
                      <span className="booking-section-number">5</span>
                      CONFIRMAR
                    </h2>
                    <button type="button" onClick={() => goToStep(4)} className="text-sm text-emerald-400 hover:underline shrink-0">
                      Alterar horário
                    </button>
                  </div>

                  {/* BANNER DO PROGRAMA DE FIDELIDADE */}
                  {org.loyalty_enabled !== false && (
                    <div className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-3 text-xs flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                          <Gift className="w-4 h-4" />
                        </div>
                        <span className="text-slate-300 text-[11px] sm:text-xs">
                          {term.definiteArticleCap} possui <strong className="text-amber-300 font-bold">Cartão Fidelidade</strong>: complete {org.loyalty_target_stamps || 10} {term.isSalon ? 'atendimentos' : 'cortes'} e ganhe <strong className="text-white">{org.loyalty_reward_description || term.loyaltyExample}</strong>!
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Resumo dos Serviços Escolhidos */}
                  <div className="bg-[#0B1120] p-3.5 rounded-[16px] border border-slate-800 text-xs space-y-2 text-slate-300">
                    <div className="flex items-center justify-between gap-2">
                      <p><span className="text-slate-500">Profissional:</span> <strong className="text-white">{selectedBarber?.full_name}</strong></p>
                      <button type="button" onClick={() => goToStep(2)} className="text-[11px] font-semibold text-emerald-400 hover:underline">Alterar</button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p><span className="text-slate-500">Data e Horário:</span> <strong className="text-emerald-400 font-mono">{selectedTime}</strong> no dia {new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</p>
                      <button type="button" onClick={() => goToStep(3)} className="text-[11px] font-semibold text-emerald-400 hover:underline">Alterar</button>
                    </div>

                    <div className="border-t border-slate-800/80 pt-1.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400 font-semibold">Serviços Inclusos ({selectedServices.length}):</span>
                        <button type="button" onClick={() => goToStep(1)} className="text-[11px] font-semibold text-emerald-400 hover:underline">Alterar</button>
                      </div>
                      {selectedServices.map(s => (
                        <div key={s.id} className="flex justify-between text-xs py-0.5">
                          <span className="text-white">• {s.name} ({s.duration_minutes} min)</span>
                          <span className="text-emerald-400 font-mono font-bold">R$ {s.price.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between border-t border-slate-800/80 pt-1.5 font-bold">
                      <span className="text-slate-300">Total ({totalDuration} min):</span>
                      <span className="text-emerald-400 font-mono text-sm">R$ {totalPrice.toFixed(2)}</span>
                    </div>
                  </div>

                  {isClientIdentified ? (
                    <div className="booking-client-card flex flex-wrap items-center justify-between gap-2 text-xs p-3.5 rounded-[16px] border">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="booking-client-icon w-7 h-7 rounded-lg border flex items-center justify-center shrink-0">
                          <UserCheck className="w-4 h-4" />
                        </div>
                        <span className="booking-client-name truncate">
                          Agendando como <strong>{clientName || 'Cliente'}</strong> ({clientPhone})
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowManualEditClient(!showManualEditClient)}
                          className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                        >
                          {showManualEditClient ? 'Ocultar campos' : 'Editar dados'}
                        </button>
                        <button
                          type="button"
                          onClick={handleSwitchClient}
                          className="text-[11px] font-semibold text-slate-400 hover:text-white underline cursor-pointer"
                        >
                          Trocar
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {(!isClientIdentified || showManualEditClient) && (
                    <div className="space-y-3 rounded-[16px] border border-[rgb(255_255_255_/_0.12)] bg-[#0B1120]/60 p-3.5">
                      <div>
                        <label htmlFor="tenantbooking-field-2" className="block text-xs font-semibold text-slate-300 mb-1">
                          Seu WhatsApp (com DDD) *
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            id="tenantbooking-field-2"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel-national"
                            required
                            maxLength={15}
                            value={clientPhone}
                            onChange={(e) => {
                              const formatted = formatPhoneBR(e.target.value);
                              setClientPhone(formatted);
                              setPhoneInput(formatted);
                              if (identifyError) setIdentifyError('');
                              if (identifySuccessMsg) setIdentifySuccessMsg('');
                            }}
                            placeholder="(84) 99999-0000"
                            className="flex-1 min-h-[44px] bg-[#0B1120] border border-slate-800 rounded-[12px] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none font-mono"
                          />
                          <button
                            type="button"
                            disabled={isIdentifyingClient || clientPhone.replace(/\D/g, '').length < 10}
                            onClick={() => handlePhoneIdentify()}
                            className="min-h-[44px] px-3.5 py-2 rounded-[12px] border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold transition-colors disabled:opacity-40 shrink-0"
                          >
                            {isIdentifyingClient ? 'Buscando...' : 'Já sou cliente'}
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Se já agendou antes aqui, toque em “Já sou cliente” para preencher seu nome e pontos de fidelidade.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="tenantbooking-field-1" className="block text-xs font-semibold text-slate-300 mb-1">
                          Seu Nome Completo *
                        </label>
                        <input
                          id="tenantbooking-field-1"
                          type="text"
                          autoComplete="name"
                          required
                          value={clientName}
                          onChange={(e) => {
                            setClientName(e.target.value);
                            setNameInput(e.target.value);
                          }}
                          placeholder="Ex: Carlos Eduardo"
                          className="w-full min-h-[44px] bg-[#0B1120] border border-slate-800 rounded-[12px] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      {identifyError && (
                        <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {identifyError}
                        </p>
                      )}
                      {identifySuccessMsg && (
                        <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                          {identifySuccessMsg}
                        </p>
                      )}
                    </div>
                  )}

                  <TurnstileWidget ref={bookingTurnstileRef} action="public_booking" onTokenChange={handleBookingTurnstileToken} />

                  <ActionButton
                    type="submit"
                    status={bookingButtonStatus}
                    loadingLabel="Confirmando no sistema..."
                    successLabel="Agendamento confirmado"
                    icon={<MessageSquare className="w-4 h-4" strokeWidth={2.5} />}
                    className="w-full py-3.5 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] font-bold rounded-[14px] transition-all duration-200 hover:-translate-y-0.5 text-sm mt-1 flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-60 disabled:cursor-wait disabled:hover:translate-y-0"
                  >
                    {`Confirmar Agendamento (R$ ${totalPrice.toFixed(2)})`}
                  </ActionButton>
                </form>
              )}
            </div>
          )}

          {/* RODAPÉ DO ESTABELECIMENTO (30% Suporte estrutural) */}
          <footer className="booking-footer support-surface-block mt-6 border-t border-[rgb(255_255_255/0.12)] bg-[var(--app-support-surface)] text-[var(--app-support-ink)] p-4 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgb(255_255_255/0.12)] pb-4 sm:pb-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/5 border border-[rgb(255_255_255/0.12)] flex items-center justify-center p-1.5 shrink-0">
                  {org.logo_image_url ? (
                    <img src={org.logo_image_url} alt={org.name} className="w-full h-full rounded-[10px] object-cover" />
                  ) : (
                    <BrandLogo variant="mark" className="w-full h-full" />
                  )}
                </div>
                <div>
                  <h3 className="booking-footer-title font-bold text-sm sm:text-base text-[#ffffff]">{org.name}</h3>
                  <p className="booking-footer-muted text-[11px] text-[var(--app-support-muted)]">Agendamento online e atendimento</p>
                </div>
              </div>

              {socialLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {socialLinks.map(({ key, label, url, icon: Icon }) => (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="booking-footer-social inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] text-xs font-bold transition-colors border bg-white/10 text-[var(--app-support-ink)] border-[rgb(255_255_255/0.15)] hover:border-[var(--public-accent)] hover:text-[var(--public-accent)]"
                    >
                      <Icon className="w-4 h-4" strokeWidth={2.25} />
                      <span>{label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* CARDS DE INFORMAÇÃO: ENDEREÇO, TELEFONE E HORÁRIOS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
              {/* ENDEREÇO */}
              <div className="booking-footer-card p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border space-y-1.5 sm:space-y-2">
                <div className="booking-footer-accent flex items-center gap-2 text-[var(--public-accent)] font-bold text-xs uppercase tracking-wider">
                  <MapPin className="w-4 h-4 shrink-0" strokeWidth={2.25} />
                  <span>Endereço</span>
                </div>
                <p className="booking-footer-text text-xs text-[var(--app-support-ink)] leading-relaxed">
                  {org.address || 'Endereço disponível sob consulta'}
                  {org.city ? `, ${org.city}` : ''}
                  {org.state ? ` - ${org.state}` : ''}
                </p>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="booking-footer-accent inline-flex items-center gap-1 text-[11px] font-bold text-[var(--public-accent)] hover:underline pt-1"
                  >
                    <MapPinned className="w-3.5 h-3.5" strokeWidth={2.25} />
                    Ver no Google Maps
                  </a>
                )}
              </div>

              {/* TELEFONE / WHATSAPP */}
              <div className="booking-footer-card p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border space-y-1.5 sm:space-y-2">
                <div className="booking-footer-accent flex items-center gap-2 text-[var(--public-accent)] font-bold text-xs uppercase tracking-wider">
                  <Phone className="w-4 h-4 shrink-0" strokeWidth={2.25} />
                  <span>Telefone & WhatsApp</span>
                </div>
                <p className="booking-footer-text text-xs text-[var(--app-support-ink)] font-mono">
                  {org.phone ? formatPhoneBR(org.phone) : 'WhatsApp do estabelecimento'}
                </p>
                {org.phone && (
                  <a
                    href={`https://wa.me/${String(org.phone).replace(/\D/g, '').startsWith('55') ? String(org.phone).replace(/\D/g, '') : `55${String(org.phone).replace(/\D/g, '')}`}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="booking-footer-accent inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--public-accent)] hover:underline pt-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={2.25} />
                    Iniciar conversa no WhatsApp
                  </a>
                )}
              </div>

              {/* HORÁRIOS */}
              <div className="booking-footer-card p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border space-y-1.5 sm:space-y-2">
                <div className="booking-footer-accent flex items-center gap-2 text-[var(--public-accent)] font-bold text-xs uppercase tracking-wider">
                  <Clock className="w-4 h-4 shrink-0" strokeWidth={2.25} />
                  <span>Horário de Funcionamento</span>
                </div>
                <p className="booking-footer-text text-xs text-[var(--app-support-ink)]">
                  {org.open_hour || '08:00'} às {org.close_hour || '20:00'}
                </p>
                {org.break_enabled && org.break_start && org.break_end && (
                  <p className="booking-footer-muted text-[11px] text-[var(--app-support-muted)]">
                    Intervalo: {org.break_start} às {org.break_end}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-[rgb(255_255_255/0.12)]">
              <AgencyCredit centered tone="dark" />
            </div>
          </footer>
        </div>
      </div>

      {isStandalone && (
        <BackToTopButton
          className={publicMode === 'products' && productCartItems.length > 0 ? 'bottom-[max(5.5rem,calc(4.5rem+env(safe-area-inset-bottom)))] xl:bottom-[max(1.25rem,env(safe-area-inset-bottom))]' : ''}
        />
      )}

      {showWaitlistModal && (
        <Suspense fallback={null}>
          <PublicWaitlistModal
            open={showWaitlistModal}
            onClose={() => setShowWaitlistModal(false)}
            org={org}
            selectedDate={selectedDate}
            selectedBarber={selectedBarber}
            selectedServices={selectedServices}
            barbers={activeBarbers}
            services={activeServices}
            initialClientName={clientName}
            initialClientPhone={clientPhone}
            onSuccess={(entry) => onAddWaitlist?.(entry)}
          />
        </Suspense>
      )}
    </div>
  );
};
