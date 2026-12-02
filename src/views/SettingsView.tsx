import { appAlert, appConfirm, appToast } from '../components/common/ConfirmDialog';
import { MotionPreference } from '../components/common/MotionPreference';
import { readStoredArray } from '../utils/storage';
import React, { useEffect, useRef, useState } from 'react';
import { useClipboard } from '../hooks/useClipboard';
import {
  Building2, Settings, Phone, MapPin, Clock, AlertTriangle,
  Sparkles, RotateCcw, Check, Copy, ExternalLink, Share2, Smartphone, Download, Upload,
  Palette, BellRing, ShieldCheck, CloudDownload, Loader2, Info, MessageSquareText, Image as ImageIcon, Tv2, Youtube, Music2, Eye, EyeOff, DollarSign, Volume2, CalendarOff, Trash2,
  Layout, CheckCircle, Flame, Moon, Sun, Monitor, Plus, ArrowUp, ArrowDown, Instagram, Facebook, AtSign, Globe2, MapPinned, LocateFixed,
  Gift, Award, Scissors
} from 'lucide-react';
import { LoyaltyCardWidget } from '../components/loyalty/LoyaltyCardWidget';
import { BusinessClosurePeriod, BusinessType, Organization, PublicGalleryImage } from '../types';
import { AppThemeMode, AppThemePreference, DEFAULT_MODERN_PALETTE_ID, MODERN_PALETTES, ModernPalette, findModernPalette, applyAppTheme } from '../config/theme';
import { INITIAL_ORG, INITIAL_SERVICES, INITIAL_BARBERS, INITIAL_APPOINTMENTS } from '../data/mockData';
import { restoreLastCloudBackup, saveTvSettingsToCloud } from '../services/cloudSync';
import { enablePushNotifications, getPushSubscriptionState, getPushSupportMessage } from '../services/pushNotifications';
import { getAdminAppUrl, getClientBookingUrl, getTvDisplayUrl } from '../config/urls';
import { getReadableTextColor } from '../utils/color';
import { isSafePublicUrl, PUBLIC_GALLERY_LIMIT, sanitizePublicGallery, sanitizeSocialLinks, SOCIAL_LINK_KEYS, SocialLinkKey } from '../utils/publicShowcase';
import { BRAZIL_STATES } from '../utils/directory';
import { BUSINESS_TYPE_OPTIONS, getBusinessTerminology, normalizeBusinessType } from '../utils/businessType';

interface SettingsViewProps {
  section?: 'general' | 'appearance';
  org: Organization;
  setOrg: React.Dispatch<React.SetStateAction<Organization>>;
  onLoadDemo: (demoData: {
    org: Organization;
    services: typeof INITIAL_SERVICES;
    barbers: typeof INITIAL_BARBERS;
    appointments: typeof INITIAL_APPOINTMENTS;
  }) => void;
  onResetAll: () => void;
  appThemeMode: AppThemeMode;
  setAppThemeMode: React.Dispatch<React.SetStateAction<AppThemeMode>>;
  appThemePreference: AppThemePreference;
  followSystemTheme: () => void;
}

const SOCIAL_LINK_FIELDS: Array<{
  key: SocialLinkKey;
  label: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/sua-barbearia', icon: Instagram },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/sua-barbearia', icon: Facebook },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@sua-barbearia', icon: AtSign },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@sua-barbearia', icon: Youtube },
  { key: 'website', label: 'Site', placeholder: 'https://seusite.com.br', icon: Globe2 },
  { key: 'maps', label: 'Como chegar', placeholder: 'https://maps.app.goo.gl/...', icon: MapPinned },
];

const localDateInputValue = (date = new Date()): string => {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().split('T')[0];
};

