import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import { GlassButton, GlassCard } from '../liquid-glass';

type ConfirmRequest = {
  kind?: 'confirm' | 'alert';
  message: string;
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  tone?: 'info' | 'warning' | 'error';
  resolve: (value: boolean) => void;
};

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export type ToastOptions = {
  tone?: ToastTone;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastItem = ToastOptions & {
  id: string;
  message: string;
};

let activeRequest: ConfirmRequest | null = null;
let publishDialog: ((request: ConfirmRequest | null) => void) | null = null;
let activeToasts: ToastItem[] = [];
let publishToasts: ((items: ToastItem[]) => void) | null = null;

/**
 * Substitui window.confirm por um diálogo do próprio app.
 * Uso: if (await appConfirm('Excluir?', { danger: true })) { ... }
 */
export const appConfirm = (
  message: string,
  options: Omit<ConfirmRequest, 'message' | 'resolve' | 'kind'> = {},
): Promise<boolean> =>
  new Promise<boolean>((resolve) => {
    // Se já houver um diálogo aberto, a nova solicitação cancela a anterior.
    activeRequest?.resolve(false);
    activeRequest = { kind: 'confirm', message, ...options, resolve };
    publishDialog?.(activeRequest);
  });

/**
 * Substitui window.alert por um diálogo acessível do próprio app.
 */
export const appAlert = (
  message: string,
  options: { title?: string; okLabel?: string; tone?: 'info' | 'warning' | 'error' } = {},
): Promise<void> =>
  new Promise<void>((resolve) => {
    activeRequest?.resolve(false);
    activeRequest = {
      kind: 'alert',
      title: options.title || 'Aviso',
      confirmLabel: options.okLabel || 'Entendi',
      tone: options.tone || 'info',
      message,
      resolve: () => resolve(),
    };
    publishDialog?.(activeRequest);
  });

export const dismissToast = (id: string) => {
  activeToasts = activeToasts.filter((item) => item.id !== id);
  publishToasts?.(activeToasts);
};

export const appToast = (message: string, options: ToastOptions = {}): string => {
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const durationMs = options.durationMs ?? (options.actionLabel ? 5500 : 3200);
  activeToasts = [...activeToasts.slice(-2), { id, message, tone: 'success', ...options }];
  publishToasts?.(activeToasts);
  if (typeof window !== 'undefined' && durationMs > 0) {
    window.setTimeout(() => dismissToast(id), durationMs);
  }
  return id;
};

function DialogOverlay({
  request,
  onClose,
}: {
  request: ConfirmRequest;
  onClose: (value: boolean) => void;
}) {
  const titleId = useId();
  const messageId = useId();
  const dialogRef = useDialog(true, () => onClose(false));
  const isAlert = request.kind === 'alert';
  const defaultTitle = isAlert ? 'Aviso' : 'Confirmar ação';

  const confirmClass = request.danger
    ? 'bg-rose-600 hover:bg-rose-500 text-white'
    : 'bg-[var(--brand-color)] text-[var(--brand-contrast-color)] hover:brightness-105';

  return (
    <div
      className="app-view fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose(false);
      }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        tabIndex={-1}
        className="w-full max-w-sm animate-fadeIn focus:outline-none"
      >
        <GlassCard
          material="clear"
          tint={0.86}
          blur={6}
          className="w-full !rounded-[24px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[var(--app-surface-color,#1c1c20)] p-5 text-[var(--app-text-primary,#f8fafc)] shadow-2xl"
        >
          <h2 id={titleId} className="text-base font-black text-[var(--app-text-primary,#ffffff)]">
            {request.title || defaultTitle}
          </h2>
          <p id={messageId} className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--app-text-muted,#cbd5e1)]">
            {request.message}
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {!isAlert && (
              <GlassButton
                type="button"
                autoFocus={Boolean(request.danger)}
                onClick={() => onClose(false)}
                material="clear"
                tint={0.7}
                size="md"
                pull={false}
                className="!h-auto !min-h-11 !rounded-full border border-[var(--app-border-color,rgb(255_255_255/0.12))] !px-5 !text-sm !font-bold text-[var(--app-text-primary,#e2e8f0)] transition hover:bg-[var(--app-support-soft,rgb(255_255_255/0.06))]"
              >
                {request.cancelLabel || 'Cancelar'}
              </GlassButton>
            )}
            <GlassButton
              type="button"
              autoFocus={!request.danger || isAlert}
              onClick={() => onClose(true)}
              material="tinted"
              size="md"
              pull={false}
              className={`!h-auto !min-h-11 !rounded-full !px-5 !text-sm !font-black ${confirmClass}`}
            >
              {request.confirmLabel || (isAlert ? 'Entendi' : 'Confirmar')}
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

/** Montado uma única vez na raiz do app. */
export function ConfirmHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    publishDialog = setRequest;
    publishToasts = setToasts;
    return () => {
      if (publishDialog === setRequest) publishDialog = null;
      if (publishToasts === setToasts) publishToasts = null;
    };
  }, []);

  const close = (value: boolean) => {
    if (!request) return;
    request.resolve(value);
    if (activeRequest === request) activeRequest = null;
    setRequest(null);
  };

  const renderToastIcon = (tone: ToastTone | undefined) => {
    if (tone === 'error' || tone === 'warning') {
      return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" strokeWidth={2.25} />;
    }
    if (tone === 'info') {
      return <Info className="h-4 w-4 shrink-0 text-sky-400" strokeWidth={2.25} />;
    }
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" strokeWidth={2.25} />;
  };

  return (
    <>
      {request && createPortal(<DialogOverlay request={request} onClose={close} />, document.body)}
      {toasts.length > 0 && createPortal(
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed bottom-20 left-4 right-4 z-[320] flex flex-col items-center gap-2 sm:bottom-6 sm:left-auto sm:right-6 sm:w-full sm:max-w-sm"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex w-full items-center gap-2.5 rounded-[18px] border border-[rgb(255_255_255/0.12)] bg-[#1c1c20] px-3.5 py-2.5 text-xs font-semibold text-white shadow-xl animate-fadeIn"
            >
              {renderToastIcon(toast.tone)}
              <span className="min-w-0 flex-1 leading-snug text-slate-100">{toast.message}</span>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                  className="min-h-9 shrink-0 rounded-[10px] bg-white/10 px-2.5 text-[11px] font-black text-emerald-300 transition hover:bg-white/20"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Fechar aviso"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
