import {
  deriveOklchSisterColor,
  getAccessibleAccentText,
  getReadableTextColor,
  normalizeHexColor,
} from '../utils/color';

export type AppThemeMode = 'dark' | 'light';
export type AppThemePreference = AppThemeMode | 'system';

export const APP_THEME_STORAGE_KEY = 'agendai:theme-mode';

export interface PaletteRuleTokens {
  calmLight: string;
  surfaceLight: string;
  nestedLight: string;
  elevatedLight: string;
  calmDark: string;
  surfaceDark: string;
  nestedDark: string;
  elevatedDark: string;
  supportColor: string;
  supportDarkSurface: string;
  supportTextLight: string;
  supportMutedLight: string;
  supportTextDark: string;
  supportMutedDark: string;
  accent: string;
}

export interface ModernPalette {
  id: string;
  name: string;
  tagline: string;
  description: string;
  primary: string;
  secondary: string;
  accent: string;
  soft: string;
  colors: [string, string, string];
  gradient: string;
  gradientFallback: string;
  badge?: string;
  roles: PaletteRuleTokens;
}

export const DEFAULT_MODERN_PALETTE_ID = 'linen-navy-amber';

const LEGACY_PALETTE_ALIASES: Record<string, string> = {
  riso: 'linen-navy-amber',
  sunset: 'linen-navy-amber',
  luigi: 'charcoal-slate-mint',
  emerald: 'charcoal-slate-mint',
  aurora: 'sky-ocean-coral',
};

const UNTOUCHED_DEFAULT_HEXES = new Set([
  '#10b981',
  '#09184d',
  '#18d4c8',
  '#2f6bff',
  '#008cff',
]);

export const MODERN_PALETTES: ModernPalette[] = [
  {
    id: 'linen-navy-amber',
    name: 'AgendAI · Linho & Marinho',
    tagline: '60% Linho • 30% Marinho • 10% Âmbar',
    description: 'Base calma, estrutura em azul marinho e botões em âmbar vivo que saltam aos olhos.',
    colors: ['#F1ECE3', '#14213D', '#FFB020'],
    primary: '#FFB020',
    secondary: '#14213D',
    accent: '#FFB020',
    soft: '#F1ECE3',
    gradientFallback: 'linear-gradient(135deg, #14213D 0%, #243866 65%, #FFB020 100%)',
    gradient: 'linear-gradient(135deg in oklch, #14213D 0%, #243866 65%, #FFB020 100%)',
    badge: 'Padrão',
    roles: {
      calmLight: '#F1ECE3',
      surfaceLight: '#FFFFFF',
      nestedLight: '#FAF8F4',
      elevatedLight: '#E7E0D3',
      calmDark: '#0B0D13',
      surfaceDark: '#1A1D23',
      nestedDark: '#13151B',
      elevatedDark: '#2B2E34',
      supportColor: '#14213D',
      supportDarkSurface: '#121E39',
      supportTextLight: '#14213D',
      supportMutedLight: '#5C6475',
      supportTextDark: '#F1F3F6',
      supportMutedDark: '#9CA3B2',
      accent: '#FFB020',
    },
  },
  {
    id: 'charcoal-slate-mint',
    name: 'Carvão, Ardósia & Menta',
    tagline: '60% Carvão • 30% Ardósia • 10% Menta',
    description: 'Superfícies neutras calmas, suporte em ardósia e destaque preciso em verde menta.',
    colors: ['#1D1E22', '#94A3B8', '#5EF0B8'],
    primary: '#5EF0B8',
    secondary: '#94A3B8',
    accent: '#5EF0B8',
    soft: '#F3F5F7',
    gradientFallback: 'linear-gradient(135deg, #1D1E22 0%, #475569 65%, #5EF0B8 100%)',
    gradient: 'linear-gradient(135deg in oklch, #1D1E22 0%, #475569 65%, #5EF0B8 100%)',
    badge: 'Contraste',
    roles: {
      calmLight: '#F3F5F7',
      surfaceLight: '#FFFFFF',
      nestedLight: '#F8FAFC',
      elevatedLight: '#E5E9EF',
      calmDark: '#121418',
      surfaceDark: '#222429',
      nestedDark: '#191B20',
      elevatedDark: '#33353A',
      supportColor: '#1D1E22',
      supportDarkSurface: '#272A32',
      supportTextLight: '#1D1E22',
      supportMutedLight: '#5F697A',
      supportTextDark: '#F1F5F9',
      supportMutedDark: '#94A3B8',
      accent: '#5EF0B8',
    },
  },
  {
    id: 'sky-ocean-coral',
    name: 'Céu, Oceano & Coral',
    tagline: '60% Céu • 30% Oceano • 10% Coral',
    description: 'Fundo leve em azul céu, estrutura em azul oceano e ações diretas em coral vibrante.',
    colors: ['#EAF4FB', '#0B4A6F', '#FF6B5A'],
    primary: '#FF6B5A',
    secondary: '#0B4A6F',
    accent: '#FF6B5A',
    soft: '#EAF4FB',
    gradientFallback: 'linear-gradient(135deg, #0B4A6F 0%, #196B99 65%, #FF6B5A 100%)',
    gradient: 'linear-gradient(135deg in oklch, #0B4A6F 0%, #196B99 65%, #FF6B5A 100%)',
    badge: 'Editorial',
    roles: {
      calmLight: '#EAF4FB',
      surfaceLight: '#FFFFFF',
      nestedLight: '#F5FAFE',
      elevatedLight: '#DCEBF6',
      calmDark: '#051119',
      surfaceDark: '#14212A',
      nestedDark: '#0C1821',
      elevatedDark: '#25323C',
      supportColor: '#0B4A6F',
      supportDarkSurface: '#0B3652',
      supportTextLight: '#0B2D45',
      supportMutedLight: '#4F6C82',
      supportTextDark: '#EFF7FC',
      supportMutedDark: '#92B4CA',
      accent: '#FF6B5A',
    },
  },
];

