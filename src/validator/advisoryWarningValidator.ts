import type { ConcreteReportType, DecodedToken, ValidationIssue } from './types';
import { isValidVisibilityMeters } from './metarValidator';

function isValidDDHHMM(ts: string): boolean {
  if (!/^\d{6}$/.test(ts)) return false;
  const dd = parseInt(ts.slice(0, 2), 10);
  const hh = parseInt(ts.slice(2, 4), 10);
  const mm = parseInt(ts.slice(4, 6), 10);
  return dd >= 1 && dd <= 31 && hh <= 23 && mm <= 59;
}

function isValidHHMM(ts: string): boolean {
  if (!/^\d{4}$/.test(ts)) return false;
  const hh = parseInt(ts.slice(0, 2), 10);
  const mm = parseInt(ts.slice(2, 4), 10);
  return hh <= 23 && mm <= 59;
}

function diffMinutesDDHHMM(start: string, end: string): number {
  if (!isValidDDHHMM(start) || !isValidDDHHMM(end)) return -1;
  const sd = parseInt(start.slice(0, 2), 10);
  const sh = parseInt(start.slice(2, 4), 10);
  const sm = parseInt(start.slice(4, 6), 10);
  const ed = parseInt(end.slice(0, 2), 10);
  const eh = parseInt(end.slice(2, 4), 10);
  const em = parseInt(end.slice(4, 6), 10);
  let dayDiff = ed - sd;
  if (dayDiff < -20) dayDiff = 1;
  if (dayDiff < 0) return -1;
  return dayDiff * 1440 + (eh - sh) * 60 + (em - sm);
}

function isValidLatitude(token: string): boolean {
  const m = token.match(/^[NS](\d{2})(\d{2})?$/);
  if (!m) return false;
  const deg = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  if (deg > 90 || min > 59) return false;
  if (deg === 90 && min > 0) return false;
  return true;
}

function isValidLongitude(token: string): boolean {
  const m = token.match(/^[EW](\d{3})(\d{2})?$/);
  if (!m) return false;
  const deg = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  if (deg > 180 || min > 59) return false;
  if (deg === 180 && min > 0) return false;
  return true;
}

function validateCoordinatesInText(
  text: string,
  issues: ValidationIssue[],
  idPrefix: string,
  ruleRef: string
) {
  // Check combined pairs like N3145E03559 and standalone tokens like N3100, E03530
  const latMatches = text.match(/\b[NS]\d{4}\b|\b[NS]\d{2}(?=\s+[EW]\d{3})/g) || [];
  latMatches.forEach((lat, i) => {
    if (!isValidLatitude(lat)) {
      issues.push({
        id: `${idPrefix}-LAT-${i}`,
        severity: 'ERROR',
        code: 'INVALID_LATITUDE',
        ruleRef,
        token: lat,
        messageEn: `Invalid latitude coordinate "${lat}" (degrees must be 00–90, minutes 00–59).`,
        messageAr: `إحداثية خط العرض "${lat}" غير صالحة (الدرجات 00–90 والدقائق 00–59).`,
        suggestionEn: 'Use valid ICAO latitude format Nddmm or Sddmm (e.g., N3145).',
        suggestionAr: 'استخدم صيغة خط العرض القياسية Nddmm أو Sddmm (مثل N3145).',
      });
    }
  });

  const lonMatches = text.match(/\b[EW]\d{5}\b|\b[EW]\d{3}(?=\s|$)/g) || [];
  lonMatches.forEach((lon, i) => {
    if (!isValidLongitude(lon)) {
      issues.push({
        id: `${idPrefix}-LON-${i}`,
        severity: 'ERROR',
        code: 'INVALID_LONGITUDE',
        ruleRef,
        token: lon,
        messageEn: `Invalid longitude coordinate "${lon}" (degrees must be 000–180, minutes 00–59).`,
        messageAr: `إحداثية خط الطول "${lon}" غير صالحة (الدرجات 000–180 والدقائق 00–59).`,
        suggestionEn: 'Use valid ICAO longitude format Edddmm or Wdddmm (e.g., E03559).',
        suggestionAr: 'استخدم صيغة خط الطول القياسية Edddmm أو Wdddmm (مثل E03559).',
      });
    }
  });

  const compactMatches = text.match(/\b([NS]\d{4})([EW]\d{5})\b/g) || [];
  compactMatches.forEach((pair, i) => {
    const lat = pair.slice(0, 5);
    const lon = pair.slice(5);
    if (!isValidLatitude(lat) || !isValidLongitude(lon)) {
      issues.push({
        id: `${idPrefix}-COORD-${i}`,
        severity: 'ERROR',
        code: 'INVALID_COORDINATES',
        ruleRef,
        token: pair,
        messageEn: `Invalid geographic position "${pair}" (lat 00–90°, lon 000–180°, min 00–59).`,
        messageAr: `الموقع الجغرافي "${pair}" غير صالح (خط العرض 00–90°، خط الطول 000–180°، الدقائق 00–59).`,
        suggestionEn: 'Correct coordinate degrees and minutes (e.g., N3145E03559).',
        suggestionAr: 'صحّح درجات ودقائق الإحداثيات (مثل N3145E03559).',
      });
    }
  });
}

function validateFlightLevelsInText(
  text: string,
  issues: ValidationIssue[],
  idPrefix: string,
  ruleRef: string
) {
  const flRegex = /\bFL(\d{3})(?:\/(?:FL)?(\d{3}))?\b/g;
  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = flRegex.exec(text)) !== null) {
    count++;
    const fl1 = parseInt(m[1], 10);
    const fl2 = m[2] ? parseInt(m[2], 10) : undefined;
    if (fl1 > 600 || (fl2 !== undefined && fl2 > 600)) {
      issues.push({
        id: `${idPrefix}-FL-MAX-${count}`,
        severity: 'ERROR',
        code: 'INVALID_FLIGHT_LEVEL',
        ruleRef,
        token: m[0],
        messageEn: `Flight level "${m[0]}" exceeds operational aviation range (FL000–FL600).`,
        messageAr: `مستوى الطيران "${m[0]}" يتجاوز النطاق التشغيلي للطيران (FL000–FL600).`,
        suggestionEn: 'Encode flight levels between FL000 and FL600.',
        suggestionAr: 'رمّز مستويات الطيران بين FL000 وFL600.',
      });
    } else if (fl2 !== undefined && fl2 <= fl1) {
      issues.push({
        id: `${idPrefix}-FL-ORD-${count}`,
        severity: 'ERROR',
        code: 'INVALID_FLIGHT_LEVEL_LAYER',
        ruleRef,
        token: m[0],
        messageEn: `Flight level layer "${m[0]}" top (${fl2}) must be strictly higher than base (${fl1}).`,
        messageAr: `طبقة مستوى الطيران "${m[0]}" يجب أن يكون حدها الأعلى (${fl2}) أكبر من قاعدتها (${fl1}).`,
        suggestionEn: 'Specify base/top in ascending order (e.g., FL280/360).',
        suggestionAr: 'حدد القاعدة/القمة بترتيب تصاعدي (مثل FL280/360).',
      });
    }
  }
}

function validateObsFcstTimesInText(
  text: string,
  issues: ValidationIssue[],
  idPrefix: string,
  ruleRef: string
) {
  const rx = /\b(OBS|FCST|REPORTED)\s+AT\s+(\d{4})(Z)?\b/g;
  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = rx.exec(text)) !== null) {
    count++;
    if (!isValidHHMM(m[2])) {
      issues.push({
        id: `${idPrefix}-AT-TIME-${count}`,
        severity: 'ERROR',
        code: 'INVALID_CLOCK_TIME',
        ruleRef,
        token: m[0],
        messageEn: `Invalid UTC clock time "${m[2]}" in "${m[0]}" (HH must be 00–23, MM 00–59).`,
        messageAr: `الوقت "${m[2]}" غير صالح في "${m[0]}" (الساعة 00–23 والدقيقة 00–59).`,
        suggestionEn: 'Correct HHMM to a valid UTC time.',
        suggestionAr: 'صحّح HHMM إلى وقت عالمي صالح.',
      });
    }
  }
}

function validateMovementTokens(
  text: string,
  issues: ValidationIssue[],
  idPrefix: string,
  ruleRef: string
) {
  const movOccurrences = text.match(/\bMOV\s+\S+(?:\s+\S+)?/g) || [];
  movOccurrences.forEach((rawMov, i) => {
    const validFull = /^MOV\s+(N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)(?:\s+(\d{1,3})(KT|KMH))?\b/.exec(rawMov);
    if (!validFull) {
      issues.push({
        id: `${idPrefix}-MOV-BAD-${i}`,
        severity: 'ERROR',
        code: 'INVALID_MOVEMENT_GROUP',
        ruleRef,
        token: rawMov,
        messageEn: `Invalid movement syntax "${rawMov}". Expected "MOV <16-point compass> [<speed>KT|KMH]".`,
        messageAr: `صيغة الحركة "${rawMov}" غير صحيحة؛ المتوقع "MOV <اتجاه البوصلة> [<السرعة>KT|KMH]".`,
        suggestionEn: 'Example: MOV NE 15KT or STNR.',
        suggestionAr: 'مثال: MOV NE 15KT أو STNR.',
      });
    } else if (validFull[2]) {
      const spd = parseInt(validFull[2], 10);
      const maxSpd = validFull[3] === 'KMH' ? 280 : 150;
      if (spd <= 0 || spd > maxSpd) {
        issues.push({
          id: `${idPrefix}-MOV-SPD-${i}`,
          severity: 'ERROR',
          code: 'INVALID_MOVEMENT_SPEED',
          ruleRef,
          token: rawMov,
          messageEn: `Movement speed "${validFull[2]}${validFull[3]}" is out of realistic meteorological range (1–${maxSpd} ${validFull[3]}).`,
          messageAr: `سرعة الحركة "${validFull[2]}${validFull[3]}" خارج النطاق الجوي المقبول.`,
          suggestionEn: 'Verify speed of movement.',
          suggestionAr: 'تحقق من سرعة حركة الظاهرة.',
        });
      }
    }
  });
}

function validateDtgFormat(dtg: string): boolean {
  const m = dtg.match(/^(\d{4})(\d{2})(\d{2})\/(\d{2})(\d{2})Z$/);
  if (!m) return false;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  const hour = parseInt(m[4], 10);
  const min = parseInt(m[5], 10);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour <= 23 && min <= 59;
}

