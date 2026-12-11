import { ExternalLink, FileText } from 'lucide-react';
import {
  ATTACHMENT_A_MEASUREMENT,
  ATTACHMENT_B_FORECAST,
  JORDAN_WMO_HEADINGS,
  OFFICIAL_DOCUMENTS,
  TRANSITION_MILESTONES,
} from '../data/standardsData';
import { TRANSLATIONS, type Language } from '../data/translations';

interface StandardsReferenceProps {
  lang: Language;
}

export function StandardsReference({ lang }: StandardsReferenceProps) {
  const t = TRANSLATIONS[lang];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {t.standardsTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">{t.standardsDesc}</p>
      </div>

      {/* Attached Official ICAO Reference PDFs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {OFFICIAL_DOCUMENTS.map((doc) => (
          <div
            key={doc.id}
            className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#1D5FA7]" dir="ltr">
                  {doc.code}
                </span>
                <FileText className="w-4 h-4 text-slate-400" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'en' ? doc.titleEn : doc.titleAr}
              </h2>
              <p className="text-xs font-medium text-slate-600">
                {lang === 'en' ? doc.editionEn : doc.editionAr}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed pt-1">
                {lang === 'en' ? doc.scopeEn : doc.scopeAr}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <a
                href={doc.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#163A5C] rounded-md transition-colors whitespace-nowrap"
              >
                {t.openPdf}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* 2025-2026 ICAO Transition & IWXXM Milestones */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">{t.iwxxmTitle}</h2>
        </div>
        <div className="divide-y divide-slate-200">
          {TRANSITION_MILESTONES.map((m, idx) => (
            <div key={idx} className="p-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-baseline">
              <div className="md:col-span-3 font-mono text-xs font-bold text-[#1D5FA7] tabular-nums">
                {lang === 'en' ? m.dateEn : m.dateAr}
              </div>
              <div className="md:col-span-9 space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'en' ? m.titleEn : m.titleAr}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'en' ? m.descEn : m.descAr}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Attachments A & B Side-by-Side Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">{t.attachmentATitle}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Observed Element' : 'عنصر الرصد'}</th>
                  <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Desirable Accuracy' : 'الدقة المطلوبة'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ATTACHMENT_A_MEASUREMENT.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {lang === 'en' ? row.elementEn : row.elementAr}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 tabular-nums">
                      {lang === 'en' ? row.targetEn : row.targetAr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">{t.attachmentBTitle}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Forecast Element' : 'عنصر التنبؤ'}</th>
                  <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Operational Target' : 'معيار الدقة التشغيلي'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ATTACHMENT_B_FORECAST.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {lang === 'en' ? row.elementEn : row.elementAr}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 tabular-nums">
                      {lang === 'en' ? row.targetEn : row.targetAr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* WMO GTS Headings for Jordan */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">{t.wmoHeadingsTitle}</h2>
          <span className="font-mono text-xs text-slate-500" dir="ltr">
            TTAAii CCCC YYGGgg [BBB]
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4 text-start">TTAAii</th>
                <th className="py-2.5 px-4 text-start">CCCC</th>
                <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Report Type' : 'نوع التقرير'}</th>
                <th className="py-2.5 px-4 text-start">{lang === 'en' ? 'Operational Usage (Jordan)' : 'الاستخدام التشغيلي (الأردن)'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {JORDAN_WMO_HEADINGS.map((h) => (
                <tr key={h.tt} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono font-bold text-[#0F2942] text-start whitespace-nowrap">
                    <span dir="ltr" className="inline-block">{h.tt}</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-700 text-start whitespace-nowrap">
                    <span dir="ltr" className="inline-block">{h.origin}</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-800 text-start whitespace-nowrap">
                    <span dir="ltr" className="inline-block">{h.report}</span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 text-start">
                    {lang === 'en' ? h.descEn : h.descAr}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
