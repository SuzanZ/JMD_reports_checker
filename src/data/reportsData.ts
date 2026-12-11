import type { ConcreteReportType } from '../validator/types';

export interface TemplateRow {
  elementEn: string;
  elementAr: string;
  req: 'M' | 'C' | 'O';
  format: string;
  ruleEn: string;
  ruleAr: string;
}

export interface ReportGuide {
  id: ConcreteReportType;
  code: string;
  category: 'OBSERVATION' | 'FORECAST' | 'WARNING' | 'ADVISORY' | 'SYNOPTIC';
  titleEn: string;
  titleAr: string;
  reference: string;
  wmoTT: string;
  frequencyEn: string;
  frequencyAr: string;
  overviewEn: string;
  overviewAr: string;
  template: TemplateRow[];
  validationRules: Array<{ en: string; ar: string; ref: string }>;
  validExample: string;
  validNoteEn: string;
  validNoteAr: string;
  invalidExample: string;
  invalidNoteEn: string;
  invalidNoteAr: string;
}

export const REPORT_GUIDES: ReportGuide[] = [
  {
    id: 'METAR',
    code: 'METAR',
    category: 'OBSERVATION',
    titleEn: 'Aerodrome Routine Meteorological Report (METAR)',
    titleAr: 'تقرير الأرصاد الجوية الروتيني للمطار (METAR)',
    reference: 'Annex 3 Ch. 4.3 & PANS-MET Ch. 2.1–2.2, Table A2-2, A2-5',
    wmoTT: 'SA (e.g., SAJD31 OJAM)',
    frequencyEn: 'Hourly (or half-hourly per regional agreement); filed within 5 min of observation.',
    frequencyAr: 'كل ساعة (أو كل نصف ساعة وفق الاتفاق الإقليمي)؛ يُرسل خلال 5 دقائق من وقت الرصد.',
    overviewEn:
      'Routine coded observation disseminated beyond the aerodrome of origin (AFS/GTS & IWXXM) for flight planning, VOLMET broadcasts, and D-VOLMET. Surface wind uses a 10-minute averaging period.',
    overviewAr:
      'تقرير رصد جوي روتيني مرمز يُبث خارج المطار عبر شبكات AFS/GTS وبصيغة IWXXM لتخطيط الرحلات وبث VOLMET وD-VOLMET. تُقاس الرياح السطحية بمتوسط 10 دقائق.',
    template: [
      { elementEn: 'Report Identifier', elementAr: 'معرف التقرير', req: 'M', format: 'METAR [COR]', ruleEn: 'Include COR immediately after METAR if correcting an already transmitted report.', ruleAr: 'أضف COR مباشرة بعد METAR عند تصحيح تقرير سبق بثه.' },
      { elementEn: 'ICAO Location', elementAr: 'مؤشر المطار (إيكاو)', req: 'M', format: 'nnnn (OJAI, OJAM, OJAQ)', ruleEn: '4-letter ICAO Doc 7910 aerodrome location indicator.', ruleAr: 'رمز المطار الدولي من 4 أحرف وفق وثيقة إيكاو 7910.' },
      { elementEn: 'Observation Time', elementAr: 'تاريخ ووقت الرصد', req: 'M', format: 'DDHHMMZ', ruleEn: 'Day of month (01–31), UTC hour (00–23), minute (00–59) + Z.', ruleAr: 'اليوم (01–31) والساعة (00–23) والدقيقة (00–59) بالتوقيت العالمي Z.' },
      { elementEn: 'Auto / Missing', elementAr: 'آلي / مفقود', req: 'C', format: 'AUTO | NIL', ruleEn: 'AUTO for fully automated reports without human intervention; NIL terminates report immediately.', ruleAr: 'AUTO للتقارير الآلية الكاملة؛ وNIL ينهي التقرير فوراً عند فقدانه.' },
      { elementEn: 'Surface Wind', elementAr: 'الرياح السطحية', req: 'M', format: 'dddff[Gff](KT|MPS) [dddVddd]', ruleEn: '10-min mean. Direction 010–360° step 10° (00000KT calm). Gust if ≥10 kt (5 m/s) above mean. dddVddd if variation 60°–179° and speed ≥3 kt; VRB if <3 kt or ≥180°. ≥100 kt = P99KT.', ruleAr: 'متوسط 10 دقائق. الاتجاه 010–360° بمضاعفات 10° (00000KT ساكنة). الهبات عند زيادة ≥10 عقد عن المتوسط. dddVddd لتغير 60°–179° وسرعة ≥3 عقد.' },
      { elementEn: 'Prevailing Visibility / CAVOK', elementAr: 'مدى الرؤية السائد / CAVOK', req: 'M', format: 'nnnn [nnnnD] | CAVOK', ruleEn: 'Steps: <800 m by 50 m; 800–4900 m by 100 m; 5000–9000 m by 1000 m; ≥10 km = 9999 (always round down). CAVOK replaces vis, RVR, wx, cloud when vis ≥10 km, no cloud <5000 ft/MSA, no CB/TCU, no sig wx.', ruleAr: 'التقريب للأسفل: <800 م كل 50 م؛ 800–4900 م كل 100 م؛ 5000–9000 م كل 1000 م؛ ≥10 كم = 9999. يحل CAVOK محل الرؤية وRVR والطقس والسحب عند تحقق شروطه.' },
      { elementEn: 'Runway Visual Range (RVR)', elementAr: 'مدى الرؤية على المدرج', req: 'C', format: 'Rnn[L|C|R]/[P|M]nnnn[U|D|N]', ruleEn: 'Mandatory if vis or RVR <1500 m (up to 4 runways). Steps: <400 m by 25 m; 400–750 m by 50 m; 800–2000 m by 100 m. Limits M0050 / P2000.', ruleAr: 'إلزامي إذا قلت الرؤية أو RVR عن 1500 م (حتى 4 مدارج). خطوات التقريب: 25 م، 50 م، 100 م.' },
      { elementEn: 'Present Weather', elementAr: 'الطقس الحالي', req: 'C', format: '[-|+|VC][desc][wx] (max 3)', ruleEn: 'FG requires vis <1000 m; BR requires 1000–5000 m; HZ/DU/SA/FU require vis ≤5000 m (except DRSA/VA). UP allowed in AUTO only.', ruleAr: 'الضباب FG يتطلب رؤية <1000 م؛ الشابورة BR بين 1000–5000 م؛ الغبار/السديم ≤5000 م. UP للآلي فقط.' },
      { elementEn: 'Clouds / Vertical Vis', elementAr: 'السحب / الرؤية الرأسية', req: 'M', format: '(FEW|SCT|BKN|OVC)nnn[CB|TCU] | VVnnn | NSC', ruleEn: 'Ascending base height in 100s ft. 1st layer lowest any amount, 2nd >2/8, 3rd >4/8, plus CB/TCU. NCD allowed in AUTO only.', ruleAr: 'ترتيب تصاعدي بمئات الأقدام. الطبقة الأولى أي كمية، الثانية >2/8، الثالثة >4/8، مع CB/TCU. NCD للآلي فقط.' },
      { elementEn: 'Temp / Dewpoint', elementAr: 'الحرارة / نقطة الندى', req: 'M', format: '[M]nn/[M]nn', ruleEn: 'Whole °C (0.5 rounded up to warmer °C). M prefix for negative (M00 for -0.1 to -0.5°C). Physics rule: Td ≤ T.', ruleAr: 'درجات مئوية صحيحة (0.5 يُقرب للأدفأ). البادئة M للسالب. قاعدة فيزيائية: نقطة الندى ≤ درجة الحرارة.' },
      { elementEn: 'QNH Pressure', elementAr: 'الضغط الجوي QNH', req: 'M', format: 'Qnnnn', ruleEn: 'Whole hectopascals rounded DOWN (0850–1100 hPa). Never include QFE in METAR/SPECI.', ruleAr: 'بالهكتوباسكال الصحيح مقرباً للأسفل (0850–1100). لا يُدرج QFE في METAR.' },
      { elementEn: 'Supplementary & Trend', elementAr: 'المعلومات الإضافية وتنبؤ الاتجاه', req: 'M', format: 'REwx | WS Rnn | NOSIG | BECMG/TEMPO ...', ruleEn: 'Recent weather (max 3), Wind shear, Sea state. Mandatory at JMD international aerodromes (OJAI, OJAM, OJAQ): 2-hr Trend (NOSIG or BECMG/TEMPO with FM/TL/AT HHMM). PROB is STRICTLY FORBIDDEN in Trend.', ruleAr: 'الطقس الحديث (حتى 3)، قص الرياح، وتنبؤ الاتجاه لساعتين (إلزامي في مطارات الأردن الدولية OJAI وOJAM وOJAQ: NOSIG أو BECMG/TEMPO). يُمنع PROB قطعاً في تنبؤ الاتجاه.' },
    ],
    validationRules: [
      { en: 'Mandatory at JMD (OJAI, OJAM, OJAQ): every manned METAR/SPECI must end with a 2-hour Trend forecast (NOSIG, BECMG, or TEMPO).', ar: 'إلزامي في الأرصاد الأردنية (OJAI، OJAM، OJAQ): يجب أن ينتهي كل تقرير METAR/SPECI بشري بتنبؤ اتجاه لمدة ساعتين (NOSIG أو BECMG أو TEMPO).', ref: 'Annex 3 Ch. 6.3 / JMD AIP GEN 3.5' },
      { en: 'Never combine CAVOK with visibility, RVR, weather, or cloud groups.', ar: 'يُمنع دمج CAVOK مع مجموعات الرؤية أو RVR أو الطقس أو السحب.', ref: 'PANS-MET Ch. 2.2.2.4.4' },
      { en: 'PROB30 and PROB40 are strictly prohibited in METAR/SPECI Trend forecasts.', ar: 'تُمنع PROB30 وPROB40 قطعاً في تنبؤات الاتجاه (Trend) داخل METAR/SPECI.', ref: 'PANS-MET Ch. 4.2.4.1' },
      { en: 'Wind direction 000 is valid only for calm wind (00000KT); northerly wind must be coded 360.', ar: 'الاتجاه 000 صالح للرياح الساكنة فقط (00000KT)؛ الرياح الشمالية تُرمّز 360.', ref: 'PANS-MET Ch. 2.2.1.3.1' },
      { en: 'Dew-point temperature must never exceed air temperature (Td ≤ T).', ar: 'يجب ألا تتجاوز درجة نقطة الندى درجة حرارة الهواء أبداً (Td ≤ T).', ref: 'PANS-MET Ch. 2.2.6' },
    ],
    validExample: 'SAJD31 OJAM 110600\nMETAR OJAI 110600Z 27012KT 240V310 9999 FEW030 SCT080 21/09 Q1016 NOSIG=',
    validNoteEn: 'Valid JMD bulletin with SAJD31 WMO heading, clockwise wind variation (70°), ascending clouds, Td ≤ T, and NOSIG trend.',
    validNoteAr: 'نشرة أردنية صالحة تتضمن ترويسة SAJD31 وتغير اتجاه رياح 70° وسحباً تصاعدية وحرارة متسقة واتجاه NOSIG.',
    invalidExample: 'METAR OJAM 110700Z 28010KT 9500 FG FEW020 22/25 Q1014 PROB30 TEMPO 3000 BR=',
    invalidNoteEn: 'Four critical errors: 9500 violates vis rounding steps; FG requires vis <1000 m; Td (25) > T (22); PROB30 is forbidden in Trend.',
    invalidNoteAr: 'أربعة أخطاء حرجة: 9500 تخالف خطوات الرؤية؛ FG تتطلب رؤية <1000 م؛ نقطة الندى > الحرارة؛ PROB30 ممنوعة في الاتجاه.',
  },
  {
    id: 'SPECI',
    code: 'SPECI',
    category: 'OBSERVATION',
    titleEn: 'Aerodrome Special Meteorological Report (SPECI)',
    titleAr: 'تقرير الأرصاد الجوية الخاص للمطار (SPECI)',
    reference: 'Annex 3 Ch. 4.4 & PANS-MET Ch. 2.1.2, Table A2-2',
    wmoTT: 'SP (e.g., SPJD31 OJAM)',
    frequencyEn: 'Issued immediately on deterioration; held 10 minutes on improvement before release. Not required if METAR is issued half-hourly.',
    frequencyAr: 'يصدر فوراً عند التدهور؛ ويُنتظر 10 دقائق عند التحسن قبل البث. لا يُشترط عند إصدار METAR كل نصف ساعة.',
    overviewEn:
      'Unscheduled special observation using identical METAR code grammar whenever key aviation thresholds (wind shift/gust, visibility, RVR, severe weather onset/cessation, low ceiling) are crossed between routine reports.',
    overviewAr:
      'رصد خاص غير مجدول يستخدم نفس قواعد ترميز METAR عند تجاوز حدود الطيران الحرجة (تغير الرياح، الرؤية، RVR، بدء أو انتهاء ظواهر خطرة، ارتفاع قاعدة السحب) بين التقارير الروتينية.',
    template: [
      { elementEn: 'Wind Trigger', elementAr: 'عتبة الرياح', req: 'C', format: 'Δdir ≥60° (spd ≥10 kt) | Δspd ≥10 kt', ruleEn: 'Issue SPECI when mean direction changes ≥60° (speed ≥10 kt), mean speed changes ≥10 kt, or gust changes ≥10 kt (mean ≥15 kt).', ruleAr: 'يُصدر SPECI عند تغير الاتجاه ≥60° (سرعة ≥10 عقد)، أو تغير السرعة ≥10 عقد، أو الهبات ≥10 عقد.' },
      { elementEn: 'Visibility Trigger', elementAr: 'عتبة مدى الرؤية', req: 'C', format: '800 / 1500 / 3000 / (5000 VFR) m', ruleEn: 'Issued when prevailing visibility improves and changes to/passes through, or deteriorates and passes through 800, 1500, 3000 m (and 5000 m for VFR).', ruleAr: 'يُصدر عند عبور الرؤية السائدة للحدود 800 أو 1500 أو 3000 م (و5000 م لرحلات VFR).' },
      { elementEn: 'RVR Trigger', elementAr: 'عتبة RVR', req: 'C', format: '50 / 175 / 300 / 550 / 800 m', ruleEn: 'Triggered when RVR crosses ICAO precision-approach operating minima.', ruleAr: 'يُصدر عند عبور RVR لعتبات الاقتراب الدقيق (50، 175، 300، 550، 800 م).' },
      { elementEn: 'Weather Trigger', elementAr: 'عتبة الظواهر الجوية', req: 'C', format: 'FZ, TS, DS/SS, FC, Mod/Hvy Precip', ruleEn: 'Onset, cessation, or intensity change of freezing precip, mod/heavy precip, TS, FZFG, DS, SS, FC, SQ, or low drifting/blowing snow/dust/sand.', ruleAr: 'بداية أو انتهاء أو تغير شدة الهطول المتجمد أو المتوسط/الغزير أو TS أو FZFG أو DS/SS أو FC.' },
      { elementEn: 'Cloud Ceiling Trigger', elementAr: 'عتبة قاعدة السحب', req: 'C', format: '100 / 200 / 500 / 1000 / 1500 ft', ruleEn: 'BKN/OVC cloud base crossing 100, 200, 500, 1000, or 1500 ft; or cloud below 1500 ft changing between SCT/FEW and BKN/OVC.', ruleAr: 'عبور قاعدة السحب BKN/OVC للارتفاعات 100، 200، 500، 1000، 1500 قدم، أو تغير الكمية دون 1500 قدم بين SCT وBKN/OVC.' },
    ],
    validationRules: [
      { en: 'Mandatory at JMD (OJAI, OJAM, OJAQ): every manned SPECI must include a 2-hour Trend forecast (NOSIG, BECMG, or TEMPO).', ar: 'إلزامي في الأرصاد الأردنية (OJAI، OJAM، OJAQ): يجب أن يتضمن كل تقرير SPECI بشري تنبؤ اتجاه لمدة ساعتين (NOSIG أو BECMG أو TEMPO).', ref: 'Annex 3 Ch. 6.3 / JMD AIP GEN 3.5' },
      { en: 'Deteriorating conditions: disseminate SPECI immediately. Improving conditions: verify persistence for 10 minutes before issuing.', ar: 'حالات التدهور: يُبث SPECI فوراً. حالات التحسن: يُنتظر استمرار التحسن 10 دقائق قبل البث.', ref: 'PANS-MET Ch. 2.1.2.2' },
      { en: 'Must use WMO heading TT = SP (e.g., SPJD31 OJAM), never SA.', ar: 'يجب استخدام معرف الترويسة TT = SP (مثل SPJD31 OJAM) وليس SA.', ref: 'WMO-No. 386' },
    ],
    validExample: 'SPJD31 OJAM 111120\nSPECI OJAI 111120Z 25024G38KT 0600 R26L/0750D +DS VV003 28/04 Q1006 TEMPO FM1200 1500 BLDU=',
    validNoteEn: 'Valid duststorm SPECI with SPJD31 heading, RVR downward trend, obscured sky VV003, and TEMPO improvement trend.',
    validNoteAr: 'تقرير SPECI صحيح لعاصفة غبارية مع ترويسة SPJD31 ومدى RVR متناقص ورؤية رأسية VV003 واتجاه TEMPO.',
    invalidExample: 'SAJD31 OJAM 111120\nSPECI OJAI 111120Z 25024G38KT 0600 +DS VV003 28/04 Q1006=',
    invalidNoteEn: 'Mismatch: WMO heading uses SA (METAR) for a SPECI message, and RVR is missing despite visibility 0600 m (<1500 m).',
    invalidNoteAr: 'خطأ تطابق: ترويسة SA مخصصة لـ METAR وليس SPECI، كما أن مجموعة RVR مفقودة رغم أن الرؤية 600 م.',
  },
  {
    id: 'TAF',
    code: 'TAF',
    category: 'FORECAST',
    titleEn: 'Aerodrome Forecast (TAF)',
    titleAr: 'تنبؤ المطار (TAF)',
    reference: 'Annex 3 Ch. 6.2 & PANS-MET Ch. 4.1, Tables A4-1, A4-2, A4-3',
    wmoTT: 'FT (12–30h) / FC (<12h)',
    frequencyEn: 'Issued every 6 hours (for 12–30h TAFs) or 3 hours (<12h TAFs), not earlier than 1 hour before validity begins.',
    frequencyAr: 'يُصدر كل 6 ساعات (لتنبؤات 12–30 ساعة) أو كل 3 ساعات (لأقل من 12 ساعة)، وقبل بدء الصلاحية بما لا يزيد عن ساعة واحدة.',
    overviewEn:
      'Concise coded forecast of expected meteorological conditions at an aerodrome for a specified validity period between 6 and 30 hours. Only ONE TAF shall be valid for an aerodrome at any given time.',
    overviewAr:
      'تنبؤ مرمز موجز للظروف الجوية المتوقعة في المطار لفترة صلاحية تتراوح بين 6 و30 ساعة. يجب أن يكون هناك تنبؤ TAF واحد فقط ساري المفعول لكل مطار في أي وقت.',
    template: [
      { elementEn: 'Header & Status', elementAr: 'الترويسة والحالة', req: 'M', format: 'TAF [AMD | COR]', ruleEn: 'Use TAF AMD for amendments and cancellations (CNL); TAF COR for typographical/format corrections.', ruleAr: 'استخدم TAF AMD للتعديل أو الإلغاء (CNL)، وTAF COR لتصحيح الأخطاء المطبعية/الصياغية.' },
      { elementEn: 'ICAO Station & Origin Time', elementAr: 'المحطة ووقت الإصدار', req: 'M', format: 'nnnn DDHHMMZ', ruleEn: '4-letter ICAO code followed by actual time of origin in UTC.', ruleAr: 'رمز المطار الدولي متبوعاً بوقت الإصدار الفعلي بالتوقيت العالمي UTC.' },
      { elementEn: 'Validity Period', elementAr: 'فترة الصلاحية', req: 'M', format: 'DDHH/DDHH [CNL]', ruleEn: 'Must span 6 to 30 hours. End hour may be 24 (e.g. 1100/1124). CNL requires TAF AMD.', ruleAr: 'يجب أن تتراوح المدة بين 6 و30 ساعة. يمكن استخدام الساعة 24 للنهاية. الإلغاء CNL يتطلب TAF AMD.' },
      { elementEn: 'Base Forecast', elementAr: 'التنبؤ الأساسي', req: 'M', format: 'Wind + Vis/CAVOK + [Wx] + Cloud/NSC', ruleEn: 'Must include wind, visibility (or CAVOK), and cloud/NSC (or CAVOK). NSW is forbidden in the base group.', ruleAr: 'يجب أن يتضمن الرياح والرؤية (أو CAVOK) والسحب/NSC. يُمنع استخدام NSW في المجموعة الأساسية.' },
      { elementEn: 'Forecast Temperatures', elementAr: 'الحرارة العظمى والصغرى', req: 'O', format: 'TX[M]nn/DDHHZ TN[M]nn/DDHHZ', ruleEn: 'Max 2 TX and 2 TN groups. Always verify TX ≥ TN.', ruleAr: 'بحد أقصى مجموعتا TX ومجموعتا TN، مع التحقق دائماً من TX ≥ TN.' },
      { elementEn: 'Change & Probability Groups', elementAr: 'مجموعات التغير والاحتمال', req: 'C', format: 'FMDDHHMM | BECMG/TEMPO DDHH/DDHH | PROB30/40 [TEMPO] DDHH/DDHH', ruleEn: 'FM uses 6 digits and is fully self-contained. BECMG normally ≤2h and NEVER >4h. Only PROB30/PROB40 allowed; NEVER combine PROB with BECMG or FM. Keep total change groups ≤5.', ruleAr: 'FM بـ 6 أرقام ومستقلة بالكامل. BECMG عادة ≤ ساعتين ولا تتجاوز 4 ساعات أبداً. يُسمح فقط بـ PROB30/40 ويُمنع دمجها مع BECMG أو FM.' },
    ],
    validationRules: [
      { en: 'Validity duration must be between 6 and 30 hours; keep TAF under continuous review and amend promptly.', ar: 'مدة الصلاحية بين 6 و30 ساعة؛ يجب إبقاء TAF تحت المراقبة المستمرة وتعديله فور تغير المعايير.', ref: 'Annex 3 Ch. 6.2.1.6' },
      { en: 'BECMG transition period must NEVER exceed 4 hours (normally ≤ 2 hours).', ar: 'فترة التحول BECMG لا يجوز أن تتجاوز 4 ساعات أبداً (والأصل ≤ ساعتين).', ref: 'PANS-MET Ch. 4.1.4.3' },
      { en: 'Only PROB30 and PROB40 are permitted; never use PROB10, PROB20, PROB50, or PROB with BECMG/FM.', ar: 'يُسمح فقط بـ PROB30 وPROB40؛ ويُمنع PROB50 أو دمج PROB مع BECMG أو FM.', ref: 'PANS-MET Ch. 4.1.4.4' },
      { en: 'Every FMDDHHMM group must be complete (wind + visibility/CAVOK + cloud/NSC).', ar: 'كل مجموعة FMDDHHMM يجب أن تكون مكتملة العناصر (رياح + رؤية/CAVOK + سحب/NSC).', ref: 'PANS-MET Ch. 4.1.4.2' },
    ],
    validExample: 'FTJD31 OJAM 110500\nTAF OJAI 110500Z 1106/1212 27012KT 9999 SCT030 TX26/1112Z TN11/1203Z BECMG 1114/1116 30018G28KT 4000 BLDU TEMPO 1116/1120 1500 DS BKN025CB PROB30 TEMPO 1201/1205 0800 FG=',
    validNoteEn: 'Compliant 30-hour OJAI TAF with 2h BECMG, TX/TN, and PROB30 TEMPO within overall validity.',
    validNoteAr: 'تنبؤ TAF مطابق لمدة 30 ساعة لمطار الملكة علياء يتضمن BECMG لمدة ساعتين وTX/TN وPROB30 TEMPO.',
    invalidExample: 'TAF OJAQ 110500Z 1106/1206 02015KT CAVOK BECMG 1108/1114 03022KT PROB50 BECMG 1118/1120 3000 SA=',
    invalidNoteEn: 'Violates 3 rules: BECMG spans 6 hours (>4h max); PROB50 is forbidden; PROB cannot precede BECMG.',
    invalidNoteAr: 'يخالف 3 قواعد: BECMG تمتد لـ 6 ساعات (تجاوز الحد 4 ساعات)؛ PROB50 ممنوعة؛ لا يجوز دمج PROB مع BECMG.',
  },
  {
    id: 'SYNOP',
    code: 'SYNOP (FM 12)',
    category: 'SYNOPTIC',
    titleEn: 'Surface Synoptic Report — Land Station (WMO FM 12-XIV)',
    titleAr: 'تقرير الأرصاد السطحي السينوبتيكي للمحطات الأرضية (SYNOP FM 12)',
    reference: 'WMO-No. 306 Manual on Codes (FM 12-XIV SYNOP) & GTS Regs',
    wmoTT: 'SM (Main 00/06/12/18Z) / SI (03/09/15/21Z)',
    frequencyEn: 'Main synoptic hours (00, 06, 12, 18 UTC) and intermediate hours (03, 09, 15, 21 UTC).',
    frequencyAr: 'الساعات السينوبتيكية الرئيسية (00، 06، 12، 18 UTC) والوسيطة (03، 09، 15، 21 UTC).',
    overviewEn:
      'International 5-figure WMO surface synoptic report exchanged over the Global Telecommunication System (GTS/WIS) for numerical weather prediction (NWP) assimilation and regional synoptic analysis.',
    overviewAr:
      'التقرير السينوبتيكي السطحي الدولي من مجموعات خماسية الأرقام وفق المنظمة العالمية للأرصاد الجوية، يُتبادل عبر شبكة GTS/WIS لإدخاله في نماذج التنبؤ العددي والتحليل السينوبتيكي.',
    template: [
      { elementEn: 'Section 0 Header', elementAr: 'القسم 0 (التعريف)', req: 'M', format: 'AAXX YYGGiw IIiii', ruleEn: 'AAXX = fixed land station; YY=day, GG=UTC hour, iw=wind unit (1=measured m/s, 4=measured kt); IIiii=5-digit WMO index (Jordan block 40: 40270 Amman, 40272 Queen Alia, 40340 Aqaba).', ruleAr: 'AAXX للمحطة الأرضية الثابتة؛ YYGGiw اليوم والساعة ومؤشر وحدة الرياح (1=م/ث، 4=عقدة)؛ IIiii رقم محطة WMO الخماسي للأردن (40270 عمّان، 40272 الملكة علياء، 40340 العقبة).' },
      { elementEn: 'Indicators & Vis', elementAr: 'المؤشرات وارتفاع السحب والرؤية', req: 'M', format: 'iRixhVV', ruleEn: 'iR (0–4) controls group 6RRRtR; ix (1–7) controls group 7wwW1W2; h = lowest cloud height code; VV = visibility code.', ruleAr: 'iR يحدد وجود المجموعة 6؛ ix يحدد وجود المجموعة 7 ونوع المحطة؛ h ارتفاع السحب المنخفضة؛ VV مدى الرؤية.' },
      { elementEn: 'Cloud & Wind', elementAr: 'السحب الكلية والرياح', req: 'M', format: 'Nddff [00fff]', ruleEn: 'N = total oktas (0–9 or /); dd = direction in tens of degrees (00 calm, 01–36, 99 var); ff = wind speed.', ruleAr: 'N إجمالي السحب بالأثمان؛ dd اتجاه الرياح بعشرات الدرجات؛ ff سرعة الرياح.' },
      { elementEn: 'Temp & Dewpoint', elementAr: 'الحرارة ونقطة الندى', req: 'M', format: '1snTTT 2snTdTdTd', ruleEn: 'sn=0 (≥0°C), sn=1 (<0°C); TTT/TdTdTd in tenths of °C (e.g., 10214 = +21.4°C). Group 29UUU for RH%. Physics: Td ≤ T.', ruleAr: 'sn=0 موجب/صفر، sn=1 سالب؛ القيمة بأعشار الدرجة المئوية (مثلاً 10214 = +21.4°م). نقطة الندى ≤ الحرارة.' },
      { elementEn: 'Pressure & Tendency', elementAr: 'الضغط وميل الضغط', req: 'C', format: '3P0P0P0P0 4PPPP 5appp', ruleEn: 'Station pressure (3), MSL pressure (4, tenths of hPa omitting thousands digit, or 4a3hhh for high-altitude stations), 3h tendency (5).', ruleAr: 'ضغط المحطة (3)، الضغط عند سطح البحر (4) بأعشار الهكتوباسكال دون خانة الآلاف، وميل الضغط خلال 3 ساعات (5).' },
      { elementEn: 'Precip, Wx & Clouds', elementAr: 'الهطول والطقس والسحب', req: 'C', format: '6RRRtR 7wwW1W2 8NhCLCMCH', ruleEn: 'Strict ascending indicator order (1→9). Group 6 must match iR; group 7 must match ix; omit group 8 when N=0.', ruleAr: 'ترتيب تصاعدي صارم (1←9). المجموعة 6 تتبع iR؛ المجموعة 7 تتبع ix؛ تُحذف 8 عندما N=0.' },
      { elementEn: 'Section 3 Regional', elementAr: 'القسم 3 (الإقليمي)', req: 'O', format: '333 1snTxTxTx 2snTnTnTn 5xxxx ...', ruleEn: 'Begins with 333: max/min temps (1/2), 24h pressure change/evap (5), regional precip (6), significant cloud layers (8).', ruleAr: 'يبدأ بـ 333: الحرارة العظمى والصغرى (1/2)، تغير الضغط 24 ساعة (5)، هطول إقليمي (6)، طبقات السحب (8).' },
    ],
    validationRules: [
      { en: 'Every Section 1 and Section 3 code group must contain exactly 5 characters (digits or "/").', ar: 'كل مجموعة في القسمين الأول والثالث يجب أن تتكون من 5 خانات بالضبط (أرقام أو "/").', ref: 'WMO-No. 306 FM 12' },
      { en: 'Section 1 indicator digits (1–9) must appear in strictly ascending order.', ar: 'مؤشرات مجموعات القسم الأول (1–9) يجب أن ترد بترتيب تصاعدي صارم.', ref: 'WMO-No. 306 Reg. 12.2' },
      { en: 'Cross-check iR against group 6RRRtR and ix against group 7wwW1W2 before GTS transmission.', ar: 'تطابق iR مع المجموعة 6RRRtR وix مع المجموعة 7wwW1W2 إلزامي قبل البث على GTS.', ref: 'WMO Tables 1819 & 1860' },
    ],
    validExample: 'SMJD01 OJAM 110600\nAAXX 11064 40270 32670 32712 10214 20086 39268 40162 52014 82100 333 20112 58012=',
    validNoteEn: 'Valid 06 UTC Amman (40270) SYNOP with iR=3 (no grp 6), ix=2 (no grp 7), ascending groups 1–8, and Section 3 min temp + 24h pressure change.',
    validNoteAr: 'تقرير SYNOP سليم لمحطة عمّان (40270) الساعة 06 UTC بمجموعات تصاعدية متسقة مع iR وix والقسم الثالث.',
    invalidExample: 'AAXX 11124 40272 12670 22810 10180 20210 40150 39240=',
    invalidNoteEn: 'Three defects: iR=1 requires group 6RRRtR (missing); Td 21.0°C > T 18.0°C; group 3 appears after group 4.',
    invalidNoteAr: 'ثلاثة أخطاء: iR=1 تتطلب المجموعة 6 وهي مفقودة؛ نقطة الندى 21.0° أعلى من الحرارة 18.0°؛ المجموعة 3 وردت بعد 4.',
  },
  {
    id: 'SIGMET',
    code: 'SIGMET',
    category: 'WARNING',
    titleEn: 'SIGMET Information (En-Route Hazardous Weather)',
    titleAr: 'معلومات سيجمت (SIGMET — الظواهر الجوية الخطرة على المسار)',
    reference: 'Annex 3 Ch. 7.1 & PANS-MET Ch. 6.4, Table A7-5, Appendix 8',
    wmoTT: 'WS (General) / WV (VA) / WC (TC)',
    frequencyEn: 'Issued by MWO (OJAI for OJAC Amman FIR) max 4h validity (6h for VA/TC); issued ≤4h prior (≤12h for VA/TC).',
    frequencyAr: 'يصدره مكتب المراقبة MWO (لإقليم عمّان OJAC) بصلاحية أقصاها 4 ساعات (6 ساعات للرماد البركاني/الأعاصير).',
    overviewEn:
      'High-priority en-route meteorological warning concerning specified hazardous weather phenomena affecting the safety of aircraft operations within Amman FIR (OJAC). Must be disseminated in both TAC and IWXXM.',
    overviewAr:
      'تحذير جوي عالي الأولوية للظواهر الخطرة على مسارات الطيران التي تؤثر على سلامة العمليات الجوية داخل إقليم معلومات الطيران عمّان (OJAC). يُبث بصيغتي TAC وIWXXM.',
    template: [
      { elementEn: 'Header Line', elementAr: 'سطر الترويسة', req: 'M', format: '<FIR> SIGMET <seq> VALID <DDHHMM>/<DDHHMM> <MWO>-', ruleEn: 'Sequence restarts daily at 0001 UTC (e.g., 1, 2, A1). Hyphen immediately follows issuing MWO ICAO code.', ruleAr: 'يعاد ترقيم التسلسل يومياً عند 0001 UTC. توضع الشرطة مباشرة بعد رمز مكتب المراقبة MWO.' },
      { elementEn: 'FIR Identification', elementAr: 'تعريف الإقليم الجوي', req: 'M', format: 'OJAC AMMAN FIR', ruleEn: 'ICAO FIR code, name, and airspace type (FIR, UIR, FIR/UIR, or CTA).', ruleAr: 'رمز الإقليم واسمه ونوع المجال الجوي.' },
      { elementEn: 'Phenomenon (EXACTLY 1)', elementAr: 'الظاهرة (واحدة فقط)', req: 'M', format: 'OBSC|EMBD|FRQ|SQL TS[GR] | SEV TURB | SEV ICE | SEV MTW | HVY DS/SS | VA CLD | TC | RDOACT CLD', ruleEn: 'Strictly ONE phenomenon per SIGMET. Never mention associated TURB/ICE inside a TS or TC SIGMET.', ruleAr: 'ظاهرة واحدة فقط في كل رسالة SIGMET. يُمنع ذكر الاضطراب أو التجمد المصاحب في سيجمت العواصف الرعدية.' },
      { elementEn: 'Obs/Fcst, Location & Level', elementAr: 'الرصد/التنبؤ والموقع والارتفاع', req: 'M', format: '(OBS|FCST) [AT HHMMZ] <AREA> <FL/TOP>', ruleEn: 'Coordinates in deg/min (Nnnnn Ennnnn) or ENTIRE FIR; vertical extent SFC/FLnnn, FLnnn/nnn, or TOP FLnnn.', ruleAr: 'تحديد مرصود أو متوقع، والإحداثيات الجغرافية أو ENTIRE FIR، والامتداد الرأسي بمستويات الطيران FL.' },
      { elementEn: 'Movement & Intensity', elementAr: 'الحركة وتغير الشدة', req: 'C', format: '(MOV <16-pt> nnKT | STNR) (INTSF|WKN|NC)', ruleEn: 'Do NOT include MOV when a forecast position (FCST AT HHMMZ ...) is provided.', ruleAr: 'لا تُدرج الحركة MOV إذا تم تحديد موقع متوقع (FCST AT HHMMZ).' },
    ],
    validationRules: [
      { en: 'Standard SIGMET max validity = 4 hours; VA and TC SIGMET max validity = 6 hours.', ar: 'أقصى صلاحية لـ SIGMET الاعتيادي 4 ساعات، و6 ساعات للرماد البركاني والأعاصير المدارية.', ref: 'PANS-MET Ch. 6.4.2.1' },
      { en: 'Never mention TURB or ICE in thunderstorm (TS) or tropical cyclone (TC) SIGMET messages.', ar: 'يُحظر ذكر الاضطراب أو التجمد في رسائل SIGMET للعواصف الرعدية أو الأعاصير المدارية.', ref: 'PANS-MET Ch. 6.4.5' },
      { en: 'Cancel immediately using CNL SIGMET <seq> <DDHHMM>/<DDHHMM> when phenomenon no longer exists.', ar: 'يُصدر إلغاء فوري CNL SIGMET عند زوال الظاهرة قبل انتهاء الصلاحية.', ref: 'PANS-MET Table A7-5' },
    ],
    validExample: 'WSJD31 OJAI 110600\nOJAC SIGMET 1 VALID 110600/111000 OJAI-\nOJAC AMMAN FIR EMBD TS OBS AT 0555Z WI N3100 E03530 - N3230 E03530 - N3230 E03730 - N3100 E03730 - N3100 E03530 TOP FL380 MOV NE 15KT INTSF=',
    validNoteEn: 'Compliant 4-hour Amman FIR SIGMET with WSJD31 heading, closed polygon coordinates, flight level top, movement, and intensity.',
    validNoteAr: 'رسالة SIGMET سليمة لمدة 4 ساعات لإقليم عمّان بمضلع إحداثيات مغلق ومستوى قمة السحب وحركتها وشدتها.',
    invalidExample: 'OJAC SIGMET 1 VALID 110600/111200 OJAI-\nOJAC AMMAN FIR EMBD TS AND SEV TURB OBS AT 0555Z ENTIRE FIR TOP FL380 STNR NC=',
    invalidNoteEn: 'Three violations: 6-hour duration exceeds 4h limit for TS; multiple phenomena combined; TURB prohibited in TS SIGMET.',
    invalidNoteAr: 'ثلاث مخالفات: مدة 6 ساعات تتجاوز حد 4 ساعات؛ دمج ظاهرتين؛ حظر ذكر TURB في سيجمت العواصف الرعدية.',
  },
  {
    id: 'AIRMET',
    code: 'AIRMET',
    category: 'WARNING',
    titleEn: 'AIRMET Information (Low-Level Flights)',
    titleAr: 'معلومات أيرمت (AIRMET — للرحلات على المستويات المنخفضة)',
    reference: 'Annex 3 Ch. 7.2 & PANS-MET Ch. 6.5, Table A7-5',
    wmoTT: 'WA (e.g., WAJD31 OJAI)',
    frequencyEn: 'Issued by MWO when low-level hazards occur below FL100 (FL150 in mountainous areas) and were not already in GAMET SECN I; max 4h validity.',
    frequencyAr: 'يصدره MWO عند حدوث ظواهر دون FL100 (أو FL150 في الجبال) لم ترد في GAMET SECN I، بصلاحية أقصاها 4 ساعات.',
    overviewEn:
      'Warning of specified low-level en-route phenomena affecting safety of low-level aircraft operations (general aviation, helicopters, VFR).',
    overviewAr:
      'تحذير من ظواهر جوية على المستويات المنخفضة تؤثر على سلامة الطيران المنخفض (الطيران العام والمروحيات والرحلات البصرية VFR).',
    template: [
      { elementEn: 'Header & FIR', elementAr: 'الترويسة والإقليم', req: 'M', format: '<FIR> AIRMET <seq> VALID <DDHHMM>/<DDHHMM> <MWO>- <FIR> <NAME> FIR', ruleEn: 'Max 4 hours validity. Issued ≤4h before start.', ruleAr: 'أقصى مدة صلاحية 4 ساعات، ويُصدر قبل 4 ساعات كحد أقصى.' },
      { elementEn: 'AIRMET Phenomenon (1 only)', elementAr: 'ظاهرة AIRMET (واحدة فقط)', req: 'M', format: 'SFC WIND (>30KT) | SFC VIS (<5000M) | ISOL/OCNL TS[GR] | MT OBSC | BKN/OVC CLD (<1000FT) | MOD TURB | MOD ICE | MOD MTW', ruleEn: 'SFC WIND threshold >30 kt (15 m/s) widespread; SFC VIS <5000 m with wx; BKN/OVC cloud base <1000 ft AGL.', ruleAr: 'رياح سطحية >30 عقدة؛ رؤية <5000 م؛ سحب BKN/OVC دون 1000 قدم؛ اضطراب أو تجمد أو موجات جبلية متوسطة MOD.' },
    ],
    validationRules: [
      { en: 'Validity must not exceed 4 hours; refer to only one phenomenon per AIRMET.', ar: 'لا تتجاوز الصلاحية 4 ساعات؛ ظاهرة واحدة فقط في كل رسالة.', ref: 'PANS-MET Ch. 6.5.2 & 6.5.4' },
      { en: 'Only issue if the low-level hazard was not already included in Section I of the current GAMET.', ar: 'يُصدر فقط إذا لم تكن الظاهرة مدرجة مسبقاً في القسم الأول من GAMET الساري.', ref: 'Annex 3 Ch. 7.2.1' },
    ],
    validExample: 'WAJD31 OJAI 110800\nOJAC AIRMET 1 VALID 110800/111200 OJAI-\nOJAC AMMAN FIR SFC WIND 260/35KT OBS AT 0750Z S OF N3100 MOV E 10KT NC=',
    validNoteEn: 'Compliant 4-hour AIRMET for widespread strong surface wind (>30 kt) south of N3100.',
    validNoteAr: 'رسالة AIRMET مطابقة لمدة 4 ساعات لرياح سطحية قوية (>30 عقدة) جنوب خط العرض 31 شمالاً.',
    invalidExample: 'OJAC AIRMET 1 VALID 110800/111400 OJAI-\nOJAC AMMAN FIR MOD TURB AND MOD ICE OBS ENTIRE FIR=',
    invalidNoteEn: 'Validity is 6 hours (exceeds 4h max) and combines two phenomena (MOD TURB and MOD ICE).',
    invalidNoteAr: 'الصلاحية 6 ساعات (تتجاوز حد 4 ساعات) وتجمع بين ظاهرتين في رسالة واحدة.',
  },
  {
    id: 'GAMET',
    code: 'GAMET',
    category: 'FORECAST',
    titleEn: 'Area Forecast for Low-Level Flights (GAMET)',
    titleAr: 'تنبؤ المنطقة للرحلات على المستويات المنخفضة (GAMET)',
    reference: 'Annex 3 Ch. 6.5 & PANS-MET Ch. 5.2, Table A6-1',
    wmoTT: 'FA (e.g., FAJD31 OJAI)',
    frequencyEn: 'Issued every 6 hours for a 6-hour validity period, not later than 1 hour before validity starts.',
    frequencyAr: 'يُصدر كل 6 ساعات لفترة صلاحية 6 ساعات، قبل بدء الصلاحية بساعة واحدة على الأقل.',
    overviewEn:
      'Abbreviated plain-language area forecast for low-level flights below FL100 (or FL150 in mountainous regions), split into mandatory SECN I (hazardous weather) and SECN II (additional synoptic/upper-air info).',
    overviewAr:
      'تنبؤ منطقة باللغة المختصرة للرحلات المنخفضة دون FL100 (أو FL150 فوق الجبال)، ينقسم إلزامياً إلى SECN I (الطقس الخطر) وSECN II (المعلومات السينوبتيكية والعليا).',
    template: [
      { elementEn: 'Header & Airspace', elementAr: 'الترويسة والمجال الجوي', req: 'M', format: '<FIR> GAMET VALID <DDHHMM>/<DDHHMM> <OFFICE>- <FIR> <NAME> FIR BLW FL100', ruleEn: 'Exactly 6-hour validity period.', ruleAr: 'فترة صلاحية 6 ساعات بالضبط.' },
      { elementEn: 'SECN I', elementAr: 'القسم الأول (SECN I)', req: 'M', format: 'SECN I (SFC WIND, SFC VIS, SIGWX, MT OBSC, SIG CLD, ICE, TURB, MTW, SIGMET APPLICABLE | HAZARDOUS WX NIL)', ruleEn: 'Lists all hazardous low-level phenomena or "HAZARDOUS WX NIL" if none expected.', ruleAr: 'يسرد جميع الظواهر المنخفضة الخطرة أو عبارة "HAZARDOUS WX NIL" عند عدم توقعها.' },
      { elementEn: 'SECN II', elementAr: 'القسم الثاني (SECN II)', req: 'M', format: 'SECN II: PSYS:, WIND/T:, CLD:, FZLVL:, MNM QNH:, VA: [SEA:]', ruleEn: 'Mandatory sub-elements in fixed sequence: pressure systems, upper winds/temps, clouds, freezing level, lowest QNH, volcanic ash.', ruleAr: 'عناصر فرعية إلزامية بترتيب ثابت: أنظمة الضغط، الرياح/الحرارة العليا، السحب، مستوى التجمد، أدنى QNH، والرماد البركاني.' },
    ],
    validationRules: [
      { en: 'Both SECN I and SECN II are mandatory in every GAMET message.', ar: 'القسمان SECN I وSECN II إلزاميان في كل رسالة GAMET.', ref: 'PANS-MET Ch. 5.2.2' },
      { en: 'Validity duration must be 6 hours; any post-issuance unforecast hazard triggers an AIRMET.', ar: 'الصلاحية 6 ساعات؛ وأي ظاهرة خطرة غير متوقعة بعد الإصدار تستوجب إصدار AIRMET.', ref: 'PANS-MET Ch. 5.2.1.3' },
    ],
    validExample: 'FAJD31 OJAI 110500\nOJAC GAMET VALID 110600/111200 OJAI-\nOJAC AMMAN FIR BLW FL100\nSECN I\nSFC VIS: 06/10 3000M BLDU S OF N3030\nSECN II\nPSYS: 06 L 1008HPA N3200 E03800 MOV E 15KT\nWIND/T: 2000FT 270/18KT PS18 5000FT 280/25KT PS11\nCLD: SCT CU 3000/8000FT AMSL\nFZLVL: 11000FT AMSL\nMNM QNH: 1008HPA\nVA: NIL=',
    validNoteEn: 'Complete 6-hour Amman FIR GAMET containing SECN I and all mandatory SECN II elements.',
    validNoteAr: 'تقرير GAMET مكتمل لمدة 6 ساعات لإقليم عمّان يتضمن القسمين الأول والثاني بالكامل.',
    invalidExample: 'OJAC GAMET VALID 110600/111800 OJAI-\nOJAC AMMAN FIR BLW FL100\nSECN I\nHAZARDOUS WX NIL=',
    invalidNoteEn: '12-hour validity exceeds 6-hour GAMET limit and mandatory SECN II is missing.',
    invalidNoteAr: 'صلاحية 12 ساعة تتجاوز حد 6 ساعات والقسم الثاني SECN II مفقود.',
  },
  {
    id: 'LOCAL_MET_REPORT',
    code: 'MET REPORT / SPECIAL',
    category: 'OBSERVATION',
    titleEn: 'Local Routine & Local Special Reports (ATS/Aerodrome)',
    titleAr: 'التقارير المحلية الروتينية والخاصة (لوحدات الحركة الجوية)',
    reference: 'Annex 3 Ch. 4.3–4.4 & PANS-MET Appendix 2 Table A2-1, A2-4',
    wmoTT: 'Local ATS Dissemination Only (Not GTS)',
    frequencyEn: 'Disseminated locally to ATC Tower, Approach, and ATIS; wind uses 2-minute averaging (vs 10-min in METAR).',
    frequencyAr: 'تُبث محلياً لبرج المراقبة والاقتراب وATIS؛ وتُقاس الرياح بمتوسط دقيقتين (مقابل 10 دقائق في METAR).',
    overviewEn:
      'Abbreviated plain-language observation tailored to runway-specific touchdown/mid-point/stop-end conditions for landing and departing aircraft. May include QFE in addition to QNH.',
    overviewAr:
      'تقرير رصد باللغة المختصرة مخصص لظروف المدارج (منطقة الهبوط والوسط ونهاية المدرج) للطائرات المغادرة والهابطة، ويمكن أن يتضمن QFE إلى جانب QNH.',
    template: [
      { elementEn: 'Header, ICAO & Time', elementAr: 'الترويسة والمطار والوقت', req: 'M', format: '(MET REPORT | SPECIAL) nnnn DDHHMMZ', ruleEn: 'Local routine = MET REPORT; local special = SPECIAL.', ruleAr: 'الروتيني المحلي MET REPORT؛ والخاص المحلي SPECIAL.' },
      { elementEn: 'Surface Wind (2-min)', elementAr: 'الرياح السطحية (دقيقتان)', req: 'M', format: 'WIND [RWY nn] ddd/ffKT [MAXff MNMff]', ruleEn: '2-minute averaging period for take-off and landing zones.', ruleAr: 'متوسط قياس دقيقتين لمناطق الإقلاع والهبوط.' },
      { elementEn: 'Vis, RVR, Wx & Cloud', elementAr: 'الرؤية وRVR والطقس والسحب', req: 'M', format: 'VIS nnnnM/nnKM [RVR ...] [WX] CLD ... | CAVOK', ruleEn: '1-minute averaging for VIS and RVR; runway-specific values when multiple sensors exist.', ruleAr: 'متوسط دقيقة واحدة للرؤية وRVR مع تحديد قيم كل مدرج عند توفر حساسات متعددة.' },
      { elementEn: 'Temp, Dewpoint & Pressure', elementAr: 'الحرارة ونقطة الندى والضغط', req: 'M', format: 'T[MS]nn DP[MS]nn QNH nnnnHPA [QFE nnnnHPA]', ruleEn: 'MS denotes negative temperature (e.g., TMS02). QFE optional per ATS agreement.', ruleAr: 'الرمز MS للقيم السالبة. يمكن إدراج QFE إضافةً إلى QNH وفق الاتفاق المحلي.' },
    ],
    validationRules: [
      { en: 'Never transmit Local MET REPORT/SPECIAL on international AFS/GTS circuits (use METAR/SPECI internationally).', ar: 'لا تُبث التقارير المحلية على الشبكات الدولية (يُستخدم METAR/SPECI دولياً).', ref: 'Annex 3 Ch. 4.3.2' },
      { en: 'Use 2-minute wind average and 1-minute RVR/visibility average for ATS local displays.', ar: 'يُستخدم متوسط دقيقتين للرياح ودقيقة واحدة للرؤية وRVR في شاشات الحركة الجوية.', ref: 'PANS-MET Ch. 2.2.1–2.2.3' },
    ],
    validExample: 'MET REPORT OJAI 110600Z WIND RWY 26L 270/12KT VIS 10KM CLD FEW 3000FT T21 DP09 QNH 1016HPA NOSIG',
    validNoteEn: 'Properly formatted OJAI local routine report for ATS Tower and D-ATIS.',
    validNoteAr: 'تقرير محلي روتيني سليم لمطار الملكة علياء موجه لبرج المراقبة وATIS.',
    invalidExample: 'MET REPORT OJAI 110600Z 27012KT 9999 FEW030 21/09 Q1016',
    invalidNoteEn: 'Uses METAR code syntax instead of Table A2-1 abbreviated plain language (WIND, VIS, T, DP, QNH HPA).',
    invalidNoteAr: 'يستخدم ترميز METAR بدلاً من اللغة المختصرة المطلوبة في الجدول A2-1.',
  },
  {
    id: 'AD_WRNG',
    code: 'AD WRNG',
    category: 'WARNING',
    titleEn: 'Aerodrome Warning (AD WRNG)',
    titleAr: 'تحذير المطار (AD WRNG)',
    reference: 'Annex 3 Ch. 7.3 & PANS-MET Ch. 6.6, Table A7-6',
    wmoTT: 'WO (Local Aerodrome Operators & ATS)',
    frequencyEn: 'Issued by AMO whenever hazardous conditions could adversely affect aircraft on the ground (including parked aircraft) or aerodrome facilities.',
    frequencyAr: 'يصدره مكتب أرصاد المطار عند توقع أو رصد ظروف خطرة تهدد الطائرات المتوقفة على الأرض أو مرافق المطار.',
    overviewEn:
      'Concise plain-language warning for aerodrome authorities, ground handlers, and parked aircraft covering gales, thunderstorms, hail, snow, freezing precipitation, duststorms, sandstorms, frost, and volcanic ash.',
    overviewAr:
      'تحذير موجز باللغة المختصرة لإدارة المطار وخدمات المناولة الأرضية والطائرات المتوقفة حول الرياح القوية والعواصف الرعدية والبرد والثلوج والعواصف الغبارية والصقيع.',
    template: [
      { elementEn: 'Header & Validity', elementAr: 'الترويسة والصلاحية', req: 'M', format: '<ICAO> AD WRNG <n> VALID <DDHHMM>/<DDHHMM>', ruleEn: 'Sequential number per day; validity covers expected hazard duration.', ruleAr: 'رقم تسلسلي يومي وفترة صلاحية تغطي مدة الظاهرة.' },
      { elementEn: 'Phenomenon & Status', elementAr: 'الظاهرة والحالة', req: 'M', format: '<PHENOM> (OBS [AT HHMMZ] | FCST) [INTSF|WKN|NC] | CNL AD WRNG <n> <DDHHMM>/<DDHHMM>', ruleEn: 'e.g., SFC WSPD 25KT MAX 40 FROM 260, TS, HAIL, DS, SS, SNOW, FZRA, FROST, VA.', ruleAr: 'مثل سرعة الرياح القصوى أو العواصف الرعدية أو البرد أو العواصف الغبارية أو الثلوج.' },
    ],
    validationRules: [
      { en: 'Cancel promptly with CNL AD WRNG when conditions no longer occur or are no longer expected.', ar: 'يُلغى فوراً برسالة CNL AD WRNG فور زوال الظاهرة أو عدم توقعها.', ref: 'PANS-MET Ch. 6.6.4' },
    ],
    validExample: 'OJAI AD WRNG 1 VALID 111000/111600 SFC WSPD 25KT MAX 40 FROM 260 FCST NC',
    validNoteEn: 'Compliant OJAI Aerodrome Warning for gale-force gusts affecting ground operations.',
    validNoteAr: 'تحذير مطار سليم لمطار الملكة علياء بشأن هبات رياح قوية تؤثر على العمليات الأرضية.',
    invalidExample: 'OJAI AD WRNG VALID 111000/111600 STRONG WIND',
    invalidNoteEn: 'Missing warning sequence number, non-standard phenomenon wording, and missing OBS/FCST indicator.',
    invalidNoteAr: 'ينقصه الرقم التسلسلي للتحذير وصياغة الظاهرة غير قياسية ومؤشر OBS/FCST مفقود.',
  },
  {
    id: 'WS_WRNG',
    code: 'WS WRNG',
    category: 'WARNING',
    titleEn: 'Wind Shear Warning & Automated Alerts (WS WRNG)',
    titleAr: 'تحذير وتنبيهات قص الرياح (WS WRNG)',
    reference: 'Annex 3 Ch. 7.4 & PANS-MET Ch. 6.7, Table A7-7',
    wmoTT: 'WO (Local ATS & Approach)',
    frequencyEn: 'Issued for observed/expected wind shear between runway level and 500 m (1600 ft) AGL; automated alerts updated at least every 1 minute.',
    frequencyAr: 'يصدر لقص الرياح بين سطح المدرج و500 م (1600 قدم) فوق السطح؛ وتُحدّث التنبيهات الآلية كل دقيقة على الأقل.',
    overviewEn:
      'Critical safety warning for approach and climb-out paths (threshold ≥15 kt / 7.5 m/s headwind/tailwind change; microburst ≥30 kt / 15 m/s). Integrates Doppler weather radar/lidar, LLWAS, and aircraft reports.',
    overviewAr:
      'تحذير سلامة بالغ الأهمية لمسارات الاقتراب والإقلاع (عتبة ≥15 عقدة؛ والرياح الهابطة الدقيقة MBST ≥30 عقدة). يدمج بيانات رادار الدوبلر والليدار وتقارير الطائرات.',
    template: [
      { elementEn: 'Header & Issue Time', elementAr: 'الترويسة ووقت الإصدار', req: 'M', format: '<ICAO> WS WRNG <n> <DDHHMM> [VALID TL <DDHHMM>]', ruleEn: 'Includes origin DDHHMM and optional validity end or period.', ruleAr: 'يتضمن وقت الإصدار DDHHMM ووقت انتهاء الصلاحية.' },
      { elementEn: 'Phenomenon & Location', elementAr: 'الظاهرة والموقع', req: 'M', format: '(WS | MBST) (APCH | IN CLIMB-OUT) RWYnn [REPORTED/OBS/FCST ...]', ruleEn: 'Specifies airspeed loss/gain (ASPEEDL/ASPEEDG) or microburst (MBST) and runway sector.', ruleAr: 'يحدد فقدان أو زيادة السرعة الهوائية أو الرياح الهابطة الدقيقة وقطاع المدرج.' },
    ],
    validationRules: [
      { en: 'Automated wind shear alerts (Doppler radar/lidar/LLWAS) must update at least every 1 minute and cancel immediately when shear drops below 15 kt.', ar: 'تُحدّث تنبيهات قص الرياح الآلية كل دقيقة على الأقل وتُلغى فوراً عند انخفاض القص دون 15 عقدة.', ref: 'PANS-MET Ch. 6.7.2.3' },
    ],
    validExample: 'OJAI WS WRNG 1 110615 VALID TL 110715 WS APCH RWY26L REPORTED AT 0612 B738 25KT ASPEEDL 2NM FNA RWY26L',
    validNoteEn: 'Compliant wind shear warning triggered by B738 pilot report of 25 kt airspeed loss on final approach RWY 26L.',
    validNoteAr: 'تحذير قص رياح مطابق مستند إلى تقرير طائرة B738 بفقدان سرعة 25 عقدة على الاقتراب النهائي.',
    invalidExample: 'OJAI WS WRNG 110615 WIND SHEAR ON RUNWAY 26L',
    invalidNoteEn: 'Missing warning sequence number and non-standard ICAO Table A7-7 abbreviations.',
    invalidNoteAr: 'ينقصه رقم التحذير التسلسلي ولا يلتزم باختصارات الجدول A7-7.',
  },
  {
    id: 'ARS',
    code: 'ARS',
    category: 'OBSERVATION',
    titleEn: 'Special Air-Report (ARS)',
    titleAr: 'التقرير الجوي الخاص من الطائرات (ARS)',
    reference: 'Annex 3 Ch. 5 & PANS-MET Ch. 3, Appendix 3 Tables A3-1 to A3-4',
    wmoTT: 'UA (e.g., UAJD31 OJAI)',
    frequencyEn: 'Disseminated without delay by MWO upon receipt from ATS/aircraft for severe/moderate turbulence (EDR ≥0.20/0.45), icing, mountain waves, TS/GR, heavy DS/SS, or volcanic ash.',
    frequencyAr: 'يُبث دون تأخير عبر مكتب المراقبة MWO فور استلامه من الحركة الجوية للاضطراب أو التجمد أو الموجات الجبلية أو العواصف الرعدية/الغبارية أو الرماد البركاني.',
    overviewEn:
      'In-flight hazard report made by pilots (voice or ADS-C/CPDLC downlink) and relayed globally by the MWO as an ARS message and trigger for SIGMET assessment.',
    overviewAr:
      'تقرير خطر جوي يرسله الطيارون أثناء الرحلة وتعيد المراكز المعنية بثه كرسالة ARS ومصدر مباشر لتقييم إصدار SIGMET.',
    template: [
      { elementEn: 'Header & Aircraft', elementAr: 'المعرف ونداء الطائرة', req: 'M', format: 'ARS <CALLSIGN>', ruleEn: 'ARS indicator followed by aircraft callsign/registration.', ruleAr: 'مؤشر ARS متبوعاً بنداء الطائرة.' },
      { elementEn: 'Position, Level & Time', elementAr: 'الموقع والمستوى والوقت', req: 'M', format: 'NnnnnEnnnnn FLnnn OBS AT HHMMZ', ruleEn: 'Latitude/longitude, flight level, and UTC observation time.', ruleAr: 'إحداثيات الطائرة ومستوى الطيران ووقت الرصد بالتوقيت العالمي.' },
      { elementEn: 'Observed Hazard', elementAr: 'الظاهرة الخطرة المرصودة', req: 'M', format: 'TURB (SEV|MOD) | ICE (SEV|MOD) | MTW SEV | TS[GR] | HVY DS/SS | VA CLD', ruleEn: 'Automated turbulence thresholds: EDR ≥ 0.45 severe, 0.20–0.44 moderate.', ruleAr: 'عتبات الاضطراب الآلي: EDR ≥ 0.45 شديد، و0.20–0.44 متوسط.' },
    ],
    validationRules: [
      { en: 'MWO must relay qualifying special air-reports to WAFCs, other MWOs, and ATS without delay, and assess immediate SIGMET issuance.', ar: 'يجب على MWO تمرير تقارير ARS المؤهلة فوراً وتقييم إصدار SIGMET.', ref: 'Annex 3 Ch. 5.8 & PANS-MET Ch. 3.3' },
    ],
    validExample: 'ARS RJA102 N3145E03559 FL320 OBS AT 0620Z TURB SEV',
    validNoteEn: 'Compliant ARS reporting severe turbulence at FL320 over central Jordan.',
    validNoteAr: 'تقرير جوي خاص سليم يبلغ عن اضطراب شديد على FL320 فوق وسط الأردن.',
    invalidExample: 'ARS RJA102 OVER AMMAN FL320 BUMPY AIR',
    invalidNoteEn: 'Missing lat/lon coordinates, missing OBS AT HHMMZ, and non-standard hazard wording.',
    invalidNoteAr: 'يفتقد الإحداثيات ووقت الرصد ويستخدم عبارات غير قياسية.',
  },
  {
    id: 'VA_ADVISORY',
    code: 'VA ADVISORY',
    category: 'ADVISORY',
    titleEn: 'Volcanic Ash Advisory (VA ADVISORY)',
    titleAr: 'النشرة الاستشارية للرماد البركاني (VA ADVISORY)',
    reference: 'Annex 3 Ch. 3.4 & PANS-MET Appendix 7 Table A7-2 (QVA Nov 2026)',
    wmoTT: 'FV (from VAAC Toulouse/London)',
    frequencyEn: 'Issued by designated VAAC on eruption and updated at least every 6 hours (Quantitative VA concentration 0.2/2/5/10 mg/m³ applicable 26 Nov 2026).',
    frequencyAr: 'تصدر عن مركز VAAC المختص وتُحدّث كل 6 ساعات على الأقل (بيانات التركيز الكمي 0.2/2/5/10 ملغ/م³ نافذة في 26 تشرين الثاني 2026).',
    overviewEn:
      'Structured colon-delimited advisory ingested by JMD MWO (OJAI) to issue VA SIGMETs and brief flight crews on ash plumes affecting Middle East air corridors.',
    overviewAr:
      'نشرة مهيكلة يستقبلها مكتب مراقبة الأرصاد في الأردن (OJAI) لإصدار سيجمت الرماد البركاني وتزويد الطواقم بمعلومات سحب الرماد.',
    template: [
      { elementEn: 'Header & DTG', elementAr: 'الترويسة والوقت', req: 'M', format: 'VA ADVISORY / DTG: YYYYMMDD/HHMMZ', ruleEn: 'Mandatory colons after every field heading (Table A7-2 Note 3).', ruleAr: 'النقطتان (:) إلزاميتان بعد كل عنوان حقل وفق الجدول A7-2.' },
      { elementEn: 'Volcano & Ash Cloud Fields', elementAr: 'حقول البركان وسحابة الرماد', req: 'M', format: 'VAAC:, VOLCANO:, PSN:, AREA:, SUMMIT ELEV:, ADVISORY NR:, INFO SOURCE:, ERUPTION DETAILS:, OBS VA DTG:, OBS VA CLD:, FCST VA CLD +6/+12/+18 HR:, RMK:, NXT ADVISORY:', ruleEn: 'Strict field order; polygons in lat/lon and flight-level bands.', ruleAr: 'ترتيب حقول إلزامي مع مضلعات الإحداثيات ومستويات الطيران.' },
    ],
    validationRules: [
      { en: 'Colons (:) after element headings are mandatory; DTG must follow YYYYMMDD/HHMMZ.', ar: 'النقطتان بعد أسماء الحقول إلزامية، وصيغة DTG هي YYYYMMDD/HHMMZ.', ref: 'PANS-MET Table A7-2 Note 3' },
    ],
    validExample: 'VA ADVISORY\nDTG: 20251127/0600Z\nVAAC: TOULOUSE\nVOLCANO: ETNA 211060\nPSN: N3744 E01500\nAREA: ITALY\nSUMMIT ELEV: 3357M\nADVISORY NR: 2025/042\nINFO SOURCE: INGV SEVIRI\nERUPTION DETAILS: CONTINUOUS ASH EMISSION TO FL220\nOBS VA DTG: 27/0545Z\nOBS VA CLD: SFC/FL220 N3745 E01500 - N3700 E01730 MOV ESE 25KT\nFCST VA CLD +6 HR: 27/1145Z SFC/FL220 N3640 E01800 - N3550 E02100\nRMK: MONITORED BY SATELLITE\nNXT ADVISORY: 20251127/1200Z=',
    validNoteEn: 'Compliant VA Advisory with all mandatory Table A7-2 colon-delimited fields.',
    validNoteAr: 'نشرة رماد بركاني مطابقة تتضمن كافة حقول الجدول A7-2.',
    invalidExample: 'VA ADVISORY\nVOLCANO ETNA\nASH MOVING EAST',
    invalidNoteEn: 'Missing colons and mandatory fields (DTG, VAAC, PSN, AREA, OBS VA CLD, FCST VA CLD, NXT ADVISORY).',
    invalidNoteAr: 'تفتقد النقطتين والحقول الإلزامية في جدول A7-2.',
  },
  {
    id: 'TC_ADVISORY',
    code: 'TC ADVISORY',
    category: 'ADVISORY',
    titleEn: 'Tropical Cyclone Advisory (TC ADVISORY)',
    titleAr: 'النشرة الاستشارية للأعاصير المدارية (TC ADVISORY)',
    reference: 'Annex 3 Ch. 3.5 & PANS-MET Appendix 7 Table A7-3',
    wmoTT: 'FK (from designated TCAC)',
    frequencyEn: 'Issued by TCAC every 6 hours (or more frequently if warranted) for tropical cyclones affecting international routes.',
    frequencyAr: 'تصدر عن مراكز TCAC كل 6 ساعات للأعاصير المدارية المؤثرة على الملاحة الدولية.',
    overviewEn:
      'Structured advisory providing cyclone center position, central pressure (hPa), maximum surface wind, CB extent, and +6/+12/+18/+24 hour forecast positions for long-haul flight documentation.',
    overviewAr:
      'نشرة مهيكلة توضح مركز الإعصار والضغط المركزي والرياح القصوى وتوقعات المسار لـ 6 و12 و18 و24 ساعة لتوثيق الرحلات الطويلة.',
    template: [
      { elementEn: 'Mandatory TC Fields', elementAr: 'حقول الإعصار الإلزامية', req: 'M', format: 'TC ADVISORY, DTG:, TCAC:, TC:, ADVISORY NR:, OBS PSN:, CB:, MOV:, C:, MAX WIND:, FCST PSN +6 HR:, RMK:, NXT MSG:', ruleEn: 'Central pressure C in hPa; MAX WIND in kt or m/s; forecast tracks up to +24 HR.', ruleAr: 'الضغط المركزي C بالهكتوباسكال؛ الرياح القصوى بالعقدة أو م/ث.' },
    ],
    validationRules: [
      { en: 'Include colons after every mandatory heading and forecast positions in lat/lon.', ar: 'التزم بالنقطتين بعد كل عنوان حقل وإحداثيات المسار المتوقع.', ref: 'PANS-MET Table A7-3' },
    ],
    validExample: 'TC ADVISORY\nDTG: 20251127/0600Z\nTCAC: NEW DELHI\nTC: TEJ\nADVISORY NR: 2025/09\nOBS PSN: 27/0600Z N1430 E05520\nCB: WI 180NM OF TC CENTRE TOP FL500\nMOV: WNW 10KT\nC: 978HPA\nMAX WIND: 65KT\nFCST PSN +6 HR: 27/1200Z N1500 E05420\nRMK: NIL\nNXT MSG: 20251127/1200Z=',
    validNoteEn: 'Compliant TC Advisory matching PANS-MET Table A7-3.',
    validNoteAr: 'نشرة إعصار مداري مطابقة للجدول A7-3.',
    invalidExample: 'TC ADVISORY\nDTG: 20251127/0600Z\nTC: TEJ',
    invalidNoteEn: 'Missing mandatory TCAC, ADVISORY NR, OBS PSN, CB, MOV, C, MAX WIND, FCST PSN, RMK, and NXT MSG.',
    invalidNoteAr: 'تفتقد معظم الحقول الإلزامية في جدول A7-3.',
  },
  {
    id: 'SWX_ADVISORY',
    code: 'SWX ADVISORY',
    category: 'ADVISORY',
    titleEn: 'Space Weather Advisory (SWX ADVISORY)',
    titleAr: 'النشرة الاستشارية لطقس الفضاء (SWX ADVISORY)',
    reference: 'Annex 3 Ch. 3.7 & PANS-MET Appendix 7 Table A7-4, A7-9',
    wmoTT: 'FN (from global SWXC)',
    frequencyEn: 'Issued by global Space Weather Centres (PECASUS, ACFJ, CRC, NOAA) whenever MOD or SEV space weather impacts occur/are expected; updated at least every 6 hours.',
    frequencyAr: 'تصدر عن مراكز طقس الفضاء العالمية عند حدوث أو توقع تأثيرات متوسطة MOD أو شديدة SEV وتُحدّث كل 6 ساعات.',
    overviewEn:
      'Monitors geomagnetic storms, solar radiation, and ionospheric disturbances affecting HF COM, SATCOM, GNSS navigation, and radiation exposure at high flight levels.',
    overviewAr:
      'ترصد العواصف الجيومغناطيسية والإشعاع الشمسي واضطرابات الأيونوسفير المؤثرة على اتصالات HF وSATCOM وملاحة GNSS ومستوى الإشعاع للطائرات.',
    template: [
      { elementEn: 'Header & Effect', elementAr: 'الترويسة والتأثير', req: 'M', format: 'SWX ADVISORY | DTG: | SWXC: | ADVISORY NR: | SWX EFFECT: (HF COM|SATCOM|GNSS|RADIATION) (MOD|SEV)', ruleEn: 'Exact effect keywords and MOD/SEV severity levels per Table A7-9.', ruleAr: 'كلمات التأثير القياسية مع الشدة MOD أو SEV وفق الجدول A7-9.' },
      { elementEn: 'Obs & Forecast', elementAr: 'الرصد والتنبؤ', req: 'M', format: 'OBS SWX:, FCST SWX +6/+12/+18/+24 HR:, RMK:, NXT ADVISORY:', ruleEn: 'Specifies affected latitude/longitude bands (e.g., HNH, MNH, EQN, DAYLIGHT SIDE).', ruleAr: 'يحدد النطاقات الجغرافية المتأثرة وتوقعات +6 حتى +24 ساعة.' },
    ],
    validationRules: [
      { en: 'SWX EFFECT must use only HF COM, SATCOM, GNSS, or RADIATION paired with MOD or SEV.', ar: 'يجب أن يستخدم حقل SWX EFFECT فقط القيم المعتمدة مع MOD أو SEV.', ref: 'PANS-MET Table A7-4 & A7-9' },
    ],
    validExample: 'SWX ADVISORY\nDTG: 20251127/0600Z\nSWXC: PECASUS\nADVISORY NR: 2025/14\nSWX EFFECT: HF COM MOD\nOBS SWX: 27/0550Z DAYLIGHT SIDE\nFCST SWX +6 HR: 27/1200Z NO SWX EXP\nRMK: SOLAR FLARE EVENT IMPACTING HF PROPAGATION\nNXT ADVISORY: NO FURTHER ADVISORIES=',
    validNoteEn: 'Compliant SWX Advisory for moderate HF radio propagation degradation.',
    validNoteAr: 'نشرة طقس فضاء مطابقة لتأثير متوسط على اتصالات HF.',
    invalidExample: 'SWX ADVISORY\nDTG: 20251127/0600Z\nSWX EFFECT: SOLAR STORM HIGH',
    invalidNoteEn: 'Invalid SWX EFFECT wording and missing SWXC, ADVISORY NR, OBS SWX, FCST SWX +6 HR, RMK, NXT ADVISORY.',
    invalidNoteAr: 'صياغة غير قياسية لـ SWX EFFECT وفقدان الحقول الإلزامية.',
  },
  {
    id: 'VONA',
    code: 'VONA / VAR',
    category: 'ADVISORY',
    titleEn: 'Volcano Observatory Notice for Aviation (VONA) & Volcanic Activity Report',
    titleAr: 'إشعار مرصد البراكين للطيران (VONA) وتقرير النشاط البركاني',
    reference: 'Annex 3 Ch. 3.6 & PANS-MET Ch. 2.3, Appendix 7 Table A7-1',
    wmoTT: 'FV (VONA to ACC, MWO, VAAC)',
    frequencyEn: 'Issued immediately by State Volcano Observatories whenever aviation colour code changes (GREEN/YELLOW/ORANGE/RED) or significant ash activity occurs.',
    frequencyAr: 'يصدر فوراً عن مراصد البراكين عند تغير رمز اللون للطيران (أخضر/أصفر/برتقالي/أحمر) أو عند ثوران بركاني.',
    overviewEn:
      'Early notification sent to Area Control Centres (OJAC), Meteorological Watch Offices (OJAI), and VAACs to initiate VA SIGMET, ASHTAM, and NOTAM coordination.',
    overviewAr:
      'إشعار مبكر يُرسل لمراكز المراقبة الإقليمية ومكاتب المراقبة الجوية ومراكز VAAC لتفعيل تنسيق سيجمت الرماد البركاني وإشعارات ASHTAM/NOTAM.',
    template: [
      { elementEn: 'VONA Mandatory Fields', elementAr: 'حقول VONA الإلزامية', req: 'M', format: 'VOLCANO OBSERVATORY NOTICE FOR AVIATION, ISSUED:, VOLCANO:, CURRENT COLOUR CODE:, PREVIOUS COLOUR CODE:, SOURCE:, NOTICE NUMBER:, VOLCANO LOCATION:, AREA:, SUMMIT ELEVATION:, VOLCANIC ACTIVITY SUMMARY:', ruleEn: 'Aviation colour codes: GREEN, YELLOW, ORANGE, RED, UNASSIGNED, or NIL.', ruleAr: 'رموز الألوان المعتمدة: GREEN، YELLOW، ORANGE، RED، UNASSIGNED، NIL.' },
    ],
    validationRules: [
      { en: 'CURRENT COLOUR CODE must strictly be one of GREEN, YELLOW, ORANGE, RED, UNASSIGNED, or NIL.', ar: 'رمز اللون الحالي يجب أن يكون أحد القيم الست المعتمدة في إيكاو فقط.', ref: 'PANS-MET Table A7-1' },
    ],
    validExample: 'VOLCANO OBSERVATORY NOTICE FOR AVIATION\nISSUED: 20251127/0600Z\nVOLCANO: ERTA ALE 221080\nCURRENT COLOUR CODE: ORANGE\nPREVIOUS COLOUR CODE: YELLOW\nSOURCE: ETHIOPIAN VOLCANO OBSERVATORY\nNOTICE NUMBER: 2025/03\nVOLCANO LOCATION: N1336 E04040\nAREA: ETHIOPIA\nSUMMIT ELEVATION: 613M\nVOLCANIC ACTIVITY SUMMARY: MINOR ASH EMISSION OBSERVED UP TO FL120.',
    validNoteEn: 'Compliant VONA notice ready for MWO/ACC/VAAC routing.',
    validNoteAr: 'إشعار VONA مطابق وجاهز للتمرير إلى MWO وACC وVAAC.',
    invalidExample: 'VOLCANO OBSERVATORY NOTICE FOR AVIATION\nISSUED: 20251127/0600Z\nCURRENT COLOUR CODE: CRITICAL',
    invalidNoteEn: 'Invalid colour code ("CRITICAL" is not an ICAO code) and missing mandatory observatory fields.',
    invalidNoteAr: 'رمز لون غير معتمد ("CRITICAL") وفقدان حقول المرصد الإلزامية.',
  },
];
