import type { ConcreteReportType, DecodedToken, ValidationIssue } from './types';
import {
  diagnoseMalformedCloudToken,
  diagnoseMalformedToken,
  isMalformedCloudAttempt,
} from './correctionEngine';

const WX_REGEX = /^([+-]|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?(DZ|RA|SN|SG|PL|GR|GS|UP){0,3}(BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS)?$/;
const VALID_WX_MIN = /^(?:([+-]|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?(?:(DZ|RA|SN|SG|PL|GR|GS|UP)+|(BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS))|VCSH|VCFG|VCTS|VCPO|VCFC|VCSS|VCDS|VCVA|VCBLDU|VCBLSA|VCBLSN|TS|\/\/)$/;

export function isValidVisibilityMeters(meters: number): boolean {
  if (meters === 9999) return true;
  if (meters < 0 || meters > 9999) return false;
  if (meters < 800) return meters % 50 === 0;
  if (meters < 5000) return meters % 100 === 0;
  if (meters <= 9000) return meters % 1000 === 0;
  return false;
}

export function isValidRvrMeters(meters: number): boolean {
  if (meters < 0 || meters > 2000) return false;
  if (meters < 400) return meters % 25 === 0;
  if (meters < 800) return meters % 50 === 0;
  return meters % 100 === 0;
}

export function validateWindGroup(
  token: string,
  issues: ValidationIssue[],
  ruleRef: string,
  allowAutoSlashes: boolean
): { valid: boolean; meaningEn: string; meaningAr: string; speedKt?: number; isCalm?: boolean } {
  const m = token.match(/^(\d{3}|VRB|\/\/\/)(P?\d{2,3}|\/\/)(?:G(P?\d{2,3}))?(KT|MPS)$/);
  if (!m) {
    issues.push({
      id: `WIND-FMT-${token}`,
      severity: 'ERROR',
      code: 'WIND_FORMAT',
      ruleRef,
      token,
      messageEn: `Invalid surface wind group "${token}".`,
      messageAr: `مجموعة الرياح السطحية "${token}" غير صحيحة.`,
      suggestionEn: 'Format as dddff[Gff](KT|MPS), e.g., 27012KT, 28015G27KT, VRB03KT, or 00000KT.',
      suggestionAr: 'استخدم الصيغة dddff[Gff](KT|MPS)، مثل 27012KT أو 28015G27KT أو VRB03KT أو 00000KT.',
    });
    return { valid: false, meaningEn: 'Invalid surface wind', meaningAr: 'رياح سطحية غير صالحة' };
  }

  const [, dir, spdRaw, gustRaw, unit] = m;
  let valid = true;

  if ((dir === '///' || spdRaw === '//') && !allowAutoSlashes) {
    valid = false;
    issues.push({
      id: `WIND-SLASH-${token}`,
      severity: 'ERROR',
      code: 'WIND_SLASH_WITHOUT_AUTO',
      ruleRef,
      token,
      messageEn: 'Slashes in wind group are only permitted in fully automated (AUTO) reports when sensors fail.',
      messageAr: 'الشرطات المائلة في مجموعة الرياح مسموحة فقط في التقارير الآلية AUTO عند تعطل الحساسات.',
      suggestionEn: 'Provide observed wind values or include AUTO if from an automated station.',
      suggestionAr: 'أدخل قيم الرياح المرصودة أو أضف مؤشر AUTO إذا كان التقرير من محطة آلية.',
    });
  }

  if (dir === '///' || spdRaw === '//') {
    return {
      valid,
      meaningEn: `Wind sensor missing/unavailable (${unit})`,
      meaningAr: `حساس الرياح غير متوفر (${unit})`,
    };
  }

  const spdNum = parseInt(spdRaw.replace('P', ''), 10);
  const gustNum = gustRaw ? parseInt(gustRaw.replace('P', ''), 10) : undefined;
  const speedKt = unit === 'MPS' ? Math.round(spdNum * 1.94384) : spdNum;
  const isCalm = dir === '000' && spdNum === 0 && !gustRaw;

  if (dir === 'VRB') {
    if (spdNum === 0) {
      valid = false;
      issues.push({
        id: `WIND-VRB-CALM-${token}`,
        severity: 'ERROR',
        code: 'WIND_VRB_CALM',
        ruleRef: 'PANS-MET Ch. 2.2.1.3.1',
        token,
        messageEn: `Calm wind (speed 00) cannot use VRB; encode calm wind as "00000${unit}".`,
        messageAr: `الرياح الساكنة (00) لا يجوز ترميزها بـ VRB؛ يجب ترميزها كـ "00000${unit}".`,
        suggestionEn: `Replace "${token}" with "00000${unit}".`,
        suggestionAr: `استبدل "${token}" بـ "00000${unit}".`,
      });
    }
  } else {
    const dirNum = parseInt(dir, 10);
    if (dirNum === 0 && (spdNum > 0 || gustRaw)) {
      valid = false;
      issues.push({
        id: `WIND-DIR000-${token}`,
        severity: 'ERROR',
        code: 'WIND_DIR_ZERO_NONCALM',
        ruleRef: 'PANS-MET Table A2-2 / A4-1',
        token,
        messageEn: 'Wind direction "000" is reserved strictly for calm wind (00000KT/00000MPS) without gusts. True north must be coded as "360".',
        messageAr: 'اتجاه الرياح "000" مخصص حصراً للرياح الساكنة (00000KT) دون هبات. يجب ترميز الشمال الحقيقي كـ "360".',
        suggestionEn: `Change "${token}" to "360${spdRaw}${gustRaw ? `G${gustRaw}` : ''}${unit}" for northerly wind.`,
        suggestionAr: `غيّر "${token}" إلى "360${spdRaw}${gustRaw ? `G${gustRaw}` : ''}${unit}" للرياح الشمالية.`,
      });
    } else if (dirNum > 360 || dirNum % 10 !== 0) {
      valid = false;
      issues.push({
        id: `WIND-DIRSTEP-${token}`,
        severity: 'ERROR',
        code: 'WIND_DIR_STEP',
        ruleRef: 'PANS-MET Ch. 2.2.1.3.1',
        token,
        messageEn: `Wind direction "${dir}" must be between 010 and 360 rounded to the nearest 10 degrees true.`,
        messageAr: `اتجاه الرياح "${dir}" يجب أن يكون بين 010 و360 مقرباً لأقرب 10 درجات حقيقية.`,
        suggestionEn: 'Round wind direction to a 10-degree increment (010–360).',
        suggestionAr: 'قرّب اتجاه الرياح إلى مضاعفات 10 درجات (010–360).',
      });
    } else if (dirNum > 0 && spdNum === 0) {
      valid = false;
      issues.push({
        id: `WIND-CALM-${token}`,
        severity: 'ERROR',
        code: 'WIND_CALM_DIR',
        ruleRef: 'PANS-MET Ch. 2.2.1.3.1',
        token,
        messageEn: `Calm wind (speed 00) must be encoded with direction 000 ("00000${unit}").`,
        messageAr: `الرياح الساكنة (السرعة 00) يجب ترميزها بالاتجاه 000 ("00000${unit}").`,
        suggestionEn: `Replace "${token}" with "00000${unit}".`,
        suggestionAr: `استبدل "${token}" بـ "00000${unit}".`,
      });
    }
  }

  if (spdRaw.startsWith('P')) {
    if ((unit === 'KT' && spdNum !== 99) || (unit === 'MPS' && spdNum !== 49)) {
      valid = false;
      issues.push({
        id: `WIND-P-${token}`,
        severity: 'ERROR',
        code: 'WIND_ABOVE_THRESHOLD',
        ruleRef: 'PANS-MET Ch. 2.2.1.3.1',
        token,
        messageEn: `Wind speeds ≥ 100 kt / 50 m/s must be coded as P99KT or P49MPS (found ${spdRaw}${unit}).`,
        messageAr: `سرعات الرياح ≥ 100 عقدة أو 50 م/ث يجب ترميزها P99KT أو P49MPS.`,
        suggestionEn: `Use P99KT or P49MPS.`,
        suggestionAr: `استخدم P99KT أو P49MPS.`,
      });
    }
  } else if ((unit === 'KT' && spdNum >= 100) || (unit === 'MPS' && spdNum >= 50)) {
    valid = false;
    issues.push({
      id: `WIND-MAX-${token}`,
      severity: 'ERROR',
      code: 'WIND_EXCEEDS_99KT',
      ruleRef: 'PANS-MET Ch. 2.2.1.3.1',
      token,
      messageEn: `Mean wind speed of ${spdNum} ${unit} must be encoded as ${unit === 'KT' ? 'P99KT' : 'P49MPS'}.`,
      messageAr: `سرعة الرياح المتوسطة ${spdNum} ${unit} يجب ترميزها ${unit === 'KT' ? 'P99KT' : 'P49MPS'}.`,
      suggestionEn: `Replace speed with ${unit === 'KT' ? 'P99KT' : 'P49MPS'}.`,
      suggestionAr: `استبدل السرعة بـ ${unit === 'KT' ? 'P99KT' : 'P49MPS'}.`,
    });
  }

  if (gustNum !== undefined) {
    const minDiff = unit === 'KT' ? 10 : 5;
    if (gustNum <= spdNum) {
      valid = false;
      issues.push({
        id: `WIND-GUST-LOW-${token}`,
        severity: 'ERROR',
        code: 'WIND_GUST_BELOW_MEAN',
        ruleRef: 'PANS-MET Ch. 2.2.1.3.2 c)',
        token,
        messageEn: `Gust speed (${gustNum} ${unit}) must exceed mean wind speed (${spdNum} ${unit}).`,
        messageAr: `سرعة الهبّات (${gustNum} ${unit}) يجب أن تكون أكبر من سرعة الرياح المتوسطة (${spdNum} ${unit}).`,
        suggestionEn: 'Verify gust measurement or omit the gust group if gust < mean + 10 kt (5 m/s).',
        suggestionAr: 'تحقق من قياس الهبات أو احذف مجموعة الهبات إذا كانت أقل من المتوسط + 10 عقد (5 م/ث).',
      });
    } else if (gustNum - spdNum < minDiff && !gustRaw?.startsWith('P')) {
      issues.push({
        id: `WIND-GUST-THRESH-${token}`,
        severity: 'WARNING',
        code: 'WIND_GUST_THRESHOLD',
        ruleRef: 'PANS-MET Ch. 2.2.1.3.2 c)',
        token,
        messageEn: `Gust (${gustNum} ${unit}) exceeds mean (${spdNum} ${unit}) by less than ${minDiff} ${unit}. ICAO requires reporting gusts when max exceeds mean by ≥ 10 kt (5 m/s).`,
        messageAr: `الفارق بين الهبات (${gustNum} ${unit}) والمتوسط (${spdNum} ${unit}) أقل من ${minDiff} ${unit}. معيار إيكاو يتطلب الإبلاغ عند زيادة ≥ 10 عقد (5 م/ث).`,
        suggestionEn: 'Omit gust group unless national/local operational threshold requires it.',
        suggestionAr: 'احذف مجموعة الهبات ما لم تقتضِ متطلبات تشغيلية محلية إدراجها.',
      });
    }
  }

  if (dir === 'VRB' && speedKt > 3) {
    issues.push({
      id: `WIND-VRB-HIGH-${token}`,
      severity: 'INFO',
      code: 'WIND_VRB_ABOVE_3KT',
      ruleRef: 'PANS-MET Ch. 2.2.1.3.2 b)',
      token,
      messageEn: `VRB with speed > 3 kt (${spdNum} ${unit}) is only valid when wind direction varies by ≥ 180° or when a single direction cannot be determined (e.g., thunderstorm passage).`,
      messageAr: `استخدام VRB مع سرعة > 3 عقد مسموح فقط عندما يتغير الاتجاه بـ ≥ 180° أو يتعذر تحديد اتجاه واحد (مثل مرور عاصفة رعدية).`,
      suggestionEn: 'Confirm wind direction variation is ≥ 180°; otherwise code mean direction + dddVddd.',
      suggestionAr: 'تأكد أن تغير الاتجاه ≥ 180°، وإلا رمّز الاتجاه المتوسط مع مجموعة dddVddd.',
    });
  }

  const unitAr = unit === 'KT' ? 'عقدة' : 'م/ث';
  const meaningEn = isCalm
    ? 'Calm wind (0 kt)'
    : `${dir === 'VRB' ? 'Variable direction' : `From ${dir}° true`} at ${spdRaw} ${unit}${gustRaw ? `, gusting ${gustRaw} ${unit}` : ''}`;
  const meaningAr = isCalm
    ? 'رياح ساكنة (0 عقدة)'
    : `${dir === 'VRB' ? 'اتجاه متغير' : `من الاتجاه ${dir}° الحقيقي`} بسرعة ${spdRaw} ${unitAr}${gustRaw ? ` وهبات ${gustRaw} ${unitAr}` : ''}`;

  return { valid, meaningEn, meaningAr, speedKt, isCalm };
}

export function validateCloudGroup(
  token: string,
  issues: ValidationIssue[],
  ruleRef: string,
  allowAutoSlashes: boolean
): { valid: boolean; heightFt?: number; amount?: string; isVerticalVis?: boolean; meaningEn: string; meaningAr: string } {
  if (token === 'NSC') {
    return {
      valid: true,
      amount: 'NSC',
      meaningEn: 'Nil significant cloud (no cloud < 5000 ft / MSA, no CB/TCU)',
      meaningAr: 'لا توجد سحب ذات أهمية تشغيلية (لا سحب دون 5000 قدم ولا CB/TCU)',
    };
  }
  if (token === 'NCD') {
    if (!allowAutoSlashes) {
      issues.push({
        id: `CLD-NCD-${token}`,
        severity: 'ERROR',
        code: 'NCD_WITHOUT_AUTO',
        ruleRef: 'PANS-MET Ch. 2.2.5.4.3 d)',
        token,
        messageEn: '"NCD" (No Cloud Detected) is permitted ONLY in fully automated (AUTO) reports.',
        messageAr: 'الرمز "NCD" (لم تُرصد سحب) مسموح فقط في التقارير الآلية AUTO.',
        suggestionEn: 'Use NSC or CAVOK for manual/human-observed reports.',
        suggestionAr: 'استخدم NSC أو CAVOK في التقارير المرصودة يدوياً.',
      });
      return { valid: false, amount: 'NCD', meaningEn: 'NCD invalid in manual report', meaningAr: 'NCD غير صالح في التقرير اليدوي' };
    }
    return {
      valid: true,
      amount: 'NCD',
      meaningEn: 'No cloud detected by automated ceilometer',
      meaningAr: 'لم يرصد جهاز قياس ارتفاع السحب الآلي أي سحب',
    };
  }

  const vvMatch = token.match(/^VV(\d{3}|\/\/\/)$/);
  if (vvMatch) {
    const val = vvMatch[1];
    if (val === '///') {
      return {
        valid: true,
        isVerticalVis: true,
        meaningEn: 'Sky obscured, vertical visibility unavailable',
        meaningAr: 'السماء محجوبة والرؤية الرأسية غير متوفرة',
      };
    }
    const hFt = parseInt(val, 10) * 100;
    let vvOk = true;
    if (hFt > 2000) {
      vvOk = false;
      issues.push({
        id: `CLD-VV-MAX-${token}`,
        severity: 'ERROR',
        code: 'VV_OUT_OF_RANGE',
        ruleRef: 'PANS-MET Table A2-5',
        token,
        messageEn: `Vertical visibility ${hFt} ft exceeds standard ICAO reporting range (VV000–VV020 / 0–2000 ft).`,
        messageAr: `الرؤية الرأسية ${hFt} قدم تتجاوز النطاق القياسي لإيكاو (VV000–VV020 / حتى 2000 قدم).`,
        suggestionEn: 'Encode vertical visibility between VV000 and VV020 (or use cloud layers if sky is not obscured).',
        suggestionAr: 'رمّز الرؤية الرأسية بين VV000 وVV020 (أو استخدم طبقات السحب إذا لم تكن السماء محجوبة).',
      });
    }
    return {
      valid: vvOk,
      heightFt: hFt,
      isVerticalVis: true,
      meaningEn: `Sky obscured, vertical visibility ${hFt} ft`,
      meaningAr: `السماء محجوبة، الرؤية الرأسية ${hFt} قدم`,
    };
  }

  const m = token.match(/^(FEW|SCT|BKN|OVC|\/\/\/)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/);
  if (!m) {
    const diag = diagnoseMalformedCloudToken(token);
    issues.push({
      id: `CLD-FMT-${token}`,
      severity: 'ERROR',
      code: 'CLOUD_FORMAT',
      ruleRef,
      token,
      correctedToken: diag?.correctedToken,
      correctExampleEn:
        diag?.correctExampleEn || 'FEW030  /  FEW030TCU  /  SCT025CB  /  BKN040  /  VV003  /  NSC',
      correctExampleAr:
        diag?.correctExampleAr || 'FEW030  /  FEW030TCU  /  SCT025CB  /  BKN040  /  VV003  /  NSC',
      messageEn: diag?.messageEn || `Invalid cloud group "${token}".`,
      messageAr: diag?.messageAr || `مجموعة السحب "${token}" غير صحيحة.`,
      suggestionEn:
        diag?.suggestionEn || 'Use (FEW|SCT|BKN|OVC)nnn[CB|TCU], VVnnn, NSC, or NCD (AUTO only).',
      suggestionAr:
        diag?.suggestionAr || 'استخدم (FEW|SCT|BKN|OVC)nnn[CB|TCU] أو VVnnn أو NSC أو NCD (للآلي فقط).',
    });
    return {
      valid: false,
      meaningEn: diag?.correctedToken
        ? `Invalid cloud group (correct: ${diag.correctedToken})`
        : 'Invalid cloud group',
      meaningAr: diag?.correctedToken
        ? `مجموعة سحب غير صالحة (الصحيح: ${diag.correctedToken})`
        : 'مجموعة سحب غير صالحة',
    };
  }

  const [, amt, hRaw, type] = m;
  let valid = true;
  if ((amt === '///' || hRaw === '///' || type === '///') && !allowAutoSlashes) {
    valid = false;
    issues.push({
      id: `CLD-SLASH-${token}`,
      severity: 'ERROR',
      code: 'CLOUD_SLASH_WITHOUT_AUTO',
      ruleRef: 'PANS-MET Ch. 2.2.5.4.3',
      token,
      messageEn: 'Slashes ("///") in cloud groups are only permitted in AUTO reports.',
      messageAr: 'الشرطات المائلة ("///") في مجموعات السحب مسموحة فقط في التقارير الآلية AUTO.',
      suggestionEn: 'Replace slashes with observed cloud amount/height or include AUTO.',
      suggestionAr: 'استبدل الشرطات بكمية وارتفاع السحب المرصودة أو أضف AUTO.',
    });
  }

  const heightFt = hRaw === '///' ? undefined : parseInt(hRaw, 10) * 100;
  if (heightFt !== undefined && heightFt > 25000) {
    valid = false;
    issues.push({
      id: `CLD-HT-MAX-${token}`,
      severity: 'ERROR',
      code: 'CLOUD_HEIGHT_OUT_OF_RANGE',
      ruleRef: 'PANS-MET Table A2-5',
      token,
      messageEn: `Cloud base height ${heightFt} ft in "${token}" exceeds realistic aerodrome cloud reporting range (000–250).`,
      messageAr: `ارتفاع قاعدة السحب ${heightFt} قدم في "${token}" يتجاوز النطاق القياسي للإبلاغ عن سحب المطار.`,
      suggestionEn: 'Encode cloud base height in hundreds of feet (standard aerodrome range 000–100, max 250).',
      suggestionAr: 'رمّز ارتفاع قاعدة السحب بمئات الأقدام (النطاق القياسي 000–100، والحد الأقصى 250).',
    });
  }
  const amtMapEn: Record<string, string> = {
    FEW: 'Few (1–2 oktas)',
    SCT: 'Scattered (3–4 oktas)',
    BKN: 'Broken (5–7 oktas)',
    OVC: 'Overcast (8 oktas)',
    '///': 'Unknown amount',
  };
  const amtMapAr: Record<string, string> = {
    FEW: 'قليل (1–2 ثُمن)',
    SCT: 'متفرق (3–4 أثمان)',
    BKN: 'متقطع (5–7 أثمان)',
    OVC: 'ملبد (8 أثمان)',
    '///': 'كمية غير محددة',
  };
  const typeEn = type === 'CB' ? ', Cumulonimbus (CB)' : type === 'TCU' ? ', Towering Cumulus (TCU)' : type === '///' ? ', convective type unavailable' : '';
  const typeAr = type === 'CB' ? '، ركامي مزني (CB)' : type === 'TCU' ? '، ركامي شاهق (TCU)' : type === '///' ? '، نوع السحب الركامية غير متاح' : '';

  return {
    valid,
    heightFt,
    amount: amt,
    meaningEn: `${amtMapEn[amt]} at ${heightFt !== undefined ? `${heightFt} ft` : 'unknown height'}${typeEn}`,
    meaningAr: `${amtMapAr[amt]} على ارتفاع ${heightFt !== undefined ? `${heightFt} قدم` : 'غير معروف'}${typeAr}`,
  };
}

export function validateWeatherToken(token: string): boolean {
  if (token === 'NSW') return false; // NSW is only valid in Trend / TAF change groups
  if (token === '//') return true;
  return VALID_WX_MIN.test(token) && WX_REGEX.test(token);
}

export function describeWeatherEn(token: string): string {
  if (token === '//') return 'Present weather sensor unavailable (AUTO)';
  if (token === 'NSW') return 'Nil significant weather';
  const parts: string[] = [];
  let rest = token;
  if (rest.startsWith('-')) {
    parts.push('Light');
    rest = rest.slice(1);
  } else if (rest.startsWith('+')) {
    parts.push('Heavy');
    rest = rest.slice(1);
  } else if (rest.startsWith('VC')) {
    parts.push('In vicinity (8–16 km)');
    rest = rest.slice(2);
  }
  const dict: Record<string, string> = {
    MI: 'shallow', BC: 'patches of', PR: 'partial', DR: 'low drifting', BL: 'blowing', SH: 'showers of', TS: 'thunderstorm with', FZ: 'freezing',
    DZ: 'drizzle', RA: 'rain', SN: 'snow', SG: 'snow grains', PL: 'ice pellets', GR: 'hail', GS: 'small hail', UP: 'unidentified precip',
    BR: 'mist', FG: 'fog', FU: 'smoke', VA: 'volcanic ash', DU: 'widespread dust', SA: 'sand', HZ: 'haze',
    PO: 'dust/sand whirls', SQ: 'squalls', FC: 'funnel cloud', SS: 'sandstorm', DS: 'duststorm',
  };
  for (let i = 0; i < rest.length; i += 2) {
    const code = rest.slice(i, i + 2);
    parts.push(dict[code] || code);
  }
  return parts.join(' ').replace(/^./, (c) => c.toUpperCase());
}

export function describeWeatherAr(token: string): string {
  if (token === '//') return 'حساس الطقس الحالي غير متوفر (AUTO)';
  if (token === 'NSW') return 'لا يوجد طقس ذو أهمية';
  const parts: string[] = [];
  let rest = token;
  if (rest.startsWith('-')) {
    parts.push('خفيف');
    rest = rest.slice(1);
  } else if (rest.startsWith('+')) {
    parts.push('غزير/كثيف');
    rest = rest.slice(1);
  } else if (rest.startsWith('VC')) {
    parts.push('في محيط المطار (8–16 كم)');
    rest = rest.slice(2);
  }
  const dict: Record<string, string> = {
    MI: 'ضحل', BC: 'بقع من', PR: 'جزئي', DR: 'مثار منخفض', BL: 'مثار', SH: 'زخات', TS: 'عاصفة رعدية مع', FZ: 'متجمد',
    DZ: 'رذاذ', RA: 'مطر', SN: 'ثلج', SG: 'حبيبات ثلجية', PL: 'كريات جليدية', GR: 'بَرَد', GS: 'برد صغير', UP: 'هطول غير محدد',
    BR: 'شابورة مائية', FG: 'ضباب', FU: 'دخان', VA: 'رماد بركاني', DU: 'غبار واسع الانتشار', SA: 'رمال', HZ: 'عوالق ترابية/سديم',
    PO: 'دوامات غبارية', SQ: 'عصف ريحي', FC: 'سحابة قمعية', SS: 'عاصفة رملية', DS: 'عاصفة غبارية',
  };
  for (let i = 0; i < rest.length; i += 2) {
    const code = rest.slice(i, i + 2);
    parts.push(dict[code] || code);
  }
  return parts.join(' ');
}

export function validateMetarOrSpeci(
  bodyText: string,
  type: ConcreteReportType
): { issues: ValidationIssue[]; tokens: DecodedToken[] } {
  const issues: ValidationIssue[] = [];
  const tokens: DecodedToken[] = [];

  const cleaned = bodyText.replace(/\s+/g, ' ').trim();
  const hasTerminator = cleaned.endsWith('=');
  const rawTokens = cleaned.replace(/=+$/, '').trim().split(/\s+/).filter(Boolean);

  if (rawTokens.length === 0) {
    issues.push({
      id: 'METAR-EMPTY',
      severity: 'ERROR',
      code: 'EMPTY_REPORT',
      ruleRef: 'PANS-MET Table A2-2',
      messageEn: 'Report body is empty.',
      messageAr: 'نص التقرير فارغ.',
      suggestionEn: 'Enter a valid METAR or SPECI report.',
      suggestionAr: 'أدخل تقرير METAR أو SPECI صالحاً.',
    });
    return { issues, tokens };
  }

  let idx = 0;

  // 1. Report Type Header
  const head = rawTokens[idx];
  if (head === 'METAR' || head === 'SPECI') {
    if (type !== head) {
      issues.push({
        id: 'METAR-TYPE-MISMATCH',
        severity: 'ERROR',
        code: 'TYPE_SELECTOR_MISMATCH',
        ruleRef: 'PANS-MET Table A2-2',
        token: head,
        messageEn: `Message starts with "${head}" while "${type}" was explicitly selected.`,
        messageAr: `الرسالة تبدأ بـ "${head}" بينما تم اختيار "${type}" يدوياً.`,
        suggestionEn: `Change message header to ${type} or switch selector to Auto-Detect.`,
        suggestionAr: `غيّر ترويسة الرسالة إلى ${type} أو بدّل القائمة إلى الكشف التلقائي.`,
      });
    }
    tokens.push({
      raw: head,
      category: 'HEADER',
      labelEn: 'Report Type',
      labelAr: 'نوع التقرير',
      meaningEn: head === 'METAR' ? 'Aerodrome routine meteorological report' : 'Aerodrome special meteorological report',
      meaningAr: head === 'METAR' ? 'تقرير أرصاد جوية روتيني للمطار' : 'تقرير أرصاد جوية خاص للمطار',
      status: 'VALID',
    });
    idx++;

    if (rawTokens[idx] === 'COR') {
      tokens.push({
        raw: 'COR',
        category: 'HEADER',
        labelEn: 'Correction Indicator',
        labelAr: 'مؤشر التصحيح',
        meaningEn: 'Corrected meteorological report',
        meaningAr: 'تقرير أرصاد جوية مصحح',
        status: 'VALID',
      });
      idx++;
    }
  } else {
    issues.push({
      id: 'METAR-NO-HEAD',
      severity: 'ERROR',
      code: 'MISSING_REPORT_TYPE',
      ruleRef: 'PANS-MET Table A2-2',
      token: head,
      messageEn: 'Report must begin with "METAR" or "SPECI" (optionally followed by "COR").',
      messageAr: 'يجب أن يبدأ التقرير بكلمة "METAR" أو "SPECI" (ويمكن أن يتبعها "COR").',
      suggestionEn: 'Prefix the message with METAR or SPECI.',
      suggestionAr: 'أضف METAR أو SPECI في بداية الرسالة.',
    });
  }

  // 2. ICAO Location Indicator
  const station = rawTokens[idx];
  if (!station || !/^[A-Z]{4}$/.test(station)) {
    issues.push({
      id: 'METAR-STATION',
      severity: 'ERROR',
      code: 'INVALID_ICAO_LOCATION',
      ruleRef: 'PANS-MET Table A2-2 & Doc 7910',
      token: station,
      messageEn: `Invalid or missing 4-letter ICAO location indicator ("${station || ''}").`,
      messageAr: `مؤشر الموقع الدولي إيكاو من 4 أحرف مفقود أو غير صالح ("${station || ''}").`,
      suggestionEn: 'Use a valid 4-letter ICAO code (e.g., OJAI, OJAM, OJAQ).',
      suggestionAr: 'استخدم رمز إيكاو صالحاً من 4 أحرف (مثل OJAI أو OJAM أو OJAQ).',
    });
  } else {
    const jmdStations: Record<string, { en: string; ar: string }> = {
      OJAI: { en: 'Queen Alia International Airport (Amman)', ar: 'مطار الملكة علياء الدولي (عمّان)' },
      OJAM: { en: 'Amman Civil Airport (Marka)', ar: 'مطار عمّان المدني (ماركا)' },
      OJAQ: { en: 'King Hussein International Airport (Aqaba)', ar: 'مطار الملك الحسين الدولي (العقبة)' },
      OJMF: { en: 'King Hussein Air Base (Mafraq)', ar: 'قاعدة الملك الحسين الجوية (المفرق)' },
    };
    tokens.push({
      raw: station,
      category: 'STATION',
      labelEn: 'ICAO Aerodrome Indicator',
      labelAr: 'مؤشر المطار (إيكاو)',
      meaningEn: jmdStations[station]?.en || `ICAO Aerodrome ${station}`,
      meaningAr: jmdStations[station]?.ar || `مطار إيكاو ${station}`,
      status: 'VALID',
    });
    idx++;
  }

  // 3. Date and Time of Observation (DDHHMMZ)
  const timeTok = rawTokens[idx];
  if (!timeTok || !/^\d{6}Z$/.test(timeTok)) {
    issues.push({
      id: 'METAR-TIME',
      severity: 'ERROR',
      code: 'INVALID_OBS_TIME',
      ruleRef: 'PANS-MET Table A2-2',
      token: timeTok,
      messageEn: `Invalid or missing observation date-time group ("${timeTok || ''}"). Expected DDHHMMZ.`,
      messageAr: `مجموعة تاريخ ووقت الرصد غير صالحة أو مفقودة ("${timeTok || ''}"). الصيغة المطلوبة DDHHMMZ.`,
      suggestionEn: 'Format as 6 digits + Z (e.g., 110600Z).',
      suggestionAr: 'اكتب 6 أرقام متبوعة بالحرف Z (مثل 110600Z).',
    });
  } else {
    const dd = parseInt(timeTok.slice(0, 2), 10);
    const hh = parseInt(timeTok.slice(2, 4), 10);
    const mm = parseInt(timeTok.slice(4, 6), 10);
    const timeValid = dd >= 1 && dd <= 31 && hh <= 23 && mm <= 59;
    if (!timeValid) {
      issues.push({
        id: 'METAR-TIME-VAL',
        severity: 'ERROR',
        code: 'INVALID_OBS_TIME_VALUE',
        ruleRef: 'PANS-MET Table A2-2',
        token: timeTok,
        messageEn: `Observation time "${timeTok}" has out-of-range day (${dd}), hour (${hh}), or minute (${mm}).`,
        messageAr: `وقت الرصد "${timeTok}" يحتوي على قيم خارج النطاق لليوم أو الساعة أو الدقيقة.`,
        suggestionEn: 'Ensure DD is 01–31, HH is 00–23, and MM is 00–59.',
        suggestionAr: 'تأكد أن اليوم 01–31 والساعة 00–23 والدقيقة 00–59.',
      });
    }
    tokens.push({
      raw: timeTok,
      category: 'TIME',
      labelEn: 'Observation Time (UTC)',
      labelAr: 'وقت الرصد (UTC)',
      meaningEn: `Day ${timeTok.slice(0, 2)} at ${timeTok.slice(2, 4)}:${timeTok.slice(4, 6)} UTC`,
      meaningAr: `اليوم ${timeTok.slice(0, 2)} الساعة ${timeTok.slice(2, 4)}:${timeTok.slice(4, 6)} UTC`,
      status: timeValid ? 'VALID' : 'ERROR',
    });
    idx++;
  }

  // 4. Optional NIL or AUTO
  if (rawTokens[idx] === 'NIL') {
    tokens.push({
      raw: 'NIL',
      category: 'HEADER',
      labelEn: 'Missing Report Indicator',
      labelAr: 'مؤشر فقدان التقرير',
      meaningEn: 'Missing meteorological report (NIL)',
      meaningAr: 'تقرير أرصاد مفقود (NIL)',
      status: 'VALID',
    });
    idx++;
    if (idx < rawTokens.length) {
      issues.push({
        id: 'METAR-NIL-EXTRA',
        severity: 'ERROR',
        code: 'TOKENS_AFTER_NIL',
        ruleRef: 'PANS-MET Table A2-2',
        token: rawTokens.slice(idx).join(' '),
        messageEn: 'No meteorological elements may follow "NIL".',
        messageAr: 'لا يجوز إدراج أي عناصر أرصاد بعد مؤشر "NIL".',
        suggestionEn: 'Remove all tokens after NIL.',
        suggestionAr: 'احذف جميع الرموز التي تلي NIL.',
      });
    }
    if (hasTerminator) {
      tokens.push({ raw: '=', category: 'TERMINATOR', labelEn: 'End of Report', labelAr: 'نهاية التقرير', meaningEn: 'End-of-message terminator', meaningAr: 'علامة نهاية التقرير', status: 'VALID' });
    }
    return { issues, tokens };
  }

  let isAuto = false;
  if (rawTokens[idx] === 'AUTO') {
    isAuto = true;
    tokens.push({
      raw: 'AUTO',
      category: 'HEADER',
      labelEn: 'Automated Report',
      labelAr: 'تقرير آلي',
      meaningEn: 'Fully automated observation without human intervention',
      meaningAr: 'رصد آلي بالكامل دون تدخل بشري',
      status: 'VALID',
    });
    idx++;
  }

  // 5. Surface Wind
  let meanWindKt: number | undefined;
  if (idx < rawTokens.length) {
    const wTok = rawTokens[idx];
    const wRes = validateWindGroup(wTok, issues, 'PANS-MET Ch. 2.2.1 & Table A2-2', isAuto);
    meanWindKt = wRes.speedKt;
    tokens.push({
      raw: wTok,
      category: 'WIND',
      labelEn: 'Surface Wind',
      labelAr: 'الرياح السطحية',
      meaningEn: wRes.meaningEn,
      meaningAr: wRes.meaningAr,
      status: wRes.valid ? 'VALID' : 'ERROR',
    });
    idx++;

    // Optional directional variation dddVddd
    if (idx < rawTokens.length && /^\d{3}V\d{3}$/.test(rawTokens[idx])) {
      const varTok = rawTokens[idx];
      const d1 = parseInt(varTok.slice(0, 3), 10);
      const d2 = parseInt(varTok.slice(4, 7), 10);
      let varValid = true;
      if (wRes.isCalm || wTok.startsWith('VRB')) {
        varValid = false;
        issues.push({
          id: 'WIND-VAR-CALM-VRB',
          severity: 'ERROR',
          code: 'WIND_VAR_WITH_CALM_OR_VRB',
          ruleRef: 'PANS-MET Ch. 2.2.1.3.2 a)',
          token: varTok,
          messageEn: `Wind direction variation "${varTok}" cannot be used with calm (00000) or variable (VRB) wind.`,
          messageAr: `مجموعة تغير اتجاه الرياح "${varTok}" لا يجوز استخدامها مع الرياح الساكنة (00000) أو المتغيرة (VRB).`,
          suggestionEn: 'Remove dddVddd when wind is calm or VRB.',
          suggestionAr: 'احذف مجموعة dddVddd عند كون الرياح ساكنة أو متغيرة VRB.',
        });
      }
      if (d1 < 10 || d1 > 360 || d2 < 10 || d2 > 360 || d1 % 10 !== 0 || d2 % 10 !== 0) {
        varValid = false;
        issues.push({
          id: 'WIND-VAR-VAL',
          severity: 'ERROR',
          code: 'WIND_VAR_STEP',
          ruleRef: 'PANS-MET Ch. 2.2.1.3.2 a)',
          token: varTok,
          messageEn: `Wind variation "${varTok}" must use 10-degree increments between 010 and 360.`,
          messageAr: `تغير اتجاه الرياح "${varTok}" يجب أن يكون بمضاعفات 10 درجات بين 010 و360.`,
          suggestionEn: 'Use valid 10-degree directions in clockwise order (e.g., 240V320).',
          suggestionAr: 'استخدم اتجاهات صالحة بمضاعفات 10 درجات باتجاه عقارب الساعة (مثل 240V320).',
        });
      } else {
        const diff = (d2 - d1 + 360) % 360;
        if (diff < 60 || diff >= 180) {
          varValid = false;
          issues.push({
            id: 'WIND-VAR-RANGE',
            severity: 'ERROR',
            code: 'WIND_VAR_ANGLE',
            ruleRef: 'PANS-MET Ch. 2.2.1.3.2 a)',
            token: varTok,
            messageEn: `Wind variation "${varTok}" spans ${diff}°. ICAO requires total variation ≥ 60° and < 180°.`,
            messageAr: `تغير اتجاه الرياح "${varTok}" يبلغ ${diff}°. يشترط إيكاو أن يكون التغير ≥ 60° وأقل من 180°.`,
            suggestionEn: 'Omit dddVddd if < 60°, or use VRB if ≥ 180°.',
            suggestionAr: 'احذف مجموعة التغير إذا كانت < 60°، أو استخدم VRB إذا كانت ≥ 180°.',
          });
        }
        if (meanWindKt !== undefined && meanWindKt < 3) {
          issues.push({
            id: 'WIND-VAR-SPEED',
            severity: 'WARNING',
            code: 'WIND_VAR_LOW_SPEED',
            ruleRef: 'PANS-MET Ch. 2.2.1.3.2 a)',
            token: varTok,
            messageEn: `Directional variation "${varTok}" should only be used when mean wind speed ≥ 3 kt (1.5 m/s); otherwise code VRB.`,
            messageAr: `مجموعة تغير الاتجاه "${varTok}" تُستخدم فقط عندما تكون سرعة الرياح ≥ 3 عقد (1.5 م/ث)، وإلا يُستخدم VRB.`,
            suggestionEn: 'Use VRB when mean wind speed is < 3 kt and direction varies ≥ 60°.',
            suggestionAr: 'استخدم VRB عندما تقل سرعة الرياح عن 3 عقد مع تغير اتجاه ≥ 60°.',
          });
        }
      }
      tokens.push({
        raw: varTok,
        category: 'WIND',
        labelEn: 'Wind Direction Variation',
        labelAr: 'تغير اتجاه الرياح',
        meaningEn: `Wind varying clockwise between ${varTok.slice(0, 3)}° and ${varTok.slice(4, 7)}°`,
        meaningAr: `الرياح تتغير باتجاه عقارب الساعة بين ${varTok.slice(0, 3)}° و${varTok.slice(4, 7)}°`,
        status: varValid ? 'VALID' : 'ERROR',
      });
      idx++;
    }
  } else {
    issues.push({
      id: 'METAR-NO-WIND',
      severity: 'ERROR',
      code: 'MISSING_WIND',
      ruleRef: 'PANS-MET Table A2-2',
      messageEn: 'Missing mandatory surface wind group.',
      messageAr: 'مجموعة الرياح السطحية الإلزامية مفقودة.',
      suggestionEn: 'Add surface wind group (e.g., 27010KT or 00000KT).',
      suggestionAr: 'أضف مجموعة الرياح السطحية (مثل 27010KT أو 00000KT).',
    });
  }

  // 6. CAVOK or Visibility + RVR + Weather + Clouds
  let isCavok = false;
  let prevailingVisM: number | undefined;
  let rvrCount = 0;
  let wxCount = 0;

  if (rawTokens[idx] === 'CAVOK') {
    isCavok = true;
    tokens.push({
      raw: 'CAVOK',
      category: 'VISIBILITY',
      labelEn: 'CAVOK',
      labelAr: 'رؤية وسحب صافية (CAVOK)',
      meaningEn: 'Visibility ≥ 10 km, no cloud < 5000 ft / MSA, no CB/TCU, no significant weather',
      meaningAr: 'الرؤية ≥ 10 كم، لا سحب دون 5000 قدم، لا سحب CB/TCU، ولا طقس ذو أهمية',
      status: 'VALID',
    });
    idx++;
  } else {
    // Prevailing Visibility
    const visTok = rawTokens[idx];
    if (visTok && /^(\d{4}|\/\/\/\/)$/.test(visTok)) {
      let visValid = true;
      if (visTok === '////') {
        if (!isAuto) {
          visValid = false;
          issues.push({
            id: 'VIS-SLASH',
            severity: 'ERROR',
            code: 'VIS_SLASH_WITHOUT_AUTO',
            ruleRef: 'PANS-MET Table A2-2',
            token: visTok,
            messageEn: 'Visibility "////" is only permitted in AUTO reports.',
            messageAr: 'ترميز الرؤية "////" مسموح فقط في التقارير الآلية AUTO.',
            suggestionEn: 'Enter 4-digit prevailing visibility in metres (e.g., 9999 or 3000).',
            suggestionAr: 'أدخل مدى الرؤية السائد من 4 أرقام بالأمتار (مثل 9999 أو 3000).',
          });
        }
      } else {
        prevailingVisM = parseInt(visTok, 10);
        if (!isValidVisibilityMeters(prevailingVisM)) {
          visValid = false;
          issues.push({
            id: 'VIS-STEP',
            severity: 'ERROR',
            code: 'VIS_INVALID_STEP',
            ruleRef: 'PANS-MET Ch. 2.2.2.4.3 & Table A2-5',
            token: visTok,
            messageEn: `Visibility "${visTok}" violates ICAO rounding increments (<800 m: 50 m steps; 800–4900 m: 100 m steps; 5000–9000 m: 1000 m steps; ≥10 km: 9999).`,
            messageAr: `مدى الرؤية "${visTok}" يخالف خطوات التقريب القياسية لإيكاو (أقل من 800 م: كل 50 م؛ 800–4900 م: كل 100 م؛ 5000–9000 م: كل 1000 م؛ ≥10 كم: 9999).`,
            suggestionEn: 'Round visibility DOWN to the nearest valid ICAO step (e.g., 9500 → 9000, 1250 → 1200).',
            suggestionAr: 'قرّب مدى الرؤية للأسفل إلى أقرب خطوة إيكاو قياسية (مثل 9500 ← 9000، 1250 ← 1200).',
          });
        }
      }
      tokens.push({
        raw: visTok,
        category: 'VISIBILITY',
        labelEn: 'Prevailing Visibility',
        labelAr: 'مدى الرؤية السائد',
        meaningEn:
          visTok === '////'
            ? 'Visibility sensor unavailable'
            : prevailingVisM === 9999
              ? '10 km or more'
              : `${prevailingVisM} metres`,
        meaningAr:
          visTok === '////'
            ? 'حساس الرؤية غير متوفر'
            : prevailingVisM === 9999
              ? '10 كم أو أكثر'
              : `${prevailingVisM} متر`,
        status: visValid ? 'VALID' : 'ERROR',
      });
      idx++;

      // Optional minimum visibility with compass direction (e.g., 1200NW or 0800N or 1500)
      if (idx < rawTokens.length && /^\d{4}(N|NE|E|SE|S|SW|W|NW)?$/.test(rawTokens[idx]) && !/^(0|1|2|3|4|5|6|7|8|9)\d{3}$/.test(rawTokens[idx]) === false) {
        const minVisTok = rawTokens[idx];
        // Make sure it's not mistaking something else; min visibility is 4 digits + optional 1-2 letter compass dir
        if (/^\d{4}(N|NE|E|SE|S|SW|W|NW)?$/.test(minVisTok)) {
          const minM = parseInt(minVisTok.slice(0, 4), 10);
          const dir = minVisTok.slice(4);
          let minValid = isValidVisibilityMeters(minM);
          if (!minValid) {
            issues.push({
              id: 'MINVIS-STEP',
              severity: 'ERROR',
              code: 'MIN_VIS_STEP',
              ruleRef: 'PANS-MET Ch. 2.2.2.4.3',
              token: minVisTok,
              messageEn: `Minimum visibility "${minVisTok}" violates ICAO rounding increments.`,
              messageAr: `الحد الأدنى للرؤية "${minVisTok}" يخالف خطوات التقريب القياسية لإيكاو.`,
              suggestionEn: 'Round minimum visibility down to the valid ICAO step.',
              suggestionAr: 'قرّب الحد الأدنى للرؤية للأسفل لأقرب خطوة قياسية.',
            });
          } else if (minM === 9999 || (prevailingVisM !== undefined && minM >= prevailingVisM)) {
            minValid = false;
            issues.push({
              id: 'MINVIS-GT',
              severity: 'ERROR',
              code: 'MIN_VIS_NOT_LOWER',
              ruleRef: 'PANS-MET Ch. 2.2.2.4.2 b)',
              token: minVisTok,
              messageEn: `Minimum visibility (${minM} m) must be strictly lower than prevailing visibility (${prevailingVisM ?? '9999'} m) and < 5000 m.`,
              messageAr: `الحد الأدنى للرؤية (${minM} م) يجب أن يكون أقل من مدى الرؤية السائد (${prevailingVisM ?? '9999'} م) وأقل من 5000 م.`,
              suggestionEn: 'Omit minimum visibility if it is not lower than prevailing visibility.',
              suggestionAr: 'احذف مجموعة الرؤية الدنيا إذا لم تكن أقل من الرؤية السائدة.',
            });
          }
          tokens.push({
            raw: minVisTok,
            category: 'VISIBILITY',
            labelEn: 'Minimum Visibility',
            labelAr: 'الحد الأدنى للرؤية',
            meaningEn: `Minimum ${minM} m${dir ? ` to the ${dir}` : ''}`,
            meaningAr: `الحد الأدنى ${minM} م${dir ? ` باتجاه ${dir}` : ''}`,
            status: minValid ? 'VALID' : 'ERROR',
          });
          idx++;
        }
      } else if (idx < rawTokens.length && /^\d{4}NDV$/.test(rawTokens[idx])) {
        // NDV is attached to visibility in AUTO reports (handled if entered directly as 4-digit + NDV)
        idx++;
      }
    } else if (visTok && /^\d{4}NDV$/.test(visTok)) {
      const mVal = parseInt(visTok.slice(0, 4), 10);
      const ok = isAuto && isValidVisibilityMeters(mVal);
      if (!isAuto) {
        issues.push({
          id: 'VIS-NDV-AUTO',
          severity: 'ERROR',
          code: 'NDV_WITHOUT_AUTO',
          ruleRef: 'PANS-MET Table A2-2 Note 14',
          token: visTok,
          messageEn: '"NDV" (No Directional Variation) is only valid in AUTO reports.',
          messageAr: 'الرمز "NDV" مسموح فقط في التقارير الآلية AUTO.',
          suggestionEn: 'Remove NDV in manual reports or include AUTO.',
          suggestionAr: 'احذف NDV في التقارير اليدوية أو أضف AUTO.',
        });
      }
      tokens.push({
        raw: visTok,
        category: 'VISIBILITY',
        labelEn: 'Visibility (NDV)',
        labelAr: 'الرؤية (دون تباين اتجاهي)',
        meaningEn: `${mVal === 9999 ? '≥ 10 km' : `${mVal} m`}, no directional variation (AUTO)`,
        meaningAr: `${mVal === 9999 ? '10 كم فأكثر' : `${mVal} م`}، دون تباين اتجاهي (آلي)`,
        status: ok ? 'VALID' : 'ERROR',
      });
      prevailingVisM = mVal;
      idx++;
    } else if (visTok && /^(\d{3}|\d{5}|\d{3,5}M|\d{1,2}KM)$/.test(visTok)) {
      const diag = diagnoseMalformedToken(visTok, type);
      issues.push({
        id: `VIS-FMT-${visTok}`,
        severity: 'ERROR',
        code: 'VIS_INVALID_STEP',
        ruleRef: 'PANS-MET Ch. 2.2.2 & Table A2-2',
        token: visTok,
        correctedToken: diag?.correctedToken,
        correctExampleEn: diag?.correctExampleEn,
        correctExampleAr: diag?.correctExampleAr,
        messageEn: `Malformed prevailing visibility group "${visTok}". Encode visibility as 4 digits in metres without units (or 9999 for ≥ 10 km).`,
        messageAr: `مجموعة مدى الرؤية السائد "${visTok}" غير صحيحة الصياغة. رمّز الرؤية بـ 4 أرقام بالأمتار دون وحدات (أو 9999 لـ ≥ 10 كم).`,
        suggestionEn: diag?.correctedToken
          ? `Replace "${visTok}" with "${diag.correctedToken}".`
          : 'Enter 4-digit prevailing visibility in metres (e.g., 9999, 4000, 0600).',
        suggestionAr: diag?.correctedToken
          ? `استبدل "${visTok}" بـ "${diag.correctedToken}".`
          : 'أدخل مدى الرؤية السائد بـ 4 أرقام بالأمتار (مثل 9999 أو 4000 أو 0600).',
      });
      tokens.push({
        raw: visTok,
        category: 'VISIBILITY',
        labelEn: 'Prevailing Visibility (Invalid)',
        labelAr: 'مدى الرؤية السائد (خاطئ)',
        meaningEn: diag?.correctedToken
          ? `Invalid visibility format (correct: ${diag.correctedToken})`
          : 'Invalid visibility format',
        meaningAr: diag?.correctedToken
          ? `صيغة رؤية خاطئة (الصحيح: ${diag.correctedToken})`
          : 'صيغة رؤية خاطئة',
        status: 'ERROR',
      });
      idx++;
    } else {
      issues.push({
        id: 'METAR-NO-VIS',
        severity: 'ERROR',
        code: 'MISSING_VISIBILITY',
        ruleRef: 'PANS-MET Table A2-2',
        token: visTok,
        messageEn: 'Missing mandatory prevailing visibility (4 digits) or CAVOK.',
        messageAr: 'مدى الرؤية السائد الإلزامي (4 أرقام) أو CAVOK مفقود.',
        suggestionEn: 'Insert prevailing visibility (e.g., 9999, 4000) or CAVOK.',
        suggestionAr: 'أدخل مدى الرؤية السائد (مثل 9999 أو 4000) أو CAVOK.',
      });
    }

    // 7. Runway Visual Range (RVR) — up to 4 groups
    while (idx < rawTokens.length && /^R\d{2}[LCR]?\//.test(rawTokens[idx])) {
      const rvrTok = rawTokens[idx];
      rvrCount++;
      const rm = rvrTok.match(/^R(\d{2})([LCR])?\/([PM])?(\d{4}|\/\/\/\/)(V([PM])?(\d{4}))?([UDN])?$/);
      let rvrValid = true;
      if (!rm) {
        rvrValid = false;
        issues.push({
          id: `RVR-FMT-${rvrCount}`,
          severity: 'ERROR',
          code: 'RVR_FORMAT',
          ruleRef: 'PANS-MET Ch. 2.2.3 & Table A2-2',
          token: rvrTok,
          messageEn: `Invalid RVR group "${rvrTok}". Expected Rnn[L|C|R]/[P|M]nnnn[U|D|N].`,
          messageAr: `مجموعة مدى الرؤية على المدرج RVR "${rvrTok}" غير صحيحة. الصيغة: Rnn[L|C|R]/[P|M]nnnn[U|D|N].`,
          suggestionEn: 'Example: R26L/0600U, R08R/M0050N, or R26R/P2000N.',
          suggestionAr: 'مثال: R26L/0600U أو R08R/M0050N أو R26R/P2000N.',
        });
      } else {
        const rwy = parseInt(rm[1], 10);
        const valStr = rm[4];
        if (rwy < 1 || rwy > 36) {
          rvrValid = false;
          issues.push({
            id: `RVR-RWY-${rvrCount}`,
            severity: 'ERROR',
            code: 'RVR_RUNWAY_NUM',
            ruleRef: 'PANS-MET Table A2-2',
            token: rvrTok,
            messageEn: `Invalid runway designator "${rm[1]}" in RVR group (must be 01–36).`,
            messageAr: `رقم المدرج "${rm[1]}" غير صالح في مجموعة RVR (يجب أن يكون 01–36).`,
            suggestionEn: 'Use a valid runway heading number 01–36.',
            suggestionAr: 'استخدم رقم مدرج صالحاً بين 01 و36.',
          });
        }
        if (valStr !== '////') {
          const rvrM = parseInt(valStr, 10);
          if (!isValidRvrMeters(rvrM)) {
            rvrValid = false;
            issues.push({
              id: `RVR-STEP-${rvrCount}`,
              severity: 'ERROR',
              code: 'RVR_INVALID_STEP',
              ruleRef: 'PANS-MET Ch. 2.2.3.6.3 & Table A2-5',
              token: rvrTok,
              messageEn: `RVR value "${valStr}" violates ICAO steps (<400 m: 25 m; 400–750 m: 50 m; 800–2000 m: 100 m).`,
              messageAr: `قيمة RVR "${valStr}" تخالف خطوات إيكاو (أقل من 400 م: كل 25 م؛ 400–750 م: كل 50 م؛ 800–2000 م: كل 100 م).`,
              suggestionEn: 'Round RVR down to the nearest valid ICAO increment.',
              suggestionAr: 'قرّب قيمة RVR للأسفل إلى أقرب خطوة إيكاو قياسية.',
            });
          }
          if ((rm[3] === 'M' && rvrM > 200) || (rm[3] === 'P' && rvrM < 1000)) {
            rvrValid = false;
            issues.push({
              id: `RVR-PM-${rvrCount}`,
              severity: 'ERROR',
              code: 'RVR_INVALID_BOUND_PREFIX',
              ruleRef: 'PANS-MET Ch. 2.2.3.6.4',
              token: rvrTok,
              messageEn: `RVR prefix "${rm[3]}" is incompatible with "${valStr}" (M is used for below lower limit e.g. M0050; P for above upper limit e.g. P2000).`,
              messageAr: `بادئة RVR "${rm[3]}" غير متوافقة مع القيمة "${valStr}" (M للحد الأدنى مثل M0050 وP للحد الأعلى مثل P2000).`,
              suggestionEn: 'Use M0050 for <50 m and P2000 for >2000 m.',
              suggestionAr: 'استخدم M0050 لأقل من 50 م وP2000 لأكثر من 2000 م.',
            });
          }
          if (rm[7]) {
            const rvrM2 = parseInt(rm[7], 10);
            if (!isValidRvrMeters(rvrM2) || rvrM2 <= rvrM) {
              rvrValid = false;
              issues.push({
                id: `RVR-VAR-${rvrCount}`,
                severity: 'ERROR',
                code: 'RVR_INVALID_VARIATION',
                ruleRef: 'PANS-MET Ch. 2.2.3.6.3',
                token: rvrTok,
                messageEn: `Variable RVR upper value "${rm[7]}" must be a valid ICAO step strictly greater than "${valStr}".`,
                messageAr: `القيمة العليا لتغير RVR "${rm[7]}" يجب أن تكون خطوة إيكاو قياسية وأكبر من "${valStr}".`,
                suggestionEn: 'Ensure RVR variation follows Rnn/minVmax with valid steps and min < max.',
                suggestionAr: 'تأكد أن تغير RVR يتبع Rnn/minVmax بخطوات صالحة وأن min < max.',
              });
            }
          }
        }
      }
      if (rvrCount > 4) {
        issues.push({
          id: 'RVR-MAX4',
          severity: 'ERROR',
          code: 'RVR_MAX_COUNT',
          ruleRef: 'PANS-MET Ch. 2.2.3.6.1',
          token: rvrTok,
          messageEn: 'Maximum of 4 RVR groups permitted in METAR/SPECI.',
          messageAr: 'الحد الأقصى المسموح به هو 4 مجموعات RVR في تقرير METAR/SPECI.',
          suggestionEn: 'Limit RVR reporting to at most 4 operational runways.',
          suggestionAr: 'اقتصر على الإبلاغ عن 4 مدارج تشغيلية كحد أقصى.',
        });
      }
      const trendMapEn: Record<string, string> = { U: 'upward trend', D: 'downward trend', N: 'no distinct change' };
      const trendMapAr: Record<string, string> = { U: 'اتجاه متزايد', D: 'اتجاه متناقص', N: 'دون تغير واضح' };
      tokens.push({
        raw: rvrTok,
        category: 'RVR',
        labelEn: 'Runway Visual Range',
        labelAr: 'مدى الرؤية على المدرج (RVR)',
        meaningEn: rm
          ? `Runway ${rm[1]}${rm[2] || ''}: ${rm[3] === 'P' ? '>' : rm[3] === 'M' ? '<' : ''}${rm[4]} m${rm[8] ? ` (${trendMapEn[rm[8]]})` : ''}`
          : 'Invalid RVR group',
        meaningAr: rm
          ? `المدرج ${rm[1]}${rm[2] || ''}: ${rm[3] === 'P' ? 'أكثر من ' : rm[3] === 'M' ? 'أقل من ' : ''}${rm[4]} م${rm[8] ? ` (${trendMapAr[rm[8]]})` : ''}`
          : 'مجموعة RVR غير صالحة',
        status: rvrValid && rvrCount <= 4 ? 'VALID' : 'ERROR',
      });
      idx++;
    }

    if (prevailingVisM !== undefined && prevailingVisM < 1500 && rvrCount === 0) {
      issues.push({
        id: 'RVR-EXPECTED',
        severity: 'WARNING',
        code: 'RVR_REQUIRED_BELOW_1500M',
        ruleRef: 'PANS-MET Ch. 2.2.3.1 & Annex 3 Ch. 4.6.3',
        messageEn: `Prevailing visibility is ${prevailingVisM} m (< 1500 m) without an RVR group. RVR is required for instrument runways when vis or RVR < 1500 m.`,
        messageAr: `مدى الرؤية السائد ${prevailingVisM} م (أقل من 1500 م) دون إدراج مجموعة RVR. يُشترط الإبلاغ عن RVR للمدارج الآلية عند انخفاض الرؤية دون 1500 م.`,
        suggestionEn: 'Add RVR group(s) (e.g., R26L/0800N) if instrumented RVR is operational at the aerodrome.',
        suggestionAr: 'أضف مجموعة RVR (مثل R26L/0800N) إذا كان نظام قياس RVR عاملاً في المطار.',
      });
    }

    // 8. Present Weather (up to 3 groups)
    while (idx < rawTokens.length) {
      const tok = rawTokens[idx];
      // Stop if this looks like Cloud, Temp/Dewpoint, QNH, Trend, or Supplementary
      if (
        /^(FEW|SCT|BKN|OVC|VV|NSC|NCD|\/\/\/)/.test(tok) ||
        isMalformedCloudAttempt(tok) ||
        /^(M?\d{2}|\/\/)\/(M?\d{2}|\/\/)$/.test(tok) ||
        /^Q(\d{4}|\/\/\/\/)$/.test(tok) ||
        /^(NOSIG|BECMG|TEMPO|RE|WS|RMK)/.test(tok)
      ) {
        break;
      }

      if (validateWeatherToken(tok)) {
        wxCount++;
        let wxValid = true;
        if (wxCount > 3) {
          wxValid = false;
          issues.push({
            id: `WX-MAX-${wxCount}`,
            severity: 'ERROR',
            code: 'WX_MAX_3_GROUPS',
            ruleRef: 'PANS-MET Ch. 2.2.4.2 & Table A2-2',
            token: tok,
            messageEn: 'Maximum of 3 present weather groups allowed in METAR/SPECI.',
            messageAr: 'الحد الأقصى المسموح به هو 3 مجموعات للطقس الحالي في METAR/SPECI.',
            suggestionEn: 'Keep only the 3 most operationally significant weather groups.',
            suggestionAr: 'احتفظ فقط بأهم 3 مجموعات للطقس الحالي.',
          });
        }
        if (tok === '//' && !isAuto) {
          wxValid = false;
          issues.push({
            id: 'WX-SLASH',
            severity: 'ERROR',
            code: 'WX_SLASH_WITHOUT_AUTO',
            ruleRef: 'PANS-MET Table A2-2',
            token: tok,
            messageEn: '"//" for present weather is only valid in AUTO reports.',
            messageAr: 'الرمز "//" للطقس الحالي مسموح فقط في التقارير الآلية AUTO.',
            suggestionEn: 'Omit "//" in manual observations.',
            suggestionAr: 'احذف "//" في الرصد اليدوي.',
          });
        }
        if (tok.includes('UP') && !isAuto) {
          wxValid = false;
          issues.push({
            id: 'WX-UP-AUTO',
            severity: 'ERROR',
            code: 'UP_WITHOUT_AUTO',
            ruleRef: 'PANS-MET Ch. 2.2.4.2.5',
            token: tok,
            messageEn: '"UP" (Unidentified Precipitation) is only allowed in AUTO reports.',
            messageAr: 'الرمز "UP" (هطول غير محدد) مسموح فقط في التقارير الآلية AUTO.',
            suggestionEn: 'Identify exact precipitation type (RA, SN, DZ, etc.) in manual observations.',
            suggestionAr: 'حدد نوع الهطول بدقة (RA، SN، DZ إلخ) في الرصد اليدوي.',
          });
        }
        // Visibility consistency checks (PANS-MET Ch. 2.2.4.2.4)
        if (prevailingVisM !== undefined) {
          if (tok === 'FG' || tok === 'FZFG') {
            if (prevailingVisM >= 1000) {
              wxValid = false;
              issues.push({
                id: `WX-FG-VIS-${tok}`,
                severity: 'ERROR',
                code: 'FG_VISIBILITY_CONFLICT',
                ruleRef: 'PANS-MET Ch. 2.2.4.2.4 b)',
                token: tok,
                messageEn: `"${tok}" requires visibility < 1000 m (reported prevailing visibility is ${prevailingVisM} m).`,
                messageAr: `الظاهرة "${tok}" تتطلب مدى رؤية أقل من 1000 م (الرؤية المبلغ عنها ${prevailingVisM} م).`,
                suggestionEn: 'Use BR (mist) for visibility 1000–5000 m, or use MIFG/BCFG/PRFG/VCFG if applicable.',
                suggestionAr: 'استخدم BR (شابورة) للرؤية 1000–5000 م، أو MIFG/BCFG/PRFG/VCFG إذا انطبقت.',
              });
            }
          }
          if (tok === 'BR') {
            if (prevailingVisM < 1000 || prevailingVisM > 5000) {
              wxValid = false;
              issues.push({
                id: 'WX-BR-VIS',
                severity: 'ERROR',
                code: 'BR_VISIBILITY_CONFLICT',
                ruleRef: 'PANS-MET Ch. 2.2.4.2.4 c)',
                token: tok,
                messageEn: `"BR" (Mist) is only reported when visibility is 1000–5000 m inclusive (reported ${prevailingVisM} m).`,
                messageAr: `الشابورة "BR" يُبلغ عنها فقط عندما تكون الرؤية بين 1000 و5000 م (المبلغ عنه ${prevailingVisM} م).`,
                suggestionEn: 'Use FG if visibility < 1000 m, or omit BR if visibility > 5000 m.',
                suggestionAr: 'استخدم FG إذا كانت الرؤية < 1000 م، أو احذف BR إذا تجاوزت 5000 م.',
              });
            }
          }
          if (/^(HZ|FU|DU|SA)$/.test(tok) && prevailingVisM > 5000) {
            wxValid = false;
            issues.push({
              id: `WX-LITHO-VIS-${tok}`,
              severity: 'ERROR',
              code: 'LITHOMETEOR_VIS_CONFLICT',
              ruleRef: 'PANS-MET Ch. 2.2.4.2.4 d)',
              token: tok,
              messageEn: `"${tok}" shall only be reported when visibility is reduced to ≤ 5000 m (reported ${prevailingVisM} m).`,
              messageAr: `الظاهرة "${tok}" لا يُبلغ عنها إلا عند انخفاض الرؤية إلى ≤ 5000 م (المبلغ عنه ${prevailingVisM} م).`,
              suggestionEn: 'Omit HZ/FU/DU/SA when visibility exceeds 5000 m (exception: DRSA and VA).',
              suggestionAr: 'احذف HZ/FU/DU/SA عندما تزيد الرؤية عن 5000 م (باستثناء DRSA وVA).',
            });
          }
        }
        tokens.push({
          raw: tok,
          category: 'WEATHER',
          labelEn: 'Present Weather',
          labelAr: 'الطقس الحالي',
          meaningEn: describeWeatherEn(tok),
          meaningAr: describeWeatherAr(tok),
          status: wxValid ? 'VALID' : 'ERROR',
        });
        idx++;
      } else {
        break;
      }
    }

    // 9. Clouds
    let cloudCount = 0;
    let lastCloudHeight = -1;
    let hasCloudToken = false;
    let hasNscOrNcd = false;
    let hasVv = false;
    let hasRegularCloud = false;
    while (idx < rawTokens.length) {
      const tok = rawTokens[idx];
      if (
        tok === 'NSC' ||
        tok === 'NCD' ||
        /^VV(\d{3}|\/\/\/)$/.test(tok) ||
        /^(FEW|SCT|BKN|OVC|\/\/\/)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/.test(tok) ||
        isMalformedCloudAttempt(tok)
      ) {
        hasCloudToken = true;
        cloudCount++;
        const cRes = validateCloudGroup(tok, issues, 'PANS-MET Ch. 2.2.5 & Table A2-2', isAuto);
        let tokStatus: 'VALID' | 'WARNING' | 'ERROR' = cRes.valid ? 'VALID' : 'ERROR';
        const isThisNsc = tok === 'NSC' || tok === 'NCD';
        const isThisVv = Boolean(cRes.isVerticalVis);

        if ((isThisNsc && (hasNscOrNcd || hasVv || hasRegularCloud)) || (!isThisNsc && hasNscOrNcd)) {
          tokStatus = 'ERROR';
          issues.push({
            id: `CLD-NSC-CONFLICT-${cloudCount}`,
            severity: 'ERROR',
            code: 'CLOUD_NSC_CONFLICT',
            ruleRef: 'PANS-MET Ch. 2.2.5.4.3',
            token: tok,
            messageEn: `"${tok}" cannot be combined with NSC/NCD. Report either NSC/NCD alone or actual cloud/VV groups.`,
            messageAr: `لا يجوز الجمع بين "${tok}" وNSC/NCD؛ يُبلّغ إما عن NSC/NCD بمفرده أو عن طبقات السحب/الرؤية الرأسية.`,
            suggestionEn: 'Remove NSC/NCD when reporting cloud layers or vertical visibility.',
            suggestionAr: 'احذف NSC/NCD عند الإبلاغ عن طبقات سحب أو رؤية رأسية.',
          });
        }
        if ((isThisVv && (hasVv || hasRegularCloud)) || (!isThisVv && !isThisNsc && hasVv)) {
          tokStatus = 'ERROR';
          issues.push({
            id: `CLD-VV-CONFLICT-${cloudCount}`,
            severity: 'ERROR',
            code: 'CLOUD_VV_CONFLICT',
            ruleRef: 'PANS-MET Ch. 2.2.5.4.3 & Table A2-2',
            token: tok,
            messageEn: `Vertical visibility (VV) represents an obscured sky and cannot be combined with cloud layers ("${tok}").`,
            messageAr: `الرؤية الرأسية (VV) تعني انحجاب السماء بالكامل ولا يجوز دمجها مع طبقات سحب ("${tok}").`,
            suggestionEn: 'Report either VVnnn alone (obscured sky) or cloud layers (FEW/SCT/BKN/OVC).',
            suggestionAr: 'أبلغ إما عن VVnnn بمفردها أو عن طبقات السحب (FEW/SCT/BKN/OVC).',
          });
        }

        if (isThisNsc) hasNscOrNcd = true;
        else if (isThisVv) hasVv = true;
        else hasRegularCloud = true;

        if (cRes.heightFt !== undefined && !isThisVv) {
          if (cRes.heightFt < lastCloudHeight) {
            tokStatus = 'ERROR';
            issues.push({
              id: `CLD-ORDER-${cloudCount}`,
              severity: 'ERROR',
              code: 'CLOUD_ASCENDING_ORDER',
              ruleRef: 'PANS-MET Ch. 2.2.5.4.3 e)',
              token: tok,
              messageEn: `Cloud layer "${tok}" (${cRes.heightFt} ft) is lower than the preceding layer (${lastCloudHeight} ft). Layers must be in ascending order of height.`,
              messageAr: `طبقة السحب "${tok}" (${cRes.heightFt} قدم) أخفض من الطبقة السابقة (${lastCloudHeight} قدم). يجب ترتيب الطبقات تصاعدياً حسب الارتفاع.`,
              suggestionEn: 'Reorder cloud layers from lowest base to highest base.',
              suggestionAr: 'أعد ترتيب طبقات السحب من الأخفض إلى الأعلى.',
            });
          }
          lastCloudHeight = cRes.heightFt;
        }
        if (cloudCount > 4) {
          tokStatus = 'WARNING';
          issues.push({
            id: 'CLD-MAX4',
            severity: 'WARNING',
            code: 'CLOUD_LAYER_LIMIT',
            ruleRef: 'PANS-MET Ch. 2.2.5.4.3 e)',
            token: tok,
            messageEn: 'Normally at most 3 cloud layers (plus a 4th layer for CB/TCU if not already included) are reported.',
            messageAr: 'عادةً يُبلغ عن 3 طبقات سحب كحد أقصى (مع طبقة رابعة لـ CB/TCU إن لم تكن ضمن الطبقات الثلاث).',
            suggestionEn: 'Review ICAO 1-2-3 cloud layering selection criteria.',
            suggestionAr: 'راجع معايير إيكاو لاختيار طبقات السحب.',
          });
        }
        tokens.push({
          raw: tok,
          category: 'CLOUD',
          labelEn: 'Cloud / Vertical Vis',
          labelAr: 'السحب / الرؤية الرأسية',
          meaningEn: cRes.meaningEn,
          meaningAr: cRes.meaningAr,
          status: tokStatus,
        });
        idx++;
      } else {
        break;
      }
    }

    if (!hasCloudToken && !isCavok) {
      issues.push({
        id: 'METAR-NO-CLOUD',
        severity: 'ERROR',
        code: 'MISSING_CLOUD_GROUP',
        ruleRef: 'PANS-MET Table A2-2',
        messageEn: 'Missing mandatory cloud group (or NSC / NCD / VVnnn) when CAVOK is not used.',
        messageAr: 'مجموعة السحب الإلزامية مفقودة (أو NSC / NCD / VVnnn) عند عدم استخدام CAVOK.',
        suggestionEn: 'Add observed cloud layers, VVnnn, NSC, or replace vis/wx/cloud with CAVOK if conditions are met.',
        suggestionAr: 'أضف طبقات السحب أو VVnnn أو NSC، أو استخدم CAVOK إذا تحققت شروطه.',
      });
    }
  }

  // If CAVOK was used, verify no visibility/RVR/wx/cloud tokens illegally follow CAVOK
  if (isCavok) {
    while (
      idx < rawTokens.length &&
      (/^(FEW|SCT|BKN|OVC|NSC|NCD|VV)/.test(rawTokens[idx]) ||
        /^R\d{2}[LCR]?\//.test(rawTokens[idx]) ||
        /^\d{4}$/.test(rawTokens[idx]) ||
        validateWeatherToken(rawTokens[idx]))
    ) {
      const badTok = rawTokens[idx];
      issues.push({
        id: `CAVOK-CONFLICT-${idx}`,
        severity: 'ERROR',
        code: 'CAVOK_REDUNDANT_ELEMENT',
        ruleRef: 'PANS-MET Ch. 2.2.2.4.4 & Table A2-2',
        token: badTok,
        messageEn: `Element "${badTok}" cannot appear after CAVOK. CAVOK replaces visibility, RVR, present weather, and cloud groups.`,
        messageAr: `العنصر "${badTok}" لا يجوز أن يظهر بعد CAVOK؛ لأن CAVOK يحل محل الرؤية وRVR والطقس الحالي والسحب.`,
        suggestionEn: 'Remove CAVOK if reporting clouds/weather/visibility, or remove the redundant group.',
        suggestionAr: 'احذف CAVOK إذا كنت تُبلغ عن سحب أو طقس أو رؤية، أو احذف المجموعة المكررة.',
      });
      tokens.push({
        raw: badTok,
        category: 'CLOUD',
        labelEn: 'Invalid Post-CAVOK Group',
        labelAr: 'مجموعة غير صالحة بعد CAVOK',
        meaningEn: 'Forbidden after CAVOK',
        meaningAr: 'ممنوعة بعد CAVOK',
        status: 'ERROR',
      });
      idx++;
    }
  }

  // 10. Air Temperature and Dew-point Temperature
  const tempTok = rawTokens[idx];
  if (tempTok && /^(M?\d{2}|\/\/)\/(M?\d{2}|\/\/)$/.test(tempTok)) {
    const [tRaw, tdRaw] = tempTok.split('/');
    let tempValid = true;
    const parseTemp = (s: string) => (s.startsWith('M') ? -parseInt(s.slice(1), 10) : parseInt(s, 10));

    if ((tRaw === '//' || tdRaw === '//') && !isAuto) {
      tempValid = false;
      issues.push({
        id: 'TEMP-SLASH',
        severity: 'ERROR',
        code: 'TEMP_SLASH_WITHOUT_AUTO',
        ruleRef: 'PANS-MET Table A2-2',
        token: tempTok,
        messageEn: 'Missing temperature slashes ("//") are only permitted in AUTO reports.',
        messageAr: 'الشرطات المائلة ("//") في الحرارة مسموحة فقط في التقارير الآلية AUTO.',
        suggestionEn: 'Provide observed temperature and dewpoint (e.g., 24/11).',
        suggestionAr: 'أدخل درجة الحرارة ونقطة الندى المرصودتين (مثل 24/11).',
      });
    } else if (tRaw !== '//' && tdRaw !== '//') {
      const tVal = parseTemp(tRaw);
      const tdVal = parseTemp(tdRaw);
      if (tdVal > tVal) {
        tempValid = false;
        issues.push({
          id: 'TEMP-TD-GT-T',
          severity: 'ERROR',
          code: 'DEWPOINT_EXCEEDS_TEMP',
          ruleRef: 'PANS-MET Ch. 2.2.6 & Meteorological Physics',
          token: tempTok,
          messageEn: `Dew-point temperature (${tdVal}°C) cannot exceed air temperature (${tVal}°C).`,
          messageAr: `درجة نقطة الندى (${tdVal}°م) لا يمكن أن تتجاوز درجة حرارة الهواء (${tVal}°م).`,
          suggestionEn: 'Verify thermometer/hygrometer readings so Td ≤ T.',
          suggestionAr: 'تحقق من قراءات الحرارة والرطوبة بحيث تكون نقطة الندى ≤ درجة الحرارة.',
        });
      }
      if (tVal < -80 || tVal > 60 || tdVal < -80 || tdVal > 60) {
        tempValid = false;
        issues.push({
          id: 'TEMP-RANGE',
          severity: 'ERROR',
          code: 'TEMP_OUT_OF_RANGE',
          ruleRef: 'PANS-MET Table A2-5',
          token: tempTok,
          messageEn: `Temperature "${tempTok}" outside ICAO operational range (-80°C to +60°C).`,
          messageAr: `درجة الحرارة "${tempTok}" خارج النطاق التشغيلي لإيكاو (-80°م إلى +60°م).`,
          suggestionEn: 'Check temperature encoding (use M prefix for negative values, e.g., M02).',
          suggestionAr: 'تحقق من ترميز الحرارة (استخدم الحرف M للقيم السالبة مثل M02).',
        });
      }
    }
    tokens.push({
      raw: tempTok,
      category: 'TEMP',
      labelEn: 'Temperature / Dewpoint',
      labelAr: 'درجة الحرارة / نقطة الندى',
      meaningEn: `Air ${tRaw === '//' ? 'N/A' : `${tRaw.replace('M', '-')}°C`} / Dewpoint ${tdRaw === '//' ? 'N/A' : `${tdRaw.replace('M', '-')}°C`}`,
      meaningAr: `الهواء ${tRaw === '//' ? 'غير متاح' : `${tRaw.replace('M', '-')}°م`} / نقطة الندى ${tdRaw === '//' ? 'غير متاح' : `${tdRaw.replace('M', '-')}°م`}`,
      status: tempValid ? 'VALID' : 'ERROR',
    });
    idx++;
  } else if (tempTok && /^(-|M)?\d{1,2}\/(-|M)?\d{1,2}$/.test(tempTok)) {
    const diag = diagnoseMalformedToken(tempTok, type);
    issues.push({
      id: `METAR-TEMP-FMT-${tempTok}`,
      severity: 'ERROR',
      code: 'MISSING_TEMPERATURE',
      ruleRef: 'PANS-MET Table A2-2',
      token: tempTok,
      correctedToken: diag?.correctedToken,
      correctExampleEn: diag?.correctExampleEn,
      correctExampleAr: diag?.correctExampleAr,
      messageEn: `Malformed temperature/dew-point group "${tempTok}". Both values must be 2 digits with "M" (never "-") for negative degrees.`,
      messageAr: `مجموعة درجة الحرارة/نقطة الندى "${tempTok}" غير صحيحة الصياغة. يجب كتابة رقمين لكل قيمة واستخدام الحرف "M" (وليس "-") للقيم السالبة.`,
      suggestionEn: diag?.correctedToken
        ? `Replace "${tempTok}" with "${diag.correctedToken}".`
        : 'Encode whole degrees Celsius as [M]nn/[M]nn (e.g., 22/08 or M01/M03).',
      suggestionAr: diag?.correctedToken
        ? `استبدل "${tempTok}" بـ "${diag.correctedToken}".`
        : 'رمّز الدرجات المئوية الصحيحة بصيغة [M]nn/[M]nn (مثل 22/08 أو M01/M03).',
    });
    tokens.push({
      raw: tempTok,
      category: 'TEMP',
      labelEn: 'Temperature / Dewpoint (Invalid)',
      labelAr: 'درجة الحرارة / نقطة الندى (خاطئ)',
      meaningEn: diag?.correctedToken
        ? `Invalid temperature format (correct: ${diag.correctedToken})`
        : 'Invalid temperature format',
      meaningAr: diag?.correctedToken
        ? `صيغة حرارة خاطئة (الصحيح: ${diag.correctedToken})`
        : 'صيغة حرارة خاطئة',
      status: 'ERROR',
    });
    idx++;
  } else {
    issues.push({
      id: 'METAR-NO-TEMP',
      severity: 'ERROR',
      code: 'MISSING_TEMPERATURE',
      ruleRef: 'PANS-MET Table A2-2',
      token: tempTok,
      messageEn: `Missing or malformed temperature/dew-point group ("${tempTok || ''}"). Expected [M]nn/[M]nn.`,
      messageAr: `مجموعة درجة الحرارة ونقطة الندى مفقودة أو خاطئة ("${tempTok || ''}"). الصيغة المطلوبة [M]nn/[M]nn.`,
      suggestionEn: 'Encode whole degrees Celsius with M for negative values (e.g., 22/08 or M01/M03).',
      suggestionAr: 'رمّز الدرجات المئوية الصحيحة مع الحرف M للقيم السالبة (مثل 22/08 أو M01/M03).',
    });
  }

  // 11. Pressure (QNH only in METAR/SPECI)
  const qnhTok = rawTokens[idx];
  if (qnhTok && /^Q(\d{4}|\/\/\/\/)$/.test(qnhTok)) {
    let qnhValid = true;
    const val = qnhTok.slice(1);
    if (val === '////') {
      if (!isAuto) {
        qnhValid = false;
        issues.push({
          id: 'QNH-SLASH',
          severity: 'ERROR',
          code: 'QNH_SLASH_WITHOUT_AUTO',
          ruleRef: 'PANS-MET Table A2-2',
          token: qnhTok,
          messageEn: '"Q////" is only permitted in AUTO reports.',
          messageAr: 'الرمز "Q////" مسموح فقط في التقارير الآلية AUTO.',
          suggestionEn: 'Provide QNH in whole hectopascals (e.g., Q1013).',
          suggestionAr: 'أدخل قيمة الضغط QNH بالهكتوباسكال الصحيح (مثل Q1013).',
        });
      }
    } else {
      const hpa = parseInt(val, 10);
      if (hpa < 850 || hpa > 1100) {
        qnhValid = false;
        issues.push({
          id: 'QNH-RANGE',
          severity: 'ERROR',
          code: 'QNH_OUT_OF_RANGE',
          ruleRef: 'PANS-MET Table A2-5',
          token: qnhTok,
          messageEn: `QNH ${hpa} hPa is outside standard ICAO range (0850–1100 hPa).`,
          messageAr: `قيمة الضغط QNH (${hpa} هكتوباسكال) خارج النطاق القياسي لإيكاو (0850–1100 هكتوباسكال).`,
          suggestionEn: 'Verify barometric reading rounded down to the nearest whole hPa.',
          suggestionAr: 'تحقق من قراءة البارومتر مقربة للأسفل لأقرب هكتوباسكال صحيح.',
        });
      }
    }
    tokens.push({
      raw: qnhTok,
      category: 'PRESSURE',
      labelEn: 'QNH Altimeter',
      labelAr: 'الضغط الجوي (QNH)',
      meaningEn: val === '////' ? 'QNH sensor unavailable' : `QNH ${parseInt(val, 10)} hPa`,
      meaningAr: val === '////' ? 'حساس الضغط غير متوفر' : `الضغط QNH ${parseInt(val, 10)} هكتوباسكال`,
      status: qnhValid ? 'VALID' : 'ERROR',
    });
    idx++;
  } else if (qnhTok && /^A\d{4}$/.test(qnhTok)) {
    issues.push({
      id: 'QNH-INHG',
      severity: 'WARNING',
      code: 'ALTIMETER_INHG_NOT_HPA',
      ruleRef: 'PANS-MET Ch. 2.2.7.2 & Table A2-2',
      token: qnhTok,
      messageEn: `Altimeter "${qnhTok}" uses inches of mercury. Jordan (ICAO MID Region) requires QNH in hectopascals (Qnnnn).`,
      messageAr: `الضغط "${qnhTok}" بوحدة بوصة زئبق. معيار إيكاو لإقليم الشرق الأوسط والأردن يتطلب QNH بالهكتوباسكال (Qnnnn).`,
      suggestionEn: 'Convert to hectopascals rounded down (e.g., Q1013).',
      suggestionAr: 'حوّل الضغط إلى هكتوباسكال مقرباً للأسفل (مثل Q1013).',
    });
    tokens.push({
      raw: qnhTok,
      category: 'PRESSURE',
      labelEn: 'Altimeter (Non-Standard Unit)',
      labelAr: 'الضغط (وحدة غير قياسية)',
      meaningEn: `Non-hPa altimeter ${qnhTok}`,
      meaningAr: `ضغط بغير وحدة هكتوباسكال ${qnhTok}`,
      status: 'WARNING',
    });
    idx++;
  } else if (qnhTok && /^Q(\d{3,4}HPA|\d{3})$/.test(qnhTok)) {
    const diag = diagnoseMalformedToken(qnhTok, type);
    issues.push({
      id: `METAR-QNH-FMT-${qnhTok}`,
      severity: 'ERROR',
      code: 'MISSING_QNH',
      ruleRef: 'PANS-MET Table A2-2',
      token: qnhTok,
      correctedToken: diag?.correctedToken,
      correctExampleEn: diag?.correctExampleEn,
      correctExampleAr: diag?.correctExampleAr,
      messageEn: `Malformed QNH group "${qnhTok}". Encode as "Q" followed by exactly 4 digits without "HPA".`,
      messageAr: `مجموعة الضغط QNH "${qnhTok}" غير صحيحة الصياغة. اكتب "Q" متبوعة بـ 4 أرقام بالضبط دون "HPA".`,
      suggestionEn: diag?.correctedToken
        ? `Replace "${qnhTok}" with "${diag.correctedToken}".`
        : 'Add 4-digit QNH in whole hPa (e.g., Q1015 or Q0998).',
      suggestionAr: diag?.correctedToken
        ? `استبدل "${qnhTok}" بـ "${diag.correctedToken}".`
        : 'أضف قيمة QNH من 4 أرقام بالهكتوباسكال (مثل Q1015 أو Q0998).',
    });
    tokens.push({
      raw: qnhTok,
      category: 'PRESSURE',
      labelEn: 'QNH Altimeter (Invalid)',
      labelAr: 'الضغط الجوي QNH (خاطئ)',
      meaningEn: diag?.correctedToken
        ? `Invalid QNH format (correct: ${diag.correctedToken})`
        : 'Invalid QNH format',
      meaningAr: diag?.correctedToken
        ? `صيغة QNH خاطئة (الصحيح: ${diag.correctedToken})`
        : 'صيغة QNH خاطئة',
      status: 'ERROR',
    });
    idx++;
  } else {
    issues.push({
      id: 'METAR-NO-QNH',
      severity: 'ERROR',
      code: 'MISSING_QNH',
      ruleRef: 'PANS-MET Table A2-2',
      token: qnhTok,
      messageEn: `Missing or invalid QNH group ("${qnhTok || ''}"). Expected Qnnnn (hPa).`,
      messageAr: `مجموعة الضغط الجوي QNH مفقودة أو غير صالحة ("${qnhTok || ''}"). الصيغة المطلوبة Qnnnn.`,
      suggestionEn: 'Add 4-digit QNH in whole hPa (e.g., Q1015).',
      suggestionAr: 'أضف قيمة QNH من 4 أرقام بالهكتوباسكال (مثل Q1015).',
    });
  }

  // 12. Supplementary Information + Trend Forecast
  let recentWxCount = 0;
  let inTrend = false;
  let hasNosig = false;
  let trendChangeCount = 0;
  let activeTrendKind: 'BECMG' | 'TEMPO' | null = null;
  let activeTrendElements = 0;
  let trendHasCavok = false;
  let trendVisM: number | undefined;
  let trendLastCloudHeight = -1;
  let trendHasNsc = false;
  let trendHasVv = false;
  let trendHasRegularCloud = false;

  const finalizeTrendGroup = () => {
    if (activeTrendKind && activeTrendElements === 0) {
      issues.push({
        id: `TREND-EMPTY-${trendChangeCount}`,
        severity: 'ERROR',
        code: 'EMPTY_TREND_GROUP',
        ruleRef: 'PANS-MET Ch. 4.2.4 & Table A2-2',
        token: activeTrendKind,
        messageEn: `Trend indicator "${activeTrendKind}" has no forecast weather, wind, visibility, or cloud change elements.`,
        messageAr: `مؤشر تنبؤ الاتجاه "${activeTrendKind}" لا يتبعه أي عنصر تغير متوقع (رياح أو رؤية أو طقس أو سحب).`,
        suggestionEn: 'Add the expected significant change elements after BECMG/TEMPO, or use NOSIG.',
        suggestionAr: 'أضف عناصر التغير المتوقعة بعد BECMG/TEMPO، أو استخدم NOSIG.',
      });
    }
  };

  while (idx < rawTokens.length) {
    const tok = rawTokens[idx];

    if (tok === 'RMK') {
      finalizeTrendGroup();
      activeTrendKind = null;
      issues.push({
        id: 'METAR-RMK',
        severity: 'INFO',
        code: 'NATIONAL_RMK_SECTION',
        ruleRef: 'PANS-MET Ch. 2.1.1.2',
        token: rawTokens.slice(idx).join(' '),
        messageEn: 'National remarks (RMK) are outside international ICAO Annex 3 / PANS-MET coding templates.',
        messageAr: 'الملاحظات الوطنية (RMK) تقع خارج القوالب الدولية لملحق إيكاو 3 وPANS-MET.',
        suggestionEn: 'Ensure internationally disseminated METAR/SPECI complies with regional agreements before including RMK.',
        suggestionAr: 'تأكد من توافق إدراج RMK مع الاتفاقيات الإقليمية قبل البث الدولي.',
      });
      tokens.push({
        raw: rawTokens.slice(idx).join(' '),
        category: 'SUPPLEMENTARY',
        labelEn: 'National Remarks',
        labelAr: 'ملاحظات وطنية (RMK)',
        meaningEn: 'National remarks section',
        meaningAr: 'قسم الملاحظات الوطنية',
        status: 'VALID',
      });
      break;
    }

    if (hasNosig) {
      issues.push({
        id: `METAR-AFTER-NOSIG-${idx}`,
        severity: 'ERROR',
        code: 'TOKENS_AFTER_NOSIG',
        ruleRef: 'PANS-MET Ch. 4.2.4 & Table A2-2',
        token: tok,
        messageEn: `Unexpected group "${tok}" after NOSIG. No trend elements may follow NOSIG.`,
        messageAr: `مجموعة غير متوقعة "${tok}" بعد NOSIG؛ لا يجوز إدراج أي عناصر اتجاه بعد NOSIG.`,
        suggestionEn: 'Remove tokens after NOSIG or replace NOSIG with BECMG/TEMPO.',
        suggestionAr: 'احذف الرموز بعد NOSIG أو استبدل NOSIG بـ BECMG/TEMPO.',
      });
      tokens.push({
        raw: tok,
        category: 'UNKNOWN',
        labelEn: 'Invalid Post-NOSIG Group',
        labelAr: 'مجموعة غير صالحة بعد NOSIG',
        meaningEn: 'No trend elements allowed after NOSIG',
        meaningAr: 'لا يُسمح بأي عناصر بعد NOSIG',
        status: 'ERROR',
      });
      idx++;
      continue;
    }

    if (!inTrend && tok.startsWith('RE') && tok.length >= 4 && validateWeatherToken(tok.slice(2))) {
      recentWxCount++;
      const ok = recentWxCount <= 3;
      if (!ok) {
        issues.push({
          id: 'REWX-MAX3',
          severity: 'ERROR',
          code: 'RECENT_WX_MAX3',
          ruleRef: 'PANS-MET Ch. 2.2.8.1',
          token: tok,
          messageEn: 'Maximum of 3 recent weather (RE...) groups allowed.',
          messageAr: 'الحد الأقصى هو 3 مجموعات للطقس الحديث (RE...).',
          suggestionEn: 'Limit recent weather groups to 3.',
          suggestionAr: 'اقتصر على 3 مجموعات للطقس الحديث.',
        });
      }
      tokens.push({
        raw: tok,
        category: 'SUPPLEMENTARY',
        labelEn: 'Recent Weather',
        labelAr: 'الطقس الحديث',
        meaningEn: `Recent ${describeWeatherEn(tok.slice(2)).toLowerCase()}`,
        meaningAr: `حديثاً: ${describeWeatherAr(tok.slice(2))}`,
        status: ok ? 'VALID' : 'ERROR',
      });
      idx++;
      continue;
    }

    if (!inTrend && tok === 'WS') {
      // Wind shear: WS Rnn[L|C|R] or WS ALL RWY
      if (rawTokens[idx + 1] === 'ALL' && rawTokens[idx + 2] === 'RWY') {
        tokens.push({
          raw: 'WS ALL RWY',
          category: 'SUPPLEMENTARY',
          labelEn: 'Wind Shear',
          labelAr: 'قص الرياح',
          meaningEn: 'Wind shear reported on all runways',
          meaningAr: 'قص رياح مرصود على جميع المدارج',
          status: 'VALID',
        });
        idx += 3;
        continue;
      } else if (rawTokens[idx + 1] && /^R(\d{2})[LCR]?$/.test(rawTokens[idx + 1])) {
        const wsStr = `WS ${rawTokens[idx + 1]}`;
        const rwyNum = parseInt(rawTokens[idx + 1].slice(1, 3), 10);
        const rwyOk = rwyNum >= 1 && rwyNum <= 36;
        if (!rwyOk) {
          issues.push({
            id: `WS-RWY-${idx}`,
            severity: 'ERROR',
            code: 'WIND_SHEAR_RUNWAY_INVALID',
            ruleRef: 'PANS-MET Table A2-2',
            token: wsStr,
            messageEn: `Invalid runway number "${rawTokens[idx + 1]}" in wind shear group (must be 01–36).`,
            messageAr: `رقم المدرج "${rawTokens[idx + 1]}" غير صالح في مجموعة قص الرياح (يجب أن يكون 01–36).`,
            suggestionEn: 'Use a valid runway designator between R01 and R36.',
            suggestionAr: 'استخدم رقم مدرج صالحاً بين R01 وR36.',
          });
        }
        tokens.push({
          raw: wsStr,
          category: 'SUPPLEMENTARY',
          labelEn: 'Wind Shear',
          labelAr: 'قص الرياح',
          meaningEn: `Wind shear reported on runway ${rawTokens[idx + 1].slice(1)}`,
          meaningAr: `قص رياح مرصود على المدرج ${rawTokens[idx + 1].slice(1)}`,
          status: rwyOk ? 'VALID' : 'ERROR',
        });
        idx += 2;
        continue;
      } else {
        issues.push({
          id: 'WS-FMT',
          severity: 'ERROR',
          code: 'WIND_SHEAR_FORMAT',
          ruleRef: 'PANS-MET Table A2-2',
          token: tok,
          messageEn: 'Invalid wind shear format. Use "WS Rnn[L|C|R]" or "WS ALL RWY".',
          messageAr: 'صيغة قص الرياح غير صحيحة. استخدم "WS Rnn[L|C|R]" أو "WS ALL RWY".',
          suggestionEn: 'Example: WS R26L or WS ALL RWY.',
          suggestionAr: 'مثال: WS R26L أو WS ALL RWY.',
        });
        tokens.push({ raw: tok, category: 'SUPPLEMENTARY', labelEn: 'Wind Shear (Invalid)', labelAr: 'قص رياح (خاطئ)', meaningEn: 'Incomplete WS group', meaningAr: 'مجموعة قص رياح غير مكتملة', status: 'ERROR' });
        idx++;
        continue;
      }
    }

    if (!inTrend && /^W(M?\d{2}|\/\/)\/(S[\d/]|H(\d{1,3}|\/\/\/))$/.test(tok)) {
      tokens.push({
        raw: tok,
        category: 'SUPPLEMENTARY',
        labelEn: 'Sea State / Wave Height',
        labelAr: 'حالة البحر / ارتفاع الموج',
        meaningEn: `Sea surface temp & state ${tok}`,
        meaningAr: `درجة حرارة سطح البحر وحالته ${tok}`,
        status: 'VALID',
      });
      idx++;
      continue;
    }

    if (tok === 'NOSIG') {
      if (inTrend) {
        issues.push({
          id: `METAR-NOSIG-DUP-${idx}`,
          severity: 'ERROR',
          code: 'NOSIG_AFTER_TREND',
          ruleRef: 'PANS-MET Ch. 4.2.4',
          token: tok,
          messageEn: 'NOSIG cannot be combined with BECMG/TEMPO trend groups.',
          messageAr: 'لا يجوز الجمع بين NOSIG ومجموعات الاتجاه BECMG/TEMPO.',
          suggestionEn: 'Use either NOSIG alone or BECMG/TEMPO change groups.',
          suggestionAr: 'استخدم إما NOSIG بمفردها أو مجموعات BECMG/TEMPO.',
        });
      }
      inTrend = true;
      hasNosig = true;
      tokens.push({
        raw: 'NOSIG',
        category: 'TREND',
        labelEn: 'Trend Forecast',
        labelAr: 'تنبؤ الاتجاه (Trend)',
        meaningEn: 'No significant change expected within the next 2 hours',
        meaningAr: 'لا يتوقع تغير جوهري خلال الساعتين القادمتين',
        status: 'VALID',
      });
      idx++;
      continue;
    }

    if (tok === 'BECMG' || tok === 'TEMPO') {
      finalizeTrendGroup();
      inTrend = true;
      activeTrendKind = tok;
      activeTrendElements = 0;
      trendHasCavok = false;
      trendVisM = undefined;
      trendLastCloudHeight = -1;
      trendHasNsc = false;
      trendHasVv = false;
      trendHasRegularCloud = false;
      trendChangeCount++;
      if (trendChangeCount > 3) {
        issues.push({
          id: 'TREND-MAX',
          severity: 'WARNING',
          code: 'TREND_TOO_MANY_GROUPS',
          ruleRef: 'PANS-MET Ch. 4.2.4',
          token: tok,
          messageEn: 'Trend forecasts should normally remain concise (≤ 3 change groups within 2 hours).',
          messageAr: 'يفضل أن يبقى تنبؤ الاتجاه موجزاً (لا يزيد عادة عن 3 مجموعات تغير خلال ساعتين).',
          suggestionEn: 'Consolidate trend change groups.',
          suggestionAr: 'ادمج مجموعات التغير المتقاربة في تنبؤ الاتجاه.',
        });
      }
      tokens.push({
        raw: tok,
        category: 'TREND',
        labelEn: 'Trend Change Indicator',
        labelAr: 'مؤشر تغير الاتجاه',
        meaningEn: tok === 'BECMG' ? 'Becoming (permanent change within 2h)' : 'Temporary fluctuations (< 1h each)',
        meaningAr: tok === 'BECMG' ? 'يصبح تدريجياً (تغير دائم خلال ساعتين)' : 'تقلبات مؤقتة (أقل من ساعة لكل منها)',
        status: 'VALID',
      });
      idx++;
      continue;
    }

    if (/^PROB\d{2}$/.test(tok)) {
      inTrend = true;
      issues.push({
        id: `TREND-PROB-${idx}`,
        severity: 'ERROR',
        code: 'PROB_FORBIDDEN_IN_TREND',
        ruleRef: 'PANS-MET Ch. 4.2.4.1',
        token: tok,
        messageEn: `Probability group "${tok}" is strictly PROHIBITED in METAR/SPECI trend forecasts.`,
        messageAr: `مجموعة الاحتمالية "${tok}" ممنوعة قطعاً في تنبؤات الاتجاه (Trend) ضمن تقارير METAR/SPECI.`,
        suggestionEn: 'Remove PROB30/PROB40 from trend forecasts (PROB is only permitted in TAF).',
        suggestionAr: 'احذف PROB30/PROB40 من تنبؤ الاتجاه (الاحتمالية مسموحة فقط في TAF).',
      });
      tokens.push({
        raw: tok,
        category: 'TREND',
        labelEn: 'Forbidden Trend Token',
        labelAr: 'رمز ممنوع في الاتجاه',
        meaningEn: 'PROB is prohibited in Trend forecasts',
        meaningAr: 'ممنوع استخدام PROB في تنبؤ الاتجاه',
        status: 'ERROR',
      });
      idx++;
      continue;
    }

    if (inTrend) {
      if (/^(FM|TL|AT)\d{4}$/.test(tok)) {
        const hh = parseInt(tok.slice(2, 4), 10);
        const mm = parseInt(tok.slice(4, 6), 10);
        const ok = hh <= 24 && mm <= 59 && !(hh === 24 && mm > 0);
        if (!ok) {
          issues.push({
            id: `TREND-TIME-${tok}`,
            severity: 'ERROR',
            code: 'TREND_TIME_INVALID',
            ruleRef: 'PANS-MET Table A2-2',
            token: tok,
            messageEn: `Invalid trend time group "${tok}". Expected FM/TL/AT + HHMM.`,
            messageAr: `مجموعة وقت الاتجاه "${tok}" غير صالحة. الصيغة المطلوبة FM/TL/AT + HHMM.`,
            suggestionEn: 'Use valid UTC hour (00–23) and minute (00–59).',
            suggestionAr: 'استخدم ساعة ودقيقة صالحتين بالتوقيت العالمي.',
          });
        }
        const pEn = tok.startsWith('FM') ? 'From' : tok.startsWith('TL') ? 'Until' : 'At';
        const pAr = tok.startsWith('FM') ? 'ابتداءً من' : tok.startsWith('TL') ? 'حتى' : 'عند';
        tokens.push({
          raw: tok,
          category: 'TREND',
          labelEn: 'Trend Time',
          labelAr: 'وقت الاتجاه',
          meaningEn: `${pEn} ${tok.slice(2, 4)}:${tok.slice(4, 6)} UTC`,
          meaningAr: `${pAr} ${tok.slice(2, 4)}:${tok.slice(4, 6)} UTC`,
          status: ok ? 'VALID' : 'ERROR',
        });
        idx++;
        continue;
      }
      if (tok === 'NSW' || tok === 'CAVOK') {
        activeTrendElements++;
        let tokOk = true;
        if (tok === 'CAVOK') {
          if (trendVisM !== undefined || trendHasNsc || trendHasVv || trendHasRegularCloud) {
            tokOk = false;
            issues.push({
              id: `TREND-CAVOK-CONFLICT-${idx}`,
              severity: 'ERROR',
              code: 'TREND_CAVOK_CONFLICT',
              ruleRef: 'PANS-MET Ch. 4.2.5',
              token: tok,
              messageEn: 'CAVOK in trend forecast cannot be combined with visibility, weather, or cloud groups.',
              messageAr: 'لا يجوز الجمع بين CAVOK ومجموعات الرؤية أو الطقس أو السحب في تنبؤ الاتجاه.',
              suggestionEn: 'Use CAVOK alone instead of visibility/weather/clouds.',
              suggestionAr: 'استخدم CAVOK بمفردها بدلاً من الرؤية/الطقس/السحب.',
            });
          }
          trendHasCavok = true;
        } else if (trendHasCavok) {
          tokOk = false;
          issues.push({
            id: `TREND-NSW-CAVOK-${idx}`,
            severity: 'ERROR',
            code: 'TREND_CAVOK_CONFLICT',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: 'NSW cannot appear after CAVOK in a trend group.',
            messageAr: 'لا يجوز إدراج NSW بعد CAVOK في مجموعة تنبؤ الاتجاه.',
            suggestionEn: 'Omit NSW when CAVOK is already forecast.',
            suggestionAr: 'احذف NSW عند توقع CAVOK.',
          });
        }
        tokens.push({
          raw: tok,
          category: 'TREND',
          labelEn: 'Trend Element',
          labelAr: 'عنصر تنبؤ الاتجاه',
          meaningEn: tok === 'NSW' ? 'Nil significant weather expected' : 'CAVOK expected',
          meaningAr: tok === 'NSW' ? 'لا يُتوقع طقس ذو أهمية' : 'يُتوقع تحقق CAVOK',
          status: tokOk ? 'VALID' : 'ERROR',
        });
        idx++;
        continue;
      }
      if (/^(\d{3}|VRB)(P?\d{2,3})(?:G(P?\d{2,3}))?(KT|MPS)$/.test(tok)) {
        activeTrendElements++;
        const wr = validateWindGroup(tok, issues, 'PANS-MET Ch. 4.2.5', false);
        tokens.push({ raw: tok, category: 'TREND', labelEn: 'Trend Wind', labelAr: 'رياح الاتجاه', meaningEn: wr.meaningEn, meaningAr: wr.meaningAr, status: wr.valid ? 'VALID' : 'ERROR' });
        idx++;
        continue;
      }
      if (/^\d{4}$/.test(tok)) {
        activeTrendElements++;
        const mVal = parseInt(tok, 10);
        let ok = isValidVisibilityMeters(mVal);
        trendVisM = mVal;
        if (!ok) {
          issues.push({
            id: `TREND-VIS-${tok}`,
            severity: 'ERROR',
            code: 'TREND_VIS_STEP',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `Trend visibility "${tok}" violates ICAO rounding increments.`,
            messageAr: `مدى الرؤية في الاتجاه "${tok}" يخالف خطوات التقريب القياسية لإيكاو.`,
            suggestionEn: 'Round visibility down to a valid ICAO increment.',
            suggestionAr: 'قرّب مدى الرؤية للأسفل لأقرب خطوة قياسية.',
          });
        }
        if (trendHasCavok) {
          ok = false;
          issues.push({
            id: `TREND-VIS-CAVOK-${idx}`,
            severity: 'ERROR',
            code: 'TREND_CAVOK_CONFLICT',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `Visibility "${tok}" cannot appear with CAVOK in a trend group.`,
            messageAr: `لا يجوز إدراج الرؤية "${tok}" مع CAVOK في تنبؤ الاتجاه.`,
            suggestionEn: 'Remove either CAVOK or the visibility group.',
            suggestionAr: 'احذف إما CAVOK أو مجموعة الرؤية.',
          });
        }
        tokens.push({ raw: tok, category: 'TREND', labelEn: 'Trend Visibility', labelAr: 'رؤية الاتجاه', meaningEn: mVal === 9999 ? '≥ 10 km' : `${mVal} m`, meaningAr: mVal === 9999 ? '10 كم فأكثر' : `${mVal} م`, status: ok ? 'VALID' : 'ERROR' });
        idx++;
        continue;
      }
      if (
        tok === 'NSC' ||
        tok === 'NCD' ||
        /^VV(\d{3}|\/\/\/)$/.test(tok) ||
        /^(FEW|SCT|BKN|OVC)\d{3}(CB|TCU)?$/.test(tok) ||
        isMalformedCloudAttempt(tok)
      ) {
        activeTrendElements++;
        const cr = validateCloudGroup(tok, issues, 'PANS-MET Ch. 4.2.5', false);
        let ok = cr.valid;
        if (trendHasCavok) {
          ok = false;
          issues.push({
            id: `TREND-CLD-CAVOK-${idx}`,
            severity: 'ERROR',
            code: 'TREND_CAVOK_CONFLICT',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `Cloud group "${tok}" cannot appear with CAVOK in a trend group.`,
            messageAr: `لا يجوز إدراج مجموعة السحب "${tok}" مع CAVOK في تنبؤ الاتجاه.`,
            suggestionEn: 'Remove CAVOK or remove the cloud group.',
            suggestionAr: 'احذف CAVOK أو احذف مجموعة السحب.',
          });
        }
        const isThisNsc = tok === 'NSC' || tok === 'NCD';
        const isThisVv = Boolean(cr.isVerticalVis);
        if ((isThisNsc && (trendHasNsc || trendHasVv || trendHasRegularCloud)) || (!isThisNsc && trendHasNsc)) {
          ok = false;
          issues.push({
            id: `TREND-CLD-NSC-${idx}`,
            severity: 'ERROR',
            code: 'CLOUD_NSC_CONFLICT',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `Trend cloud group "${tok}" conflicts with NSC.`,
            messageAr: `مجموعة السحب "${tok}" في الاتجاه تتعارض مع NSC.`,
            suggestionEn: 'Use either NSC alone or specific cloud layers.',
            suggestionAr: 'استخدم إما NSC بمفردها أو طبقات السحب المحددة.',
          });
        }
        if ((isThisVv && (trendHasVv || trendHasRegularCloud)) || (!isThisVv && !isThisNsc && trendHasVv)) {
          ok = false;
          issues.push({
            id: `TREND-CLD-VV-${idx}`,
            severity: 'ERROR',
            code: 'CLOUD_VV_CONFLICT',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `Vertical visibility (VV) cannot be combined with cloud layers ("${tok}") in a trend group.`,
            messageAr: `لا يجوز دمج الرؤية الرأسية (VV) مع طبقات سحب ("${tok}") في تنبؤ الاتجاه.`,
            suggestionEn: 'Report either VVnnn alone or cloud layers.',
            suggestionAr: 'أبلغ إما عن VVnnn بمفردها أو عن طبقات السحب.',
          });
        }
        if (isThisNsc) trendHasNsc = true;
        else if (isThisVv) trendHasVv = true;
        else trendHasRegularCloud = true;

        if (cr.heightFt !== undefined && !isThisVv) {
          if (cr.heightFt < trendLastCloudHeight) {
            ok = false;
            issues.push({
              id: `TREND-CLD-ORD-${idx}`,
              severity: 'ERROR',
              code: 'CLOUD_ASCENDING_ORDER',
              ruleRef: 'PANS-MET Ch. 4.2.5',
              token: tok,
              messageEn: `Trend cloud layer "${tok}" (${cr.heightFt} ft) is lower than preceding layer (${trendLastCloudHeight} ft).`,
              messageAr: `طبقة السحب "${tok}" (${cr.heightFt} قدم) في الاتجاه أخفض من الطبقة السابقة (${trendLastCloudHeight} قدم).`,
              suggestionEn: 'Order cloud layers from lowest to highest.',
              suggestionAr: 'رتّب طبقات السحب تصاعدياً.',
            });
          }
          trendLastCloudHeight = cr.heightFt;
        }
        tokens.push({ raw: tok, category: 'TREND', labelEn: 'Trend Cloud', labelAr: 'سحب الاتجاه', meaningEn: cr.meaningEn, meaningAr: cr.meaningAr, status: ok ? 'VALID' : 'ERROR' });
        idx++;
        continue;
      }
      if (validateWeatherToken(tok)) {
        activeTrendElements++;
        let ok = true;
        if (tok === '//' || tok.includes('UP')) {
          ok = false;
          issues.push({
            id: `TREND-WX-AUTO-${idx}`,
            severity: 'ERROR',
            code: 'TREND_AUTO_WX_FORBIDDEN',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `"${tok}" is not allowed in trend forecasts.`,
            messageAr: `الرمز "${tok}" غير مسموح به في تنبؤات الاتجاه.`,
            suggestionEn: 'Specify a valid forecast weather phenomenon.',
            suggestionAr: 'حدد ظاهرة طقس متوقعة قياسية.',
          });
        }
        if (trendHasCavok) {
          ok = false;
          issues.push({
            id: `TREND-WX-CAVOK-${idx}`,
            severity: 'ERROR',
            code: 'TREND_CAVOK_CONFLICT',
            ruleRef: 'PANS-MET Ch. 4.2.5',
            token: tok,
            messageEn: `Weather "${tok}" cannot appear with CAVOK in a trend group.`,
            messageAr: `لا يجوز إدراج الطقس "${tok}" مع CAVOK في تنبؤ الاتجاه.`,
            suggestionEn: 'Remove CAVOK or omit weather.',
            suggestionAr: 'احذف CAVOK أو احذف الطقس.',
          });
        }
        if (trendVisM !== undefined) {
          if ((tok === 'FG' || tok === 'FZFG') && trendVisM >= 1000) {
            ok = false;
            issues.push({
              id: `TREND-FG-VIS-${idx}`,
              severity: 'ERROR',
              code: 'FG_VISIBILITY_CONFLICT',
              ruleRef: 'PANS-MET Ch. 2.2.4.2.4 b)',
              token: tok,
              messageEn: `Trend "${tok}" requires visibility < 1000 m (forecast ${trendVisM} m).`,
              messageAr: `الظاهرة "${tok}" في الاتجاه تتطلب رؤية أقل من 1000 م (المتوقع ${trendVisM} م).`,
              suggestionEn: 'Use BR for 1000–5000 m or lower visibility < 1000 m.',
              suggestionAr: 'استخدم BR للرؤية 1000–5000 م أو خفّض الرؤية لأقل من 1000 م.',
            });
          } else if (tok === 'BR' && (trendVisM < 1000 || trendVisM > 5000)) {
            ok = false;
            issues.push({
              id: `TREND-BR-VIS-${idx}`,
              severity: 'ERROR',
              code: 'BR_VISIBILITY_CONFLICT',
              ruleRef: 'PANS-MET Ch. 2.2.4.2.4 c)',
              token: tok,
              messageEn: `Trend "BR" requires visibility 1000–5000 m (forecast ${trendVisM} m).`,
              messageAr: `الشابورة "BR" في الاتجاه تتطلب رؤية بين 1000 و5000 م (المتوقع ${trendVisM} م).`,
              suggestionEn: 'Use FG for < 1000 m or omit BR for > 5000 m.',
              suggestionAr: 'استخدم FG لأقل من 1000 م أو احذف BR لأكثر من 5000 م.',
            });
          } else if (/^(HZ|FU|DU|SA)$/.test(tok) && trendVisM > 5000) {
            ok = false;
            issues.push({
              id: `TREND-LITHO-VIS-${idx}`,
              severity: 'ERROR',
              code: 'LITHOMETEOR_VIS_CONFLICT',
              ruleRef: 'PANS-MET Ch. 2.2.4.2.4 d)',
              token: tok,
              messageEn: `Trend "${tok}" is only reported when visibility ≤ 5000 m (forecast ${trendVisM} m).`,
              messageAr: `الظاهرة "${tok}" في الاتجاه تُذكر فقط عند رؤية ≤ 5000 م (المتوقع ${trendVisM} م).`,
              suggestionEn: 'Omit HZ/FU/DU/SA when forecast visibility exceeds 5000 m.',
              suggestionAr: 'احذف HZ/FU/DU/SA عندما تتجاوز الرؤية 5000 م.',
            });
          }
        }
        tokens.push({ raw: tok, category: 'TREND', labelEn: 'Trend Weather', labelAr: 'طقس الاتجاه', meaningEn: describeWeatherEn(tok), meaningAr: describeWeatherAr(tok), status: ok ? 'VALID' : 'ERROR' });
        idx++;
        continue;
      }
    }

    // Unrecognized token
    const unkDiag = diagnoseMalformedToken(tok, type);
    issues.push({
      id: `METAR-UNK-${idx}`,
      severity: 'ERROR',
      code: 'UNRECOGNIZED_TOKEN',
      ruleRef: 'PANS-MET Table A2-2',
      token: tok,
      correctedToken: unkDiag?.correctedToken,
      correctExampleEn: unkDiag?.correctExampleEn,
      correctExampleAr: unkDiag?.correctExampleAr,
      messageEn: unkDiag?.messageEn || `Unrecognized or misplaced group "${tok}" in ${type}.`,
      messageAr: unkDiag?.messageAr || `مجموعة غير معروفة أو في غير موضعها "${tok}" ضمن تقرير ${type}.`,
      suggestionEn: unkDiag?.suggestionEn || 'Check ICAO Table A2-2 element sequence and spelling.',
      suggestionAr: unkDiag?.suggestionAr || 'راجع تسلسل العناصر والهجاء وفق الجدول A2-2 في PANS-MET.',
    });
    tokens.push({
      raw: tok,
      category: 'UNKNOWN',
      labelEn: 'Unrecognized Group',
      labelAr: 'مجموعة غير معروفة',
      meaningEn: unkDiag?.correctedToken
        ? `Invalid format (correct: ${unkDiag.correctedToken})`
        : 'Does not conform to Table A2-2',
      meaningAr: unkDiag?.correctedToken
        ? `صيغة خاطئة (الصحيح: ${unkDiag.correctedToken})`
        : 'لا يتوافق مع جدول A2-2',
      status: 'ERROR',
    });
    idx++;
  }

  finalizeTrendGroup();

  // JMD Operational Mandate (ICAO Annex 3 Ch. 6.3 / MID ANP / Jordan AIP GEN 3.5):
  // All three JMD international aerodromes (OJAI, OJAM, OJAQ) must append a 2-hour Trend forecast to manned METAR/SPECI.
  const JMD_TREND_REQUIRED_STATIONS = new Set(['OJAI', 'OJAM', 'OJAQ']);
  if (!isAuto && station && JMD_TREND_REQUIRED_STATIONS.has(station) && !inTrend && !hasNosig) {
    issues.push({
      id: `METAR-JMD-TREND-${station}`,
      severity: 'ERROR',
      code: 'MISSING_JMD_TREND',
      ruleRef: 'ICAO Annex 3 Ch. 6.3 / PANS-MET Ch. 4.2 / JMD AIP GEN 3.5',
      token: station,
      messageEn: `Missing mandatory 2-hour Trend forecast for Jordan international aerodrome ${station}. JMD requires NOSIG, BECMG, or TEMPO at the end of every manned ${type} for OJAI, OJAM, and OJAQ.`,
      messageAr: `تنبؤ الاتجاه (Trend) الإلزامي لمدة ساعتين مفقود لمطار الأردن الدولي ${station}. تشترط إدارة الأرصاد الجوية الأردنية إدراج NOSIG أو BECMG أو TEMPO في نهاية كل تقرير ${type} بشري لمطارات OJAI وOJAM وOJAQ.`,
      suggestionEn: 'Append "NOSIG" (if no significant change is expected within 2 hours) or a valid BECMG/TEMPO trend group before "=".',
      suggestionAr: 'أضف "NOSIG" (إذا لم يُتوقع تغير مهم خلال ساعتين) أو مجموعة BECMG/TEMPO صالحة قبل علامة "=".',
    });
  }

  if (hasTerminator) {
    tokens.push({
      raw: '=',
      category: 'TERMINATOR',
      labelEn: 'End of Report',
      labelAr: 'نهاية التقرير',
      meaningEn: 'Standard bulletin end-of-message sign (=)',
      meaningAr: 'علامة نهاية التقرير القياسية (=)',
      status: 'VALID',
    });
  } else {
    issues.push({
      id: 'METAR-NO-EQ',
      severity: 'INFO',
      code: 'MISSING_END_SIGN',
      ruleRef: 'WMO-No. 306 / AFS Bulletin Format',
      messageEn: 'No end-of-report terminator ("=") detected. Add "=" when assembling multi-report AFS/GTS bulletins.',
      messageAr: 'لا توجد علامة نهاية التقرير ("="). أضف "=" عند تجميع نشرات AFS/GTS متعددة التقارير.',
      suggestionEn: 'Append "=" at the end of the report for AFS dissemination.',
      suggestionAr: 'أضف "=" في نهاية التقرير للبث عبر شبكة AFS.',
    });
  }

  return { issues, tokens };
}
