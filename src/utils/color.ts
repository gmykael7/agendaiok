export const normalizeHexColor = (value: string): string | null => {
  const raw = String(value || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(raw)) {
    return raw.split('').map((char) => `${char}${char}`).join('');
  }
  return /^[0-9a-f]{6}$/i.test(raw) ? raw : null;
};

export const hexToRgb = (value: string): { r: number; g: number; b: number } | null => {
  const hex = normalizeHexColor(value);
  if (!hex) return null;
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  };
};

export const rgbToHex = (r: number, g: number, b: number): string => {
  const clamp = (val: number) => Math.max(0, Math.min(255, Math.round(val)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
};

const srgbChannelToLinear = (channel: number): number => {
  const v = channel / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const linearChannelToSrgb = (channel: number): number => {
  const clamped = Math.max(0, Math.min(1, channel));
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * (clamped ** (1 / 2.4)) - 0.055;
  return Math.round(v * 255);
};

const oklchToLinearSrgb = (lPct: number, c: number, hDeg: number): [number, number, number] => {
  const lNorm = Math.max(0, Math.min(1, lPct / 100));
  const rad = (((hDeg % 360) + 360) % 360) * (Math.PI / 180);
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);

  const l_ = lNorm + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = lNorm - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = lNorm - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
};

const isInSrgbGamut = ([r, g, b]: [number, number, number]): boolean =>
  r >= -0.0005 && r <= 1.0005 && g >= -0.0005 && g <= 1.0005 && b >= -0.0005 && b <= 1.0005;

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

/** Converte RGB sRGB (0–255) para OKLCH (L em 0–100, C em sRGB, H em graus). */
export const rgbToOklch = (r: number, g: number, b: number): OklchColor => {
  const lr = srgbChannelToLinear(r);
  const lg = srgbChannelToLinear(g);
  const lb = srgbChannelToLinear(b);

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const l = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const bOk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

  const c = Math.hypot(a, bOk);
  const h = c < 1e-5 ? 0 : ((Math.atan2(bOk, a) * 180) / Math.PI + 360) % 360;

  return { l: l * 100, c, h };
};

export const hexToOklch = (hex: string): OklchColor | null => {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToOklch(rgb.r, rgb.g, rgb.b) : null;
};

/** Converte OKLCH para hex mantendo o croma dentro do gamut sRGB. */
export const oklchToHex = (lPct: number, c: number, hDeg: number): string => {
  const clampedL = Math.max(0, Math.min(100, lPct));
  let low = 0;
  let high = Math.max(0, c);
  let best = oklchToLinearSrgb(clampedL, high, hDeg);

  if (!isInSrgbGamut(best)) {
    for (let i = 0; i < 14; i += 1) {
      const mid = (low + high) / 2;
      const candidate = oklchToLinearSrgb(clampedL, mid, hDeg);
      if (isInSrgbGamut(candidate)) {
        low = mid;
        best = candidate;
      } else {
        high = mid;
      }
    }
    best = oklchToLinearSrgb(clampedL, low, hDeg);
  }

  return rgbToHex(
    linearChannelToSrgb(best[0]),
    linearChannelToSrgb(best[1]),
    linearChannelToSrgb(best[2]),
  );
};

/** Gera cor irmã em OKLCH mantendo L e C constantes e variando apenas o matiz H. */
export const deriveOklchSisterColor = (primaryHex: string, hueShiftDeg = 32): string => {
  const oklch = hexToOklch(primaryHex);
  if (!oklch) return '#FFB020';
  return oklchToHex(oklch.l, oklch.c, (oklch.h + hueShiftDeg + 360) % 360);
};

/** Ajusta o brilho de uma cor hexadecimal multiplicando seus canais RGB. */
export const adjustHexBrightness = (hex: string, factor: number): string => {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return rgbToHex(rgb.r * factor, rgb.g * factor, rgb.b * factor);
};

/** Deriva uma cor harmônica de destaque (accent) em OKLCH a partir da cor primária. */
export const deriveAccentColor = (primaryHex: string): string => {
  const oklch = hexToOklch(primaryHex);
  if (!oklch) return '#FFB020';
  const nextHue = (oklch.h + 32) % 360;
  const safeC = Math.min(0.18, Math.max(0.1, oklch.c));
  const safeL = Math.min(78, Math.max(54, oklch.l));
  return oklchToHex(safeL, safeC, nextHue);
};

const getRelativeLuminance = (backgroundColor: string): number | null => {
  const hex = normalizeHexColor(backgroundColor);
  if (!hex) return null;

  const channels = [0, 2, 4].map((index) => {
    const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};

export const getContrastRatio = (foregroundHex: string, backgroundHex: string): number => {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  if (l1 === null || l2 === null) return 1;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

/** Ajusta apenas a luminosidade L em OKLCH para atingir contraste WCAG AA (>= 4.5) sobre o fundo. */
export const getAccessibleAccentText = (accentHex: string, surfaceHex: string): string => {
  const oklch = hexToOklch(accentHex);
  if (!oklch) return isLightColor(surfaceHex) ? '#14213D' : '#F8FAFC';
  if (getContrastRatio(accentHex, surfaceHex) >= 4.5) return `#${normalizeHexColor(accentHex)}`;

  const lightSurface = isLightColor(surfaceHex);
  let targetL = oklch.l;
  const step = lightSurface ? -3 : 3;

  for (let i = 0; i < 30; i += 1) {
    targetL = Math.max(18, Math.min(94, targetL + step));
    const candidate = oklchToHex(targetL, Math.min(0.16, oklch.c), oklch.h);
    if (getContrastRatio(candidate, surfaceHex) >= 4.5) return candidate;
  }

  return lightSurface ? '#14213D' : '#F8FAFC';
};

/** Identifica fundos claros para ativar o tratamento completo do tema. */
export const isLightColor = (backgroundColor: string): boolean =>
  (getRelativeLuminance(backgroundColor) ?? 0) >= 0.5;

/** Escolhe automaticamente texto claro ou escuro com o maior contraste WCAG. */
export const getReadableTextColor = (backgroundColor: string): '#ffffff' | '#07111f' => {
  const luminance = getRelativeLuminance(backgroundColor);
  if (luminance === null) return '#07111f';
  const contrastWithDark = (luminance + 0.05) / ((getRelativeLuminance('#07111f') ?? 0) + 0.05);
  const contrastWithWhite = 1.05 / (luminance + 0.05);

  return contrastWithDark >= contrastWithWhite ? '#07111f' : '#ffffff';
};
