import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileCheck2,
  Info,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { TRANSLATIONS, type Language } from '../data/translations';
import {
  applyTokenFix,
  JMD_SAMPLE_REPORTS,
  validateReport,
  type ReportType,
  type ValidationResult,
} from '../validator';

interface AuditLogEntry {
  id: string;
  timestampUtc: string;
  reportType: string;
  status: ValidationResult['status'];
  errorCount: number;
  warningCount: number;
  snippet: string;
  fullText: string;
}

const AUDIT_STORAGE_KEY = 'jmd_icao_met_audit_log_v1';

const REPORT_TYPE_OPTIONS: Array<{ value: ReportType; labelEn: string; labelAr: string }> = [
  { value: 'AUTO', labelEn: 'Auto-Detect Format', labelAr: 'كشف تلقائي للنوع' },
  { value: 'METAR', labelEn: 'METAR — Routine Aerodrome Report', labelAr: 'METAR — تقرير مطار روتيني' },
  { value: 'SPECI', labelEn: 'SPECI — Special Aerodrome Report', labelAr: 'SPECI — تقرير مطار خاص' },
  { value: 'TAF', labelEn: 'TAF — Aerodrome Forecast', labelAr: 'TAF — تنبؤ المطار' },
  { value: 'SYNOP', labelEn: 'SYNOP — Surface Synoptic (FM 12)', labelAr: 'SYNOP — تقرير سينوبتيكي سطحي (FM 12)' },
  { value: 'SIGMET', labelEn: 'SIGMET — En-Route Hazard Warning', labelAr: 'SIGMET — تحذير ظواهر خطرة على المسار' },
  { value: 'AIRMET', labelEn: 'AIRMET — Low-Level Hazard Warning', labelAr: 'AIRMET — تحذير المستويات المنخفضة' },
  { value: 'GAMET', labelEn: 'GAMET — Low-Level Area Forecast', labelAr: 'GAMET — تنبؤ منطقة منخفض' },
  { value: 'LOCAL_MET_REPORT', labelEn: 'MET REPORT / SPECIAL (Local ATS)', labelAr: 'MET REPORT / SPECIAL (محلي لـ ATS)' },
  { value: 'AD_WRNG', labelEn: 'AD WRNG — Aerodrome Warning', labelAr: 'AD WRNG — تحذير المطار' },
  { value: 'WS_WRNG', labelEn: 'WS WRNG — Wind Shear Warning', labelAr: 'WS WRNG — تحذير قص الرياح' },
  { value: 'ARS', labelEn: 'ARS — Special Air-Report', labelAr: 'ARS — تقرير جوي خاص من الطائرات' },
  { value: 'VA_ADVISORY', labelEn: 'VA ADVISORY — Volcanic Ash', labelAr: 'VA ADVISORY — نشرة الرماد البركاني' },
  { value: 'TC_ADVISORY', labelEn: 'TC ADVISORY — Tropical Cyclone', labelAr: 'TC ADVISORY — نشرة الإعصار المداري' },
  { value: 'SWX_ADVISORY', labelEn: 'SWX ADVISORY — Space Weather', labelAr: 'SWX ADVISORY — نشرة طقس الفضاء' },
  { value: 'VONA', labelEn: 'VONA — Volcano Observatory Notice', labelAr: 'VONA — إشعار مرصد البراكين' },
];

interface ReportCheckerProps {
  lang: Language;
  initialText?: string;
  initialType?: ReportType;
}

