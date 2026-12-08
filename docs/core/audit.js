import { parseCsv } from './csv.js';
import { detectPreset, getPreset, mapColumns, validatePreset } from './presets/index.js';
import { adFields } from './presets/validate.js';
import { compareWeeks, inspectIdentifiers } from './rules/index.js';

const datePatterns = {
  'YYYY-MM-DD': /^(\d{4})-(\d{2})-(\d{2})$/,
  'YYYY.MM.DD': /^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?$/,
  'MM/DD/YYYY': /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
};

function parseDay(value, formats, record) {
  for (const format of formats) {
    const match = datePatterns[format].exec(value.trim());
    if (!match) continue;
    const parts = match.slice(1).map(Number);
    const [year, month, day] = format === 'MM/DD/YYYY' ? [parts[2], parts[0], parts[1]] : parts;
    const time = Date.UTC(year, month - 1, day);
    const date = new Date(time);
    if (year === date.getUTCFullYear() && month === date.getUTCMonth() + 1 && day === date.getUTCDate()) return time;
  }
  throw new Error(`Invalid daily date "${value}" in CSV record ${record}. Expected ${formats.join(' or ')}.`);
}

// Sum money as integer minor units and convert only the final report back to major units.
function readMetric(raw, fractionDigits, field, record, currency) {
  let value = raw.trim();
  if (value === '-' || value === '—') return 0;
  if (field !== 'purchases') {
    if (value.startsWith(currency)) value = value.slice(3).trim();
    if (currency === 'KRW') value = value.replace(/^₩\s*|\s*원$/gu, '');
    if (currency === 'USD') value = value.replace(/^\$\s*/u, '');
  }
  const match = /^(-?)(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/.exec(value);
  if (!match || (match[1] && field !== 'revenue')) throw new Error(`Invalid ${field} in CSV record ${record}: "${raw}".`);
  const decimal = (match[3] || '').replace(/0+$/, '');
  if (decimal.length > fractionDigits) throw new Error(`Excess precision for ${field} in CSV record ${record}.`);
  const number = Number(match[1] + match[2].replaceAll(',', '') + decimal.padEnd(fractionDigits, '0'));
  if (!Number.isSafeInteger(number)) throw new Error(`Unsafe ${field} in CSV record ${record}.`);
  return number;
}

function adReport(parsed, preset, mapping) {
  for (const field of adFields) {
    if (!mapping[field]) throw new Error(`Missing ${field} column for ${preset.id}. Expected ${preset.columns[field].join(' or ')}.`);
  }
  if (!parsed.rows.length) throw new Error('At least one daily campaign record is required.');
  const col = Object.fromEntries(Object.entries(mapping).map(([key, aliases]) => [key, aliases[0]]));
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency: preset.currency }).resolvedOptions().maximumFractionDigits;
  const rows = parsed.rows.map((row, index) => {
    const record = index + 2;
    const time = parseDay(row[col.date], preset.dateFormats, record);
    if (col.endDate && parseDay(row[col.endDate], preset.dateFormats, record) !== time) {
      throw new Error(`CSV record ${record} spans multiple days. Export daily campaign metrics.`);
    }
    if (col.currency && row[col.currency].trim().toUpperCase() !== preset.currency) {
      throw new Error(`Currency mismatch in CSV record ${record}. Preset expects ${preset.currency}.`);
    }
    const name = row[col.campaign];
    const id = col.campaignId ? row[col.campaignId] : name;
    if (!name.trim() || !id.trim()) throw new Error(`Empty campaign name or ID in CSV record ${record}.`);
    const metric = field => readMetric(row[col[field]], field === 'purchases' ? 0 : digits, field, record, preset.currency);
    return { time, name, id, spend: metric('spend'), purchases: metric('purchases'), revenue: metric('revenue') };
  });
  const report = compareWeeks(rows, 10 ** digits);
  return { kind: 'ad', preset: preset.id, currency: preset.currency, ...report, encoding: parsed.encoding,
    warnings: [...parsed.encoding.warnings, ...report.warnings],
    findings: { ...report.findings, 'encoding-issue': parsed.encoding } };
}

function runAudit(input, options, kind) {
  const parsed = parseCsv(input);
  const selected = options?.preset ?? 'auto';
  let preset;
  if (selected === 'auto') {
    preset = detectPreset(parsed.headers);
    if (!preset) throw new Error('Could not identify an unambiguous preset. Check the CSV headers or select a preset.');
  } else if (typeof selected === 'string') {
    preset = getPreset(selected);
  } else {
    if (!validatePreset(selected)) throw new Error('Invalid custom preset. Check presets/schema.json.');
    preset = selected;
  }
  if (kind && preset.kind !== kind) throw new Error(`Expected ${kind} CSV, detected ${preset.kind} preset "${preset.id}".`);
  const mapping = mapColumns(preset, parsed.headers);
  if (preset.kind === 'ad') return adReport(parsed, preset, mapping);
  const names = Object.values(mapping).flat();
  if (!names.length) throw new Error(`No identifier columns match preset "${preset.id}".`);
  const { columns, findings } = inspectIdentifiers(parsed.rows, names);
  return { kind: 'sku', preset: preset.id, ...parsed, columns, warnings: parsed.encoding.warnings,
    findings: { ...findings, 'encoding-issue': parsed.encoding } };
}

export const auditCsv = (input, options) => runAudit(input, options);
export const auditAdCsv = (input, options) => runAudit(input, options, 'ad');
export const auditSkuCsv = (input, options) => runAudit(input, options, 'sku');
