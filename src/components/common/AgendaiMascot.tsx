import React from 'react';

/**
 * Mascote do assistente: um calendário com rosto.
 * Abstrato de propósito (não representa nenhum barbeiro).
 * - entry: pisca uma vez ao aparecer (use só no painel do barbeiro).
 * - Toque: acena uma vez. Sem loop contínuo.
 * - Com "Reduzir movimento" ativo, fica estático (regras no CSS).
 */
export const AgendaiMascot: React.FC<{ size?: number; entry?: boolean; interactive?: boolean; happyKey?: number; className?: string; label?: string }> = ({
  size = 40,
  entry = false,
  interactive = true,
  happyKey = 0,
  className = '',
  label = 'Ajuda do AgendAI',
}) => {
  return (
    <span
      role="img"
      aria-label={label}
      className={`agendai-mascot ${className}`}
      style={{ width: size, height: size, cursor: interactive ? 'pointer' : 'inherit' }}
      data-mascot
    >
      <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
        <rect x="20" y="6" width="6" height="12" rx="3" fill="var(--assistant-icon-accent, #FF6B1A)" />
        <rect x="38" y="6" width="6" height="12" rx="3" fill="var(--assistant-icon-accent, #FF6B1A)" />
        <rect x="8" y="12" width="48" height="44" rx="12" fill="var(--assistant-icon-color, #09184D)" />
        <path d="M8 24 V24 A12 12 0 0 1 20 12 H44 A12 12 0 0 1 56 24 V26 H8 Z" fill="var(--assistant-icon-accent, #FF6B1A)" />
        <g className="agendai-mascot__eyes">
          <circle cx="24" cy="38" r="3.2" fill="var(--assistant-icon-ink, #FFFFFF)" />
          <circle cx="40" cy="38" r="3.2" fill="var(--assistant-icon-ink, #FFFFFF)" />
        </g>
        <path d="M25 46 Q32 51 39 46" fill="none" stroke="var(--assistant-icon-ink, #FFFFFF)" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </span>
  );
};

export default AgendaiMascot;
