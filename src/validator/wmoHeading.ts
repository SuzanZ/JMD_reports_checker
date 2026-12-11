import type { ConcreteReportType, DecodedToken, ValidationIssue, WmoHeadingResult } from './types';

const WMO_TT_MAP: Record<string, { descEn: string; descAr: string; expectedTypes: ConcreteReportType[] }> = {
  SA: { descEn: 'METAR routine aviation report', descAr: 'تقرير طيران روتيني METAR', expectedTypes: ['METAR'] },
  SP: { descEn: 'SPECI special aviation report', descAr: 'تقرير طيران خاص SPECI', expectedTypes: ['SPECI'] },
  FT: { descEn: 'TAF long aerodrome forecast (12–30 h)', descAr: 'تنبؤ مطار طويل TAF (12–30 ساعة)', expectedTypes: ['TAF'] },
  FC: { descEn: 'TAF short aerodrome forecast (<12 h)', descAr: 'تنبؤ مطار قصير TAF (أقل من 12 ساعة)', expectedTypes: ['TAF'] },
  WS: { descEn: 'SIGMET (general phenomena)', descAr: 'سيجمت SIGMET (ظواهر عامة)', expectedTypes: ['SIGMET'] },
  WC: { descEn: 'SIGMET (tropical cyclone)', descAr: 'سيجمت SIGMET (إعصار مداري)', expectedTypes: ['SIGMET'] },
  WV: { descEn: 'SIGMET (volcanic ash)', descAr: 'سيجمت SIGMET (رماد بركاني)', expectedTypes: ['SIGMET'] },
  WA: { descEn: 'AIRMET information', descAr: 'معلومات أيرمت AIRMET', expectedTypes: ['AIRMET'] },
  FA: { descEn: 'Area forecast (GAMET)', descAr: 'تنبؤ منطقة (GAMET)', expectedTypes: ['GAMET'] },
  SM: { descEn: 'SYNOP main synoptic hours (00, 06, 12, 18 UTC)', descAr: 'تقرير سينوب SYNOP للساعات الرئيسية (00، 06، 12، 18 UTC)', expectedTypes: ['SYNOP'] },
  SI: { descEn: 'SYNOP intermediate synoptic hours (03, 09, 15, 21 UTC)', descAr: 'تقرير سينوب SYNOP للساعات الوسيطة (03، 09، 15، 21 UTC)', expectedTypes: ['SYNOP'] },
  SN: { descEn: 'SYNOP non-standard synoptic hours', descAr: 'تقرير سينوب SYNOP للساعات غير القياسية', expectedTypes: ['SYNOP'] },
  UA: { descEn: 'Special air-report (ARS)', descAr: 'تقرير جوي خاص (ARS)', expectedTypes: ['ARS'] },
  WO: { descEn: 'Aerodrome / Wind shear warning', descAr: 'تحذير مطار / قص رياح', expectedTypes: ['AD_WRNG', 'WS_WRNG'] },
  FV: { descEn: 'Volcanic Ash Advisory / VONA', descAr: 'نشرة استشارية للرماد البركاني / VONA', expectedTypes: ['VA_ADVISORY', 'VONA', 'VOLCANIC_ACTIVITY'] },
  FK: { descEn: 'Tropical Cyclone Advisory', descAr: 'نشرة استشارية للإعصار المداري', expectedTypes: ['TC_ADVISORY'] },
  FN: { descEn: 'Space Weather Advisory', descAr: 'نشرة استشارية لطقس الفضاء', expectedTypes: ['SWX_ADVISORY'] },
};

const WMO_LINE_REGEX = /^([A-Z]{2})([A-Z]{2})(\d{2})\s+([A-Z]{4})\s+(\d{6})(?:\s+(RR[A-Z]|CC[A-Z]|AA[A-Z]|P[A-Z]{2}))?$/;