const oklchInterpSupported = (): boolean =>
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('background-image', 'linear-gradient(90deg in oklch, #000, #fff)');

export const findModernPalette = (idOrColor?: string): ModernPalette | undefined => {
  if (!idOrColor) return undefined;
  const raw = idOrColor.toLowerCase().trim();
  if (raw === 'custom') return undefined;
  const needle = LEGACY_PALETTE_ALIASES[raw] || raw;
  return MODERN_PALETTES.find(
    (p) =>
      p.id.toLowerCase() === needle ||
      p.name.toLowerCase() === needle ||
      p.accent.toLowerCase() === needle ||
      p.primary.toLowerCase() === needle,
  );
};

export const normalizeAppThemeMode = (value: unknown): AppThemeMode =>
  value === 'light' ? 'light' : 'dark';

export const resolveSystemThemeMode = (): AppThemeMode =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export const readStoredAppThemePreference = (): AppThemePreference => {
  if (typeof window === 'undefined') return 'system';
  const stored = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
  return stored === 'dark' || stored === 'light' ? stored : 'system';
};

export const readStoredAppThemeMode = (): AppThemeMode => {
  const preference = readStoredAppThemePreference();
  return preference === 'system' ? resolveSystemThemeMode() : preference;
};

export const applyAppTheme = (mode: AppThemeMode, primaryColor = '#FFB020', paletteId?: string): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.themeSwitching = 'true';

  const normalizedInput = normalizeHexColor(primaryColor);
  const inputHex = normalizedInput ? `#${normalizedInput.toLowerCase()}` : '#ffb020';
  const isExplicitCustom = paletteId === 'custom';
  const isUntouchedLegacyDefault = !paletteId && UNTOUCHED_DEFAULT_HEXES.has(inputHex);

  const matchedPalette = isExplicitCustom
    ? undefined
    : findModernPalette(paletteId) ||
      (isUntouchedLegacyDefault ? MODERN_PALETTES[0] : findModernPalette(inputHex));

  const fallbackPalette = MODERN_PALETTES[0];
  const activePalette = matchedPalette || (isExplicitCustom || !isUntouchedLegacyDefault ? undefined : fallbackPalette);
  const roles = activePalette ? activePalette.roles : fallbackPalette.roles;

  const accentHex = activePalette ? activePalette.accent : inputHex;
  const supportColor = roles.supportColor;
  const supportDarkSurface = roles.supportDarkSurface;

  const bg60 = mode === 'dark' ? roles.calmDark : roles.calmLight;
  const surface60 = mode === 'dark' ? roles.surfaceDark : roles.surfaceLight;
  const nested60 = mode === 'dark' ? roles.nestedDark : roles.nestedLight;
  const elevated60 = mode === 'dark' ? roles.elevatedDark : roles.elevatedLight;

  const textPrimary = mode === 'dark' ? roles.supportTextDark : roles.supportTextLight;
  const textMuted = mode === 'dark' ? roles.supportMutedDark : roles.supportMutedLight;
  const borderColor = mode === 'dark' ? 'rgb(255 255 255 / 0.12)' : 'rgb(0 0 0 / 0.12)';
  const borderElevated = mode === 'dark' ? 'rgb(255 255 255 / 0.08)' : 'rgb(0 0 0 / 0.08)';

  const accentContrast = getReadableTextColor(accentHex);
  const accentText = getAccessibleAccentText(accentHex, surface60);
  const sisterAccent = deriveOklchSisterColor(accentHex, 28);
  const useOklch = oklchInterpSupported();
  const brandGradient = activePalette
    ? (useOklch ? activePalette.gradient : activePalette.gradientFallback)
    : `linear-gradient(135deg${useOklch ? ' in oklch' : ''}, ${supportColor} 0%, ${accentHex} 75%, ${sisterAccent} 100%)`;

  // 60% Calm surfaces
  root.style.setProperty('--app-bg-color', bg60);
  root.style.setProperty('--app-surface-color', surface60);
  root.style.setProperty('--app-surface-dark', nested60);
  root.style.setProperty('--app-surface-elevated', elevated60);

  // 30% Support structure & typography
  root.style.setProperty('--app-support-color', supportColor);
  root.style.setProperty('--app-support-surface', mode === 'dark' ? supportDarkSurface : supportColor);
  root.style.setProperty('--app-support-ink', '#F8FAFC');
  root.style.setProperty('--app-support-muted', '#CBD5E1');
  root.style.setProperty(
    '--app-support-soft',
    mode === 'dark'
      ? `color-mix(in srgb, ${supportColor} 38%, ${surface60})`
      : `color-mix(in srgb, ${supportColor} 8%, ${surface60})`,
  );
  root.style.setProperty('--app-text-primary', textPrimary);
  root.style.setProperty('--app-text-muted', textMuted);
  root.style.setProperty('--app-border', borderColor);
  root.style.setProperty('--app-border-color', borderColor);
  root.style.setProperty('--app-border-strong', mode === 'dark' ? 'rgb(255 255 255 / 0.2)' : 'rgb(0 0 0 / 0.2)');
  root.style.setProperty('--app-border-elevated', borderElevated);

  // 10% Accent (CTAs, focus & selected indicators)
  root.style.setProperty('--brand-color', accentHex);
  root.style.setProperty('--brand-secondary', supportColor);
  root.style.setProperty('--brand-accent', accentHex);
  root.style.setProperty('--brand-accent-text', accentText);
  root.style.setProperty('--brand-accent-soft', `color-mix(in srgb, ${accentHex} 14%, transparent)`);
  root.style.setProperty('--brand-highlight', sisterAccent);
  root.style.setProperty('--brand-contrast-color', accentContrast);
  root.style.setProperty('--brand-gradient', brandGradient);
  root.style.setProperty('--brand-gradient-btn', accentHex);
  root.style.setProperty('--brand-gradient-card', `color-mix(in srgb, ${accentHex} 12%, transparent)`);

  // Public platform (Landing / Directory / Auth) follows the same 60-30-10 tokens
  root.style.setProperty('--public-page-bg', bg60);
  root.style.setProperty('--public-surface', surface60);
  root.style.setProperty('--public-surface-muted', nested60);
  root.style.setProperty('--public-text', textPrimary);
  root.style.setProperty('--public-muted', textMuted);
  root.style.setProperty('--public-border', borderColor);
  root.style.setProperty('--public-header-bg', mode === 'dark' ? supportDarkSurface : supportColor);
  root.style.setProperty('--public-support', supportColor);
  root.style.setProperty('--public-support-ink', '#F8FAFC');
  root.style.setProperty('--public-accent', accentHex);
  root.style.setProperty('--public-accent-contrast', accentContrast);
  root.style.setProperty('--public-accent-text', accentText);

  // Logo & Mascot
  root.style.setProperty('--agl-ink', mode === 'dark' ? '#FFFFFF' : supportColor);
  root.style.setProperty('--agl-accent', accentHex);
  root.style.setProperty('--assistant-icon-color', mode === 'dark' ? '#FFFFFF' : supportColor);
  root.style.setProperty('--assistant-icon-accent', accentHex);
  root.style.setProperty('--assistant-icon-ink', mode === 'dark' ? bg60 : '#FFFFFF');

  root.dataset.appTheme = mode;
  root.dataset.brandPalette = activePalette?.id || 'custom';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'light' ? bg60 : supportDarkSurface);

  const clearThemeSwitch = () => {
    delete root.dataset.themeSwitching;
  };
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(clearThemeSwitch);
  } else {
    clearThemeSwitch();
  }
};
