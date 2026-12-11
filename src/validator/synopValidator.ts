import type { DecodedToken, ValidationIssue } from './types';

function decodeSynopTemp(group: string): number | null {
  const sn = group[1];
  const raw = group.slice(2, 5);
  if ((sn !== '0' && sn !== '1') || !/^\d{3}$/.test(raw)) return null;
  const val = parseInt(raw, 10) / 10;
  return sn === '1' ? -val : val;
}

export function validateSynop(bodyText: string): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];

  const cleaned = bodyText.replace(/\s+/g, ' ').trim();
  const hasTerminator = cleaned.endsWith('=');
  const rawTokens = cleaned.replace(/=+$/, '').trim().split(/\s+/).filter(Boolean);

  if (rawTokens.length === 0) {
    issues.push({
      id: 'SYNOP-EMPTY',
      severity: 'ERROR',
      code: 'EMPTY_SYNOP',
      ruleRef: 'WMO-No. 306 FM 12-XIV SYNOP',
      messageEn: 'SYNOP message is empty.',
      messageAr: 'رسالة SYNOP فارغة.',
      suggestionEn: 'Enter an FM 12 SYNOP message starting with AAXX YYGGiw IIiii.',
      suggestionAr: 'أدخل رسالة SYNOP وفق FM 12 تبدأ بـ AAXX YYGGiw IIiii.',
    });
    return { issues, tokens };
  }

  let idx = 0;

  // Section 0: AAXX YYGGiw IIiii
  if (rawTokens[idx] === 'AAXX') {
    tokens.push({
      raw: 'AAXX',
      category: 'HEADER',
      labelEn: 'SYNOP Land Station Indicator',
      labelAr: 'مؤشر محطة أرضية (AAXX)',
      meaningEn: 'FM 12-XIV Surface synoptic report from a fixed land station',
      meaningAr: 'تقرير سينوب سطحي FM 12-XIV من محطة رصد أرضية ثابتة',
      status: 'VALID',
    });
    idx++;

    // YYGGiw
    const dt = rawTokens[idx];
    if (!dt || !/^\d{5}$/.test(dt)) {
      issues.push({
        id: 'SYNOP-YYGGIW',
        severity: 'ERROR',
        code: 'INVALID_YYGGIW',
        ruleRef: 'WMO-No. 306 FM 12 Section 0',
        token: dt,
        messageEn: `Invalid or missing YYGGiw group ("${dt || ''}"). Expected 5 digits (Day, UTC Hour, Wind unit indicator).`,
        messageAr: `مجموعة YYGGiw مفقودة أو غير صالحة ("${dt || ''}"). يجب أن تكون 5 أرقام (اليوم، الساعة UTC، مؤشر وحدة الرياح).`,
        suggestionEn: 'Format as YYGGiw (e.g., 11064 = Day 11, 06 UTC, anemometer in knots).',
        suggestionAr: 'استخدم الصيغة YYGGiw (مثل 11064: اليوم 11، الساعة 06 UTC، سرعة الرياح بالعقدة من مقياس).',
      });
    } else {
      const yy = parseInt(dt.slice(0, 2), 10);
      const gg = parseInt(dt.slice(2, 4), 10);
      const iw = dt[4];
      const ok = yy >= 1 && yy <= 31 && gg <= 23 && ['0', '1', '3', '4'].includes(iw);
      if (!ok) {
        issues.push({
          id: 'SYNOP-YYGGIW-VAL',
          severity: 'ERROR',
          code: 'YYGGIW_OUT_OF_RANGE',
          ruleRef: 'WMO-No. 306 Code Table 1855',
          token: dt,
          messageEn: `YYGGiw "${dt}" invalid: YY must be 01–31, GG 00–23, iw must be 0, 1 (m/s), 3, or 4 (kt).`,
          messageAr: `المجموعة YYGGiw "${dt}" غير صالحة: YY (01–31)، GG (00–23)، iw يجب أن يكون 0 أو 1 (م/ث) أو 3 أو 4 (عقدة).`,
          suggestionEn: 'Use iw=1 (measured m/s) or iw=4 (measured knots).',
          suggestionAr: 'استخدم iw=1 (مقاس بـ م/ث) أو iw=4 (مقاس بالعقدة).',
        });
      }
      const iwMapEn: Record<string, string> = { '0': 'estimated m/s', '1': 'measured m/s', '3': 'estimated kt', '4': 'measured kt' };
      const iwMapAr: Record<string, string> = { '0': 'تقدير م/ث', '1': 'قياس م/ث', '3': 'تقدير عقدة', '4': 'قياس عقدة' };
      tokens.push({
        raw: dt,
        category: 'TIME',
        labelEn: 'Synoptic Time & Wind Unit',
        labelAr: 'الوقت السينوبتيكي ووحدة الرياح',
        meaningEn: `Day ${dt.slice(0, 2)} at ${dt.slice(2, 4)}:00 UTC, wind ${iwMapEn[iw] || 'invalid iw'}`,
        meaningAr: `اليوم ${dt.slice(0, 2)} الساعة ${dt.slice(2, 4)}:00 UTC، الرياح ${iwMapAr[iw] || 'مؤشر خاطئ'}`,
        status: ok ? 'VALID' : 'ERROR',
      });
      idx++;
    }
  } else {
    issues.push({
      id: 'SYNOP-AAXX',
      severity: 'WARNING',
      code: 'MISSING_AAXX_HEADER',
      ruleRef: 'WMO-No. 306 FM 12 Section 0',
      token: rawTokens[idx],
      messageEn: 'SYNOP bulletin normally starts with "AAXX YYGGiw" before the 5-digit station index IIiii.',
      messageAr: 'تبدأ نشرة SYNOP عادةً بـ "AAXX YYGGiw" قبل رقم المحطة الخماسي IIiii.',
      suggestionEn: 'Prepend AAXX YYGGiw (e.g., AAXX 11064) for full GTS compliance.',
      suggestionAr: 'أضف AAXX YYGGiw (مثل AAXX 11064) للتوافق الكامل مع شبكة GTS.',
    });
  }

  // IIiii — 5-digit WMO Station Number
  const stn = rawTokens[idx];
  if (!stn || !/^\d{5}$/.test(stn)) {
    issues.push({
      id: 'SYNOP-STN',
      severity: 'ERROR',
      code: 'INVALID_WMO_STATION',
      ruleRef: 'WMO-No. 306 FM 12 Section 0',
      token: stn,
      messageEn: `Invalid or missing 5-digit WMO station index IIiii ("${stn || ''}").`,
      messageAr: `رقم محطة المنظمة العالمية للأرصاد الجوية IIiii (5 أرقام) مفقود أو غير صالح ("${stn || ''}").`,
      suggestionEn: 'Use a valid 5-digit Jordan WMO index (e.g., 40270 Amman Airport, 40272 Queen Alia, 40340 Aqaba).',
      suggestionAr: 'استخدم رقم محطة WMO أردنية صحيحاً (مثل 40270 مطار عمّان، 40272 الملكة علياء، 40340 العقبة).',
    });
  } else {
    const jmdWmo: Record<string, { en: string; ar: string }> = {
      '40250': { en: 'H-4 (Irwaished), Jordan', ar: 'الرويشد (H-4)، الأردن' },
      '40255': { en: 'Irbid, Jordan', ar: 'إربد، الأردن' },
      '40265': { en: 'Mafraq, Jordan', ar: 'المفرق، الأردن' },
      '40270': { en: 'Amman Airport (Marka), Jordan', ar: 'مطار عمّان المدني (ماركا)، الأردن' },
      '40272': { en: 'Queen Alia International Airport, Jordan', ar: 'مطار الملكة علياء الدولي، الأردن' },
      '40310': { en: 'Ma’an, Jordan', ar: 'معان، الأردن' },
      '40340': { en: 'Aqaba Airport, Jordan', ar: 'مطار العقبة، الأردن' },
    };
    tokens.push({
      raw: stn,
      category: 'STATION',
      labelEn: 'WMO Station Index (IIiii)',
      labelAr: 'رقم محطة WMO (IIiii)',
      meaningEn: jmdWmo[stn]?.en || `WMO Block ${stn.slice(0, 2)}, Station ${stn.slice(2)}`,
      meaningAr: jmdWmo[stn]?.ar || `مجموعة WMO ${stn.slice(0, 2)}، محطة ${stn.slice(2)}`,
      status: 'VALID',
    });
    idx++;
  }

  // Handle NIL station report
  if (rawTokens[idx] === 'NIL') {
    tokens.push({ raw: 'NIL', category: 'HEADER', labelEn: 'Missing Report', labelAr: 'تقرير مفقود (NIL)', meaningEn: 'NIL synoptic observation', meaningAr: 'رصد سينوبتيكي مفقود', status: 'VALID' });
    return { issues, tokens };
  }

  // Section 1 Mandatory Group 1: iRixhVV
  let iR = '';
  let ix = '';
  const irix = rawTokens[idx];
  if (!irix || !/^[0-4][1-7][0-9/][\d/]{2}$/.test(irix)) {
    issues.push({
      id: 'SYNOP-IRIX',
      severity: 'ERROR',
      code: 'INVALID_IRIXHVV',
      ruleRef: 'WMO-No. 306 FM 12 Section 1 (Code Tables 1819, 1860, 1600, 4377)',
      token: irix,
      messageEn: `Invalid or missing iRixhVV group ("${irix || ''}"). Expected iR(0–4), ix(1–7), h(0–9 or /), VV(00–99 or //).`,
      messageAr: `مجموعة iRixhVV غير صالحة أو مفقودة ("${irix || ''}"). الصيغة: iR(0–4)، ix(1–7)، h(0–9 أو /)، VV(00–99 أو //).`,
      suggestionEn: 'Example: 32970 (no precip group, manned no sig wx, cloud base ≥2500m/clear, vis 20 km).',
      suggestionAr: 'مثال: 32970 (لا مجموعة أمطار، محطة مأهولة دون طقس مهم، قاعدة السحب ≥2500 م، رؤية 20 كم).',
    });
  } else {
    iR = irix[0];
    ix = irix[1];
    const h = irix[2];
    const vv = irix.slice(3, 5);
    let irixOk = true;
    if (vv !== '//') {
      const vvNum = parseInt(vv, 10);
      if (vvNum >= 51 && vvNum <= 55) {
        irixOk = false;
        issues.push({
          id: 'SYNOP-VV-UNASSIGNED',
          severity: 'ERROR',
          code: 'INVALID_SYNOP_VIS_CODE',
          ruleRef: 'WMO-No. 306 Code Table 4377',
          token: irix,
          messageEn: `Horizontal visibility code VV="${vv}" in "${irix}" is unassigned/invalid in WMO Code Table 4377 (codes 51–55 are not used).`,
          messageAr: `رمز مدى الرؤية الأفقي VV="${vv}" في "${irix}" غير مستخدم/غير صالح في جدول رموز WMO 4377 (الرموز 51–55 غير مخصصة).`,
          suggestionEn: 'Use valid WMO Table 4377 visibility codes (00–50, 56–89, or 90–99).',
          suggestionAr: 'استخدم رموز رؤية صالحة وفق جدول 4377 (00–50 أو 56–89 أو 90–99).',
        });
      }
    }
    tokens.push({
      raw: irix,
      category: 'SYNOP_GROUP',
      labelEn: 'Indicators, Cloud Base & Vis (iRixhVV)',
      labelAr: 'المؤشرات وارتفاع السحب والرؤية (iRixhVV)',
      meaningEn: `iR=${iR} (precip grp), ix=${ix} (wx/station), cloud base code h=${h}, horizontal vis code VV=${vv}`,
      meaningAr: `مؤشر الأمطار iR=${iR}، مؤشر الطقس ix=${ix}، رمز ارتفاع السحب h=${h}، رمز الرؤية VV=${vv}`,
      status: irixOk ? 'VALID' : 'ERROR',
    });
    idx++;
  }

  // Section 1 Mandatory Group 2: Nddff
  let cloudCoverN = '';
  const nddff = rawTokens[idx];
  if (!nddff || !/^[0-9/][\d/]{2}[\d/]{2}$/.test(nddff)) {
    issues.push({
      id: 'SYNOP-NDDFF',
      severity: 'ERROR',
      code: 'INVALID_NDDFF',
      ruleRef: 'WMO-No. 306 FM 12 Section 1',
      token: nddff,
      messageEn: `Invalid or missing Nddff group ("${nddff || ''}"). Expected total cloud cover N(0–9 or /), wind dir dd(00–36 or 99), speed ff.`,
      messageAr: `مجموعة Nddff مفقودة أو غير صالحة ("${nddff || ''}"). الصيغة: غطاء السحب N(0–9 أو /)، اتجاه الرياح dd(00–36 أو 99)، السرعة ff.`,
      suggestionEn: 'Example: 22712 (2 oktas, wind 270° at 12 units) or 00000 (clear, calm).',
      suggestionAr: 'مثال: 22712 (ثُمنان، رياح 270° بسرعة 12 وحدة) أو 00000 (صافية وساكنة).',
    });
  } else {
    cloudCoverN = nddff[0];
    const ddStr = nddff.slice(1, 3);
    const ffStr = nddff.slice(3, 5);
    let ndOk = true;
    if (ddStr !== '//') {
      const ddNum = parseInt(ddStr, 10);
      if ((ddNum > 36 && ddNum !== 99) || (ddNum === 0 && ffStr !== '00' && ffStr !== '//')) {
        ndOk = false;
        issues.push({
          id: 'SYNOP-DD-RANGE',
          severity: 'ERROR',
          code: 'INVALID_SYNOP_WIND_DIR',
          ruleRef: 'WMO-No. 306 Code Table 0877',
          token: nddff,
          messageEn: `Wind direction dd="${ddStr}" invalid (must be 00 for calm, 01–36 in tens of degrees, or 99 for variable).`,
          messageAr: `اتجاه الرياح dd="${ddStr}" غير صالح (00 للساكنة، 01–36 بعشرات الدرجات، أو 99 للمتغيرة).`,
          suggestionEn: 'Correct dd to 00 (calm), 01–36, or 99 (variable).',
          suggestionAr: 'صحّح dd إلى 00 (ساكنة) أو 01–36 أو 99 (متغيرة).',
        });
      } else if (ddNum !== 0 && ffStr === '00') {
        ndOk = false;
        issues.push({
          id: 'SYNOP-CALM-DD',
          severity: 'ERROR',
          code: 'SYNOP_CALM_WIND_DIR',
          ruleRef: 'WMO-No. 306 Reg. 12.2.2.3.1',
          token: nddff,
          messageEn: `Calm wind (ff="00") in "${nddff}" must be coded with direction dd="00" (not "${ddStr}").`,
          messageAr: `الرياح الساكنة (ff="00") في "${nddff}" يجب ترميزها بالاتجاه dd="00" (وليس "${ddStr}").`,
          suggestionEn: `Change wind digits to "0000" (e.g., ${cloudCoverN}0000).`,
          suggestionAr: `غيّر خانات الرياح إلى "0000" (مثل ${cloudCoverN}0000).`,
        });
      }
    }
    tokens.push({
      raw: nddff,
      category: 'WIND',
      labelEn: 'Total Cloud & Surface Wind (Nddff)',
      labelAr: 'السحب الكلية والرياح السطحية (Nddff)',
      meaningEn: `Cloud N=${cloudCoverN === '/' ? 'N/A' : `${cloudCoverN}/8`}, wind ${ddStr === '00' ? 'calm' : ddStr === '99' ? 'variable' : `${ddStr}0°`} at ${ffStr} units`,
      meaningAr: `السحب N=${cloudCoverN === '/' ? 'غير متاح' : `${cloudCoverN}/8`}، الرياح ${ddStr === '00' ? 'ساكنة' : ddStr === '99' ? 'متغيرة' : `${ddStr}0°`} بسرعة ${ffStr}`,
      status: ndOk ? 'VALID' : 'ERROR',
    });
    idx++;
  }

  // Optional 00fff if wind >= 99
  if (rawTokens[idx] && /^00\d{3}$/.test(rawTokens[idx])) {
    tokens.push({
      raw: rawTokens[idx],
      category: 'WIND',
      labelEn: 'High Wind Speed (00fff)',
      labelAr: 'سرعة رياح عالية (00fff)',
      meaningEn: `Wind speed ${parseInt(rawTokens[idx].slice(2), 10)} units (≥ 99)`,
      meaningAr: `سرعة الرياح ${parseInt(rawTokens[idx].slice(2), 10)} وحدة (≥ 99)`,
      status: 'VALID',
    });
    idx++;
  }

  // Remaining Section 1 groups (1..9 in strictly ascending order) and Section 3 (333 ...)
  let inSection3 = false;
  let lastSec1Digit = 0;
  let lastSec3Digit = 0;
  let tempC: number | null = null;
  let dewpointC: number | null = null;
  let sec3Tx: number | null = null;
  let sec3Tn: number | null = null;
  let hasGroup6Sec1 = false;
  let hasGroup7Sec1 = false;
  let hasGroup8Sec1 = false;

  while (idx < rawTokens.length) {
    const grp = rawTokens[idx];

    if (grp === '333') {
      inSection3 = true;
      tokens.push({
        raw: '333',
        category: 'SECTION',
        labelEn: 'Section 3 Indicator',
        labelAr: 'مؤشر القسم الثالث (333)',
        meaningEn: 'Start of Section 3 (Regional / National exchange groups)',
        meaningAr: 'بداية القسم الثالث (مجموعات التبادل الإقليمي والوطني)',
        status: 'VALID',
      });
      idx++;
      continue;
    }

    if (grp === '444' || grp === '555') {
      inSection3 = true;
      tokens.push({
        raw: grp,
        category: 'SECTION',
        labelEn: `Section ${grp[0]} Indicator`,
        labelAr: `مؤشر القسم ${grp[0]} (${grp})`,
        meaningEn: grp === '555' ? 'National data section' : 'Regional section 4',
        meaningAr: grp === '555' ? 'قسم البيانات الوطنية' : 'القسم الإقليمي الرابع',
        status: 'VALID',
      });
      idx++;
      continue;
    }

    if (!/^[0-9/]{5}$/.test(grp)) {
      issues.push({
        id: `SYNOP-LEN-${idx}`,
        severity: 'ERROR',
        code: 'SYNOP_GROUP_NOT_5_CHARS',
        ruleRef: 'WMO-No. 306 FM 12',
        token: grp,
        messageEn: `SYNOP group "${grp}" must be exactly 5 characters (digits or "/").`,
        messageAr: `مجموعة SYNOP "${grp}" يجب أن تتكون من 5 خانات بالضبط (أرقام أو "/").`,
        suggestionEn: 'Ensure every FM 12 group has exactly 5 characters.',
        suggestionAr: 'تأكد من أن كل مجموعة في FM 12 تتألف من 5 خانات بالضبط.',
      });
      tokens.push({ raw: grp, category: 'UNKNOWN', labelEn: 'Malformed Group', labelAr: 'مجموعة خاطئة', meaningEn: 'Must be 5 characters', meaningAr: 'يجب أن تكون 5 خانات', status: 'ERROR' });
      idx++;
      continue;
    }

    const firstDigit = parseInt(grp[0], 10);

    if (!inSection3) {
      let ok = true;
      if (isNaN(firstDigit) || firstDigit < 1 || firstDigit > 9) {
        ok = false;
        issues.push({
          id: `SYNOP-S1-IND-${idx}`,
          severity: 'ERROR',
          code: 'INVALID_SECTION1_INDICATOR',
          ruleRef: 'WMO-No. 306 FM 12 Section 1',
          token: grp,
          messageEn: `Invalid Section 1 group indicator in "${grp}".`,
          messageAr: `مؤشر مجموعة القسم الأول غير صالح في "${grp}".`,
          suggestionEn: 'Section 1 groups begin with digits 1 through 9 in ascending order.',
          suggestionAr: 'تبدأ مجموعات القسم الأول بالأرقام من 1 إلى 9 بترتيب تصاعدي.',
        });
      } else if (firstDigit <= lastSec1Digit) {
        ok = false;
        issues.push({
          id: `SYNOP-S1-ORDER-${idx}`,
          severity: 'ERROR',
          code: 'SECTION1_OUT_OF_ORDER',
          ruleRef: 'WMO-No. 306 FM 12 Section 1',
          token: grp,
          messageEn: `Section 1 group "${grp}" (indicator ${firstDigit}) is out of order after indicator ${lastSec1Digit}.`,
          messageAr: `مجموعة القسم الأول "${grp}" (المؤشر ${firstDigit}) غير مرتبة تصاعدياً بعد المؤشر ${lastSec1Digit}.`,
          suggestionEn: 'Order Section 1 groups strictly 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9.',
          suggestionAr: 'رتّب مجموعات القسم الأول تصاعدياً بدقة: 1 ← 2 ← 3 ← 4 ← 5 ← 6 ← 7 ← 8 ← 9.',
        });
      } else {
        lastSec1Digit = firstDigit;
      }

      let labelEn = `Section 1 Group ${firstDigit}`;
      let labelAr = `مجموعة القسم الأول ${firstDigit}`;
      let meaningEn = grp;
      let meaningAr = grp;

      if (firstDigit === 1) {
        labelEn = 'Air Temperature (1snTTT)';
        labelAr = 'درجة حرارة الهواء (1snTTT)';
        const t = decodeSynopTemp(grp);
        if (t === null && grp.slice(1) !== '////') {
          ok = false;
          issues.push({
            id: 'SYNOP-1-SN',
            severity: 'ERROR',
            code: 'INVALID_TEMP_SIGN',
            ruleRef: 'WMO-No. 306 Code Table 3845',
            token: grp,
            messageEn: `Sign indicator sn="${grp[1]}" in "${grp}" must be 0 (≥ 0°C) or 1 (< 0°C).`,
            messageAr: `مؤشر الإشارة sn="${grp[1]}" في "${grp}" يجب أن يكون 0 (≥ 0°م) أو 1 (< 0°م).`,
            suggestionEn: 'Use 0 for positive/zero temperatures and 1 for negative temperatures.',
            suggestionAr: 'استخدم 0 للحرارة الموجبة/الصفر و1 للحرارة السالبة.',
          });
        } else if (t !== null && (t < -80 || t > 60)) {
          ok = false;
          issues.push({
            id: 'SYNOP-1-RANGE',
            severity: 'ERROR',
            code: 'SYNOP_TEMP_OUT_OF_RANGE',
            ruleRef: 'WMO-No. 306 FM 12 QC',
            token: grp,
            messageEn: `Air temperature ${t.toFixed(1)}°C in "${grp}" is outside valid operational range (-80.0°C to +60.0°C).`,
            messageAr: `درجة حرارة الهواء ${t.toFixed(1)}°م في "${grp}" خارج النطاق التشغيلي المقبول (-80.0°م إلى +60.0°م).`,
            suggestionEn: 'Verify 1snTTT encoding (tenths of a degree Celsius).',
            suggestionAr: 'تحقق من ترميز 1snTTT (بأعشار الدرجة المئوية).',
          });
        } else {
          tempC = t;
        }
        meaningEn = t !== null ? `Air temperature ${t.toFixed(1)}°C` : 'Air temperature missing';
        meaningAr = t !== null ? `درجة حرارة الهواء ${t.toFixed(1)}°م` : 'درجة الحرارة غير متاحة';
      } else if (firstDigit === 2) {
        labelEn = 'Dew-point / RH (2snTdTdTd)';
        labelAr = 'نقطة الندى / الرطوبة (2snTdTdTd)';
        if (grp[1] === '9') {
          const rh = parseInt(grp.slice(2), 10);
          if (isNaN(rh) || rh < 0 || rh > 100) {
            ok = false;
            issues.push({
              id: 'SYNOP-2-RH',
              severity: 'ERROR',
              code: 'SYNOP_RH_OUT_OF_RANGE',
              ruleRef: 'WMO-No. 306 FM 12 Section 1',
              token: grp,
              messageEn: `Relative humidity "${grp.slice(2)}" (${rh}%) in "${grp}" must be between 000 and 100.`,
              messageAr: `الرطوبة النسبية "${grp.slice(2)}" (${rh}%) في "${grp}" يجب أن تكون بين 000 و100.`,
              suggestionEn: 'Encode RH as 29UUU where UUU is 001–100.',
              suggestionAr: 'رمّز الرطوبة النسبية بصيغة 29UUU بين 001 و100.',
            });
          }
          meaningEn = `Relative humidity ${rh}%`;
          meaningAr = `الرطوبة النسبية ${rh}%`;
        } else {
          const td = decodeSynopTemp(grp);
          if (td === null && grp.slice(1) !== '////') {
            ok = false;
            issues.push({
              id: 'SYNOP-2-SN',
              severity: 'ERROR',
              code: 'INVALID_DEWPOINT_SIGN',
              ruleRef: 'WMO-No. 306 Code Table 3845',
              token: grp,
              messageEn: `Sign indicator "${grp[1]}" in dewpoint group "${grp}" must be 0, 1, or 9 (RH).`,
              messageAr: `مؤشر الإشارة "${grp[1]}" في مجموعة نقطة الندى "${grp}" يجب أن يكون 0 أو 1 أو 9 (للرطوبة النسبية).`,
              suggestionEn: 'Use 0/1 for dewpoint temperature or 9 for relative humidity.',
              suggestionAr: 'استخدم 0/1 لنقطة الندى أو 9 للرطوبة النسبية.',
            });
          } else if (td !== null && (td < -80 || td > 60)) {
            ok = false;
            issues.push({
              id: 'SYNOP-2-RANGE',
              severity: 'ERROR',
              code: 'SYNOP_DEWPOINT_OUT_OF_RANGE',
              ruleRef: 'WMO-No. 306 FM 12 QC',
              token: grp,
              messageEn: `Dewpoint ${td.toFixed(1)}°C in "${grp}" is outside valid operational range (-80.0°C to +60.0°C).`,
              messageAr: `نقطة الندى ${td.toFixed(1)}°م في "${grp}" خارج النطاق التشغيلي المقبول.`,
              suggestionEn: 'Verify 2snTdTdTd encoding.',
              suggestionAr: 'تحقق من ترميز 2snTdTdTd.',
            });
          } else {
            dewpointC = td;
          }
          meaningEn = td !== null ? `Dewpoint ${td.toFixed(1)}°C` : 'Dewpoint missing';
          meaningAr = td !== null ? `نقطة الندى ${td.toFixed(1)}°م` : 'نقطة الندى غير متاحة';
        }
      } else if (firstDigit === 3) {
        labelEn = 'Station Pressure (3P0P0P0P0)';
        labelAr = 'الضغط عند مستوى المحطة (3P0P0P0P0)';
        if (grp.slice(1) !== '////') {
          const rawP = parseInt(grp.slice(1), 10);
          if (isNaN(rawP) || (rawP > 850 && rawP < 6000)) {
            ok = false;
            issues.push({
              id: 'SYNOP-3-RANGE',
              severity: 'ERROR',
              code: 'SYNOP_STATION_PRESSURE_RANGE',
              ruleRef: 'WMO-No. 306 FM 12 QC',
              token: grp,
              messageEn: `Station pressure group "${grp}" decodes outside realistic Earth station range (600.0–1085.0 hPa).`,
              messageAr: `مجموعة ضغط المحطة "${grp}" خارج النطاق الفيزيائي المقبول (600.0–1085.0 هكتوباسكال).`,
              suggestionEn: 'Encode tenths of hPa omitting the thousands digit (e.g., 926.8 hPa → 39268, 1012.4 hPa → 30124).',
              suggestionAr: 'رمّز أعشار الهكتوباسكال دون خانة الآلاف (مثل 926.8 ← 39268 أو 1012.4 ← 30124).',
            });
          }
          const hpa = rawP < 5000 ? 1000 + rawP / 10 : rawP / 10;
          meaningEn = `Station level pressure ${hpa.toFixed(1)} hPa`;
          meaningAr = `الضغط عند المحطة ${hpa.toFixed(1)} هكتوباسكال`;
        } else {
          meaningEn = 'Station pressure unavailable';
          meaningAr = 'ضغط المحطة غير متاح';
        }
      } else if (firstDigit === 4) {
        labelEn = 'MSL Pressure / Geopotential (4PPPP)';
        labelAr = 'الضغط عند سطح البحر / الجهد الجيوبوتنشل (4PPPP)';
        if (grp.slice(1) !== '////') {
          const d1 = grp[1];
          const rawP = parseInt(grp.slice(1), 10);
          // Standard MSL pressure starts with 0 (1000.0-1085.0), 8 (>=850.0), or 9 (900.0-999.9);
          // Geopotential 4a3hhh uses a3 in {1, 2, 5, 7, 8}. Digits 3, 4, 6 or 0851..0999 are invalid.
          if (isNaN(rawP) || d1 === '3' || d1 === '4' || d1 === '6' || (d1 === '0' && rawP > 850)) {
            ok = false;
            issues.push({
              id: 'SYNOP-4-RANGE',
              severity: 'ERROR',
              code: 'SYNOP_MSL_PRESSURE_RANGE',
              ruleRef: 'WMO-No. 306 FM 12 QC & Code Table 0264',
              token: grp,
              messageEn: `Group "${grp}" is neither a valid MSL pressure (850.0–1085.0 hPa) nor a standard geopotential group 4a3hhh (a3 = 1, 2, 5, 7, 8).`,
              messageAr: `المجموعة "${grp}" لا تمثل ضغطاً صالحاً عند سطح البحر (850.0–1085.0 هكتوباسكال) ولا مجموعة ارتفاع قياسية 4a3hhh.`,
              suggestionEn: 'Encode MSL pressure as 4PPPP in tenths of hPa (e.g., 1016.2 hPa → 40162).',
              suggestionAr: 'رمّز الضغط عند سطح البحر بصيغة 4PPPP بأعشار الهكتوباسكال (مثل 1016.2 ← 40162).',
            });
          }
          const hpa = rawP < 5000 ? 1000 + rawP / 10 : rawP / 10;
          meaningEn = `Mean sea-level pressure ${hpa.toFixed(1)} hPa (or 4a3hhh geopotential)`;
          meaningAr = `الضغط عند مستوى سطح البحر ${hpa.toFixed(1)} هكتوباسكال (أو ارتفاع سطوح الضغط 4a3hhh)`;
        }
      } else if (firstDigit === 5) {
        labelEn = '3-Hr Pressure Tendency (5appp)';
        labelAr = 'ميل الضغط خلال 3 ساعات (5appp)';
        const a = grp[1];
        const pppRaw = grp.slice(2);
        const ppp = parseInt(pppRaw, 10) / 10;
        if (a === '9' || (a !== '/' && !/^[0-8]$/.test(a))) {
          ok = false;
          issues.push({
            id: 'SYNOP-5-A',
            severity: 'ERROR',
            code: 'INVALID_PRESSURE_TENDENCY_A',
            ruleRef: 'WMO-No. 306 Code Table 0200',
            token: grp,
            messageEn: `Pressure tendency characteristic a="${a}" in "${grp}" is invalid. WMO Code Table 0200 only permits 0–8.`,
            messageAr: `خاصية ميل الضغط a="${a}" في "${grp}" غير صالحة؛ جدول رموز WMO 0200 يسمح فقط بالقيم 0–8.`,
            suggestionEn: 'Correct characteristic "a" to 0–8 (e.g., 2 = steadily increasing, 4 = steady, 7 = steadily decreasing).',
            suggestionAr: 'صحّح الخاصية a إلى قيمة بين 0 و8.',
          });
        } else if (a === '4' && pppRaw !== '000' && pppRaw !== '///') {
          ok = false;
          issues.push({
            id: 'SYNOP-5-STEADY',
            severity: 'ERROR',
            code: 'SYNOP_STEADY_TENDENCY_NONZERO',
            ruleRef: 'WMO-No. 306 Code Table 0200',
            token: grp,
            messageEn: `Tendency a="4" (steady) requires ppp="000" (found "${pppRaw}" in "${grp}").`,
            messageAr: `خاصية ميل الضغط a="4" (ثابت) تتطلب أن تكون ppp="000" (الموجود "${pppRaw}").`,
            suggestionEn: 'Use 54000 for steady pressure or change "a" to match the tendency.',
            suggestionAr: 'استخدم 54000 للضغط الثابت أو عدّل الرمز a.',
          });
        }
        meaningEn = `Characteristic a=${a}, 3-hour change ${isNaN(ppp) ? 'N/A' : `${ppp.toFixed(1)} hPa`}`;
        meaningAr = `خاصية التغير a=${a}، مقدار التغير خلال 3 ساعات ${isNaN(ppp) ? 'غير متاح' : `${ppp.toFixed(1)} هكتوباسكال`}`;
      } else if (firstDigit === 6) {
        hasGroup6Sec1 = true;
        labelEn = 'Precipitation (6RRRtR)';
        labelAr = 'كمية الهطول (6RRRtR)';
        meaningEn = `Precipitation code RRR=${grp.slice(1, 4)}, duration code tR=${grp[4]}`;
        meaningAr = `رمز كمية الهطول RRR=${grp.slice(1, 4)}، رمز المدة tR=${grp[4]}`;
      } else if (firstDigit === 7) {
        hasGroup7Sec1 = true;
        labelEn = 'Present & Past Weather (7wwW1W2)';
        labelAr = 'الطقس الحالي والسابق (7wwW1W2)';
        const w1 = grp[3];
        const w2 = grp[4];
        if (w1 !== '/' && w2 !== '/' && parseInt(w1, 10) < parseInt(w2, 10)) {
          ok = false;
          issues.push({
            id: 'SYNOP-7-W1W2',
            severity: 'ERROR',
            code: 'SYNOP_W1_LT_W2',
            ruleRef: 'WMO-No. 306 Reg. 12.2.6.6.1',
            token: grp,
            messageEn: `Past weather W1="${w1}" cannot be less than W2="${w2}" in "${grp}" (W1 must be ≥ W2).`,
            messageAr: `الطقس السابق W1="${w1}" لا يجوز أن يكون أقل من W2="${w2}" في "${grp}" (يجب أن يكون W1 ≥ W2).`,
            suggestionEn: `Swap or correct past weather digits so W1 ≥ W2 (e.g., 7${grp.slice(1, 3)}${w2}${w1}).`,
            suggestionAr: `صحّح أرقام الطقس السابق بحيث يكون W1 ≥ W2.`,
          });
        }
        meaningEn = `Present wx ww=${grp.slice(1, 3)}, past wx W1=${w1}, W2=${w2}`;
        meaningAr = `الطقس الحالي ww=${grp.slice(1, 3)}، الطقس السابق W1=${w1}، W2=${w2}`;
      } else if (firstDigit === 8) {
        hasGroup8Sec1 = true;
        labelEn = 'Cloud Types (8NhCLCMCH)';
        labelAr = 'أنواع السحب (8NhCLCMCH)';
        const nh = grp[1];
        if (cloudCoverN !== '' && cloudCoverN !== '/' && nh !== '/') {
          const nNum = parseInt(cloudCoverN, 10);
          const nhNum = parseInt(nh, 10);
          if (nNum <= 8 && nhNum <= 8 && nhNum > nNum) {
            ok = false;
            issues.push({
              id: 'SYNOP-8-NH-GT-N',
              severity: 'ERROR',
              code: 'SYNOP_NH_EXCEEDS_N',
              ruleRef: 'WMO-No. 306 Reg. 12.2.7.2',
              token: grp,
              messageEn: `Low/medium cloud amount Nh="${nh}" in "${grp}" exceeds total cloud cover N="${cloudCoverN}".`,
              messageAr: `كمية السحب المنخفضة/المتوسطة Nh="${nh}" في "${grp}" تتجاوز غطاء السحب الكلي N="${cloudCoverN}".`,
              suggestionEn: 'Ensure Nh ≤ N in groups Nddff and 8NhCLCMCH.',
              suggestionAr: 'تأكد من أن Nh ≤ N في مجموعتي Nddff و8NhCLCMCH.',
            });
          } else if (nhNum === 9 && nNum !== 9) {
            ok = false;
            issues.push({
              id: 'SYNOP-8-NH9',
              severity: 'ERROR',
              code: 'SYNOP_NH9_MISMATCH',
              ruleRef: 'WMO-No. 306 Reg. 12.2.7.2',
              token: grp,
              messageEn: `Nh="9" (sky obscured) in "${grp}" conflicts with total cloud cover N="${cloudCoverN}" (expected N=9).`,
              messageAr: `الرمز Nh="9" (السماء محجوبة) في "${grp}" يتعارض مع غطاء السحب الكلي N="${cloudCoverN}".`,
              suggestionEn: 'Verify N and Nh consistency.',
              suggestionAr: 'تحقق من توافق N وNh.',
            });
          }
        }
        meaningEn = `Low/mid amount Nh=${nh}/8, CL=${grp[2]}, CM=${grp[3]}, CH=${grp[4]}`;
        meaningAr = `كمية السحب المنخفضة/المتوسطة Nh=${nh}/8، CL=${grp[2]}، CM=${grp[3]}، CH=${grp[4]}`;
      } else if (firstDigit === 9) {
        labelEn = 'Actual Observation Time (9GGgg)';
        labelAr = 'وقت الرصد الفعلي (9GGgg)';
        const gg = parseInt(grp.slice(1, 3), 10);
        const mins = parseInt(grp.slice(3, 5), 10);
        if (isNaN(gg) || isNaN(mins) || gg > 23 || mins > 59) {
          ok = false;
          issues.push({
            id: 'SYNOP-9-TIME',
            severity: 'ERROR',
            code: 'SYNOP_INVALID_OBS_TIME',
            ruleRef: 'WMO-No. 306 FM 12 Section 1',
            token: grp,
            messageEn: `Actual observation time "${grp}" has invalid UTC hour (${grp.slice(1, 3)}) or minute (${grp.slice(3, 5)}).`,
            messageAr: `وقت الرصد الفعلي "${grp}" يحتوي على ساعة أو دقيقة غير صالحة.`,
            suggestionEn: 'Ensure GG is 00–23 and gg is 00–59.',
            suggestionAr: 'تأكد من أن الساعة 00–23 والدقيقة 00–59.',
          });
        }
        meaningEn = `Observed at ${grp.slice(1, 3)}:${grp.slice(3, 5)} UTC`;
        meaningAr = `تم الرصد الساعة ${grp.slice(1, 3)}:${grp.slice(3, 5)} UTC`;
      }

      tokens.push({
        raw: grp,
        category: 'SYNOP_GROUP',
        labelEn,
        labelAr,
        meaningEn,
        meaningAr,
        status: ok ? 'VALID' : 'ERROR',
      });
    } else {
      // Section 3 groups
      let sec3Ok = true;
      if (!isNaN(firstDigit) && firstDigit < lastSec3Digit) {
        sec3Ok = false;
        issues.push({
          id: `SYNOP-S3-ORDER-${idx}`,
          severity: 'ERROR',
          code: 'SECTION3_OUT_OF_ORDER',
          ruleRef: 'WMO-No. 306 FM 12 Section 3',
          token: grp,
          messageEn: `Section 3 group "${grp}" (indicator ${firstDigit}) is out of ascending order after indicator ${lastSec3Digit}.`,
          messageAr: `مجموعة القسم الثالث "${grp}" (المؤشر ${firstDigit}) غير مرتبة تصاعدياً بعد المؤشر ${lastSec3Digit}.`,
          suggestionEn: 'Order Section 3 groups in ascending indicator order (0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9).',
          suggestionAr: 'رتّب مجموعات القسم الثالث تصاعدياً حسب رقم المؤشر الأول.',
        });
      } else if (!isNaN(firstDigit)) {
        lastSec3Digit = firstDigit;
      }

      let labelEn = `Section 3 Group (${grp[0]}xxxx)`;
      let labelAr = `مجموعة القسم الثالث (${grp[0]}xxxx)`;
      let meaningEn = `Regional/climatological group ${grp}`;
      let meaningAr = `مجموعة إقليمية/مناخية ${grp}`;
      if (grp.startsWith('1')) {
        const tx = decodeSynopTemp(grp);
        labelEn = 'Max Temperature (Sec 3: 1snTxTxTx)';
        labelAr = 'الحرارة العظمى (القسم 3: 1snTxTxTx)';
        if (tx === null && grp.slice(1) !== '////') {
          sec3Ok = false;
          issues.push({
            id: `SYNOP-S3-TX-${idx}`,
            severity: 'ERROR',
            code: 'INVALID_SEC3_TEMP_SIGN',
            ruleRef: 'WMO-No. 306 FM 12 Section 3',
            token: grp,
            messageEn: `Invalid sign indicator sn="${grp[1]}" in Section 3 max temperature "${grp}" (must be 0 or 1).`,
            messageAr: `مؤشر الإشارة sn="${grp[1]}" في الحرارة العظمى بالقسم الثالث "${grp}" غير صالح (يجب أن يكون 0 أو 1).`,
            suggestionEn: 'Use 0 (≥0°C) or 1 (<0°C) in 1snTxTxTx.',
            suggestionAr: 'استخدم 0 أو 1 في مجموعة 1snTxTxTx.',
          });
        } else if (tx !== null && (tx < -80 || tx > 60)) {
          sec3Ok = false;
          issues.push({
            id: `SYNOP-S3-TX-RANGE-${idx}`,
            severity: 'ERROR',
            code: 'SYNOP_TEMP_OUT_OF_RANGE',
            ruleRef: 'WMO-No. 306 FM 12 QC',
            token: grp,
            messageEn: `Section 3 max temperature ${tx.toFixed(1)}°C in "${grp}" is outside valid range (-80 to +60°C).`,
            messageAr: `الحرارة العظمى في القسم الثالث ${tx.toFixed(1)}°م في "${grp}" خارج النطاق المقبول.`,
            suggestionEn: 'Verify 1snTxTxTx encoding.',
            suggestionAr: 'تحقق من ترميز 1snTxTxTx.',
          });
        } else if (tx !== null) {
          sec3Tx = tx;
        }
        meaningEn = tx !== null ? `Maximum temperature ${tx.toFixed(1)}°C` : grp;
        meaningAr = tx !== null ? `درجة الحرارة العظمى ${tx.toFixed(1)}°م` : grp;
      } else if (grp.startsWith('2')) {
        const tn = decodeSynopTemp(grp);
        labelEn = 'Min Temperature (Sec 3: 2snTnTnTn)';
        labelAr = 'الحرارة الصغرى (القسم 3: 2snTnTnTn)';
        if (tn === null && grp.slice(1) !== '////') {
          sec3Ok = false;
          issues.push({
            id: `SYNOP-S3-TN-${idx}`,
            severity: 'ERROR',
            code: 'INVALID_SEC3_TEMP_SIGN',
            ruleRef: 'WMO-No. 306 FM 12 Section 3',
            token: grp,
            messageEn: `Invalid sign indicator sn="${grp[1]}" in Section 3 min temperature "${grp}" (must be 0 or 1).`,
            messageAr: `مؤشر الإشارة sn="${grp[1]}" في الحرارة الصغرى بالقسم الثالث "${grp}" غير صالح (يجب أن يكون 0 أو 1).`,
            suggestionEn: 'Use 0 (≥0°C) or 1 (<0°C) in 2snTnTnTn.',
            suggestionAr: 'استخدم 0 أو 1 في مجموعة 2snTnTnTn.',
          });
        } else if (tn !== null && (tn < -80 || tn > 60)) {
          sec3Ok = false;
          issues.push({
            id: `SYNOP-S3-TN-RANGE-${idx}`,
            severity: 'ERROR',
            code: 'SYNOP_TEMP_OUT_OF_RANGE',
            ruleRef: 'WMO-No. 306 FM 12 QC',
            token: grp,
            messageEn: `Section 3 min temperature ${tn.toFixed(1)}°C in "${grp}" is outside valid range (-80 to +60°C).`,
            messageAr: `الحرارة الصغرى في القسم الثالث ${tn.toFixed(1)}°م في "${grp}" خارج النطاق المقبول.`,
            suggestionEn: 'Verify 2snTnTnTn encoding.',
            suggestionAr: 'تحقق من ترميز 2snTnTnTn.',
          });
        } else if (tn !== null) {
          sec3Tn = tn;
        }
        meaningEn = tn !== null ? `Minimum temperature ${tn.toFixed(1)}°C` : grp;
        meaningAr = tn !== null ? `درجة الحرارة الصغرى ${tn.toFixed(1)}°م` : grp;
      } else if (grp.startsWith('5')) {
        labelEn = '24-Hr Pressure / Evap / Sunshine (5xxxx)';
        labelAr = 'تغير الضغط 24س / التبخر / الإشعاع (5xxxx)';
      } else if (grp.startsWith('6')) {
        labelEn = 'Regional Precipitation (6RRRtR)';
        labelAr = 'كمية الهطول الإقليمية (6RRRtR)';
      } else if (grp.startsWith('8')) {
        labelEn = 'Significant Cloud Layer (8NsChshs)';
        labelAr = 'طبقة سحب مهمة (8NsChshs)';
      }
      tokens.push({
        raw: grp,
        category: 'SYNOP_GROUP',
        labelEn,
        labelAr,
        meaningEn,
        meaningAr,
        status: sec3Ok ? 'VALID' : 'ERROR',
      });
    }

    idx++;
  }

  if (sec3Tx !== null && sec3Tn !== null && sec3Tx < sec3Tn) {
    issues.push({
      id: 'SYNOP-S3-TX-LT-TN',
      severity: 'ERROR',
      code: 'SYNOP_SEC3_TX_BELOW_TN',
      ruleRef: 'WMO-No. 306 FM 12 QC',
      messageEn: `Section 3 maximum temperature (${sec3Tx.toFixed(1)}°C) is lower than minimum temperature (${sec3Tn.toFixed(1)}°C).`,
      messageAr: `الحرارة العظمى في القسم الثالث (${sec3Tx.toFixed(1)}°م) أقل من الحرارة الصغرى (${sec3Tn.toFixed(1)}°م).`,
      suggestionEn: 'Verify Section 3 groups 1snTxTxTx and 2snTnTnTn so Tx ≥ Tn.',
      suggestionAr: 'تحقق من مجموعتي 1snTxTxTx و2snTnTnTn بحيث تكون العظمى ≥ الصغرى.',
    });
  }

  // Cross-group consistency checks
  if (tempC !== null && dewpointC !== null && dewpointC > tempC) {
    issues.push({
      id: 'SYNOP-TD-GT-T',
      severity: 'ERROR',
      code: 'SYNOP_DEWPOINT_EXCEEDS_TEMP',
      ruleRef: 'WMO-No. 306 FM 12 QC',
      messageEn: `SYNOP dew-point temperature (${dewpointC.toFixed(1)}°C) exceeds air temperature (${tempC.toFixed(1)}°C).`,
      messageAr: `نقطة الندى في SYNOP (${dewpointC.toFixed(1)}°م) تتجاوز درجة حرارة الهواء (${tempC.toFixed(1)}°م).`,
      suggestionEn: 'Check groups 1snTTT and 2snTdTdTd so Td ≤ T.',
      suggestionAr: 'راجع مجموعتي 1snTTT و2snTdTdTd بحيث تكون نقطة الندى ≤ درجة الحرارة.',
    });
  }

  if ((iR === '1' || iR === '0') && !hasGroup6Sec1) {
    issues.push({
      id: 'SYNOP-IR-GRP6',
      severity: 'ERROR',
      code: 'IR_MISSING_GROUP_6',
      ruleRef: 'WMO-No. 306 Code Table 1819',
      messageEn: `Indicator iR="${iR}" declares precipitation group 6RRRtR is included in Section 1, but group 6 is missing.`,
      messageAr: `المؤشر iR="${iR}" يشير لوجود مجموعة الهطول 6RRRtR في القسم الأول، ولكن المجموعة 6 مفقودة.`,
      suggestionEn: 'Include group 6RRRtR in Section 1 or set iR=3 (omitted, no precip) / iR=4 (not measured).',
      suggestionAr: 'أدرج المجموعة 6RRRtR في القسم الأول أو اضبط iR=3 (لا هطول) أو iR=4 (غير مقاس).',
    });
  }
  if ((iR === '3' || iR === '4') && hasGroup6Sec1) {
    issues.push({
      id: 'SYNOP-IR-EXTRA6',
      severity: 'ERROR',
      code: 'IR_UNEXPECTED_GROUP_6',
      ruleRef: 'WMO-No. 306 Code Table 1819',
      messageEn: `Indicator iR="${iR}" states group 6RRRtR is omitted, yet group 6 was found in Section 1.`,
      messageAr: `المؤشر iR="${iR}" يعني حذف مجموعة الهطول 6RRRtR، ومع ذلك تم إدراج المجموعة 6 في القسم الأول.`,
      suggestionEn: 'Change iR to 1 (Section 1 only) or 0 (Sections 1 & 3), or remove group 6.',
      suggestionAr: 'غيّر iR إلى 1 أو 0، أو احذف المجموعة 6.',
    });
  }

  if ((ix === '1' || ix === '4') && !hasGroup7Sec1) {
    issues.push({
      id: 'SYNOP-IX-GRP7',
      severity: 'ERROR',
      code: 'IX_MISSING_GROUP_7',
      ruleRef: 'WMO-No. 306 Code Table 1860',
      messageEn: `Indicator ix="${ix}" declares weather group 7wwW1W2 is included, but group 7 is missing.`,
      messageAr: `المؤشر ix="${ix}" يشير لوجود مجموعة الطقس 7wwW1W2، ولكن المجموعة 7 مفقودة.`,
      suggestionEn: 'Add 7wwW1W2 or set ix=2 (manned, no significant weather) / ix=5 (auto, no sig wx).',
      suggestionAr: 'أضف 7wwW1W2 أو اضبط ix=2 (مأهولة دون طقس مهم) أو ix=5 (آلية دون طقس مهم).',
    });
  }
  if ((ix === '2' || ix === '3' || ix === '5' || ix === '6') && hasGroup7Sec1) {
    issues.push({
      id: 'SYNOP-IX-EXTRA7',
      severity: 'ERROR',
      code: 'IX_UNEXPECTED_GROUP_7',
      ruleRef: 'WMO-No. 306 Code Table 1860',
      messageEn: `Indicator ix="${ix}" states weather group 7 is omitted, yet group 7 was included.`,
      messageAr: `المؤشر ix="${ix}" يعني حذف مجموعة الطقس 7، ومع ذلك تم إدراجها.`,
      suggestionEn: 'Set ix=1 (manned) or ix=4 (automated) when including group 7.',
      suggestionAr: 'اضبط ix=1 (مأهولة) أو ix=4 (آلية) عند تضمين المجموعة 7.',
    });
  }

  if (cloudCoverN === '0' && hasGroup8Sec1) {
    issues.push({
      id: 'SYNOP-N0-GRP8',
      severity: 'ERROR',
      code: 'GROUP_8_WITH_CLEAR_SKY',
      ruleRef: 'WMO-No. 306 Reg. 12.2.7.1',
      messageEn: 'Total cloud cover N=0 (clear sky), so group 8NhCLCMCH shall be omitted.',
      messageAr: 'غطاء السحب الكلي N=0 (سماء صافية)، لذا يجب حذف المجموعة 8NhCLCMCH.',
      suggestionEn: 'Omit group 8 when N=0 (or correct N if clouds are present).',
      suggestionAr: 'احذف المجموعة 8 عندما تكون N=0 (أو صحّح قيمة N إن وُجدت سحب).',
    });
  }

  if (hasTerminator) {
    tokens.push({ raw: '=', category: 'TERMINATOR', labelEn: 'End of Report', labelAr: 'نهاية التقرير', meaningEn: 'Standard WMO end-of-report sign (=)', meaningAr: 'علامة نهاية التقرير القياسية (=)', status: 'VALID' });
  } else {
    issues.push({
      id: 'SYNOP-NO-EQ',
      severity: 'INFO',
      code: 'MISSING_END_SIGN',
      ruleRef: 'WMO-No. 306 FM 12',
      messageEn: 'End-of-report terminator ("=") not found. Append "=" before GTS transmission.',
      messageAr: 'علامة نهاية التقرير ("=") غير موجودة. أضف "=" قبل الإرسال عبر GTS.',
      suggestionEn: 'Add "=" at the end of the SYNOP report.',
      suggestionAr: 'أضف "=" في نهاية تقرير SYNOP.',
    });
  }

  return { issues, tokens };
}
