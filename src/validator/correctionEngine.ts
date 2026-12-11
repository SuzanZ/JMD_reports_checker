import type { ConcreteReportType, ValidationIssue } from './types';

export interface TokenCorrectionDiagnosis {
  correctedToken?: string;
  messageEn?: string;
  messageAr?: string;
  suggestionEn?: string;
  suggestionAr?: string;
  correctExampleEn: string;
  correctExampleAr: string;
}

/**
 * Exact ICAO PANS-MET Table A2-5 visibility round-down helper.
 * <800 m: 50 m steps; 800–4900 m: 100 m steps; 5000–9000 m: 1000 m steps; >=10000 m: 9999.
 */
export function roundDownVisibilityMeters(meters: number): string {
  if (meters >= 10000) return '9999';
  if (meters <= 0) return '0000';
  if (meters < 800) {
    return String(Math.floor(meters / 50) * 50).padStart(4, '0');
  }
  if (meters < 5000) {
    return String(Math.floor(meters / 100) * 100).padStart(4, '0');
  }
  const rounded = Math.min(9000, Math.floor(meters / 1000) * 1000);
  return String(rounded).padStart(4, '0');
}

/**
 * Exact ICAO PANS-MET Table A2-5 RVR round-down helper.
 * <400 m: 25 m steps; 400–750 m: 50 m steps; 800–2000 m: 100 m steps.
 */
export function roundDownRvrMeters(meters: number): string {
  if (meters <= 0) return '0000';
  if (meters >= 2000) return '2000';
  if (meters < 400) {
    return String(Math.floor(meters / 25) * 25).padStart(4, '0');
  }
  if (meters < 800) {
    return String(Math.floor(meters / 50) * 50).padStart(4, '0');
  }
  return String(Math.floor(meters / 100) * 100).padStart(4, '0');
}

function normalizeCloudHeight3Digits(rawDigits: string): string {
  const n = parseInt(rawDigits, 10);
  if (Number.isNaN(n)) return '030';
  // If forecaster entered feet directly (e.g., 3000 instead of 030 or 2500 instead of 025)
  if (rawDigits.length === 4 && n >= 100 && n % 100 === 0 && n <= 25000) {
    return String(Math.floor(n / 100)).padStart(3, '0');
  }
  if (rawDigits.length === 4 && n >= 100 && n <= 25000) {
    return String(Math.round(n / 100)).padStart(3, '0');
  }
  return String(Math.min(250, Math.max(0, n))).padStart(3, '0');
}

/**
 * Detects whether a token is a recognizable malformed cloud group attempt
 * (e.g., FEWTCU030, BKNCB025, SCT030CU, FEW30, FEW3000, SKC, CLR, VV3, TCU030)
 * so the parser can consume it, give a precise correction, and avoid cascading errors.
 */
export function isMalformedCloudAttempt(token: string): boolean {
  if (!token) return false;
  if (token === 'SKC' || token === 'CLR' || token === 'OVX') return true;
  if (/^(FEW|SCT|BKN|OVC|\/\/\/)/.test(token)) {
    // Valid cloud groups match /^(FEW|SCT|BKN|OVC|\/\/\/)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/
    return !/^(FEW|SCT|BKN|OVC|\/\/\/)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/.test(token);
  }
  if (/^VV\d{1,4}$/.test(token) && !/^VV\d{3}$/.test(token)) return true;
  if (/^(CB|TCU)\d{2,4}$/.test(token)) return true;
  if (/^\d{3}(FEW|SCT|BKN|OVC)(CB|TCU)?$/.test(token)) return true;
  return false;
}

/**
 * Diagnoses a malformed cloud token and produces the exact ICAO corrected syntax.
 */
