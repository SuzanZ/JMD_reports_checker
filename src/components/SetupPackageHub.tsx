import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileArchive,
  FileCode2,
  HardDrive,
  Laptop,
  Loader2,
  MonitorDown,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { Language } from '../data/translations';
import { SETUP_PACKAGE_META } from '../data/setupPackageMeta';
import { isOfflineStandaloneRuntime, usePWAInstall } from '../hooks/usePWAInstall';
import {
  verifyStandaloneHtmlBytes,
  verifyZipArchiveBytes,
} from '../utils/downloadVerification';

interface SetupPackageHubProps {
  lang: Language;
}

type OsGuideTab = 'windows' | 'unix' | 'portable' | 'pwa';

function triggerBlobDownload(bytes: Uint8Array, mimeType: string, fileName: string) {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
}

export function SetupPackageHub({ lang }: SetupPackageHubProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOfflineEdition = isOfflineStandaloneRuntime();
  const [osTab, setOsTab] = useState<OsGuideTab>('windows');
  const [copiedHash, setCopiedHash] = useState<'zip' | 'html' | null>(null);
  const [downloading, setDownloading] = useState<'zip' | 'html' | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<'zip' | 'html' | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleCopyHash = async (value: string, key: 'zip' | 'html') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHash(key);
      setTimeout(() => setCopiedHash(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleVerifiedDownload = async (kind: 'zip' | 'html') => {
    setDownloading(kind);
    setDownloadError(null);
    setDownloadSuccess(null);

    const isZip = kind === 'zip';
    const rawUrl = isZip ? SETUP_PACKAGE_META.zipUrl : SETUP_PACKAGE_META.htmlUrl;
    const fileName = isZip ? SETUP_PACKAGE_META.zipFileName : SETUP_PACKAGE_META.htmlFileName;
    const hashTag = (isZip ? SETUP_PACKAGE_META.zipSha256 : SETUP_PACKAGE_META.htmlSha256).slice(0, 10);
    const mimeType = isZip ? 'application/zip' : 'text/html;charset=utf-8';

    try {
      // Resolve relative to current origin/base and append version hash to bypass stale caches
      const resolvedUrl = new URL(rawUrl.replace(/^\//, ''), window.location.origin + '/');
      if (hashTag) {
        resolvedUrl.searchParams.set('v', hashTag);
      }

      const response = await fetch(resolvedUrl.toString(), {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const check = isZip
        ? verifyZipArchiveBytes(bytes)
        : verifyStandaloneHtmlBytes(bytes);

      if (!check.valid) {
        throw new Error(check.reason || 'Integrity verification failed.');
      }

      triggerBlobDownload(bytes, mimeType, fileName);
      setDownloadSuccess(kind);
      window.setTimeout(() => {
        setDownloadSuccess((prev) => (prev === kind ? null : prev));
      }, 4000);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setDownloadError(
        lang === 'en'
          ? `Could not verify ${fileName} (${detail}). Please refresh the page once and try again.`
          : `تعذّر التحقق من سلامة الملف ${fileName} (${detail}). يرجى تحديث الصفحة مرة واحدة والمحاولة مجدداً.`
      );
    } finally {
      setDownloading(null);
    }
  };

  const osTabs: Array<{ id: OsGuideTab; labelEn: string; labelAr: string }> = [
    { id: 'windows', labelEn: 'Windows 10 / 11', labelAr: 'ويندوز 10 / 11' },
    { id: 'unix', labelEn: 'macOS & Linux', labelAr: 'macOS و Linux' },
    { id: 'portable', labelEn: 'Air-Gapped / USB', labelAr: 'معزول / ذاكرة USB' },
    { id: 'pwa', labelEn: 'Browser Desktop App', labelAr: 'تطبيق سطح مكتب (PWA)' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {lang === 'en'
            ? 'PC Setup & Offline Installation Package'
            : 'حزمة التثبيت والتنزيل على أي جهاز حاسوب'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          {lang === 'en'
            ? 'Download the self-contained JMD ICAO-MET Compliance & Validation Suite to install on any Windows, macOS, or Linux workstation. Runs 100% offline with zero external servers, zero Node.js dependencies, and no administrator privileges required.'
            : 'قم بتنزيل منظومة الامتثال وتدقيق تقارير إيكاو للأرصاد الجوية الأردنية لتثبيتها على أي جهاز يعمل بنظام Windows أو macOS أو Linux. تعمل المنظومة بالكامل دون إنترنت ودون خادم خارجي أو صلاحيات مسؤول (Administrator).'}
        </p>
      </div>

      {/* Offline Runtime Status Notice (shown when already opened from downloaded file) */}
      {isOfflineEdition ? (
        <section className="bg-emerald-50 border border-emerald-200 rounded-lg p-5 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-emerald-900">
              {lang === 'en'
                ? 'Installed Offline Desktop Edition Active'
                : 'النسخة المكتبية المستقلة قيد التشغيل محلياً'}
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              {lang === 'en'
                ? 'You are running the standalone offline package directly from this PC. All 15 meteorological validators, bilingual English/Arabic coding guides, JMD section checklists, and the local audit log operate without an internet connection.'
                : 'أنت تشغّل حالياً الحزمة المستقلة محلياً على هذا الحاسوب دون اتصال بالإنترنت. جميع مدققات التقارير الـ 15 والأدلة العربية/الإنجليزية وقوائم التحقق وسجل التدقيق تعمل بالكامل محلياً.'}
            </p>
          </div>
        </section>
      ) : (
        /* Primary Download Cards */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Option 1: Complete Cross-Platform Setup Package (.zip) */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-[#0F2942] text-sky-300 flex items-center justify-center shrink-0">
                    <FileArchive className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#1D5FA7]">
                      {lang === 'en' ? 'Recommended for JMD PCs' : 'موصى به لأجهزة الإدارة'}
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900">
                      {lang === 'en'
                        ? 'Complete PC Setup Installer Package (.zip)'
                        : 'حزمة التثبيت الكاملة للحاسوب (.zip)'}
                    </h2>
                  </div>
                </div>
                <span
                  dir="ltr"
                  className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded whitespace-nowrap"
                >
                  {SETUP_PACKAGE_META.zipSizeLabel}
                </span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                {lang === 'en'
                  ? 'Includes the complete offline standalone software, automated Windows 10/11 Desktop & Start Menu installer (Install-Windows.bat), clean uninstaller, macOS/Linux setup script, official desktop icons, and bilingual deployment manual.'
                  : 'تتضمن البرنامج المستقل الكامل للعمل دون إنترنت، ومثبّت ويندوز 10/11 التلقائي مع اختصار سطح المكتب وقائمة ابدأ (Install-Windows.bat)، وأداة الإزالة، وسكربت macOS/Linux، والأيقونات الرسمية، ودليل التثبيت بالعربية والإنجليزية.'}
              </p>

              {/* Package Metadata Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">
                    {lang === 'en' ? 'Release Version' : 'رقم الإصدار'}
                  </div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5" dir="ltr">
                    v{SETUP_PACKAGE_META.version}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">
                    {lang === 'en' ? 'Target Platforms' : 'أنظمة التشغيل'}
                  </div>
                  <div className="font-medium text-slate-900 mt-0.5">
                    Windows / macOS / Linux
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="text-slate-500">
                    {lang === 'en' ? 'Offline Capability' : 'العمل دون إنترنت'}
                  </div>
                  <div className="font-semibold text-emerald-700 mt-0.5">
                    {lang === 'en' ? '100% Offline Ready' : 'جاهز 100% دون إنترنت'}
                  </div>
                </div>
              </div>

              {SETUP_PACKAGE_META.zipSha256 && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[11px]">
                  <div className="truncate font-mono text-slate-600" dir="ltr">
                    <span className="font-semibold text-slate-700">SHA-256: </span>
                    {SETUP_PACKAGE_META.zipSha256}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyHash(SETUP_PACKAGE_META.zipSha256, 'zip')}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedHash === 'zip' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedHash === 'zip'
                      ? lang === 'en'
                        ? 'Copied'
                        : 'تم النسخ'
                      : lang === 'en'
                        ? 'Copy'
                        : 'نسخ'}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={downloading !== null}
                  onClick={() => {
                    void handleVerifiedDownload('zip');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D5FA7] hover:bg-[#174D8A] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {downloading === 'zip' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : downloadSuccess === 'zip' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {downloading === 'zip'
                    ? lang === 'en'
                      ? 'Verifying & Downloading Archive...'
                      : 'جارٍ التحقق وتحميل الحزمة...'
                    : downloadSuccess === 'zip'
                      ? lang === 'en'
                        ? 'Verified Archive Downloaded'
                        : 'تم تحميل الحزمة والتحقق من سلامتها'
                      : lang === 'en'
                        ? 'Download PC Setup Package (.zip)'
                        : 'تحميل حزمة التثبيت الكاملة (.zip)'}
                </button>
                <span className="text-xs text-slate-500 font-mono" dir="ltr">
                  {SETUP_PACKAGE_META.zipFileName}
                </span>
              </div>
              {downloadError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{downloadError}</span>
                </div>
              )}
            </div>
          </section>

          {/* Option 2 & 3: Portable Single-File + Browser Desktop App (PWA) */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Portable Single-File HTML */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-md bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <FileCode2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {lang === 'en'
                        ? 'Portable Single-File Edition (.html)'
                        : 'النسخة المحمولة بملف واحد (.html)'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {lang === 'en'
                        ? 'Zero installation — double-click on any PC or USB'
                        : 'بدون تثبيت — انقر نقراً مزدوجاً على أي حاسوب أو USB'}
                    </p>
                  </div>
                </div>
                <span
                  dir="ltr"
                  className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap"
                >
                  {SETUP_PACKAGE_META.htmlSizeLabel}
                </span>
              </div>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => {
                  void handleVerifiedDownload('html');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#163A5C] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {downloading === 'html' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-sky-300" />
                ) : downloadSuccess === 'html' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                ) : (
                  <HardDrive className="w-4 h-4 text-sky-300" />
                )}
                {downloading === 'html'
                  ? lang === 'en'
                    ? 'Verifying & Downloading...'
                    : 'جارٍ التحقق والتحميل...'
                  : downloadSuccess === 'html'
                    ? lang === 'en'
                      ? 'Verified Offline App Downloaded'
                      : 'تم تحميل النسخة المحمولة بنجاح'
                    : lang === 'en'
                      ? 'Download Portable Offline App (.html)'
                      : 'تحميل النسخة المحمولة دون تثبيت (.html)'}
              </button>
            </section>

            {/* Browser Desktop App (PWA) */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-md bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <MonitorDown className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {lang === 'en'
                        ? 'Direct Browser Desktop App (PWA)'
                        : 'تثبيت كتطبيق سطح مكتب عبر المتصفح (PWA)'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {lang === 'en'
                        ? 'Chrome / Microsoft Edge offline standalone window'
                        : 'نافذة مستقلة عبر Chrome أو Microsoft Edge مع تخزين مؤقت'}
                    </p>
                  </div>
                </div>
              </div>

              {isInstalled ? (
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-md">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {lang === 'en'
                    ? 'Desktop App is already installed on this device.'
                    : 'التطبيق مثبت بالفعل على هذا الجهاز.'}
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => {
                    void install();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1D5FA7] hover:bg-[#174D8A] rounded-md transition-colors cursor-pointer"
                >
                  <MonitorDown className="w-4 h-4" />
                  {lang === 'en'
                    ? 'Install Desktop App Now'
                    : 'تثبيت تطبيق سطح المكتب الآن'}
                </button>
              ) : (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-2.5 leading-relaxed">
                  {lang === 'en'
                    ? 'To install directly via browser, open the app URL in Chrome or Edge and click the Install icon in the address bar (or use the ZIP setup package above for offline PC deployment).'
                    : 'للتثبيت المباشر عبر المتصفح، افتح الرابط في Chrome أو Edge واضغط على أيقونة التثبيت في شريط العنوان (أو استخدم حزمة ZIP أعلاه للتثبيت الكامل دون إنترنت).'}
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Package Contents Manifest Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1D5FA7]" />
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === 'en'
                ? 'Setup Package Contents (JMD-ICAO-MET-Setup-Package.zip)'
                : 'محتويات حزمة التثبيت (JMD-ICAO-MET-Setup-Package.zip)'}
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {SETUP_PACKAGE_META.includedFiles.length}{' '}
            {lang === 'en' ? 'items' : 'ملفات'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-5 text-start">
                  {lang === 'en' ? 'File Name' : 'اسم الملف'}
                </th>
                <th className="py-2.5 px-5 text-start">
                  {lang === 'en' ? 'Purpose & Function' : 'الوظيفة والاستخدام'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {SETUP_PACKAGE_META.includedFiles.map((item) => (
                <tr key={item.name} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-5 font-mono font-semibold text-slate-900 whitespace-nowrap text-start">
                    <span dir="ltr" className="inline-block">
                      {item.name}
                    </span>
                  </td>
                  <td className="py-2.5 px-5 text-slate-600 leading-relaxed">
                    {lang === 'en' ? item.roleEn : item.roleAr}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* OS-Specific Step-by-Step Deployment Guide */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-[#0F2942]" />
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === 'en'
                ? 'Step-by-Step PC Installation Instructions'
                : 'تعليمات التثبيت خطوة بخطوة على الحاسوب'}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label={lang === 'en' ? 'Operating System Instructions' : 'تعليمات نظام التشغيل'}
            className="inline-flex flex-wrap rounded-md border border-slate-200 overflow-hidden bg-white"
          >
            {osTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={osTab === tab.id}
                onClick={() => setOsTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  osTab === tab.id
                    ? 'bg-[#0F2942] text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {lang === 'en' ? tab.labelEn : tab.labelAr}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 text-sm text-slate-700 space-y-3">
          {osTab === 'windows' && (
            <ol className="space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>
                {lang === 'en'
                  ? 'Click "Download PC Setup Package (.zip)" above and save JMD-ICAO-MET-Setup-Package.zip to your PC.'
                  : 'اضغط على "تحميل حزمة التثبيت الكاملة (.zip)" أعلاه واحفظ ملف JMD-ICAO-MET-Setup-Package.zip على حاسوبك.'}
              </li>
              <li>
                {lang === 'en'
                  ? 'Right-click the downloaded ZIP file and select "Extract All..." to unpack the JMD-ICAO-MET-Setup folder.'
                  : 'انقر بزر الفأرة الأيمن على الملف المضغوط واختر "استخراج الكل" (Extract All) لفك ضغط مجلد JMD-ICAO-MET-Setup.'}
              </li>
              <li>
                {lang === 'en'
                  ? 'Open the extracted folder and double-click Install-Windows.bat. No administrator rights are required.'
                  : 'افتح المجلد المستخرج وانقر نقراً مزدوجاً على ملف Install-Windows.bat (لا يتطلب صلاحيات مسؤول).'}
              </li>
              <li>
                {lang === 'en'
                  ? 'The installer copies the software into %LOCALAPPDATA%\\JMD-ICAO-MET-Suite, creates a "JMD ICAO-MET Suite" shortcut on your Desktop and Start Menu, and opens the application in standalone desktop window mode.'
                  : 'سيقوم المثبّت بنسخ البرنامج إلى %LOCALAPPDATA%\\JMD-ICAO-MET-Suite وإنشاء اختصار "JMD ICAO-MET Suite" على سطح المكتب وقائمة ابدأ وتشغيله كنافذة سطح مكتب مستقلة.'}
              </li>
              <li>
                {lang === 'en'
                  ? 'To uninstall at any time, double-click Uninstall-Windows.bat inside the installation folder.'
                  : 'لإزالة البرنامج لاحقاً في أي وقت، شغّل ملف Uninstall-Windows.bat داخل مجلد التثبيت.'}
              </li>
            </ol>
          )}

          {osTab === 'unix' && (
            <div className="space-y-3">
              <ol className="space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  {lang === 'en'
                    ? 'Download and extract JMD-ICAO-MET-Setup-Package.zip.'
                    : 'قم بتنزيل وفك ضغط ملف JMD-ICAO-MET-Setup-Package.zip.'}
                </li>
                <li>
                  {lang === 'en'
                    ? 'Open Terminal inside the extracted JMD-ICAO-MET-Setup folder and run:'
                    : 'افتح الطرفية (Terminal) داخل مجلد JMD-ICAO-MET-Setup المستخرج ونفّذ الأمر التالي:'}
                </li>
              </ol>
              <div
                dir="ltr"
                className="flex items-center gap-2 bg-slate-900 text-slate-100 font-mono text-xs px-4 py-3 rounded-md overflow-x-auto"
              >
                <Terminal className="w-4 h-4 text-sky-400 shrink-0" />
                <code>chmod +x Install-macOS-Linux.sh && ./Install-macOS-Linux.sh</code>
              </div>
              <p className="text-xs text-slate-600">
                {lang === 'en'
                  ? 'On macOS, this installs to ~/Applications/JMD-ICAO-MET-Suite with a clickable launcher. On Linux, it installs to ~/.local/share/jmd-icao-met-suite and registers an Applications menu entry.'
                  : 'على نظام macOS يتم التثبيت داخل ~/Applications/JMD-ICAO-MET-Suite مع مشغّل مباشر. وعلى Linux يتم التثبيت في ~/.local/share/jmd-icao-met-suite وتسجيله في قائمة التطبيقات.'}
              </p>
            </div>
          )}

          {osTab === 'portable' && (
            <ol className="space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>
                {lang === 'en'
                  ? 'Download the single file JMD-ICAO-MET-Suite.html (or copy it from the extracted ZIP).'
                  : 'قم بتنزيل الملف الواحد JMD-ICAO-MET-Suite.html (أو انسخه من داخل الملف المضغوط).'}
              </li>
              <li>
                {lang === 'en'
                  ? 'Transfer it via USB drive or internal JMD network share to any air-gapped forecasting, aviation, radar, or communication workstation.'
                  : 'انقله عبر ذاكرة USB أو الشبكة الداخلية للإدارة إلى أي محطة عمل معزولة في أقسام التنبؤات أو الطيران أو الرادار أو الاتصالات.'}
              </li>
              <li>
                {lang === 'en'
                  ? 'Double-click JMD-ICAO-MET-Suite.html to run immediately in Chrome, Edge, or Firefox—all validation rules, coding guides, and audit logs work 100% offline.'
                  : 'انقر نقراً مزدوجاً على JMD-ICAO-MET-Suite.html للعمل فوراً عبر Chrome أو Edge أو Firefox؛ حيث تعمل كافة قواعد التدقيق والأدلة وسجل التدقيق دون اتصال بالإنترنت.'}
              </li>
            </ol>
          )}

          {osTab === 'pwa' && (
            <ol className="space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>
                {lang === 'en'
                  ? 'Open this web application directly in Google Chrome or Microsoft Edge on your PC.'
                  : 'افتح تطبيق الويب هذا مباشرة في متصفح Google Chrome أو Microsoft Edge على حاسوبك.'}
              </li>
              <li>
                {lang === 'en'
                  ? 'Click the "Install App" button in the top bar (or click the Install App icon on the right side of the browser address bar).'
                  : 'اضغط على زر "تثبيت البرنامج" في الشريط العلوي (أو أيقونة التثبيت في شريط العنوان بالمتصفح).'}
              </li>
              <li>
                {lang === 'en'
                  ? 'Confirm "Install" to add JMD ICAO-MET Suite to your Start Menu / Applications folder with automatic offline service worker caching.'
                  : 'أكّد خيار "تثبيت" لإضافة المنظومة إلى قائمة ابدأ / التطبيقات مع تخزين مؤقت تلقائي للعمل دون إنترنت.'}
              </li>
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
