import { Moon, Sun } from 'lucide-react';
import type { AppThemeMode } from '../../config/theme';
import { sweepFrom, sweepPage } from '../liquid-glass';

interface PublicThemeToggleProps {
  mode: AppThemeMode;
  onChange: (mode: AppThemeMode) => void;
  className?: string;
}

/** A mesma escolha de tema para todas as experiências abertas ao cliente. */
export const PublicThemeToggle = ({ mode, onChange, className = '' }: PublicThemeToggleProps) => {
  const isLight = mode === 'light';
  const nextMode: AppThemeMode = isLight ? 'dark' : 'light';

  return (
    <button
      type="button"
      onClick={(event) => {
        const started = sweepPage({
          ...sweepFrom(event.currentTarget),
          work: Promise.resolve(),
          change: () => onChange(nextMode),
        });
        if (!started) onChange(nextMode);
      }}
      className={`public-theme-toggle inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 ${className}`}
      aria-label={isLight ? 'Ativar modo escuro' : 'Ativar modo claro'}
      title={isLight ? 'Ativar modo escuro' : 'Ativar modo claro'}
    >
      <span className="icon-swap" aria-hidden="true">
        <Moon className="h-4 w-4" strokeWidth={2} aria-hidden={!isLight} />
        <Sun className="h-4 w-4" strokeWidth={2} aria-hidden={isLight} />
      </span>
    </button>
  );
};
