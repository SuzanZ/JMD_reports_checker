export interface SectionSOP {
  titleEn: string;
  titleAr: string;
  ref: string;
  detailsEn: string;
  detailsAr: string;
}

export interface SectionChecklistItem {
  id: string;
  textEn: string;
  textAr: string;
  ref: string;
}

export interface JmdSectionManual {
  id: 'weather-forecasting' | 'aviation-forecasting' | 'communication-systems' | 'radar-remote-sensing';
  code: string;
  nameEn: string;
  nameAr: string;
  roleTagEn: string;
  roleTagAr: string;
  summaryEn: string;
  summaryAr: string;
  icaoRefs: string[];
  reportsOwned: string[];
  timelines: Array<{ metricEn: string; metricAr: string; targetEn: string; targetAr: string; ref: string }>;
  sops: SectionSOP[];
  checklist: SectionChecklistItem[];
}

export const JMD_SECTIONS: JmdSectionManual[] = [
  {
    id: 'weather-forecasting',
    code: 'WFS',
    nameEn: 'Weather Forecasting Section',
    nameAr: 'قسم التنبؤات الجوية',
    roleTagEn: 'Synoptic Analysis, NWP/WAFS, SYNOP QC & Climatology',
    roleTagAr: 'التحليل السينوبتيكي، النماذج العددية وWAFS، جودة SYNOP، والمناخ',
    summaryEn:
      'Responsible for national synoptic analysis, quality control of WMO FM 12-XIV SYNOP observations across Jordan’s station network (block 402xx–403xx), assimilation of WAFS upper-air gridded forecasts, low-level synoptic guidance for GAMET SECN II, aeronautical climatology, and ISO 9001 forecast verification.',
    summaryAr:
      'المسؤول عن التحليل السينوبتيكي الوطني، وضبط جودة تقارير SYNOP (FM 12-XIV) لشبكة محطات الأردن (402xx–403xx)، وتوظيف بيانات WAFS الشبكية للطبقات العليا، وإعداد المدخلات السينوبتيكية للقسم الثاني من GAMET، والمناخ الجوي، والتحقق من دقة التنبؤات وفق ISO 9001.',
    icaoRefs: [
      'Annex 3 Ch. 2.2 (QMS / ISO 9001 & Verification)',
      'Annex 3 Ch. 3.1 (WAFS Upper-Air & SIGWX Integration)',
      'Annex 3 Ch. 8 (Aeronautical Climatological Information)',
      'PANS-MET Ch. 5.1–5.2 (WAFS Grids & GAMET SECN II)',
      'PANS-MET Attachment B (Forecast Accuracy Targets)',
      'WMO-No. 306 FM 12-XIV (SYNOP Land Surface Code)',
    ],
    reportsOwned: ['SYNOP (FM 12-XIV)', 'GAMET SECN II Synoptic Inputs', 'WAFS Upper-Air & SIGWX', 'Aeronautical Climatological Summaries'],
    timelines: [
      { metricEn: 'Main & Intermediate SYNOP Schedule', metricAr: 'مواعيد تقارير SYNOP الرئيسية والوسيطة', targetEn: '00, 03, 06, 09, 12, 15, 18, 21 UTC (filed within 10 min)', targetAr: '00، 03، 06، 09، 12، 15، 18، 21 UTC (الإرسال خلال 10 دقائق)', ref: 'WMO-No. 306 / GTS' },
      { metricEn: 'Climatological Data Retention', metricAr: 'فترة السجل المناخي للطيران', targetEn: 'Minimum 5 consecutive years of verified observations', targetAr: '5 سنوات متتالية على الأقل من الأرصاد المدققة', ref: 'Annex 3 Ch. 8.1.3' },
      { metricEn: 'Upper-Air Wind/Temp Accuracy', metricAr: 'دقة تنبؤات الرياح والحرارة العليا', targetEn: 'Wind ±20 kt (FL250+) / Temp ±3°C for ≥ 90% of cases', targetAr: 'الرياح ±20 عقدة / الحرارة ±3°م لـ ≥ 90% من الحالات', ref: 'PANS-MET Att. B' },
      { metricEn: 'WAFS Gridded Resolution', metricAr: 'دقة الشبكة العددية لبيانات WAFS', targetEn: '0.25° horizontal grid (CB, icing, turbulence) & 1.25° wind/T (FL050–FL600)', targetAr: 'شبكة أفقية 0.25° (للسحب الركامية والتجمد والاضطراب) و1.25° للرياح والحرارة', ref: 'PANS-MET Ch. 5.1' },
    ],
    sops: [
      {
        titleEn: '1. WMO FM 12 SYNOP Pre-Transmission Quality Control',
        titleAr: '1. ضبط جودة تقارير SYNOP (FM 12) قبل البث العالمي',
        ref: 'WMO-No. 306 FM 12-XIV & Annex 3 Ch. 2.2',
        detailsEn:
          'Verify Section 0 (AAXX YYGGiw IIiii), mandatory 5-character group structure, strict ascending Section 1 indicators (1→9), hydrostatic/psychrometric consistency (Td ≤ T), iR/group 6 alignment, ix/group 7 alignment, and sea-level pressure reduction (4PPPP / 4a3hhh for elevated Jordanian stations like Amman/Ras Munif).',
        detailsAr:
          'التحقق من القسم 0 (AAXX YYGGiw IIiii)، وبنية المجموعات الخماسية، والترتيب التصاعدي الصارم لمؤشرات القسم الأول (1←9)، والاتساق الفيزيائي (Td ≤ T)، وتطابق iR مع المجموعة 6 وix مع المجموعة 7، واختزال الضغط الجوي للمحطات المرتفعة في الأردن.',
      },
      {
        titleEn: '2. WAFS Upper-Air & SIGWX Synoptic Guidance',
        titleAr: '2. دمج مخرجات WAFS للطبقات العليا وخرائط SIGWX',
        ref: 'Annex 3 Ch. 3.1 & PANS-MET Ch. 5.1',
        detailsEn:
          'Ingest WAFS gridded forecasts (6-hourly up to T+48h) for upper winds, temperatures, tropopause, maximum wind, cumulonimbus (CB), icing, and turbulence. Provide synoptic briefings on Khamasin depressions, Red Sea troughs, and winter frontal systems to Aviation Weather Forecasters before each TAF cycle.',
        detailsAr:
          'استقبال التنبؤات الشبكية لـ WAFS (كل 6 ساعات حتى +48 ساعة) للرياح والحرارة العليا والتروبوبوز والسحب الركامية والتجمد والاضطراب، وتقديم الإيجاز السينوبتيكي للمنخفضات الخماسينية وامتداد منخفض البحر الأحمر والمنخفضات الجبهية لقسم تنبؤات الطيران قبل كل دورة TAF.',
      },
      {
        titleEn: '3. GAMET Section II & Severe Synoptic Early Warning',
        titleAr: '3. إعداد القسم الثاني من GAMET والإنذار السينوبتيكي المبكر',
        ref: 'PANS-MET Ch. 5.2 & Table A6-1',
        detailsEn:
          'Prepare verified synoptic pressure centers (PSYS), freezing levels (FZLVL), lowest regional QNH (MNM QNH), and low-level wind/temperature profiles (2000, 5000, 10000 ft) for Amman FIR GAMETs every 6 hours.',
        detailsAr:
          'إعداد مراكز الضغط الجوي (PSYS) ومستوى التجمد (FZLVL) وأدنى ضغط QNH إقليمي وملفات الرياح والحرارة على الارتفاعات المنخفضة (2000، 5000، 10000 قدم) لتقرير GAMET إقليم عمّان كل 6 ساعات.',
      },
      {
        titleEn: '4. ISO 9001 Quality Management & Climatological Tables',
        titleAr: '4. نظام إدارة الجودة ISO 9001 والجداول المناخية للطيران',
        ref: 'Annex 3 Ch. 2.2 & Ch. 8',
        detailsEn:
          'Maintain QMS verification logs comparing operational forecasts against PANS-MET Attachment B accuracy thresholds. Compile and archive minimum 5-year aeronautical climatological tables and summaries for OJAI, OJAM, and OJAQ.',
        detailsAr:
          'حفظ سجلات التحقق من دقة التنبؤات ومقارنتها بمعايير المرفق B في PANS-MET، وإعداد وأرشفة الجداول والملخصات المناخية للطيران لفترة لا تقل عن 5 سنوات لمطارات OJAI وOJAM وOJAQ.',
      },
    ],
    checklist: [
      { id: 'wfs-1', textEn: 'Verify all Jordan SYNOP bulletins (40250–40340) pass FM 12 syntax & Td ≤ T checks before GTS release.', textAr: 'التحقق من اجتياز جميع تقارير SYNOP للأردن (40250–40340) لفحص FM 12 وشرط Td ≤ T قبل البث على GTS.', ref: 'WMO-No. 306' },
      { id: 'wfs-2', textEn: 'Confirm WAFS 0.25°/1.25° gridded products (FL050–FL600) updated for current 00/06/12/18 UTC run.', textAr: 'التأكد من تحديث منتجات WAFS الشبكية (0.25°/1.25°) للدورة الحالية 00/06/12/18 UTC.', ref: 'PANS-MET Ch. 5.1' },
      { id: 'wfs-3', textEn: 'Deliver synoptic dust/frontal/freezing-level briefing to Aviation Forecasting ahead of 6h TAF cycle.', textAr: 'تسليم الإيجاز السينوبتيكي للغبار والجبهات ومستوى التجمد لقسم تنبؤات الطيران قبل دورة TAF.', ref: 'Annex 3 Ch. 3.1' },
      { id: 'wfs-4', textEn: 'Log monthly forecast verification scores against PANS-MET Attachment B under ISO 9001 QMS.', textAr: 'توثيق مؤشرات التحقق الشهري من دقة التنبؤات وفق المرفق B ونظام الجودة ISO 9001.', ref: 'Annex 3 Ch. 2.2' },
    ],
  },
  {
    id: 'aviation-forecasting',
    code: 'AWFS',
    nameEn: 'Aviation Weather Forecasting Section',
    nameAr: 'قسم التنبؤات الجوية للطيران',
    roleTagEn: 'Aerodrome Met Office (AMO) & Meteorological Watch Office (MWO)',
    roleTagAr: 'مكتب أرصاد المطار (AMO) ومكتب مراقبة الأرصاد الجوية (MWO)',
    summaryEn:
      'Executes Jordan’s designated AMO (OJAI, OJAM, OJAQ) and MWO (OJAC Amman FIR) obligations under ICAO Annex 3 Ch. 3.2–3.3: routine/amended TAFs, Trend forecasts, SIGMET, AIRMET, GAMET, Aerodrome & Wind Shear Warnings, Special Air-Report (ARS) relay, and flight documentation.',
    summaryAr:
      'ينفذ التزامات مكاتب أرصاد المطارات (OJAI، OJAM، OJAQ) ومكتب مراقبة الأرصاد الجوية لإقليم عمّان (OJAC) وفق ملحق إيكاو 3 الفصل 3.2–3.3: تنبؤات TAF وتعديلاتها، وتنبؤات الاتجاه Trend، وSIGMET، وAIRMET، وGAMET، وتحذيرات المطار وقص الرياح، وتقارير ARS، وتوثيق الرحلات.',
    icaoRefs: [
      'Annex 3 Ch. 3.2 (Aerodrome Meteorological Offices)',
      'Annex 3 Ch. 3.3 (Meteorological Watch Office — OJAC)',
      'Annex 3 Ch. 6 & PANS-MET Ch. 4 (TAF & Trend Forecasts)',
      'Annex 3 Ch. 7 & PANS-MET Ch. 6 (SIGMET, AIRMET, AD WRNG, WS WRNG)',
      'Annex 3 Ch. 9 & PANS-MET Ch. 8 (Flight Documentation & Briefing)',
      'Annex 3 Ch. 10 (Coordination with ATS, SAR, AIS/NOTAM)',
    ],
    reportsOwned: ['TAF (Routine/AMD/COR/CNL)', 'Trend Forecasts', 'SIGMET & AIRMET', 'GAMET', 'AD WRNG & WS WRNG', 'ARS Relay', 'Flight Documentation'],
    timelines: [
      { metricEn: 'TAF Filing Lead Time', metricAr: 'توقيت إرسال TAF', targetEn: 'Not earlier than 1 hour before validity start; only 1 valid TAF per aerodrome', targetAr: 'قبل بدء الصلاحية بما لا يزيد عن ساعة واحدة؛ تنبؤ TAF واحد سارٍ فقط لكل مطار', ref: 'Annex 3 Ch. 6.2.1' },
      { metricEn: 'SIGMET / AIRMET Max Validity', metricAr: 'أقصى صلاحية لـ SIGMET وAIRMET', targetEn: '≤ 4 hours standard (≤ 6 hours for VA & TC SIGMET)', targetAr: '≤ 4 ساعات اعتيادي (≤ 6 ساعات لسيجمت الرماد البركاني والأعاصير)', ref: 'PANS-MET Ch. 6.4.2' },
      { metricEn: 'Flight Documentation Retention', metricAr: 'حفظ وثائق الطيران', targetEn: 'Minimum 30 days (hard copy or digital archive) for inquiry/audit', targetAr: '30 يوماً على الأقل (رقمياً أو ورقياً) لأغراض التحقيق والتدقيق', ref: 'Annex 3 Ch. 9.3.7' },
      { metricEn: 'TAF & Trend Accuracy Target', metricAr: 'معيار دقة TAF وتنبؤ الاتجاه', targetEn: 'Wind ±20°/5 kt (≥80% TAF, ≥90% Trend); Vis/Cloud ≥80% TAF, ≥90% Trend', targetAr: 'الرياح ±20°/5 عقد (≥80% لـ TAF و≥90% للاتجاه)؛ الرؤية والسحب ≥80%/≥90%', ref: 'PANS-MET Att. B' },
    ],
    sops: [
      {
        titleEn: '1. Continuous TAF Surveillance, Amendment & Cancellation',
        titleAr: '1. المراقبة المستمرة لتنبؤات TAF وإصدار التعديلات والإلغاء',
        ref: 'Annex 3 Ch. 6.2 & PANS-MET Ch. 4.1.4–4.1.5',
        detailsEn:
          'Maintain continuous watch over OJAI, OJAM, and OJAQ. Issue TAF AMD immediately when observed/expected wind, visibility, weather, or cloud ceiling crosses Table A4-2 amendment thresholds. Enforce BECMG ≤ 4h (normally ≤ 2h), PROB30/PROB40 only (never with BECMG/FM), and cancel with "TAF AMD <ICAO> <DDHHMMZ> <DDHH/DDHH> CNL" if continuous watch cannot be maintained.',
        detailsAr:
          'إبقاء مطارات OJAI وOJAM وOJAQ تحت المراقبة المستمرة، وإصدار TAF AMD فوراً عند عبور الرياح أو الرؤية أو الطقس أو السحب لعتبات التعديل في الجدول A4-2. الالتزام بـ BECMG ≤ 4 ساعات وPROB30/40 فقط، وإصدار CNL مع TAF AMD عند تعذر استمرار المراقبة.',
      },
      {
        titleEn: '2. MWO Amman FIR (OJAC) SIGMET / AIRMET & Neighbour Harmonization',
        titleAr: '2. إصدار SIGMET وAIRMET لإقليم عمّان (OJAC) والتنسيق الإقليمي',
        ref: 'Annex 3 Ch. 3.3.4 & PANS-MET Ch. 6.4–6.5',
        detailsEn:
          'Monitor Amman FIR continuously for en-route hazards (EMBD/FRQ/SQL TS, SEV TURB, SEV ICE, SEV MTW, HVY DS/SS, VA CLD, RDOACT CLD). Coordinate with adjacent MWOs (Cairo, Jeddah, Damascus, Baghdad, Tel Aviv) across FIR boundaries to avoid conflicting SIGMETs. Never combine multiple phenomena or mention TURB/ICE inside a TS SIGMET.',
        detailsAr:
          'مراقبة إقليم عمّان OJAC على مدار الساعة لإصدار SIGMET وAIRMET عند تحقق المعايير، مع التنسيق المستمر مع مكاتب المراقبة المجاورة لمنع تضارب التحذيرات عبر الحدود الجوية. الالتزام بظاهرة واحدة لكل رسالة وعدم ذكر TURB/ICE داخل سيجمت العواصف الرعدية.',
      },
      {
        titleEn: '3. METAR/SPECI Trend Forecast & Aerodrome/Wind Shear Warnings',
        titleAr: '3. تنبؤات الاتجاه (Trend) وتحذيرات المطار وقص الرياح',
        ref: 'PANS-MET Ch. 4.2, 6.6, 6.7',
        detailsEn:
          'Mandatorily append 2-hour Trend forecasts (NOSIG, BECMG, TEMPO) to every manned METAR/SPECI and Local Report for all three JMD international aerodromes (OJAI, OJAM, and OJAQ) — strictly prohibiting PROB30/40 in Trend. Issue AD WRNG for ground-affecting gales, duststorms, hail, snow, and freezing rain; issue WS WRNG immediately upon pilot wind shear reports or radar/lidar alerts.',
        detailsAr:
          'إلحاق تنبؤات الاتجاه الإلزامية لساعتين (NOSIG/BECMG/TEMPO) بكل تقرير METAR/SPECI وتقرير محلي بشري في مطارات الأردن الدولية الثلاثة (OJAI وOJAM وOJAQ) مع حظر PROB30/40 تماماً. إصدار تحذيرات المطار AD WRNG للرياح القوية والغبار والبرد والثلوج، وإصدار WS WRNG فور ورود تقارير قص الرياح.',
      },
      {
        titleEn: '4. Flight Briefing, ATS/SAR/AIS Coordination & 30-Day Archive',
        titleAr: '4. إيجاز الطيارين، التنسيق مع ATS/SAR/AIS، والأرشفة لـ 30 يوماً',
        ref: 'Annex 3 Ch. 9 & Ch. 10',
        detailsEn:
          'Supply operators and flight crew with WAFS upper-air/SIGWX charts, METAR/SPECI, TAF, SIGMET, AIRMET, VA/TC/SWX advisories. If local forecaster view diverges from WAFS SIGWX, notify operator and log divergence. Archive all issued flight documentation for ≥ 30 days and supply immediate data to Search & Rescue (SAR) and AIS/NOTAM units.',
        detailsAr:
          'تزويد المشغلين وأطقم الطائرات بخرائط WAFS وMETAR/SPECI وTAF وSIGMET والنشرات الاستشارية. توثيق أي اختلاف عن خرائط WAFS وإبلاغ المشغل به، وحفظ وثائق الرحلات لمدة لا تقل عن 30 يوماً وتزويد وحدات البحث والإنقاذ وAIS/NOTAM بالبيانات فوراً.',
      },
    ],
    checklist: [
      { id: 'awfs-1', textEn: 'Confirm only ONE active TAF per aerodrome (OJAI, OJAM, OJAQ) and validate via Report Checker before release.', textAr: 'التأكد من وجود تنبؤ TAF واحد فقط سارٍ لكل مطار وتدقيقه عبر فاحص التقارير قبل البث.', ref: 'Annex 3 Ch. 6.2.1' },
      { id: 'awfs-2', textEn: 'Verify zero PROB groups in Trend forecasts and BECMG duration ≤ 4h (target ≤ 2h) in TAFs.', textAr: 'التحقق من خلو تنبؤات الاتجاه من PROB وأن مدة BECMG ≤ 4 ساعات (المستهدف ≤ ساعتين).', ref: 'PANS-MET Ch. 4.1–4.2' },
      { id: 'awfs-3', textEn: 'Cross-check active VA/TC/SWX advisories and adjacent FIR SIGMETs for OJAC harmonization.', textAr: 'مراجعة نشرات VA/TC/SWX السارية وتنسيق رسائل SIGMET مع الأقاليم الجوية المجاورة.', ref: 'Annex 3 Ch. 3.3.4' },
      { id: 'awfs-4', textEn: 'Confirm 30-day automated archival of flight documentation and active ATS/AIS/SAR hotline.', textAr: 'التأكد من الأرشفة الآلية لوثائق الطيران لمدة 30 يوماً وجاهزية الاتصال المباشر مع ATS/AIS/SAR.', ref: 'Annex 3 Ch. 9.3.7' },
    ],
  },
  {
    id: 'communication-systems',
    code: 'CSS',
    nameEn: 'Communication Systems Section',
    nameAr: 'قسم أنظمة الاتصالات',
    roleTagEn: 'AFS / AFTN / AMHS, GTS, IWXXM / SWIM & VOLMET Dissemination',
    roleTagAr: 'شبكات AFS/AFTN/AMHS وGTS، وتبادل IWXXM/SWIM وبث VOLMET',
    summaryEn:
      'Operates and safeguards JMD’s telecommunication gateways (AFTN/AMHS, WMO GTS/WIS, Public Internet SADIS/WIFS), enforces WMO abbreviated headings and <5-minute AFS transit times, manages mandatory dual TAC + IWXXM (XML/GML) dissemination, and ensures 15-second direct-speech ATS–MET links.',
    summaryAr:
      'يدير ويؤمّن بوابات الاتصالات في الإدارة (AFTN/AMHS، شبكة WMO GTS/WIS، واستقبال WAFS)، ويطبق معايير ترويسات WMO وزمن عبور AFS (<5 دقائق)، ويدير البث المزدوج الإلزامي بصيغتي TAC وIWXXM (XML/GML)، ويضمن خطوط الاتصال الصوتي المباشر مع الحركة الجوية خلال 15 ثانية.',
    icaoRefs: [
      'Annex 3 Ch. 11 (Requirements for and Use of Communications)',
      'Annex 3 Ch. 2.2.10 (IWXXM & SWIM Information Exchange)',
      'PANS-MET Ch. 10 (Telecommunications, Bulletins, VOLMET/D-VOLMET)',
      'PANS-MET Ch. 2.1.1.3 / 4.1.1.2 / 6.4.6 (Mandatory IWXXM Dissemination)',
      'WMO-No. 386 (Manual on the Global Telecommunication System)',
    ],
    reportsOwned: ['WMO Abbreviated Headings (TTAAii CCCC YYGGgg)', 'IWXXM XML/GML Dual Feeds', 'AFTN/AMHS & GTS Bulletins', 'D-VOLMET / VOLMET Broadcasts'],
    timelines: [
      { metricEn: 'AFS Operational Message Transit Time', metricAr: 'زمن عبور الرسائل التشغيلية عبر AFS', targetEn: 'Less than 5 minutes for 95% of messages (METAR, SPECI, TAF, SIGMET, AIRMET, ARS)', targetAr: 'أقل من 5 دقائق لـ 95% من الرسائل (METAR، SPECI، TAF، SIGMET، AIRMET، ARS)', ref: 'Annex 3 Ch. 11.2.1.2' },
      { metricEn: 'METAR Filing Delay', metricAr: 'مهلة إرسال METAR بعد الرصد', targetEn: 'Filed for transmission ≤ 5 minutes after actual observation time', targetAr: 'تُرسل للبث خلال ≤ 5 دقائق من وقت الرصد الفعلي', ref: 'PANS-MET Ch. 10.1.1' },
      { metricEn: 'Direct-Speech ATS–MET Link', metricAr: 'خط الاتصال الصوتي المباشر ATS–MET', targetEn: 'Connection established within ≤ 15 seconds (even if switchboard used)', targetAr: 'تحقيق الاتصال خلال ≤ 15 ثانية كحد أقصى', ref: 'Annex 3 Ch. 11.1.4' },
      { metricEn: 'WAFS Reception Continuity', metricAr: 'استمرارية استقبال بيانات WAFS', targetEn: 'Interruptions must not exceed 10 minutes in any 6-hour period', targetAr: 'ألا تتجاوز الانقطاعات 10 دقائق خلال أي فترة 6 ساعات', ref: 'PANS-MET Ch. 10.1.2.2' },
    ],
    sops: [
      {
        titleEn: '1. WMO Abbreviated Bulletin Heading & End-of-Message Discipline',
        titleAr: '1. ضبط ترويسات نشرات WMO المختصرة وعلامة نهاية الرسالة',
        ref: 'PANS-MET Ch. 10.1.1.3 & WMO-No. 386',
        detailsEn:
          'Verify every outgoing Jordan bulletin carries an exact WMO heading `TTAAii CCCC YYGGgg [BBB]` using Jordan geographical designator `JD` (e.g., `SAJD31 OJAM`, `SPJD31 OJAM`, `FTJD31 OJAM`, `WSJD31 OJAI`, `WAJD31 OJAI`, `FAJD31 OJAI`, `SMJD01 OJAM`), valid BBB indicators (`RRA`, `CCA`, `AAA`) for delayed/corrected/amended bulletins, and `=` terminators.',
        detailsAr:
          'التحقق من أن كل نشرة صادرة عن الأردن تحمل ترويسة WMO دقيقة `TTAAii CCCC YYGGgg [BBB]` بالرمز الجغرافي للأردن `JD` (مثل `SAJD31 OJAM` و`FTJD31 OJAM` و`WSJD31 OJAI` و`SMJD01 OJAM`) مع مؤشرات BBB الصحيحة وعلامة النهاية `=`.',
      },
      {
        titleEn: '2. Mandatory Dual Dissemination: TAC + IWXXM (XML/GML) & SWIM',
        titleAr: '2. البث المزدوج الإلزامي: الرموز التقليدية TAC وصيغة IWXXM/SWIM',
        ref: 'Annex 3 Ch. 2.2.10 & PANS-MET Ch. 2, 4, 6',
        detailsEn:
          'Ensure automated AMHS/SWIM translation pipelines convert validated METAR, SPECI, TAF, SIGMET, AIRMET, Space Weather, VA, and TC advisories into schema-valid ICAO IWXXM (XML/GML) alongside Traditional Alphanumeric Code (TAC) with zero semantic loss. Prepare for WAFS BUFR sunset on 25 November 2026 in favour of IWXXM/PNG.',
        detailsAr:
          'ضمان عمل بوابات التحويل الآلي في AMHS/SWIM لترجمة تقارير METAR وSPECI وTAF وSIGMET وAIRMET والنشرات الاستشارية إلى صيغة IWXXM (XML/GML) المعتمدة بالتوازي مع TAC دون فقدان دلالي، والاستعداد لإيقاف WAFS BUFR في 25 تشرين الثاني 2026.',
      },
      {
        titleEn: '3. Automated Pre-Dissemination Gatekeeping & Transit SLA Monitoring',
        titleAr: '3. بوابة التدقيق الآلي قبل البث ومراقبة زمن العبور',
        ref: 'Annex 3 Ch. 2.2.5 & Ch. 11.2.1.2',
        detailsEn:
          'Enforce automated syntax and header verification before messages enter AFTN/AMHS/GTS switches so malformed bulletins never corrupt regional OPMET databanks (RODB). Log and audit end-to-end transit times to maintain the <5-minute AFS compliance target.',
        detailsAr:
          'تفعيل فحص الصياغة والترويسة آلياً قبل دخول الرسائل إلى مبدلات AFTN/AMHS/GTS لمنع إفساد بنوك بيانات OPMET الإقليمية، ومراقبة أزمنة العبور للحفاظ على معيار أقل من 5 دقائق.',
      },
      {
        titleEn: '4. VOLMET, D-VOLMET, ATS Hotlines & Automated Self-Briefing Integrity',
        titleAr: '4. بث VOLMET/D-VOLMET وخطوط ATS وأنظمة الإيجاز الآلي',
        ref: 'Annex 3 Ch. 11.4–11.6 & PANS-MET Ch. 10.4–10.6',
        detailsEn:
          'Maintain uninterrupted feeds to D-VOLMET/VOLMET (current METAR/SPECI, Trend, TAF, SIGMET), verified 15-second direct speech links between AMO/MWO and ATS (Tower/Approach/ACC), and authenticated access with fallback power/network redundancy for automated pre-flight web portals.',
        detailsAr:
          'ضمان استمرارية التغذية لبث VOLMET/D-VOLMET، وفحص خطوط الاتصال الصوتي المباشر (≤15 ثانية) بين مكاتب الأرصاد ووحدات المراقبة الجوية، وتأمين الاحتياط التشغيلي للطاقة والشبكة لمنظومات الإيجاز الآلي.',
      },
    ],
    checklist: [
      { id: 'css-1', textEn: 'Verify all outgoing Jordan GTS/AFS headers match TTAAii CCCC YYGGgg (JD geo code, valid TT).', textAr: 'التحقق من مطابقة جميع ترويسات GTS/AFS الصادرة عن الأردن لصيغة TTAAii CCCC YYGGgg ورمز JD.', ref: 'PANS-MET Ch. 10.1.1.3' },
      { id: 'css-2', textEn: 'Confirm AMHS/IWXXM XML/GML dual dissemination active and schema-validated for METAR/SPECI/TAF/SIGMET.', textAr: 'التأكد من فعالية البث المزدوج IWXXM/AMHS وصحة مخطط XML/GML لـ METAR/SPECI/TAF/SIGMET.', ref: 'Annex 3 Ch. 2.2.10' },
      { id: 'css-3', textEn: 'Audit AFS transit time logs (< 5 min for ≥ 95% of messages) and WAFS feed uptime (≤ 10 min/6h loss).', textAr: 'تدقيق سجلات زمن عبور AFS (<5 دقائق لـ 95% من الرسائل) واستمرارية استقبال WAFS.', ref: 'Annex 3 Ch. 11.2.1.2' },
      { id: 'css-4', textEn: 'Test 15-second direct-speech ATS–MET hotlines at OJAI, OJAM, OJAQ, and OJAC ACC.', textAr: 'اختبار خطوط الاتصال الصوتي المباشر (≤15 ثانية) بين الأرصاد وATS في OJAI وOJAM وOJAQ وOJAC.', ref: 'Annex 3 Ch. 11.1.4' },
    ],
  },
  {
    id: 'radar-remote-sensing',
    code: 'RRSS',
    nameEn: 'Radar and Remote Sensing Section',
    nameAr: 'قسم الرادار والاستشعار عن بُعد',
    roleTagEn: 'Doppler Weather Radar, Satellite, Wind Shear Detection & AWOS/RVR Calibration',
    roleTagAr: 'رادار الطقس الدوبلر، الأقمار الاصطناعية، كشف قص الرياح، ومعايرة AWOS/RVR',
    summaryEn:
      'Operates ground-based Doppler weather radar, geostationary/polar meteorological satellite receiving systems (MSG/MTG SEVIRI, RGB dust/ash composites), automated wind shear detection (radar/lidar/LLWAS), lightning networks, and automated aerodrome observing sensors (AWOS/RVR/ceilometers) compliant with Annex 3 Ch. 4 and PANS-MET Attachments A & D.',
    summaryAr:
      'يشغّل رادارات الطقس الدوبلر ومنظومات استقبال الأقمار الاصطناعية (صور الغبار والرماد البركاني والسحب الركامية) وأنظمة كشف قص الرياح الآلية وشبكات البرق وحساسات الرصد الآلي بالمطارات (AWOS/RVR/السيلوميتر) وفق ملحق إيكاو 3 الفصل 4 والمرفقين A وD في PANS-MET.',
    icaoRefs: [
      'Annex 3 Ch. 4.1–4.2 (Aeronautical Met Stations, Radar & ATS Displays)',
      'Annex 3 Ch. 4.6 (Automated Observing Systems, RVR, Wind, Ceilometers)',
      'Annex 3 Ch. 7.4 & PANS-MET Ch. 6.7 (Automated Wind Shear Alerts)',
      'PANS-MET Ch. 5.3 & Appendix 9 (Satellite / Quantitative VA Monitoring)',
      'PANS-MET Attachment A (Measurement Accuracy Targets)',
      'PANS-MET Attachment D (RVR Conversion: Koschmieder & Allard)',
    ],
    reportsOwned: ['Doppler Radar Mosaics (ATS & Flight Doc)', 'Automated Wind Shear Alerts (1-min)', 'Satellite Dust/CB/VA Imagery', 'AWOS/RVR/Ceilometer Feeds'],
    timelines: [
      { metricEn: 'Automated Wind Shear Alert Refresh', metricAr: 'تحديث تنبيهات قص الرياح الآلية', targetEn: 'Updated at least every 1 minute; trigger ≥ 15 kt (7.5 m/s), microburst ≥ 30 kt', targetAr: 'تحديث كل دقيقة على الأقل؛ العتبة ≥ 15 عقدة، والهابطة الدقيقة ≥ 30 عقدة', ref: 'PANS-MET Ch. 6.7.2' },
      { metricEn: 'Sensor Siting Standards', metricAr: 'معايير مواقع الحساسات', targetEn: 'Wind: 10±1 m AGL | Vis/RVR: 2.5 m height | Ceilometer: <1200 m before threshold', targetAr: 'الرياح: 10±1 م | الرؤية/RVR: ارتفاع 2.5 م | السيلوميتر: ضمن 1200 م قبل عتبة المدرج', ref: 'PANS-MET Ch. 2.2' },
      { metricEn: 'Attachment A Sensor Accuracy', metricAr: 'دقة القياس وفق المرفق A', targetEn: 'Wind ±10° / ±1 kt (≤10 kt) or ±10% | Temp ±1°C | QNH ±0.5 hPa | Cloud ±30 ft (≤300 ft)', targetAr: 'الرياح ±10° / ±1 عقدة | الحرارة ±1°م | الضغط ±0.5 هكتوباسكال | السحب ±30 قدم', ref: 'PANS-MET Att. A' },
      { metricEn: 'RVR Instrumentation Category', metricAr: 'تجهيزات قياس RVR للمدارج', targetEn: 'Mandatory instrumented RVR (transmissometer/forward-scatter) on Cat I/II/III runways', targetAr: 'أجهزة قياس RVR آلية إلزامية لمدارج الاقتراب الدقيق Cat I/II/III', ref: 'Annex 3 Ch. 4.6.3.2' },
    ],
    sops: [
      {
        titleEn: '1. Ground-Based Doppler Radar Integration with ATS & Forecasting',
        titleAr: '1. تكامل رادار الطقس الدوبلر مع المراقبة الجوية والتنبؤات',
        ref: 'Annex 3 Ch. 4.2 f) & PANS-MET Ch. 8.1.1.2',
        detailsEn:
          'Provide real-time calibrated reflectivity, radial velocity, echo tops, and convective cell tracking directly to ATS units (OJAC/OJAI) and Aviation Forecasters to support SPECI, SIGMET (EMBD/FRQ/SQL TS), and flight documentation radar displays.',
        detailsAr:
          'تزويد وحدات المراقبة الجوية ومتنبئي الطيران بصور الرادار المعايرة لحظياً (الانعكاسية، السرعة الشعاعية، ارتفاع قمم السحب، ومسار الخلايا الرعدية) لدعم إصدار SPECI وSIGMET وتوثيق الرحلات.',
      },
      {
        titleEn: '2. Automated Wind Shear & Microburst Detection Systems',
        titleAr: '2. أنظمة كشف قص الرياح والرياح الهابطة الدقيقة (Microburst)',
        ref: 'Annex 3 Ch. 7.4 & PANS-MET Ch. 6.7.2',
        detailsEn:
          'Maintain Doppler radar/lidar and LLWAS ground wind shear detection alerting pipelines with ≤ 1-minute refresh intervals. Calibrate alert thresholds at ≥ 15 kt (7.5 m/s) headwind/tailwind gain or loss and ≥ 30 kt (15 m/s) for microbursts (MBST), with automatic cancellation once shear subsides.',
        detailsAr:
          'تشغيل وصيانة أنظمة كشف قص الرياح (دوبلر/ليدار/LLWAS) بتحديث لا يقل عن مرة كل دقيقة، ومعايرة عتبة التنبيه عند ≥15 عقدة وعتبة الرياح الهابطة الدقيقة MBST عند ≥30 عقدة مع الإلغاء الآلي فور زوالها.',
      },
      {
        titleEn: '3. Satellite Remote Sensing for Duststorms, CB & Volcanic Ash',
        titleAr: '3. الاستشعار عن بُعد بالأقمار الاصطناعية للغبار والسحب الركامية والرماد البركاني',
        ref: 'PANS-MET Ch. 5.3, Ch. 8.1.1.2 j) & Appendix 9',
        detailsEn:
          'Process geostationary (EUMETSAT MSG/MTG) RGB Dust, Airmass, Convection, and Ash composites to detect desert duststorms/sandstorms (DS/SS) moving across eastern/southern Jordan and track regional volcanic ash plumes (supporting quantitative VA thresholds 0.2/2/5/10 mg/m³ applicable Nov 2026).',
        detailsAr:
          'معالجة صور الأقمار الاصطناعية (MSG/MTG) لمركّبات الغبار والكتل الهوائية والحمل الحراري والرماد البركاني لرصد العواصف الغبارية (DS/SS) شرق وجنوب الأردن وتتبع سحب الرماد البركاني.',
      },
      {
        titleEn: '4. AWOS, RVR (Koschmieder/Allard) & Ceilometer Calibration Audits',
        titleAr: '4. معايرة أنظمة AWOS وRVR (كوشميدر/ألارد) وأجهزة قياس السحب',
        ref: 'Annex 3 Ch. 4.6 & PANS-MET Attachments A & D',
        detailsEn:
          'Calibrate all aerodrome wind, visibility, transmissometer/forward-scatter RVR, ceilometer, temperature, and barometer sensors against PANS-MET Attachment A tolerances. Ensure RVR computation adheres strictly to Attachment D Koschmieder (5% contrast threshold) and Allard (runway edge light intensity & background luminance) laws, with automated sensor failure flagging (`///` / `////`) for AUTO reports.',
        detailsAr:
          'معايرة كافة حساسات الرياح والرؤية وRVR والسيلوميتر والحرارة والضغط وفق حدود المرفق A. التأكد من مطابقة حسابات RVR لقانوني كوشميدر وألارد في المرفق D مع التبليغ الآلي عن أعطال الحساسات (`///`) في التقارير الآلية.',
      },
    ],
    checklist: [
      { id: 'rrss-1', textEn: 'Verify Doppler weather radar live feed to OJAI/OJAC ATS consoles and Aviation Forecasting workstations.', textAr: 'التحقق من استمرارية بث رادار الطقس الدوبلر لحظياً إلى شاشات ATS ومتنبئي الطيران.', ref: 'Annex 3 Ch. 4.2 f)' },
      { id: 'rrss-2', textEn: 'Confirm automated wind shear / microburst alert update cycle ≤ 1 minute (15 kt / 30 kt thresholds).', textAr: 'التأكد من دورة تحديث تنبيهات قص الرياح الآلية (≤ دقيقة واحدة) ومعايرة العتبات 15/30 عقدة.', ref: 'PANS-MET Ch. 6.7.2' },
      { id: 'rrss-3', textEn: 'Audit AWOS/RVR/ceilometer calibration certificates against PANS-MET Attachment A & Attachment D.', textAr: 'تدقيق شهادات معايرة حساسات AWOS وRVR والسيلوميتر وفق المرفقين A وD.', ref: 'PANS-MET Att. A & D' },
      { id: 'rrss-4', textEn: 'Confirm satellite RGB Dust/Convection/Ash processing active for eastern/southern Jordan corridors.', textAr: 'التأكد من فعالية معالجة صور الأقمار الاصطناعية للغبار والعواصف الرعدية والرماد البركاني.', ref: 'PANS-MET Ch. 8.1.1.2' },
    ],
  },
];