export function validateSigmetOrAirmet(
  bodyText: string,
  kind: 'SIGMET' | 'AIRMET'
): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];
  const text = bodyText.replace(/\r\n/g, '\n').trim();
  const singleLine = text.replace(/\s+/g, ' ');
  const isCancel = new RegExp(`\\bCNL\\s+${kind}\\b`).test(singleLine);

  // Header regex: <FIR> (SIGMET|AIRMET) <seq> VALID <DDHHMM>/<DDHHMM> <MWO>-
  const headRegex = new RegExp(`^([A-Z]{4})\\s+(${kind})\\s+([A-Z0-9]{1,3})\\s+VALID\\s+(\\d{6})\\/(\\d{6})\\s+([A-Z]{4})-`);
  const hm = singleLine.match(headRegex);
  let headerFir = '';

  if (!hm) {
    issues.push({
      id: `${kind}-HEAD`,
      severity: 'ERROR',
      code: `${kind}_HEADER_FORMAT`,
      ruleRef: 'PANS-MET Appendix 7 Table A7-5',
      token: singleLine.slice(0, 48),
      messageEn: `Malformed ${kind} header. Expected: "<FIR_ICAO> ${kind} <seq> VALID <DDHHMM>/<DDHHMM> <MWO_ICAO>-".`,
      messageAr: `ترويسة ${kind} غير صحيحة. الصيغة المطلوبة: "<FIR_ICAO> ${kind} <seq> VALID <DDHHMM>/<DDHHMM> <MWO_ICAO>-".`,
      suggestionEn: `Example: OJAC ${kind} 1 VALID 110600/111000 OJAI-`,
      suggestionAr: `مثال: OJAC ${kind} 1 VALID 110600/111000 OJAI-`,
    });
  } else {
    const [, fir, typeWord, seq, vStart, vEnd, mwo] = hm;
    headerFir = fir;
    const mins = diffMinutesDDHHMM(vStart, vEnd);
    const isVaOrTc = kind === 'SIGMET' && (/\bVA\s+(ERUPTION|CLD)\b/.test(singleLine) || /\bTC\s+[A-Z]+\b/.test(singleLine));
    const maxMins = isVaOrTc ? 360 : 240;
    let timeOk = true;

    if (mins <= 0) {
      timeOk = false;
      issues.push({
        id: `${kind}-TIME-BAD`,
        severity: 'ERROR',
        code: 'INVALID_VALIDITY_DURATION',
        ruleRef: 'PANS-MET Ch. 6.4.2 / 6.5.2',
        token: `${vStart}/${vEnd}`,
        messageEn: `Invalid validity period "${vStart}/${vEnd}". End time must follow start time with valid DD (01–31), HH (00–23), MM (00–59).`,
        messageAr: `فترة الصلاحية "${vStart}/${vEnd}" غير صالحة؛ يجب أن تلي النهاية البداية بأوقات صالحة.`,
        suggestionEn: 'Verify DDHHMM/DDHHMM timestamps.',
        suggestionAr: 'تحقق من أوقات DDHHMM/DDHHMM.',
      });
    } else if (!isCancel && mins > maxMins) {
      timeOk = false;
      issues.push({
        id: `${kind}-TIME-MAX`,
        severity: 'ERROR',
        code: `${kind}_MAX_VALIDITY_EXCEEDED`,
        ruleRef: isVaOrTc ? 'PANS-MET Ch. 6.4.2.1 (VA/TC max 6h)' : 'PANS-MET Ch. 6.4.2.1 / 6.5.2.1 (max 4h)',
        token: `${vStart}/${vEnd}`,
        messageEn: `${kind} validity is ${(mins / 60).toFixed(1)} hours. Maximum allowed is ${maxMins / 60} hours${isVaOrTc ? ' for VA/TC SIGMET' : ''}.`,
        messageAr: `مدة صلاحية ${kind} هي ${(mins / 60).toFixed(1)} ساعة. الحد الأقصى المسموح هو ${maxMins / 60} ساعات${isVaOrTc ? ' لسيجمت الرماد البركاني/الأعاصير' : ''}.`,
        suggestionEn: `Reduce validity window to ≤ ${maxMins / 60} hours.`,
        suggestionAr: `قلّص فترة الصلاحية إلى ${maxMins / 60} ساعات أو أقل.`,
      });
    }

    tokens.push(
      { raw: fir, category: 'STATION', labelEn: 'ATS Unit / FIR Indicator', labelAr: 'مؤشر إقليم معلومات الطيران', meaningEn: `FIR/ATS unit ${fir}`, meaningAr: `إقليم معلومات الطيران ${fir}`, status: 'VALID' },
      { raw: `${typeWord} ${seq}`, category: 'HEADER', labelEn: `${kind} Sequence`, labelAr: `رقم تسلسل ${kind}`, meaningEn: `${kind} message sequence #${seq}`, meaningAr: `رسالة ${kind} رقم ${seq}`, status: 'VALID' },
      { raw: `VALID ${vStart}/${vEnd}`, category: 'TIME', labelEn: 'Validity Period', labelAr: 'فترة الصلاحية', meaningEn: `${vStart.slice(0, 2)}d ${vStart.slice(2, 4)}:${vStart.slice(4, 6)}Z to ${vEnd.slice(0, 2)}d ${vEnd.slice(2, 4)}:${vEnd.slice(4, 6)}Z`, meaningAr: `من اليوم ${vStart.slice(0, 2)} ${vStart.slice(2, 4)}:${vStart.slice(4, 6)}Z إلى اليوم ${vEnd.slice(0, 2)} ${vEnd.slice(2, 4)}:${vEnd.slice(4, 6)}Z`, status: timeOk ? 'VALID' : 'ERROR' },
      { raw: `${mwo}-`, category: 'STATION', labelEn: 'Issuing MWO', labelAr: 'مكتب مراقبة الأرصاد (MWO)', meaningEn: `Originating MWO ${mwo}`, meaningAr: `مكتب المراقبة المصدر ${mwo}`, status: 'VALID' }
    );
  }

  // FIR line check
  const firBodyMatch = singleLine.match(/-\s*([A-Z]{4})\s+([A-Z\s]+?)\s+(FIR\/UIR|FIR|UIR|CTA)\b/);
  if (!firBodyMatch) {
    issues.push({
      id: `${kind}-FIR-NAME`,
      severity: 'ERROR',
      code: 'MISSING_FIR_IDENTIFICATION',
      ruleRef: 'PANS-MET Table A7-5',
      messageEn: `Missing FIR/CTA identification after header hyphen (e.g., "OJAC AMMAN FIR").`,
      messageAr: `تعريف إقليم معلومات الطيران (FIR/CTA) مفقود بعد الشرطة (مثل "OJAC AMMAN FIR").`,
      suggestionEn: 'Include "<ICAO> <FIR NAME> FIR" immediately after the header hyphen.',
      suggestionAr: 'أدرج "<ICAO> <FIR NAME> FIR" مباشرة بعد شرطة الترويسة.',
    });
  } else {
    const firMatchesHeader = !headerFir || firBodyMatch[1] === headerFir;
    if (!firMatchesHeader) {
      issues.push({
        id: `${kind}-FIR-MISMATCH`,
        severity: 'ERROR',
        code: 'FIR_INDICATOR_MISMATCH',
        ruleRef: 'PANS-MET Table A7-5',
        token: firBodyMatch[1],
        messageEn: `Body FIR indicator "${firBodyMatch[1]}" does not match header ATS/FIR indicator "${headerFir}".`,
        messageAr: `مؤشر الإقليم في المتن "${firBodyMatch[1]}" لا يطابق مؤشر الإقليم في الترويسة "${headerFir}".`,
        suggestionEn: `Ensure both header and FIR line reference "${headerFir}".`,
        suggestionAr: `تأكد من تطابق رمز الإقليم في الترويسة والمتن.`,
      });
    }
    tokens.push({
      raw: `${firBodyMatch[1]} ${firBodyMatch[2].trim()} ${firBodyMatch[3]}`,
      category: 'SECTION',
      labelEn: 'FIR / Airspace',
      labelAr: 'إقليم معلومات الطيران',
      meaningEn: `${firBodyMatch[2].trim()} ${firBodyMatch[3]} (${firBodyMatch[1]})`,
      meaningAr: `${firBodyMatch[2].trim()} ${firBodyMatch[3]} (${firBodyMatch[1]})`,
      status: firMatchesHeader ? 'VALID' : 'ERROR',
    });
  }

  if (isCancel) {
    const cnlMatch = singleLine.match(new RegExp(`CNL\\s+${kind}\\s+([A-Z0-9]{1,3})\\s+(\\d{6})\\/(\\d{6})`));
    if (!cnlMatch) {
      issues.push({
        id: `${kind}-CNL-FMT`,
        severity: 'ERROR',
        code: 'INVALID_CNL_FORMAT',
        ruleRef: 'PANS-MET Table A7-5',
        messageEn: `Cancellation must specify "CNL ${kind} <seq> <DDHHMM>/<DDHHMM>".`,
        messageAr: `يجب أن تتبع صيغة الإلغاء "CNL ${kind} <seq> <DDHHMM>/<DDHHMM>".`,
        suggestionEn: `Example: CNL ${kind} 1 110600/111000`,
        suggestionAr: `مثال: CNL ${kind} 1 110600/111000`,
      });
    } else {
      const cnlMins = diffMinutesDDHHMM(cnlMatch[2], cnlMatch[3]);
      const cnlOk = cnlMins > 0;
      if (!cnlOk) {
        issues.push({
          id: `${kind}-CNL-TIME`,
          severity: 'ERROR',
          code: 'INVALID_CNL_VALIDITY',
          ruleRef: 'PANS-MET Table A7-5',
          token: `${cnlMatch[2]}/${cnlMatch[3]}`,
          messageEn: `Cancelled validity period "${cnlMatch[2]}/${cnlMatch[3]}" is invalid.`,
          messageAr: `فترة صلاحية الرسالة الملغاة "${cnlMatch[2]}/${cnlMatch[3]}" غير صالحة.`,
          suggestionEn: 'Verify the cancelled DDHHMM/DDHHMM timestamps.',
          suggestionAr: 'تحقق من أوقات DDHHMM/DDHHMM للرسالة الملغاة.',
        });
      }
      tokens.push({
        raw: cnlMatch[0],
        category: 'HEADER',
        labelEn: `${kind} Cancellation`,
        labelAr: `إلغاء ${kind}`,
        meaningEn: `Cancels ${kind} #${cnlMatch[1]} (${cnlMatch[2]}/${cnlMatch[3]})`,
        meaningAr: `يلغي ${kind} رقم ${cnlMatch[1]} (${cnlMatch[2]}/${cnlMatch[3]})`,
        status: cnlOk ? 'VALID' : 'ERROR',
      });
    }
    return { issues, tokens };
  }

  // Phenomenon validation
  const sigmetPhenoms = [
    /\b(OBSC|EMBD|FRQ|SQL)\s+TS(GR)?\b/,
    /\bTC\s+[A-Z]+\b/,
    /\bSEV\s+TURB\b/,
    /\bSEV\s+ICE(\s+\(FZRA\))?\b/,
    /\bSEV\s+MTW\b/,
    /\bHVY\s+(DS|SS)\b/,
    /\bVA\s+(ERUPTION|CLD)\b/,
    /\bRDOACT\s+CLD\b/,
  ];
  const airmetPhenoms = [
    /\bSFC\s+WIND\s+(\d{3})\/(\d{2,3})(KT|MPS)\b/,
    /\bSFC\s+VIS\s+(\d{4})M\b/,
    /\b(ISOL|OCNL)\s+TS(GR)?\b/,
    /\bMT\s+OBSC\b/,
    /\b(BKN|OVC)\s+CLD\b/,
    /\b(ISOL|OCNL|FRQ)\s+(CB|TCU)\b/,
    /\bMOD\s+(TURB|ICE|MTW)\b/,
  ];

  const list = kind === 'SIGMET' ? sigmetPhenoms : airmetPhenoms;
  const matchedPhenoms = list.map((r) => singleLine.match(r)?.[0]).filter(Boolean) as string[];

  if (matchedPhenoms.length === 0) {
    issues.push({
      id: `${kind}-PHENOM`,
      severity: 'ERROR',
      code: `MISSING_${kind}_PHENOMENON`,
      ruleRef: 'PANS-MET Table A7-5 & Ch. 6.4/6.5',
      messageEn: `No standard ICAO ${kind} phenomenon detected.`,
      messageAr: `لم يتم التعرف على أي ظاهرة ${kind} قياسية وفق إيكاو.`,
      suggestionEn:
        kind === 'SIGMET'
          ? 'Use one ICAO SIGMET phenomenon (e.g., EMBD TS, SQL TSGR, SEV TURB, SEV ICE, SEV MTW, HVY DS, HVY SS, VA CLD, RDOACT CLD).'
          : 'Use one ICAO AIRMET phenomenon (e.g., SFC WIND, SFC VIS, ISOL TS, MT OBSC, BKN CLD, MOD TURB, MOD ICE, MOD MTW).',
      suggestionAr:
        kind === 'SIGMET'
          ? 'استخدم ظاهرة SIGMET قياسية واحدة (مثل EMBD TS، SEV TURB، SEV ICE، HVY DS، HVY SS، VA CLD).'
          : 'استخدم ظاهرة AIRMET قياسية واحدة (مثل SFC WIND، SFC VIS، MOD TURB، MOD ICE، MT OBSC).',
    });
  } else {
    let phenomOk = matchedPhenoms.length === 1;
    if (matchedPhenoms.length > 1) {
      issues.push({
        id: `${kind}-MULTI-PHENOM`,
        severity: 'ERROR',
        code: 'MULTIPLE_PHENOMENA_FORBIDDEN',
        ruleRef: 'PANS-MET Ch. 6.4.4 / 6.5.4',
        token: matchedPhenoms.join(', '),
        messageEn: `Multiple phenomena detected (${matchedPhenoms.join(', ')}). A ${kind} message shall refer to ONLY ONE phenomenon.`,
        messageAr: `تم رصد أكثر من ظاهرة (${matchedPhenoms.join(', ')}). يجب أن تشير رسالة ${kind} إلى ظاهرة واحدة فقط.`,
        suggestionEn: `Issue separate ${kind} messages for each phenomenon.`,
        suggestionAr: `أصدر رسالة ${kind} مستقلة لكل ظاهرة.`,
      });
    }
    if (kind === 'SIGMET' && /\bTS(GR)?\b|\bTC\s+/.test(singleLine) && /\b(TURB|ICE)\b/.test(singleLine)) {
      phenomOk = false;
      issues.push({
        id: 'SIGMET-TS-TURB',
        severity: 'ERROR',
        code: 'TS_SIGMET_NO_TURB_ICE',
        ruleRef: 'PANS-MET Ch. 6.4.5',
        messageEn: 'SIGMET messages for thunderstorms (TS) or tropical cyclones (TC) shall NOT include references to associated turbulence or icing.',
        messageAr: 'رسائل SIGMET للعواصف الرعدية (TS) أو الأعاصير المدارية (TC) يُمنع فيها ذكر الاضطراب أو التجمد المصاحب.',
        suggestionEn: 'Remove references to TURB/ICE from TS/TC SIGMET.',
        suggestionAr: 'احذف أي إشارة إلى TURB أو ICE من سيجمت العواصف الرعدية.',
      });
    }
    // AIRMET quantitative thresholds (PANS-MET Ch. 6.5 & Table A7-5)
    if (kind === 'AIRMET') {
      const sw = singleLine.match(/\bSFC\s+WIND\s+(\d{3})\/(\d{2,3})(KT|MPS)\b/);
      if (sw) {
        const dir = parseInt(sw[1], 10);
        const spd = parseInt(sw[2], 10);
        const unit = sw[3];
        const minSpd = unit === 'MPS' ? 16 : 31;
        if (dir < 10 || dir > 360 || dir % 10 !== 0) {
          phenomOk = false;
          issues.push({
            id: 'AIRMET-WIND-DIR',
            severity: 'ERROR',
            code: 'AIRMET_WIND_DIR_INVALID',
            ruleRef: 'PANS-MET Table A7-5',
            token: sw[0],
            messageEn: `AIRMET surface wind direction "${sw[1]}" must be 010–360 in 10-degree increments.`,
            messageAr: `اتجاه الرياح السطحية "${sw[1]}" في AIRMET يجب أن يكون بين 010 و360 بمضاعفات 10 درجات.`,
            suggestionEn: 'Round wind direction to 010–360.',
            suggestionAr: 'قرّب اتجاه الرياح بين 010 و360.',
          });
        }
        if (spd < minSpd) {
          phenomOk = false;
          issues.push({
            id: 'AIRMET-WIND-THRESH',
            severity: 'ERROR',
            code: 'AIRMET_WIND_BELOW_THRESHOLD',
            ruleRef: 'PANS-MET Ch. 6.5 & Table A7-5',
            token: sw[0],
            messageEn: `AIRMET SFC WIND requires widespread mean wind speed > ${unit === 'MPS' ? '15 m/s' : '30 kt'} (found ${spd}${unit}).`,
            messageAr: `إصدار AIRMET للرياح السطحية يتطلب سرعة رياح تتجاوز ${unit === 'MPS' ? '15 م/ث' : '30 عقدة'} (الموجود ${spd}${unit}).`,
            suggestionEn: 'Issue AIRMET SFC WIND only when mean surface wind exceeds 30 kt (15 m/s).',
            suggestionAr: 'أصدر AIRMET للرياح السطحية فقط عند تجاوز السرعة 30 عقدة (15 م/ث).',
          });
        }
      }
      const sv = singleLine.match(/\bSFC\s+VIS\s+(\d{4})M\b/);
      if (sv) {
        const vM = parseInt(sv[1], 10);
        if (vM >= 5000 || !isValidVisibilityMeters(vM)) {
          phenomOk = false;
          issues.push({
            id: 'AIRMET-VIS-THRESH',
            severity: 'ERROR',
            code: 'AIRMET_VIS_INVALID',
            ruleRef: 'PANS-MET Ch. 6.5 & Table A7-5',
            token: sv[0],
            messageEn: `AIRMET SFC VIS requires visibility < 5000 m in valid ICAO steps (found ${sv[1]}M).`,
            messageAr: `إصدار AIRMET للرؤية السطحية يتطلب مدى رؤية أقل من 5000 م وبخطوات إيكاو قياسية (الموجود ${sv[1]}M).`,
            suggestionEn: 'Use valid visibility below 5000 m (e.g., 3000M).',
            suggestionAr: 'استخدم مدى رؤية صالحاً أقل من 5000 م (مثل 3000M).',
          });
        }
      }
    }
    tokens.push({
      raw: matchedPhenoms[0],
      category: 'WEATHER',
      labelEn: `${kind} Phenomenon`,
      labelAr: `ظاهرة ${kind}`,
      meaningEn: `Hazardous en-route phenomenon: ${matchedPhenoms[0]}`,
      meaningAr: `ظاهرة جوية خطرة على المسار: ${matchedPhenoms[0]}`,
      status: phenomOk ? 'VALID' : 'ERROR',
    });
  }

  // Observed / Forecast indicator
  const obsFcst = singleLine.match(/\b(OBS|FCST)(\s+AT\s+\d{4}Z)?\b/);
  if (!obsFcst) {
    issues.push({
      id: `${kind}-OBS-FCST`,
      severity: 'ERROR',
      code: 'MISSING_OBS_OR_FCST',
      ruleRef: 'PANS-MET Table A7-5',
      messageEn: `Missing mandatory "OBS [AT HHMMZ]" or "FCST [AT HHMMZ]" indicator.`,
      messageAr: `مؤشر "OBS [AT HHMMZ]" أو "FCST [AT HHMMZ]" الإلزامي مفقود.`,
      suggestionEn: 'Specify whether the phenomenon is observed (OBS AT HHMMZ) or forecast (FCST).',
      suggestionAr: 'حدد ما إذا كانت الظاهرة مرصودة (OBS AT HHMMZ) أو متوقعة (FCST).',
    });
  } else {
    const timePart = obsFcst[0].match(/(\d{4})Z/);
    const atOk = !timePart || isValidHHMM(timePart[1]);
    tokens.push({
      raw: obsFcst[0],
      category: 'TIME',
      labelEn: 'Observation / Forecast Basis',
      labelAr: 'أساس الرصد أو التنبؤ',
      meaningEn: obsFcst[0].startsWith('OBS') ? `Observed (${obsFcst[0]})` : `Forecast (${obsFcst[0]})`,
      meaningAr: obsFcst[0].startsWith('OBS') ? `مرصود (${obsFcst[0]})` : `متوقع (${obsFcst[0]})`,
      status: atOk ? 'VALID' : 'ERROR',
    });
  }

  // Validate coordinates, flight levels, OBS/FCST AT times, and movement syntax
  validateCoordinatesInText(singleLine, issues, kind, 'PANS-MET Table A7-5');
  validateFlightLevelsInText(singleLine, issues, kind, 'PANS-MET Table A7-5');
  validateObsFcstTimesInText(singleLine, issues, kind, 'PANS-MET Table A7-5');
  validateMovementTokens(singleLine, issues, kind, 'PANS-MET Table A7-5');

  // Movement & Intensity
  const mov = singleLine.match(/\b(STNR|MOV\s+(N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW)(\s+\d{1,3}(KT|KMH))?)\b/);
  const hasFcstPsn = /\bFCST\s+AT\s+\d{4}Z\b/.test(singleLine) && /\b(WI|N OF|S OF|E OF|W OF|ENTIRE FIR)\b/.test(singleLine);
  if (mov) {
    let movOk = true;
    if (mov[0].startsWith('MOV') && /\bOBS\b/.test(singleLine) && hasFcstPsn) {
      movOk = false;
      issues.push({
        id: `${kind}-MOV-FCST-CONFLICT`,
        severity: 'ERROR',
        code: 'MOV_WITH_FCST_POSITION',
        ruleRef: 'PANS-MET Table A7-5 Note 26',
        token: mov[0],
        messageEn: 'Do not include movement (MOV) when a forecast position (FCST AT HHMMZ ...) is already specified.',
        messageAr: 'لا يُدرج اتجاه الحركة (MOV) عند تحديد موقع متوقع (FCST AT HHMMZ ...).',
        suggestionEn: 'Use either MOV/STNR OR a forecast position (FCST AT ...), not both.',
        suggestionAr: 'استخدم إما MOV/STNR أو الموقع المتوقع FCST AT، وليس كليهما.',
      });
    }
    tokens.push({ raw: mov[0], category: 'WIND', labelEn: 'Movement', labelAr: 'الحركة', meaningEn: mov[0] === 'STNR' ? 'Stationary' : `Moving ${mov[0].slice(4)}`, meaningAr: mov[0] === 'STNR' ? 'ثابتة في مكانها' : `تتحرك ${mov[0].slice(4)}`, status: movOk ? 'VALID' : 'ERROR' });
  }

  const intens = singleLine.match(/\b(INTSF|WKN|NC)\b/);
  if (intens) {
    const mapEn: Record<string, string> = { INTSF: 'Intensifying', WKN: 'Weakening', NC: 'No change in intensity' };
    const mapAr: Record<string, string> = { INTSF: 'تشتد', WKN: 'تضعف', NC: 'دون تغير في الشدة' };
    tokens.push({ raw: intens[0], category: 'TREND', labelEn: 'Intensity Change', labelAr: 'تغير الشدة', meaningEn: mapEn[intens[0]], meaningAr: mapAr[intens[0]], status: 'VALID' });
  }

  return { issues, tokens };
}

