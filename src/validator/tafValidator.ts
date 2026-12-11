import type { DecodedToken, ValidationIssue } from './types';
import {
  diagnoseMalformedToken,
  isMalformedCloudAttempt,
} from './correctionEngine';
import {
  describeWeatherAr,
  describeWeatherEn,
  isValidVisibilityMeters,
  validateCloudGroup,
  validateWeatherToken,
  validateWindGroup,
} from './metarValidator';

function parsePeriodHours(period: string): { valid: boolean; startDay: number; startHour: number; endDay: number; endHour: number; durationHours: number } {
  const m = period.match(/^(\d{2})(\d{2})\/(\d{2})(\d{2})$/);
  if (!m) return { valid: false, startDay: 0, startHour: 0, endDay: 0, endHour: 0, durationHours: -1 };
  const sd = parseInt(m[1], 10);
  const sh = parseInt(m[2], 10);
  const ed = parseInt(m[3], 10);
  const eh = parseInt(m[4], 10);
  if (sd < 1 || sd > 31 || ed < 1 || ed > 31 || sh > 23 || eh > 24) {
    return { valid: false, startDay: sd, startHour: sh, endDay: ed, endHour: eh, durationHours: -1 };
  }
  let dayDiff = ed - sd;
  if (dayDiff < -20) {
    // Month rollover (e.g., 31 -> 01 or 30 -> 01 or 28 -> 01)
    dayDiff = 1;
  } else if (dayDiff < 0) {
    return { valid: false, startDay: sd, startHour: sh, endDay: ed, endHour: eh, durationHours: -1 };
  }
  const durationHours = dayDiff * 24 + (eh - sh);
  if (durationHours <= 0) {
    return { valid: false, startDay: sd, startHour: sh, endDay: ed, endHour: eh, durationHours };
  }
  return { valid: true, startDay: sd, startHour: sh, endDay: ed, endHour: eh, durationHours };
}

function isSubPeriodWithin(
  sub: { startDay: number; startHour: number; endDay: number; endHour: number },
  parent: { startDay: number; startHour: number; endDay: number; endHour: number; durationHours: number }
): boolean {
  const toOffset = (d: number, h: number) => {
    let dd = d - parent.startDay;
    if (dd < -20) dd = 1;
    return dd * 24 + (h - parent.startHour);
  };
  const s = toOffset(sub.startDay, sub.startHour);
  const e = toOffset(sub.endDay, sub.endHour);
  return s >= 0 && e <= parent.durationHours && e > s;
}

