import React, { useState } from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'sidebar' | 'settings';
  onNotify?: (msg: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="px-3 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          Aplikasi IMRAN AI sudah dipasang dan berjalan dalam mod PWA kendiri.
        </div>
      );
    }
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onNotify) {
        onNotify('IMRAN AI berjaya dipasang ke skrin utama.');
      }
      return;
    }
    setShowIOSGuide(true);
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={handleInstallClick}
        className={
          variant === 'sidebar'
            ? 'w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-white accent-bg flex items-center justify-center gap-2 transition-colors cursor-pointer'
            : variant === 'settings'
              ? 'min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-2 transition-colors cursor-pointer'
              : 'min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Pasang Aplikasi</span>
      </button>
    );
  }

  if (isIOS || variant === 'settings') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'sidebar'
              ? 'w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#161D27] flex items-center justify-center gap-2 transition-colors cursor-pointer'
              : variant === 'settings'
                ? 'min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer'
                : 'min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5 accent-text shrink-0" />
          <span>{isIOS ? 'Pasang di iOS' : 'Panduan Pasang PWA'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isIOS ? 'Pasang IMRAN AI di iPhone / iPad' : 'Pasang IMRAN AI sebagai Aplikasi'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan pasang"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">1.</span>
                    <span>
                      Tekan butang <strong className="inline-flex items-center gap-1"><Share className="w-3 h-3" /> Kongsi (Share)</strong> pada bar Safari di bahagian bawah atau atas skrin.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">2.</span>
                    <span>
                      Skrol ke bawah dan pilih <strong>Tambah ke Skrin Utama (Add to Home Screen)</strong>, kemudian tekan <strong>Tambah</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <li>
                    1. Pada Chrome / Edge Desktop atau Android, tekan ikon <strong>Pasang (Install)</strong> di bar alamat pelayar atau menu titik tiga pelayar.
                  </li>
                  <li>
                    2. Pilih <strong>Pasang IMRAN AI</strong> atau <strong>Tambah ke Skrin Utama</strong> untuk melancarkannya sebagai aplikasi kendiri dengan sokongan luar talian.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[40px] rounded-xl bg-slate-100 dark:bg-[#18202B] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