const formatClosureDate = (dateStr: string): string =>
  new Date(`${dateStr}T00:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

interface SettingsToggleProps {
  checked: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
  disabledLabel?: string;
}

/** Switch acessível: destaque colorido indica ligado; neutro escuro indica desligado. */
const SettingsToggle: React.FC<SettingsToggleProps> = ({ checked, onClick, label, disabled = false, disabledLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onClick}
    aria-label={disabled ? disabledLabel || label : `${checked ? 'Desativar' : 'Ativar'} ${label}`}
    title={disabled ? disabledLabel || label : `${checked ? 'Desativar' : 'Ativar'} ${label}`}
    disabled={disabled}
    className={`inline-flex h-11 min-w-28 shrink-0 items-center justify-between gap-2.5 rounded-xl border px-3 text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1120] disabled:cursor-not-allowed disabled:opacity-55 ${
      checked
        ? 'border-emerald-400 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
        : 'border-[var(--app-border-color)] bg-slate-800/90 text-slate-200 hover:bg-slate-700'
    }`}
  >
    <span>{disabled ? 'Complete' : checked ? 'Ativo' : 'Inativo'}</span>
    <span aria-hidden="true" className={`flex h-5 w-8 items-center rounded-full p-0.5 transition-colors ${checked ? 'justify-end bg-slate-950/25' : 'justify-start bg-slate-950/60'}`}>
      <span className="h-3.5 w-3.5 rounded-full bg-white shadow-sm" />
    </span>
  </button>
);

const FeatureState: React.FC<{ active: boolean; pendingLabel?: string }> = ({ active, pendingLabel }) => (
  <span className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-[10px] font-black uppercase tracking-wide ${pendingLabel ? 'border-amber-500/35 bg-amber-500/15 text-amber-900 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-200' : active ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]' : 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] text-[var(--app-text-muted)]'}`}>
    {pendingLabel || (active ? 'Ativado' : 'Desativado')}
  </span>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  section = 'general',
  org,
  setOrg,
  onLoadDemo,
  onResetAll,
  appThemeMode,
  setAppThemeMode,
  appThemePreference,
  followSystemTheme,
}) => {
  const isLight = appThemeMode === 'light';
  const [name, setName] = useState(org.name);
  const [businessType, setBusinessType] = useState<BusinessType>(() => normalizeBusinessType(org.business_type));
  const term = getBusinessTerminology(businessType);
  const [backupNotice, setBackupNotice] = useState('');
  const [ownerName, setOwnerName] = useState(org.owner_name || '');
  const [slug, setSlug] = useState(org.slug);
  const [phone, setPhone] = useState(org.phone);
  const [pixKey, setPixKey] = useState(org.pix_key || '');
  const [infinitePayHandle, setInfinitePayHandle] = useState(org.infinitepay_handle || '');
  const [pixHolder, setPixHolder] = useState(org.pix_holder || '');
  const [address, setAddress] = useState(org.address || '');
  const [city, setCity] = useState(org.city || '');
  const [state, setState] = useState(org.state || '');
  const [neighborhood, setNeighborhood] = useState(org.neighborhood || '');
  const [directoryVisible, setDirectoryVisible] = useState(org.directory_visible === true);
  const [directoryLatitude, setDirectoryLatitude] = useState<number | undefined>(org.directory_latitude);
  const [directoryLongitude, setDirectoryLongitude] = useState<number | undefined>(org.directory_longitude);
  const [directoryLocationMessage, setDirectoryLocationMessage] = useState('');
  const [openHour, setOpenHour] = useState(org.open_hour || '08:00');
  const [closeHour, setCloseHour] = useState(org.close_hour || '20:00');
  const [breakEnabled, setBreakEnabled] = useState(org.break_enabled === true);
  const [breakStart, setBreakStart] = useState(org.break_start || '12:00');
  const [breakEnd, setBreakEnd] = useState(org.break_end || '14:00');
  const [rotationEnabled, setRotationEnabled] = useState(org.rotation_enabled === true);
  const [closedPeriods, setClosedPeriods] = useState<BusinessClosurePeriod[]>(Array.isArray(org.closed_periods) ? org.closed_periods : []);
  const [closureDate, setClosureDate] = useState(localDateInputValue());
  const [closureMode, setClosureMode] = useState<'all_day' | 'morning' | 'afternoon' | 'custom'>('all_day');
  const [closureStart, setClosureStart] = useState(org.open_hour || '08:00');
  const [closureEnd, setClosureEnd] = useState(org.close_hour || '20:00');
  const [closureReason, setClosureReason] = useState('Fechado excepcionalmente');

  const resolveInitialTheme = (nextOrg: Organization) => {
    const matched = findModernPalette(nextOrg.theme_palette)
      || (nextOrg.theme_palette === 'custom' ? undefined : findModernPalette(nextOrg.primary_color));
    const untouchedDefault = !nextOrg.theme_palette && (!nextOrg.primary_color || ['#10b981', '#09184d', '#18d4c8', '#2f6bff', '#008cff'].includes(nextOrg.primary_color.toLowerCase()));
    const palette = matched || (untouchedDefault ? findModernPalette(DEFAULT_MODERN_PALETTE_ID) : undefined);
    return {
      paletteId: palette ? palette.id : 'custom',
      color: palette ? palette.primary : (nextOrg.primary_color || '#FFB020'),
    };
  };

  // A personalização visual da barbearia segue a regra de proporção 60-30-10.
  const initialThemeState = resolveInitialTheme(org);
  const [primaryColor, setPrimaryColor] = useState(initialThemeState.color);
  const [themePalette, setThemePalette] = useState<string>(initialThemeState.paletteId);

  const [coverImageUrl, setCoverImageUrl] = useState(org.cover_image_url || '');
  const [logoImageUrl, setLogoImageUrl] = useState(org.logo_image_url || '');
  const [galleryImages, setGalleryImages] = useState<PublicGalleryImage[]>(sanitizePublicGallery(org.public_gallery));
  const [socialLinks, setSocialLinks] = useState<Record<SocialLinkKey, string>>(() => {
    const links = sanitizeSocialLinks(org.social_links);
    return Object.fromEntries(SOCIAL_LINK_KEYS.map((key) => [key, links[key] || ''])) as Record<SocialLinkKey, string>;
  });
  const [tvEnabled, setTvEnabled] = useState(org.tv_enabled === true);
  const tvPaidEnabled = org.tv_paid_enabled === true;
  const tvTrialEndsAt = org.tv_trial_ends_at ? Date.parse(org.tv_trial_ends_at) : NaN;
  const tvTrialActive = Number.isFinite(tvTrialEndsAt) && tvTrialEndsAt > Date.now();
  const tvAccessEnabled = tvPaidEnabled || tvTrialActive;
  const [tvMediaType, setTvMediaType] = useState<'youtube' | 'spotify' | 'apple_music' | 'audio' | 'institutional'>(org.tv_media_type || (org.tv_youtube_url ? 'youtube' : 'institutional'));
  const [tvMediaUrl, setTvMediaUrl] = useState(org.tv_media_url || org.tv_youtube_url || '');
  const [tvVisualMode, setTvVisualMode] = useState<'player_queue' | 'brand_queue' | 'brand_products_queue'>(org.tv_visual_mode || 'player_queue');
  const [tvAnimations, setTvAnimations] = useState(org.tv_animations !== false);
  const [tvNotice, setTvNotice] = useState(org.tv_notice ?? 'Obrigado pela preferência. Aguarde seu atendimento e fique à vontade!');
  const [tvShowClientNames, setTvShowClientNames] = useState(org.tv_show_client_names === true);
  const [tvShowPrices, setTvShowPrices] = useState(org.tv_show_prices === true);
  const [tvSoundEnabled, setTvSoundEnabled] = useState(org.tv_sound_enabled !== false);
  const [tvSoundVolume, setTvSoundVolume] = useState(Math.min(100, Math.max(0, Number(org.tv_sound_volume ?? 70))));
  const [tvSoundStyle, setTvSoundStyle] = useState<'bell' | 'soft' | 'attention'>(org.tv_sound_style || 'bell');
  const [confirmTemplate, setConfirmTemplate] = useState(org.whatsapp_confirm_template ?? 'Olá {cliente}! Seu horário na {barbearia} está confirmado para {data} às {horario}. Serviço: {servico}. Valor: R$ {valor}.');
  const [reminderTemplate, setReminderTemplate] = useState(org.whatsapp_reminder_template ?? 'Olá {cliente}! Passando para lembrar do seu horário na {barbearia} em {data} às {horario}. Serviço: {servico}.');
  const [thanksTemplate, setThanksTemplate] = useState(org.whatsapp_thanks_template ?? 'Olá {cliente}! Obrigado por escolher a {barbearia}. Foi um prazer atender você. Até a próxima!');
  const [inactiveTemplate, setInactiveTemplate] = useState(org.whatsapp_inactive_template ?? 'Olá {cliente}! Sentimos sua falta na {barbearia}. Que tal reservar seu próximo horário?');
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(org.loyalty_enabled !== false);
  const [loyaltyTargetStamps, setLoyaltyTargetStamps] = useState(org.loyalty_target_stamps || 10);
  const [loyaltyRewardDescription, setLoyaltyRewardDescription] = useState(org.loyalty_reward_description ?? '1 Corte Grátis');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<'idle' | 'saving' | 'saved' | 'invalid' | 'error'>('idle');
  const [autoSaveError, setAutoSaveError] = useState('');
  const [closureError, setClosureError] = useState('');
  const savedSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tvSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCommittedOrgJsonRef = useRef<string>('');
  const publicClipboard = useClipboard();
  const mobileClipboard = useClipboard();
  const tvClipboard = useClipboard();
  const copiedLink = publicClipboard.copied;
  const copiedMobileLink = mobileClipboard.copied;
  const copiedTvLink = tvClipboard.copied;
  const [importJsonText, setImportJsonText] = useState('');
  const [showImportBox, setShowImportBox] = useState(false);
  const [notificationEnabled, setNotificationEnabled] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');
  const [isEnablingNotifications, setIsEnablingNotifications] = useState(false);
  const [isRestoringCloud, setIsRestoringCloud] = useState(false);
  const [cloudRestoreMessage, setCloudRestoreMessage] = useState('');
  const directoryHasRequiredLocation = Boolean(city.trim()) && BRAZIL_STATES.includes(state.toUpperCase());

  useEffect(() => {
    const incomingJson = JSON.stringify(org);
    if (incomingJson === lastCommittedOrgJsonRef.current) return;
    setName(org.name);
    setBusinessType(normalizeBusinessType(org.business_type));
    setOwnerName(org.owner_name || '');
    setSlug(org.slug);
    setPhone(org.phone);
    setPixKey(org.pix_key || '');
    setInfinitePayHandle(org.infinitepay_handle || '');
    setPixHolder(org.pix_holder || '');
    setAddress(org.address || '');
    setCity(org.city || '');
    setState(org.state || '');
    setNeighborhood(org.neighborhood || '');
    setDirectoryVisible(org.directory_visible === true);
    setDirectoryLatitude(org.directory_latitude);
    setDirectoryLongitude(org.directory_longitude);
    setOpenHour(org.open_hour || '08:00');
    setCloseHour(org.close_hour || '20:00');
    setBreakEnabled(org.break_enabled === true);
    setBreakStart(org.break_start || '12:00');
    setBreakEnd(org.break_end || '14:00');
    setRotationEnabled(org.rotation_enabled === true);
    setClosedPeriods(Array.isArray(org.closed_periods) ? org.closed_periods : []);
    const nextTheme = resolveInitialTheme(org);
    setPrimaryColor(nextTheme.color);
    setThemePalette(nextTheme.paletteId);
    setCoverImageUrl(org.cover_image_url || '');
    setLogoImageUrl(org.logo_image_url || '');
    setGalleryImages(sanitizePublicGallery(org.public_gallery));
    const nextSocialLinks = sanitizeSocialLinks(org.social_links);
    setSocialLinks(Object.fromEntries(SOCIAL_LINK_KEYS.map((key) => [key, nextSocialLinks[key] || ''])) as Record<SocialLinkKey, string>);
    setTvEnabled(org.tv_enabled === true);
    setTvMediaType(org.tv_media_type || (org.tv_youtube_url ? 'youtube' : 'institutional'));
    setTvMediaUrl(org.tv_media_url || org.tv_youtube_url || '');
    setTvVisualMode(org.tv_visual_mode || 'player_queue');
    setTvAnimations(org.tv_animations !== false);
    setTvNotice(org.tv_notice ?? 'Obrigado pela preferência. Aguarde seu atendimento e fique à vontade!');
    setTvShowClientNames(org.tv_show_client_names === true);
    setTvShowPrices(org.tv_show_prices === true);
    setTvSoundEnabled(org.tv_sound_enabled !== false);
    setTvSoundVolume(Math.min(100, Math.max(0, Number(org.tv_sound_volume ?? 70))));
    setTvSoundStyle(org.tv_sound_style || 'bell');
    setConfirmTemplate(org.whatsapp_confirm_template ?? 'Olá {cliente}! Seu horário na {barbearia} está confirmado para {data} às {horario}. Serviço: {servico}. Valor: R$ {valor}.');
    setReminderTemplate(org.whatsapp_reminder_template ?? 'Olá {cliente}! Passando para lembrar do seu horário na {barbearia} em {data} às {horario}. Serviço: {servico}.');
    setThanksTemplate(org.whatsapp_thanks_template ?? 'Olá {cliente}! Obrigado por escolher a {barbearia}. Foi um prazer atender você. Até a próxima!');
    setInactiveTemplate(org.whatsapp_inactive_template ?? 'Olá {cliente}! Sentimos sua falta na {barbearia}. Que tal reservar seu próximo horário?');
    setLoyaltyEnabled(org.loyalty_enabled !== false);
    setLoyaltyTargetStamps(org.loyalty_target_stamps || 10);
    setLoyaltyRewardDescription(org.loyalty_reward_description ?? getBusinessTerminology(org).loyaltyExample);
  }, [org]);

  useEffect(() => {
    let active = true;
    const inspect = async () => {
      const support = getPushSupportMessage();
      const subscribed = await getPushSubscriptionState();
      if (!active) return;
      setNotificationEnabled(subscribed);
      setNotificationMessage(subscribed ? 'Notificações ativas neste aparelho.' : support.message);
    };
    void inspect();
    return () => { active = false; };
  }, []);

  const publicLink = getClientBookingUrl(slug || org.slug);
  const tvLink = getTvDisplayUrl(slug || org.slug);
  const generateMobileSyncLink = () => getAdminAppUrl(window.location.pathname);

  const buildUpdatedOrg = (periods: BusinessClosurePeriod[] = closedPeriods): Organization => ({
    ...org,
    name: name.trim(),
    business_type: businessType,
    owner_name: ownerName.trim() || undefined,
    slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''),
    phone: phone.trim(),
    pix_key: pixKey.trim() || undefined,
    infinitepay_handle: infinitePayHandle.trim().replace(/^\$/, '') || undefined,
    pix_holder: pixHolder.trim() || undefined,
    address: address.trim() || undefined,
    city: city.trim() || undefined,
    state: BRAZIL_STATES.includes(state.toUpperCase()) ? state.toUpperCase() : undefined,
    neighborhood: neighborhood.trim() || undefined,
    directory_visible: directoryVisible && Boolean(city.trim()) && BRAZIL_STATES.includes(state.toUpperCase()),
    directory_latitude: Number.isFinite(directoryLatitude) ? directoryLatitude : undefined,
    directory_longitude: Number.isFinite(directoryLongitude) ? directoryLongitude : undefined,
    open_hour: openHour,
    close_hour: closeHour,
    break_enabled: breakEnabled,
    break_start: breakStart,
    break_end: breakEnd,
    rotation_enabled: rotationEnabled,
    closed_periods: periods,
    primary_color: primaryColor,
    theme_palette: themePalette,
    cover_image_url: coverImageUrl.trim() || undefined,
    logo_image_url: logoImageUrl.trim() || undefined,
    public_gallery: sanitizePublicGallery(galleryImages),
    social_links: sanitizeSocialLinks(socialLinks),
    loyalty_enabled: loyaltyEnabled,
    loyalty_target_stamps: loyaltyTargetStamps,
    loyalty_reward_description: loyaltyRewardDescription.trim(),
    tv_enabled: tvAccessEnabled && tvEnabled,
    tv_paid_enabled: tvPaidEnabled,
    tv_youtube_url: tvMediaType === 'youtube' ? (tvMediaUrl.trim() || undefined) : undefined,
    tv_media_type: tvMediaType,
    tv_media_url: tvMediaType === 'institutional' ? undefined : (tvMediaUrl.trim() || undefined),
    tv_visual_mode: tvMediaType === 'institutional' && tvVisualMode === 'player_queue' ? 'brand_products_queue' : tvVisualMode,
    tv_animations: tvAnimations,
    tv_notice: tvNotice.trim(),
    tv_show_client_names: tvShowClientNames,
    tv_show_prices: tvShowPrices,
    tv_sound_enabled: tvSoundEnabled,
    tv_sound_volume: tvSoundVolume,
    tv_sound_style: tvSoundStyle,
    whatsapp_confirm_template: confirmTemplate.trim(),
    whatsapp_reminder_template: reminderTemplate.trim(),
    whatsapp_thanks_template: thanksTemplate.trim(),
    whatsapp_inactive_template: inactiveTemplate.trim(),
  });

  const validateCurrentSettings = (): string => {
    if (section === 'appearance') {
      const invalidGalleryIndex = galleryImages.findIndex((image) => !isSafePublicUrl(image.image_url));
      if (invalidGalleryIndex >= 0) {
        return `Informe um link HTTPS válido na foto ${invalidGalleryIndex + 1} do carrossel.`;
      }
      const invalidSocialKey = SOCIAL_LINK_KEYS.find((key) => socialLinks[key].trim() && !isSafePublicUrl(socialLinks[key]));
      if (invalidSocialKey) {
        return 'Os links das redes sociais precisam começar com https:// e ser válidos.';
      }
    }

    if (section === 'general' && breakEnabled) {
      if (!breakStart || !breakEnd || breakStart >= breakEnd) {
        return 'Intervalo de descanso inválido: o horário final precisa ser depois do horário inicial.';
      }
      if (breakStart < openHour || breakEnd > closeHour) {
        return `O período de descanso precisa ficar dentro do horário de funcionamento ${term.prepositionDaDo}.`;
      }
    }

    return '';
  };

  const commitOrgUpdate = (nextOrg: Organization) => {
    lastCommittedOrgJsonRef.current = JSON.stringify(nextOrg);
    setOrg(nextOrg);
  };

  const autoSaveFingerprint = JSON.stringify([
    name, businessType, ownerName, slug, phone, pixKey, infinitePayHandle, pixHolder, address, city, state, neighborhood, directoryVisible, directoryLatitude, directoryLongitude,
    openHour, closeHour, breakEnabled, breakStart, breakEnd, rotationEnabled, closedPeriods,
    primaryColor, themePalette, coverImageUrl, logoImageUrl, galleryImages, socialLinks,
    loyaltyEnabled, loyaltyTargetStamps, loyaltyRewardDescription,
    tvEnabled, tvMediaType, tvMediaUrl, tvVisualMode, tvAnimations, tvNotice,
    tvShowClientNames, tvShowPrices, tvSoundEnabled, tvSoundVolume, tvSoundStyle,
    confirmTemplate, reminderTemplate, thanksTemplate, inactiveTemplate,
  ]);
  const lastAutoSaveFingerprintRef = useRef(autoSaveFingerprint);

  useEffect(() => {
    if (autoSaveFingerprint === lastAutoSaveFingerprintRef.current) return;
    lastAutoSaveFingerprintRef.current = autoSaveFingerprint;

    const validationError = validateCurrentSettings();
    if (validationError) {
      if (tvSyncTimerRef.current) clearTimeout(tvSyncTimerRef.current);
      setAutoSaveState('invalid');
      setAutoSaveError(validationError);
      setSavedSuccess(false);
      return;
    }

    setAutoSaveError('');
    const nextOrg = buildUpdatedOrg();
    if (JSON.stringify(nextOrg) === JSON.stringify(org)) return;

    commitOrgUpdate(nextOrg);
    setAutoSaveState('saving');

    if (tvSyncTimerRef.current) clearTimeout(tvSyncTimerRef.current);
    tvSyncTimerRef.current = setTimeout(async () => {
      const tvResult = await saveTvSettingsToCloud(nextOrg);
      if (!tvResult.ok) {
        setAutoSaveState('error');
        setAutoSaveError(tvResult.error || 'Alteração salva no painel, mas falhou ao atualizar a TV na nuvem.');
        return;
      }
      setAutoSaveState('saved');
      setSavedSuccess(true);
      if (savedSuccessTimerRef.current) clearTimeout(savedSuccessTimerRef.current);
      savedSuccessTimerRef.current = setTimeout(() => setSavedSuccess(false), 3000);
    }, 700);
  }, [autoSaveFingerprint, section]);

  useEffect(() => () => {
    if (savedSuccessTimerRef.current) clearTimeout(savedSuccessTimerRef.current);
    if (tvSyncTimerRef.current) clearTimeout(tvSyncTimerRef.current);
  }, []);

  const saveDirectoryLocation = () => {
    if (!navigator.geolocation) {
      setDirectoryLocationMessage('Este navegador não oferece localização.');
      return;
    }
    setDirectoryLocationMessage('Solicitando sua localização…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDirectoryLatitude(Number(coords.latitude.toFixed(6)));
        setDirectoryLongitude(Number(coords.longitude.toFixed(6)));
        setDirectoryLocationMessage('Localização salva para a busca por proximidade.');
      },
      () => setDirectoryLocationMessage('Não foi possível obter a localização. Autorize o acesso no navegador e tente novamente.'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 86_400_000 },
    );
  };

  const resolveClosureTimes = () => {
    if (closureMode === 'all_day') return { allDay: true, start: openHour, end: closeHour };
    if (closureMode === 'morning') {
      const end = breakEnabled && breakStart > openHour ? breakStart : (openHour < '12:00' ? '12:00' : closeHour);
      return { allDay: false, start: openHour, end };
    }
    if (closureMode === 'afternoon') {
      const start = breakEnabled && breakEnd < closeHour ? breakEnd : (openHour < '12:00' ? '12:00' : openHour);
      return { allDay: false, start, end: closeHour };
    }
    return { allDay: false, start: closureStart, end: closureEnd };
  };

  const handleAddClosure = () => {
    setClosureError('');
    if (!closureDate) {
      setClosureError('Escolha a data do fechamento.');
      return;
    }
    const { allDay, start, end } = resolveClosureTimes();
    if (!allDay) {
      if (!start || !end || start >= end) {
        setClosureError('Defina um período de fechamento válido (fim após o início).');
        return;
      }
      if (start < openHour || end > closeHour) {
        setClosureError('O fechamento excepcional precisa ficar dentro do horário normal de funcionamento.');
        return;
      }
    }

    const period: BusinessClosurePeriod = {
      id: `close-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: closureDate,
      start,
      end,
      all_day: allDay,
      reason: closureReason.trim() || 'Fechado excepcionalmente',
    };
    const next = [...closedPeriods, period].sort((a, b) => `${a.date}-${a.start || ''}`.localeCompare(`${b.date}-${b.start || ''}`));
    setClosedPeriods(next);
    commitOrgUpdate(buildUpdatedOrg(next));
    setSavedSuccess(true);
    setAutoSaveState('saved');
    appToast('Período de fechamento adicionado!');
    if (savedSuccessTimerRef.current) clearTimeout(savedSuccessTimerRef.current);
    savedSuccessTimerRef.current = setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleRemoveClosure = (id: string) => {
    const next = closedPeriods.filter((period) => period.id !== id);
    setClosedPeriods(next);
    commitOrgUpdate(buildUpdatedOrg(next));
    setSavedSuccess(true);
    setAutoSaveState('saved');
    appToast('Período reaberto!');
    if (savedSuccessTimerRef.current) clearTimeout(savedSuccessTimerRef.current);
    savedSuccessTimerRef.current = setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddGalleryImage = () => {
    if (galleryImages.length >= PUBLIC_GALLERY_LIMIT) return;
    setGalleryImages((items) => [
      ...items,
      { id: `gallery-${crypto.randomUUID()}`, image_url: '', caption: '', alt_text: '' },
    ]);
  };

  const updateGalleryImage = (id: string, field: 'image_url' | 'caption' | 'alt_text', value: string) => {
    setGalleryImages((items) => items.map((item) => item.id === id ? { ...item, [field]: value } : item));
  };

  const moveGalleryImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= galleryImages.length) return;
    setGalleryImages((items) => {
      const next = [...items];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeGalleryImage = (id: string) => {
    setGalleryImages((items) => items.filter((item) => item.id !== id));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationError = validateCurrentSettings();
    if (validationError) {
      setAutoSaveState('invalid');
      setAutoSaveError(validationError);
      void appAlert(validationError, { title: 'Revise os campos', tone: 'warning' });
      return;
    }

    if (tvSyncTimerRef.current) clearTimeout(tvSyncTimerRef.current);
    const nextOrg = buildUpdatedOrg();
    commitOrgUpdate(nextOrg);
    setAutoSaveState('saving');
    setAutoSaveError('');

    const tvResult = await saveTvSettingsToCloud(nextOrg);
    if (!tvResult.ok) {
      const errMsg = tvResult.error || 'As configurações foram alteradas no painel, mas não foi possível atualizar a TV na nuvem.';
      setAutoSaveState('error');
      setAutoSaveError(errMsg);
      void appAlert(errMsg, { title: 'Sincronização da TV', tone: 'warning' });
      return;
    }

    setAutoSaveState('saved');
    setSavedSuccess(true);
    appToast('Configurações salvas e sincronizadas!');
    if (savedSuccessTimerRef.current) clearTimeout(savedSuccessTimerRef.current);
    savedSuccessTimerRef.current = setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleEnableNotifications = async () => {
    setIsEnablingNotifications(true);
    setNotificationMessage('Ativando notificações...');
    const result = await enablePushNotifications();
    setIsEnablingNotifications(false);
    setNotificationEnabled(result.status === 'enabled');
    setNotificationMessage(result.message);
  };

  const handleRestoreCloudBackup = async () => {
    if (!await appConfirm('Restaurar o último backup da nuvem? Os dados atuais serão substituídos pelo snapshot de segurança mais recente.', { danger: true })) return;
    setIsRestoringCloud(true);
    setCloudRestoreMessage('');
    try {
      const data = await restoreLastCloudBackup();
      if (!data.org) throw new Error('Backup sem dados do estabelecimento.');
      localStorage.setItem('agendai_current_org', JSON.stringify(data.org));
      localStorage.setItem('agendai_all_orgs', JSON.stringify(data.savedOrgs || [data.org]));
      localStorage.setItem('agendai_services', JSON.stringify(data.services || []));
      localStorage.setItem('agendai_barbers', JSON.stringify(data.barbers || []));
      localStorage.setItem('agendai_appointments', JSON.stringify(data.appointments || []));
      localStorage.setItem('agendai_clients', JSON.stringify(data.clients || []));
      setCloudRestoreMessage('✅ Backup restaurado. Recarregando...');
      setTimeout(() => window.location.reload(), 700);
    } catch (error: any) {
      setCloudRestoreMessage(`⚠️ ${error?.message || 'Não foi possível restaurar o backup.'}`);
    } finally {
      setIsRestoringCloud(false);
    }
  };

  const handleCopyPublicLink = () => {
    void publicClipboard.copy(publicLink);
  };

  const handleCopyTvLink = () => {
    void tvClipboard.copy(tvLink);
  };

  const handleCopyMobileLink = () => {
    void mobileClipboard.copy(generateMobileSyncLink());
  };

  const handleExportBackup = async () => {
    const backup = {
      org,
      savedOrgs: readStoredArray('agendai_all_orgs'),
      services: readStoredArray('agendai_services'),
      barbers: readStoredArray('agendai_barbers'),
      appointments: readStoredArray('agendai_appointments'),
      clients: readStoredArray('agendai_clients'),
      exportedAt: new Date().toISOString(),
    };
    const fileName = `backup-${org.slug}-${new Date().toISOString().split('T')[0]}.json`;
    const file = new File([JSON.stringify(backup, null, 2)], fileName, { type: 'application/json' });

    // iPhone/iPad: a folha de compartilhamento deixa salvar em Arquivos sem o Safari
    // abrir uma pré-visualização que parece uma tela em branco.
    if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        setBackupNotice('Backup pronto. Escolha "Salvar em Arquivos" para guardá-lo.');
      } catch (error) {
        // Usuário cancelou a folha de compartilhamento: não é erro.
        if ((error as Error)?.name !== 'AbortError') setBackupNotice('Não foi possível compartilhar o backup. Tente novamente.');
      }
      return;
    }

    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice('Backup baixado. Confira em Downloads ou no app Arquivos.');
  };

  const handleImportBackup = () => {
    try {
      const parsed = JSON.parse(importJsonText);
      if (parsed.org) localStorage.setItem('agendai_current_org', JSON.stringify(parsed.org));
      if (parsed.savedOrgs) localStorage.setItem('agendai_all_orgs', JSON.stringify(parsed.savedOrgs));
      if (parsed.services) localStorage.setItem('agendai_services', JSON.stringify(parsed.services));
      if (parsed.barbers) localStorage.setItem('agendai_barbers', JSON.stringify(parsed.barbers));
      if (parsed.appointments) localStorage.setItem('agendai_appointments', JSON.stringify(parsed.appointments));
      if (parsed.clients) localStorage.setItem('agendai_clients', JSON.stringify(parsed.clients));
      localStorage.setItem('agendai_session_active', 'true');
      appToast('Backup restaurado! Atualizando...');
      window.setTimeout(() => window.location.reload(), 600);
    } catch {
      void appAlert('Formato de JSON de backup inválido. Verifique o arquivo selecionado.', { title: 'Erro ao importar backup', tone: 'error' });
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn max-w-5xl">
      {(publicClipboard.error || mobileClipboard.error || tvClipboard.error) && <p role="status" className="text-sm text-amber-500">{publicClipboard.error || mobileClipboard.error || tvClipboard.error}</p>}
      <div className="bg-[#121B2E] p-5 sm:p-6 rounded-3xl border border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            {section === 'appearance' ? <Palette className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" /> : <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />}
            {section === 'appearance' ? `Aparência ${term.prepositionDaDo}` : 'Perfil, Horários e Recursos'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {section === 'appearance'
              ? 'Personalize temas, cores, superfícies, cantos e confira o resultado antes de salvar.'
              : 'Atualize os dados do estabelecimento, horários, notificações, integrações e segurança.'}
          </p>
        </div>
      </div>

      {/* NOTIFICAÇÕES ANDROID / IOS */}
      {section === 'general' && (
      <div className="bg-[#121B2E] border border-slate-800 p-5 sm:p-6 rounded-3xl space-y-4 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Notificações de Novos Agendamentos</h3>
              <p className="text-xs text-slate-400 mt-1">
                Receba alerta do sistema no Android e no iPhone quando entrar um novo agendamento.
              </p>
            </div>
          </div>
          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${notificationEnabled ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' : 'bg-slate-900 text-slate-400 border-slate-700'}`}>
            {notificationEnabled ? 'ATIVAS' : 'DESATIVADAS'}
          </span>
        </div>

        <div className="bg-[#0B1120] border border-slate-800 rounded-2xl p-3.5 text-xs text-slate-300 flex gap-2.5">
          <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p>
            No iPhone/iPad, adicione o AgendAI à <strong className="text-white">Tela de Início</strong>, abra pelo ícone e faça login novamente. Depois toque no botão abaixo para permitir as notificações. No Android, Chrome/PWA pode ativar diretamente.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={handleEnableNotifications}
            disabled={isEnablingNotifications || notificationEnabled}
            className="px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isEnablingNotifications ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-4 h-4" />}
            {notificationEnabled ? 'Notificações Ativas' : 'Ativar Notificações neste Aparelho'}
          </button>
          <p className={`text-xs ${notificationEnabled ? 'text-emerald-400' : 'text-slate-400'}`}>{notificationMessage}</p>
        </div>
      </div>
      )}

      {/* PERSONALIZAÇÃO AVANÇADA DE TEMA E IDENTIDADE VISUAL */}
      <form onSubmit={handleSave} className="space-y-6">
        {(autoSaveError || autoSaveState === 'saving' || savedSuccess) && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
              autoSaveError
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {autoSaveError ? (
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" strokeWidth={2.25} />
              ) : autoSaveState === 'saving' ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin text-emerald-400" strokeWidth={2.25} />
              ) : (
                <Check className="w-4 h-4 shrink-0 text-emerald-400" strokeWidth={2.5} />
              )}
              <span className="truncate">
                {autoSaveError || (autoSaveState === 'saving' ? 'Salvando alterações automaticamente...' : 'Alterações salvas automaticamente')}
              </span>
            </div>
            {autoSaveError && (
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-amber-300"
              >
                Validar
              </button>
            )}
          </div>
        )}

        {section === 'appearance' && (
          <div className={`${isLight ? 'bg-white text-slate-800' : 'bg-[#1A1D23] text-white'} border border-[var(--app-border-color)] p-5 sm:p-7 rounded-[24px] space-y-7`}>
            <div className={`flex items-start gap-3 border-b border-[var(--app-border-color)] pb-5`}>
              <div className="w-10 h-10 rounded-[12px] bg-[var(--app-support-soft)] border border-[var(--app-border-color)] flex items-center justify-center text-[var(--app-text-primary)] shrink-0">
                <Palette className="w-5 h-5" strokeWidth={2} />
              </div>
              <div>
                <h3 className={`text-base font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>Aparência com regra 60-30-10</h3>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>60% fundo calmo, 30% suporte estrutural e 10% cor de destaque apenas nos botões principais.</p>
              </div>
            </div>

            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Layout className="w-4 h-4 text-[var(--app-text-muted)]" strokeWidth={2.25} />
                <h4 className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Tema do sistema</h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Tema do sistema">
                {[
                  { mode: 'system' as const, title: 'Automático', description: 'Acompanha este aparelho.', icon: Monitor },
                  { mode: 'dark' as const, title: 'Modo escuro', description: 'Foco e contraste para o dia a dia.', icon: Moon },
                  { mode: 'light' as const, title: 'Modo claro', description: 'Leitura leve em ambientes iluminados.', icon: Sun },
                ].map(({ mode, title, description, icon: Icon }) => {
                  const active = appThemePreference === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => mode === 'system' ? followSystemTheme() : setAppThemeMode(mode)}
                      className={`flex items-center gap-3 rounded-[16px] border p-3.5 text-left transition-all ${
                        active
                          ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] ring-1 ring-[var(--brand-color)]'
                          : isLight
                            ? 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] hover:bg-white'
                            : 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] hover:bg-[var(--app-surface-elevated)]'
                      }`}
                    >
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${mode === 'dark' ? 'bg-slate-800 text-slate-100' : mode === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-[linear-gradient(135deg,#f8fafc_50%,#0f172a_50%)] text-slate-700 ring-1 ring-black/10'}`}>
                        <Icon className="w-5 h-5" strokeWidth={2.25} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className={`block text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>{title}</strong>
                        <span className={`block mt-0.5 text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>{description}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                          active
                            ? 'border-[var(--brand-color)] bg-[var(--brand-color)]'
                            : 'border-[var(--app-border-strong)] bg-transparent'
                        }`}
                      >
                        {active && <span className="h-2 w-2 rounded-full bg-[var(--brand-contrast-color)]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>No modo automático, cada aparelho acompanha sua própria configuração de aparência.</p>
            </section>

            <section className="space-y-3 pt-5 border-t border-[var(--app-border-color)]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--app-text-muted)]" strokeWidth={2.25} />
                <h4 className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Animações</h4>
              </div>
              <MotionPreference />
            </section>

            {/* PALETAS 60-30-10 */}
            <section className="space-y-4 pt-5 border-t border-[var(--app-border-color)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--brand-accent-text)]" strokeWidth={2.25} />
                  <h4 className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>Paletas 60 · 30 · 10</h4>
                </div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--app-support-soft)] text-[var(--app-text-primary)] border border-[var(--app-border-color)]">
                  Regra de Proporção Visual
                </span>
              </div>
              <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Escolha uma paleta equilibrada em OKLCH: 60% superfície calma, 30% cor de suporte e 10% destaque nas ações principais.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5" role="radiogroup" aria-label="Paletas de Design Modernas">
                {MODERN_PALETTES.map((palette) => {
                  const isSelected = themePalette === palette.id;
                  return (
                    <button
                      key={palette.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        setPrimaryColor(palette.primary);
                        setThemePalette(palette.id);
                        applyAppTheme(appThemeMode, palette.primary, palette.id);
                      }}
                      className={`group relative flex flex-col p-3.5 rounded-[24px] border text-left transition-all duration-200 outline-none ${
                        isSelected
                          ? isLight
                            ? 'bg-white ring-2 scale-[1.01]'
                            : 'bg-[var(--app-surface-elevated)] ring-2 scale-[1.01]'
                          : isLight
                            ? 'bg-[var(--app-surface-dark)] border-[var(--app-border-color)] hover:bg-white'
                            : 'bg-[var(--app-surface-dark)] border-[var(--app-border-color)] hover:bg-[var(--app-surface-color)]'
                      }`}
                      style={{
                        borderColor: isSelected ? palette.accent : undefined,
                        boxShadow: isSelected ? `0 0 0 1px ${palette.accent}` : undefined,
                      }}
                    >
                      {/* Top Header */}
                      <div className="flex items-start justify-between mb-3 w-full gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className={`text-sm font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>{palette.name}</h5>
                            {palette.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--app-support-soft)] text-[var(--app-text-primary)] border border-[var(--app-border-color)]">
                                {palette.badge}
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>{palette.tagline}</p>
                        </div>
                        <div
                          aria-hidden="true"
                          className={`w-5 h-5 rounded-full flex items-center justify-center border-2 transition-all shrink-0 ${
                            isSelected
                              ? 'scale-105'
                              : isLight
                                ? 'border-black/25 bg-transparent'
                                : 'border-white/25 bg-transparent'
                          }`}
                          style={isSelected ? { borderColor: palette.accent, backgroundColor: palette.accent } : undefined}
                        >
                          {isSelected && (
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: getReadableTextColor(palette.accent) }}
                            />
                          )}
                        </div>
                      </div>

                      {/* 60% / 30% / 10% Proportion Bar */}
                      <div className="w-full rounded-[10px] overflow-hidden border border-[var(--app-border-color)] flex h-7 mb-2.5" aria-hidden="true">
                        <span
                          className="w-[60%] h-full flex items-center pl-2 text-[10px] font-bold"
                          style={{
                            backgroundColor: palette.colors[0],
                            color: getReadableTextColor(palette.colors[0]),
                          }}
                        >
                          60%
                        </span>
                        <span
                          className="w-[30%] h-full flex items-center justify-center text-[10px] font-bold"
                          style={{
                            backgroundColor: palette.colors[1],
                            color: getReadableTextColor(palette.colors[1]),
                          }}
                        >
                          30%
                        </span>
                        <span
                          className="w-[10%] h-full"
                          style={{ backgroundColor: palette.colors[2] }}
                        />
                      </div>

                      {/* Swatches + Hex Codes */}
                      <div className={`w-full rounded-[10px] px-2.5 py-1.5 flex items-center justify-between text-[10px] font-mono font-semibold border border-[var(--app-border-color)] ${
                        isLight ? 'bg-black/[0.03] text-slate-700' : 'bg-white/[0.04] text-slate-300'
                      }`}>
                        {palette.colors.map((hex, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                            {hex.replace('#', '').toUpperCase()}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* LIVE PREVIEW BANNER (60-30-10) */}
              <div className="mt-4 p-3.5 rounded-[20px] border border-[var(--app-border-color)] bg-[var(--app-bg-color)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--brand-accent-text)]" strokeWidth={2.25} />
                    Proporção 60 · 30 · 10 ativa
                  </span>
                  <span className={`text-[11px] font-mono ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Destaque (10%): <strong className={isLight ? 'text-slate-900' : 'text-white'}>{primaryColor.toUpperCase()}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <span className="px-3 py-2 rounded-[10px] text-xs font-semibold border border-[var(--app-border-color)] bg-[var(--app-surface-color)] text-[var(--app-text-primary)]">
                    60% Fundo calmo
                  </span>
                  <span className="px-3 py-2 rounded-[10px] text-xs font-semibold bg-[var(--app-support-surface)] text-[var(--app-support-ink)]">
                    30% Suporte
                  </span>
                  <span
                    className="brand-button-primary px-4 py-2 rounded-[10px] text-xs font-bold inline-flex items-center gap-2 select-none"
                  >
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                    10% Ação principal
                  </span>
                </div>
              </div>

              {/* CORES CLÁSSICAS & PERSONALIZADA (10% ACCENT) */}
              <div className="pt-4 border-t border-[var(--app-border-color)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h5 className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Cor personalizada nos 10% de destaque</h5>
                  <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>Mantém 60% fundo calmo e 30% suporte</span>
                </div>
                <div className="flex flex-wrap items-center gap-3" role="radiogroup" aria-label="Cores sólidas">
                  {[
                    { name: 'Âmbar', value: '#FFB020' },
                    { name: 'Azul', value: '#2296F3' },
                    { name: 'Coral', value: '#FF6B5A' },
                    { name: 'Menta', value: '#5EF0B8' },
                    { name: 'Roxo', value: '#7255F6' },
                    { name: 'Laranja', value: '#FF7A00' },
                    { name: 'Verde', value: '#10B981' },
                  ].map(({ name, value }) => {
                    const active = primaryColor.toLowerCase() === value.toLowerCase() && themePalette === 'custom';
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        title={name}
                        aria-label={`Usar ${name} nos botões principais`}
                        aria-checked={active}
                        onClick={() => {
                          setPrimaryColor(value);
                          setThemePalette('custom');
                          applyAppTheme(appThemeMode, value, 'custom');
                        }}
                        className={`flex h-10 w-10 items-center justify-center rounded-full border-4 transition-transform hover:scale-105 focus:outline-none ${
                          active
                            ? isLight ? 'border-slate-800 scale-105 shadow-md' : 'border-white scale-105 shadow-md'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: value }}
                      >
                        {active && <span className="h-3 w-3 rounded-full" style={{ backgroundColor: getReadableTextColor(value) }} />}
                      </button>
                    );
                  })}

                  {/* Custom Hex Input */}
                  <div className="flex items-center gap-2 pl-2 border-l border-[var(--app-border-color)]">
                    <label htmlFor="custom-color-picker" className={`text-xs font-mono ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      Hex:
                    </label>
                    <input
                      id="custom-color-picker"
                      type="color"
                      value={primaryColor.startsWith('#') && primaryColor.length === 7 ? primaryColor : '#FFB020'}
                      onChange={(e) => {
                        setPrimaryColor(e.target.value);
                        setThemePalette('custom');
                        applyAppTheme(appThemeMode, e.target.value, 'custom');
                      }}
                      className="w-9 h-9 rounded-xl border border-[var(--app-border-color)] bg-transparent cursor-pointer"
                      title="Escolher cor personalizada"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPrimaryColor(val);
                        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                          setThemePalette('custom');
                          applyAppTheme(appThemeMode, val, 'custom');
                        }
                      }}
                      placeholder="#FFB020"
                      maxLength={7}
                      className={`w-24 border rounded-xl px-2.5 py-1.5 text-xs font-mono uppercase focus:outline-none ${
                        isLight
                          ? 'bg-white border-[var(--app-border-color)] text-slate-900 focus:border-[var(--brand-color)]'
                          : 'bg-[var(--app-surface-dark)] border-[var(--app-border-color)] text-white focus:border-[var(--brand-color)]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}


        {/* PERFIL DO ESTABELECIMENTO */}
        <div className="bg-[#121B2E] p-5 sm:p-8 rounded-3xl border border-slate-800 space-y-5">
          <h3 className="text-base font-bold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            {section === 'appearance' ? <ImageIcon className="w-5 h-5 text-cyan-300" /> : <Building2 className="w-5 h-5 text-emerald-400" />}
            {section === 'appearance' ? 'Identidade Visual e Página Pública' : 'Perfil do Estabelecimento'}
          </h3>

          {section === 'general' && (
          <>
          <div>
            <span className="block text-xs font-semibold text-slate-300 mb-2">Tipo de Estabelecimento</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de estabelecimento">
              {BUSINESS_TYPE_OPTIONS.map((option) => {
                const selected = businessType === option.id;
                const Icon = option.id === 'salon' ? Sparkles : Scissors;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      const nextType = option.id;
                      setBusinessType(nextType);
                      const nextDefaultReward = getBusinessTerminology(nextType).loyaltyExample;
                      const prevDefaultReward = getBusinessTerminology(businessType).loyaltyExample;
                      if (!loyaltyRewardDescription.trim() || loyaltyRewardDescription.trim() === prevDefaultReward) {
                        setLoyaltyRewardDescription(nextDefaultReward);
                      }
                    }}
                    className={`text-left rounded-[14px] border p-3.5 transition-all ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/10 text-white'
                        : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold">
                      <Icon className={`w-4 h-4 ${selected ? 'text-emerald-400' : 'text-slate-400'}`} strokeWidth={2.25} />
                      {option.label}
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-400">{option.description}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Adapta automaticamente os textos do painel, da página do cliente e a categoria no diretório público.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-field-1" className="block text-xs font-semibold text-slate-300 mb-1.5">Nome {term.prepositionDaDo} *</label>
              <input id="settings-field-1" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder={term.namePlaceholder} className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="settings-field-2" className="block text-xs font-semibold text-slate-300 mb-1.5">Nome do Responsável</label>
              <input id="settings-field-2" type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Ex: Felipe Mateus" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
          </div>

          <div>
            <label htmlFor="settings-field-3" className="block text-xs font-semibold text-slate-300 mb-1.5">Link / Slug {term.prepositionDaDo}</label>
            <input id="settings-field-3" type="text" required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-emerald-400 focus:border-emerald-500 focus:outline-none font-mono" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-field-4" className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-emerald-400" /> WhatsApp {term.prepositionDaDo} *</label>
              <input id="settings-field-4" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(84) 99999-0000" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="settings-field-5" className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-emerald-400" /> Endereço Físico</label>
              <input id="settings-field-5" type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua Central, 120 - Centro" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-4">
            <label htmlFor="settings-infinitepay-handle" className="block text-xs font-bold text-slate-200">InfinitePay · InfiniteTag</label>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Opcional. Habilite o Checkout Integrado na InfinitePay e informe sua tag sem o $. O cliente poderá pagar os produtos na página pública.</p>
            <input id="settings-infinitepay-handle" value={infinitePayHandle} onChange={event => setInfinitePayHandle(event.target.value.replace(/^\$/, '').replace(/\s/g, ''))} placeholder="sua-infinite-tag" autoComplete="off" className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            <a href="https://www.infinitepay.io/checkout-documentacao" target="_blank" rel="noreferrer" className="mt-2 inline-block text-[11px] font-semibold text-cyan-300 underline">Ver documentação do Checkout Integrado</a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px_minmax(0,1fr)] gap-4">
            <div>
              <label htmlFor="settings-directory-city" className="block text-xs font-semibold text-slate-300 mb-1.5">Cidade</label>
              <input id="settings-directory-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex: Natal" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="settings-directory-state" className="block text-xs font-semibold text-slate-300 mb-1.5">UF</label>
              <select id="settings-directory-state" value={state} onChange={(e) => setState(e.target.value)} className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"><option value="">UF</option>{BRAZIL_STATES.map((item) => <option key={item} value={item}>{item}</option>)}</select>
            </div>
            <div>
              <label htmlFor="settings-directory-neighborhood" className="block text-xs font-semibold text-slate-300 mb-1.5">Bairro</label>
              <input id="settings-directory-neighborhood" type="text" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Ex: Tirol" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
          </div>
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/[.06] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="block text-sm font-bold text-emerald-100">Exibir no diretório público do AgendAI</span>
                <FeatureState active={directoryVisible && directoryHasRequiredLocation} pendingLabel={directoryVisible && !directoryHasRequiredLocation ? 'Informe cidade e UF' : undefined} />
              </div>
              <span className="mt-1 block text-xs leading-relaxed text-slate-400">Clientes poderão encontrar o nome, cidade, bairro, endereço e logo {term.prepositionDaDo} e abrir sua página de agendamento. Preencha cidade e UF para ativar.</span>
            </div>
            <SettingsToggle
              checked={directoryVisible}
              onClick={() => setDirectoryVisible((value) => !value)}
              label="exibição no diretório público"
              disabled={!directoryVisible && !directoryHasRequiredLocation}
              disabledLabel="Informe cidade e UF para ativar a exibição no diretório público"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-[#0B1120] px-4 py-3">
            <button type="button" onClick={saveDirectoryLocation} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 text-xs font-bold text-[var(--app-text-primary)] transition hover:bg-cyan-400/20"><LocateFixed className="h-4 w-4" strokeWidth={2.25} /> Usar localização atual</button>
            <span className="text-xs text-slate-400">{directoryLocationMessage || (Number.isFinite(directoryLatitude) && Number.isFinite(directoryLongitude) ? 'Localização já configurada para busca por proximidade.' : 'Necessária para aparecer nos resultados próximos ao cliente.')}</span>
          </div>
          {directoryVisible && (!city.trim() || !BRAZIL_STATES.includes(state.toUpperCase())) && <p className="text-xs text-amber-300">Para publicar no diretório, informe a cidade e selecione uma UF válida.</p>}
          </>
          )}

          {section === 'appearance' && (
          <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-field-6" className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5 text-emerald-400" /> Imagem de capa da página do cliente</label>
              <input id="settings-field-6" type="url" value={coverImageUrl} onChange={(e) => setCoverImageUrl(e.target.value)} placeholder="https://.../foto-da-barbearia.jpg" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
              <p className="text-[10px] text-slate-500 mt-1.5">Opcional. Uma imagem horizontal deixa a página pública com aparência de vitrine profissional.</p>
            </div>
            <div>
              <label htmlFor="settings-field-7" className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5 text-cyan-400" /> Logo do estabelecimento</label>
              <input id="settings-field-7" type="url" value={logoImageUrl} onChange={(e) => setLogoImageUrl(e.target.value)} placeholder="https://.../logo.png" className="w-full bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none" />
              <p className="text-[10px] text-slate-500 mt-1.5">Usado no modo institucional da TV. Prefira PNG com fundo transparente.</p>
            </div>
          </div>

          <div className="bg-[#0B1120] p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4 text-cyan-300" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Carrossel da página pública</h4>
                  <p className="text-[10px] text-slate-500 mt-1">Adicione até {PUBLIC_GALLERY_LIMIT} fotos. A ordem abaixo será a mesma exibida para os clientes.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAddGalleryImage}
                disabled={galleryImages.length >= PUBLIC_GALLERY_LIMIT}
                className="px-3 py-2 rounded-xl bg-cyan-400 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1.5 disabled:opacity-40 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar foto
              </button>
            </div>

            {galleryImages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 px-4 py-6 text-center">
                <ImageIcon className="w-7 h-7 text-slate-700 mx-auto" />
                <p className="text-xs font-semibold text-slate-300 mt-2">Nenhuma foto no carrossel</p>
                <p className="text-[10px] text-slate-500 mt-1">A página pública continua funcionando normalmente com a capa atual.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {galleryImages.map((image, index) => (
                  <div key={image.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="w-full sm:w-32 aspect-[16/9] sm:aspect-[4/3] rounded-xl overflow-hidden border border-slate-700 bg-slate-950 flex items-center justify-center shrink-0">
                        {isSafePublicUrl(image.image_url) ? (
                          <img src={image.image_url} alt="Prévia da foto" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-6 h-6 text-slate-700" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300">Foto {index + 1}</span>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => moveGalleryImage(index, -1)} disabled={index === 0} aria-label={`Mover foto ${index + 1} para cima`} title="Mover para cima" className="w-8 h-8 rounded-lg border border-slate-700 flex items-center justify-center text-slate-300 disabled:opacity-30 min-w-[44px] min-h-[44px]"><ArrowUp className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => moveGalleryImage(index, 1)} disabled={index === galleryImages.length - 1} aria-label={`Mover foto ${index + 1} para baixo`} title="Mover para baixo" className="w-8 h-8 rounded-lg border border-slate-700 flex items-center justify-center text-slate-300 disabled:opacity-30 min-w-[44px] min-h-[44px]"><ArrowDown className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => removeGalleryImage(image.id)} aria-label={`Excluir foto ${index + 1}`} title="Excluir foto" className="w-8 h-8 rounded-lg border border-rose-500/25 bg-rose-500/10 flex items-center justify-center text-rose-300 min-w-[44px] min-h-[44px]"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                        <input type="url" required value={image.image_url} onChange={(e) => updateGalleryImage(image.id, 'image_url', e.target.value)} placeholder="https://.../ambiente.jpg" className="w-full bg-[#0B1120] border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <input type="text" maxLength={120} value={image.caption || ''} onChange={(e) => updateGalleryImage(image.id, 'caption', e.target.value)} placeholder="Legenda opcional" className="w-full bg-[#0B1120] border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none" />
                          <input type="text" maxLength={160} value={image.alt_text || ''} onChange={(e) => updateGalleryImage(image.id, 'alt_text', e.target.value)} placeholder="Descrição da imagem (acessibilidade)" className="w-full bg-[#0B1120] border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-slate-800 pt-5 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2"><Share2 className="w-4 h-4 text-emerald-400" /> Redes sociais e links públicos</h4>
                <p className="text-[10px] text-slate-500 mt-1">Preencha apenas os canais que deseja mostrar. Os botões ficam visíveis abaixo do carrossel.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SOCIAL_LINK_FIELDS.map(({ key, label, placeholder, icon: Icon }) => (
                  <label key={key} className="block">
                    <span className="text-[11px] font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5"><Icon className="w-3.5 h-3.5 text-emerald-400" /> {label}</span>
                    <input type="url" value={socialLinks[key]} onChange={(e) => setSocialLinks((links) => ({ ...links, [key]: e.target.value }))} placeholder={placeholder} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none" />
                  </label>
                ))}
              </div>
            </div>
          </div>
          </>
          )}

          {section === 'general' && (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0B1120] p-3.5 sm:p-4 rounded-2xl border border-slate-800">
            <div>
              <label htmlFor="settings-field-8" className="block text-xs font-semibold text-slate-300 mb-1.5">Chave Pix do Estabelecimento</label>
              <input id="settings-field-8" type="text" value={pixKey} onChange={(e) => setPixKey(e.target.value)} placeholder="CPF, CNPJ, telefone, e-mail ou chave aleatória" className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
              <p className="text-[10px] text-slate-500 mt-1">Essa chave será incluída automaticamente na mensagem de confirmação enviada ao cliente.</p>
            </div>
            <div>
              <label htmlFor="settings-field-9" className="block text-xs font-semibold text-slate-300 mb-1.5">Titular do Pix</label>
              <input id="settings-field-9" type="text" value={pixHolder} onChange={(e) => setPixHolder(e.target.value)} placeholder={name || 'Nome do estabelecimento'} className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-4 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
            </div>
          </div>

          {/* PROGRAMA DE CARTÃO FIDELIDADE DIGITAL */}
          <div className="bg-[#0B1120] p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-400/5 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-300">
                    <Gift className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="block text-sm text-white">Cartão Fidelidade Digital ("A cada X cortes ganhe 1 grátis")</strong>
                    <span className="block text-xs text-slate-400 mt-0.5">
                      Carimba automaticamente o cartão do cliente ao concluir cada atendimento e libera o prêmio configurado.
                    </span>
                  </div>
                </div>
              </div>
              <SettingsToggle 
                checked={loyaltyEnabled} 
                onClick={() => setLoyaltyEnabled((value) => !value)} 
                label="Cartão Fidelidade Digital" 
              />
            </div>

            {loyaltyEnabled && (
              <div className="space-y-4 pt-1 animate-fadeIn">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-400" />
                      Meta de Carimbos (Cortes para o prêmio)
                    </label>
                    <div className="flex items-center gap-2">
                      {[5, 8, 10, 12].map((num) => (
                        <button
                          key={num}
                          type="button"
                          aria-pressed={loyaltyTargetStamps === num}
                          onClick={() => setLoyaltyTargetStamps(num)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                            loyaltyTargetStamps === num
                              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-400/20'
                              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                          }`}
                        >
                          {num} {term.isSalon ? 'atendimentos' : 'cortes'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-emerald-400" />
                      Nome da Recompensa
                    </label>
                    <input
                      type="text"
                      value={loyaltyRewardDescription}
                      onChange={(e) => setLoyaltyRewardDescription(e.target.value)}
                      placeholder={term.isSalon ? 'Ex: 1 Serviço Grátis ou Hidratação Grátis' : 'Ex: 1 Corte Grátis ou Barba Grátis'}
                      className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-4 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">Exibido nos cartões dos clientes e na página pública de agendamento.</p>
                  </div>
                </div>

                {/* PRÉVIA DO CARTÃO FIDELIDADE */}
                <div className="pt-2 border-t border-slate-800/80">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Prévia do Cartão Digital</p>
                  <LoyaltyCardWidget
                    client={{ name: 'Cliente Demonstração', loyalty_stamps: Math.min(3, loyaltyTargetStamps - 1), total_visits: 3 }}
                    org={{ loyalty_enabled: loyaltyEnabled, loyalty_target_stamps: loyaltyTargetStamps, loyalty_reward_description: loyaltyRewardDescription }}
                    compact
                  />
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#0B1120] p-3.5 sm:p-4 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><strong className="block text-xs text-white">Ativar rodízio de profissionais</strong><FeatureState active={rotationEnabled} /></div>
                <span className="block text-[11px] text-slate-400 mt-1">Nos encaixes, o AgendAI sugere quem tem menos atendimentos no dia e alterna empates com justiça.</span>
              </div>
              <SettingsToggle checked={rotationEnabled} onClick={() => setRotationEnabled((value) => !value)} label="rodízio de profissionais" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label htmlFor="settings-field-10" className="block text-xs font-medium text-slate-400 mb-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-emerald-400" /> Horário Abertura</label>
                <input id="settings-field-10" type="time" value={openHour} onChange={(e) => setOpenHour(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none font-mono" />
              </div>
              <div>
                <label htmlFor="settings-field-11" className="block text-xs font-medium text-slate-400 mb-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-emerald-400" /> Horário Fechamento</label>
                <input id="settings-field-11" type="time" value={closeHour} onChange={(e) => setCloseHour(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none font-mono" />
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-white">Descanso / Horário de Almoço</p><FeatureState active={breakEnabled} /></div>
                  <p className="text-[10px] text-slate-500 mt-0.5">Ao ativar, nenhum cliente poderá agendar dentro desse intervalo.</p>
                </div>
                <SettingsToggle checked={breakEnabled} onClick={() => setBreakEnabled((value) => !value)} label="descanso e horário de almoço" />
              </div>

              {breakEnabled && (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 animate-fadeIn">
                  <div>
                    <label htmlFor="settings-field-12" className="block text-xs font-medium text-slate-400 mb-1">Início do descanso</label>
                    <input id="settings-field-12" type="time" value={breakStart} onChange={(e) => setBreakStart(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none font-mono" />
                  </div>
                  <div>
                    <label htmlFor="settings-field-13" className="block text-xs font-medium text-slate-400 mb-1">Fim do descanso</label>
                    <input id="settings-field-13" type="time" value={breakEnd} onChange={(e) => setBreakEnd(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none font-mono" />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-800 pt-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center shrink-0">
                  <CalendarOff className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Fechamento excepcional</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Use quando não abrir em um dia ou período específico. A página pública informa o cliente e bloqueia esses horários automaticamente.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400">Data</span>
                  <input type="date" value={closureDate} onChange={(e) => setClosureDate(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400">Motivo exibido ao cliente</span>
                  <input type="text" value={closureReason} onChange={(e) => setClosureReason(e.target.value)} placeholder="Ex: Fechado excepcionalmente" className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none" />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  ['all_day', 'Dia inteiro'],
                  ['morning', 'Manhã'],
                  ['afternoon', 'Tarde'],
                  ['custom', 'Personalizado'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      const nextMode = value as 'all_day' | 'morning' | 'afternoon' | 'custom';
                      setClosureMode(nextMode);
                      if (nextMode === 'custom') {
                        setClosureStart(openHour);
                        setClosureEnd(closeHour);
                      }
                    }}
                    className={`px-3 py-2 rounded-xl border text-[10px] font-bold transition-colors ${closureMode === value ? 'bg-amber-400/15 border-amber-400/35 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {closureMode === 'custom' && (
                <div className="grid grid-cols-2 gap-3 animate-fadeIn">
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-400">Fechar a partir de</span>
                    <input type="time" value={closureStart} onChange={(e) => setClosureStart(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white font-mono focus:border-amber-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-400">Reabrir às</span>
                    <input type="time" value={closureEnd} onChange={(e) => setClosureEnd(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white font-mono focus:border-amber-400 focus:outline-none" />
                  </label>
                </div>
              )}

              {closureError && (
                <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200">
                  {closureError}
                </p>
              )}

              <button type="button" onClick={handleAddClosure} className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-2 transition-colors">
                <CalendarOff className="w-4 h-4" /> Fechar este período
              </button>

              {closedPeriods.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500 font-bold">Fechamentos cadastrados</p>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {closedPeriods.slice().sort((a, b) => `${a.date}-${a.start || ''}`.localeCompare(`${b.date}-${b.start || ''}`)).map((period) => (
                      <div key={period.id} className="rounded-xl border border-amber-400/15 bg-amber-400/5 px-3 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">{formatClosureDate(period.date)} • {period.all_day ? 'Dia inteiro' : `${period.start}–${period.end}`}</p>
                          <p className="text-[10px] text-amber-200/80 truncate mt-0.5">{period.reason || 'Fechado excepcionalmente'}</p>
                        </div>
                        <button type="button" onClick={() => handleRemoveClosure(period.id)} className="p-2 rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 shrink-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center" title="Reabrir/remover fechamento">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="settings-tv-panel bg-[var(--app-surface-color)] p-4 sm:p-5 rounded-[24px] border border-[var(--app-border-color)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center shrink-0"><Tv2 className="w-5 h-5 text-cyan-300" /></div>
                <div>
                  <div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-bold text-white">Modo TV • Painel de Espera</h4><FeatureState active={tvEnabled} /></div>
                  <p className="text-[11px] text-slate-400 mt-1">Abra um link exclusivo na Smart TV, TV Box ou computador da recepção. O painel mostra somente dados próprios para exibição pública.</p>
                </div>
              </div>
              {tvAccessEnabled ? (
                <SettingsToggle checked={tvEnabled} onClick={() => setTvEnabled((value) => !value)} label="modo TV" />
              ) : (
                <a href="https://wa.me/5584981937580?text=Ol%C3%A1!%20Quero%20ativar%20o%20AgendAI%20TV%20por%20R%24%2035%2C00." target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-[12px] border border-amber-600/35 bg-amber-500/15 px-3 text-xs font-black text-amber-900 hover:bg-amber-500/20 dark:border-amber-300/30 dark:bg-amber-300/10 dark:text-amber-200 transition-colors">Ativar por R$ 35,00</a>
              )}
            </div>

            {!tvAccessEnabled && (
              <div className="rounded-[12px] border border-amber-600/30 bg-amber-500/15 px-3 py-2.5 text-[11px] font-medium text-amber-900 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-100">
                Teste grátis encerrado. Recurso pago: R$ 35,00. Solicite a ativação pelo WhatsApp do administrador.
              </div>
            )}
            {tvTrialActive && !tvPaidEnabled && <div className="rounded-[12px] border border-emerald-600/30 bg-emerald-500/10 px-3 py-2.5 text-[11px] font-medium text-emerald-900 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-100">Teste grátis ativo até {new Date(tvTrialEndsAt).toLocaleDateString('pt-BR')}.</div>}

            <div className="rounded-2xl border border-slate-700/70 bg-slate-950/45 p-4 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-400/20 flex items-center justify-center shrink-0"><Music2 className="w-4 h-4 text-violet-300" /></div>
                <div>
                  <strong className="block text-xs text-white">Mídia da recepção</strong>
                  <span className="block text-[10px] text-slate-500 mt-0.5">Use YouTube, Spotify, Apple Music, um áudio direto ou deixe a TV somente no modo institucional.</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">Fonte da mídia</span>
                  <select
                    value={tvMediaType}
                    onChange={(e) => {
                      const value = e.target.value as 'youtube' | 'spotify' | 'apple_music' | 'audio' | 'institutional';
                      setTvMediaType(value);
                      if (value === 'institutional' && tvVisualMode === 'player_queue') setTvVisualMode('brand_products_queue');
                    }}
                    className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="youtube">YouTube</option>
                    <option value="spotify">Spotify</option>
                    <option value="apple_music">Apple Music</option>
                    <option value="audio">Áudio / rádio por URL</option>
                    <option value="institutional">Sem mídia • Institucional</option>
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">Visual da TV</span>
                  <select
                    value={tvVisualMode}
                    onChange={(e) => setTvVisualMode(e.target.value as 'player_queue' | 'brand_queue' | 'brand_products_queue')}
                    className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="player_queue" disabled={tvMediaType === 'institutional'}>Player grande + fila</option>
                    <option value="brand_queue">Logo da empresa + fila</option>
                    <option value="brand_products_queue">Player + produtos + fila</option>
                  </select>
                </label>
              </div>

              {tvMediaType !== 'institutional' && (
                <label className="space-y-1.5 block animate-fadeIn">
                  <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    {tvMediaType === 'youtube' ? <Youtube className="w-3.5 h-3.5 text-rose-400" /> : <Music2 className="w-3.5 h-3.5 text-violet-300" />}
                    {tvMediaType === 'youtube' ? 'Link do vídeo ou playlist' : tvMediaType === 'spotify' ? 'Link do Spotify' : tvMediaType === 'apple_music' ? 'Link do Apple Music' : 'URL direta do áudio ou rádio'}
                  </span>
                  <input
                    type="url"
                    value={tvMediaUrl}
                    onChange={(e) => setTvMediaUrl(e.target.value)}
                    placeholder={tvMediaType === 'youtube' ? 'https://youtube.com/playlist?list=...' : tvMediaType === 'spotify' ? 'https://open.spotify.com/playlist/...' : tvMediaType === 'apple_music' ? 'https://music.apple.com/br/playlist/...' : 'https://servidor.com/radio.mp3'}
                    className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                  <span className="block text-[10px] text-slate-500">
                    {tvMediaType === 'audio'
                      ? 'Use o endereço direto do stream de áudio. Links de páginas de portais como Radios.com.br não são arquivos de áudio e não tocam no player.'
                      : 'Spotify/Apple Music podem pedir um toque inicial no player.'}
                  </span>
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button type="button" onClick={() => setTvAnimations((value) => !value)} aria-pressed={tvAnimations} aria-label={`${tvAnimations ? 'Desativar' : 'Ativar'} cards animados`} className={`min-h-16 p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ${tvAnimations ? 'border-violet-400/30 bg-violet-400/10' : 'border-slate-700 bg-slate-900/70'}`}>
                  <span className="flex min-w-0 items-center gap-3">
                  <Sparkles className={`w-4 h-4 ${tvAnimations ? 'text-violet-300' : 'text-slate-500'}`} />
                  <span><strong className="block text-xs text-white">Cards animados</strong><span className="block text-[10px] text-slate-500 mt-0.5">Alterna destaques e produtos suavemente na tela.</span></span>
                  </span>
                  <FeatureState active={tvAnimations} />
                </button>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">Aviso exibido na TV</span>
                  <textarea rows={3} value={tvNotice} onChange={(e) => setTvNotice(e.target.value)} placeholder="Ex: Aproveite nosso café enquanto aguarda seu atendimento." className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none resize-y" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" onClick={() => setTvShowClientNames((value) => !value)} aria-pressed={tvShowClientNames} aria-label={`${tvShowClientNames ? 'Desativar' : 'Ativar'} exibição de nome abreviado`} className={`min-h-16 p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${tvShowClientNames ? 'border-cyan-400/30 bg-cyan-400/10' : 'border-slate-700 bg-slate-900/70'}`}>
                <span className="flex min-w-0 items-center gap-3">{tvShowClientNames ? <Eye className="w-4 h-4 shrink-0 text-cyan-300" /> : <EyeOff className="w-4 h-4 shrink-0 text-slate-500" />}
                <span><strong className="block text-xs text-white">Mostrar nome abreviado</strong><span className="block text-[10px] text-slate-500 mt-0.5">Exibe “João M.”. Desativado mostra “Cliente 01”.</span></span></span>
                <FeatureState active={tvShowClientNames} />
              </button>
              <button type="button" onClick={() => setTvShowPrices((value) => !value)} aria-pressed={tvShowPrices} aria-label={`${tvShowPrices ? 'Desativar' : 'Ativar'} exibição de valores`} className={`min-h-16 p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${tvShowPrices ? 'border-cyan-400/30 bg-cyan-400/10' : 'border-slate-700 bg-slate-900/70'}`}>
                <span className="flex min-w-0 items-center gap-3"><DollarSign className={`w-4 h-4 shrink-0 ${tvShowPrices ? 'text-cyan-300' : 'text-slate-500'}`} />
                <span><strong className="block text-xs text-white">Mostrar valores</strong><span className="block text-[10px] text-slate-500 mt-0.5">Por padrão os valores ficam ocultos na recepção.</span></span></span>
                <FeatureState active={tvShowPrices} />
              </button>
            </div>

            <div className="rounded-2xl border border-cyan-400/20 bg-slate-950/50 p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center shrink-0">
                    <Volume2 className="w-4 h-4 text-cyan-300" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><strong className="block text-xs text-white">Som para novo agendamento</strong><FeatureState active={tvSoundEnabled} /></div>
                    <span className="block text-[10px] text-slate-500 mt-0.5">A TV toca uma campainha somente quando detectar um novo atendimento. Na primeira abertura da TV, toque em “Ativar som”.</span>
                  </div>
                </div>
                <SettingsToggle checked={tvSoundEnabled} onClick={() => setTvSoundEnabled((value) => !value)} label="som para novo agendamento" />
              </div>

              {tvSoundEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fadeIn">
                  <label className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-300">Tipo de som</span>
                    <select
                      value={tvSoundStyle}
                      onChange={(e) => setTvSoundStyle(e.target.value as 'bell' | 'soft' | 'attention')}
                      className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    >
                      <option value="bell">Campainha</option>
                      <option value="soft">Suave</option>
                      <option value="attention">Atenção</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
                      <span>Volume</span>
                      <span className="font-mono text-cyan-300">{tvSoundVolume}%</span>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={tvSoundVolume}
                      onChange={(e) => setTvSoundVolume(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                    <span className="block text-[10px] text-slate-500">O mesmo agendamento não toca novamente a cada atualização.</span>
                  </label>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-700/70 bg-slate-950/60 p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
              <input type="text" readOnly value={tvLink} className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-[11px] text-cyan-300 font-mono focus:outline-none truncate" />
              <div className="flex gap-2">
                <button type="button" onClick={handleCopyTvLink} className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-cyan-400/10 border border-cyan-400/20 text-cyan-200 text-[11px] font-bold flex items-center justify-center gap-1.5">
                  {copiedTvLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copiedTvLink ? 'Copiado!' : 'Copiar link TV'}
                </button>
                <a href={tvLink} target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1.5"><ExternalLink className="w-3.5 h-3.5" /> Abrir TV</a>
              </div>
            </div>
          </div>

          <div className="bg-[#0B1120] p-4 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0"><MessageSquareText className="w-4 h-4 text-emerald-400" /></div>
              <div>
                <h4 className="text-xs font-bold text-white">Mensagens rápidas do WhatsApp</h4>
                <p className="text-[10px] text-slate-500 mt-1">Personalize os textos usados nos clientes e agendamentos. Variáveis: {'{cliente}'}, {'{barbearia}'}, {'{data}'}, {'{horario}'}, {'{servico}'}, {'{valor}'}.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {[
                ['Confirmação', confirmTemplate, setConfirmTemplate],
                ['Lembrete', reminderTemplate, setReminderTemplate],
                ['Agradecimento', thanksTemplate, setThanksTemplate],
                ['Cliente inativo', inactiveTemplate, setInactiveTemplate],
              ].map(([label, value, setter]) => (
                <label key={label as string} className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">{label as string}</span>
                  <textarea rows={3} value={value as string} onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)} className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none resize-y" />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-400">
              {autoSaveError
                ? <span className="text-amber-300 font-semibold">{autoSaveError}</span>
                : savedSuccess
                  ? <span className="text-emerald-400 font-semibold inline-flex items-center gap-1"><Check className="w-4 h-4" /> Tudo salvo automaticamente</span>
                  : 'As alterações válidas são salvas automaticamente.'}
            </span>
            <button type="submit" className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/10 active:scale-98">
              Salvar e sincronizar agora
            </button>
          </div>
          </>
          )}

          {section === 'appearance' && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-400">
                {autoSaveError
                  ? <span className="text-amber-300 font-semibold">{autoSaveError}</span>
                  : savedSuccess
                    ? <span className="text-emerald-400 font-semibold inline-flex items-center gap-1"><Check className="w-4 h-4" /> Aparência salva automaticamente</span>
                    : 'As alterações de aparência são aplicadas automaticamente.'}
              </span>
              <button type="submit" className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/10 active:scale-98">
                Salvar Aparência agora
              </button>
            </div>
          )}
        </div>
      </form>

      {/* LINK DO CLIENTE E LOGIN NO CELULAR */}
      {section === 'general' && (
      <>
      <div className="settings-links-panel bg-[var(--app-surface-color)] border border-[var(--app-border-color)] p-5 sm:p-6 rounded-[24px] space-y-4">
        <div className="flex items-center gap-2"><Smartphone className="w-5 h-5 text-emerald-400" /><h3 className="text-sm font-bold text-white">Celular e Link do Cliente</h3></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button type="button" onClick={handleCopyMobileLink} className="py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-2xl text-xs font-bold flex items-center justify-center gap-2">
            <span className="icon-swap">
              <Check className="w-4 h-4" strokeWidth={2.75} aria-hidden={!copiedMobileLink} />
              <Copy className="w-4 h-4" strokeWidth={2.75} aria-hidden={copiedMobileLink} />
            </span>
            {copiedMobileLink ? 'Link de Login Copiado!' : 'Copiar Link de Login'}
          </button>
          <button type="button" onClick={handleCopyPublicLink} className="py-3 px-4 bg-slate-900 border border-slate-700 text-emerald-400 rounded-2xl text-xs font-bold flex items-center justify-center gap-2">
            <span className="icon-swap">
              <Check className="w-4 h-4" strokeWidth={2.75} aria-hidden={!copiedLink} />
              <Share2 className="w-4 h-4" strokeWidth={2.75} aria-hidden={copiedLink} />
            </span>
            {copiedLink ? 'Link do Cliente Copiado!' : 'Copiar Link do Cliente'}
          </button>
        </div>
        <div className="flex items-center gap-2 bg-[#0B1120] p-2 rounded-2xl border border-slate-800">
          <input type="text" readOnly value={publicLink} className="w-full bg-transparent px-3 py-1.5 text-xs text-emerald-400 font-mono focus:outline-none truncate" />
          <a href={publicLink} target="_blank" rel="noopener noreferrer" className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl" title="Abrir página do cliente"><ExternalLink className="w-4 h-4" /></a>
        </div>
      </div>

      {/* BACKUP E PROTEÇÃO CONTRA ZERAR */}
      <div className="bg-[#121B2E] p-5 sm:p-6 rounded-3xl border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Backup e Proteção de Dados</h3>
        <p className="text-xs text-slate-400">A nova proteção bloqueia um aparelho vazio de sobrescrever uma conta que já possui dados na nuvem. Antes de alterações válidas, o servidor também mantém um último snapshot de segurança.</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button type="button" onClick={handleExportBackup} className="p-3 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-2xl text-xs text-slate-200 font-semibold flex items-center justify-center gap-2"><Download className="w-4 h-4 text-emerald-400" /> Baixar Backup</button>
          <button type="button" onClick={() => setShowImportBox(!showImportBox)} className="p-3 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-2xl text-xs text-slate-200 font-semibold flex items-center justify-center gap-2"><Upload className="w-4 h-4 text-emerald-400" /> Restaurar Arquivo</button>
          <button type="button" onClick={handleRestoreCloudBackup} disabled={isRestoringCloud} className="p-3 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-2xl text-xs text-emerald-400 font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
            {isRestoringCloud ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudDownload className="w-4 h-4" />} Último Backup da Nuvem
          </button>
        </div>
        {backupNotice && <p role="status" className="mt-3 text-xs text-emerald-300 font-semibold">{backupNotice}</p>}
        {cloudRestoreMessage && <p className="text-xs text-slate-300">{cloudRestoreMessage}</p>}

        {showImportBox && (
          <div className="space-y-2 p-3 bg-[#0B1120] rounded-2xl border border-slate-800 animate-fadeIn">
            <label htmlFor="settings-field-14" className="block text-xs text-slate-400">Cole o conteúdo do backup abaixo:</label>
            <textarea id="settings-field-14" value={importJsonText} onChange={(e) => setImportJsonText(e.target.value)} placeholder="Cole o código JSON do backup aqui..." rows={3} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none" />
            <button type="button" onClick={handleImportBackup} className="w-full py-2 bg-emerald-500 text-slate-950 font-bold rounded-xl text-xs">Carregar Dados</button>
          </div>
        )}
      </div>

      {/* DEMO / RESET LOCAL */}
      <div className="bg-[#121B2E] p-5 sm:p-6 rounded-3xl border border-slate-800/80 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-emerald-400" /> Ambiente de Demonstração e Reset</h3>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
          <div><p className="text-xs font-medium text-slate-300">Carregar Dados de Exemplo</p><p className="text-[11px] text-slate-500 mt-0.5">Preenche serviços, {term.professionalPluralLower} e agendamentos fictícios.</p></div>
          <button type="button" onClick={async () => { if (await appConfirm('Carregar dados de demonstração irá substituir os dados atuais. Deseja continuar?')) onLoadDemo({ org: INITIAL_ORG, services: INITIAL_SERVICES, barbers: INITIAL_BARBERS, appointments: INITIAL_APPOINTMENTS }); }} className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-xl text-xs font-semibold border border-slate-700/60">Carregar Demonstração</button>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-slate-800/60">
          <div><p className="text-xs font-medium text-rose-400">Zerar Dados Locais</p><p className="text-[11px] text-slate-500 mt-0.5">Apaga somente os dados deste navegador.</p></div>
          <button type="button" onClick={async () => { if (await appConfirm('Atenção: os dados locais serão apagados. Deseja continuar?', { danger: true })) onResetAll(); }} className="px-3.5 py-2 bg-rose-950/30 hover:bg-rose-900/50 text-rose-400 border border-rose-800/40 rounded-xl text-xs font-semibold flex items-center gap-1.5"><RotateCcw className="w-3.5 h-3.5" /> Zerar Local</button>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
