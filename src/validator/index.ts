import { validateMetarOrSpeci } from './metarValidator';
import { validateSynop } from './synopValidator';
import { validateTaf } from './tafValidator';
import {
  validateGamet,
  validateLocalMetReport,
  validateSigmetOrAirmet,
  validateWarningOrAdvisory,
} from './advisoryWarningValidator';
import { extractAndValidateWmoHeading } from './wmoHeading';
import { applyTokenFix, enrichValidationIssues } from './correctionEngine';
import type {
  ConcreteReportType,
  DecodedToken,
  ReportType,
  SampleReport,
  SubReportValidationResult,
  ValidationIssue,
  ValidationResult,
} from './types';

export * from './types';
export { applyTokenFix };

function splitCollectiveBulletin(bodyText: string): string[] {
  const trimmed = bodyText.trim();
  if (!trimmed) return [];

  // Split by "=" report terminators while keeping "=" attached to each chunk that had it
  const rawParts: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    current += ch;
    if (ch === '=') {
      if (current.trim().length > 1) {
        rawParts.push(current.trim());
      }
      current = '';
    }
  }
  if (current.trim().length > 0) {
    rawParts.push(current.trim());
  }

  if (rawParts.length <= 1) {
    return rawParts;
  }

  // Handle shared collective prefixes on first report (e.g., "TAF\nOJAI ..." or "AAXX 10124\n40270 ...")
  const first = rawParts[0];
  let sharedPrefix = '';
  if (/^(METAR|SPECI|TAF)\s+(?:[A-Z]{4}\b)/.test(first)) {
    const m = first.match(/^(METAR|SPECI|TAF)\b/);
    if (m) sharedPrefix = m[1];
  } else if (/^AAXX\s+\d{5}\s+\d{5}\b/.test(first)) {
    const m = first.match(/^(AAXX\s+\d{5})\b/);
    if (m) sharedPrefix = m[1];
  }

  return rawParts.map((part, idx) => {
    if (idx === 0 || !sharedPrefix) return part;
    // If subsequent report omitted the shared prefix (e.g., starts directly with ICAO code or WMO station index), restore it
    if (
      (sharedPrefix === 'TAF' || sharedPrefix === 'METAR' || sharedPrefix === 'SPECI') &&
      /^[A-Z]{4}\s+\d{6}Z\b/.test(part)
    ) {
      return `${sharedPrefix} ${part}`;
    }
    if (sharedPrefix.startsWith('AAXX') && /^\d{5}\s+/.test(part)) {
      return `${sharedPrefix} ${part}`;
    }
    return part;
  });
}

function extractStationLabel(tokens: DecodedToken[], fallbackIndex: number): string {
  const stn = tokens.find((t) => t.category === 'STATION');
  return stn ? stn.raw : `Report #${fallbackIndex + 1}`;
}

function validateSingleBody(
  body: string,
  resolvedType: ConcreteReportType
): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  switch (resolvedType) {
    case 'METAR':
    case 'SPECI':
      return validateMetarOrSpeci(body, resolvedType);
    case 'TAF':
      return validateTaf(body);
    case 'SYNOP':
      return validateSynop(body);
    case 'SIGMET':
    case 'AIRMET':
      return validateSigmetOrAirmet(body, resolvedType);
    case 'GAMET':
      return validateGamet(body);
    case 'LOCAL_MET_REPORT':
      return validateLocalMetReport(body);
    default:
      return validateWarningOrAdvisory(body, resolvedType);
  }
}

