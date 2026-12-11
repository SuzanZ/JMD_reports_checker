import { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Download,
  ExternalLink,
  FileCheck2,
  Globe,
  Menu,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ReportChecker } from './components/ReportChecker';
import { ReportGuides } from './components/ReportGuides';
import { SectionsCompliance } from './components/SectionsCompliance';
import { SetupPackageHub } from './components/SetupPackageHub';
import { StandardsReference } from './components/StandardsReference';
import { TRANSLATIONS, type Language } from './data/translations';
import type { ConcreteReportType, ReportType } from './validator/types';

type ActiveTab = 'checker' | 'guides' | 'sections' | 'standards' | 'setup';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('jmd_lang');
      return saved === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('checker');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkerPayload, setCheckerPayload] = useState<{
    text?: string;
    type?: ReportType;
    nonce: number;
  }>({ nonce: 0 });

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('jmd_lang', lang);
    } catch {
      // Ignore storage error
    }
  }, [lang]);

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof FileCheck2 }> = [
    { id: 'checker', label: t.navChecker, icon: FileCheck2 },
    { id: 'guides', label: t.navGuides, icon: BookOpen },
    { id: 'sections', label: t.navSections, icon: Building2 },
    { id: 'standards', label: t.navStandards, icon: Scale },
    { id: 'setup', label: t.navSetup, icon: Download },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label || t.navChecker;

  const handleTestInChecker = (text: string, type: ConcreteReportType) => {
    setCheckerPayload({ text, type, nonce: Date.now() });
    setActiveTab('checker');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0F2942] text-slate-100">
      {/* Institutional Brand */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-sky-300" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white">
              {t.brandShort}
            </div>
            <div className="text-[11px] text-slate-300 leading-snug">{t.brandFull}</div>
          </div>
        </div>
        <div className="mt-3 text-[11px] text-slate-400 leading-snug">{t.brandSubtitle}</div>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0 });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1D5FA7] text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Direct Links to Attached ICAO Reference PDFs */}
      <div className="px-4 py-4 border-t border-white/10 space-y-2 text-xs">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {lang === 'en' ? 'Source References (2025)' : 'المراجع الرسمية (2025)'}
        </div>
        <a
          href="/assets/aistudio/Annex_3_21_EN_64c59dac.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 text-slate-300 hover:text-white py-1 transition-colors"
        >
          <span className="truncate font-mono text-[11px]" dir="ltr">
            ICAO Annex 3 (21st Ed.)
          </span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
        </a>
        <a
          href="/assets/aistudio/PANS-MET__Doc10157_-2025_80aa600a.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 text-slate-300 hover:text-white py-1 transition-colors"
        >
          <span className="truncate font-mono text-[11px]" dir="ltr">
            PANS-MET (Doc 10157)
          </span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
        </a>
        <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400 font-mono text-start">
          <span dir="ltr" className="inline-block">OJAI • OJAM • OJAQ • OJAC</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:block w-[260px] shrink-0 border-e border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative w-[270px] max-w-[85vw] h-full shadow-xl">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 end-3 p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Contextual Breadcrumb + Single Primary Language Action */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline truncate">
                {t.breadcrumbRoot}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton
              lang={lang}
              onOpenSetupHub={() => {
                setActiveTab('setup');
                window.scrollTo({ top: 0 });
              }}
            />
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#163A5C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-sky-300" />
              {t.langSwitch}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'checker' && (
            <ReportChecker
              key={checkerPayload.nonce}
              lang={lang}
              initialText={checkerPayload.text}
              initialType={checkerPayload.type}
            />
          )}
          {activeTab === 'guides' && (
            <ReportGuides lang={lang} onTestInChecker={handleTestInChecker} />
          )}
          {activeTab === 'sections' && <SectionsCompliance lang={lang} />}
          {activeTab === 'standards' && <StandardsReference lang={lang} />}
          {activeTab === 'setup' && <SetupPackageHub lang={lang} />}
        </main>
      </div>
      <OfflineIndicator lang={lang} />
    </div>
  );
}