export function validateTaf(bodyText: string): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];

  const cleaned = bodyText.replace(/\s+/g, ' ').trim();
  const hasTerminator = cleaned.endsWith('=');
  const rawTokens = cleaned.replace(/=+$/, '').trim().split(/\s+/).filter(Boolean);

  if (rawTokens.length === 0) {
    issues.push({
      id: 'TAF-EMPTY',
      severity: 'ERROR',
      code: 'EMPTY_TAF',
      ruleRef: 'PANS-MET Table A4-1',
      messageEn: 'TAF report body is empty.',
      messageAr: 'نص تقرير TAF فارغ.',
      suggestionEn: 'Enter a complete TAF message.',
      suggestionAr: 'أدخل رسالة TAF مكتملة.',
    });
    return { issues, tokens };
  }

  let idx = 0;
  let isAmd = false;

  // 1. TAF [AMD | COR]
  if (rawTokens[idx] === 'TAF') {
    tokens.push({
      raw: 'TAF',
      category: 'HEADER',
      labelEn: 'Forecast Type',
      labelAr: 'نوع التنبؤ',
      meaningEn: 'Aerodrome Forecast (TAF)',
      meaningAr: 'تنبؤ المطار (TAF)',
      status: 'VALID',
    });
    idx++;
    if (rawTokens[idx] === 'AMD' || rawTokens[idx] === 'COR') {
      isAmd = rawTokens[idx] === 'AMD';
      tokens.push({
        raw: rawTokens[idx],
        category: 'HEADER',
        labelEn: rawTokens[idx] === 'AMD' ? 'Amended TAF' : 'Corrected TAF',
        labelAr: rawTokens[idx] === 'AMD' ? 'تنبؤ معدّل (AMD)' : 'تنبؤ مصحح (COR)',
        meaningEn: rawTokens[idx] === 'AMD' ? 'Amended aerodrome forecast' : 'Corrected aerodrome forecast',
        meaningAr: rawTokens[idx] === 'AMD' ? 'تنبؤ مطار معدّل' : 'تنبؤ مطار مصحح',
        status: 'VALID',
      });
      idx++;
    }
  } else {
    issues.push({
      id: 'TAF-HEAD',
      severity: 'ERROR',
      code: 'MISSING_TAF_HEADER',
      ruleRef: 'PANS-MET Table A4-1',
      token: rawTokens[idx],
      messageEn: 'Aerodrome forecast must start with "TAF", "TAF AMD", or "TAF COR".',
      messageAr: 'يجب أن يبدأ تنبؤ المطار بـ "TAF" أو "TAF AMD" أو "TAF COR".',
      suggestionEn: 'Begin the message with TAF.',
      suggestionAr: 'ابدأ الرسالة بكلمة TAF.',
    });
  }

  // 2. ICAO Location Indicator
  const station = rawTokens[idx];
  if (!station || !/^[A-Z]{4}$/.test(station)) {
    issues.push({
      id: 'TAF-STATION',
      severity: 'ERROR',
      code: 'INVALID_ICAO_LOCATION',
      ruleRef: 'PANS-MET Table A4-1',
      token: station,
      messageEn: `Invalid or missing 4-letter ICAO aerodrome indicator ("${station || ''}").`,
      messageAr: `مؤشر المطار من 4 أحرف مفقود أو غير صالح ("${station || ''}").`,
      suggestionEn: 'Provide valid 4-letter ICAO code (e.g., OJAI, OJAM, OJAQ).',
      suggestionAr: 'أدخل رمز إيكاو صالحاً من 4 أحرف (مثل OJAI أو OJAM أو OJAQ).',
    });
  } else {
    tokens.push({
      raw: station,
      category: 'STATION',
      labelEn: 'ICAO Aerodrome',
      labelAr: 'مؤشر المطار (إيكاو)',
      meaningEn: `Aerodrome ${station}`,
      meaningAr: `المطار ${station}`,
      status: 'VALID',
    });
    idx++;
  }

  // 3. Time of Origin DDHHMMZ
  const issueTok = rawTokens[idx];
  if (!issueTok || !/^\d{6}Z$/.test(issueTok)) {
    issues.push({
      id: 'TAF-ORIGIN',
      severity: 'ERROR',
      code: 'INVALID_ORIGIN_TIME',
      ruleRef: 'PANS-MET Table A4-1',
      token: issueTok,
      messageEn: `Invalid or missing TAF origin date-time group ("${issueTok || ''}"). Expected DDHHMMZ.`,
      messageAr: `وقت إصدار التنبؤ TAF مفقود أو غير صالح ("${issueTok || ''}"). الصيغة المطلوبة DDHHMMZ.`,
      suggestionEn: 'Use 6 digits + Z (e.g., 110500Z).',
      suggestionAr: 'استخدم 6 أرقام متبوعة بـ Z (مثل 110500Z).',
    });
  } else {
    const dd = parseInt(issueTok.slice(0, 2), 10);
    const hh = parseInt(issueTok.slice(2, 4), 10);
    const mm = parseInt(issueTok.slice(4, 6), 10);
    const ok = dd >= 1 && dd <= 31 && hh <= 23 && mm <= 59;
    if (!ok) {
      issues.push({
        id: 'TAF-ORIGIN-VAL',
        severity: 'ERROR',
        code: 'ORIGIN_TIME_OUT_OF_RANGE',
        ruleRef: 'PANS-MET Table A4-1',
        token: issueTok,
        messageEn: `TAF issue time "${issueTok}" has invalid calendar/clock values.`,
        messageAr: `وقت إصدار TAF "${issueTok}" يحتوي على قيم تاريخ/ساعة غير صالحة.`,
        suggestionEn: 'Ensure DD=01–31, HH=00–23, MM=00–59.',
        suggestionAr: 'تأكد من صحة اليوم والساعة والدقيقة.',
      });
    }
    tokens.push({
      raw: issueTok,
      category: 'TIME',
      labelEn: 'Origin Time (UTC)',
      labelAr: 'وقت الإصدار (UTC)',
      meaningEn: `Issued day ${issueTok.slice(0, 2)} at ${issueTok.slice(2, 4)}:${issueTok.slice(4, 6)} UTC`,
      meaningAr: `صادر اليوم ${issueTok.slice(0, 2)} الساعة ${issueTok.slice(2, 4)}:${issueTok.slice(4, 6)} UTC`,
      status: ok ? 'VALID' : 'ERROR',
    });
    idx++;
  }

  // Optional NIL immediately after origin time
  if (rawTokens[idx] === 'NIL') {
    tokens.push({ raw: 'NIL', category: 'HEADER', labelEn: 'Missing Forecast', labelAr: 'تنبؤ مفقود (NIL)', meaningEn: 'Missing TAF (NIL)', meaningAr: 'تنبؤ مطار مفقود (NIL)', status: 'VALID' });
    idx++;
    if (idx < rawTokens.length) {
      issues.push({
        id: 'TAF-NIL-EXTRA',
        severity: 'ERROR',
        code: 'TOKENS_AFTER_NIL',
        ruleRef: 'PANS-MET Table A4-1',
        token: rawTokens.slice(idx).join(' '),
        messageEn: 'No forecast groups may follow NIL.',
        messageAr: 'لا يجوز إدراج أي مجموعات بعد NIL.',
        suggestionEn: 'Remove trailing tokens after NIL.',
        suggestionAr: 'احذف جميع الرموز بعد NIL.',
      });
    }
    if (hasTerminator) {
      tokens.push({ raw: '=', category: 'TERMINATOR', labelEn: 'End Sign', labelAr: 'نهاية التقرير', meaningEn: 'End of TAF', meaningAr: 'نهاية التنبؤ', status: 'VALID' });
    }
    return { issues, tokens };
  }

  // 4. Period of Validity DDHH/DDHH
  const validTok = rawTokens[idx];
  let parentPeriod: ReturnType<typeof parsePeriodHours> | null = null;
  if (!validTok || !/^\d{4}\/\d{4}$/.test(validTok)) {
    issues.push({
      id: 'TAF-VALID',
      severity: 'ERROR',
      code: 'INVALID_VALIDITY_PERIOD',
      ruleRef: 'PANS-MET Table A4-1 & Annex 3 Ch. 6.2.1.6',
      token: validTok,
      messageEn: `Missing or malformed validity period ("${validTok || ''}"). Expected DDHH/DDHH.`,
      messageAr: `فترة صلاحية TAF مفقودة أو غير صالحة ("${validTok || ''}"). الصيغة المطلوبة DDHH/DDHH.`,
      suggestionEn: 'Format as DDHH/DDHH covering 6 to 30 hours (e.g., 1106/1212).',
      suggestionAr: 'استخدم الصيغة DDHH/DDHH لمدة 6 إلى 30 ساعة (مثل 1106/1212).',
    });
  } else {
    parentPeriod = parsePeriodHours(validTok);
    let valOk = parentPeriod.valid;
    if (!parentPeriod.valid) {
      issues.push({
        id: 'TAF-VALID-PARSE',
        severity: 'ERROR',
        code: 'VALIDITY_OUT_OF_RANGE',
        ruleRef: 'PANS-MET Table A4-1',
        token: validTok,
        messageEn: `TAF validity period "${validTok}" has invalid day/hour values or end precedes start.`,
        messageAr: `فترة صلاحية TAF "${validTok}" تحتوي على قيم غير صالحة أو أن النهاية تسبق البداية.`,
        suggestionEn: 'Verify DD (01–31) and HH (start 00–23, end 00–24).',
        suggestionAr: 'تحقق من اليوم (01–31) والساعة (البداية 00–23، النهاية 00–24).',
      });
    } else if (parentPeriod.durationHours < 6 || parentPeriod.durationHours > 30) {
      valOk = false;
      issues.push({
        id: 'TAF-VALID-DUR',
        severity: 'ERROR',
        code: 'TAF_DURATION_LIMIT',
        ruleRef: 'Annex 3 Ch. 6.2.1.6 & PANS-MET Ch. 4.1.1',
        token: validTok,
        messageEn: `TAF validity duration is ${parentPeriod.durationHours} hours. ICAO mandates TAF validity between 6 and 30 hours.`,
        messageAr: `مدة صلاحية TAF هي ${parentPeriod.durationHours} ساعة. يشترط إيكاو أن تكون مدة صلاحية TAF بين 6 و30 ساعة.`,
        suggestionEn: 'Adjust DDHH/DDHH to a standard regional duration (e.g., 9h, 24h, or 30h).',
        suggestionAr: 'اضبط DDHH/DDHH لمدة إقليمية قياسية (مثل 9 أو 24 أو 30 ساعة).',
      });
    }
    tokens.push({
      raw: validTok,
      category: 'TIME',
      labelEn: 'Validity Period',
      labelAr: 'فترة الصلاحية',
      meaningEn: parentPeriod.valid
        ? `Valid day ${validTok.slice(0, 2)} ${validTok.slice(2, 4)}:00Z to day ${validTok.slice(5, 7)} ${validTok.slice(7, 9)}:00Z (${parentPeriod.durationHours}h)`
        : 'Invalid validity period',
      meaningAr: parentPeriod.valid
        ? `صالح من اليوم ${validTok.slice(0, 2)} الساعة ${validTok.slice(2, 4)}:00Z حتى اليوم ${validTok.slice(5, 7)} الساعة ${validTok.slice(7, 9)}:00Z (${parentPeriod.durationHours} ساعة)`
        : 'فترة صلاحية غير صالحة',
      status: valOk ? 'VALID' : 'ERROR',
    });
    idx++;
  }

  // Optional CNL (Cancellation of TAF)
  if (rawTokens[idx] === 'CNL') {
    if (!isAmd) {
      issues.push({
        id: 'TAF-CNL-AMD',
        severity: 'ERROR',
        code: 'CNL_REQUIRES_TAF_AMD',
        ruleRef: 'PANS-MET Table A4-1 Note 3 & Ch. 4.1.5',
        token: 'CNL',
        messageEn: 'TAF cancellation ("CNL") must be issued with "TAF AMD" header.',
        messageAr: 'إلغاء تنبؤ المطار ("CNL") يجب أن يصدر بترويسة "TAF AMD".',
        suggestionEn: 'Change header from "TAF" to "TAF AMD".',
        suggestionAr: 'غيّر الترويسة من "TAF" إلى "TAF AMD".',
      });
    }
    tokens.push({
      raw: 'CNL',
      category: 'HEADER',
      labelEn: 'Cancellation',
      labelAr: 'إلغاء التنبؤ (CNL)',
      meaningEn: 'Cancels previously issued TAF for this validity period',
      meaningAr: 'يلغي تنبؤ TAF الصادر سابقاً لنفس فترة الصلاحية',
      status: isAmd ? 'VALID' : 'ERROR',
    });
    idx++;
    if (idx < rawTokens.length) {
      issues.push({
        id: 'TAF-CNL-EXTRA',
        severity: 'ERROR',
        code: 'TOKENS_AFTER_CNL',
        ruleRef: 'PANS-MET Table A4-1',
        token: rawTokens.slice(idx).join(' '),
        messageEn: 'No forecast groups may follow CNL.',
        messageAr: 'لا يجوز إدراج أي مجموعات بعد CNL.',
        suggestionEn: 'Remove all tokens after CNL.',
        suggestionAr: 'احذف جميع الرموز بعد CNL.',
      });
    }
    if (hasTerminator) {
      tokens.push({ raw: '=', category: 'TERMINATOR', labelEn: 'End Sign', labelAr: 'نهاية التقرير', meaningEn: 'End of TAF', meaningAr: 'نهاية التنبؤ', status: 'VALID' });
    }
    return { issues, tokens };
  }

  // Helper: check whether a single point timestamp (dd, hh, mm) falls within parentPeriod [0, durationHours]
  const isPointWithinParent = (dd: number, hh: number, mm = 0, allowEndBoundary = true): boolean => {
    if (!parentPeriod || !parentPeriod.valid) return true;
    let dayDiff = dd - parentPeriod.startDay;
    if (dayDiff < -20) dayDiff = 1;
    if (dayDiff < 0) return false;
    const offsetMins = dayDiff * 1440 + (hh - parentPeriod.startHour) * 60 + mm;
    const maxMins = parentPeriod.durationHours * 60;
    return allowEndBoundary ? offsetMins >= 0 && offsetMins <= maxMins : offsetMins >= 0 && offsetMins < maxMins;
  };

  // 5. Parse Base Group + Change Groups
  type GroupContext = 'BASE' | 'FM' | 'BECMG' | 'TEMPO' | 'PROB';
  const groupCtx: { kind: GroupContext } = { kind: 'BASE' };
  let activeGroupHeader = 'BASE';
  let baseHasWind = false;
  let baseHasVisOrCavok = false;
  let baseHasCloudOrCavok = false;
  let fmHasWind = true;
  let fmHasVisOrCavok = true;
  let fmHasCloudOrCavok = true;
  let activeFmToken = '';
  let changeGroupCount = 0;

  // Per-group state for cross-field & ordering checks
  let grpElementCount = 0;
  let grpHasWind = false;
  let grpHasVis = false;
  let grpVisM: number | undefined;
  let grpHasCavok = false;
  let grpWxCount = 0;
  let grpHasNsc = false;
  let grpHasVv = false;
  let grpHasRegularCloud = false;
  let grpLastCloudHeight = -1;
  // Stage ordering inside a group: 0=init, 1=wind, 2=vis/cavok, 3=wx/nsw, 4=cloud/vv/nsc, 5=tx/tn
  let grpStage = 0;

  let txCount = 0;
  let tnCount = 0;
  let maxTx: number | undefined;
  let minTn: number | undefined;

  const resetGroupState = (nextGroup: GroupContext, headerLabel: string) => {
    groupCtx.kind = nextGroup;
    activeGroupHeader = headerLabel;
    grpElementCount = 0;
    grpHasWind = false;
    grpHasVis = false;
    grpVisM = undefined;
    grpHasCavok = false;
    grpWxCount = 0;
    grpHasNsc = false;
    grpHasVv = false;
    grpHasRegularCloud = false;
    grpLastCloudHeight = -1;
    grpStage = 0;
  };

  const finalizeActiveGroup = () => {
    if (groupCtx.kind === 'FM') {
      if (!fmHasWind || !fmHasVisOrCavok || !fmHasCloudOrCavok) {
        issues.push({
          id: `TAF-FM-INCOMPLETE-${activeFmToken}`,
          severity: 'ERROR',
          code: 'FM_GROUP_INCOMPLETE',
          ruleRef: 'PANS-MET Ch. 4.1.4.2 & Table A4-1',
          token: activeFmToken,
          messageEn: `Self-contained group "${activeFmToken}" must specify wind, visibility (or CAVOK), and cloud/NSC (or CAVOK).`,
          messageAr: `المجموعة المستقلة "${activeFmToken}" يجب أن تتضمن الرياح والمدى الأفقي للرؤية (أو CAVOK) والسحب/NSC (أو CAVOK).`,
          suggestionEn: 'Ensure every FMDDHHMM group contains complete wind, visibility, and cloud conditions.',
          suggestionAr: 'تأكد من احتواء كل مجموعة FMDDHHMM على الرياح والرؤية والسحب كاملة.',
        });
      }
    } else if (groupCtx.kind !== 'BASE' && grpElementCount === 0) {
      issues.push({
        id: `TAF-CHG-EMPTY-${activeGroupHeader}-${changeGroupCount}`,
        severity: 'ERROR',
        code: 'TAF_EMPTY_CHANGE_GROUP',
        ruleRef: 'PANS-MET Ch. 4.1.4 & Table A4-1',
        token: activeGroupHeader,
        messageEn: `Change/probability group "${activeGroupHeader}" contains no forecast weather, wind, visibility, or cloud elements.`,
        messageAr: `مجموعة التغير/الاحتمال "${activeGroupHeader}" فارغة ولا تحتوي على أي عناصر تنبؤ (رياح أو رؤية أو طقس أو سحب).`,
        suggestionEn: 'Add the expected forecast elements after the change period or remove the empty change group.',
        suggestionAr: 'أضف عناصر التنبؤ المتوقعة بعد فترة التغير أو احذف المجموعة الفارغة.',
      });
    }
  };

  while (idx < rawTokens.length) {
    const tok = rawTokens[idx];

    // Check change group starters
    if (/^FM\d{6}$/.test(tok)) {
      finalizeActiveGroup();
      resetGroupState('FM', tok);
      activeFmToken = tok;
      fmHasWind = false;
      fmHasVisOrCavok = false;
      fmHasCloudOrCavok = false;
      changeGroupCount++;
      const dd = parseInt(tok.slice(2, 4), 10);
      const hh = parseInt(tok.slice(4, 6), 10);
      const mm = parseInt(tok.slice(6, 8), 10);
      let ok = dd >= 1 && dd <= 31 && hh <= 23 && mm <= 59;
      if (!ok) {
        issues.push({
          id: `TAF-FM-TIME-${tok}`,
          severity: 'ERROR',
          code: 'FM_INVALID_TIME',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Invalid FM date-time group "${tok}". Expected FMDDHHMM.`,
          messageAr: `مجموعة وقت FM غير صالحة "${tok}". الصيغة المطلوبة FMDDHHMM.`,
          suggestionEn: 'Use 6 digits: DD (01–31), HH (00–23), MM (00–59).',
          suggestionAr: 'استخدم 6 أرقام صحيحة للتاريخ والساعة والدقيقة.',
        });
      } else if (parentPeriod?.valid && !isPointWithinParent(dd, hh, mm, false)) {
        ok = false;
        issues.push({
          id: `TAF-FM-BOUNDS-${tok}`,
          severity: 'ERROR',
          code: 'FM_OUTSIDE_VALIDITY',
          ruleRef: 'PANS-MET Ch. 4.1.4.2',
          token: tok,
          messageEn: `FM group "${tok}" falls outside the TAF validity period (${validTok}).`,
          messageAr: `مجموعة التغير السريع "${tok}" تقع خارج فترة صلاحية التنبؤ TAF (${validTok}).`,
          suggestionEn: `Set FMDDHHMM within ${validTok}.`,
          suggestionAr: `اضبط FMDDHHMM لتقع داخل فترة ${validTok}.`,
        });
      }
      tokens.push({
        raw: tok,
        category: 'CHANGE',
        labelEn: 'Rapid Change (FM)',
        labelAr: 'تغير سريع (FM)',
        meaningEn: `Rapid permanent change from day ${tok.slice(2, 4)} at ${tok.slice(4, 6)}:${tok.slice(6, 8)} UTC`,
        meaningAr: `تغير دائم وسريع ابتداءً من اليوم ${tok.slice(2, 4)} الساعة ${tok.slice(4, 6)}:${tok.slice(6, 8)} UTC`,
        status: ok ? 'VALID' : 'ERROR',
      });
      idx++;
      continue;
    }

    if (/^FM\d{4}$/.test(tok)) {
      issues.push({
        id: `TAF-FM4-${tok}`,
        severity: 'ERROR',
        code: 'FM_REQUIRES_6_DIGITS',
        ruleRef: 'PANS-MET Table A4-1',
        token: tok,
        messageEn: `TAF FM group "${tok}" has only 4 digits. TAF requires 6-digit FMDDHHMM (4-digit FMHHMM is for METAR trends only).`,
        messageAr: `مجموعة FM في التاف "${tok}" تحتوي 4 أرقام فقط. يتطلب TAF ستة أرقام FMDDHHMM (أربعة أرقام مخصصة لاتجاه METAR فقط).`,
        suggestionEn: `Expand to 6 digits including the day, e.g., FM11${tok.slice(2)}.`,
        suggestionAr: `أكملها إلى 6 أرقام بإضافة اليوم مثل FM11${tok.slice(2)}.`,
      });
      tokens.push({ raw: tok, category: 'CHANGE', labelEn: 'Invalid FM Group', labelAr: 'مجموعة FM خاطئة', meaningEn: 'Must be 6-digit FMDDHHMM', meaningAr: 'يجب أن تكون 6 أرقام FMDDHHMM', status: 'ERROR' });
      idx++;
      continue;
    }

    if (/^PROB\d{2}$/.test(tok)) {
      finalizeActiveGroup();
      resetGroupState('PROB', tok);
      changeGroupCount++;
      let probOk = tok === 'PROB30' || tok === 'PROB40';
      if (!probOk) {
        issues.push({
          id: `TAF-PROB-VAL-${tok}`,
          severity: 'ERROR',
          code: 'INVALID_PROB_VALUE',
          ruleRef: 'PANS-MET Ch. 4.1.4.4 & Table A4-1',
          token: tok,
          messageEn: `"${tok}" is not allowed in ICAO TAF. Only PROB30 (30%) and PROB40 (40%) are permitted.`,
          messageAr: `"${tok}" غير مسموح به في TAF وفق إيكاو. يُسمح فقط بـ PROB30 (30%) وPROB40 (40%).`,
          suggestionEn: 'Use PROB30 or PROB40 (if probability ≥ 50%, use BECMG or TEMPO without PROB; if < 30%, omit).',
          suggestionAr: 'استخدم PROB30 أو PROB40 (للاحتمال ≥ 50% استخدم BECMG/TEMPO، ولأقل من 30% لا يُذكر).',
        });
      }

      // Check illegal PROB + BECMG or PROB + FM
      const nextTok = rawTokens[idx + 1];
      if (nextTok === 'BECMG' || (nextTok && nextTok.startsWith('FM'))) {
        probOk = false;
        issues.push({
          id: `TAF-PROB-COMBO-${idx}`,
          severity: 'ERROR',
          code: 'PROB_WITH_BECMG_OR_FM',
          ruleRef: 'PANS-MET Ch. 4.1.4.4',
          token: `${tok} ${nextTok}`,
          messageEn: `"${tok}" cannot be combined with "${nextTok}". PROB30/PROB40 may only stand alone or precede TEMPO.`,
          messageAr: `لا يجوز دمج "${tok}" مع "${nextTok}". تُستخدم PROB30/PROB40 بمفردها أو قبل TEMPO فقط.`,
          suggestionEn: `Change to "${tok} TEMPO DDHH/DDHH" or remove "${tok}".`,
          suggestionAr: `غيّرها إلى "${tok} TEMPO DDHH/DDHH" أو احذف "${tok}".`,
        });
      }

      tokens.push({
        raw: tok,
        category: 'CHANGE',
        labelEn: 'Probability Indicator',
        labelAr: 'مؤشر الاحتمالية',
        meaningEn: `${tok.slice(4)}% probability of occurrence`,
        meaningAr: `احتمال حدوث بنسبة ${tok.slice(4)}%`,
        status: probOk ? 'VALID' : 'ERROR',
      });
      idx++;

      if (rawTokens[idx] === 'TEMPO') {
        activeGroupHeader = `${tok} TEMPO`;
        tokens.push({
          raw: 'TEMPO',
          category: 'CHANGE',
          labelEn: 'Temporary Fluctuations',
          labelAr: 'تقلبات مؤقتة (TEMPO)',
          meaningEn: 'Temporary fluctuations lasting < 1 hour each',
          meaningAr: 'تقلبات مؤقتة تدوم أقل من ساعة لكل حالة',
          status: 'VALID',
        });
        idx++;
      }

      // Expect DDHH/DDHH period
      const pTok = rawTokens[idx];
      if (!pTok || !/^\d{4}\/\d{4}$/.test(pTok)) {
        issues.push({
          id: `TAF-PROB-PER-${idx}`,
          severity: 'ERROR',
          code: 'MISSING_CHANGE_PERIOD',
          ruleRef: 'PANS-MET Table A4-1',
          token: pTok,
          messageEn: `Missing validity window (DDHH/DDHH) after ${tok}.`,
          messageAr: `فترة الصلاحية (DDHH/DDHH) مفقودة بعد ${tok}.`,
          suggestionEn: 'Insert period in DDHH/DDHH format (e.g., 1112/1116).',
          suggestionAr: 'أدخل الفترة بصيغة DDHH/DDHH (مثل 1112/1116).',
        });
      } else {
        const sub = parsePeriodHours(pTok);
        let pOk = sub.valid;
        if (!sub.valid) {
          issues.push({
            id: `TAF-PROB-BAD-${pTok}`,
            severity: 'ERROR',
            code: 'INVALID_CHANGE_PERIOD',
            ruleRef: 'PANS-MET Table A4-1',
            token: pTok,
            messageEn: `Invalid ${activeGroupHeader} time period "${pTok}". End time must follow start time with valid DD (01–31) and HH (00–24).`,
            messageAr: `فترة ${activeGroupHeader} الزمنية "${pTok}" غير صالحة؛ يجب أن تلي النهاية البداية بقيم يوم وساعة صحيحة.`,
            suggestionEn: 'Use valid DDHH/DDHH where end follows start.',
            suggestionAr: 'استخدم DDHH/DDHH صالحة بحيث تتبع النهاية البداية.',
          });
        } else if (parentPeriod?.valid && !isSubPeriodWithin(sub, parentPeriod)) {
          pOk = false;
          issues.push({
            id: `TAF-PROB-BOUNDS-${pTok}`,
            severity: 'ERROR',
            code: 'CHANGE_PERIOD_OUTSIDE_TAF',
            ruleRef: 'PANS-MET Ch. 4.1.4',
            token: pTok,
            messageEn: `Change period "${pTok}" falls outside the TAF validity period (${validTok}).`,
            messageAr: `فترة التغير "${pTok}" تقع خارج فترة صلاحية TAF (${validTok}).`,
            suggestionEn: `Keep change period within ${validTok}.`,
            suggestionAr: `اجعل فترة التغير ضمن نطاق ${validTok}.`,
          });
        }
        tokens.push({
          raw: pTok,
          category: 'TIME',
          labelEn: 'Probability Window',
          labelAr: 'فترة الاحتمالية',
          meaningEn: sub.valid ? `${pTok} (${sub.durationHours}h)` : 'Invalid period',
          meaningAr: sub.valid ? `${pTok} (${sub.durationHours} ساعة)` : 'فترة غير صالحة',
          status: pOk ? 'VALID' : 'ERROR',
        });
        idx++;
      }
      continue;
    }

    if (tok === 'BECMG' || tok === 'TEMPO') {
      finalizeActiveGroup();
      resetGroupState(tok, tok);
      changeGroupCount++;
      tokens.push({
        raw: tok,
        category: 'CHANGE',
        labelEn: tok === 'BECMG' ? 'Becoming (BECMG)' : 'Temporary (TEMPO)',
        labelAr: tok === 'BECMG' ? 'يصبح تدريجياً (BECMG)' : 'تقلبات مؤقتة (TEMPO)',
        meaningEn: tok === 'BECMG' ? 'Gradual permanent change during specified period' : 'Temporary fluctuations (< 1h each, < half period)',
        meaningAr: tok === 'BECMG' ? 'تغير تدريجي دائم خلال الفترة المحددة' : 'تقلبات مؤقتة (أقل من ساعة وأقل من نصف الفترة)',
        status: 'VALID',
      });
      idx++;

      const pTok = rawTokens[idx];
      if (!pTok || !/^\d{4}\/\d{4}$/.test(pTok)) {
        issues.push({
          id: `TAF-CHG-PER-${idx}`,
          severity: 'ERROR',
          code: 'MISSING_CHANGE_PERIOD',
          ruleRef: 'PANS-MET Table A4-1',
          token: pTok,
          messageEn: `Missing period (DDHH/DDHH) immediately following ${tok}.`,
          messageAr: `الفترة الزمنية (DDHH/DDHH) مفقودة مباشرة بعد ${tok}.`,
          suggestionEn: `Add period after ${tok} (e.g., ${tok} 1114/1116).`,
          suggestionAr: `أضف الفترة الزمنية بعد ${tok} (مثل ${tok} 1114/1116).`,
        });
      } else {
        const sub = parsePeriodHours(pTok);
        let pOk = sub.valid;
        if (!sub.valid) {
          issues.push({
            id: `TAF-CHG-BAD-${pTok}`,
            severity: 'ERROR',
            code: 'INVALID_CHANGE_PERIOD',
            ruleRef: 'PANS-MET Table A4-1',
            token: pTok,
            messageEn: `Invalid ${tok} time period "${pTok}".`,
            messageAr: `فترة ${tok} الزمنية "${pTok}" غير صالحة.`,
            suggestionEn: 'Use valid DDHH/DDHH where end follows start.',
            suggestionAr: 'استخدم DDHH/DDHH صالحة بحيث تتبع النهاية البداية.',
          });
        } else {
          if (tok === 'BECMG' && sub.durationHours > 4) {
            pOk = false;
            issues.push({
              id: `TAF-BECMG-MAX4-${pTok}`,
              severity: 'ERROR',
              code: 'BECMG_EXCEEDS_4_HOURS',
              ruleRef: 'PANS-MET Ch. 4.1.4.3',
              token: pTok,
              messageEn: `BECMG duration is ${sub.durationHours} hours. ICAO strictly prohibits BECMG periods exceeding 4 hours (normally ≤ 2 hours).`,
              messageAr: `مدة BECMG هي ${sub.durationHours} ساعة. يحظر إيكاو تجاوز فترة BECMG لـ 4 ساعات (والأصل ≤ ساعتين).`,
              suggestionEn: 'Shorten the BECMG transition period to ≤ 2 hours (maximum 4 hours).',
              suggestionAr: 'قلّص فترة التحول BECMG إلى ساعتين أو أقل (الحد الأقصى 4 ساعات).',
            });
          } else if (tok === 'BECMG' && sub.durationHours > 2) {
            issues.push({
              id: `TAF-BECMG-WARN2-${pTok}`,
              severity: 'WARNING',
              code: 'BECMG_EXCEEDS_2_HOURS',
              ruleRef: 'PANS-MET Ch. 4.1.4.3',
              token: pTok,
              messageEn: `BECMG period "${pTok}" spans ${sub.durationHours} hours (normally should not exceed 2 hours, absolute max 4 hours).`,
              messageAr: `فترة BECMG "${pTok}" تمتد لـ ${sub.durationHours} ساعات (يفضل ألا تتجاوز ساعتين، والحد الأقصى 4 ساعات).`,
              suggestionEn: 'Consider narrowing BECMG transition window to 2 hours if meteorologically feasible.',
              suggestionAr: 'يُفضل تقليص نافذة التحول BECMG إلى ساعتين إن أمكن فنياً.',
            });
          }
          if (parentPeriod?.valid && !isSubPeriodWithin(sub, parentPeriod)) {
            pOk = false;
            issues.push({
              id: `TAF-CHG-BOUNDS-${pTok}`,
              severity: 'ERROR',
              code: 'CHANGE_PERIOD_OUTSIDE_TAF',
              ruleRef: 'PANS-MET Ch. 4.1.4',
              token: pTok,
              messageEn: `${tok} period "${pTok}" falls outside TAF validity (${validTok}).`,
              messageAr: `فترة ${tok} "${pTok}" تقع خارج فترة صلاحية TAF (${validTok}).`,
              suggestionEn: `Adjust period to fall inside ${validTok}.`,
              suggestionAr: `عدّل الفترة لتقع داخل ${validTok}.`,
            });
          }
        }
        tokens.push({
          raw: pTok,
          category: 'TIME',
          labelEn: `${tok} Period`,
          labelAr: `فترة ${tok}`,
          meaningEn: sub.valid ? `${pTok} (${sub.durationHours}h)` : 'Invalid period',
          meaningAr: sub.valid ? `${pTok} (${sub.durationHours} ساعة)` : 'فترة غير صالحة',
          status: pOk ? 'VALID' : 'ERROR',
        });
        idx++;
      }
      continue;
    }

    // Temperature Forecast TX[M]nn/DDHHZ or TN[M]nn/DDHHZ
    if (/^(TX|TN)(M?\d{2})\/(\d{2})(\d{2})Z$/.test(tok)) {
      const m = tok.match(/^(TX|TN)(M?\d{2})\/(\d{2})(\d{2})Z$/)!;
      const kind = m[1];
      const val = m[2].startsWith('M') ? -parseInt(m[2].slice(1), 10) : parseInt(m[2], 10);
      const dd = parseInt(m[3], 10);
      const hh = parseInt(m[4], 10);
      let tOk = dd >= 1 && dd <= 31 && hh <= 23;
      if (kind === 'TX') {
        txCount++;
        maxTx = maxTx === undefined ? val : Math.max(maxTx, val);
      } else {
        tnCount++;
        minTn = minTn === undefined ? val : Math.min(minTn, val);
      }
      if (!tOk) {
        issues.push({
          id: `TAF-TEMP-TIME-${tok}`,
          severity: 'ERROR',
          code: 'TAF_TEMP_INVALID_TIME',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Invalid forecast temperature timestamp in "${tok}".`,
          messageAr: `وقت درجة الحرارة المتوقعة غير صالح في "${tok}".`,
          suggestionEn: 'Ensure DD is 01–31 and HH is 00–23.',
          suggestionAr: 'تأكد أن اليوم 01–31 والساعة 00–23.',
        });
      } else if (parentPeriod?.valid && !isPointWithinParent(dd, hh, 0, true)) {
        tOk = false;
        issues.push({
          id: `TAF-TEMP-BOUNDS-${tok}`,
          severity: 'ERROR',
          code: 'TAF_TEMP_OUTSIDE_VALIDITY',
          ruleRef: 'PANS-MET Ch. 4.1.3.5 & Table A4-1',
          token: tok,
          messageEn: `Forecast temperature time "${tok}" falls outside the TAF validity window (${validTok}).`,
          messageAr: `وقت درجة الحرارة المتوقعة "${tok}" يقع خارج فترة صلاحية التنبؤ (${validTok}).`,
          suggestionEn: `Ensure ${kind} timestamp lies within ${validTok}.`,
          suggestionAr: `تأكد من وقوع وقت ${kind} داخل نطاق ${validTok}.`,
        });
      }
      if (val < -80 || val > 60) {
        tOk = false;
        issues.push({
          id: `TAF-TEMP-RANGE-${tok}`,
          severity: 'ERROR',
          code: 'TAF_TEMP_OUT_OF_RANGE',
          ruleRef: 'PANS-MET Table A4-3',
          token: tok,
          messageEn: `Forecast temperature ${val}°C in "${tok}" is outside ICAO operational range (-80°C to +60°C).`,
          messageAr: `درجة الحرارة المتوقعة ${val}°م في "${tok}" خارج النطاق التشغيلي لإيكاو (-80°م إلى +60°م).`,
          suggestionEn: 'Verify TX/TN temperature encoding (use M prefix for negative values).',
          suggestionAr: 'تحقق من ترميز TX/TN (استخدم M للقيم السالبة).',
        });
      }
      grpStage = Math.max(grpStage, 5);
      tokens.push({
        raw: tok,
        category: 'TEMP',
        labelEn: kind === 'TX' ? 'Max Temperature' : 'Min Temperature',
        labelAr: kind === 'TX' ? 'الحرارة العظمى المتوقعة' : 'الحرارة الصغرى المتوقعة',
        meaningEn: `${kind === 'TX' ? 'Maximum' : 'Minimum'} ${val}°C at day ${m[3]} ${m[4]}:00 UTC`,
        meaningAr: `${kind === 'TX' ? 'العظمى' : 'الصغرى'} ${val}°م اليوم ${m[3]} الساعة ${m[4]}:00 UTC`,
        status: tOk ? 'VALID' : 'ERROR',
      });
      idx++;
      continue;
    }

    // Wind group
    if (/^(\d{3}|VRB)(P?\d{2,3})(?:G(P?\d{2,3}))?(KT|MPS)$/.test(tok)) {
      grpElementCount++;
      const wr = validateWindGroup(tok, issues, 'PANS-MET Table A4-1', false);
      let ok = wr.valid;
      if (grpHasWind) {
        ok = false;
        issues.push({
          id: `TAF-DUP-WIND-${idx}`,
          severity: 'ERROR',
          code: 'TAF_DUPLICATE_WIND',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Duplicate surface wind group "${tok}" within the same TAF group (${activeGroupHeader}).`,
          messageAr: `تكرار مجموعة الرياح السطحية "${tok}" ضمن نفس مجموعة TAF (${activeGroupHeader}).`,
          suggestionEn: 'Include only one wind group per base or change group.',
          suggestionAr: 'أدرج مجموعة رياح واحدة فقط لكل مجموعة أساسية أو مجموعة تغير.',
        });
      } else if (grpStage > 1) {
        ok = false;
        issues.push({
          id: `TAF-ORD-WIND-${idx}`,
          severity: 'ERROR',
          code: 'TAF_ELEMENT_ORDER',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Surface wind "${tok}" is out of ICAO Table A4-1 order (wind must precede visibility, weather, and clouds).`,
          messageAr: `مجموعة الرياح "${tok}" في غير موضعها وفق الجدول A4-1 (يجب أن تسبق الرؤية والطقس والسحب).`,
          suggestionEn: 'Place surface wind first in each TAF base/change group.',
          suggestionAr: 'ضع مجموعة الرياح أولاً في كل مجموعة TAF.',
        });
      }
      grpHasWind = true;
      grpStage = Math.max(grpStage, 1);
      if (groupCtx.kind === 'BASE') baseHasWind = true;
      if (groupCtx.kind === 'FM') fmHasWind = true;
      tokens.push({ raw: tok, category: 'WIND', labelEn: 'Forecast Wind', labelAr: 'الرياح المتوقعة', meaningEn: wr.meaningEn, meaningAr: wr.meaningAr, status: ok ? 'VALID' : 'ERROR' });
      idx++;
      continue;
    }

    // CAVOK
    if (tok === 'CAVOK') {
      grpElementCount++;
      let ok = true;
      if (grpHasCavok || grpHasVis || grpWxCount > 0 || grpHasNsc || grpHasVv || grpHasRegularCloud) {
        ok = false;
        issues.push({
          id: `TAF-CAVOK-CONFLICT-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CAVOK_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: 'CAVOK cannot be combined with visibility, weather, or cloud groups in the same TAF group.',
          messageAr: 'لا يجوز الجمع بين CAVOK ومجموعات الرؤية أو الطقس أو السحب في نفس مجموعة TAF.',
          suggestionEn: 'Use CAVOK alone or replace it with explicit visibility, weather, and cloud groups.',
          suggestionAr: 'استخدم CAVOK بمفردها أو استبدلها بمجموعات الرؤية والطقس والسحب.',
        });
      }
      grpHasCavok = true;
      grpStage = Math.max(grpStage, 4);
      if (groupCtx.kind === 'BASE') {
        baseHasVisOrCavok = true;
        baseHasCloudOrCavok = true;
      }
      if (groupCtx.kind === 'FM') {
        fmHasVisOrCavok = true;
        fmHasCloudOrCavok = true;
      }
      tokens.push({
        raw: 'CAVOK',
        category: 'VISIBILITY',
        labelEn: 'CAVOK',
        labelAr: 'رؤية وسحب صافية (CAVOK)',
        meaningEn: 'Visibility ≥ 10 km, no cloud < 5000 ft / MSA, no CB/TCU, no significant weather',
        meaningAr: 'الرؤية ≥ 10 كم، لا سحب دون 5000 قدم ولا CB/TCU ولا طقس ذو أهمية',
        status: ok ? 'VALID' : 'ERROR',
      });
      idx++;
      continue;
    }

    // Visibility 4 digits
    if (/^\d{4}$/.test(tok)) {
      grpElementCount++;
      const visM = parseInt(tok, 10);
      let ok = isValidVisibilityMeters(visM);
      if (groupCtx.kind === 'BASE') baseHasVisOrCavok = true;
      if (groupCtx.kind === 'FM') fmHasVisOrCavok = true;
      if (!ok) {
        issues.push({
          id: `TAF-VIS-${tok}`,
          severity: 'ERROR',
          code: 'TAF_VIS_INVALID_STEP',
          ruleRef: 'PANS-MET Table A4-3',
          token: tok,
          messageEn: `Forecast visibility "${tok}" violates ICAO rounding steps (<800 m: 50 m; 800–4900 m: 100 m; 5000–9000 m: 1000 m; ≥10 km: 9999).`,
          messageAr: `مدى الرؤية المتوقع "${tok}" يخالف خطوات التقريب القياسية لإيكاو.`,
          suggestionEn: 'Round visibility down to a valid ICAO step.',
          suggestionAr: 'قرّب مدى الرؤية للأسفل لأقرب خطوة قياسية.',
        });
      }
      if (grpHasCavok) {
        ok = false;
        issues.push({
          id: `TAF-VIS-CAVOK-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CAVOK_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Visibility "${tok}" cannot appear after CAVOK in the same TAF group.`,
          messageAr: `لا يجوز إدراج مدى الرؤية "${tok}" بعد CAVOK في نفس مجموعة TAF.`,
          suggestionEn: 'Remove CAVOK or omit the visibility group.',
          suggestionAr: 'احذف CAVOK أو احذف مجموعة الرؤية.',
        });
      } else if (grpHasVis) {
        ok = false;
        issues.push({
          id: `TAF-DUP-VIS-${idx}`,
          severity: 'ERROR',
          code: 'TAF_DUPLICATE_VIS',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Duplicate visibility group "${tok}" in the same TAF group.`,
          messageAr: `تكرار مجموعة الرؤية "${tok}" ضمن نفس مجموعة TAF.`,
          suggestionEn: 'Specify only one prevailing visibility per TAF group.',
          suggestionAr: 'حدد مدى رؤية سائداً واحداً فقط لكل مجموعة TAF.',
        });
      } else if (grpStage > 2) {
        ok = false;
        issues.push({
          id: `TAF-ORD-VIS-${idx}`,
          severity: 'ERROR',
          code: 'TAF_ELEMENT_ORDER',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Visibility "${tok}" is out of ICAO Table A4-1 order (must precede weather and clouds).`,
          messageAr: `مجموعة الرؤية "${tok}" في غير موضعها (يجب أن تسبق الطقس والسحب).`,
          suggestionEn: 'Place visibility immediately after wind and before weather/clouds.',
          suggestionAr: 'ضع الرؤية مباشرة بعد الرياح وقبل الطقس والسحب.',
        });
      }
      grpHasVis = true;
      grpVisM = visM;
      grpStage = Math.max(grpStage, 2);
      tokens.push({
        raw: tok,
        category: 'VISIBILITY',
        labelEn: 'Forecast Visibility',
        labelAr: 'مدى الرؤية المتوقع',
        meaningEn: visM === 9999 ? '10 km or more' : `${visM} metres`,
        meaningAr: visM === 9999 ? '10 كم فأكثر' : `${visM} متر`,
        status: ok ? 'VALID' : 'ERROR',
      });
      idx++;
      continue;
    }

    // NSW
    if (tok === 'NSW') {
      grpElementCount++;
      let ok = groupCtx.kind !== 'BASE';
      if (!ok) {
        issues.push({
          id: 'TAF-NSW-BASE',
          severity: 'ERROR',
          code: 'NSW_IN_BASE_TAF',
          ruleRef: 'PANS-MET Table A4-1 Note 7',
          token: 'NSW',
          messageEn: '"NSW" (Nil Significant Weather) is only allowed in TAF change groups (FM/BECMG/TEMPO), never in the base forecast.',
          messageAr: 'الرمز "NSW" مسموح فقط في مجموعات التغير (FM/BECMG/TEMPO) ولا يجوز استخدامه في التنبؤ الأساسي.',
          suggestionEn: 'Omit NSW from the initial base forecast group.',
          suggestionAr: 'احذف NSW من مجموعة التنبؤ الأساسية الأولى.',
        });
      }
      if (grpHasCavok) {
        ok = false;
        issues.push({
          id: `TAF-NSW-CAVOK-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CAVOK_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: 'NSW',
          messageEn: 'NSW cannot be combined with CAVOK in the same TAF group.',
          messageAr: 'لا يجوز الجمع بين NSW وCAVOK في نفس مجموعة TAF.',
          suggestionEn: 'Remove NSW when CAVOK is used.',
          suggestionAr: 'احذف NSW عند استخدام CAVOK.',
        });
      }
      grpStage = Math.max(grpStage, 3);
      tokens.push({ raw: 'NSW', category: 'WEATHER', labelEn: 'Nil Significant Weather', labelAr: 'انتهاء الطقس المهم (NSW)', meaningEn: 'End of significant weather', meaningAr: 'انتهاء الظواهر الجوية المهمة', status: ok ? 'VALID' : 'ERROR' });
      idx++;
      continue;
    }

    // Cloud / VV / NSC / NCD (including malformed cloud attempts like FEWTCU030)
    if (
      tok === 'NSC' ||
      tok === 'NCD' ||
      /^VV(\d{3}|\/\/\/)$/.test(tok) ||
      /^(FEW|SCT|BKN|OVC)\d{3}(CB|TCU)?$/.test(tok) ||
      isMalformedCloudAttempt(tok)
    ) {
      grpElementCount++;
      if (groupCtx.kind === 'BASE') baseHasCloudOrCavok = true;
      if (groupCtx.kind === 'FM') fmHasCloudOrCavok = true;
      const cr = validateCloudGroup(tok, issues, 'PANS-MET Table A4-1', false);
      let ok = cr.valid;
      if (grpHasCavok) {
        ok = false;
        issues.push({
          id: `TAF-CLD-CAVOK-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CAVOK_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Cloud group "${tok}" cannot appear after CAVOK in the same TAF group.`,
          messageAr: `لا يجوز إدراج مجموعة السحب "${tok}" بعد CAVOK في نفس مجموعة TAF.`,
          suggestionEn: 'Remove CAVOK if reporting cloud layers or NSC.',
          suggestionAr: 'احذف CAVOK إذا كنت تُبلغ عن سحب أو NSC.',
        });
      }
      const isThisNsc = tok === 'NSC' || tok === 'NCD';
      const isThisVv = Boolean(cr.isVerticalVis);
      if ((isThisNsc && (grpHasNsc || grpHasVv || grpHasRegularCloud)) || (!isThisNsc && grpHasNsc)) {
        ok = false;
        issues.push({
          id: `TAF-CLD-NSC-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CLOUD_NSC_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Cloud group "${tok}" cannot be combined with NSC.`,
          messageAr: `لا يجوز الجمع بين مجموعة السحب "${tok}" وNSC.`,
          suggestionEn: 'Use either NSC alone or forecast cloud layers.',
          suggestionAr: 'استخدم إما NSC بمفردها أو طبقات السحب المتوقعة.',
        });
      }
      if ((isThisVv && (grpHasVv || grpHasRegularCloud)) || (!isThisVv && !isThisNsc && grpHasVv)) {
        ok = false;
        issues.push({
          id: `TAF-CLD-VV-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CLOUD_VV_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Vertical visibility (VV) cannot be combined with cloud layers ("${tok}").`,
          messageAr: `لا يجوز دمج الرؤية الرأسية (VV) مع طبقات سحب ("${tok}").`,
          suggestionEn: 'Forecast either VVnnn alone (obscured sky) or cloud layers.',
          suggestionAr: 'توقّع إما VVnnn بمفردها أو طبقات السحب.',
        });
      }
      if (isThisNsc) grpHasNsc = true;
      else if (isThisVv) grpHasVv = true;
      else grpHasRegularCloud = true;

      if (cr.heightFt !== undefined && !isThisVv) {
        if (cr.heightFt < grpLastCloudHeight) {
          ok = false;
          issues.push({
            id: `TAF-CLD-ORD-${idx}`,
            severity: 'ERROR',
            code: 'TAF_CLOUD_ORDER',
            ruleRef: 'PANS-MET Ch. 4.1.3.4',
            token: tok,
            messageEn: `Cloud layer "${tok}" (${cr.heightFt} ft) is lower than the preceding layer (${grpLastCloudHeight} ft). Order layers from lowest to highest.`,
            messageAr: `طبقة السحب "${tok}" (${cr.heightFt} قدم) أخفض من الطبقة السابقة (${grpLastCloudHeight} قدم). يجب الترتيب تصاعدياً.`,
            suggestionEn: 'Reorder cloud layers in ascending height order.',
            suggestionAr: 'أعد ترتيب طبقات السحب تصاعدياً حسب الارتفاع.',
          });
        }
        grpLastCloudHeight = cr.heightFt;
      }
      grpStage = Math.max(grpStage, 4);
      tokens.push({ raw: tok, category: 'CLOUD', labelEn: 'Forecast Cloud', labelAr: 'السحب المتوقعة', meaningEn: cr.meaningEn, meaningAr: cr.meaningAr, status: ok ? 'VALID' : 'ERROR' });
      idx++;
      continue;
    }

    // Weather
    if (validateWeatherToken(tok)) {
      grpElementCount++;
      grpWxCount++;
      let ok = true;
      if (tok === '//' || tok.includes('UP')) {
        ok = false;
        issues.push({
          id: `TAF-WX-AUTO-${idx}`,
          severity: 'ERROR',
          code: 'TAF_AUTO_WX_FORBIDDEN',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Automated observation code "${tok}" is prohibited in TAF forecasts.`,
          messageAr: `رمز الرصد الآلي "${tok}" ممنوع في تنبؤات TAF.`,
          suggestionEn: 'Specify a valid ICAO forecast weather phenomenon.',
          suggestionAr: 'حدد ظاهرة طقس متوقعة قياسية وفق إيكاو.',
        });
      }
      if (grpHasCavok) {
        ok = false;
        issues.push({
          id: `TAF-WX-CAVOK-${idx}`,
          severity: 'ERROR',
          code: 'TAF_CAVOK_CONFLICT',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Weather group "${tok}" cannot appear with CAVOK in the same TAF group.`,
          messageAr: `لا يجوز إدراج الطقس "${tok}" مع CAVOK في نفس مجموعة TAF.`,
          suggestionEn: 'Remove CAVOK when forecasting significant weather.',
          suggestionAr: 'احذف CAVOK عند توقع ظواهر طقس مهمة.',
        });
      }
      if (grpWxCount > 3) {
        ok = false;
        issues.push({
          id: `TAF-WX-MAX-${idx}`,
          severity: 'ERROR',
          code: 'TAF_WX_MAX_3',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: 'Maximum of 3 forecast weather groups permitted per TAF group.',
          messageAr: 'الحد الأقصى هو 3 مجموعات طقس متوقع في المجموعة الواحدة.',
          suggestionEn: 'Limit forecast weather to at most 3 groups.',
          suggestionAr: 'اقتصر على 3 مجموعات طقس كحد أقصى.',
        });
      }
      if (grpStage > 3) {
        ok = false;
        issues.push({
          id: `TAF-ORD-WX-${idx}`,
          severity: 'ERROR',
          code: 'TAF_ELEMENT_ORDER',
          ruleRef: 'PANS-MET Table A4-1',
          token: tok,
          messageEn: `Weather "${tok}" is out of ICAO Table A4-1 order (must precede clouds).`,
          messageAr: `مجموعة الطقس "${tok}" في غير موضعها (يجب أن تسبق السحب).`,
          suggestionEn: 'Place weather groups between visibility and clouds.',
          suggestionAr: 'ضع مجموعات الطقس بين الرؤية والسحب.',
        });
      }
      if (grpVisM !== undefined) {
        if ((tok === 'FG' || tok === 'FZFG') && grpVisM >= 1000) {
          ok = false;
          issues.push({
            id: `TAF-FG-VIS-${idx}`,
            severity: 'ERROR',
            code: 'FG_VISIBILITY_CONFLICT',
            ruleRef: 'PANS-MET Ch. 2.2.4.2.4 b) & Ch. 4.1.3.3',
            token: tok,
            messageEn: `Forecast "${tok}" requires visibility < 1000 m (forecast visibility is ${grpVisM} m).`,
            messageAr: `الضباب "${tok}" في التنبؤ يتطلب رؤية أقل من 1000 م (الرؤية المتوقعة ${grpVisM} م).`,
            suggestionEn: 'Use BR for 1000–5000 m or reduce forecast visibility to < 1000 m.',
            suggestionAr: 'استخدم BR للرؤية 1000–5000 م أو خفّض الرؤية لأقل من 1000 م.',
          });
        } else if (tok === 'BR' && (grpVisM < 1000 || grpVisM > 5000)) {
          ok = false;
          issues.push({
            id: `TAF-BR-VIS-${idx}`,
            severity: 'ERROR',
            code: 'BR_VISIBILITY_CONFLICT',
            ruleRef: 'PANS-MET Ch. 2.2.4.2.4 c) & Ch. 4.1.3.3',
            token: tok,
            messageEn: `Forecast "BR" (mist) requires visibility 1000–5000 m inclusive (forecast ${grpVisM} m).`,
            messageAr: `الشابورة "BR" تتطلب رؤية بين 1000 و5000 م (الرؤية المتوقعة ${grpVisM} م).`,
            suggestionEn: 'Use FG for < 1000 m or omit BR for > 5000 m.',
            suggestionAr: 'استخدم FG لأقل من 1000 م أو احذف BR لأكثر من 5000 م.',
          });
        } else if (/^(HZ|FU|DU|SA)$/.test(tok) && grpVisM > 5000) {
          ok = false;
          issues.push({
            id: `TAF-LITHO-VIS-${idx}`,
            severity: 'ERROR',
            code: 'LITHOMETEOR_VIS_CONFLICT',
            ruleRef: 'PANS-MET Ch. 2.2.4.2.4 d) & Ch. 4.1.3.3',
            token: tok,
            messageEn: `Forecast "${tok}" shall only be coded when visibility is ≤ 5000 m (forecast ${grpVisM} m).`,
            messageAr: `الظاهرة "${tok}" لا تُرمّز إلا عندما تكون الرؤية ≤ 5000 م (الرؤية المتوقعة ${grpVisM} م).`,
            suggestionEn: 'Omit HZ/FU/DU/SA when forecast visibility exceeds 5000 m.',
            suggestionAr: 'احذف HZ/FU/DU/SA عندما تتجاوز الرؤية 5000 م.',
          });
        }
      }
      grpStage = Math.max(grpStage, 3);
      tokens.push({ raw: tok, category: 'WEATHER', labelEn: 'Forecast Weather', labelAr: 'الطقس المتوقع', meaningEn: describeWeatherEn(tok), meaningAr: describeWeatherAr(tok), status: ok ? 'VALID' : 'ERROR' });
      idx++;
      continue;
    }

    // Unrecognized token
    const unkDiag = diagnoseMalformedToken(tok, 'TAF');
    issues.push({
      id: `TAF-UNK-${idx}`,
      severity: 'ERROR',
      code: 'UNRECOGNIZED_TAF_TOKEN',
      ruleRef: 'PANS-MET Table A4-1',
      token: tok,
      correctedToken: unkDiag?.correctedToken,
      correctExampleEn: unkDiag?.correctExampleEn,
      correctExampleAr: unkDiag?.correctExampleAr,
      messageEn: unkDiag?.messageEn || `Unrecognized or malformed TAF group "${tok}".`,
      messageAr: unkDiag?.messageAr || `مجموعة TAF غير معروفة أو خاطئة الصياغة "${tok}".`,
      suggestionEn: unkDiag?.suggestionEn || 'Verify element format against PANS-MET Appendix 4 Table A4-1.',
      suggestionAr: unkDiag?.suggestionAr || 'تحقق من صيغة العنصر وفق الملحق 4 الجدول A4-1 في PANS-MET.',
    });
    tokens.push({
      raw: tok,
      category: 'UNKNOWN',
      labelEn: 'Unrecognized Group',
      labelAr: 'مجموعة غير معروفة',
      meaningEn: unkDiag?.correctedToken
        ? `Invalid format (correct: ${unkDiag.correctedToken})`
        : 'Not valid in TAF Table A4-1',
      meaningAr: unkDiag?.correctedToken
        ? `صيغة خاطئة (الصحيح: ${unkDiag.correctedToken})`
        : 'غير صالح في جدول A4-1',
      status: 'ERROR',
    });
    idx++;
  }

  finalizeActiveGroup();

  if (!baseHasWind || !baseHasVisOrCavok || !baseHasCloudOrCavok) {
    issues.push({
      id: 'TAF-BASE-INCOMPLETE',
      severity: 'ERROR',
      code: 'TAF_BASE_INCOMPLETE',
      ruleRef: 'PANS-MET Table A4-1',
      messageEn: 'Initial TAF base forecast must include surface wind, visibility (or CAVOK), and cloud/NSC (or CAVOK).',
      messageAr: 'التنبؤ الأساسي في TAF يجب أن يتضمن الرياح السطحية ومدى الرؤية (أو CAVOK) والسحب/NSC (أو CAVOK).',
      suggestionEn: 'Complete the missing mandatory elements in the base forecast.',
      suggestionAr: 'أكمل العناصر الإلزامية الناقصة في التنبؤ الأساسي.',
    });
  }

  if (maxTx !== undefined && minTn !== undefined && maxTx < minTn) {
    issues.push({
      id: 'TAF-TX-LT-TN',
      severity: 'ERROR',
      code: 'TAF_TX_BELOW_TN',
      ruleRef: 'PANS-MET Ch. 4.1.3.5',
      messageEn: `Forecast maximum temperature TX (${maxTx}°C) is lower than minimum temperature TN (${minTn}°C).`,
      messageAr: `درجة الحرارة العظمى المتوقعة TX (${maxTx}°م) أقل من الصغرى TN (${minTn}°م).`,
      suggestionEn: 'Verify TX and TN forecast values so TX ≥ TN.',
      suggestionAr: 'تحقق من قيم TX وTN بحيث تكون العظمى ≥ الصغرى.',
    });
  }

  if (txCount > 2 || tnCount > 2) {
    issues.push({
      id: 'TAF-TEMP-MAX2',
      severity: 'WARNING',
      code: 'TAF_TEMP_GROUP_LIMIT',
      ruleRef: 'PANS-MET Ch. 4.1.3.5',
      messageEn: 'ICAO specifies a maximum of 2 TX and 2 TN groups in a TAF.',
      messageAr: 'يحدد إيكاو حداً أقصى لمجموعتي TX ومجموعتي TN في التنبؤ الواحد.',
      suggestionEn: 'Keep at most two maximum and two minimum forecast temperatures.',
      suggestionAr: 'اقتصر على درجتين عظميين ودرجتين صغريين كحد أقصى.',
    });
  }

  if (changeGroupCount > 5) {
    issues.push({
      id: 'TAF-MAX5-CHG',
      severity: 'WARNING',
      code: 'TAF_CHANGE_GROUP_LIMIT',
      ruleRef: 'PANS-MET Ch. 4.1.4.5',
      messageEn: `TAF contains ${changeGroupCount} change/probability groups. ICAO recommends keeping change groups to ≤ 5.`,
      messageAr: `يحتوي TAF على ${changeGroupCount} مجموعات تغير/احتمال. يوصي إيكاو بألا تتجاوز 5 مجموعات.`,
      suggestionEn: 'Consolidate minor changes to maintain concise operational readability.',
      suggestionAr: 'ادمج التغيرات الطفيفة للحفاظ على إيجاز ووضوح التنبؤ التشغيلي.',
    });
  }

  if (hasTerminator) {
    tokens.push({ raw: '=', category: 'TERMINATOR', labelEn: 'End of Report', labelAr: 'نهاية التقرير', meaningEn: 'End-of-message sign (=)', meaningAr: 'علامة نهاية التقرير (=)', status: 'VALID' });
  } else {
    issues.push({
      id: 'TAF-NO-EQ',
      severity: 'INFO',
      code: 'MISSING_END_SIGN',
      ruleRef: 'WMO-No. 306 / AFS Bulletin Format',
      messageEn: 'No end-of-report terminator ("=") present. Include "=" for GTS/AFS dissemination.',
      messageAr: 'لا توجد علامة نهاية التقرير ("="). أضف "=" قبل البث عبر GTS/AFS.',
      suggestionEn: 'Append "=" at the end of the TAF.',
      suggestionAr: 'أضف "=" في نهاية التنبؤ.',
    });
  }

  return { issues, tokens };
}