export function detectReportType(rawText: string): ConcreteReportType | 'UNKNOWN' {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim().toUpperCase())
    .filter(Boolean);

  if (lines.length === 0) return 'UNKNOWN';

  // Skip WMO heading line if present (including corrupted first-line WMO heading before a valid report)
  let body = lines.join(' ');
  const reportStartRegex = /^(METAR|SPECI|TAF|AAXX|ARS|MET REPORT|SPECIAL|VA ADVISORY|TC ADVISORY|SWX ADVISORY|VOLCANO OBSERVATORY|VOLCANIC ACTIVITY)\b|^[A-Z]{4}\s+(SIGMET|AIRMET|GAMET|AD\s+WRNG|WS\s+WRNG)\b/;
  if (
    lines.length >= 2 &&
    (/^[A-Z]{4}\d{2}\s+[A-Z]{4}\s+\d{6}/.test(lines[0]) ||
      (!reportStartRegex.test(lines[0]) && reportStartRegex.test(lines[1])))
  ) {
    body = lines.slice(1).join(' ');
  }

  if (/^METAR\b/.test(body)) return 'METAR';
  if (/^SPECI\b/.test(body)) return 'SPECI';
  if (/^TAF\b/.test(body)) return 'TAF';
  if (/^AAXX\b/.test(body) || /^\d{5}\s+[0-4][1-7][0-9/][\d/]{2}\s+[0-9/][\d/]{4}\b/.test(body)) return 'SYNOP';
  if (/^[A-Z]{4}\s+SIGMET\b/.test(body)) return 'SIGMET';
  if (/^[A-Z]{4}\s+AIRMET\b/.test(body)) return 'AIRMET';
  if (/^[A-Z]{4}\s+GAMET\b/.test(body)) return 'GAMET';
  if (/^(MET REPORT|SPECIAL)\b/.test(body)) return 'LOCAL_MET_REPORT';
  if (/^[A-Z]{4}\s+AD\s+WRNG\b/.test(body)) return 'AD_WRNG';
  if (/^[A-Z]{4}\s+WS\s+WRNG\b/.test(body)) return 'WS_WRNG';
  if (/^ARS\b/.test(body)) return 'ARS';
  if (body.includes('VA ADVISORY')) return 'VA_ADVISORY';
  if (body.includes('TC ADVISORY')) return 'TC_ADVISORY';
  if (body.includes('SWX ADVISORY')) return 'SWX_ADVISORY';
  if (body.includes('VOLCANO OBSERVATORY NOTICE FOR AVIATION')) return 'VONA';
  if (body.includes('VOLCANIC ACTIVITY REPORT')) return 'VOLCANIC_ACTIVITY';

  return 'UNKNOWN';
}