export function validateGamet(bodyText: string): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];
  const text = bodyText.replace(/\r\n/g, '\n').trim();
  const singleLine = text.replace(/\s+/g, ' ');

  const hm = singleLine.match(/^([A-Z]{4})\s+GAMET\s+VALID\s+(\d{6})\/(\d{6})\s+([A-Z]{4})-/);
  if (!hm) {
    issues.push({
      id: 'GAMET-HEAD',
      severity: 'ERROR',
      code: 'GAMET_HEADER_FORMAT',
      ruleRef: 'PANS-MET Appendix 6 Table A6-1',
      messageEn: 'Malformed GAMET header. Expected: "<FIR_ICAO> GAMET VALID <DDHHMM>/<DDHHMM> <OFFICE_ICAO>-".',
      messageAr: 'ترويسة GAMET غير صحيحة. الصيغة المطلوبة: "<FIR_ICAO> GAMET VALID <DDHHMM>/<DDHHMM> <OFFICE_ICAO>-".',
      suggestionEn: 'Example: OJAC GAMET VALID 110600/111200 OJAI-',
      suggestionAr: 'مثال: OJAC GAMET VALID 110600/111200 OJAI-',
    });
  } else {
    const mins = diffMinutesDDHHMM(hm[2], hm[3]);
    const ok = mins > 0 && mins <= 360;
    if (!ok) {
      issues.push({
        id: 'GAMET-DUR',
        severity: 'ERROR',
        code: 'GAMET_VALIDITY_6H',
        ruleRef: 'PANS-MET Ch. 5.2.1.3',
        token: `${hm[2]}/${hm[3]}`,
        messageEn: `GAMET validity must be valid and ≤ 6 hours (found ${mins < 0 ? 'invalid timestamps' : `${(mins / 60).toFixed(1)}h`}).`,
        messageAr: `مدة صلاحية GAMET يجب أن تكون صالحة و≤ 6 ساعات.`,
        suggestionEn: 'Set GAMET validity to a 6-hour period (e.g., 0600–1200 UTC).',
        suggestionAr: 'اضبط صلاحية GAMET لمدة 6 ساعات (مثل 0600–1200 UTC).',
      });
    }
    tokens.push(
      { raw: `${hm[1]} GAMET`, category: 'HEADER', labelEn: 'GAMET Header', labelAr: 'ترويسة GAMET', meaningEn: `Area forecast for low-level flights (${hm[1]})`, meaningAr: `تنبؤ المنطقة للرحلات المنخفضة (${hm[1]})`, status: 'VALID' },
      { raw: `VALID ${hm[2]}/${hm[3]}`, category: 'TIME', labelEn: 'Validity (6h)', labelAr: 'الصلاحية (6 ساعات)', meaningEn: `${hm[2]} to ${hm[3]} UTC`, meaningAr: `من ${hm[2]} إلى ${hm[3]} UTC`, status: ok ? 'VALID' : 'ERROR' },
      { raw: `${hm[4]}-`, category: 'STATION', labelEn: 'Issuing Office', labelAr: 'مكتب الأرصاد المصدر', meaningEn: `Issued by ${hm[4]}`, meaningAr: `صادر عن ${hm[4]}`, status: 'VALID' }
    );
  }

  if (!/-\s*[A-Z]{4}\s+[A-Z\s]+?\s+(FIR\/UIR|FIR|UIR|CTA)\b/.test(singleLine)) {
    issues.push({
      id: 'GAMET-FIR',
      severity: 'ERROR',
      code: 'GAMET_MISSING_FIR',
      ruleRef: 'PANS-MET Table A6-1',
      messageEn: 'GAMET must include FIR identification after the header hyphen (e.g., "OJAC AMMAN FIR BLW FL100").',
      messageAr: 'يجب أن يتضمن GAMET تعريف إقليم معلومات الطيران بعد شرطة الترويسة (مثل "OJAC AMMAN FIR BLW FL100").',
      suggestionEn: 'Include "<ICAO> <FIR NAME> FIR BLW FL100".',
      suggestionAr: 'أدرج "<ICAO> <FIR NAME> FIR BLW FL100".',
    });
  }

  if (!/\bSECN\s+I\b/.test(singleLine)) {
    issues.push({
      id: 'GAMET-SECN1',
      severity: 'ERROR',
      code: 'GAMET_MISSING_SECN_I',
      ruleRef: 'PANS-MET Ch. 5.2.2 & Table A6-1',
      messageEn: 'GAMET must include "SECN I" (hazardous en-route low-level weather or "HAZARDOUS WX NIL").',
      messageAr: 'يجب أن يتضمن GAMET القسم "SECN I" (الطقس الخطر المنخفض أو "HAZARDOUS WX NIL").',
      suggestionEn: 'Add SECN I section.',
      suggestionAr: 'أضف القسم SECN I.',
    });
  } else {
    tokens.push({ raw: 'SECN I', category: 'SECTION', labelEn: 'Section I (Hazardous Wx)', labelAr: 'القسم الأول (الطقس الخطر)', meaningEn: 'Low-level hazardous phenomena / AIRMET criteria', meaningAr: 'ظواهر الطقس الخطر على الارتفاعات المنخفضة', status: 'VALID' });
  }

  if (!/\bSECN\s+II\b/.test(singleLine)) {
    issues.push({
      id: 'GAMET-SECN2',
      severity: 'ERROR',
      code: 'GAMET_MISSING_SECN_II',
      ruleRef: 'PANS-MET Ch. 5.2.2 & Table A6-1',
      messageEn: 'GAMET must include "SECN II" (PSYS, WIND/T, CLD, FZLVL, MNM QNH, VA).',
      messageAr: 'يجب أن يتضمن GAMET القسم "SECN II" (PSYS, WIND/T, CLD, FZLVL, MNM QNH, VA).',
      suggestionEn: 'Add SECN II with mandatory synoptic/upper-air elements.',
      suggestionAr: 'أضف القسم SECN II مع العناصر الإلزامية.',
    });
  } else {
    tokens.push({ raw: 'SECN II', category: 'SECTION', labelEn: 'Section II (Additional Info)', labelAr: 'القسم الثاني (معلومات إضافية)', meaningEn: 'Pressure systems, wind/temp, clouds, freezing level, min QNH', meaningAr: 'أنظمة الضغط، الرياح/الحرارة، السحب، مستوى التجمد، أدنى QNH', status: 'VALID' });
    const requiredSec2 = ['PSYS:', 'WIND/T:', 'CLD:', 'FZLVL:', 'MNM QNH:'];
    for (const req of requiredSec2) {
      const rx = new RegExp(`${req.replace('/', '\\/')}\\s*([^\\n]+)`);
      const m = text.match(rx);
      if (!singleLine.includes(req)) {
        issues.push({
          id: `GAMET-MISS-${req}`,
          severity: 'ERROR',
          code: 'GAMET_MISSING_SECN2_FIELD',
          ruleRef: 'PANS-MET Table A6-1',
          token: req,
          messageEn: `Section II is missing mandatory heading "${req}".`,
          messageAr: `القسم الثاني يفتقد العنوان الإلزامي "${req}".`,
          suggestionEn: `Include "${req}" inside SECN II.`,
          suggestionAr: `أدرج "${req}" داخل القسم SECN II.`,
        });
      } else if (!m || !m[1].replace(/=+$/, '').trim()) {
        issues.push({
          id: `GAMET-EMPTY-${req}`,
          severity: 'ERROR',
          code: 'GAMET_EMPTY_SECN2_FIELD',
          ruleRef: 'PANS-MET Table A6-1',
          token: req,
          messageEn: `Section II field "${req}" has no value.`,
          messageAr: `الحقل "${req}" في القسم الثاني فارغ دون قيمة.`,
          suggestionEn: `Provide forecast content after "${req}".`,
          suggestionAr: `أدخل قيمة التنبؤ بعد "${req}".`,
        });
      } else {
        let fieldOk = true;
        if (req === 'MNM QNH:') {
          const qm = m[1].match(/\b(\d{3,4})\s*HPA\b/);
          const qVal = qm ? parseInt(qm[1], 10) : NaN;
          if (!qm || qVal < 850 || qVal > 1100) {
            fieldOk = false;
            issues.push({
              id: 'GAMET-QNH-RANGE',
              severity: 'ERROR',
              code: 'GAMET_INVALID_MNM_QNH',
              ruleRef: 'PANS-MET Table A6-1',
              token: m[0].trim(),
              messageEn: `Invalid MNM QNH value "${m[1].trim()}". Expected 0850–1100HPA.`,
              messageAr: `قيمة MNM QNH "${m[1].trim()}" غير صالحة؛ المتوقع بين 0850 و1100HPA.`,
              suggestionEn: 'Example: MNM QNH: 1008HPA.',
              suggestionAr: 'مثال: MNM QNH: 1008HPA.',
            });
          }
        }
        if (req === 'WIND/T:') {
          const wMatches = m[1].match(/\b(\d{3})\/(\d{2,3})(KT|MPS)\b/g) || [];
          wMatches.forEach((wTok, wi) => {
            const wm = wTok.match(/^(\d{3})\/(\d{2,3})(KT|MPS)$/)!;
            const dir = parseInt(wm[1], 10);
            const spd = parseInt(wm[2], 10);
            if (dir < 10 || dir > 360 || dir % 10 !== 0 || spd > 250) {
              fieldOk = false;
              issues.push({
                id: `GAMET-WIND-${wi}`,
                severity: 'ERROR',
                code: 'GAMET_INVALID_UPPER_WIND',
                ruleRef: 'PANS-MET Table A6-1',
                token: wTok,
                messageEn: `Invalid upper-level wind "${wTok}" in WIND/T (direction must be 010–360 step 10, speed ≤ 250).`,
                messageAr: `الرياح العلوية "${wTok}" في WIND/T غير صالحة (الاتجاه 010–360 بمضاعفات 10).`,
                suggestionEn: 'Correct upper wind format ddd/ffKT.',
                suggestionAr: 'صحّح صيغة الرياح العلوية ddd/ffKT.',
              });
            }
          });
        }
        tokens.push({ raw: req, category: 'SYNOP_GROUP', labelEn: `GAMET ${req.replace(':', '')}`, labelAr: `عنصر ${req.replace(':', '')}`, meaningEn: m[1].trim(), meaningAr: m[1].trim(), status: fieldOk ? 'VALID' : 'ERROR' });
      }
    }
  }

  validateCoordinatesInText(singleLine, issues, 'GAMET', 'PANS-MET Table A6-1');
  validateFlightLevelsInText(singleLine, issues, 'GAMET', 'PANS-MET Table A6-1');
  validateMovementTokens(singleLine, issues, 'GAMET', 'PANS-MET Table A6-1');

  return { issues, tokens };
}