export function diagnoseMalformedCloudToken(token: string): TokenCorrectionDiagnosis | null {
  // 1. Swapped convective type before height: FEWTCU030 -> FEW030TCU, BKNCB025 -> BKN025CB, SCTTCU30 -> SCT030TCU
  const swapped = token.match(/^(FEW|SCT|BKN|OVC)(CB|TCU)(\d{1,4})$/);
  if (swapped) {
    const [, amt, conv, digits] = swapped;
    const h3 = normalizeCloudHeight3Digits(digits);
    const fixed = `${amt}${h3}${conv}`;
    return {
      correctedToken: fixed,
      messageEn: `Invalid cloud group "${token}": convective cloud type "${conv}" must be placed AFTER the 3-digit base height "${h3}", not before it.`,
      messageAr: `مجموعة السحب "${token}" غير صحيحة: يجب وضع نوع السحب الركامية "${conv}" بعد ارتفاع قاعدة السحابة من 3 أرقام "${h3}" وليس قبله.`,
      suggestionEn: `Write "${fixed}" instead of "${token}" (ICAO order: cloud amount + 3-digit height in hundreds of feet + CB/TCU).`,
      suggestionAr: `اكتب "${fixed}" بدلاً من "${token}" (ترتيب إيكاو: كمية السحب + الارتفاع من 3 أرقام بمئات الأقدام + CB/TCU).`,
      correctExampleEn: `${fixed}  (Format: NsNsNs + hshshs + [CB|TCU])`,
      correctExampleAr: `${fixed}  (الصيغة: كمية السحب + الارتفاع 3 أرقام + [CB|TCU])`,
    };
  }

  // 2. Non-ICAO cloud genus suffix (e.g., SCT030CU, FEW040SC, BKN020ST, OVC050AS, FEW080AC, SCT100CI)
  const badGenus = token.match(/^(FEW|SCT|BKN|OVC)(\d{1,4})(CU|SC|ST|NS|AS|AC|CI|CC|CS|TC|CBTCU)$/);
  if (badGenus) {
    const [, amt, digits, genus] = badGenus;
    const h3 = normalizeCloudHeight3Digits(digits);
    const fixed = genus === 'TC' ? `${amt}${h3}TCU` : genus === 'CBTCU' ? `${amt}${h3}CB` : `${amt}${h3}`;
    return {
      correctedToken: fixed,
      messageEn:
        genus === 'TC'
          ? `Invalid convective cloud abbreviation "${genus}" in "${token}". Towering cumulus must be coded as "TCU".`
          : `Cloud type "${genus}" in "${token}" is not permitted in ICAO METAR/TAF. Only "CB" (Cumulonimbus) and "TCU" (Towering Cumulus) may be appended.`,
      messageAr:
        genus === 'TC'
          ? `اختصار السحب الركامية الشاهقة "${genus}" في "${token}" غير صحيح؛ يجب ترميزها "TCU".`
          : `نوع السحب "${genus}" في "${token}" غير مسموح به في METAR/TAF وفق إيكاو؛ يُذكر فقط "CB" أو "TCU".`,
      suggestionEn: `Replace "${token}" with "${fixed}".`,
      suggestionAr: `استبدل "${token}" بـ "${fixed}".`,
      correctExampleEn: `${fixed}  (Only CB or TCU may follow hshshs; e.g., ${amt}${h3}, ${amt}${h3}TCU, ${amt}${h3}CB)`,
      correctExampleAr: `${fixed}  (يُسمح فقط بإضافة CB أو TCU بعد الارتفاع؛ مثل ${amt}${h3} أو ${amt}${h3}TCU أو ${amt}${h3}CB)`,
    };
  }

  // 3. Swapped non-ICAO cloud genus before height: FEWCU030 -> FEW030
  const swappedOther = token.match(/^(FEW|SCT|BKN|OVC)(CU|SC|ST|NS|AS|AC|CI|CC|CS)(\d{1,4})$/);
  if (swappedOther) {
    const [, amt, genus, digits] = swappedOther;
    const h3 = normalizeCloudHeight3Digits(digits);
    const fixed = `${amt}${h3}`;
    return {
      correctedToken: fixed,
      messageEn: `Invalid cloud group "${token}": cloud genus "${genus}" is not reported in ICAO METAR/TAF and precedes the height.`,
      messageAr: `مجموعة السحب "${token}" غير صحيحة: لا يُرمّز نوع السحب "${genus}" في METAR/TAF ولا يسبق الارتفاع.`,
      suggestionEn: `Write "${fixed}" (or "${amt}${h3}TCU" if towering cumulus, "${amt}${h3}CB" if cumulonimbus).`,
      suggestionAr: `اكتب "${fixed}" (أو "${amt}${h3}TCU" إذا كانت ركامية شاهقة، أو "${amt}${h3}CB" إذا كانت ركامية مزنية).`,
      correctExampleEn: `${fixed}  (or ${amt}${h3}TCU / ${amt}${h3}CB)`,
      correctExampleAr: `${fixed}  (أو ${amt}${h3}TCU / ${amt}${h3}CB)`,
    };
  }

  // 4. Wrong digit count on cloud base height: FEW30 -> FEW030, SCT8 -> SCT008, FEW3000 -> FEW030, BKN2500CB -> BKN025CB
  const wrongDigits = token.match(/^(FEW|SCT|BKN|OVC)(\d{1,2}|\d{4})(CB|TCU)?$/);
  if (wrongDigits) {
    const [, amt, digits, conv = ''] = wrongDigits;
    const h3 = normalizeCloudHeight3Digits(digits);
    const fixed = `${amt}${h3}${conv}`;
    const is4 = digits.length === 4;
    return {
      correctedToken: fixed,
      messageEn: is4
        ? `Cloud base height "${digits}" in "${token}" has 4 digits. ICAO encodes cloud height in 3 digits representing hundreds of feet (${digits} ft → ${h3}).`
        : `Cloud base height "${digits}" in "${token}" must be padded to 3 digits with leading zeros (${h3}).`,
      messageAr: is4
        ? `ارتفاع قاعدة السحب "${digits}" في "${token}" مكوّن من 4 أرقام. يرمّز إيكاو الارتفاع بـ 3 أرقام بمئات الأقدام (${digits} قدم ← ${h3}).`
        : `ارتفاع قاعدة السحب "${digits}" في "${token}" يجب أن يتكون من 3 أرقام مع أصفار بادئة (${h3}).`,
      suggestionEn: `Replace "${token}" with "${fixed}".`,
      suggestionAr: `استبدل "${token}" بـ "${fixed}".`,
      correctExampleEn: `${fixed}  (3-digit height in hundreds of feet, e.g., 005 = 500 ft, 030 = 3000 ft)`,
      correctExampleAr: `${fixed}  (الارتفاع بـ 3 أرقام بمئات الأقدام، مثل 005 = 500 قدم، 030 = 3000 قدم)`,
    };
  }

  // 5. Missing height completely: FEW, SCT, BKN, OVC, FEWCB, SCTTCU
  const noHeight = token.match(/^(FEW|SCT|BKN|OVC)(CB|TCU)?$/);
  if (noHeight) {
    const [, amt, conv = ''] = noHeight;
    return {
      messageEn: `Cloud group "${token}" is missing the mandatory 3-digit cloud base height (hshshs).`,
      messageAr: `مجموعة السحب "${token}" تفتقد لارتفاع قاعدة السحابة الإلزامي من 3 أرقام (hshshs).`,
      suggestionEn: `Include 3-digit base height in hundreds of feet after "${amt}", e.g., ${amt}030${conv}.`,
      suggestionAr: `أضف ارتفاع قاعدة السحابة من 3 أرقام بمئات الأقدام بعد "${amt}"، مثل ${amt}030${conv}.`,
      correctExampleEn: `${amt}030${conv}  (Format: ${amt} + 3-digit height${conv ? ` + ${conv}` : ''})`,
      correctExampleAr: `${amt}030${conv}  (الصيغة: ${amt} + الارتفاع 3 أرقام${conv ? ` + ${conv}` : ''})`,
    };
  }

  // 6. North American SKC / CLR instead of ICAO NSC / CAVOK
  if (token === 'SKC' || token === 'CLR') {
    return {
      correctedToken: 'NSC',
      messageEn: `"${token}" is a North American code and is not used in ICAO Annex 3 / PANS-MET reports.`,
      messageAr: `الرمز "${token}" غير مستخدم في تقارير إيكاو الدولية (الملحق 3 وPANS-MET).`,
      suggestionEn: 'Use "NSC" (Nil Significant Cloud) or "CAVOK" (if visibility ≥ 10 km and no significant weather).',
      suggestionAr: 'استخدم "NSC" (لا سحب ذات أهمية) أو "CAVOK" (إذا كانت الرؤية ≥ 10 كم ولا يوجد طقس مهم).',
      correctExampleEn: 'NSC  (or CAVOK instead of 9999 NSC)',
      correctExampleAr: 'NSC  (أو CAVOK بدلاً من 9999 NSC)',
    };
  }

  // 7. Vertical visibility with wrong digit count: VV3 -> VV003, VV20 -> VV020
  const vvBad = token.match(/^VV(\d{1,2}|\d{4})$/);
  if (vvBad) {
    const digits = vvBad[1];
    const h3 = normalizeCloudHeight3Digits(digits);
    const fixed = `VV${h3}`;
    return {
      correctedToken: fixed,
      messageEn: `Vertical visibility "${token}" must have exactly 3 digits (hundreds of feet).`,
      messageAr: `الرؤية الرأسية "${token}" يجب أن تحتوي على 3 أرقام بالضبط (بمئات الأقدام).`,
      suggestionEn: `Write "${fixed}" (e.g., VV003 = 300 ft).`,
      suggestionAr: `اكتب "${fixed}" (مثل VV003 = 300 قدم).`,
      correctExampleEn: `${fixed}  (Format: VVnnn, range VV000–VV020)`,
      correctExampleAr: `${fixed}  (الصيغة: VVnnn ضمن النطاق VV000–VV020)`,
    };
  }

  // 8. Convective type + height without amount: TCU030 / CB025
  const convOnly = token.match(/^(CB|TCU)(\d{2,4})$/);
  if (convOnly) {
    const [, conv, digits] = convOnly;
    const h3 = normalizeCloudHeight3Digits(digits);
    return {
      messageEn: `Cloud group "${token}" is missing the cloud amount (FEW/SCT/BKN/OVC) and places "${conv}" before the height.`,
      messageAr: `مجموعة السحب "${token}" تفتقد لكمية السحب (FEW/SCT/BKN/OVC) وتضع "${conv}" قبل الارتفاع.`,
      suggestionEn: `Specify cloud amount first, then 3-digit height, then "${conv}" (e.g., FEW${h3}${conv} or SCT${h3}${conv}).`,
      suggestionAr: `اذكر كمية السحب أولاً، ثم الارتفاع من 3 أرقام، ثم "${conv}" (مثل FEW${h3}${conv} أو SCT${h3}${conv}).`,
      correctExampleEn: `FEW${h3}${conv}  or  SCT${h3}${conv}`,
      correctExampleAr: `FEW${h3}${conv}  أو  SCT${h3}${conv}`,
    };
  }

  // 9. Height placed before amount: 030FEW -> FEW030, 025SCTCB -> SCT025CB
  const heightFirst = token.match(/^(\d{3})(FEW|SCT|BKN|OVC)(CB|TCU)?$/);
  if (heightFirst) {
    const [, h3, amt, conv = ''] = heightFirst;
    const fixed = `${amt}${h3}${conv}`;
    return {
      correctedToken: fixed,
      messageEn: `Cloud group "${token}" reverses cloud amount and height. Cloud amount "${amt}" must precede height "${h3}".`,
      messageAr: `مجموعة السحب "${token}" تعكس ترتيب الكمية والارتفاع؛ يجب أن تسبق كمية السحب "${amt}" الارتفاع "${h3}".`,
      suggestionEn: `Replace "${token}" with "${fixed}".`,
      suggestionAr: `استبدل "${token}" بـ "${fixed}".`,
      correctExampleEn: `${fixed}  (Format: (FEW|SCT|BKN|OVC)hhh[CB|TCU])`,
      correctExampleAr: `${fixed}  (الصيغة: (FEW|SCT|BKN|OVC)hhh[CB|TCU])`,
    };
  }

  return null;
}