export function validateReport(rawText: string, requestedType: ReportType = 'AUTO'): ValidationResult {
  const normalizedText = rawText.replace(/\r\n/g, '\n').trim().toUpperCase();
  const autoDetected = detectReportType(normalizedText);
  const resolvedType: ConcreteReportType | 'UNKNOWN' =
    requestedType === 'AUTO' ? autoDetected : requestedType;

  const wmoRes = extractAndValidateWmoHeading(
    normalizedText,
    resolvedType === 'UNKNOWN' ? undefined : resolvedType
  );

  const issues: ValidationIssue[] = [...wmoRes.issues];
  const tokens: DecodedToken[] = [...wmoRes.tokens];
  const reports: SubReportValidationResult[] = [];
  let isCollectiveBulletin = false;

  if (!wmoRes.bodyText) {
    issues.push({
      id: 'GEN-EMPTY',
      severity: 'ERROR',
      code: 'EMPTY_INPUT',
      ruleRef: 'ICAO Annex 3 / PANS-MET',
      messageEn: 'No meteorological report content provided for validation.',
      messageAr: 'لم يتم إدخال نص تقرير أرصاد للتحقق منه.',
      suggestionEn: 'Paste or type a coded meteorological report (e.g., METAR, TAF, SYNOP, SIGMET).',
      suggestionAr: 'الصق أو اكتب تقرير أرصاد مرمزاً (مثل METAR أو TAF أو SYNOP أو SIGMET).',
    });
  } else {
    const chunks = splitCollectiveBulletin(wmoRes.bodyText);
    isCollectiveBulletin = chunks.length > 1;

    if (isCollectiveBulletin) {
      chunks.forEach((chunk, index) => {
        const subType: ConcreteReportType | 'UNKNOWN' =
          requestedType === 'AUTO' ? detectReportType(chunk) : requestedType;
        if (subType === 'UNKNOWN') {
          const err: ValidationIssue = {
            id: `BULLETIN-UNK-${index}`,
            severity: 'ERROR',
            code: 'UNRECOGNIZED_REPORT_TYPE',
            ruleRef: 'ICAO PANS-MET (Doc 10157) / WMO-No. 306',
            token: chunk.slice(0, 24),
            messageEn: `Report #${index + 1} in collective bulletin could not be recognized.`,
            messageAr: `تعذر التعرف على نوع التقرير رقم ${index + 1} ضمن النشرة الجماعية.`,
            suggestionEn: 'Verify report header (e.g., TAF, METAR, SPECI, AAXX) and "=" separator.',
            suggestionAr: 'تحقق من ترويسة التقرير وعلامة الفصل "=".',
          };
          reports.push({
            index,
            station: `Report #${index + 1}`,
            detectedType: 'UNKNOWN',
            rawText: chunk,
            isValid: false,
            status: 'NON_COMPLIANT',
            errorCount: 1,
            warningCount: 0,
            infoCount: 0,
            issues: [err],
            tokens: [],
          });
          issues.push(err);
          return;
        }

        const subRes = validateSingleBody(chunk, subType);
        enrichValidationIssues(subRes.issues, subType, chunk);
        const station = extractStationLabel(subRes.tokens, index);
        const subErrors = subRes.issues.filter((i) => i.severity === 'ERROR').length;
        const subWarnings = subRes.issues.filter((i) => i.severity === 'WARNING').length;
        const subInfos = subRes.issues.filter((i) => i.severity === 'INFO').length;
        const subValid = subErrors === 0;
        const subStatus: SubReportValidationResult['status'] = !subValid
          ? 'NON_COMPLIANT'
          : subWarnings > 0
            ? 'COMPLIANT_WITH_WARNINGS'
            : 'COMPLIANT';

        const taggedIssues = subRes.issues.map((iss) => ({
          ...iss,
          id: `${station}-${iss.id}`,
          messageEn: `[${station}] ${iss.messageEn}`,
          messageAr: `[${station}] ${iss.messageAr}`,
        }));

        reports.push({
          index,
          station,
          detectedType: subType,
          rawText: chunk,
          isValid: subValid,
          status: subStatus,
          errorCount: subErrors,
          warningCount: subWarnings,
          infoCount: subInfos,
          issues: taggedIssues,
          tokens: subRes.tokens,
        });

        issues.push(...taggedIssues);
        tokens.push({
          raw: `${station} (${subType})`,
          category: 'SECTION',
          labelEn: `Bulletin Report #${index + 1}`,
          labelAr: `تقرير النشرة رقم ${index + 1}`,
          meaningEn: subValid
            ? `Station ${station}: Compliant`
            : `Station ${station}: ${subErrors} error(s) detected`,
          meaningAr: subValid
            ? `المحطة ${station}: مطابق للمعايير`
            : `المحطة ${station}: تم رصد ${subErrors} خطأ(أخطاء)`,
          status: subValid ? (subWarnings > 0 ? 'WARNING' : 'VALID') : 'ERROR',
        });
        tokens.push(...subRes.tokens);
      });
    } else if (resolvedType === 'UNKNOWN') {
      issues.push({
        id: 'GEN-UNKNOWN-TYPE',
        severity: 'ERROR',
        code: 'UNRECOGNIZED_REPORT_TYPE',
        ruleRef: 'ICAO PANS-MET (Doc 10157) / WMO-No. 306',
        messageEn: 'Could not automatically identify the report format. Verify the report header or select the report type manually.',
        messageAr: 'تعذر التعرف تلقائياً على نوع التقرير. تحقق من ترويسة التقرير أو اختر نوع التقرير يدوياً.',
        suggestionEn: 'Ensure the report begins with an ICAO/WMO code identifier (METAR, SPECI, TAF, AAXX, OJAC SIGMET, etc.).',
        suggestionAr: 'تأكد من أن التقرير يبدأ بمعرّف إيكاو/WMO القياسي (METAR، SPECI، TAF، AAXX، OJAC SIGMET، إلخ).',
      });
    } else {
      const bodyRes = validateSingleBody(wmoRes.bodyText, resolvedType);
      issues.push(...bodyRes.issues);
      tokens.push(...bodyRes.tokens);
    }
  }

  // Enrich all remaining issues (including WMO heading and single-report issues) with exact corrections & examples
  enrichValidationIssues(issues, resolvedType, wmoRes.bodyText);

  // Ensure every validation issue has a strictly unique ID even if identical invalid tokens repeat
  const seenIssueIds = new Map<string, number>();
  for (const issue of issues) {
    const count = seenIssueIds.get(issue.id) ?? 0;
    seenIssueIds.set(issue.id, count + 1);
    if (count > 0) {
      issue.id = `${issue.id}#${count + 1}`;
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'ERROR').length;
  const warningCount = issues.filter((i) => i.severity === 'WARNING').length;
  const infoCount = issues.filter((i) => i.severity === 'INFO').length;
  const isValid = errorCount === 0;
  const status = !isValid
    ? 'NON_COMPLIANT'
    : warningCount > 0
      ? 'COMPLIANT_WITH_WARNINGS'
      : 'COMPLIANT';

  const bulletinNoteEn = isCollectiveBulletin
    ? `Collective bulletin (${reports.length} station reports: ${reports.map((r) => r.station).join(', ')}). `
    : '';
  const bulletinNoteAr = isCollectiveBulletin
    ? `نشرة جماعية (${reports.length} تقارير محطات: ${reports.map((r) => r.station).join('، ')}). `
    : '';

  const summaryEn =
    status === 'COMPLIANT'
      ? `${bulletinNoteEn}Cleared for global AFS/GTS dissemination. All ${resolvedType} syntax and ICAO/WMO compliance checks passed.`
      : status === 'COMPLIANT_WITH_WARNINGS'
        ? `${bulletinNoteEn}${resolvedType} format passed with ${warningCount} operational warning(s). Review before dissemination.`
        : `${bulletinNoteEn}Dissemination HOLD: ${errorCount} critical compliance error(s) detected in ${resolvedType}. Correct before transmission.`;

  const summaryAr =
    status === 'COMPLIANT'
      ? `${bulletinNoteAr}جاهز للبث العالمي عبر شبكات AFS/GTS. اجتاز تقرير ${resolvedType} كافة فحوصات الصياغة ومعايير إيكاو/WMO.`
      : status === 'COMPLIANT_WITH_WARNINGS'
        ? `${bulletinNoteAr}اجتاز تقرير ${resolvedType} الفحص مع ${warningCount} تحذير(ات) تشغيلية. يرجى المراجعة قبل البث.`
        : `${bulletinNoteAr}إيقاف البث: تم رصد ${errorCount} خطأ(أخطاء) امتثال حرجة في ${resolvedType}. يجب التصحيح قبل الإرسال.`;

  return {
    detectedType: resolvedType,
    requestedType,
    isValid,
    status,
    errorCount,
    warningCount,
    infoCount,
    normalizedText,
    wmoHeading: wmoRes.heading,
    issues,
    tokens,
    isCollectiveBulletin,
    reports,
    summaryEn,
    summaryAr,
  };
}

export const JMD_SAMPLE_REPORTS: SampleReport[] = [
  {
    id: 'metar-ojai-valid',
    reportType: 'METAR',
    titleEn: 'OJAI Routine METAR (Compliant)',
    titleAr: 'تقرير METAR روتيني — مطار الملكة علياء (مطابق)',
    station: 'OJAI',
    expectedValid: true,
    descriptionEn: 'Queen Alia Intl METAR with WMO GTS heading, wind variation, FEW/SCT clouds, and NOSIG trend.',
    descriptionAr: 'تقرير METAR لمطار الملكة علياء الدولي مع ترويسة WMO وتغير الرياح والسحب واتجاه NOSIG.',
    text: `SAJD31 OJAM 110600\nMETAR OJAI 110600Z 27012KT 240V310 9999 FEW030 SCT080 21/09 Q1016 NOSIG=`,
  },
  {
    id: 'speci-ojai-dust-valid',
    reportType: 'SPECI',
    titleEn: 'OJAI Duststorm SPECI + RVR (Compliant)',
    titleAr: 'تقرير SPECI عاصفة غبارية مع RVR — الملكة علياء (مطابق)',
    station: 'OJAI',
    expectedValid: true,
    descriptionEn: 'Special report triggered by heavy duststorm reducing visibility to 600 m with RVR and TEMPO trend.',
    descriptionAr: 'تقرير خاص لعاصفة غبارية كثيفة خفضت الرؤية إلى 600 م مع مدى الرؤية على المدرج واتجاه TEMPO.',
    text: `SPJD31 OJAM 111120\nSPECI OJAI 111120Z 25024G38KT 0600 R26L/0750D +DS VV003 28/04 Q1006 TEMPO FM1200 1500 BLDU=`,
  },
  {
    id: 'metar-ojam-flawed',
    reportType: 'METAR',
    titleEn: 'OJAM METAR with Syntax & Physics Errors (Test)',
    titleAr: 'تقرير METAR — ماركا يحتوي أخطاء صياغة وفيزياء (اختبار)',
    station: 'OJAM',
    expectedValid: false,
    descriptionEn: 'Contains 4 intentional errors: non-step visibility (9500), FG with vis > 1000m, Td > T (22/25), and forbidden PROB30 in Trend.',
    descriptionAr: 'يحتوي 4 أخطاء مقصودة: خطوة رؤية غير قياسية (9500)، ضباب مع رؤية > 1000 م، نقطة ندى أعلى من الحرارة، وPROB30 ممنوعة في الاتجاه.',
    text: `METAR OJAM 110700Z 28010KT 9500 FG FEW020 22/25 Q1014 PROB30 TEMPO 3000 BR=`,
  },
  {
    id: 'taf-ojai-valid',
    reportType: 'TAF',
    titleEn: 'OJAI 30-Hour TAF (Compliant)',
    titleAr: 'تنبؤ مطار TAF لمدة 30 ساعة — الملكة علياء (مطابق)',
    station: 'OJAI',
    expectedValid: true,
    descriptionEn: '30-hour international TAF for Queen Alia Intl including TX/TN, BECMG, TEMPO, and PROB30 TEMPO.',
    descriptionAr: 'تنبؤ مطار دولي لمدة 30 ساعة لمطار الملكة علياء يتضمن العظمى والصغرى وBECMG وTEMPO وPROB30.',
    text: `FTJD31 OJAM 110500\nTAF OJAI 110500Z 1106/1212 27012KT 9999 SCT030 TX26/1112Z TN11/1203Z BECMG 1114/1116 30018G28KT 4000 BLDU TEMPO 1116/1120 1500 DS BKN025CB PROB30 TEMPO 1201/1205 0800 FG=`,
  },
  {
    id: 'taf-ojaq-flawed',
    reportType: 'TAF',
    titleEn: 'OJAQ TAF with BECMG > 4h & PROB50 Errors (Test)',
    titleAr: 'تنبؤ TAF — العقبة بأخطاء BECMG وPROB50 (اختبار)',
    station: 'OJAQ',
    expectedValid: false,
    descriptionEn: 'Demonstrates 3 critical TAF violations: BECMG exceeding 4 hours (6h), invalid PROB50, and PROB combined with BECMG.',
    descriptionAr: 'يعرض 3 مخالفات حرجة في TAF: مدة BECMG تتجاوز 4 ساعات، PROB50 غير مسموحة، ودمج PROB مع BECMG.',
    text: `TAF OJAQ 110500Z 1106/1206 02015KT CAVOK BECMG 1108/1114 03022KT PROB50 BECMG 1118/1120 3000 SA=`,
  },
  {
    id: 'synop-40270-valid',
    reportType: 'SYNOP',
    titleEn: 'WMO 40270 Amman SYNOP FM 12 (Compliant)',
    titleAr: 'تقرير SYNOP محطة عمّان 40270 وفق FM 12 (مطابق)',
    station: '40270',
    expectedValid: true,
    descriptionEn: 'Main synoptic 06 UTC FM 12 report from Amman Airport (40270) with Section 1 and Section 3.',
    descriptionAr: 'تقرير سينوب رئيسي للساعة 06 UTC من محطة مطار عمّان (40270) مع القسمين الأول والثالث.',
    text: `SMJD01 OJAM 110600\nAAXX 11064 40270 32670 32712 10214 20086 39268 40162 52014 82100 333 20112 58012=`,
  },
  {
    id: 'synop-40272-flawed',
    reportType: 'SYNOP',
    titleEn: 'WMO 40272 SYNOP with Group Order & iR Error (Test)',
    titleAr: 'تقرير SYNOP 40272 بأخطاء ترتيب المجموعات وiR (اختبار)',
    station: '40272',
    expectedValid: false,
    descriptionEn: 'Demonstrates out-of-order Section 1 groups, iR=1 missing group 6, and Td > T.',
    descriptionAr: 'يعرض أخطاء عدم ترتيب مجموعات القسم الأول وفقدان المجموعة 6 مع iR=1 وتجاوز نقطة الندى للحرارة.',
    text: `AAXX 11124 40272 12670 22810 10180 20210 40150 39240=`,
  },
  {
    id: 'sigmet-ojac-valid',
    reportType: 'SIGMET',
    titleEn: 'OJAC Amman FIR SIGMET (Compliant)',
    titleAr: 'رسالة SIGMET إقليم عمّان OJAC (مطابق)',
    station: 'OJAC',
    expectedValid: true,
    descriptionEn: '4-hour SIGMET for embedded thunderstorms over Amman FIR issued by OJAI MWO.',
    descriptionAr: 'رسالة SIGMET لمدة 4 ساعات لعواصف رعدية مدمجة فوق إقليم عمّان صادرة عن مكتب المراقبة OJAI.',
    text: `WSJD31 OJAI 110600\nOJAC SIGMET 1 VALID 110600/111000 OJAI-\nOJAC AMMAN FIR EMBD TS OBS AT 0555Z WI N3100 E03530 - N3230 E03530 - N3230 E03730 - N3100 E03730 - N3100 E03530 TOP FL380 MOV NE 15KT INTSF=`,
  },
  {
    id: 'airmet-ojac-valid',
    reportType: 'AIRMET',
    titleEn: 'OJAC Amman FIR AIRMET (Compliant)',
    titleAr: 'رسالة AIRMET إقليم عمّان OJAC (مطابق)',
    station: 'OJAC',
    expectedValid: true,
    descriptionEn: 'Low-level AIRMET for surface wind > 30 kt across southern Amman FIR.',
    descriptionAr: 'رسالة AIRMET على المستويات المنخفضة لرياح سطحية تتجاوز 30 عقدة جنوب إقليم عمّان.',
    text: `WAJD31 OJAI 110800\nOJAC AIRMET 1 VALID 110800/111200 OJAI-\nOJAC AMMAN FIR SFC WIND 260/35KT OBS AT 0750Z S OF N3100 MOV E 10KT NC=`,
  },
  {
    id: 'gamet-ojac-valid',
    reportType: 'GAMET',
    titleEn: 'OJAC Amman FIR GAMET (Compliant)',
    titleAr: 'تنبؤ المنطقة GAMET إقليم عمّان OJAC (مطابق)',
    station: 'OJAC',
    expectedValid: true,
    descriptionEn: '6-hour low-level area forecast (SECN I & SECN II) below FL100 for Amman FIR.',
    descriptionAr: 'تنبؤ منطقة منخفض الارتفاع لمدة 6 ساعات (القسمان الأول والثاني) دون FL100 لإقليم عمّان.',
    text: `FAJD31 OJAI 110500\nOJAC GAMET VALID 110600/111200 OJAI-\nOJAC AMMAN FIR BLW FL100\nSECN I\nSFC VIS: 06/10 3000M BLDU S OF N3030\nMOD TURB: 08/12 FL050/100 OVER MOUNTAINS\nSECN II\nPSYS: 06 L 1008HPA N3200 E03800 MOV E 15KT\nWIND/T: 2000FT 270/18KT PS18 5000FT 280/25KT PS11 10000FT 290/35KT PS02\nCLD: SCT CU 3000/8000FT AMSL\nFZLVL: 11000FT AMSL\nMNM QNH: 1008HPA\nVA: NIL=`,
  },
  {
    id: 'local-ojai-valid',
    reportType: 'LOCAL_MET_REPORT',
    titleEn: 'OJAI Local Routine MET REPORT (Compliant)',
    titleAr: 'تقرير محلي روتيني MET REPORT — الملكة علياء (مطابق)',
    station: 'OJAI',
    expectedValid: true,
    descriptionEn: 'Abbreviated plain-language local report disseminated to OJAI ATC Tower and Approach.',
    descriptionAr: 'تقرير محلي باللغة المختصرة يُبث لبرج المراقبة والاقتراب في مطار الملكة علياء.',
    text: `MET REPORT OJAI 110600Z WIND RWY 26L 270/12KT VIS 10KM CLD FEW 3000FT T21 DP09 QNH 1016HPA NOSIG`,
  },
  {
    id: 'adwrng-ojai-valid',
    reportType: 'AD_WRNG',
    titleEn: 'OJAI Aerodrome Warning (Compliant)',
    titleAr: 'تحذير مطار AD WRNG — الملكة علياء (مطابق)',
    station: 'OJAI',
    expectedValid: true,
    descriptionEn: 'Aerodrome warning for gale-force surface winds and blowing dust at Queen Alia Intl.',
    descriptionAr: 'تحذير مطار لرياح سطحية قوية وغبار مثار في مطار الملكة علياء الدولي.',
    text: `OJAI AD WRNG 1 VALID 111000/111600 SFC WSPD 25KT MAX 40 FROM 260 FCST NC`,
  },
  {
    id: 'wswrng-ojai-valid',
    reportType: 'WS_WRNG',
    titleEn: 'OJAI Wind Shear Warning (Compliant)',
    titleAr: 'تحذير قص الرياح WS WRNG — الملكة علياء (مطابق)',
    station: 'OJAI',
    expectedValid: true,
    descriptionEn: 'Wind shear warning based on B738 pilot report during final approach RWY 26L.',
    descriptionAr: 'تحذير قص رياح استناداً إلى تقرير طيار أثناء الاقتراب النهائي للمدرج 26L.',
    text: `OJAI WS WRNG 1 110615 VALID TL 110715 WS APCH RWY26L REPORTED AT 0612 B738 25KT ASPEEDL 2NM FNA RWY26L`,
  },
  {
    id: 'ars-rja-valid',
    reportType: 'ARS',
    titleEn: 'Special Air-Report ARS (Compliant)',
    titleAr: 'تقرير جوي خاص ARS (مطابق)',
    station: 'OJAC',
    expectedValid: true,
    descriptionEn: 'Special air-report of severe turbulence at FL320 over Jordan airspace.',
    descriptionAr: 'تقرير طائرة جوي خاص لاضطراب جوي شديد على المستوى FL320 فوق الأجواء الأردنية.',
    text: `ARS RJA102 N3145E03559 FL320 OBS AT 0620Z TURB SEV`,
  },
  {
    id: 'swx-valid',
    reportType: 'SWX_ADVISORY',
    titleEn: 'Space Weather Advisory (Compliant)',
    titleAr: 'نشرة استشارية لطقس الفضاء SWX (مطابق)',
    station: 'SWXC',
    expectedValid: true,
    descriptionEn: 'ICAO Table A7-4 Space Weather Advisory for moderate HF COM degradation.',
    descriptionAr: 'نشرة استشارية لطقس الفضاء وفق جدول A7-4 لتأثير متوسط على اتصالات HF.',
    text: `SWX ADVISORY\nDTG: 20251127/0600Z\nSWXC: PECASUS\nADVISORY NR: 2025/14\nSWX EFFECT: HF COM MOD\nOBS SWX: 27/0550Z DAYLIGHT SIDE\nFCST SWX +6 HR: 27/1200Z NO SWX EXP\nRMK: SOLAR FLARE EVENT IMPACTING HF PROPAGATION\nNXT ADVISORY: NO FURTHER ADVISORIES=`,
  },
];
