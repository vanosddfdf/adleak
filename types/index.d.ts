/** Byte input preserves the evidence used to distinguish UTF-8 and EUC-KR/CP949. */
export type CsvInput = string | Uint8Array | ArrayBuffer;
export type CsvRow = Record<string, string>;
export interface EncodingInfo {
  name: 'utf-8' | 'euc-kr' | 'unknown';
  bom: boolean;
  mojibake: boolean;
  warnings: string[];
}
export interface ParsedCsv {
  headers: string[];
  rows: CsvRow[];
  encoding: EncodingInfo;
}
export function decodeCsv(input: CsvInput): { text: string; encoding: EncodingInfo };
export function parseCsv(input: CsvInput): ParsedCsv;

export type DateFormat = 'YYYY-MM-DD' | 'YYYY.MM.DD' | 'MM/DD/YYYY';
interface PresetBase {
  readonly $schema?: string;
  readonly id: string;
  readonly name: string;
  readonly locale: string;
}
type Aliases = readonly string[];
export interface AdPreset extends PresetBase {
  readonly kind: 'ad';
  readonly currency: string;
  readonly dateFormats: readonly DateFormat[];
  readonly columns: Readonly<Record<'date' | 'campaign' | 'spend' | 'revenue' | 'purchases', Aliases>
    & Partial<Record<'endDate' | 'campaignId' | 'currency', Aliases>>>;
}
export interface SkuPreset extends PresetBase {
  readonly kind: 'sku';
  readonly currency: null;
  readonly dateFormats: readonly [];
  readonly columns: Readonly<Partial<Record<'sku' | 'barcode' | 'tracking' | 'phone' | 'orderId', Aliases>>>;
}
export type Preset = AdPreset | SkuPreset;
export function listPresets(): Preset[];
export function getPreset(id: string): Preset;
export function validatePreset(candidate: unknown): candidate is Preset;
export function detectPreset(headers: string[]): Preset | null;

export interface Collision {
  key: string;
  originals: string[];
  /** Logical CSV record numbers including the header at record 1. */
  rowNumbers: number[];
}
export interface Simulation {
  safeCount: number;
  unsafeCount: number;
  lostCount: number;
  collisions: Collision[];
  safeRows: CsvRow[];
  unsafeRows: CsvRow[];
}
export function simulateUnsafeNumberCoercion(rows: CsvRow[], idColumn: string): Simulation;

export interface Metrics {
  spend: number;
  revenue: number;
  purchases: number;
  /** Percentage, e.g. 275 for 2.75 times spend. */
  roas: number | null;
  cpa: number | null;
}
export interface Campaign extends Metrics {
  name: string;
  leak: boolean;
}
export interface Period extends Metrics {
  start: string;
  end: string;
  daysObserved: number;
  rowCount: number;
  leakSpend: number;
  leakShare: number | null;
  leakCount: number;
}
export interface AdReport {
  kind: 'ad';
  preset: string;
  currency: string;
  current: Period;
  previous: Period;
  change: Record<keyof Metrics | 'leakSpend', number | null>;
  campaigns: Campaign[];
  encoding: EncodingInfo;
  warnings: string[];
  findings: {
    'zero-purchase-spend': { amount: number; share: number | null; count: number; topCampaign: Campaign | null };
    'wow-performance-drop': { warnings: string[] };
    'encoding-issue': EncodingInfo;
  };
}
export interface SkuColumn {
  name: string;
  leadingZeros: number;
  scientific: number;
  simulation: Simulation;
}
export interface SkuReport extends ParsedCsv {
  kind: 'sku';
  preset: string;
  columns: SkuColumn[];
  warnings: string[];
  findings: {
    'leading-zero-collision': (Collision & { column: string })[];
    'scientific-notation-id': { column: string; row: number; value: string }[];
    'encoding-issue': EncodingInfo;
  };
}
export interface AuditOptions {
  /** A registered id, "auto" (default), or a validated custom mapping. */
  preset?: string | Preset;
}
export type Report = AdReport | SkuReport;
export function auditAdCsv(input: CsvInput, options?: AuditOptions): AdReport;
export function auditSkuCsv(input: CsvInput, options?: AuditOptions): SkuReport;
export function auditCsv(input: CsvInput, options?: AuditOptions): Report;
export interface ReportOptions { locale?: 'ko' | 'en' }
export function formatKakao(report: Report, options?: ReportOptions): string;
export function formatSlack(report: Report, options?: ReportOptions): string;
export function formatMarkdown(report: Report, options?: ReportOptions): string;
export function formatTerminal(report: Report, options?: ReportOptions): string;
export function formatJson(report: Report): string;

export interface WizardInspection {
  headers: string[];
  rowCountDiscarded: number;
  encoding: EncodingInfo;
  suggestedKind: 'ad' | 'sku';
  suggestedLocale: string;
  suggestedCurrency: string;
  suggestedDateFormat: DateFormat;
  adMapping: Partial<Record<'date' | 'campaign' | 'spend' | 'purchases' | 'revenue', string>>;
  skuMapping: Partial<Record<'sku' | 'barcode' | 'tracking' | 'phone' | 'orderId', string>>;
}
export interface WizardBundleOptions {
  id: string;
  name?: string;
  kind: 'ad' | 'sku';
  locale?: string;
  currency?: string;
  dateFormat?: DateFormat;
  mapping: Record<string, string>;
}
export interface WizardBundle {
  preset: Preset;
  presetJson: string;
  sampleFileName: string;
  syntheticCsv: string;
  verification: Report;
  issueUrl: string;
}
export function sanitizePresetId(raw: string): string;
export function inspectHeadersForWizard(input: CsvInput): WizardInspection;
export function buildPresetBundle(options: WizardBundleOptions): WizardBundle;
