export type ReportType =
  | 'AUTO'
  | 'METAR'
  | 'SPECI'
  | 'TAF'
  | 'SYNOP'
  | 'SIGMET'
  | 'AIRMET'
  | 'GAMET'
  | 'LOCAL_MET_REPORT'
  | 'AD_WRNG'
  | 'WS_WRNG'
  | 'ARS'
  | 'VA_ADVISORY'
  | 'TC_ADVISORY'
  | 'SWX_ADVISORY'
  | 'VONA'
  | 'VOLCANIC_ACTIVITY';

export type ConcreteReportType = Exclude<ReportType, 'AUTO'>;

export type IssueSeverity = 'ERROR' | 'WARNING' | 'INFO';

export interface ValidationIssue {
  id: string;
  severity: IssueSeverity;
  code: string;
  ruleRef: string;
  token?: string;
  correctedToken?: string;
  correctExampleEn?: string;
  correctExampleAr?: string;
  messageEn: string;
  messageAr: string;
  suggestionEn: string;
  suggestionAr: string;
}

export interface DecodedToken {
  raw: string;
  category:
    | 'HEADER'
    | 'STATION'
    | 'TIME'
    | 'WIND'
    | 'VISIBILITY'
    | 'RVR'
    | 'WEATHER'
    | 'CLOUD'
    | 'TEMP'
    | 'PRESSURE'
    | 'SUPPLEMENTARY'
    | 'TREND'
    | 'CHANGE'
    | 'SYNOP_GROUP'
    | 'SECTION'
    | 'TERMINATOR'
    | 'UNKNOWN';
  labelEn: string;
  labelAr: string;
  meaningEn: string;
  meaningAr: string;
  status: 'VALID' | 'WARNING' | 'ERROR';
}

export interface WmoHeadingResult {
  present: boolean;
  raw?: string;
  dataDesignator?: string;
  geoDesignator?: string;
  bulletinNumber?: string;
  originatingStation?: string;
  issueTime?: string;
  bbbIndicator?: string;
  valid: boolean;
}

export interface SubReportValidationResult {
  index: number;
  station: string;
  detectedType: ConcreteReportType | 'UNKNOWN';
  rawText: string;
  isValid: boolean;
  status: 'COMPLIANT' | 'COMPLIANT_WITH_WARNINGS' | 'NON_COMPLIANT';
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: ValidationIssue[];
  tokens: DecodedToken[];
}

export interface ValidationResult {
  detectedType: ConcreteReportType | 'UNKNOWN';
  requestedType: ReportType;
  isValid: boolean;
  status: 'COMPLIANT' | 'COMPLIANT_WITH_WARNINGS' | 'NON_COMPLIANT';
  errorCount: number;
  warningCount: number;
  infoCount: number;
  normalizedText: string;
  wmoHeading: WmoHeadingResult;
  issues: ValidationIssue[];
  tokens: DecodedToken[];
  isCollectiveBulletin: boolean;
  reports: SubReportValidationResult[];
  summaryEn: string;
  summaryAr: string;
}

export interface SampleReport {
  id: string;
  reportType: ConcreteReportType;
  titleEn: string;
  titleAr: string;
  station: string;
  expectedValid: boolean;
  descriptionEn: string;
  descriptionAr: string;
  text: string;
}
