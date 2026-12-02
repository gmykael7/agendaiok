import React from 'react';
import { MessageCircleMore, Sparkles } from 'lucide-react';

interface AgencyCreditProps {
  compact?: boolean;
  centered?: boolean;
  tone?: 'auto' | 'dark';
  className?: string;
}

const WHATSAPP_URL = 'https://wa.me/5584981937580';

export const AgencyCredit: React.FC<AgencyCreditProps> = ({
  compact = false,
  centered = false,
  tone = 'auto',
  className = '',
}) => {
  const darkSurface = tone === 'dark';

  return (
    <div className={`brand-credit ${centered ? 'text-center items-center justify-center' : ''} ${className}`.trim()}>
      <div className={`flex ${centered ? 'justify-center' : 'justify-start'} items-center gap-2 flex-wrap`}>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${
            darkSurface
              ? 'border-white/15 bg-white/[0.08] text-white/80'
              : 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] text-[var(--app-text-muted)]'
          }`}
        >
          <Sparkles className={`w-3 h-3 ${darkSurface ? 'text-[var(--public-accent)]' : 'text-[var(--brand-accent-text)]'}`} strokeWidth={2} />
          Desenvolvido por Agência G7
        </span>
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
            darkSurface
              ? 'border-white/20 bg-white/[0.1] text-white hover:border-[var(--public-accent)]'
              : 'border-[var(--app-border-color)] bg-[var(--app-support-soft)] text-[var(--app-text-primary)] hover:border-[var(--brand-color)]'
          }`}
        >
          <MessageCircleMore className={`w-3.5 h-3.5 ${darkSurface ? 'text-[var(--public-accent)]' : 'text-[var(--brand-accent-text)]'}`} strokeWidth={2} />
          WhatsApp: (84) 98193-7580
        </a>
      </div>
      {!compact && (
        <p className={`mt-2 text-[11px] ${darkSurface ? 'text-white/70' : 'text-[var(--app-text-muted)]'} ${centered ? 'text-center' : ''}`}>
          Design, desenvolvimento e suporte do sistema oficial AgendAI.
        </p>
      )}
    </div>
  );
};
