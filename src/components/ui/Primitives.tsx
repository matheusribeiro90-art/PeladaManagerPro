import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Info,
  Share,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { usePelada } from '../../context/PeladaContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const VolleyballIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 22,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M12 12c-3.5-2-6.5-5.5-7-9" />
    <path d="M12 12c3.5-2 7-2.5 9.8-1" />
    <path d="M12 12c0 4-1.5 7.5-4.5 9.5" />
    <path d="M5.5 6.5c3 .5 5.5 1.8 7.5 3.5" />
    <path d="M15.5 14c1.5 2.5 1.8 5 1 7" />
    <path d="M2.8 14.5c2.8 1.5 5.8 2 8.8 1.2" />
  </svg>
);

export const SoccerBallIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 22,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="12" cy="12" r="10" />
    <polygon points="12 7.5 16 10.5 14.5 15 9.5 15 8 10.5" />
    <path d="M12 2v5.5M21.5 9l-5.5 1.5M18 20l-3.5-5M6 20l3.5-5M2.5 9L8 10.5" />
  </svg>
);

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 border-b border-slate-100 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-slate-900 leading-tight truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4 flex-1">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 pb-safe shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC = () => {
  const { confirmState, closeConfirm } = usePelada();
  const [busy, setBusy] = useState(false);

  if (!confirmState) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await confirmState.onConfirm();
    } finally {
      setBusy(false);
      closeConfirm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={closeConfirm}
    >
      <div
        className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl border border-slate-200/80 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              confirmState.danger
                ? 'bg-red-50 text-red-600'
                : 'bg-amber-50 text-amber-600'
            }`}
          >
            <AlertTriangle size={22} />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
              {confirmState.title}
            </h3>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              {confirmState.message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-6">
          <button
            type="button"
            onClick={closeConfirm}
            disabled={busy}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className={`flex-1 min-h-[46px] px-4 rounded-xl text-white font-semibold text-sm transition-colors whitespace-nowrap disabled:opacity-60 ${
              confirmState.danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-700 hover:bg-blue-800'
            }`}
          >
            {busy ? 'Aguarde...' : confirmState.confirmLabel || 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = usePelada();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[80] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-3 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-800 text-sm font-medium"
        >
          {t.variant === 'success' && (
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          )}
          {t.variant === 'error' && (
            <XCircle size={18} className="text-red-400 shrink-0" />
          )}
          {t.variant === 'info' && (
            <Info size={18} className="text-blue-400 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Fechar aviso"
            className="text-slate-400 hover:text-white p-1"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-amber-600 text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
      <WifiOff size={16} className="shrink-0" />
      <span>Modo offline — exibindo dados em cache</span>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
          compact ? 'px-3.5 text-xs' : 'px-4 text-sm'
        }`}
      >
        <Download size={16} />
        <span>Instalar App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[44px] ${
          compact ? 'px-3.5 text-xs' : 'px-4 text-sm'
        }`}
      >
        <Download size={16} />
        <span>{isIOS ? 'Instalar no iPhone' : 'App / Play Store'}</span>
      </button>

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? 'Instalar no iPhone ou iPad' : 'Instalar no Celular e Play Store'}
        subtitle="PWA pronto para tela inicial e pacote TWA (.aab)"
      >
        {isIOS ? (
          <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
            <p className="flex items-start gap-2.5">
              <Share size={18} className="text-blue-700 shrink-0 mt-0.5" />
              <span>
                1. Toque no botão <strong>Compartilhar</strong> na barra inferior do Safari.
              </span>
            </p>
            <p>
              2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
            </p>
            <p>
              3. Confirme em <strong>Adicionar</strong> — o Pelada Manager abrirá em tela cheia como app nativo.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
            <div>
              <h4 className="font-semibold text-slate-900 mb-1">Instalar agora no Android / Chrome</h4>
              <p>
                Abra o menu do navegador (três pontinhos no canto superior) e toque em{' '}
                <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <h4 className="font-semibold text-slate-900 mb-1">Publicar na Google Play Store (.aab / .apk)</h4>
              <p>
                Este aplicativo já está configurado como <strong>PWA completo</strong> (Manifesto, Service Worker offline e ícones 192px, 512px e Maskable). Depois de publicar a URL oficial (Vercel ou Firebase Hosting), basta colar o link em{' '}
                <strong>pwabuilder.com</strong> para gerar o pacote oficial <strong>Android (.aab e .apk)</strong> pronto para enviar ao Google Play Console.
              </p>
            </div>
          </div>
        )}
      </BottomSheet>
    </>
  );
};
