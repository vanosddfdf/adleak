export const adFields = ['date', 'campaign', 'spend', 'purchases', 'revenue'];
const allowed = {
  ad: new Set([...adFields, 'endDate', 'campaignId', 'currency']),
  sku: new Set(['sku', 'barcode', 'tracking', 'phone', 'orderId'])
};
const keys = new Set(['$schema', 'id', 'name', 'kind', 'locale', 'currency', 'dateFormats', 'columns']);
const dateFormats = new Set(['YYYY-MM-DD', 'YYYY.MM.DD', 'MM/DD/YYYY']);

export const normalizeHeader = value => value.trim().normalize('NFC').toLowerCase().replace(/\s+/gu, ' ');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

export function validatePreset(preset) {
  if (!object(preset) || Object.keys(preset).some(key => !keys.has(key))) return false;
  const { id, name, locale, currency, kind, columns } = preset;
  if (!nonempty(id) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || !nonempty(name)) return false;
  if (!nonempty(locale) || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale)) return false;
  if ('$schema' in preset && typeof preset.$schema !== 'string') return false;
  if (kind !== 'ad' && kind !== 'sku') return false;
  if (!Array.isArray(preset.dateFormats) || !object(columns) || !Object.keys(columns).length) return false;
  if (new Set(preset.dateFormats).size !== preset.dateFormats.length) return false;
  if (kind === 'ad') {
    if (!nonempty(currency) || !/^[A-Z]{3}$/.test(currency)) return false;
    if (!preset.dateFormats.length || preset.dateFormats.some(format => !dateFormats.has(format))) return false;
    if (!adFields.every(field => Object.hasOwn(columns, field))) return false;
  } else if (currency !== null || preset.dateFormats.length) {
    return false;
  }
  const seen = new Set();
  for (const [field, aliases] of Object.entries(columns)) {
    if (!allowed[kind].has(field) || !Array.isArray(aliases) || !aliases.length) return false;
    for (const alias of aliases) {
      if (!nonempty(alias)) return false;
      const canonical = normalizeHeader(alias);
      if (seen.has(canonical)) return false;
      seen.add(canonical);
    }
  }
  return true;
}