export function validateLocalMetReport(bodyText: string): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];
  const singleLine = bodyText.replace(/\s+/g, ' ').replace(/=+$/, '').trim();

  const hm = singleLine.match(/^(MET REPORT|SPECIAL)\s+([A-Z]{4})\s+(\d{6})Z\b/);
  if (!hm) {
    issues.push({
      id: 'LOCAL-HEAD',
      severity: 'ERROR',
      code: 'LOCAL_REPORT_HEADER',
      ruleRef: 'PANS-MET Appendix 2 Table A2-1',
      messageEn: 'Local report must start with "MET REPORT <ICAO> <DDHHMMZ>" or "SPECIAL <ICAO> <DDHHMMZ>".',
      messageAr: 'يجب أن يبدأ التقرير المحلي بـ "MET REPORT <ICAO> <DDHHMMZ>" أو "SPECIAL <ICAO> <DDHHMMZ>".',
      suggestionEn: 'Example: MET REPORT OJAI 110600Z WIND 270/10KT VIS 10KM CLD FEW 3000FT T22 DP09 QNH 1015HPA NOSIG',
      suggestionAr: 'مثال: MET REPORT OJAI 110600Z WIND 270/10KT VIS 10KM CLD FEW 3000FT T22 DP09 QNH 1015HPA NOSIG',
    });
  } else {
    const timeOk = isValidDDHHMM(hm[3]);
    if (!timeOk) {
      issues.push({
        id: 'LOCAL-TIME-VAL',
        severity: 'ERROR',
        code: 'LOCAL_INVALID_OBS_TIME',
        ruleRef: 'PANS-MET Table A2-1',
        token: `${hm[3]}Z`,
        messageEn: `Invalid observation timestamp "${hm[3]}Z" (DD 01–31, HH 00–23, MM 00–59).`,
        messageAr: `وقت الرصد "${hm[3]}Z" غير صالح (اليوم 01–31، الساعة 00–23، الدقيقة 00–59).`,
        suggestionEn: 'Correct DDHHMMZ to a valid UTC timestamp.',
        suggestionAr: 'صحّح DDHHMMZ إلى وقت عالمي صالح.',
      });
    }
    tokens.push(
      { raw: hm[1], category: 'HEADER', labelEn: 'Local Report Type', labelAr: 'نوع التقرير المحلي', meaningEn: hm[1] === 'MET REPORT' ? 'Local routine report (ATS/Aerodrome)' : 'Local special report (ATS/Aerodrome)', meaningAr: hm[1] === 'MET REPORT' ? 'تقرير محلي روتيني لوحدات الحركة الجوية' : 'تقرير محلي خاص لوحدات الحركة الجوية', status: 'VALID' },
      { raw: hm[2], category: 'STATION', labelEn: 'ICAO Aerodrome', labelAr: 'مؤشر المطار', meaningEn: `Aerodrome ${hm[2]}`, meaningAr: `المطار ${hm[2]}`, status: 'VALID' },
      { raw: `${hm[3]}Z`, category: 'TIME', labelEn: 'Observation Time', labelAr: 'وقت الرصد', meaningEn: `Day ${hm[3].slice(0, 2)} at ${hm[3].slice(2, 4)}:${hm[3].slice(4, 6)} UTC`, meaningAr: `اليوم ${hm[3].slice(0, 2)} الساعة ${hm[3].slice(2, 4)}:${hm[3].slice(4, 6)} UTC`, status: timeOk ? 'VALID' : 'ERROR' }
    );
  }

  // Wind check
  const windM = singleLine.match(/\bWIND\s+(?:RWY\s+(\d{2})([LCR])?\s+)?(?:(CALM)|VRB\s+(\d{1,2})(KT|MPS)|(\d{3})\/(\d{1,3})(KT|MPS)(?:\s+MAX(\d{1,3}))?)\b/);
  if (!windM) {
    issues.push({
      id: 'LOCAL-MISS-WIND',
      severity: 'ERROR',
      code: 'LOCAL_MISSING_WIND',
      ruleRef: 'PANS-MET Table A2-1',
      messageEn: 'Missing or improperly formatted mandatory element: Surface Wind (2-min mean).',
      messageAr: 'عنصر إلزامي مفقود أو غير صحيح الصياغة: الرياح السطحية (متوسط دقيقتين).',
      suggestionEn: 'Format as WIND [RWY nn] ddd/ffKT, WIND CALM, or WIND VRB ffKT.',
      suggestionAr: 'الصيغة: WIND [RWY nn] ddd/ffKT أو WIND CALM أو WIND VRB ffKT.',
    });
  } else {
    let wOk = true;
    if (windM[1]) {
      const rwy = parseInt(windM[1], 10);
      if (rwy < 1 || rwy > 36) {
        wOk = false;
        issues.push({
          id: 'LOCAL-WIND-RWY',
          severity: 'ERROR',
          code: 'LOCAL_INVALID_RUNWAY',
          ruleRef: 'PANS-MET Table A2-1',
          token: `RWY ${windM[1]}${windM[2] || ''}`,
          messageEn: `Invalid runway number "${windM[1]}" in local wind group (must be 01–36).`,
          messageAr: `رقم المدرج "${windM[1]}" غير صالح في مجموعة الرياح (يجب أن يكون 01–36).`,
          suggestionEn: 'Use a valid runway designator 01–36.',
          suggestionAr: 'استخدم رقم مدرج صالحاً بين 01 و36.',
        });
      }
    }
    if (windM[6]) {
      const dir = parseInt(windM[6], 10);
      const spd = parseInt(windM[7], 10);
      const maxG = windM[9] ? parseInt(windM[9], 10) : undefined;
      if (dir < 10 || dir > 360 || dir % 10 !== 0) {
        wOk = false;
        issues.push({
          id: 'LOCAL-WIND-DIR',
          severity: 'ERROR',
          code: 'LOCAL_WIND_DIR_INVALID',
          ruleRef: 'PANS-MET Table A2-1',
          token: windM[0],
          messageEn: `Local report wind direction "${windM[6]}" must be 010–360 in 10-degree steps.`,
          messageAr: `اتجاه الرياح "${windM[6]}" في التقرير المحلي يجب أن يكون بين 010 و360 بمضاعفات 10 درجات.`,
          suggestionEn: 'Correct wind direction (use WIND CALM for 0 kt).',
          suggestionAr: 'صحّح اتجاه الرياح (واستخدم WIND CALM للرياح الساكنة).',
        });
      }
      if (spd === 0) {
        wOk = false;
        issues.push({
          id: 'LOCAL-WIND-CALM',
          severity: 'ERROR',
          code: 'LOCAL_WIND_USE_CALM',
          ruleRef: 'PANS-MET Table A2-1',
          token: windM[0],
          messageEn: 'Zero wind speed in local report must be encoded as "WIND CALM".',
          messageAr: 'الرياح الساكنة في التقرير المحلي يجب ترميزها بـ "WIND CALM".',
          suggestionEn: 'Replace with WIND CALM.',
          suggestionAr: 'استبدلها بـ WIND CALM.',
        });
      }
      if (maxG !== undefined && maxG <= spd) {
        wOk = false;
        issues.push({
          id: 'LOCAL-WIND-GUST',
          severity: 'ERROR',
          code: 'LOCAL_WIND_GUST_LOW',
          ruleRef: 'PANS-MET Table A2-1',
          token: windM[0],
          messageEn: `Maximum wind gust (${maxG}) must exceed mean speed (${spd}).`,
          messageAr: `سرعة الهبات القصوى (${maxG}) يجب أن تكون أكبر من السرعة المتوسطة (${spd}).`,
          suggestionEn: 'Verify gust value.',
          suggestionAr: 'تحقق من قيمة الهبات.',
        });
      }
    }
    tokens.push({ raw: windM[0], category: 'WIND', labelEn: 'Surface Wind (2-min mean)', labelAr: 'الرياح السطحية (متوسط دقيقتين)', meaningEn: windM[0], meaningAr: windM[0], status: wOk ? 'VALID' : 'ERROR' });
  }

  // Visibility or CAVOK
  const hasCavok = /\bCAVOK\b/.test(singleLine);
  const visM = singleLine.match(/\bVIS\s+(?:RWY\s+\d{2}[LCR]?\s+)?(\d+)(KM|M)\b/);
  const cldPresent = /\b(CLD|NSC|NCD|VER VIS)\b/.test(singleLine);

  if (!hasCavok && !visM) {
    issues.push({
      id: 'LOCAL-MISS-VIS_OR_CAVOK',
      severity: 'ERROR',
      code: 'LOCAL_MISSING_VIS_OR_CAVOK',
      ruleRef: 'PANS-MET Table A2-1',
      messageEn: 'Missing or improperly formatted mandatory element: Visibility / CAVOK.',
      messageAr: 'عنصر إلزامي مفقود أو غير صحيح الصياغة: مدى الرؤية / CAVOK.',
      suggestionEn: 'Include VIS nnnnM, VIS nKM (e.g., VIS 10KM), or CAVOK.',
      suggestionAr: 'أدرج VIS nnnnM أو VIS nKM (مثل VIS 10KM) أو CAVOK.',
    });
  } else if (hasCavok) {
    let cavOk = true;
    if (visM || cldPresent) {
      cavOk = false;
      issues.push({
        id: 'LOCAL-CAVOK-CONFLICT',
        severity: 'ERROR',
        code: 'LOCAL_CAVOK_CONFLICT',
        ruleRef: 'PANS-MET Table A2-1',
        token: 'CAVOK',
        messageEn: 'CAVOK cannot be combined with VIS or CLD/NSC groups in a local report.',
        messageAr: 'لا يجوز الجمع بين CAVOK ومجموعات VIS أو CLD/NSC في التقرير المحلي.',
        suggestionEn: 'Remove CAVOK or omit VIS/CLD.',
        suggestionAr: 'احذف CAVOK أو احذف VIS/CLD.',
      });
    }
    tokens.push({ raw: 'CAVOK', category: 'VISIBILITY', labelEn: 'CAVOK', labelAr: 'CAVOK', meaningEn: 'Visibility ≥ 10 km, no significant weather/clouds', meaningAr: 'رؤية ≥ 10 كم ولا سحب أو طقس مهم', status: cavOk ? 'VALID' : 'ERROR' });
  } else if (visM) {
    const val = parseInt(visM[1], 10);
    const unit = visM[2];
    let vOk = true;
    if (unit === 'KM') {
      if (val < 5 || val > 10) {
        vOk = false;
        issues.push({
          id: 'LOCAL-VIS-KM',
          severity: 'ERROR',
          code: 'LOCAL_VIS_KM_RANGE',
          ruleRef: 'PANS-MET Ch. 2.2.2.4 & Table A2-1',
          token: visM[0],
          messageEn: `Visibility in kilometres "${visM[0]}" must be 5KM–10KM (use metres M below 5000 m).`,
          messageAr: `مدى الرؤية بالكيلومتر "${visM[0]}" يجب أن يكون بين 5KM و10KM (استخدم الأمتار M لما دون 5000 م).`,
          suggestionEn: 'Use VIS 5KM–10KM or VIS <metres>M.',
          suggestionAr: 'استخدم VIS 5KM–10KM أو VIS <أمتار>M.',
        });
      }
    } else if (val >= 5000 || !isValidVisibilityMeters(val)) {
      vOk = false;
      issues.push({
        id: 'LOCAL-VIS-M',
        severity: 'ERROR',
        code: 'LOCAL_VIS_M_INVALID',
        ruleRef: 'PANS-MET Ch. 2.2.2.4 & Table A2-1',
        token: visM[0],
        messageEn: `Visibility in metres "${visM[0]}" must be < 5000M in valid ICAO increments (≥ 5 km uses KM).`,
        messageAr: `مدى الرؤية بالأمتار "${visM[0]}" يجب أن يكون أقل من 5000M وبخطوات إيكاو قياسية.`,
        suggestionEn: 'Round down to valid ICAO step (50 m <800 m; 100 m 800–4900 m) or use KM for ≥5 km.',
        suggestionAr: 'قرّب للأسفل لخطوة إيكاو قياسية أو استخدم KM لمسافة 5 كم فأكثر.',
      });
    }
    tokens.push({ raw: visM[0], category: 'VISIBILITY', labelEn: 'Visibility', labelAr: 'مدى الرؤية', meaningEn: visM[0], meaningAr: visM[0], status: vOk ? 'VALID' : 'ERROR' });
  }

  // Cloud check if CLD is present
  if (!hasCavok && /\bCLD\b/.test(singleLine)) {
    const cldM = singleLine.match(/\bCLD\s+(?:RWY\s+\d{2}[LCR]?\s+)?(?:NSC|NCD|(?:FEW|SCT|BKN|OVC)\s+(\d{2,5})(FT|M)(?:\s+(?:CB|TCU))?)\b/);
    if (!cldM) {
      issues.push({
        id: 'LOCAL-CLD-FMT',
        severity: 'ERROR',
        code: 'LOCAL_CLOUD_FORMAT',
        ruleRef: 'PANS-MET Table A2-1',
        messageEn: 'Malformed CLD group in local report. Expected "CLD (FEW|SCT|BKN|OVC) <height>(FT|M) [CB|TCU]" or "NSC".',
        messageAr: 'مجموعة السحب CLD غير صحيحة في التقرير المحلي. المتوقع "CLD (FEW|SCT|BKN|OVC) <الارتفاع>(FT|M)" أو NSC.',
        suggestionEn: 'Example: CLD FEW 3000FT or NSC.',
        suggestionAr: 'مثال: CLD FEW 3000FT أو NSC.',
      });
    } else {
      let cOk = true;
      if (cldM[1]) {
        const h = parseInt(cldM[1], 10);
        const maxH = cldM[2] === 'M' ? 8000 : 25000;
        if (h > maxH) {
          cOk = false;
          issues.push({
            id: 'LOCAL-CLD-HT',
            severity: 'ERROR',
            code: 'LOCAL_CLOUD_HEIGHT_RANGE',
            ruleRef: 'PANS-MET Table A2-5',
            token: cldM[0],
            messageEn: `Cloud base height ${h}${cldM[2]} exceeds realistic aerodrome range (≤ ${maxH}${cldM[2]}).`,
            messageAr: `ارتفاع قاعدة السحب ${h}${cldM[2]} يتجاوز النطاق التشغيلي للمطار.`,
            suggestionEn: 'Verify cloud base height in FT or M.',
            suggestionAr: 'تحقق من ارتفاع قاعدة السحب بوحدة FT أو M.',
          });
        }
      }
      tokens.push({ raw: cldM[0], category: 'CLOUD', labelEn: 'Cloud Group', labelAr: 'السحب', meaningEn: cldM[0], meaningAr: cldM[0], status: cOk ? 'VALID' : 'ERROR' });
    }
  }

  // Temperature & Dewpoint check
  const tempM = singleLine.match(/\bT(MS)?(\d{2})\s+DP(MS)?(\d{2})\b/);
  if (!tempM) {
    issues.push({
      id: 'LOCAL-MISS-TEMP',
      severity: 'ERROR',
      code: 'LOCAL_MISSING_TEMP',
      ruleRef: 'PANS-MET Table A2-1',
      messageEn: 'Missing or improperly formatted mandatory element: Air Temp & Dewpoint (T[MS]nn DP[MS]nn).',
      messageAr: 'عنصر إلزامي مفقود أو غير صحيح الصياغة: الحرارة ونقطة الندى (T[MS]nn DP[MS]nn).',
      suggestionEn: 'Example: T21 DP09 or TMS02 DPMS05.',
      suggestionAr: 'مثال: T21 DP09 أو TMS02 DPMS05.',
    });
  } else {
    const tVal = (tempM[1] ? -1 : 1) * parseInt(tempM[2], 10);
    const dpVal = (tempM[3] ? -1 : 1) * parseInt(tempM[4], 10);
    let tOk = true;
    if (dpVal > tVal) {
      tOk = false;
      issues.push({
        id: 'LOCAL-TD-GT-T',
        severity: 'ERROR',
        code: 'DEWPOINT_EXCEEDS_TEMP',
        ruleRef: 'PANS-MET Ch. 2.2.6 & Meteorological Physics',
        token: tempM[0],
        messageEn: `Dewpoint (${dpVal}°C) cannot exceed air temperature (${tVal}°C) in "${tempM[0]}".`,
        messageAr: `نقطة الندى (${dpVal}°م) لا يمكن أن تتجاوز درجة حرارة الهواء (${tVal}°م) في "${tempM[0]}".`,
        suggestionEn: 'Ensure DP ≤ T.',
        suggestionAr: 'تأكد من أن نقطة الندى ≤ درجة الحرارة.',
      });
    }
    if (tVal < -80 || tVal > 60 || dpVal < -80 || dpVal > 60) {
      tOk = false;
      issues.push({
        id: 'LOCAL-TEMP-RANGE',
        severity: 'ERROR',
        code: 'TEMP_OUT_OF_RANGE',
        ruleRef: 'PANS-MET Table A2-5',
        token: tempM[0],
        messageEn: `Temperature "${tempM[0]}" outside ICAO operational range (-80°C to +60°C).`,
        messageAr: `درجة الحرارة "${tempM[0]}" خارج النطاق التشغيلي لإيكاو (-80°م إلى +60°م).`,
        suggestionEn: 'Verify temperature and dewpoint values.',
        suggestionAr: 'تحقق من قيم الحرارة ونقطة الندى.',
      });
    }
    tokens.push({ raw: tempM[0], category: 'TEMP', labelEn: 'Air Temp & Dewpoint', labelAr: 'الحرارة ونقطة الندى', meaningEn: `Air ${tVal}°C / Dewpoint ${dpVal}°C`, meaningAr: `الهواء ${tVal}°م / نقطة الندى ${dpVal}°م`, status: tOk ? 'VALID' : 'ERROR' });
  }

  // QNH check
  const qnhM = singleLine.match(/\bQNH\s+(\d{4})HPA\b/);
  if (!qnhM) {
    issues.push({
      id: 'LOCAL-MISS-QNH',
      severity: 'ERROR',
      code: 'LOCAL_MISSING_QNH',
      ruleRef: 'PANS-MET Table A2-1',
      messageEn: 'Missing or improperly formatted mandatory element: QNH Pressure (QNH nnnnHPA).',
      messageAr: 'عنصر إلزامي مفقود أو غير صحيح الصياغة: الضغط QNH (بصيغة QNH nnnnHPA).',
      suggestionEn: 'Example: QNH 1016HPA.',
      suggestionAr: 'مثال: QNH 1016HPA.',
    });
  } else {
    const hpa = parseInt(qnhM[1], 10);
    const qOk = hpa >= 850 && hpa <= 1100;
    if (!qOk) {
      issues.push({
        id: 'LOCAL-QNH-RANGE',
        severity: 'ERROR',
        code: 'QNH_OUT_OF_RANGE',
        ruleRef: 'PANS-MET Table A2-5',
        token: qnhM[0],
        messageEn: `QNH ${hpa} hPa in "${qnhM[0]}" is outside ICAO operational range (0850–1100 hPa).`,
        messageAr: `الضغط QNH (${hpa} هكتوباسكال) خارج النطاق التشغيلي لإيكاو (0850–1100 هكتوباسكال).`,
        suggestionEn: 'Verify QNH barometric reading.',
        suggestionAr: 'تحقق من قراءة الضغط QNH.',
      });
    }
    tokens.push({ raw: qnhM[0], category: 'PRESSURE', labelEn: 'QNH Pressure (HPA)', labelAr: 'الضغط QNH (هكتوباسكال)', meaningEn: `QNH ${hpa} hPa`, meaningAr: `الضغط ${hpa} هكتوباسكال`, status: qOk ? 'VALID' : 'ERROR' });
  }

  // Check nothing invalid follows NOSIG
  const nosigAfter = singleLine.match(/\bNOSIG\s+(.+)$/);
  if (nosigAfter) {
    issues.push({
      id: 'LOCAL-AFTER-NOSIG',
      severity: 'ERROR',
      code: 'TOKENS_AFTER_NOSIG',
      ruleRef: 'PANS-MET Table A2-1',
      token: nosigAfter[1],
      messageEn: `Unexpected content "${nosigAfter[1]}" after NOSIG.`,
      messageAr: `محتوى غير متوقع "${nosigAfter[1]}" بعد NOSIG.`,
      suggestionEn: 'Remove tokens following NOSIG.',
      suggestionAr: 'احذف أي رموز تلي NOSIG.',
    });
  }

  const localStation = hm?.[2];
  const hasLocalTrend = /\b(NOSIG|BECMG|TEMPO)\b/.test(singleLine);
  if (localStation && ['OJAI', 'OJAM', 'OJAQ'].includes(localStation) && !/\bAUTO\b/.test(singleLine) && !hasLocalTrend) {
    issues.push({
      id: `LOCAL-JMD-TREND-${localStation}`,
      severity: 'ERROR',
      code: 'MISSING_JMD_TREND',
      ruleRef: 'ICAO Annex 3 Ch. 6.3 / PANS-MET Ch. 4.2 / JMD AIP GEN 3.5',
      token: localStation,
      messageEn: `Missing mandatory 2-hour Trend forecast (NOSIG, BECMG, or TEMPO) for JMD international aerodrome ${localStation}.`,
      messageAr: `تنبؤ الاتجاه الإلزامي (NOSIG أو BECMG أو TEMPO) مفقود للتقرير المحلي لمطار الأردن الدولي ${localStation}.`,
      suggestionEn: 'Append NOSIG or a valid BECMG/TEMPO trend forecast at the end of the report.',
      suggestionAr: 'أضف NOSIG أو تنبؤ اتجاه BECMG/TEMPO صالحاً في نهاية التقرير.',
    });
  }

  return { issues, tokens };
}

