import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import type { Language } from '../data/translations';
import { isOfflineStandaloneRuntime, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Language;
  onOpenSetupHub?: () => void;
}

export function PWAInstallButton({ lang, onOpenSetupHub }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white bg-[#1D5FA7] hover:bg-[#174D8A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        {lang === 'en' ? 'Install App' : 'تثبيت البرنامج'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#1D5FA7]" />
          {lang === 'en' ? 'Install on iOS' : 'تثبيت على iOS'}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-lg bg-white border border-slate-200 p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  {lang === 'en' ? 'Install on iPhone / iPad' : 'التثبيت على iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-slate-700 space-y-1.5 list-decimal list-inside">
                <li>
                  {lang === 'en'
                    ? 'Tap the Share button in the Safari toolbar.'
                    : 'اضغط على زر المشاركة (Share) في شريط أدوات Safari.'}
                </li>
                <li>
                  {lang === 'en'
                    ? 'Scroll down and tap "Add to Home Screen".'
                    : 'مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#163A5C] rounded-md cursor-pointer"
              >
                {lang === 'en' ? 'Close' : 'إغلاق'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (onOpenSetupHub) {
    return (
      <button
        type="button"
        onClick={onOpenSetupHub}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-[#0F2942] bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 text-[#1D5FA7]" />
        <span className="hidden sm:inline">
          {lang === 'en' ? 'Download PC Setup' : 'تحميل نسخة الحاسوب'}
        </span>
        <span className="sm:hidden">{lang === 'en' ? 'PC Setup' : 'تحميل'}</span>
      </button>
    );
  }

  return null;
}

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();

  if (isOnline || isOfflineStandaloneRuntime()) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-md bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === 'en'
          ? 'Offline Mode — Validation engine and cached compliance guides remain active.'
          : 'الوضع دون اتصال — محرك التدقيق والأدلة المخزّنة تعمل بكامل كفاءتها.'}
      </span>
    </div>
  );
}