export function extractAndValidateWmoHeading(
  rawText: string,
  detectedType?: ConcreteReportType
): {
  heading: WmoHeadingResult;
  bodyText: string;
  issues: ValidationIssue[];
  tokens: DecodedToken[];
} {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      heading: { present: false, valid: true },
      bodyText: rawText.trim(),
      issues: [],
      tokens: [],
    };
  }

  const firstLine = lines[0].toUpperCase();
  const secondLine = lines[1].toUpperCase();
  const match = firstLine.match(WMO_LINE_REGEX);

  const reportStartRegex = /^(METAR|SPECI|TAF|AAXX|ARS|MET REPORT|SPECIAL|VA ADVISORY|TC ADVISORY|SWX ADVISORY|VOLCANO OBSERVATORY|VOLCANIC ACTIVITY)\b|^[A-Z]{4}\s+(SIGMET|AIRMET|GAMET|AD\s+WRNG|WS\s+WRNG)\b/;
  const firstLineIsReport = reportStartRegex.test(firstLine);
  const secondLineIsReport = reportStartRegex.test(secondLine);

  // Treat line 1 as a WMO heading attempt if it matches WMO structure OR if line 2 starts a report while line 1 does not
  const looksLikeWmoAttempt =
    !firstLineIsReport &&
    (/^[A-Z0-9]{5,7}\s+[A-Z0-9]{3,5}\s+\d{4,6}/.test(firstLine) || secondLineIsReport);

  if (!match && !looksLikeWmoAttempt) {
    return {
      heading: { present: false, valid: true },
      bodyText: rawText.trim(),
      issues: [],
      tokens: [],
    };
  }

  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];
  const bodyText = lines.slice(1).join('\n');

  if (!match) {
    issues.push({
      id: 'WMO-001',
      severity: 'ERROR',
      code: 'WMO_HEADING_SYNTAX',
      ruleRef: 'PANS-MET Ch. 10.1.1.3 & WMO-No. 386',
      token: firstLine,
      messageEn: 'Malformed WMO abbreviated telecommunication heading. Expected format: TTAAii CCCC YYGGgg [BBB].',
      messageAr: 'ترويسة اتصالات WMO المختصرة غير صحيحة. الصيغة المطلوبة: TTAAii CCCC YYGGgg [BBB].',
      suggestionEn: 'Use 6-character T1T2A1A2ii (e.g., SAJD31), 4-letter ICAO location (e.g., OJAM), and 6-digit UTC time YYGGgg.',
      suggestionAr: 'استخدم معرفاً من 6 خانات (مثل SAJD31)، ومؤشر إيكاو من 4 أحرف (مثل OJAM)، ووقتاً عالمياً من 6 أرقام YYGGgg.',
    });
    tokens.push({
      raw: firstLine,
      category: 'HEADER',
      labelEn: 'WMO Heading (Invalid)',
      labelAr: 'ترويسة WMO (غير صالحة)',
      meaningEn: 'Does not match TTAAii CCCC YYGGgg [BBB]',
      meaningAr: 'لا يطابق الصيغة القياسية TTAAii CCCC YYGGgg [BBB]',
      status: 'ERROR',
    });
    return {
      heading: { present: true, raw: firstLine, valid: false },
      bodyText,
      issues,
      tokens,
    };
  }

  const [, tt, aa, ii, cccc, yygggg, bbb] = match;
  const day = parseInt(yygggg.slice(0, 2), 10);
  const hour = parseInt(yygggg.slice(2, 4), 10);
  const minute = parseInt(yygggg.slice(4, 6), 10);

  let valid = true;
  if (day < 1 || day > 31 || hour > 23 || minute > 59) {
    valid = false;
    issues.push({
      id: 'WMO-002',
      severity: 'ERROR',
      code: 'WMO_HEADING_TIME',
      ruleRef: 'PANS-MET Ch. 10.1.1.3 / WMO-No. 386',
      token: yygggg,
      messageEn: `Invalid WMO bulletin date-time group "${yygggg}" (DD must be 01–31, HH 00–23, MM 00–59).`,
      messageAr: `مجموعة التاريخ والوقت في ترويسة WMO "${yygggg}" غير صالحة (اليوم 01–31، الساعة 00–23، الدقيقة 00–59).`,
      suggestionEn: 'Correct YYGGgg to a valid UTC day, hour, and minute.',
      suggestionAr: 'صحّح YYGGgg إلى يوم وساعة ودقيقة صالحة بالتوقيت العالمي المنسق UTC.',
    });
  }

  const ttInfo = WMO_TT_MAP[tt];
  if (!ttInfo) {
    valid = false;
    issues.push({
      id: 'WMO-003',
      severity: 'ERROR',
      code: 'WMO_TT_UNKNOWN',
      ruleRef: 'WMO-No. 386 Attachment II-5',
      token: `${tt}${aa}${ii}`,
      messageEn: `Data designator "${tt}" is not a recognized ICAO/WMO aviation or synoptic GTS designator.`,
      messageAr: `معرف نوع البيانات "${tt}" ليس من معرفات GTS المعتمدة للطيران أو السينوب.`,
      suggestionEn: 'Use a valid TT designator (SA=METAR, SP=SPECI, FT/FC=TAF, WS/WC/WV=SIGMET, WA=AIRMET, FA=GAMET, SM/SI/SN=SYNOP, UA=ARS, WO=WRNG, FV/FK/FN=Advisory).',
      suggestionAr: 'استخدم معرف TT معتمداً (SA للميتار، SP للسبيسي، FT/FC للتاف، WS للسيجمت، SM/SI للسينوب).',
    });
  } else if (detectedType && !ttInfo.expectedTypes.includes(detectedType)) {
    valid = false;
    issues.push({
      id: 'WMO-004',
      severity: 'ERROR',
      code: 'WMO_TT_MISMATCH',
      ruleRef: 'PANS-MET Ch. 10.1.1.3 & WMO-No. 386',
      token: `${tt}${aa}${ii}`,
      messageEn: `WMO data designator "${tt}" (${ttInfo.descEn}) does not match report type ${detectedType}.`,
      messageAr: `معرف البيانات "${tt}" (${ttInfo.descAr}) لا يتطابق مع نوع التقرير ${detectedType}.`,
      suggestionEn: `Use the appropriate TT designator for ${detectedType} before global AFS/GTS dissemination.`,
      suggestionAr: `استخدم معرف TT المطابق لتقرير ${detectedType} قبل البث العالمي عبر AFS/GTS.`,
    });
  }

  const geoNoteEn = aa === 'JD' ? 'Jordan (JD)' : `Geographical area ${aa}`;
  const geoNoteAr = aa === 'JD' ? 'الأردن (JD)' : `المنطقة الجغرافية ${aa}`;

  tokens.push({
    raw: firstLine,
    category: 'HEADER',
    labelEn: 'WMO GTS Bulletin Heading',
    labelAr: 'ترويسة نشرة WMO GTS',
    meaningEn: `${ttInfo ? ttInfo.descEn : `Designator ${tt}`} | ${geoNoteEn} #${ii} | Origin ${cccc} | ${yygggg.slice(0, 2)}d ${yygggg.slice(2, 4)}:${yygggg.slice(4, 6)} UTC${bbb ? ` | Indicator ${bbb}` : ''}`,
    meaningAr: `${ttInfo ? ttInfo.descAr : `معرف ${tt}`} | ${geoNoteAr} #${ii} | المصدر ${cccc} | اليوم ${yygggg.slice(0, 2)} الساعة ${yygggg.slice(2, 4)}:${yygggg.slice(4, 6)} UTC${bbb ? ` | مؤشر ${bbb}` : ''}`,
    status: valid ? 'VALID' : 'ERROR',
  });

  return {
    heading: {
      present: true,
      raw: firstLine,
      dataDesignator: tt,
      geoDesignator: aa,
      bulletinNumber: ii,
      originatingStation: cccc,
      issueTime: yygggg,
      bbbIndicator: bbb,
      valid,
    },
    bodyText,
    issues,
    tokens,
  };
}
