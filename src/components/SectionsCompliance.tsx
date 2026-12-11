import { useEffect, useState } from 'react';
import { CheckSquare, CloudSun, Plane, Radio, Radar, RotateCcw, Square } from 'lucide-react';
import { JMD_SECTIONS, type JmdSectionManual } from '../data/sectionsData';
import { TRANSLATIONS, type Language } from '../data/translations';

const CHECKLIST_STORAGE_KEY = 'jmd_sections_checklist_v1';

const SECTION_ICONS: Record<JmdSectionManual['id'], typeof CloudSun> = {
  'weather-forecasting': CloudSun,
  'aviation-forecasting': Plane,
  'communication-systems': Radio,
  'radar-remote-sensing': Radar,
};

interface SectionsComplianceProps {
  lang: Language;
}

export function SectionsCompliance({ lang }: SectionsComplianceProps) {
  const t = TRANSLATIONS[lang];
  const [activeId, setActiveId] = useState<JmdSectionManual['id']>('aviation-forecasting');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedMap));
    } catch {
      // Ignore storage error
    }
  }, [checkedMap]);

  const activeSection = JMD_SECTIONS.find((s) => s.id === activeId) || JMD_SECTIONS[0];
  const completedCount = activeSection.checklist.filter((c) => checkedMap[c.id]).length;

  const toggleItem = (id: string) => {
    setCheckedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetActiveChecklist = () => {
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const item of activeSection.checklist) {
        delete next[item.id];
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {t.sectionsTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">{t.sectionsDesc}</p>
      </div>

      {/* 4 JMD Section Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {JMD_SECTIONS.map((sec) => {
          const Icon = SECTION_ICONS[sec.id];
          const isActive = sec.id === activeSection.id;
          const done = sec.checklist.filter((c) => checkedMap[c.id]).length;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveId(sec.id)}
              className={`text-start p-4 rounded-lg border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Icon className={`w-5 h-5 ${isActive ? 'text-sky-300' : 'text-[#1D5FA7]'}`} />
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {done}/{sec.checklist.length}
                </span>
              </div>
              <div className="mt-2.5 text-sm font-bold leading-snug">
                {lang === 'en' ? sec.nameEn : sec.nameAr}
              </div>
              <div
                className={`mt-1 text-xs line-clamp-2 ${
                  isActive ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {lang === 'en' ? sec.roleTagEn : sec.roleTagAr}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Section Operational Manual */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span className="font-mono text-xs font-bold text-[#1D5FA7]" dir="ltr">
              JMD-{activeSection.code}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
              {lang === 'en' ? activeSection.nameEn : activeSection.nameAr}
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {lang === 'en' ? activeSection.roleTagEn : activeSection.roleTagAr}
          </span>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          {lang === 'en' ? activeSection.summaryEn : activeSection.summaryAr}
        </p>

        {/* ICAO References & Reports Owned */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <h3 className="font-semibold text-slate-900 mb-2">
              {lang === 'en' ? 'Governing ICAO Annex 3 / PANS-MET Clauses' : 'مرجعيات ملحق إيكاو 3 وPANS-MET الحاكمة'}
            </h3>
            <ul className="space-y-1 text-slate-600 font-mono" dir="ltr">
              {activeSection.icaoRefs.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 mb-2">{t.reportsOwnedTitle}</h3>
            <ul className="space-y-1 text-slate-700">
              {activeSection.reportsOwned.map((rep) => (
                <li key={rep} className="font-mono text-xs" dir="ltr">
                  • {rep}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Mandatory Timelines & Accuracy Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">{t.timelinesTitle}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Operational Standard' : 'المعيار التشغيلي'}</th>
                <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Mandatory Requirement / Target' : 'المتطلب الإلزامي / الهدف'}</th>
                <th className="py-2.5 px-4 text-end">{lang === 'en' ? 'Reference' : 'المرجع'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeSection.timelines.map((row, i) => (
                <tr key={i} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {lang === 'en' ? row.metricEn : row.metricAr}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {lang === 'en' ? row.targetEn : row.targetAr}
                  </td>
                  <td className="py-3 px-4 text-end font-mono text-slate-500 whitespace-nowrap" dir="ltr">
                    {row.ref}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Core Operational Instructions & SOPs + Interactive Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SOP Instructions */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">{t.responsibilitiesTitle}</h3>
          </div>
          <div className="divide-y divide-slate-200">
            {activeSection.sops.map((sop, idx) => (
              <div key={idx} className="p-4 space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                  <h4 className="text-sm font-bold text-slate-900">
                    {lang === 'en' ? sop.titleEn : sop.titleAr}
                  </h4>
                  <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap" dir="ltr">
                    {sop.ref}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {lang === 'en' ? sop.detailsEn : sop.detailsAr}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Shift Compliance Checklist */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{t.sectionChecklist}</h3>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {completedCount} / {activeSection.checklist.length} {t.checklistProgress}
              </p>
            </div>
            <button
              type="button"
              onClick={resetActiveChecklist}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.resetChecklist}
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {activeSection.checklist.map((item) => {
              const checked = !!checkedMap[item.id];
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    className="w-full text-start p-4 flex items-start gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 flex-1">
                      <p
                        className={`text-xs sm:text-sm leading-snug ${
                          checked ? 'text-slate-500 line-through' : 'text-slate-800'
                        }`}
                      >
                        {lang === 'en' ? item.textEn : item.textAr}
                      </p>
                      <span className="block font-mono text-[11px] text-slate-400" dir="ltr">
                        {item.ref}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