/**
 * Diagnoses a generic malformed token (wind, visibility, RVR, temp, QNH, time, cloud, TAF change group)
 * and computes an exact corrected token whenever deterministically possible.
 */
export function diagnoseMalformedToken(
  token: string,
  reportType?: ConcreteReportType | 'UNKNOWN'
): TokenCorrectionDiagnosis | null {
  if (!token) return null;

  // Check cloud mistakes first
  const cloudDiag = diagnoseMalformedCloudToken(token);
  if (cloudDiag) return cloudDiag;

  // Wind with plural KTS or missing unit or 1-digit speed
  const windKts = token.match(/^(\d{3}|VRB)(P?\d{1,3})(?:G(P?\d{1,3}))?(KTS|KN|KT|MPS)?$/);
  if (windKts) {
    const [, dirRaw, spdRaw, gustRaw, unitRaw] = windKts;
    // Only treat as wind if unit is present OR 5-digit dddff pattern with valid direction <= 360
    const isLikelyWind =
      Boolean(unitRaw) ||
      dirRaw === 'VRB' ||
      (dirRaw.length === 3 && parseInt(dirRaw, 10) <= 360 && spdRaw.length === 2 && !token.endsWith('00'));
    if (isLikelyWind && (unitRaw !== 'KT' && unitRaw !== 'MPS' || spdRaw.length === 1 || (gustRaw && gustRaw.length === 1))) {
      const unit = unitRaw === 'MPS' ? 'MPS' : 'KT';
      const padSpd = spdRaw.startsWith('P') ? spdRaw : spdRaw.padStart(2, '0');
      const padGust = gustRaw ? `G${gustRaw.startsWith('P') ? gustRaw : gustRaw.padStart(2, '0')}` : '';
      let dir = dirRaw;
      if (dir !== 'VRB') {
        const dn = parseInt(dir, 10);
        if (dn === 0 && parseInt(padSpd.replace('P', ''), 10) > 0) dir = '360';
        else if (dn > 0 && dn <= 360 && dn % 10 !== 0) {
          const rounded = Math.round(dn / 10) * 10;
          dir = String(rounded === 0 ? 360 : rounded).padStart(3, '0');
        }
      }
      const fixed = `${dir}${padSpd}${padGust}${unit}`;
      return {
        correctedToken: fixed,
        messageEn: `Malformed surface wind group "${token}".`,
        messageAr: `مجموعة الرياح السطحية "${token}" غير صحيحة الصياغة.`,
        suggestionEn: `Write "${fixed}" using ICAO wind format dddff[Gff](KT|MPS).`,
        suggestionAr: `اكتب "${fixed}" وفق صيغة إيكاو للرياح dddff[Gff](KT|MPS).`,
        correctExampleEn: `${fixed}  (Format: dddff[Gff]KT — e.g., 27012KT, 28015G27KT, VRB03KT, 00000KT)`,
        correctExampleAr: `${fixed}  (الصيغة: dddff[Gff]KT — مثل 27012KT أو 28015G27KT أو VRB03KT أو 00000KT)`,
      };
    }
  }

  // Visibility with unit M/KM or 5 digits (e.g., 4000M, 10KM, 10000, 99999) or 3 digits (e.g., 600)
  const visWithM = token.match(/^(\d{3,5})M$/);
  if (visWithM) {
    const fixed = roundDownVisibilityMeters(parseInt(visWithM[1], 10));
    return {
      correctedToken: fixed,
      correctExampleEn: `${fixed}  (In METAR/TAF, omit "M"; write 4 digits in metres or 9999 for ≥10 km)`,
      correctExampleAr: `${fixed}  (في METAR/TAF لا يُكتب الحرف M؛ اكتب 4 أرقام بالأمتار أو 9999 لـ ≥ 10 كم)`,
    };
  }
  const visKm = token.match(/^(\d{1,2})KM$/);
  if (visKm) {
    const fixed = roundDownVisibilityMeters(parseInt(visKm[1], 10) * 1000);
    return {
      correctedToken: fixed,
      correctExampleEn: `${fixed}  (Encode METAR/TAF visibility in 4-digit metres; ≥10 km = 9999)`,
      correctExampleAr: `${fixed}  (رمّز الرؤية في METAR/TAF بـ 4 أرقام بالأمتار؛ 10 كم فأكثر = 9999)`,
    };
  }
  if (/^(10000|99999)$/.test(token)) {
    return {
      correctedToken: '9999',
      correctExampleEn: '9999  (Visibility ≥ 10 km is always coded as 9999)',
      correctExampleAr: '9999  (مدى الرؤية 10 كم فأكثر يُرمّز دائماً 9999)',
    };
  }
  if (/^\d{3}$/.test(token) && (reportType === 'METAR' || reportType === 'SPECI' || reportType === 'TAF')) {
    const fixed = roundDownVisibilityMeters(parseInt(token, 10));
    return {
      correctedToken: fixed,
      correctExampleEn: `${fixed}  (Visibility must always be 4 digits with leading zero, e.g., 0600)`,
      correctExampleAr: `${fixed}  (يجب كتابة مدى الرؤية بـ 4 أرقام مع صفر بادئ، مثل 0600)`,
    };
  }

  // Temperature/Dewpoint with minus sign or 1-digit values: -02/-05, 22/8, M2/M5, 5/2
  const tempBad = token.match(/^(-|M)?(\d{1,2})\/(-|M)?(\d{1,2})$/);
  if (tempBad) {
    const [, s1, d1, s2, d2] = tempBad;
    const p1 = `${s1 ? 'M' : ''}${d1.padStart(2, '0')}`;
    const p2 = `${s2 ? 'M' : ''}${d2.padStart(2, '0')}`;
    const fixed = `${p1}/${p2}`;
    if (fixed !== token) {
      return {
        correctedToken: fixed,
        correctExampleEn: `${fixed}  (Use 2 digits for each value and "M" for negative temperatures, never "-")`,
        correctExampleAr: `${fixed}  (استخدم رقمين لكل قيمة والحرف "M" للقيم السالبة بدلاً من "-")`,
      };
    }
  }

  // QNH with 3 digits or HPA suffix: Q998 -> Q0998, Q1016HPA -> Q1016
  const qnhBad = token.match(/^Q(\d{3,4})(?:HPA)?$/);
  if (qnhBad && (qnhBad[1].length === 3 || token.endsWith('HPA'))) {
    const fixed = `Q${qnhBad[1].padStart(4, '0')}`;
    return {
      correctedToken: fixed,
      correctExampleEn: `${fixed}  (Format: Q + 4 digits in whole hPa without "HPA" in METAR/SPECI)`,
      correctExampleAr: `${fixed}  (الصيغة: Q + 4 أرقام بالهكتوباسكال الصحيح دون كلمة HPA في METAR/SPECI)`,
    };
  }

  // InHg altimeter A2992 -> Q1013
  const inHg = token.match(/^A(\d{4})$/);
  if (inHg) {
    const hpa = Math.floor((parseInt(inHg[1], 10) / 100) * 33.8638866667);
    const fixed = `Q${String(hpa).padStart(4, '0')}`;
    return {
      correctedToken: fixed,
      correctExampleEn: `${fixed}  (Convert inches Hg to whole hPa rounded down for Jordan / ICAO MID Region)`,
      correctExampleAr: `${fixed}  (حوّل بوصة الزئبق إلى هكتوباسكال مقرباً للأسفل لإقليم الشرق الأوسط والأردن)`,
    };
  }

  // RVR with 3-digit value or trailing M: R26L/600 -> R26L/0600, R26L/0600M -> R26L/0600
  const rvrBad = token.match(/^R(\d{2})([LCR])?\/([PM])?(\d{2,4})([UDN])?M?$/);
  if (rvrBad) {
    const [, rwy, side = '', pm = '', valStr, tr = ''] = rvrBad;
    const rounded = roundDownRvrMeters(parseInt(valStr, 10));
    const fixed = `R${rwy}${side}/${pm}${rounded}${tr}`;
    if (fixed !== token) {
      return {
        correctedToken: fixed,
        correctExampleEn: `${fixed}  (Format: Rnn[L|C|R]/[P|M]nnnn[U|D|N])`,
        correctExampleAr: `${fixed}  (الصيغة: Rnn[L|C|R]/[P|M]nnnn[U|D|N])`,
      };
    }
  }

  // Observation/Origin time missing Z: 110600 -> 110600Z
  if (/^\d{6}$/.test(token) && (reportType === 'METAR' || reportType === 'SPECI' || reportType === 'TAF')) {
    const fixed = `${token}Z`;
    return {
      correctedToken: fixed,
      correctExampleEn: `${fixed}  (Always append "Z" for UTC date-time group DDHHMMZ)`,
      correctExampleAr: `${fixed}  (أضف دائماً الحرف "Z" في نهاية مجموعة الوقت DDHHMMZ)`,
    };
  }

  return null;
}