export function validateWarningOrAdvisory(
  bodyText: string,
  type: ConcreteReportType
): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];
  const text = bodyText.replace(/\r\n/g, '\n').trim();
  const singleLine = text.replace(/\s+/g, ' ').replace(/=+$/, '').trim();

  if (type === 'AD_WRNG') {
    const m = singleLine.match(/^([A-Z]{4})\s+AD\s+WRNG\s+(\d{1,2})\s+VALID\s+(\d{6})\/(\d{6})\b/);
    let bodyAfterHead = '';
    if (!m) {
      issues.push({
        id: 'ADWRNG-HEAD',
        severity: 'ERROR',
        code: 'AD_WRNG_HEADER',
        ruleRef: 'PANS-MET Appendix 7 Table A7-6',
        messageEn: 'Aerodrome warning must begin with "<ICAO> AD WRNG <n> VALID <DDHHMM>/<DDHHMM> ...".',
        messageAr: 'يجب أن يبدأ تحذير المطار بـ "<ICAO> AD WRNG <n> VALID <DDHHMM>/<DDHHMM> ...".',
        suggestionEn: 'Example: OJAI AD WRNG 1 VALID 110900/111500 SFC WSPD 25KT MAX 40 FROM 260 FCST NC',
        suggestionAr: 'مثال: OJAI AD WRNG 1 VALID 110900/111500 SFC WSPD 25KT MAX 40 FROM 260 FCST NC',
      });
    } else {
      bodyAfterHead = singleLine.slice(m[0].length).trim();
      const mins = diffMinutesDDHHMM(m[3], m[4]);
      const validOk = mins > 0 && mins <= 1440;
      if (!validOk) {
        issues.push({
          id: 'ADWRNG-TIME',
          severity: 'ERROR',
          code: 'AD_WRNG_INVALID_VALIDITY',
          ruleRef: 'PANS-MET Table A7-6',
          token: `${m[3]}/${m[4]}`,
          messageEn: `Invalid aerodrome warning validity "${m[3]}/${m[4]}" (timestamps must be valid UTC and duration 0–24h).`,
          messageAr: `فترة صلاحية تحذير المطار "${m[3]}/${m[4]}" غير صالحة (يجب أن تكون أوقاتاً صحيحة ولمدة حتى 24 ساعة).`,
          suggestionEn: 'Verify DDHHMM/DDHHMM start and end times.',
          suggestionAr: 'تحقق من أوقات البداية والنهاية DDHHMM/DDHHMM.',
        });
      }
      tokens.push(
        { raw: m[1], category: 'STATION', labelEn: 'Aerodrome', labelAr: 'المطار', meaningEn: `Aerodrome ${m[1]}`, meaningAr: `المطار ${m[1]}`, status: 'VALID' },
        { raw: `AD WRNG ${m[2]}`, category: 'HEADER', labelEn: 'Aerodrome Warning', labelAr: 'تحذير مطار', meaningEn: `Warning sequence #${m[2]}`, meaningAr: `تحذير مطار رقم ${m[2]}`, status: 'VALID' },
        { raw: `VALID ${m[3]}/${m[4]}`, category: 'TIME', labelEn: 'Validity Period', labelAr: 'فترة الصلاحية', meaningEn: `${m[3]} to ${m[4]} UTC`, meaningAr: `من ${m[3]} إلى ${m[4]} UTC`, status: validOk ? 'VALID' : 'ERROR' }
      );
    }

    const isCnl = /\bCNL\s+AD\s+WRNG\s+\d{1,2}\s+\d{6}\/\d{6}\b/.test(bodyAfterHead || singleLine);
    if (!isCnl) {
      const phenomRx = /\b(TC\b|TS\b|GR\b|SN\b|FZRA\b|FZDZ\b|RIME\b|SS\b|DS\b|SFC\s+WSPD\b|SQ\b|FROST\b|VA\b|TSUNAMI\b|TOX\s+CHEM\b|SA\b)/;
      if (!phenomRx.test(bodyAfterHead || singleLine)) {
        issues.push({
          id: 'ADWRNG-PHENOM',
          severity: 'ERROR',
          code: 'AD_WRNG_MISSING_PHENOMENON',
          ruleRef: 'PANS-MET Table A7-6',
          messageEn: 'Aerodrome warning must specify a recognized ICAO warning phenomenon (e.g., SFC WSPD, TS, DS, SS, GR, SN, FZRA, SQ, FROST, VA).',
          messageAr: 'يجب أن يحدد تحذير المطار ظاهرة تحذير قياسية وفق إيكاو (مثل SFC WSPD أو TS أو DS أو SS أو GR أو SN أو SQ).',
          suggestionEn: 'Include a valid Table A7-6 phenomenon or CNL AD WRNG.',
          suggestionAr: 'أدرج ظاهرة قياسية من جدول A7-6 أو CNL AD WRNG.',
        });
      }
      const wspdM = singleLine.match(/\bSFC\s+WSPD\s+(\d{1,3})(KT|MPS)(?:\s+MAX\s*(\d{1,3}))?(?:\s+FROM\s+(\d{3}))?\b/);
      if (wspdM) {
        const mean = parseInt(wspdM[1], 10);
        const max = wspdM[3] ? parseInt(wspdM[3], 10) : undefined;
        const dir = wspdM[4] ? parseInt(wspdM[4], 10) : undefined;
        if (max !== undefined && max <= mean) {
          issues.push({
            id: 'ADWRNG-MAX-LOW',
            severity: 'ERROR',
            code: 'AD_WRNG_MAX_BELOW_MEAN',
            ruleRef: 'PANS-MET Table A7-6',
            token: wspdM[0],
            messageEn: `Aerodrome warning MAX wind (${max}) must exceed mean SFC WSPD (${mean}).`,
            messageAr: `السرعة القصوى MAX (${max}) في تحذير المطار يجب أن تفوق السرعة المتوسطة (${mean}).`,
            suggestionEn: 'Verify SFC WSPD and MAX values.',
            suggestionAr: 'تحقق من قيم SFC WSPD وMAX.',
          });
        }
        if (dir !== undefined && (dir < 10 || dir > 360 || dir % 10 !== 0)) {
          issues.push({
            id: 'ADWRNG-DIR',
            severity: 'ERROR',
            code: 'AD_WRNG_DIR_INVALID',
            ruleRef: 'PANS-MET Table A7-6',
            token: `FROM ${wspdM[4]}`,
            messageEn: `Wind direction "${wspdM[4]}" must be 010–360 in 10-degree increments.`,
            messageAr: `اتجاه الرياح "${wspdM[4]}" يجب أن يكون بين 010 و360 بمضاعفات 10 درجات.`,
            suggestionEn: 'Use valid wind direction 010–360.',
            suggestionAr: 'استخدم اتجاه رياح صالحاً بين 010 و360.',
          });
        }
      }
      if (!/\b(OBS|FCST)\b/.test(bodyAfterHead || singleLine)) {
        issues.push({
          id: 'ADWRNG-STATUS',
          severity: 'ERROR',
          code: 'AD_WRNG_MISSING_OBS_FCST',
          ruleRef: 'PANS-MET Table A7-6',
          messageEn: 'Aerodrome warning must specify whether the phenomenon is OBS [AT HHMMZ] or FCST.',
          messageAr: 'يجب أن يحدد تحذير المطار ما إذا كانت الظاهرة مرصودة (OBS) أم متوقعة (FCST).',
          suggestionEn: 'Add OBS [AT HHMMZ] or FCST.',
          suggestionAr: 'أضف OBS [AT HHMMZ] أو FCST.',
        });
      }
    }
    validateObsFcstTimesInText(singleLine, issues, 'ADWRNG', 'PANS-MET Table A7-6');
    return { issues, tokens };
  }

  if (type === 'WS_WRNG') {
    const m = singleLine.match(/^([A-Z]{4})\s+WS\s+WRNG\s+(\d{1,2})\s+(\d{6})\b/);
    let bodyAfterHead = '';
    if (!m) {
      issues.push({
        id: 'WSWRNG-HEAD',
        severity: 'ERROR',
        code: 'WS_WRNG_HEADER',
        ruleRef: 'PANS-MET Appendix 7 Table A7-7',
        messageEn: 'Wind shear warning must start with "<ICAO> WS WRNG <n> <DDHHMM> [VALID TL <DDHHMM> | VALID <DDHHMM>/<DDHHMM>] ...".',
        messageAr: 'يجب أن يبدأ تحذير قص الرياح بـ "<ICAO> WS WRNG <n> <DDHHMM> ...".',
        suggestionEn: 'Example: OJAI WS WRNG 1 110615 VALID TL 110715 WS APCH RWY26L REPORTED AT 0612 B738 25KT ASPEEDL 2NM FNA RWY26L',
        suggestionAr: 'مثال: OJAI WS WRNG 1 110615 VALID TL 110715 WS APCH RWY26L REPORTED AT 0612 ...',
      });
    } else {
      bodyAfterHead = singleLine.slice(m[0].length).trim();
      const issueOk = isValidDDHHMM(m[3]);
      if (!issueOk) {
        issues.push({
          id: 'WSWRNG-ISSUE-TIME',
          severity: 'ERROR',
          code: 'WS_WRNG_INVALID_TIME',
          ruleRef: 'PANS-MET Table A7-7',
          token: m[3],
          messageEn: `Invalid wind shear warning issue time "${m[3]}" (DD 01–31, HH 00–23, MM 00–59).`,
          messageAr: `وقت إصدار تحذير قص الرياح "${m[3]}" غير صالح.`,
          suggestionEn: 'Correct DDHHMM issue timestamp.',
          suggestionAr: 'صحّح وقت الإصدار DDHHMM.',
        });
      }
      tokens.push(
        { raw: m[1], category: 'STATION', labelEn: 'Aerodrome', labelAr: 'المطار', meaningEn: `Aerodrome ${m[1]}`, meaningAr: `المطار ${m[1]}`, status: 'VALID' },
        { raw: `WS WRNG ${m[2]}`, category: 'HEADER', labelEn: 'Wind Shear Warning', labelAr: 'تحذير قص الرياح', meaningEn: `Wind shear warning #${m[2]}`, meaningAr: `تحذير قص رياح رقم ${m[2]}`, status: 'VALID' },
        { raw: m[3], category: 'TIME', labelEn: 'Issue Time', labelAr: 'وقت الإصدار', meaningEn: `Issued ${m[3]} UTC`, meaningAr: `صادر ${m[3]} UTC`, status: issueOk ? 'VALID' : 'ERROR' }
      );
    }

    // Check VALID TL DDHHMM or VALID DDHHMM/DDHHMM in body
    const vTl = bodyAfterHead.match(/\bVALID\s+TL\s+(\d{6})\b/);
    if (vTl && !isValidDDHHMM(vTl[1])) {
      issues.push({
        id: 'WSWRNG-VALID-TL',
        severity: 'ERROR',
        code: 'WS_WRNG_INVALID_VALIDITY',
        ruleRef: 'PANS-MET Table A7-7',
        token: vTl[0],
        messageEn: `Invalid validity end time "${vTl[1]}" in "${vTl[0]}".`,
        messageAr: `وقت انتهاء الصلاحية "${vTl[1]}" غير صالح في "${vTl[0]}".`,
        suggestionEn: 'Use valid DDHHMM after VALID TL.',
        suggestionAr: 'استخدم وقتاً صالحاً DDHHMM بعد VALID TL.',
      });
    }
    const vPair = bodyAfterHead.match(/\bVALID\s+(\d{6})\/(\d{6})\b/);
    if (vPair && diffMinutesDDHHMM(vPair[1], vPair[2]) <= 0) {
      issues.push({
        id: 'WSWRNG-VALID-PAIR',
        severity: 'ERROR',
        code: 'WS_WRNG_INVALID_VALIDITY',
        ruleRef: 'PANS-MET Table A7-7',
        token: vPair[0],
        messageEn: `Invalid validity period "${vPair[1]}/${vPair[2]}".`,
        messageAr: `فترة الصلاحية "${vPair[1]}/${vPair[2]}" غير صالحة.`,
        suggestionEn: 'Ensure end time follows start time with valid UTC values.',
        suggestionAr: 'تأكد من أن النهاية تلي البداية بأوقات صالحة.',
      });
    }

    // Check phenomenon STRICTLY inside bodyAfterHead (never self-matching "WS WRNG" in header!)
    if (!/\b(CNL\s+WS\s+WRNG|WS\s+(?:APCH|IN\s+CLIMB-OUT|RWY|ALL\s+RWY)|MBST|SFC\s+WIND)\b/.test(bodyAfterHead)) {
      issues.push({
        id: 'WSWRNG-PHENOM',
        severity: 'ERROR',
        code: 'WS_WRNG_MISSING_PHENOM',
        ruleRef: 'PANS-MET Table A7-7',
        messageEn: 'Wind shear warning body must describe WS APCH / WS IN CLIMB-OUT / MBST / SFC WIND phenomenon or CNL WS WRNG.',
        messageAr: 'يجب أن يتضمن متن تحذير قص الرياح وصف ظاهرة WS APCH أو WS IN CLIMB-OUT أو MBST أو الإلغاء CNL WS WRNG.',
        suggestionEn: 'Include WS IN CLIMB-OUT / WS APCH / MBST details after the header.',
        suggestionAr: 'أدرج تفاصيل WS IN CLIMB-OUT أو WS APCH أو MBST بعد الترويسة.',
      });
    }

    // Validate any RWYnn numbers in body
    const rwyMatches = bodyAfterHead.match(/\bRWY\s?(\d{2})([LCR])?\b/g) || [];
    rwyMatches.forEach((rTok, ri) => {
      const rm = rTok.match(/(\d{2})/)!;
      const rNum = parseInt(rm[1], 10);
      if (rNum < 1 || rNum > 36) {
        issues.push({
          id: `WSWRNG-RWY-${ri}`,
          severity: 'ERROR',
          code: 'WS_WRNG_INVALID_RUNWAY',
          ruleRef: 'PANS-MET Table A7-7',
          token: rTok,
          messageEn: `Invalid runway designator "${rTok}" (must be 01–36).`,
          messageAr: `رقم المدرج "${rTok}" غير صالح (يجب أن يكون 01–36).`,
          suggestionEn: 'Use a valid runway number 01–36.',
          suggestionAr: 'استخدم رقم مدرج صالحاً بين 01 و36.',
        });
      }
    });

    validateObsFcstTimesInText(bodyAfterHead, issues, 'WSWRNG', 'PANS-MET Table A7-7');
    return { issues, tokens };
  }

  if (type === 'ARS') {
    const m = singleLine.match(/^ARS\s+([A-Z0-9]{3,8})\s+([NS]\d{4}[EW]\d{5})\s+(FL\d{3}|F\d{3})\s+OBS\s+AT\s+(\d{4})Z\b(.*)$/);
    if (!m) {
      issues.push({
        id: 'ARS-FMT',
        severity: 'ERROR',
        code: 'ARS_FORMAT',
        ruleRef: 'PANS-MET Ch. 3 & Appendix 3 Table A3-1 / A3-2',
        messageEn: 'Special air-report must follow: "ARS <CALLSIGN> <LAT/LON> <FLnnn> OBS AT <HHMMZ> <PHENOMENON>".',
        messageAr: 'يجب أن يتبع التقرير الجوي الخاص الصيغة: "ARS <CALLSIGN> <LAT/LON> <FLnnn> OBS AT <HHMMZ> <PHENOMENON>".',
        suggestionEn: 'Example: ARS RJA102 N3145E03559 FL320 OBS AT 0620Z TURB SEV',
        suggestionAr: 'مثال: ARS RJA102 N3145E03559 FL320 OBS AT 0620Z TURB SEV',
      });
    } else {
      const coordOk = isValidLatitude(m[2].slice(0, 5)) && isValidLongitude(m[2].slice(5));
      const flNum = parseInt(m[3].replace(/^FL?/, ''), 10);
      const flOk = flNum <= 600;
      const timeOk = isValidHHMM(m[4]);

      if (!coordOk) {
        issues.push({
          id: 'ARS-COORD',
          severity: 'ERROR',
          code: 'INVALID_COORDINATES',
          ruleRef: 'PANS-MET Table A3-1',
          token: m[2],
          messageEn: `Invalid aircraft position "${m[2]}" (latitude 00–90°, longitude 000–180°, minutes 00–59).`,
          messageAr: `موقع الطائرة "${m[2]}" غير صالح (خط العرض 00–90°، خط الطول 000–180°، الدقائق 00–59).`,
          suggestionEn: 'Example: N3145E03559.',
          suggestionAr: 'مثال: N3145E03559.',
        });
      }
      if (!flOk) {
        issues.push({
          id: 'ARS-FL',
          severity: 'ERROR',
          code: 'INVALID_FLIGHT_LEVEL',
          ruleRef: 'PANS-MET Table A3-1',
          token: m[3],
          messageEn: `Flight level "${m[3]}" exceeds operational aviation range (FL000–FL600).`,
          messageAr: `مستوى الطيران "${m[3]}" يتجاوز النطاق التشغيلي للطيران (FL000–FL600).`,
          suggestionEn: 'Use a valid flight level between FL000 and FL600.',
          suggestionAr: 'استخدم مستوى طيران صالحاً بين FL000 وFL600.',
        });
      }
      if (!timeOk) {
        issues.push({
          id: 'ARS-TIME',
          severity: 'ERROR',
          code: 'INVALID_CLOCK_TIME',
          ruleRef: 'PANS-MET Table A3-1',
          token: `${m[4]}Z`,
          messageEn: `Invalid observation time "${m[4]}Z" (HH 00–23, MM 00–59).`,
          messageAr: `وقت الرصد "${m[4]}Z" غير صالح (الساعة 00–23 والدقيقة 00–59).`,
          suggestionEn: 'Correct HHMMZ.',
          suggestionAr: 'صحّح وقت HHMMZ.',
        });
      }

      tokens.push(
        { raw: 'ARS', category: 'HEADER', labelEn: 'Special Air-Report', labelAr: 'تقرير جوي خاص (ARS)', meaningEn: 'Uplink/Downlink Special Air-Report', meaningAr: 'تقرير طائرة جوي خاص', status: 'VALID' },
        { raw: m[1], category: 'STATION', labelEn: 'Aircraft ID', labelAr: 'نداء الطائرة', meaningEn: `Aircraft ${m[1]}`, meaningAr: `الطائرة ${m[1]}`, status: 'VALID' },
        { raw: m[2], category: 'SECTION', labelEn: 'Position', labelAr: 'الموقع الجغرافي', meaningEn: `Coordinates ${m[2]}`, meaningAr: `الإحداثيات ${m[2]}`, status: coordOk ? 'VALID' : 'ERROR' },
        { raw: m[3], category: 'CLOUD', labelEn: 'Flight Level', labelAr: 'مستوى الطيران', meaningEn: `Level ${m[3]}`, meaningAr: `المستوى ${m[3]}`, status: flOk ? 'VALID' : 'ERROR' },
        { raw: `OBS AT ${m[4]}Z`, category: 'TIME', labelEn: 'Observed Time', labelAr: 'وقت الرصد', meaningEn: `Observed at ${m[4]}Z`, meaningAr: `مرصود الساعة ${m[4]}Z`, status: timeOk ? 'VALID' : 'ERROR' }
      );
    }
    if (!/\b(TURB\s+(MOD|SEV)|ICE\s+(MOD|SEV)|MTW\s+SEV|TSGR|TS|HVY\s+DS|HVY\s+SS|VA\s+CLD|VA\b)/.test(singleLine)) {
      issues.push({
        id: 'ARS-PHENOM',
        severity: 'ERROR',
        code: 'ARS_MISSING_HAZARD',
        ruleRef: 'PANS-MET Ch. 3.3 & Table A3-1',
        messageEn: 'Special air-report must specify a qualifying hazard (TURB SEV/MOD, ICE SEV/MOD, MTW SEV, TS/TSGR, HVY DS/SS, VA CLD).',
        messageAr: 'يجب أن يحدد التقرير الجوي الخاص ظاهرة جوية خطرة مؤهلة (TURB SEV/MOD، ICE SEV/MOD، MTW SEV، TS، HVY DS/SS، VA CLD).',
        suggestionEn: 'Append the observed hazard code (e.g., TURB SEV or ICE SEV).',
        suggestionAr: 'أضف رمز الظاهرة الخطرة المرصودة (مثل TURB SEV أو ICE SEV).',
      });
    }
    return { issues, tokens };
  }

  // Structured colon-delimited Advisories (VA ADVISORY, TC ADVISORY, SWX ADVISORY, VONA, VOLCANIC ACTIVITY)
  const requiredFieldsMap: Record<string, { header: string; fields: string[]; ruleRef: string }> = {
    VA_ADVISORY: {
      header: 'VA ADVISORY',
      fields: ['DTG:', 'VAAC:', 'VOLCANO:', 'PSN:', 'AREA:', 'SUMMIT ELEV:', 'ADVISORY NR:', 'INFO SOURCE:', 'ERUPTION DETAILS:', 'OBS VA DTG:', 'OBS VA CLD:', 'FCST VA CLD +6 HR:', 'RMK:', 'NXT ADVISORY:'],
      ruleRef: 'PANS-MET Appendix 7 Table A7-2',
    },
    TC_ADVISORY: {
      header: 'TC ADVISORY',
      fields: ['DTG:', 'TCAC:', 'TC:', 'ADVISORY NR:', 'OBS PSN:', 'CB:', 'MOV:', 'C:', 'MAX WIND:', 'FCST PSN +6 HR:', 'RMK:', 'NXT MSG:'],
      ruleRef: 'PANS-MET Appendix 7 Table A7-3',
    },
    SWX_ADVISORY: {
      header: 'SWX ADVISORY',
      fields: ['DTG:', 'SWXC:', 'ADVISORY NR:', 'SWX EFFECT:', 'OBS SWX:', 'FCST SWX +6 HR:', 'RMK:', 'NXT ADVISORY:'],
      ruleRef: 'PANS-MET Appendix 7 Table A7-4',
    },
    VONA: {
      header: 'VOLCANO OBSERVATORY NOTICE FOR AVIATION',
      fields: ['ISSUED:', 'VOLCANO:', 'CURRENT COLOUR CODE:', 'PREVIOUS COLOUR CODE:', 'SOURCE:', 'NOTICE NUMBER:', 'VOLCANO LOCATION:', 'AREA:', 'SUMMIT ELEVATION:', 'VOLCANIC ACTIVITY SUMMARY:'],
      ruleRef: 'PANS-MET Appendix 7 Table A7-1',
    },
    VOLCANIC_ACTIVITY: {
      header: 'VOLCANIC ACTIVITY REPORT',
      fields: ['VOLCANIC ACTIVITY REPORT'],
      ruleRef: 'PANS-MET Ch. 2.3.1',
    },
  };

  const spec = requiredFieldsMap[type];
  if (spec) {
    const upper = text.toUpperCase();
    if (!upper.includes(spec.header)) {
      issues.push({
        id: `${type}-HEAD`,
        severity: 'ERROR',
        code: `${type}_MISSING_HEADER`,
        ruleRef: spec.ruleRef,
        messageEn: `Message must include mandatory header "${spec.header}".`,
        messageAr: `يجب أن تتضمن الرسالة الترويسة الإلزامية "${spec.header}".`,
        suggestionEn: `Begin the advisory with "${spec.header}".`,
        suggestionAr: `ابدأ النشرة بالترويسة "${spec.header}".`,
      });
    } else {
      tokens.push({ raw: spec.header, category: 'HEADER', labelEn: spec.header, labelAr: spec.header, meaningEn: `ICAO ${spec.header} template`, meaningAr: `قالب إيكاو لـ ${spec.header}`, status: 'VALID' });
    }

    const extractFieldValue = (fieldLabel: string): string | null => {
      const escaped = fieldLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = upper.match(new RegExp(`${escaped}[ \\t]*([^\\n]*)`));
      if (!m) return null;
      return m[1].replace(/=+$/, '').trim();
    };

    for (const f of spec.fields) {
      if (f === spec.header) continue;
      const val = extractFieldValue(f);
      if (val === null) {
        issues.push({
          id: `${type}-MISS-${f}`,
          severity: 'ERROR',
          code: 'MISSING_MANDATORY_ADVISORY_FIELD',
          ruleRef: spec.ruleRef,
          token: f,
          messageEn: `Mandatory field heading "${f}" (including colon) is missing.`,
          messageAr: `حقل العنصر الإلزامي "${f}" (بما في ذلك النقطتان) مفقود.`,
          suggestionEn: `Include "${f}" with its colon in exact Table order.`,
          suggestionAr: `أدرج "${f}" مع النقطتين وفق الترتيب القياسي في الجدول.`,
        });
      } else if (!val) {
        issues.push({
          id: `${type}-EMPTY-${f}`,
          severity: 'ERROR',
          code: 'EMPTY_MANDATORY_ADVISORY_FIELD',
          ruleRef: spec.ruleRef,
          token: f,
          messageEn: `Mandatory field "${f}" is empty.`,
          messageAr: `الحقل الإلزامي "${f}" فارغ دون قيمة.`,
          suggestionEn: `Provide a valid operational value after "${f}".`,
          suggestionAr: `أدخل قيمة تشغيلية صالحة بعد "${f}".`,
        });
        tokens.push({ raw: f, category: 'SECTION', labelEn: f.replace(':', ''), labelAr: f.replace(':', ''), meaningEn: 'Missing value', meaningAr: 'قيمة مفقودة', status: 'ERROR' });
      } else {
        let fOk = true;
        if (f === 'DTG:' || f === 'ISSUED:') {
          if (!validateDtgFormat(val)) {
            fOk = false;
            issues.push({
              id: `${type}-DTG-BAD`,
              severity: 'ERROR',
              code: 'ADVISORY_INVALID_DTG',
              ruleRef: spec.ruleRef,
              token: val,
              messageEn: `Invalid date-time group "${val}" in ${f} Expected YYYYMMDD/HHMMZ with valid calendar/clock values.`,
              messageAr: `مجموعة التاريخ والوقت "${val}" في ${f} غير صالحة؛ الصيغة المطلوبة YYYYMMDD/HHMMZ.`,
              suggestionEn: 'Example: 20251127/0600Z.',
              suggestionAr: 'مثال: 20251127/0600Z.',
            });
          }
        }
        if (type === 'SWX_ADVISORY' && (f === 'OBS SWX:' || f === 'FCST SWX +6 HR:')) {
          const dm = val.match(/^(\d{2})\/(\d{4})Z\b/);
          if (!dm) {
            fOk = false;
            issues.push({
              id: `SWX-TIME-${f}`,
              severity: 'ERROR',
              code: 'SWX_INVALID_TIMESTAMP',
              ruleRef: 'PANS-MET Table A7-4',
              token: val,
              messageEn: `Field "${f}" must start with DD/HHMMZ timestamp (found "${val}").`,
              messageAr: `الحقل "${f}" يجب أن يبدأ بوقت DD/HHMMZ (الموجود "${val}").`,
              suggestionEn: 'Example: 27/0550Z DAYLIGHT SIDE.',
              suggestionAr: 'مثال: 27/0550Z DAYLIGHT SIDE.',
            });
          } else {
            const dd = parseInt(dm[1], 10);
            if (dd < 1 || dd > 31 || !isValidHHMM(dm[2])) {
              fOk = false;
              issues.push({
                id: `SWX-TIME-VAL-${f}`,
                severity: 'ERROR',
                code: 'SWX_INVALID_TIMESTAMP',
                ruleRef: 'PANS-MET Table A7-4',
                token: dm[0],
                messageEn: `Invalid day/time "${dm[0]}" in ${f} (DD 01–31, HH 00–23, MM 00–59).`,
                messageAr: `اليوم/الوقت "${dm[0]}" غير صالح في ${f}.`,
                suggestionEn: 'Correct DD/HHMMZ.',
                suggestionAr: 'صحّح DD/HHMMZ.',
              });
            }
          }
        }
        if (type === 'TC_ADVISORY' && f === 'C:') {
          const cm = val.match(/^(\d{3,4})HPA$/);
          const cVal = cm ? parseInt(cm[1], 10) : NaN;
          if (!cm || cVal < 850 || cVal > 1020) {
            fOk = false;
            issues.push({
              id: 'TC-C-VAL',
              severity: 'ERROR',
              code: 'TC_INVALID_CENTRAL_PRESSURE',
              ruleRef: 'PANS-MET Table A7-3',
              token: val,
              messageEn: `Invalid central pressure "${val}" in C: (expected 850–1020HPA).`,
              messageAr: `الضغط المركزي "${val}" غير صالح في C: (المتوقع 850–1020HPA).`,
              suggestionEn: 'Example: C: 970HPA.',
              suggestionAr: 'مثال: C: 970HPA.',
            });
          }
        }
        tokens.push({ raw: f, category: 'SECTION', labelEn: f.replace(':', ''), labelAr: f.replace(':', ''), meaningEn: val, meaningAr: val, status: fOk ? 'VALID' : 'ERROR' });
      }
    }

    // Specific value checks
    if (type === 'SWX_ADVISORY' && upper.includes('SWX EFFECT:')) {
      if (!/\b(HF COM|SATCOM|GNSS|RADIATION)\s+(MOD|SEV)\b/.test(upper)) {
        issues.push({
          id: 'SWX-EFFECT-VAL',
          severity: 'ERROR',
          code: 'SWX_EFFECT_INVALID',
          ruleRef: 'PANS-MET Table A7-4 & A7-9',
          messageEn: 'SWX EFFECT must specify HF COM, SATCOM, GNSS, or RADIATION with intensity MOD or SEV.',
          messageAr: 'حقل SWX EFFECT يجب أن يحدد HF COM أو SATCOM أو GNSS أو RADIATION مع شدة MOD أو SEV.',
          suggestionEn: 'Example: SWX EFFECT: HF COM MOD AND GNSS MOD',
          suggestionAr: 'مثال: SWX EFFECT: HF COM MOD AND GNSS MOD',
        });
      }
    }

    if (type === 'VONA') {
      if (upper.includes('CURRENT COLOUR CODE:') && !/CURRENT COLOUR CODE:\s*(GREEN|YELLOW|ORANGE|RED|UNASSIGNED|NIL)\b/.test(upper)) {
        issues.push({
          id: 'VONA-COLOUR',
          severity: 'ERROR',
          code: 'VONA_INVALID_COLOUR_CODE',
          ruleRef: 'PANS-MET Table A7-1',
          messageEn: 'VONA CURRENT COLOUR CODE must be GREEN, YELLOW, ORANGE, RED, UNASSIGNED, or NIL.',
          messageAr: 'رمز اللون الحالي في VONA يجب أن يكون GREEN أو YELLOW أو ORANGE أو RED أو UNASSIGNED أو NIL.',
          suggestionEn: 'Set CURRENT COLOUR CODE to a valid ICAO aviation colour code.',
          suggestionAr: 'اضبط CURRENT COLOUR CODE على أحد رموز الألوان المعتمدة في إيكاو.',
        });
      }
      if (upper.includes('PREVIOUS COLOUR CODE:') && !/PREVIOUS COLOUR CODE:\s*(GREEN|YELLOW|ORANGE|RED|UNASSIGNED|NIL)\b/.test(upper)) {
        issues.push({
          id: 'VONA-PREV-COLOUR',
          severity: 'ERROR',
          code: 'VONA_INVALID_COLOUR_CODE',
          ruleRef: 'PANS-MET Table A7-1',
          messageEn: 'VONA PREVIOUS COLOUR CODE must be GREEN, YELLOW, ORANGE, RED, UNASSIGNED, or NIL.',
          messageAr: 'رمز اللون السابق في VONA يجب أن يكون GREEN أو YELLOW أو ORANGE أو RED أو UNASSIGNED أو NIL.',
          suggestionEn: 'Set PREVIOUS COLOUR CODE to a valid ICAO aviation colour code.',
          suggestionAr: 'اضبط PREVIOUS COLOUR CODE على أحد رموز الألوان المعتمدة في إيكاو.',
        });
      }
    }

    validateCoordinatesInText(upper, issues, type, spec.ruleRef);
    validateFlightLevelsInText(upper, issues, type, spec.ruleRef);
  }

  return { issues, tokens };
}
