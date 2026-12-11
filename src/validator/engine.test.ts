import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyTokenFix, JMD_SAMPLE_REPORTS, detectReportType, validateReport } from './index';

describe('ICAO Annex 3 / PANS-MET / WMO SYNOP Validation Engine', () => {
  it('validates all compliant and flawed JMD sample reports accurately', () => {
    for (const sample of JMD_SAMPLE_REPORTS) {
      const res = validateReport(sample.text, 'AUTO');
      assert.equal(res.detectedType, sample.reportType, `Failed auto-detect for ${sample.id}`);
      assert.equal(
        res.isValid,
        sample.expectedValid,
        `Unexpected validity for ${sample.id}: errors=${JSON.stringify(res.issues.filter((i) => i.severity === 'ERROR').map((i) => i.code))}`
      );
    }
  });

  it('rejects METAR with CAVOK combined with cloud/visibility groups', () => {
    const res = validateReport('METAR OJAI 110600Z 27010KT CAVOK FEW030 22/10 Q1015=', 'METAR');
    assert.equal(res.isValid, false);
    assert.ok(res.issues.some((i) => i.code === 'CAVOK_REDUNDANT_ELEMENT'));
  });

  it('rejects METAR with dewpoint higher than air temperature', () => {
    const res = validateReport('METAR OJAI 110600Z 27010KT CAVOK 18/21 Q1015=', 'METAR');
    assert.equal(res.isValid, false);
    assert.ok(res.issues.some((i) => i.code === 'DEWPOINT_EXCEEDS_TEMP'));
  });

  it('rejects METAR with PROB30 in Trend forecast (PANS-MET 4.2.4.1)', () => {
    const res = validateReport('METAR OJAI 110600Z 27010KT 9999 SCT030 22/10 Q1015 PROB30 TEMPO 4000 BLDU=', 'METAR');
    assert.equal(res.isValid, false);
    assert.ok(res.issues.some((i) => i.code === 'PROB_FORBIDDEN_IN_TREND'));
  });

  it('rejects METAR with non-calm wind direction 000 and non-zero speed', () => {
    const res = validateReport('METAR OJAI 110600Z 00010KT CAVOK 22/10 Q1015=', 'METAR');
    assert.equal(res.isValid, false);
    assert.ok(res.issues.some((i) => i.code === 'WIND_DIR_ZERO_NONCALM'));
  });

  it('rejects METAR with FG when visibility >= 1000 m and BR when visibility > 5000 m', () => {
    const rFg = validateReport('METAR OJAI 110600Z 27005KT 1200 FG FEW010 10/10 Q1015=', 'METAR');
    assert.equal(rFg.isValid, false);
    assert.ok(rFg.issues.some((i) => i.code === 'FG_VISIBILITY_CONFLICT'));

    const rBr = validateReport('METAR OJAI 110600Z 27005KT 6000 BR FEW020 12/10 Q1015=', 'METAR');
    assert.equal(rBr.isValid, false);
    assert.ok(rBr.issues.some((i) => i.code === 'BR_VISIBILITY_CONFLICT'));
  });

  it('enforces TAF validity duration (6-30h), BECMG max 4h, and FM 6-digit self-contained rule', () => {
    const rDur = validateReport('TAF OJAI 110500Z 1106/1218 27010KT CAVOK=', 'TAF');
    assert.equal(rDur.isValid, false);
    assert.ok(rDur.issues.some((i) => i.code === 'TAF_DURATION_LIMIT'));

    const rBecmg = validateReport('TAF OJAI 110500Z 1106/1206 27010KT CAVOK BECMG 1110/1115 30015KT=', 'TAF');
    assert.equal(rBecmg.isValid, false);
    assert.ok(rBecmg.issues.some((i) => i.code === 'BECMG_EXCEEDS_4_HOURS'));

    const rFmInc = validateReport('TAF OJAI 110500Z 1106/1206 27010KT CAVOK FM111200 30018KT=', 'TAF');
    assert.equal(rFmInc.isValid, false);
    assert.ok(rFmInc.issues.some((i) => i.code === 'FM_GROUP_INCOMPLETE'));

    const rTxTn = validateReport('TAF OJAI 110500Z 1106/1206 27010KT CAVOK TX10/1112Z TN15/1203Z=', 'TAF');
    assert.equal(rTxTn.isValid, false);
    assert.ok(rTxTn.issues.some((i) => i.code === 'TAF_TX_BELOW_TN'));
  });

  it('enforces TAF CNL requires TAF AMD header', () => {
    const rBad = validateReport('TAF OJAI 110800Z 1106/1206 CNL=', 'TAF');
    assert.equal(rBad.isValid, false);
    assert.ok(rBad.issues.some((i) => i.code === 'CNL_REQUIRES_TAF_AMD'));

    const rGood = validateReport('TAF AMD OJAI 110800Z 1106/1206 CNL=', 'TAF');
    assert.equal(rGood.isValid, true);
  });

  it('enforces SIGMET 4-hour max vs 6-hour VA/TC SIGMET and forbids TURB/ICE in TS SIGMET', () => {
    const rLong = validateReport(
      'OJAC SIGMET 1 VALID 110600/111200 OJAI- OJAC AMMAN FIR SEV TURB OBS AT 0555Z ENTIRE FIR FL280/360 STNR NC=',
      'SIGMET'
    );
    assert.equal(rLong.isValid, false);
    assert.ok(rLong.issues.some((i) => i.code === 'SIGMET_MAX_VALIDITY_EXCEEDED'));

    const rVa6h = validateReport(
      'OJAC SIGMET 2 VALID 110600/111200 OJAI- OJAC AMMAN FIR VA CLD OBS AT 0550Z ENTIRE FIR SFC/FL250 MOV E 15KT NC=',
      'SIGMET'
    );
    assert.equal(rVa6h.isValid, true);

    const rTsTurb = validateReport(
      'OJAC SIGMET 3 VALID 110600/110900 OJAI- OJAC AMMAN FIR EMBD TS AND SEV TURB OBS AT 0555Z ENTIRE FIR TOP FL360 STNR NC=',
      'SIGMET'
    );
    assert.equal(rTsTurb.isValid, false);
    assert.ok(rTsTurb.issues.some((i) => i.code === 'TS_SIGMET_NO_TURB_ICE'));
  });

  it('validates WMO GTS heading mismatch against report body', () => {
    const rMismatch = validateReport(
      'FTJD31 OJAM 110600\nMETAR OJAI 110600Z 27010KT CAVOK 22/10 Q1015=',
      'AUTO'
    );
    assert.equal(rMismatch.detectedType, 'METAR');
    assert.equal(rMismatch.isValid, false);
    assert.ok(rMismatch.issues.some((i) => i.code === 'WMO_TT_MISMATCH'));
  });

  it('detects SYNOP even without AAXX when starting with valid IIiii iRixhVV Nddff', () => {
    assert.equal(detectReportType('40270 32670 22712 10214 20086='), 'SYNOP');
  });

  it('produces strictly unique issue IDs when identical invalid groups appear multiple times', () => {
    const res = validateReport(
      'TAF OJAI 110500Z 1106/1212 27010KT CAVOK TEMPO 1121/1108 3000 BLDU BECMG 1121/1108 30015KT=',
      'TAF'
    );
    assert.equal(res.isValid, false);
    const ids = res.issues.map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length, `Duplicate issue IDs found: ${ids.join(', ')}`);
  });

  it('validates multi-airport collective FTJD20 TAF bulletins per station', () => {
    const flawedBulletin = `FTJD20 OJAM 101100
TAF OJAI 101100Z 1012/1118 23010KT 4000 HZ SCT030
    PROB30 TEMPO 1012/1016 2000 -RA BR FEW025TCU BKN030
           BECMG 1018/1020 17008KT
           TEMPO 1121/1108 VRB02KT 1500 BR=
TAF OJAM 101100Z 1012/1118 25008KT 4000 HZ SCT030
    PROB30 TEMPO 1012/1016 2000 -RA BR FEW025TCU BKN030
           BECMG 1018/1020 16006KT
           TEMPO 1121/1108 VRB02KT 2000 BR=
TAF OJAQ 101100Z 1012/1118 36010KT 5000 HZ NSC
    PROB40 TEMPO 1012/1020 34018KT 4000 BLDU SCT035=`;

    const rFlawed = validateReport(flawedBulletin, 'AUTO');
    assert.equal(rFlawed.isCollectiveBulletin, true);
    assert.equal(rFlawed.reports.length, 3);
    assert.equal(rFlawed.reports[0].station, 'OJAI');
    assert.equal(rFlawed.reports[0].isValid, false);
    assert.equal(rFlawed.reports[1].station, 'OJAM');
    assert.equal(rFlawed.reports[1].isValid, false);
    assert.equal(rFlawed.reports[2].station, 'OJAQ');
    assert.equal(rFlawed.reports[2].isValid, true);
    assert.equal(rFlawed.errorCount, 2);

    const fixedBulletin = flawedBulletin.replaceAll('1121/1108', '1021/1108');
    const rFixed = validateReport(fixedBulletin, 'AUTO');
    assert.equal(rFixed.isCollectiveBulletin, true);
    assert.equal(rFixed.isValid, true);
    assert.equal(rFixed.errorCount, 0);
    assert.equal(rFixed.reports.every((r) => r.isValid), true);
  });

  it('catches corrupted WMO headings and unknown TT designators', () => {
    const unknownTT = validateReport(
      'XXJD31 OJAM 110600\nMETAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 NOSIG=',
      'AUTO'
    );
    assert.equal(unknownTT.detectedType, 'METAR');
    assert.equal(unknownTT.isValid, false);
    assert.equal(unknownTT.wmoHeading.valid, false);
    assert.ok(unknownTT.issues.some((i) => i.code === 'WMO_TT_UNKNOWN'));

    const corruptedLine1 = validateReport(
      'SAJD31 OJ1M 1106\nMETAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 NOSIG=',
      'AUTO'
    );
    assert.equal(corruptedLine1.detectedType, 'METAR');
    assert.equal(corruptedLine1.isValid, false);
    assert.ok(corruptedLine1.issues.some((i) => i.code === 'WMO_HEADING_SYNTAX'));

    const badTimeWmo = validateReport(
      'SAJD31 OJAM 119999\nMETAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 NOSIG=',
      'AUTO'
    );
    assert.equal(badTimeWmo.isValid, false);
    assert.ok(badTimeWmo.issues.some((i) => i.code === 'WMO_HEADING_TIME'));
  });

  it('catches METAR/SPECI mutations across wind, RVR, clouds, shear, NOSIG, and trends', () => {
    const cases: Array<[string, string, string]> = [
      ['VRB00KT', 'METAR OJAI 110600Z VRB00KT CAVOK 22/09 Q1016 NOSIG=', 'WIND_VRB_CALM'],
      ['00000G15KT', 'METAR OJAI 110600Z 00000G15KT CAVOK 22/09 Q1016 NOSIG=', 'WIND_DIR_ZERO_NONCALM'],
      ['calm+var', 'METAR OJAI 110600Z 00000KT 240V310 CAVOK 22/09 Q1016 NOSIG=', 'WIND_VAR_WITH_CALM_OR_VRB'],
      ['minVis>=vis', 'METAR OJAI 110600Z 27012KT 9999 9999 FEW030 22/09 Q1016 NOSIG=', 'MIN_VIS_NOT_LOWER'],
      ['NSC+cloud', 'METAR OJAI 110600Z 27012KT 9999 NSC FEW030 22/09 Q1016 NOSIG=', 'CLOUD_NSC_CONFLICT'],
      ['VV+cloud', 'METAR OJAI 110600Z 27005KT 0400 FG VV003 FEW030 10/10 Q1016 NOSIG=', 'CLOUD_VV_CONFLICT'],
      ['FEW999', 'METAR OJAI 110600Z 27012KT 9999 FEW999 22/09 Q1016 NOSIG=', 'CLOUD_HEIGHT_OUT_OF_RANGE'],
      ['VV050', 'METAR OJAI 110600Z 27005KT 0400 FG VV050 10/10 Q1016 NOSIG=', 'VV_OUT_OF_RANGE'],
      ['badRvrVar', 'METAR OJAI 110600Z 27005KT 0600 R26L/0750V0500D FG VV002 10/10 Q1016 NOSIG=', 'RVR_INVALID_VARIATION'],
      ['badWsRwy', 'METAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 WS R99 NOSIG=', 'WIND_SHEAR_RUNWAY_INVALID'],
      ['afterNosig', 'METAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 NOSIG 3000 BR=', 'TOKENS_AFTER_NOSIG'],
      ['emptyTrend', 'METAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 TEMPO FM1200=', 'EMPTY_TREND_GROUP'],
      ['trendFgVis', 'METAR OJAI 110600Z 27012KT CAVOK 22/09 Q1016 TEMPO 9999 FG=', 'FG_VISIBILITY_CONFLICT'],
      ['typeMismatch', 'SPECI OJAI 110600Z 27012KT CAVOK 22/09 Q1016 NOSIG=', 'TYPE_SELECTOR_MISMATCH'],
    ];

    for (const [label, msg, expectedCode] of cases) {
      const res = validateReport(msg, label === 'typeMismatch' ? 'METAR' : 'AUTO');
      assert.equal(res.isValid, false, `Expected NON_COMPLIANT for METAR mutation: ${label}`);
      assert.ok(
        res.issues.some((i) => i.code === expectedCode && i.severity === 'ERROR'),
        `Expected error code ${expectedCode} for ${label}, got: ${JSON.stringify(res.issues.map((i) => i.code))}`
      );
    }
  });

  it('catches TAF mutations including PROB30 bad period, CAVOK conflicts, order, physics, and bounds', () => {
    const cases: Array<[string, string, string]> = [
      ['probBadPeriod', 'TAF OJAI 110500Z 1106/1212 27012KT 9999 FEW030 PROB30 TEMPO 1205/1201 3000 BLDU=', 'INVALID_CHANGE_PERIOD'],
      ['cavokCloud', 'TAF OJAI 110500Z 1106/1212 27012KT CAVOK FEW030=', 'TAF_CAVOK_CONFLICT'],
      ['fgVis', 'TAF OJAI 110500Z 1106/1212 27005KT 9999 FG FEW010=', 'FG_VISIBILITY_CONFLICT'],
      ['cloudOrder', 'TAF OJAI 110500Z 1106/1212 27012KT 9999 SCT080 FEW030=', 'TAF_CLOUD_ORDER'],
      ['nscConflict', 'TAF OJAI 110500Z 1106/1212 27012KT 9999 NSC FEW030=', 'TAF_CLOUD_NSC_CONFLICT'],
      ['fmOutside', 'TAF OJAI 110500Z 1106/1212 27012KT CAVOK FM151200 30015KT CAVOK=', 'FM_OUTSIDE_VALIDITY'],
      ['txOutside', 'TAF OJAI 110500Z 1106/1212 27012KT CAVOK TX26/1512Z TN11/1203Z=', 'TAF_TEMP_OUTSIDE_VALIDITY'],
      ['emptyBecmg', 'TAF OJAI 110500Z 1106/1212 27012KT CAVOK BECMG 1114/1116=', 'TAF_EMPTY_CHANGE_GROUP'],
      ['elementOrder', 'TAF OJAI 110500Z 1106/1212 SCT030 9999 27012KT=', 'TAF_ELEMENT_ORDER'],
      ['autoWxInTaf', 'TAF OJAI 110500Z 1106/1212 27012KT 5000 UP FEW030=', 'TAF_AUTO_WX_FORBIDDEN'],
    ];

    for (const [label, msg, expectedCode] of cases) {
      const res = validateReport(msg, 'TAF');
      assert.equal(res.isValid, false, `Expected NON_COMPLIANT for TAF mutation: ${label}`);
      assert.ok(
        res.issues.some((i) => i.code === expectedCode && i.severity === 'ERROR'),
        `Expected error code ${expectedCode} for ${label}, got: ${JSON.stringify(res.issues.map((i) => i.code))}`
      );
    }
  });

  it('catches SYNOP FM 12 mutations across VV, wind, tendency, W1/W2, Nh, RH, pressure, time, and Section 3', () => {
    const base = 'AAXX 11064 40270 31670 32712 10214 20086 39268 40162 52014 70221 82100 333 20112=';
    assert.equal(validateReport(base, 'SYNOP').isValid, true);

    const mutations: Array<[string, string, string]> = [
      ['VV=52', base.replace('31670', '31652'), 'INVALID_SYNOP_VIS_CODE'],
      ['calmDir', base.replace('32712', '32700'), 'SYNOP_CALM_WIND_DIR'],
      ['a=9', base.replace('52014', '59014'), 'INVALID_PRESSURE_TENDENCY_A'],
      ['a=4nonzero', base.replace('52014', '54014'), 'SYNOP_STEADY_TENDENCY_NONZERO'],
      ['W1<W2', base.replace('70221', '70215'), 'SYNOP_W1_LT_W2'],
      ['Nh>N', base.replace('82100', '85100'), 'SYNOP_NH_EXCEEDS_N'],
      ['N0+grp8', base.replace('32712', '02712'), 'GROUP_8_WITH_CLEAR_SKY'],
      ['RH>100', base.replace('20086', '29150'), 'SYNOP_RH_OUT_OF_RANGE'],
      ['badStationP', base.replace('39268', '35000'), 'SYNOP_STATION_PRESSURE_RANGE'],
      ['bad9GGgg', base.replace('333 20112=', '92599 333 20112='), 'SYNOP_INVALID_OBS_TIME'],
      ['sec3BadSign', base.replace('20112', '25112'), 'INVALID_SEC3_TEMP_SIGN'],
    ];

    for (const [label, msg, expectedCode] of mutations) {
      const res = validateReport(msg, 'SYNOP');
      assert.equal(res.isValid, false, `Expected NON_COMPLIANT for SYNOP mutation: ${label}`);
      assert.ok(
        res.issues.some((i) => i.code === expectedCode && i.severity === 'ERROR'),
        `Expected error code ${expectedCode} for ${label}, got: ${JSON.stringify(res.issues.map((i) => i.code))}`
      );
    }
  });

  it('catches mutations across SIGMET, AIRMET, GAMET, Local MET REPORT, AD WRNG, WS WRNG, ARS, and Advisories', () => {
    const validSigmet = JMD_SAMPLE_REPORTS.find((s) => s.id === 'sigmet-ojac-valid')!.text;
    assert.equal(validateReport(validSigmet.replace('OBS AT 0555Z', 'OBS AT 9999Z'), 'AUTO').isValid, false);
    assert.equal(validateReport(validSigmet.replace('TOP FL380', 'TOP FL999'), 'AUTO').isValid, false);
    assert.equal(validateReport(validSigmet.replace('N3100 E03530', 'N9999 E99999'), 'AUTO').isValid, false);
    assert.equal(validateReport(validSigmet.replace('MOV NE 15KT', 'MOV XX 15KT'), 'AUTO').isValid, false);

    const validAirmet = JMD_SAMPLE_REPORTS.find((s) => s.id === 'airmet-ojac-valid')!.text;
    assert.equal(validateReport(validAirmet.replace('260/35KT', '260/15KT'), 'AUTO').isValid, false);
    assert.equal(validateReport(validAirmet.replace('OJAC AMMAN FIR', 'LLLL TEL AVIV FIR'), 'AUTO').isValid, false);

    const validGamet = JMD_SAMPLE_REPORTS.find((s) => s.id === 'gamet-ojac-valid')!.text;
    assert.equal(validateReport(validGamet.replace('MNM QNH: 1008HPA', 'MNM QNH: 9999HPA'), 'AUTO').isValid, false);
    assert.equal(validateReport(validGamet.replace('MNM QNH: 1008HPA', ''), 'AUTO').isValid, false);
    assert.equal(validateReport(validGamet.replace('270/18KT', '999/18KT'), 'AUTO').isValid, false);

    const validLocal = JMD_SAMPLE_REPORTS.find((s) => s.id === 'local-ojai-valid')!.text;
    assert.equal(validateReport(validLocal.replace('110600Z', '999999Z'), 'AUTO').isValid, false);
    assert.equal(validateReport(validLocal.replace('270/12KT', '999/12KT'), 'AUTO').isValid, false);
    assert.equal(validateReport(validLocal.replace('T21 DP09', 'T10 DP25'), 'AUTO').isValid, false);
    assert.equal(validateReport(validLocal.replace('QNH 1016HPA', 'QNH 9999HPA'), 'AUTO').isValid, false);
    assert.equal(validateReport(validLocal.replace('NOSIG', 'NOSIG VIS 3000M'), 'AUTO').isValid, false);

    const validAdWrng = JMD_SAMPLE_REPORTS.find((s) => s.id === 'adwrng-ojai-valid')!.text;
    assert.equal(validateReport(validAdWrng.replace('111000/111600', '111600/111000'), 'AUTO').isValid, false);
    assert.equal(validateReport(validAdWrng.replace('MAX 40', 'MAX 10'), 'AUTO').isValid, false);

    const validWsWrng = JMD_SAMPLE_REPORTS.find((s) => s.id === 'wswrng-ojai-valid')!.text;
    assert.equal(validateReport('OJAI WS WRNG 1 110615=', 'AUTO').isValid, false);
    assert.equal(validateReport(validWsWrng.replace('RWY26L', 'RWY99L'), 'AUTO').isValid, false);

    const validArs = JMD_SAMPLE_REPORTS.find((s) => s.id === 'ars-rja-valid')!.text;
    assert.equal(validateReport(validArs.replace('FL320', 'FL999'), 'AUTO').isValid, false);
    assert.equal(validateReport(validArs.replace('OBS AT 0620Z', 'OBS AT 9999Z'), 'AUTO').isValid, false);

    const validSwx = JMD_SAMPLE_REPORTS.find((s) => s.id === 'swx-valid')!.text;
    assert.equal(validateReport(validSwx.replace('20251127/0600Z', '20259999/9999Z'), 'AUTO').isValid, false);
    assert.equal(validateReport(validSwx.replace('27/0550Z', '99/9999Z'), 'AUTO').isValid, false);

    const validVona = [
      'VOLCANO OBSERVATORY NOTICE FOR AVIATION',
      'ISSUED: 20251127/0600Z',
      'VOLCANO: ETNA 211060',
      'CURRENT COLOUR CODE: ORANGE',
      'PREVIOUS COLOUR CODE: GREEN',
      'SOURCE: INGV',
      'NOTICE NUMBER: 2025/01',
      'VOLCANO LOCATION: N3744 E01500',
      'AREA: ITALY',
      'SUMMIT ELEVATION: 3357M',
      'VOLCANIC ACTIVITY SUMMARY: ASH EMISSIONS DETECTED=',
    ].join('\n');
    assert.equal(validateReport(validVona, 'AUTO').isValid, true);
    assert.equal(validateReport(validVona.replace('PREVIOUS COLOUR CODE: GREEN', 'PREVIOUS COLOUR CODE: BLUE'), 'AUTO').isValid, false);
    assert.equal(validateReport(validVona.replace('N3744 E01500', 'N9999 E99999'), 'AUTO').isValid, false);
  });

  it('enforces mandatory 2-hour Trend forecast for manned METAR, SPECI, and Local MET REPORT at OJAI, OJAM, and OJAQ', () => {
    for (const stn of ['OJAI', 'OJAM', 'OJAQ']) {
      const noTrendMetar = validateReport(`METAR ${stn} 110600Z 27012KT CAVOK 22/09 Q1016=`, 'METAR');
      assert.equal(noTrendMetar.isValid, false, `Expected MISSING_JMD_TREND for METAR ${stn}`);
      assert.ok(noTrendMetar.issues.some((i) => i.code === 'MISSING_JMD_TREND'));

      const withNosigMetar = validateReport(`METAR ${stn} 110600Z 27012KT CAVOK 22/09 Q1016 NOSIG=`, 'METAR');
      assert.equal(withNosigMetar.isValid, true, `Expected valid METAR with NOSIG for ${stn}`);

      const noTrendSpeci = validateReport(`SPECI ${stn} 110615Z 27022G34KT 3000 BLDU SCT030 22/09 Q1012=`, 'SPECI');
      assert.equal(noTrendSpeci.isValid, false, `Expected MISSING_JMD_TREND for SPECI ${stn}`);
      assert.ok(noTrendSpeci.issues.some((i) => i.code === 'MISSING_JMD_TREND'));

      const noTrendLocal = validateReport(`MET REPORT ${stn} 110600Z WIND RWY 26L 270/12KT VIS 10KM CLD FEW 3000FT T21 DP09 QNH 1016HPA`, 'LOCAL_MET_REPORT');
      assert.equal(noTrendLocal.isValid, false, `Expected MISSING_JMD_TREND for Local MET REPORT ${stn}`);
      assert.ok(noTrendLocal.issues.some((i) => i.code === 'MISSING_JMD_TREND'));
    }

    // AUTO reports at JMD and non-JMD airports without Trend remain valid
    const autoNoTrend = validateReport('METAR OJAI 110600Z AUTO 27012KT CAVOK 22/09 Q1016=', 'METAR');
    assert.equal(autoNoTrend.isValid, true);
    const foreignNoTrend = validateReport('METAR EGLL 110600Z 27012KT CAVOK 18/09 Q1016=', 'METAR');
    assert.equal(foreignNoTrend.isValid, true);
  });

  it('provides exact corrected syntax (e.g. FEWTCU030 -> FEW030TCU) and one-click Apply Fix without cascading errors', () => {
    // Exact user example: FEWTCU030 in METAR
    const badMetar = 'METAR OJAI 110600Z 27012KT 9999 FEWTCU030 21/09 Q1016 NOSIG=';
    const resMetar = validateReport(badMetar, 'METAR');
    assert.equal(resMetar.isValid, false);
    assert.equal(resMetar.errorCount, 1, 'FEWTCU030 should emit 1 clean cloud error without cascading temp/QNH errors');
    const cldIssue = resMetar.issues[0];
    assert.equal(cldIssue.token, 'FEWTCU030');
    assert.equal(cldIssue.correctedToken, 'FEW030TCU');
    assert.ok(cldIssue.correctExampleEn?.includes('FEW030TCU'));
    assert.ok(cldIssue.correctExampleAr?.includes('FEW030TCU'));

    const fixedMetar = applyTokenFix(badMetar, cldIssue.token!, cldIssue.correctedToken!);
    assert.equal(fixedMetar, 'METAR OJAI 110600Z 27012KT 9999 FEW030TCU 21/09 Q1016 NOSIG=');
    assert.equal(validateReport(fixedMetar, 'METAR').isValid, true);

    // Exact user example: FEWTCU030 in TAF & in METAR Trend
    const badTaf = 'TAF OJAI 110500Z 1106/1212 27012KT 9999 FEWTCU030=';
    const resTaf = validateReport(badTaf, 'TAF');
    assert.equal(resTaf.isValid, false);
    assert.equal(resTaf.errorCount, 1);
    assert.equal(resTaf.issues[0].correctedToken, 'FEW030TCU');
    assert.equal(validateReport(applyTokenFix(badTaf, 'FEWTCU030', 'FEW030TCU'), 'TAF').isValid, true);

    const badTrend = 'METAR OJAI 110600Z 27012KT 9999 FEW030 21/09 Q1016 TEMPO FEWTCU030=';
    const resTrend = validateReport(badTrend, 'METAR');
    assert.equal(resTrend.isValid, false);
    assert.equal(resTrend.issues[0].correctedToken, 'FEW030TCU');
    assert.equal(validateReport(applyTokenFix(badTrend, 'FEWTCU030', 'FEW030TCU'), 'METAR').isValid, true);

    // Additional real-world JMD/ICAO typo corrections
    const typoCases: Array<{ report: string; wrong: string; expected: string }> = [
      { report: 'METAR OJAI 110600Z 27012KT 9999 BKNCB025 21/09 Q1016 NOSIG=', wrong: 'BKNCB025', expected: 'BKN025CB' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 SCT030CU 21/09 Q1016 NOSIG=', wrong: 'SCT030CU', expected: 'SCT030' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 FEW30 21/09 Q1016 NOSIG=', wrong: 'FEW30', expected: 'FEW030' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 FEW3000 21/09 Q1016 NOSIG=', wrong: 'FEW3000', expected: 'FEW030' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 SKC 21/09 Q1016 NOSIG=', wrong: 'SKC', expected: 'NSC' },
      { report: 'METAR OJAI 110600Z 27012KTS 9999 FEW030 21/09 Q1016 NOSIG=', wrong: '27012KTS', expected: '27012KT' },
      { report: 'METAR OJAI 110600Z 00012KT 9999 FEW030 21/09 Q1016 NOSIG=', wrong: '00012KT', expected: '36012KT' },
      { report: 'METAR OJAI 110600Z 27512KT 9999 FEW030 21/09 Q1016 NOSIG=', wrong: '27512KT', expected: '28012KT' },
      { report: 'METAR OJAI 110600Z 27012KT 9500 FEW030 21/09 Q1016 NOSIG=', wrong: '9500', expected: '9000' },
      { report: 'METAR OJAI 110600Z 27012KT 4000M FEW030 21/09 Q1016 NOSIG=', wrong: '4000M', expected: '4000' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 FEW030 21/9 Q1016 NOSIG=', wrong: '21/9', expected: '21/09' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 FEW030 -02/-05 Q1016 NOSIG=', wrong: '-02/-05', expected: 'M02/M05' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 FEW030 21/09 Q998 NOSIG=', wrong: 'Q998', expected: 'Q0998' },
      { report: 'METAR OJAI 110600Z 27012KT 9999 FEW030 21/09 Q1016HPA NOSIG=', wrong: 'Q1016HPA', expected: 'Q1016' },
      { report: 'TAF OJAI 110500Z 1106/1212 27012KT 9999 SCT030 FM1200 28015KT 9999 NSC=', wrong: 'FM1200', expected: 'FM111200' },
    ];

    for (const tc of typoCases) {
      const r = validateReport(tc.report, 'AUTO');
      assert.equal(r.isValid, false, `Expected invalid for ${tc.wrong}`);
      const iss = r.issues.find((i) => i.token === tc.wrong);
      assert.ok(iss, `Expected issue referencing token ${tc.wrong}`);
      assert.equal(iss.correctedToken, tc.expected, `Expected ${tc.wrong} -> ${tc.expected}`);
      assert.ok(iss.correctExampleEn && iss.correctExampleAr, `Expected bilingual correct examples for ${tc.wrong}`);
      const patched = applyTokenFix(tc.report, tc.wrong, tc.expected);
      assert.equal(validateReport(patched, 'AUTO').isValid, true, `Expected valid after fixing ${tc.wrong} -> ${tc.expected}`);
    }

    // Verify all issues in flawed sample reports have non-empty bilingual correctExample
    for (const sample of JMD_SAMPLE_REPORTS.filter((s) => !s.expectedValid)) {
      const r = validateReport(sample.text, 'AUTO');
      assert.ok(r.issues.length > 0);
      for (const iss of r.issues) {
        assert.ok(iss.correctExampleEn && iss.correctExampleEn.trim().length > 0, `Missing correctExampleEn on ${iss.code}`);
        assert.ok(iss.correctExampleAr && iss.correctExampleAr.trim().length > 0, `Missing correctExampleAr on ${iss.code}`);
      }
    }
  });
});