function computeWindCorrection(issue: ValidationIssue): string | undefined {
  const tok = issue.token;
  if (!tok) return undefined;
  const m = tok.match(/^(\d{3}|VRB)(P?\d{2,3})(?:G(P?\d{2,3}))?(KT|MPS)$/);
  if (!m) {
    return diagnoseMalformedToken(tok)?.correctedToken;
  }
  const [, dir, spdRaw, gustRaw, unit] = m;
  const gustPart = gustRaw ? `G${gustRaw}` : '';

  switch (issue.code) {
    case 'WIND_VRB_CALM':
    case 'WIND_CALM_DIR':
      return `00000${unit}`;
    case 'WIND_DIR_ZERO_NONCALM':
      return `360${spdRaw}${gustPart}${unit}`;
    case 'WIND_DIR_STEP': {
      const dn = parseInt(dir, 10);
      if (dn > 360) return `360${spdRaw}${gustPart}${unit}`;
      const rounded = Math.round(dn / 10) * 10;
      const d3 = String(rounded === 0 ? 360 : rounded).padStart(3, '0');
      return `${d3}${spdRaw}${gustPart}${unit}`;
    }
    case 'WIND_ABOVE_THRESHOLD':
    case 'WIND_EXCEEDS_99KT':
      return `${dir}${unit === 'KT' ? 'P99' : 'P49'}${gustPart}${unit}`;
    case 'WIND_GUST_BELOW_MEAN':
    case 'WIND_GUST_THRESHOLD':
      return `${dir}${spdRaw}${unit}`;
    default:
      return undefined;
  }
}

