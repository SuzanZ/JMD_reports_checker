export interface AccuracyRow {
  elementEn: string;
  elementAr: string;
  targetEn: string;
  targetAr: string;
  noteEn?: string;
  noteAr?: string;
}

export const OFFICIAL_DOCUMENTS = [
  {
    id: 'annex-3',
    code: 'ICAO Annex 3 (21st Ed.)',
    titleEn: 'Meteorological Service for International Air Navigation',
    titleAr: 'الخدمة الجوية للأرصاد للملاحة الجوية الدولية — الملحق الثالث',
    editionEn: 'Twenty-First Edition, August 2025 (Applicable 27 Nov 2025 • Amendments 1–82 & Corr. 1)',
    editionAr: 'الطبعة الحادية والعشرون، آب 2025 (نافذ اعتباراً من 27 تشرين الثاني 2025 • التعديلات 1–82)',
    scopeEn: 'Establishes core ICAO Standards and Recommended Practices (SARPs) for Meteorological Authorities and Meteorological Service Providers.',
    scopeAr: 'يحدد القواعد القياسية والتوصيات الدولية (SARPs) لسلطة الأرصاد الجوية ومقدمي خدمات الأرصاد الجوية للطيران.',
    pdfUrl: '/assets/aistudio/Annex_3_21_EN_64c59dac.pdf',
  },
  {
    id: 'pans-met',
    code: 'ICAO PANS-MET (Doc 10157)',
    titleEn: 'Procedures for Air Navigation Services — Meteorology',
    titleAr: 'إجراءات خدمات الملاحة الجوية — الأرصاد الجوية (الوثيقة 10157)',
    editionEn: 'First Edition, 2025 (Applicable 27 Nov 2025 • Means of Compliance & Technical Templates)',
    editionAr: 'الطبعة الأولى، 2025 (نافذ اعتباراً من 27 تشرين الثاني 2025 • وسائل الامتثال والقوالب الفنية)',
    scopeEn: 'Provides detailed technical coding templates, validation rules, reporting steps, IWXXM/SWIM specifications, and Attachments A–D.',
    scopeAr: 'يتضمن القوالب الفنية التفصيلية للترميز، وقواعد التدقيق، وخطوات التقريب، ومواصفات IWXXM/SWIM، والمرفقات A–D.',
    pdfUrl: '/assets/aistudio/PANS-MET__Doc10157_-2025_80aa600a.pdf',
  },
];

export const ATTACHMENT_A_MEASUREMENT: AccuracyRow[] = [
  { elementEn: 'Mean Surface Wind Direction', elementAr: 'متوسط اتجاه الرياح السطحية', targetEn: '± 10°', targetAr: '± 10°' },
  { elementEn: 'Mean Surface Wind Speed', elementAr: 'متوسط سرعة الرياح السطحية', targetEn: '± 1 kt (0.5 m/s) up to 10 kt; ± 10% above 10 kt', targetAr: '± 1 عقدة (0.5 م/ث) حتى 10 عقد؛ ± 10% فوق 10 عقد' },
  { elementEn: 'Visibility', elementAr: 'مدى الرؤية الأفقي', targetEn: '± 50 m (≤ 600 m) | ± 10% (600–1500 m) | ± 20% (> 1500 m)', targetAr: '± 50 م (≤ 600 م) | ± 10% (600–1500 م) | ± 20% (> 1500 م)' },
  { elementEn: 'Runway Visual Range (RVR)', elementAr: 'مدى الرؤية على المدرج (RVR)', targetEn: '± 10 m (≤ 400 m) | ± 25 m (400–800 m) | ± 10% (> 800 m)', targetAr: '± 10 م (≤ 400 م) | ± 25 م (400–800 م) | ± 10% (> 800 م)' },
  { elementEn: 'Cloud Amount', elementAr: 'كمية السحب', targetEn: '± 1 okta', targetAr: '± 1 ثُمن (أوكتا)' },
  { elementEn: 'Cloud Height (Base)', elementAr: 'ارتفاع قاعدة السحب', targetEn: '± 30 ft (10 m) up to 300 ft | ± 10% above 300 ft', targetAr: '± 30 قدم (10 م) حتى 300 قدم | ± 10% فوق 300 قدم' },
  { elementEn: 'Air & Dew-point Temperature', elementAr: 'درجة الحرارة ونقطة الندى', targetEn: '± 1°C', targetAr: '± 1°م' },
  { elementEn: 'Atmospheric Pressure (QNH / QFE)', elementAr: 'الضغط الجوي (QNH / QFE)', targetEn: '± 0.5 hPa', targetAr: '± 0.5 هكتوباسكال' },
];