export function ReportChecker({ lang, initialText, initialType }: ReportCheckerProps) {
  const t = TRANSLATIONS[lang];
  const [inputText, setInputText] = useState<string>(
    initialText || JMD_SAMPLE_REPORTS[0].text
  );
  const [selectedType, setSelectedType] = useState<ReportType>(initialType || 'AUTO');
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    initialText ? '' : JMD_SAMPLE_REPORTS[0].id
  );
  const [checkPulse, setCheckPulse] = useState(false);
  const [copied, setCopied] = useState(false);
  const [justLogged, setJustLogged] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const verdictRef = useRef<HTMLDivElement | null>(null);

  // Quick Builder state (METAR / TAF / SYNOP)
  const [builderMode, setBuilderMode] = useState<'METAR' | 'TAF' | 'SYNOP'>('METAR');
  const [bStation, setBStation] = useState('OJAI');
  const [bDay, setBDay] = useState('11');
  const [bHourMin, setBHourMin] = useState('0600');
  const [bWind, setBWind] = useState('27012KT');
  const [bVis, setBVis] = useState('9999');
  const [bWx, setBWx] = useState('');
  const [bCloud, setBCloud] = useState('FEW030 SCT080');
  const [bTemp, setBTemp] = useState('22/09');
  const [bQnh, setBQnh] = useState('Q1016');
  const [bTrend, setBTrend] = useState('NOSIG');
  const [bValidity, setBValidity] = useState('1106/1212');
  const [bIncludeWmo, setBIncludeWmo] = useState(true);
  const [bWmoStation, setBWmoStation] = useState('40270');

  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(AUDIT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AuditLogEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialText) {
      setInputText(initialText);
      setSelectedType(initialType || 'AUTO');
      setSelectedSampleId('');
    }
  }, [initialText, initialType]);

  useEffect(() => {
    try {
      localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(auditLog));
    } catch {
      // Ignore storage quota errors
    }
  }, [auditLog]);

  const result = useMemo(
    () => validateReport(inputText, selectedType),
    [inputText, selectedType]
  );

  const handleValidateClick = () => {
    setCheckPulse(true);
    verdictRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => setCheckPulse(false), 650);
  };

  const handleApplyFix = (wrongToken: string, correctedToken: string) => {
    setInputText((prev) => applyTokenFix(prev, wrongToken, correctedToken));
    setSelectedSampleId('');
    setCheckPulse(true);
    setTimeout(() => setCheckPulse(false), 650);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inputText.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const handleRecordAudit = () => {
    const now = new Date();
    const utc = now.toISOString().replace('T', ' ').slice(0, 19) + 'Z';
    const entry: AuditLogEntry = {
      id: `${Date.now()}`,
      timestampUtc: utc,
      reportType: result.detectedType,
      status: result.status,
      errorCount: result.errorCount,
      warningCount: result.warningCount,
      snippet: inputText.replace(/\s+/g, ' ').trim().slice(0, 96),
      fullText: inputText.trim(),
    };
    setAuditLog((prev) => [entry, ...prev].slice(0, 25));
    setJustLogged(true);
    setTimeout(() => setJustLogged(false), 1800);
  };

  const handleBuildInsert = () => {
    const dd = bDay.padStart(2, '0').slice(0, 2);
    const hhmm = bHourMin.padStart(4, '0').slice(0, 4);
    let built = '';

    if (builderMode === 'METAR') {
      const wmo = bIncludeWmo ? `SAJD31 OJAM ${dd}${hhmm}\n` : '';
      const mid = bVis === 'CAVOK' ? 'CAVOK' : [bVis, bWx.trim(), bCloud.trim()].filter(Boolean).join(' ');
      built = `${wmo}METAR ${bStation} ${dd}${hhmm}Z ${bWind} ${mid} ${bTemp} ${bQnh} ${bTrend}=`.replace(/\s+/g, ' ').replace('\n ', '\n');
      if (bIncludeWmo) {
        built = `SAJD31 OJAM ${dd}${hhmm}\nMETAR ${bStation} ${dd}${hhmm}Z ${bWind} ${mid} ${bTemp} ${bQnh} ${bTrend}=`.replace(/ +/g, ' ');
      }
      setSelectedType('METAR');
    } else if (builderMode === 'TAF') {
      const mid = bVis === 'CAVOK' ? 'CAVOK' : [bVis, bWx.trim(), bCloud.trim()].filter(Boolean).join(' ');
      const body = `TAF ${bStation} ${dd}${hhmm}Z ${bValidity} ${bWind} ${mid}=`.replace(/ +/g, ' ');
      built = bIncludeWmo ? `FTJD31 OJAM ${dd}${hhmm}\n${body}` : body;
      setSelectedType('TAF');
    } else {
      const gg = hhmm.slice(0, 2);
      const body = `AAXX ${dd}${gg}4 ${bWmoStation} 32670 22712 10220 20090 39265 40160 52010 82100=`;
      built = bIncludeWmo ? `SMJD01 OJAM ${dd}${gg}00\n${body}` : body;
      setSelectedType('SYNOP');
    }

    setInputText(built);
    setSelectedSampleId('');
    setShowBuilder(false);
  };

  const statusConfig = {
    COMPLIANT: {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800',
      icon: CheckCircle2,
      label: t.statusCompliant,
    },
    COMPLIANT_WITH_WARNINGS: {
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-800',
      icon: AlertTriangle,
      label: t.statusWarnings,
    },
    NON_COMPLIANT: {
      bg: 'bg-red-50 border-red-200',
      text: 'text-red-800',
      icon: XCircle,
      label: t.statusNonCompliant,
    },
  }[result.status];

  const StatusIcon = statusConfig.icon;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {t.checkerTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">{t.checkerDesc}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowBuilder((v) => !v)}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-slate-500" />
          {showBuilder ? t.hideBuilder : t.quickBuilder}
        </button>
      </div>

      {/* Optional Guided Quick Builder */}
      {showBuilder && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
              {t.quickBuilder}
            </h2>
            <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
              {(['METAR', 'TAF', 'SYNOP'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBuilderMode(m)}
                  className={`px-3 py-1.5 text-xs font-mono font-medium transition-colors cursor-pointer ${
                    builderMode === m
                      ? 'bg-[#0F2942] text-white'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            {builderMode !== 'SYNOP' ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'en' ? 'ICAO Aerodrome' : 'رمز المطار (إيكاو)'}
                </label>
                <select
                  value={bStation}
                  onChange={(e) => setBStation(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-mono text-sm"
                  dir="ltr"
                >
                  <option value="OJAI">OJAI — Queen Alia Intl</option>
                  <option value="OJAM">OJAM — Amman Marka</option>
                  <option value="OJAQ">OJAQ — Aqaba King Hussein</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'en' ? 'WMO Station (IIiii)' : 'محطة WMO (IIiii)'}
                </label>
                <select
                  value={bWmoStation}
                  onChange={(e) => setBWmoStation(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md font-mono text-sm"
                  dir="ltr"
                >
                  <option value="40270">40270 — Amman Airport</option>
                  <option value="40272">40272 — Queen Alia Intl</option>
                  <option value="40340">40340 — Aqaba Airport</option>
                  <option value="40255">40255 — Irbid</option>
                  <option value="40310">40310 — Ma&apos;an</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'en' ? 'UTC Day (DD) & Time (HHMM)' : 'اليوم (DD) والوقت (HHMM)'}
              </label>
              <div className="flex gap-2" dir="ltr">
                <input
                  type="text"
                  value={bDay}
                  onChange={(e) => setBDay(e.target.value)}
                  maxLength={2}
                  className="w-16 px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  placeholder="11"
                />
                <input
                  type="text"
                  value={bHourMin}
                  onChange={(e) => setBHourMin(e.target.value)}
                  maxLength={4}
                  className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  placeholder="0600"
                />
              </div>
            </div>

            {builderMode === 'TAF' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'en' ? 'Validity (DDHH/DDHH)' : 'فترة الصلاحية (DDHH/DDHH)'}
                </label>
                <input
                  type="text"
                  value={bValidity}
                  onChange={(e) => setBValidity(e.target.value.toUpperCase())}
                  dir="ltr"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                />
              </div>
            )}

            {builderMode !== 'SYNOP' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'Surface Wind' : 'الرياح السطحية'}
                  </label>
                  <input
                    type="text"
                    value={bWind}
                    onChange={(e) => setBWind(e.target.value.toUpperCase())}
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'Visibility / CAVOK' : 'الرؤية / CAVOK'}
                  </label>
                  <input
                    type="text"
                    value={bVis}
                    onChange={(e) => setBVis(e.target.value.toUpperCase())}
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'Present Weather (opt.)' : 'الطقس الحالي (اختياري)'}
                  </label>
                  <input
                    type="text"
                    value={bWx}
                    onChange={(e) => setBWx(e.target.value.toUpperCase())}
                    dir="ltr"
                    placeholder="e.g. BLDU, -RA, TSRA"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'Clouds / NSC' : 'السحب / NSC'}
                  </label>
                  <input
                    type="text"
                    value={bCloud}
                    onChange={(e) => setBCloud(e.target.value.toUpperCase())}
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
              </>
            )}

            {builderMode === 'METAR' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'Temp / Dewpoint' : 'الحرارة / نقطة الندى'}
                  </label>
                  <input
                    type="text"
                    value={bTemp}
                    onChange={(e) => setBTemp(e.target.value.toUpperCase())}
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'QNH Pressure' : 'الضغط QNH'}
                  </label>
                  <input
                    type="text"
                    value={bQnh}
                    onChange={(e) => setBQnh(e.target.value.toUpperCase())}
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'en' ? 'Trend Forecast' : 'تنبؤ الاتجاه'}
                  </label>
                  <input
                    type="text"
                    value={bTrend}
                    onChange={(e) => setBTrend(e.target.value.toUpperCase())}
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono text-sm"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={bIncludeWmo}
                onChange={(e) => setBIncludeWmo(e.target.checked)}
                className="rounded border-slate-300"
              />
              {lang === 'en'
                ? 'Include Jordan WMO GTS abbreviated heading (TTAAii CCCC YYGGgg)'
                : 'تضمين ترويسة WMO GTS المختصرة للأردن (TTAAii CCCC YYGGgg)'}
            </label>
            <button
              type="button"
              onClick={handleBuildInsert}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D5FA7] hover:bg-[#174D8A] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.builderInsert}
            </button>
          </div>
        </section>
      )}

      {/* Input Workbench Panel */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {/* Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="report-type-select" className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                {t.reportTypeLabel}:
              </label>
              <select
                id="report-type-select"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as ReportType)}
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D5FA7]/30"
              >
                {REPORT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {lang === 'en' ? opt.labelEn : opt.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="jmd-sample-select" className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                {t.loadSample}:
              </label>
              <select
                id="jmd-sample-select"
                value={selectedSampleId}
                onChange={(e) => {
                  const s = JMD_SAMPLE_REPORTS.find((x) => x.id === e.target.value);
                  if (s) {
                    setInputText(s.text);
                    setSelectedType('AUTO');
                    setSelectedSampleId(s.id);
                  }
                }}
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 max-w-[260px] focus:outline-none focus:ring-2 focus:ring-[#1D5FA7]/30"
              >
                <option value="">
                  {lang === 'en' ? 'Custom / Edited Report...' : 'تقرير مخصص / معدّل...'}
                </option>
                {JMD_SAMPLE_REPORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.expectedValid ? '[PASS] ' : '[FAIL] '}
                    {lang === 'en' ? s.titleEn : s.titleAr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleValidateClick}
              disabled={!inputText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#173B5E] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Validate Report' : 'فحص التقرير'}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t.copied : t.copyReport}
            </button>
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setSelectedType('AUTO');
                setSelectedSampleId('');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.clearInput}
            </button>
            <button
              type="button"
              onClick={handleRecordAudit}
              disabled={!inputText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D5FA7] hover:bg-[#174D8A] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {justLogged ? <Check className="w-3.5 h-3.5" /> : <ClipboardCheck className="w-3.5 h-3.5" />}
              {justLogged ? t.logged : t.logAudit}
            </button>
          </div>
        </div>

        {/* Monospace LTR Coded Message Input */}
        <div className="p-4">
          <textarea
            aria-label={t.checkerTitle}
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (selectedSampleId) setSelectedSampleId('');
            }}
            rows={5}
            dir="ltr"
            spellCheck={false}
            placeholder={t.inputPlaceholder}
            className="w-full p-3.5 font-mono text-sm leading-relaxed text-slate-900 bg-slate-50/70 border border-slate-300 rounded-md focus:outline-none focus:bg-white focus:border-[#1D5FA7] focus:ring-2 focus:ring-[#1D5FA7]/20 resize-y"
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-slate-700">
              {lang === 'en' ? 'Quick test cases:' : 'حالات اختبار سريعة:'}
            </span>
            {[
              { id: 'metar-ojai-valid', label: 'OJAI METAR (Valid)' },
              { id: 'metar-ojam-flawed', label: 'OJAM METAR (4 Errors)' },
              { id: 'taf-ojai-valid', label: 'OJAI 30h TAF (Valid)' },
              { id: 'taf-ojaq-flawed', label: 'OJAQ TAF (3 Errors)' },
              { id: 'synop-40270-valid', label: '40270 SYNOP (Valid)' },
              { id: 'sigmet-ojac-valid', label: 'OJAC SIGMET (Valid)' },
            ].map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  const s = JMD_SAMPLE_REPORTS.find((x) => x.id === q.id);
                  if (s) {
                    setInputText(s.text);
                    setSelectedType('AUTO');
                    setSelectedSampleId(s.id);
                  }
                }}
                className="font-mono text-xs text-[#1D5FA7] hover:underline cursor-pointer"
                dir="ltr"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Validation Verdict Banner */}
        <div
          ref={verdictRef}
          className={`px-4 py-3.5 border-t transition-shadow duration-300 ${statusConfig.bg} ${
            checkPulse ? 'ring-2 ring-inset ring-[#1D5FA7]/50' : ''
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start sm:items-center gap-2.5">
              <StatusIcon className={`w-5 h-5 shrink-0 mt-0.5 sm:mt-0 ${statusConfig.text}`} />
              <div>
                <div className={`text-sm font-bold tracking-tight ${statusConfig.text}`}>
                  {statusConfig.label}
                </div>
                <p className="text-xs text-slate-700 mt-0.5">
                  {lang === 'en' ? result.summaryEn : result.summaryAr}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Structured KPI Summary Row (Flat single-elevation strip) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 bg-white text-xs">
          <div className="px-4 py-3">
            <div className="text-slate-500 font-medium">{t.detectedLabel}</div>
            <div className="mt-1 font-mono font-semibold text-slate-900">
              <span dir="ltr" className="inline-block">{result.detectedType}</span>
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-slate-500 font-medium">{t.errorsLabel}</div>
            <div
              className={`mt-1 font-mono font-bold tabular-nums text-base ${
                result.errorCount > 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {result.errorCount}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-slate-500 font-medium">{t.warningsLabel}</div>
            <div
              className={`mt-1 font-mono font-bold tabular-nums text-base ${
                result.warningCount > 0 ? 'text-amber-600' : 'text-slate-700'
              }`}
            >
              {result.warningCount}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-slate-500 font-medium">{t.notesLabel}</div>
            <div className="mt-1 font-mono font-semibold tabular-nums text-base text-slate-700">
              {result.infoCount}
            </div>
          </div>
          <div className="px-4 py-3 col-span-2 sm:col-span-1">
            <div className="text-slate-500 font-medium">{t.wmoHeadingLabel}</div>
            <div className="mt-1 font-medium text-slate-900">
              {result.wmoHeading.present
                ? result.wmoHeading.valid
                  ? t.wmoPresentValid
                  : t.wmoPresentInvalid
                : t.wmoNotPresent}
            </div>
          </div>
        </div>

        {/* Collective Bulletin Per-Station Status Strip */}
        {result.isCollectiveBulletin && result.reports.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              {lang === 'en'
                ? `Collective Bulletin Breakdown (${result.reports.length} stations)`
                : `تفصيل النشرة الجماعية (${result.reports.length} محطات)`}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {result.reports.map((sub) => (
                <div
                  key={`${sub.station}-${sub.index}`}
                  className="bg-white border border-slate-200 rounded-md px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {sub.status === 'COMPLIANT' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : sub.status === 'COMPLIANT_WITH_WARNINGS' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                    )}
                    <span dir="ltr" className="font-mono font-bold text-slate-900">
                      {sub.station}
                    </span>
                    <span dir="ltr" className="font-mono text-slate-500">
                      {sub.detectedType}
                    </span>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      sub.status === 'COMPLIANT'
                        ? 'text-emerald-700'
                        : sub.status === 'COMPLIANT_WITH_WARNINGS'
                          ? 'text-amber-700'
                          : 'text-red-600'
                    }`}
                  >
                    {sub.isValid
                      ? lang === 'en'
                        ? 'PASS'
                        : 'مطابق'
                      : lang === 'en'
                        ? `${sub.errorCount} ERR`
                        : `${sub.errorCount} خطأ`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Diagnostics & Decoded Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Diagnostics Panel */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{t.diagnosticsTitle}</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {result.issues.length}
            </span>
          </div>

          {result.issues.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <FileCheck2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-medium text-slate-800">{t.noIssuesMsg}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {result.issues.map((issue, idx) => {
                const isErr = issue.severity === 'ERROR';
                const isWarn = issue.severity === 'WARNING';
                const Icon = isErr ? XCircle : isWarn ? AlertTriangle : Info;
                const iconColor = isErr
                  ? 'text-red-600'
                  : isWarn
                    ? 'text-amber-600'
                    : 'text-sky-600';
                const sevText = isErr
                  ? lang === 'en'
                    ? 'ERROR'
                    : 'خطأ'
                  : isWarn
                    ? lang === 'en'
                      ? 'WARNING'
                      : 'تحذير'
                    : lang === 'en'
                      ? 'NOTE'
                      : 'ملاحظة';

                return (
                  <li key={`${issue.id}-${idx}`} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                        <span className={`text-xs font-bold tracking-wide ${iconColor}`}>
                          {sevText}
                        </span>
                        {issue.token && (
                          <code
                            dir="ltr"
                            className="text-xs font-mono font-semibold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded"
                          >
                            {issue.token}
                          </code>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 text-end" dir="ltr">
                        {issue.ruleRef}
                      </span>
                    </div>
                    <p className="text-sm text-slate-900 leading-snug">
                      {lang === 'en' ? issue.messageEn : issue.messageAr}
                    </p>
                    {(issue.correctedToken || issue.correctExampleEn) && (
                      <div className="rounded-md bg-emerald-50/80 border border-emerald-200 px-3 py-2 space-y-1.5">
                        {issue.token && issue.correctedToken ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="font-semibold text-emerald-900">
                                {lang === 'en' ? 'Correct way:' : 'الكتابة الصحيحة:'}
                              </span>
                              <span dir="ltr" className="inline-flex items-center gap-1.5">
                                <code className="font-mono font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded line-through">
                                  {issue.token}
                                </code>
                                <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                <code className="font-mono font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded">
                                  {issue.correctedToken}
                                </code>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleApplyFix(issue.token!, issue.correctedToken!)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-900 bg-white hover:bg-emerald-100 border border-emerald-300 rounded transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Wand2 className="w-3 h-3" />
                              {lang === 'en' ? 'Apply Fix' : 'تطبيق التصحيح'}
                            </button>
                          </div>
                        ) : (
                          <div className="text-[11px] font-semibold text-emerald-900">
                            {lang === 'en' ? 'How to write it correctly:' : 'الطريقة الصحيحة للكتابة:'}
                          </div>
                        )}
                        {(lang === 'en' ? issue.correctExampleEn : issue.correctExampleAr) && (
                          <div className="text-xs font-mono text-emerald-950 bg-white/80 border border-emerald-200/70 rounded px-2 py-1 break-words">
                            {lang === 'en' ? issue.correctExampleEn : issue.correctExampleAr}
                          </div>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-semibold text-slate-700">
                        {lang === 'en' ? 'Action: ' : 'الإجراء المطلوب: '}
                      </span>
                      {lang === 'en' ? issue.suggestionEn : issue.suggestionAr}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Token-by-Token Decoded Table */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{t.decodedBreakdownTitle}</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {result.tokens.length} {lang === 'en' ? 'groups' : 'مجموعة'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4 text-start">{t.colToken}</th>
                  <th className="py-2.5 px-4 text-start">{t.colElement}</th>
                  <th className="py-2.5 px-4 text-start">{t.colMeaning}</th>
                  <th className="py-2.5 px-4 text-end">{t.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.tokens.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center text-xs text-slate-500">
                      {lang === 'en'
                        ? 'Enter a coded report above to view its decoded element breakdown.'
                        : 'أدخل تقريراً مرمزاً أعلاه لعرض التحليل التفصيلي لعناصره.'}
                    </td>
                  </tr>
                ) : (
                  result.tokens.map((tok, i) => (
                    <tr key={`${tok.raw}-${i}`} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap text-start">
                        <span dir="ltr" className="inline-block">{tok.raw}</span>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {lang === 'en' ? tok.labelEn : tok.labelAr}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {lang === 'en' ? tok.meaningEn : tok.meaningAr}
                      </td>
                      <td className="py-2.5 px-4 text-end whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            tok.status === 'VALID'
                              ? 'text-emerald-700'
                              : tok.status === 'WARNING'
                                ? 'text-amber-700'
                                : 'text-red-600'
                          }`}
                        >
                          {tok.status === 'VALID'
                            ? lang === 'en'
                              ? 'OK'
                              : 'صحيح'
                            : tok.status === 'WARNING'
                              ? lang === 'en'
                                ? 'WARN'
                                : 'تحذير'
                              : lang === 'en'
                                ? 'ERR'
                                : 'خطأ'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Persistent Local Pre-Dissemination Audit Log */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">{t.auditLogTitle}</h2>
          {auditLog.length > 0 && (
            <button
              type="button"
              onClick={() => setAuditLog([])}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.clearLog}
            </button>
          )}
        </div>

        {auditLog.length === 0 ? (
          <div className="p-5 text-xs text-slate-500">{t.auditLogEmpty}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-600 font-semibold">
                  <th className="py-2 px-4 text-start">UTC</th>
                  <th className="py-2 px-4 text-start">{t.detectedLabel}</th>
                  <th className="py-2 px-4 text-start">{t.colStatus}</th>
                  <th className="py-2 px-4 text-start">{lang === 'en' ? 'Message Preview' : 'معاينة الرسالة'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLog.map((entry) => (
                  <tr
                    key={entry.id}
                    onClick={() => {
                      setInputText(entry.fullText);
                      setSelectedType('AUTO');
                      setSelectedSampleId('');
                    }}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap text-start">
                      <span dir="ltr" className="inline-block">{entry.timestampUtc}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap text-start">
                      <span dir="ltr" className="inline-block">{entry.reportType}</span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-start">
                      <span
                        className={
                          entry.status === 'COMPLIANT'
                            ? 'text-emerald-700'
                            : entry.status === 'COMPLIANT_WITH_WARNINGS'
                              ? 'text-amber-700'
                              : 'text-red-600'
                        }
                      >
                        {entry.status === 'COMPLIANT'
                          ? lang === 'en'
                            ? 'PASS'
                            : 'مطابق'
                          : entry.status === 'COMPLIANT_WITH_WARNINGS'
                            ? lang === 'en'
                              ? `WARN (${entry.warningCount})`
                              : `تحذير (${entry.warningCount})`
                            : lang === 'en'
                              ? `HOLD (${entry.errorCount} ERR)`
                              : `إيقاف (${entry.errorCount})`}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 truncate max-w-md text-start">
                      <span dir="ltr" className="inline-block">{entry.snippet}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
