import React, { useEffect, useRef, useState } from 'react';
import { Smartphone, Download, X, Share, PlusSquare, MoreVertical } from 'lucide-react';
import { Modal } from './Modal';

const INSTALL_PROMPT_SEEN_KEY = 'agendai_pwa_prompt_seen';
const LEGACY_DISMISSED_KEY = 'agendai_pwa_dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guidePlatform, setGuidePlatform] = useState<'ios' | 'android' | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(INSTALL_PROMPT_SEEN_KEY) === '1' || Boolean(localStorage.getItem(LEGACY_DISMISSED_KEY));
  });
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const isApp =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isApp) {
      setIsStandalone(true);
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIos(isAppleDevice);

    const wasSeen =
      localStorage.getItem(INSTALL_PROMPT_SEEN_KEY) === '1' ||
      Boolean(localStorage.getItem(LEGACY_DISMISSED_KEY));
    if (isAppleDevice && !wasSeen) {
      localStorage.setItem(INSTALL_PROMPT_SEEN_KEY, '1');
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const prompt = e as BeforeInstallPromptEvent;
      deferredPromptRef.current = prompt;
      setDeferredPrompt(prompt);
      if (!wasSeen) localStorage.setItem(INSTALL_PROMPT_SEEN_KEY, '1');
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      deferredPromptRef.current = null;
      setDeferredPrompt(null);
      setGuidePlatform(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    const handleRequestInstall = async () => {
      const prompt = deferredPromptRef.current;
      if (prompt) {
        await prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === 'accepted') setIsStandalone(true);
        deferredPromptRef.current = null;
        setDeferredPrompt(null);
      } else {
        setGuidePlatform(isAppleDevice ? 'ios' : 'android');
      }
    };

    window.addEventListener('agendai-request-install', handleRequestInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('agendai-request-install', handleRequestInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIos) {
      setGuidePlatform('ios');
      return;
    }
    if (!deferredPrompt) {
      setGuidePlatform('android');
      return;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsStandalone(true);
    }
    deferredPromptRef.current = null;
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    setGuidePlatform(null);
    localStorage.setItem(INSTALL_PROMPT_SEEN_KEY, '1');
  };

  const showFloatingBanner = !isStandalone && !dismissed && Boolean(deferredPrompt || isIos);

  if (!showFloatingBanner && !guidePlatform) {
    return null;
  }

  return (
    <>
      {showFloatingBanner && (
        <div className="pwa-install-banner fixed bottom-20 left-4 right-4 sm:bottom-6 sm:left-auto sm:right-6 sm:max-w-md z-50 animate-fadeIn">
          <div className="pwa-install-card flex items-center justify-between gap-3 rounded-[20px] border border-[rgb(255_255_255/0.12)] bg-[#1c1c20] p-3.5 text-white shadow-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="pwa-install-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-emerald-400/15 text-emerald-300">
                <Smartphone className="w-6 h-6" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h4 className="pwa-install-title truncate text-xs font-bold text-white sm:text-sm">Instalar o App AgendAI</h4>
                <p className="pwa-install-description truncate text-[11px] text-slate-300">
                  {isIos ? 'Adicione à tela de início do seu iPhone' : 'Acesse mais rápido direto na tela inicial!'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleInstallClick}
                className="pwa-install-action flex min-h-11 items-center gap-1.5 rounded-[12px] bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Download className="w-4 h-4" strokeWidth={2.5} />
                <span>Instalar</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dispensar aviso de instalação"
                className="pwa-install-dismiss inline-flex min-h-11 min-w-11 items-center justify-center rounded-[12px] text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      )}

      {guidePlatform && (
        <Modal
          label="Instalar aplicativo no celular"
          onClose={() => setGuidePlatform(null)}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-4 backdrop-blur-sm sm:items-center animate-fadeIn"
        >
          <div className="pwa-install-guide w-full max-w-sm space-y-4 rounded-[24px] border border-[rgb(255_255_255/0.12)] bg-[#1c1c20] p-5 text-white shadow-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-[rgb(255_255_255/0.08)] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-emerald-500/20 font-black text-emerald-400">
                  <Smartphone className="w-4 h-4" strokeWidth={2.25} />
                </div>
                <h3 className="font-bold text-sm text-white">Instalar App no Celular</h3>
              </div>
              <button
                type="button"
                onClick={() => setGuidePlatform(null)}
                aria-label="Fechar guia de instalação"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[12px] text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-[14px] border border-[rgb(255_255_255/0.08)] bg-[#0b0b0d] p-1" role="tablist" aria-label="Sistema do aparelho">
              <button
                type="button"
                role="tab"
                aria-selected={guidePlatform === 'android'}
                onClick={() => setGuidePlatform('android')}
                className={`min-h-9 rounded-[10px] text-xs font-bold transition ${
                  guidePlatform === 'android' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Android (Chrome)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={guidePlatform === 'ios'}
                onClick={() => setGuidePlatform('ios')}
                className={`min-h-9 rounded-[10px] text-xs font-bold transition ${
                  guidePlatform === 'ios' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                iPhone (Safari)
              </button>
            </div>

            {guidePlatform === 'ios' ? (
              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-start gap-3 rounded-[16px] border border-[rgb(255_255_255/0.08)] bg-[#2d2d33] p-3">
                  <div className="rounded-[10px] bg-blue-500/15 p-2 text-blue-300 shrink-0">
                    <Share className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div>
                    <strong className="text-white block mb-0.5">1. Toque em Compartilhar</strong>
                    <span>Na barra do Safari, toque no ícone com o quadrado e a seta para cima.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-[16px] border border-[rgb(255_255_255/0.08)] bg-[#2d2d33] p-3">
                  <div className="rounded-[10px] bg-emerald-500/15 p-2 text-emerald-300 shrink-0">
                    <PlusSquare className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div>
                    <strong className="text-white block mb-0.5">2. "Adicionar à Tela de Início"</strong>
                    <span>Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-[16px] border border-[rgb(255_255_255/0.08)] bg-[#2d2d33] p-3">
                  <div className="rounded-[10px] bg-cyan-500/15 p-2 text-cyan-300 shrink-0">
                    <Download className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div>
                    <strong className="text-white block mb-0.5">3. Confirmar "Adicionar"</strong>
                    <span>Toque em <strong>Adicionar</strong> no canto superior direito para criar o atalho.</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-start gap-3 rounded-[16px] border border-[rgb(255_255_255/0.08)] bg-[#2d2d33] p-3">
                  <div className="rounded-[10px] bg-blue-500/15 p-2 text-blue-300 shrink-0">
                    <MoreVertical className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div>
                    <strong className="text-white block mb-0.5">1. Abra o menu do navegador</strong>
                    <span>No Chrome, toque nos 3 pontinhos no canto superior direito.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-[16px] border border-[rgb(255_255_255/0.08)] bg-[#2d2d33] p-3">
                  <div className="rounded-[10px] bg-emerald-500/15 p-2 text-emerald-300 shrink-0">
                    <Download className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div>
                    <strong className="text-white block mb-0.5">2. "Instalar aplicativo"</strong>
                    <span>Escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong> e confirme.</span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuidePlatform(null)}
              className="min-h-11 w-full rounded-[14px] bg-emerald-500 font-black text-xs text-slate-950 transition hover:bg-emerald-400 active:scale-95"
            >
              Entendi
            </button>
          </div>
        </Modal>
      )}
    </>
  );
};