export const ATTACHMENT_B_FORECAST: AccuracyRow[] = [
  { elementEn: 'TAF — Wind Direction & Speed', elementAr: 'TAF — اتجاه وسرعة الرياح', targetEn: '± 20° / ± 5 kt (≥ 80% of cases)', targetAr: '± 20° / ± 5 عقد (≥ 80% من الحالات)' },
  { elementEn: 'TAF — Visibility', elementAr: 'TAF — مدى الرؤية', targetEn: '± 200 m (≤ 800 m) or ± 30% (800 m–10 km) (≥ 80%)', targetAr: '± 200 م (≤ 800 م) أو ± 30% (800 م–10 كم) (≥ 80%)' },
  { elementEn: 'TAF — Cloud Amount & Base Height', elementAr: 'TAF — كمية وارتفاع السحب', targetEn: '± 100 ft (≤ 1000 ft) or ± 30% (1000–10000 ft) (≥ 70%)', targetAr: '± 100 قدم (≤ 1000 قدم) أو ± 30% (≥ 70%)' },
  { elementEn: 'TAF — Air Temperature', elementAr: 'TAF — درجة الحرارة', targetEn: '± 1°C (≥ 70% of cases)', targetAr: '± 1°م (≥ 70% من الحالات)' },
  { elementEn: 'Trend Forecast — Wind, Vis, Cloud', elementAr: 'تنبؤ الاتجاه (Trend) — الرياح والرؤية والسحب', targetEn: 'Wind ± 20° / ± 5 kt; Vis ± 200 m / ± 30%; Cloud ± 100 ft / ± 30% (≥ 90%)', targetAr: 'الرياح ± 20° / ± 5 عقد؛ الرؤية ± 200 م/30%؛ السحب ± 100 قدم/30% (≥ 90%)' },
  { elementEn: 'Upper-Air Wind & Temperature (WAFS)', elementAr: 'الرياح والحرارة في الطبقات العليا (WAFS)', targetEn: 'Temp ± 2°C (≤ FL250) / ± 3°C (> FL250); Wind ± 15–20 kt (≥ 90%)', targetAr: 'الحرارة ± 2°م / ± 3°م؛ الرياح ± 15–20 عقدة (≥ 90%)' },
];