function computeBecmgShortenedPeriod(period: string): string | undefined {
  const m = period.match(/^(\d{2})(\d{2})\/(\d{2})(\d{2})$/);
  if (!m) return undefined;
  const sd = parseInt(m[1], 10);
  const sh = parseInt(m[2], 10);
  let eh = sh + 2;
  let ed = sd;
  if (eh > 24) {
    eh -= 24;
    ed = sd >= 31 ? 1 : sd + 1;
  }
  return `${String(sd).padStart(2, '0')}${String(sh).padStart(2, '0')}/${String(ed).padStart(2, '0')}${String(eh).padStart(2, '0')}`;
}

/**
 * Enriches every ValidationIssue with a concrete "How to write it correctly"
 * example (EN & AR) and, whenever deterministically possible, an exact
 * `correctedToken` ready for one-click Apply Fix.
 */
export function enrichValidationIssues(
  issues: ValidationIssue[],
  reportType?: ConcreteReportType | 'UNKNOWN',
  bodyText?: string
): void {
  // Extract TAF validity day (if present) for helpful FMDDHHMM expansion
  const tafDayMatch = bodyText?.match(/\b(\d{2})\d{2}\/\d{4}\b/);
  const defaultDay = tafDayMatch ? tafDayMatch[1] : '11';

  for (const issue of issues) {
    // 1. Try direct token diagnosis if correctedToken isn't set yet
    if (!issue.correctedToken && issue.token) {
      const tokenDiag = diagnoseMalformedToken(issue.token, reportType);
      if (tokenDiag) {
        if (tokenDiag.correctedToken && tokenDiag.correctedToken !== issue.token) {
          issue.correctedToken = tokenDiag.correctedToken;
        }
        if (!issue.correctExampleEn) issue.correctExampleEn = tokenDiag.correctExampleEn;
        if (!issue.correctExampleAr) issue.correctExampleAr = tokenDiag.correctExampleAr;
      }
    }

    // 2. Code-specific exact corrections and canonical examples
    switch (issue.code) {
      case 'WIND_FORMAT':
      case 'WIND_VRB_CALM':
      case 'WIND_DIR_ZERO_NONCALM':
      case 'WIND_DIR_STEP':
      case 'WIND_CALM_DIR':
      case 'WIND_ABOVE_THRESHOLD':
      case 'WIND_EXCEEDS_99KT':
      case 'WIND_GUST_BELOW_MEAN':
      case 'WIND_GUST_THRESHOLD': {
        const fixed = issue.correctedToken || computeWindCorrection(issue);
        if (fixed && fixed !== issue.token) issue.correctedToken = fixed;
        issue.correctExampleEn ??= fixed
          ? `${fixed}  (ICAO wind format: dddff[Gff]KT)`
          : '27012KT  or  28015G27KT  or  VRB03KT  or  00000KT';
        issue.correctExampleAr ??= fixed
          ? `${fixed}  (صيغة إيكاو للرياح: dddff[Gff]KT)`
          : '27012KT  أو  28015G27KT  أو  VRB03KT  أو  00000KT';
        break;
      }

      case 'MISSING_WIND':
        issue.correctExampleEn ??= '27012KT  (or 00000KT for calm, VRB03KT for variable)';
        issue.correctExampleAr ??= '27012KT  (أو 00000KT للساكنة، VRB03KT للمتغيرة)';
        break;

      case 'WIND_VAR_WITH_CALM_OR_VRB':
      case 'WIND_VAR_STEP':
      case 'WIND_VAR_ANGLE':
      case 'WIND_VAR_LOW_SPEED':
        issue.correctExampleEn ??= '27012KT 240V310  (clockwise 10° steps, total span 60°–170°, mean speed ≥ 3 kt)';
        issue.correctExampleAr ??= '27012KT 240V310  (مضاعفات 10° باتجاه عقارب الساعة، الفارق 60°–170°، السرعة ≥ 3 عقد)';
        break;

      case 'VIS_INVALID_STEP':
      case 'TAF_VIS_INVALID_STEP':
      case 'TREND_VIS_STEP':
      case 'MIN_VIS_STEP': {
        if (issue.token) {
          const m = issue.token.match(/^(\d{4})(N|NE|E|SE|S|SW|W|NW)?$/);
          if (m) {
            const rounded = roundDownVisibilityMeters(parseInt(m[1], 10));
            const fixed = `${rounded}${m[2] || ''}`;
            if (fixed !== issue.token) issue.correctedToken = fixed;
            issue.correctExampleEn ??= `${fixed}  (Steps: <800m by 50m; 800–4900m by 100m; 5000–9000m by 1000m; ≥10km = 9999)`;
            issue.correctExampleAr ??= `${fixed}  (الخطوات: <800م كل 50م؛ 800–4900م كل 100م؛ 5000–9000م كل 1000م؛ ≥10كم = 9999)`;
          }
        }
        issue.correctExampleEn ??= '9999  or  4000  or  0750';
        issue.correctExampleAr ??= '9999  أو  4000  أو  0750';
        break;
      }

      case 'MISSING_VISIBILITY':
        issue.correctExampleEn ??= '9999  or  4000  or  CAVOK';
        issue.correctExampleAr ??= '9999  أو  4000  أو  CAVOK';
        break;

      case 'RVR_FORMAT':
      case 'RVR_RUNWAY_NUM':
      case 'RVR_INVALID_STEP':
      case 'RVR_INVALID_BOUND_PREFIX':
      case 'RVR_INVALID_VARIATION':
      case 'RVR_REQUIRED_BELOW_1500M': {
        if (issue.token && issue.code === 'RVR_INVALID_STEP') {
          const rm = issue.token.match(/^R(\d{2})([LCR])?\/([PM])?(\d{4})([UDN])?$/);
          if (rm) {
            const fixed = `R${rm[1]}${rm[2] || ''}/${rm[3] || ''}${roundDownRvrMeters(parseInt(rm[4], 10))}${rm[5] || ''}`;
            if (fixed !== issue.token) issue.correctedToken = fixed;
          }
        }
        issue.correctExampleEn ??= issue.correctedToken
          ? `${issue.correctedToken}  (Format: Rnn[L|C|R]/[P|M]nnnn[U|D|N])`
          : 'R26L/0600U  or  R08R/M0050N  or  R26R/P2000N';
        issue.correctExampleAr ??= issue.correctedToken
          ? `${issue.correctedToken}  (الصيغة: Rnn[L|C|R]/[P|M]nnnn[U|D|N])`
          : 'R26L/0600U  أو  R08R/M0050N  أو  R26R/P2000N';
        break;
      }

      case 'FG_VISIBILITY_CONFLICT': {
        // If visibility is 1000–5000 m, BR is the exact replacement for FG
        const visMatch = issue.messageEn.match(/(\d{4})\s*m/);
        const visNum = visMatch ? parseInt(visMatch[1], 10) : undefined;
        if (visNum !== undefined && visNum >= 1000 && visNum <= 5000 && issue.token === 'FG') {
          issue.correctedToken = 'BR';
        }
        issue.correctExampleEn ??=
          visNum !== undefined && visNum <= 5000
            ? `${visNum} BR  (for 1000–5000 m)  OR  0800 FG  (for visibility < 1000 m)`
            : '0800 FG  (FG requires visibility < 1000 m; omit FG or use BR for 1000–5000 m)';
        issue.correctExampleAr ??=
          visNum !== undefined && visNum <= 5000
            ? `${visNum} BR  (للرؤية 1000–5000 م)  أو  0800 FG  (للرؤية أقل من 1000 م)`
            : '0800 FG  (الضباب FG يتطلب رؤية أقل من 1000 م؛ احذفه أو استخدم BR للرؤية 1000–5000 م)';
        break;
      }

      case 'BR_VISIBILITY_CONFLICT': {
        const visMatch = issue.messageEn.match(/(\d{3,4})\s*m/);
        const visNum = visMatch ? parseInt(visMatch[1], 10) : undefined;
        if (visNum !== undefined && visNum < 1000 && issue.token === 'BR') {
          issue.correctedToken = 'FG';
        }
        issue.correctExampleEn ??=
          visNum !== undefined && visNum < 1000
            ? `${String(visNum).padStart(4, '0')} FG  (use FG when visibility < 1000 m)`
            : '3000 BR  (BR applies only for visibility 1000–5000 m; omit BR above 5000 m)';
        issue.correctExampleAr ??=
          visNum !== undefined && visNum < 1000
            ? `${String(visNum).padStart(4, '0')} FG  (استخدم FG عندما تقل الرؤية عن 1000 م)`
            : '3000 BR  (تُستخدم BR فقط للرؤية 1000–5000 م؛ احذف BR فوق 5000 م)';
        break;
      }

      case 'LITHOMETEOR_VIS_CONFLICT':
        issue.correctExampleEn ??= `4000 ${issue.token || 'HZ'}  (or omit "${issue.token || 'HZ'}" when visibility > 5000 m)`;
        issue.correctExampleAr ??= `4000 ${issue.token || 'HZ'}  (أو احذف "${issue.token || 'HZ'}" عندما تتجاوز الرؤية 5000 م)`;
        break;

      case 'CLOUD_FORMAT':
      case 'MISSING_CLOUD_GROUP':
      case 'CLOUD_HEIGHT_OUT_OF_RANGE':
      case 'VV_OUT_OF_RANGE':
      case 'CLOUD_ASCENDING_ORDER':
      case 'TAF_CLOUD_ORDER':
      case 'CLOUD_NSC_CONFLICT':
      case 'TAF_CLOUD_NSC_CONFLICT':
      case 'CLOUD_VV_CONFLICT':
      case 'TAF_CLOUD_VV_CONFLICT':
        issue.correctExampleEn ??= 'FEW030  /  FEW030TCU  /  SCT025CB  /  BKN040  /  VV003  /  NSC';
        issue.correctExampleAr ??= 'FEW030  /  FEW030TCU  /  SCT025CB  /  BKN040  /  VV003  /  NSC';
        break;

      case 'NCD_WITHOUT_AUTO':
        issue.correctedToken ??= 'NSC';
        issue.correctExampleEn ??= 'NSC  (or CAVOK if visibility ≥ 10 km and no significant weather)';
        issue.correctExampleAr ??= 'NSC  (أو CAVOK إذا كانت الرؤية ≥ 10 كم ولا يوجد طقس مهم)';
        break;

      case 'CAVOK_REDUNDANT_ELEMENT':
      case 'TAF_CAVOK_CONFLICT':
      case 'TREND_CAVOK_CONFLICT':
        issue.correctExampleEn ??= 'CAVOK  (alone)  OR  9999 FEW030  (replace CAVOK with visibility + clouds)';
        issue.correctExampleAr ??= 'CAVOK  (بمفردها)  أو  9999 FEW030  (استبدل CAVOK بالرؤية والسحب)';
        break;

      case 'DEWPOINT_EXCEEDS_TEMP':
      case 'SYNOP_DEWPOINT_EXCEEDS_TEMP':
        issue.correctExampleEn ??=
          reportType === 'SYNOP'
            ? '10220 20145  (Group 1 T = +22.0°C ≥ Group 2 Td = +14.5°C)'
            : '22/14  or  M01/M03  (Dew-point Td must always be ≤ Air temperature T)';
        issue.correctExampleAr ??=
          reportType === 'SYNOP'
            ? '10220 20145  (المجموعة 1 الحرارة +22.0°م ≥ المجموعة 2 نقطة الندى +14.5°م)'
            : '22/14  أو  M01/M03  (يجب أن تكون نقطة الندى Td دائماً ≤ درجة الحرارة T)';
        break;

      case 'MISSING_TEMPERATURE':
      case 'TEMP_OUT_OF_RANGE':
        issue.correctExampleEn ??= '21/09  or  02/M01  or  M04/M07  (Format: [M]TT/[M]TdTd)';
        issue.correctExampleAr ??= '21/09  أو  02/M01  أو  M04/M07  (الصيغة: [M]TT/[M]TdTd)';
        break;

      case 'MISSING_QNH':
      case 'QNH_OUT_OF_RANGE':
      case 'ALTIMETER_INHG_NOT_HPA':
        issue.correctExampleEn ??= issue.correctedToken
          ? `${issue.correctedToken}  (Format: Qnnnn in whole hPa)`
          : 'Q1016  or  Q0998  (Format: Q + 4 digits in whole hPa)';
        issue.correctExampleAr ??= issue.correctedToken
          ? `${issue.correctedToken}  (الصيغة: Qnnnn بالهكتوباسكال الصحيح)`
          : 'Q1016  أو  Q0998  (الصيغة: Q + 4 أرقام بالهكتوباسكال الصحيح)';
        break;

      case 'PROB_FORBIDDEN_IN_TREND':
        issue.correctExampleEn ??= 'TEMPO 3000 BR=  or  BECMG 28015KT=  (Never use PROB30/PROB40 in METAR/SPECI Trend)';
        issue.correctExampleAr ??= 'TEMPO 3000 BR=  أو  BECMG 28015KT=  (ممنوع استخدام PROB30/PROB40 في اتجاه METAR/SPECI)';
        break;

      case 'MISSING_JMD_TREND':
        issue.correctExampleEn ??=
          reportType === 'LOCAL_MET_REPORT'
            ? 'NOSIG  (or BECMG VIS 3000M BR / TEMPO WIND 280/20KT) at end of report'
            : 'NOSIG=  or  BECMG 28015KT=  or  TEMPO 3000 BLDU=';
        issue.correctExampleAr ??=
          reportType === 'LOCAL_MET_REPORT'
            ? 'NOSIG  (أو BECMG VIS 3000M BR / TEMPO WIND 280/20KT) في نهاية التقرير'
            : 'NOSIG=  أو  BECMG 28015KT=  أو  TEMPO 3000 BLDU=';
        break;

      case 'FM_REQUIRES_6_DIGITS':
        if (issue.token && /^FM\d{4}$/.test(issue.token)) {
          const fixed = `FM${defaultDay}${issue.token.slice(2)}`;
          issue.correctedToken = fixed;
          issue.correctExampleEn ??= `${fixed}  (Format: FMDDHHMM — 6 digits including UTC day)`;
          issue.correctExampleAr ??= `${fixed}  (الصيغة: FMDDHHMM — 6 أرقام تشمل اليوم العالمي)`;
        }
        break;

      case 'FM_GROUP_INCOMPLETE':
        issue.correctExampleEn ??= `${issue.token || 'FM111200'} 28015KT 9999 SCT030  (FM must include wind + visibility + cloud/NSC or CAVOK)`;
        issue.correctExampleAr ??= `${issue.token || 'FM111200'} 28015KT 9999 SCT030  (يجب أن تتضمن FM الرياح والرؤية والسحب/NSC أو CAVOK)`;
        break;

      case 'INVALID_PROB_VALUE':
        issue.correctedToken ??= issue.token === 'PROB50' ? 'PROB40' : 'PROB30';
        issue.correctExampleEn ??= 'PROB30 TEMPO 1112/1116 3000 BLDU  or  PROB40 1118/1122 1500 BR  (Only PROB30 or PROB40 allowed)';
        issue.correctExampleAr ??= 'PROB30 TEMPO 1112/1116 3000 BLDU  أو  PROB40 1118/1122 1500 BR  (يُسمح فقط بـ PROB30 أو PROB40)';
        break;

      case 'PROB_WITH_BECMG_OR_FM':
        issue.correctExampleEn ??= 'PROB30 TEMPO 1118/1120 3000 SA  OR  BECMG 1118/1120 3000 SA';
        issue.correctExampleAr ??= 'PROB30 TEMPO 1118/1120 3000 SA  أو  BECMG 1118/1120 3000 SA';
        break;

      case 'BECMG_EXCEEDS_4_HOURS':
      case 'BECMG_EXCEEDS_2_HOURS': {
        const shortPer = issue.token ? computeBecmgShortenedPeriod(issue.token) : undefined;
        if (shortPer && issue.code === 'BECMG_EXCEEDS_4_HOURS') {
          issue.correctedToken = shortPer;
        }
        issue.correctExampleEn ??= shortPer
          ? `BECMG ${shortPer}  (BECMG transition ≤ 2h recommended, absolute max 4h)`
          : 'BECMG 1108/1110  (transition ≤ 2h recommended, max 4h)';
        issue.correctExampleAr ??= shortPer
          ? `BECMG ${shortPer}  (مدة تحول BECMG يُنصح بـ ≤ ساعتين، والحد الأقصى 4 ساعات)`
          : 'BECMG 1108/1110  (مدة التحول ≤ ساعتين مفضلة، والحد الأقصى 4 ساعات)';
        break;
      }

      case 'CNL_REQUIRES_TAF_AMD':
        issue.correctExampleEn ??= 'TAF AMD OJAI 110900Z 1106/1212 CNL=';
        issue.correctExampleAr ??= 'TAF AMD OJAI 110900Z 1106/1212 CNL=';
        break;

      case 'INVALID_VALIDITY_PERIOD':
      case 'VALIDITY_OUT_OF_RANGE':
      case 'TAF_DURATION_LIMIT':
        issue.correctExampleEn ??= '1106/1212  (30h TAF)  or  1106/1206  (24h TAF)  — Format: DDHH/DDHH (6–30h)';
        issue.correctExampleAr ??= '1106/1212  (30 ساعة)  أو  1106/1206  (24 ساعة)  — الصيغة: DDHH/DDHH (6 إلى 30 ساعة)';
        break;

      case 'INVALID_CHANGE_PERIOD':
      case 'MISSING_CHANGE_PERIOD':
      case 'CHANGE_PERIOD_OUTSIDE_TAF':
        issue.correctExampleEn ??= '1112/1116  (DDHH/DDHH inside TAF validity with end time after start time)';
        issue.correctExampleAr ??= '1112/1116  (بصيغة DDHH/DDHH داخل فترة صلاحية TAF وبنهاية بعد البداية)';
        break;

      case 'TAF_BASE_INCOMPLETE':
        issue.correctExampleEn ??= 'TAF OJAI 110500Z 1106/1212 27012KT 9999 SCT030=';
        issue.correctExampleAr ??= 'TAF OJAI 110500Z 1106/1212 27012KT 9999 SCT030=';
        break;

      case 'MISSING_REPORT_TYPE':
        issue.correctExampleEn ??= 'METAR OJAI 110600Z ...=  or  SPECI OJAI 110620Z ...=';
        issue.correctExampleAr ??= 'METAR OJAI 110600Z ...=  أو  SPECI OJAI 110620Z ...=';
        break;

      case 'INVALID_ICAO_LOCATION':
        issue.correctExampleEn ??= 'OJAI  (Queen Alia)  /  OJAM  (Amman Marka)  /  OJAQ  (Aqaba)';
        issue.correctExampleAr ??= 'OJAI  (الملكة علياء)  /  OJAM  (ماركا)  /  OJAQ  (العقبة)';
        break;

      case 'INVALID_OBS_TIME':
      case 'INVALID_OBS_TIME_VALUE':
      case 'INVALID_ORIGIN_TIME':
      case 'ORIGIN_TIME_OUT_OF_RANGE':
        issue.correctExampleEn ??= '110600Z  (Format: DDHHMMZ — Day 01–31, Hour 00–23, Minute 00–59 + Z)';
        issue.correctExampleAr ??= '110600Z  (الصيغة: DDHHMMZ — اليوم 01–31، الساعة 00–23، الدقيقة 00–59 + Z)';
        break;

      case 'MISSING_END_SIGN':
        issue.correctExampleEn ??= '... NOSIG=  (append "=" at the end of every bulletin report)';
        issue.correctExampleAr ??= '... NOSIG=  (أضف علامة "=" في نهاية كل تقرير في النشرة)';
        break;

      case 'WMO_HEADING_FORMAT':
      case 'WMO_TYPE_MISMATCH':
      case 'WMO_UNKNOWN_DESIGNATOR':
      case 'WMO_BAD_TIME':
        issue.correctExampleEn ??=
          reportType === 'TAF'
            ? 'FTJD31 OJAM 110500  (or FTJD20 OJAM 110500 for collective TAF)'
            : reportType === 'SYNOP'
              ? 'SMJD01 OJAM 110600'
              : reportType === 'SIGMET'
                ? 'WSJD31 OJAI 110600'
                : 'SAJD31 OJAM 110600  (Format: TTAAii CCCC YYGGgg)';
        issue.correctExampleAr ??=
          reportType === 'TAF'
            ? 'FTJD31 OJAM 110500  (أو FTJD20 OJAM 110500 لنشرة TAF جماعية)'
            : reportType === 'SYNOP'
              ? 'SMJD01 OJAM 110600'
              : reportType === 'SIGMET'
                ? 'WSJD31 OJAI 110600'
                : 'SAJD31 OJAM 110600  (الصيغة: TTAAii CCCC YYGGgg)';
        break;

      case 'IR_MISSING_GROUP_6':
        issue.correctExampleEn ??= '32670 ... (use iR=3 if no precipitation, OR include 6RRRtR when iR=1)';
        issue.correctExampleAr ??= '32670 ... (استخدم iR=3 عند عدم وجود هطول، أو أدرج المجموعة 6RRRtR مع iR=1)';
        break;

      case 'SECTION1_OUT_OF_ORDER':
        issue.correctExampleEn ??= '1snTTT 2snTdTdTd 3P0P0P0P0 4PPPP 5appp 6RRRtR 7wwW1W2 8NhCLCMCH';
        issue.correctExampleAr ??= '1snTTT 2snTdTdTd 3P0P0P0P0 4PPPP 5appp 6RRRtR 7wwW1W2 8NhCLCMCH (تصاعدياً 1 ← 9)';
        break;

      case 'TS_SIGMET_NO_TURB_ICE':
        issue.correctExampleEn ??= 'OJAC AMMAN FIR EMBD TS OBS AT 0555Z ... TOP FL380 MOV NE 15KT INTSF=  (omit TURB/ICE)';
        issue.correctExampleAr ??= 'OJAC AMMAN FIR EMBD TS OBS AT 0555Z ... TOP FL380 MOV NE 15KT INTSF=  (دون ذكر TURB/ICE)';
        break;

      case 'SIGMET_MAX_VALIDITY_EXCEEDED':
      case 'AIRMET_MAX_VALIDITY_EXCEEDED':
        issue.correctExampleEn ??= 'VALID 110600/111000  (Max 4 hours; 6 hours only for VA/TC SIGMET)';
        issue.correctExampleAr ??= 'VALID 110600/111000  (الحد الأقصى 4 ساعات؛ 6 ساعات فقط لـ VA/TC SIGMET)';
        break;

      case 'GAMET_VALIDITY_6H':
        issue.correctExampleEn ??= 'OJAC GAMET VALID 110600/111200 OJAI-  (Exact 6-hour validity)';
        issue.correctExampleAr ??= 'OJAC GAMET VALID 110600/111200 OJAI-  (مدة صلاحية 6 ساعات بالضبط)';
        break;

      default:
        // Fallback: derive concise example from suggestion if still unset
        if (!issue.correctExampleEn && issue.correctedToken) {
          issue.correctExampleEn = issue.correctedToken;
          issue.correctExampleAr = issue.correctedToken;
        } else if (!issue.correctExampleEn) {
          issue.correctExampleEn = issue.suggestionEn;
          issue.correctExampleAr = issue.suggestionAr;
        }
        break;
    }
  }
}

/**
 * Safely replaces a single erroneous whitespace-delimited token inside the report text
 * without corrupting substrings of other tokens.
 */
export function applyTokenFix(
  reportText: string,
  wrongToken: string,
  correctedToken: string
): string {
  if (!wrongToken || !correctedToken || wrongToken === correctedToken) {
    return reportText;
  }
  const escaped = wrongToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match exact token bounded by start/whitespace and end/whitespace/terminator "="
  const regex = new RegExp(`(^|[\\s])${escaped}(?=$|[\\s=])`, 'i');
  return reportText.replace(regex, `$1${correctedToken}`);
}
