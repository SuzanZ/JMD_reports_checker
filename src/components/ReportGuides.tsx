import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Search, XCircle } from 'lucide-react';
import { REPORT_GUIDES, type ReportGuide } from '../data/reportsData';
import { TRANSLATIONS, type Language } from '../data/translations';
import type { ConcreteReportType } from '../validator/types';

interface ReportGuidesProps {
  lang: Language;
  onTestInChecker: (text: string, type: ConcreteReportType) => void;
}

const CATEGORIES: Array<{ id: 'ALL' | ReportGuide['category']; en: string; ar: string }> = [
  { id: 'ALL', en: 'All Reports', ar: 'كافة التقارير' },
  { id: 'OBSERVATION', en: 'Observations', ar: 'تقارير الرصد' },
  { id: 'FORECAST', en: 'Forecasts', ar: 'التنبؤات' },
  { id: 'SYNOPTIC', en: 'Synoptic', ar: 'السينوبتيكية' },
  { id: 'WARNING', en: 'Warnings', ar: 'التحذيرات' },
  { id: 'ADVISORY', en: 'Advisories', ar: 'النشرات الاستشارية' },
];

export function ReportGuides({ lang, onTestInChecker }: ReportGuidesProps) {
  const t = TRANSLATIONS[lang];
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | ReportGuide['category']>('ALL');
  const [selectedId, setSelectedId] = useState<ConcreteReportType>('METAR');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return REPORT_GUIDES.filter((r) => {
      if (category !== 'ALL' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.titleEn.toLowerCase().includes(q) ||
        r.titleAr.toLowerCase().includes(q) ||
        r.overviewEn.toLowerCase().includes(q) ||
        r.overviewAr.toLowerCase().includes(q) ||
        r.reference.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  const activeGuide =
    filtered.find((r) => r.id === selectedId) || filtered[0] || REPORT_GUIDES[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {t.guidesTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">{t.guidesDesc}</p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchReports}
            className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1D5FA7] focus:ring-2 focus:ring-[#1D5FA7]/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === c.id
                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {lang === 'en' ? c.en : c.ar}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Report Selector List */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 flex justify-between">
            <span>{lang === 'en' ? 'Report Types' : 'أنواع التقارير'}</span>
            <span className="font-mono tabular-nums">{filtered.length}</span>
          </div>
          {filtered.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">
              {lang === 'en' ? 'No matching report types.' : 'لا توجد تقارير مطابقة.'}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const isActive = item.id === activeGuide.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-start px-3.5 py-3 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-sky-50/90 text-[#0F2942]'
                          : 'bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold" dir="ltr">
                          {item.code}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500" dir="ltr">
                          {item.wmoTT.split(' ')[0]}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600 line-clamp-1">
                        {lang === 'en' ? item.titleEn : item.titleAr}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Detailed Coding Guide */}
        <article className="lg:col-span-9 space-y-5">
          {/* Header & Regulatory Metadata */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="font-mono text-xs font-bold text-[#1D5FA7]" dir="ltr">
                  {activeGuide.code} • {activeGuide.reference}
                </div>
                <h2 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
                  {lang === 'en' ? activeGuide.titleEn : activeGuide.titleAr}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onTestInChecker(activeGuide.validExample, activeGuide.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D5FA7] hover:bg-[#174D8A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
              >
                {t.testInChecker}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {lang === 'en' ? activeGuide.overviewEn : activeGuide.overviewAr}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <span className="font-semibold text-slate-500 block">
                  {lang === 'en' ? 'WMO GTS Heading Designator' : 'معرّف ترويسة WMO GTS'}
                </span>
                <span className="mt-0.5 block font-mono text-slate-900 font-medium" dir="ltr">
                  {activeGuide.wmoTT}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500 block">
                  {lang === 'en' ? 'Issuance & Timing Standard' : 'معيار التكرار والتوقيت'}
                </span>
                <span className="mt-0.5 block text-slate-800">
                  {lang === 'en' ? activeGuide.frequencyEn : activeGuide.frequencyAr}
                </span>
              </div>
            </div>
          </div>

          {/* Element Sequence & Template Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{t.templateStructure}</h3>
              <span className="text-[11px] font-mono text-slate-500" dir="ltr">
                M = Mandatory • C = Conditional • O = Optional
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 text-start whitespace-nowrap">{t.colField}</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap">{t.colReq}</th>
                    <th className="py-2.5 px-4 text-start whitespace-nowrap">{t.colFormat}</th>
                    <th className="py-2.5 px-4 text-start">{t.colRule}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeGuide.template.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {lang === 'en' ? row.elementEn : row.elementAr}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                        {row.req}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#0F2942] font-medium text-start">
                        <span dir="ltr" className="inline-block">{row.format}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 leading-relaxed">
                        {lang === 'en' ? row.ruleEn : row.ruleAr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mandatory Validation Rules */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">{t.keyRulesTitle}</h3>
            <ul className="divide-y divide-slate-100">
              {activeGuide.validationRules.map((rule, idx) => (
                <li key={idx} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-sm">
                  <span className="text-slate-800">{lang === 'en' ? rule.en : rule.ar}</span>
                  <span className="font-mono text-xs text-slate-500 whitespace-nowrap shrink-0" dir="ltr">
                    {rule.ref}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Valid vs Invalid Operational Examples */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Valid Example */}
            <div className="bg-white border border-emerald-200 rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-emerald-800 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    {t.validExample}
                  </div>
                  <button
                    type="button"
                    onClick={() => onTestInChecker(activeGuide.validExample, activeGuide.id)}
                    className="text-xs font-medium text-[#1D5FA7] hover:underline cursor-pointer"
                  >
                    {t.testInChecker}
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="p-3 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-900 whitespace-pre-wrap break-words"
                >
                  {activeGuide.validExample}
                </pre>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'en' ? activeGuide.validNoteEn : activeGuide.validNoteAr}
                </p>
              </div>
            </div>

            {/* Invalid Example */}
            <div className="bg-white border border-red-200 rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-red-700 text-xs font-bold">
                    <XCircle className="w-4 h-4" />
                    {t.invalidExample}
                  </div>
                  <button
                    type="button"
                    onClick={() => onTestInChecker(activeGuide.invalidExample, activeGuide.id)}
                    className="text-xs font-medium text-[#1D5FA7] hover:underline cursor-pointer"
                  >
                    {t.testInChecker}
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="p-3 bg-red-50/40 border border-red-200/80 rounded text-xs font-mono text-slate-900 whitespace-pre-wrap break-words"
                >
                  {activeGuide.invalidExample}
                </pre>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'en' ? activeGuide.invalidNoteEn : activeGuide.invalidNoteAr}
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