export const JORDAN_WMO_HEADINGS = [
  { tt: 'SAJD31', origin: 'OJAM', report: 'METAR', descEn: 'Jordan hourly/half-hourly routine aviation reports (OJAI, OJAM, OJAQ)', descAr: 'تقارير الطيران الروتينية للأردن (الملكة علياء، ماركا، العقبة)' },
  { tt: 'SPJD31', origin: 'OJAM', report: 'SPECI', descEn: 'Jordan special aviation reports on threshold crossing', descAr: 'تقارير الطيران الخاصة للأردن عند تجاوز العتبات التشغيلية' },
  { tt: 'FTJD31', origin: 'OJAM', report: 'TAF (12–30h)', descEn: 'Long-period aerodrome forecasts (24h / 30h) for Jordan airports', descAr: 'تنبؤات المطارات الطويلة (24 / 30 ساعة) لمطارات الأردن' },
  { tt: 'FCJD31', origin: 'OJAM', report: 'TAF (<12h)', descEn: 'Short-period aerodrome forecasts (e.g., 9h)', descAr: 'تنبؤات المطارات القصيرة (مثل 9 ساعات)' },
  { tt: 'WSJD31', origin: 'OJAI', report: 'SIGMET', descEn: 'Amman FIR (OJAC) general SIGMETs (TS, TURB, ICE, MTW, DS/SS)', descAr: 'رسائل SIGMET العامة لإقليم عمّان (OJAC)' },
  { tt: 'WVJD31', origin: 'OJAI', report: 'VA SIGMET', descEn: 'Amman FIR (OJAC) Volcanic Ash SIGMETs (up to 6h validity)', descAr: 'رسائل SIGMET للرماد البركاني لإقليم عمّان (حتى 6 ساعات)' },
  { tt: 'WAJD31', origin: 'OJAI', report: 'AIRMET', descEn: 'Amman FIR (OJAC) low-level AIRMET warnings', descAr: 'رسائل AIRMET للمستويات المنخفضة لإقليم عمّان' },
  { tt: 'FAJD31', origin: 'OJAI', report: 'GAMET', descEn: 'Amman FIR (OJAC) 6-hour low-level area forecasts', descAr: 'تنبؤات المنطقة GAMET لإقليم عمّان (كل 6 ساعات)' },
  { tt: 'SMJD01', origin: 'OJAM', report: 'SYNOP (Main)', descEn: 'Main synoptic hours 00, 06, 12, 18 UTC (Jordan stations 40250–40340)', descAr: 'تقارير SYNOP للساعات الرئيسية 00، 06، 12، 18 UTC لمحطات الأردن' },
  { tt: 'SIJD01', origin: 'OJAM', report: 'SYNOP (Interm.)', descEn: 'Intermediate synoptic hours 03, 09, 15, 21 UTC', descAr: 'تقارير SYNOP للساعات الوسيطة 03، 09، 15، 21 UTC' },
  { tt: 'UAJD31', origin: 'OJAI', report: 'ARS', descEn: 'Special air-reports relayed by Amman MWO', descAr: 'التقارير الجوية الخاصة الممررة من مكتب المراقبة في عمّان' },
];

export const TRANSITION_MILESTONES = [
  {
    dateEn: '27 November 2025',
    dateAr: '27 تشرين الثاني 2025',
    titleEn: 'Applicability of Annex 3 (21st Ed.) & PANS-MET (Doc 10157, 1st Ed.)',
    titleAr: 'بدء نفاذ الملحق الثالث (الطبعة 21) ووثيقة PANS-MET (الطبعة الأولى)',
    descEn: 'Separation of regulatory SARPs (Annex 3) from technical means of compliance (PANS-MET); formal recognition of Meteorological Service Provider alongside Meteorological Authority; IWXXM exchange enabled alongside TAC.',
    descAr: 'فصل القواعد التنظيمية (الملحق 3) عن الإجراءات الفنية التفصيلية (PANS-MET)، وتعريف مقدم خدمات الأرصاد الجوية إلى جانب سلطة الأرصاد، وتفعيل تبادل IWXXM بالتوازي مع TAC.',
  },
  {
    dateEn: '25 November 2026',
    dateAr: '25 تشرين الثاني 2026',
    titleEn: 'Sunset of Legacy WAFS BUFR SIGWX Format',
    titleAr: 'إيقاف صيغة WAFS BUFR التقليدية لخرائط SIGWX',
    descEn: 'Transition complete from BUFR-encoded WAFS SIGWX to IWXXM (XML/GML) and PNG charts for automated pre-flight briefings and SWIM services.',
    descAr: 'اكتمال التحول من صيغة BUFR لخرائط SIGWX إلى صيغة IWXXM (XML/GML) وخرائط PNG لخدمات SWIM والإيجاز الآلي.',
  },
  {
    dateEn: '26 November 2026',
    dateAr: '26 تشرين الثاني 2026',
    titleEn: 'Quantitative Volcanic Ash Information (QVA) Applicability',
    titleAr: 'بدء نفاذ معلومات التركيز الكمي للرماد البركاني (QVA)',
    descEn: 'Annex 3 Ch. 3.4.2 & PANS-MET Appendix 9 quantitative ash concentration thresholds (0.2, 2, 5, and 10 mg/m³) become applicable for VAAC advisories and flight planning.',
    descAr: 'بدء تطبيق عتبات التركيز الكمي للرماد البركاني (0.2 و2 و5 و10 ملغ/م³) في نشرات مراكز VAAC وتخطيط الرحلات.',
  },
];
