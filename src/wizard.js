import { auditCsv } from './audit.js';
import { parseCsv } from './csv.js';
import { normalizeHeader, validatePreset } from './presets/validate.js';

const adHeuristics = {
  date: ['일', '일자', '날짜', '기간', 'day', 'date', 'reporting starts'],
  campaign: ['캠페인 이름', '캠페인', '캠페인명', 'campaign name', 'campaign'],
  spend: ['지출 금액', '총비용', '광고비', '비용', '소진액', 'amount spent', 'cost', 'spend'],
  purchases: ['구매', '구매완료수', '전환수', '총 주문수', '주문수', 'purchases', 'conversions', 'orders'],
  revenue: ['구매 전환값', '구매완료 전환매출액', '전환매출액', '총 전환매출액', '매출액', 'purchases conversion value', 'conv. value', 'conversion value', 'revenue']
};

const skuHeuristics = {
  sku: ['sku', '상품코드', '자체 상품코드', '판매자 상품코드', '품목코드', 'variant sku', 'seller-sku', 'item code'],
  barcode: ['바코드', 'barcode', 'variant barcode', 'ean', 'upc', 'gtin'],
  tracking: ['운송장번호', '송장번호', '등기번호', 'tracking', 'tracking number', 'waybill'],
  phone: ['전화번호', '연락처', '수취인연락처', '휴대폰', 'phone', 'mobile'],
  orderId: ['주문번호', '상품주문번호', 'order id', 'order number', 'order name']
};

function detectDateFormat(rows, header) {
  if (!header) return 'YYYY-MM-DD';
  for (const row of rows.slice(0, 10)) {
    const val = (row[header] || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return 'YYYY-MM-DD';
    if (/^\d{4}\.\s*\d{1,2}\.\s*\d{1,2}\.?$/.test(val)) return 'YYYY.MM.DD';
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val)) return 'MM/DD/YYYY';
  }
  return 'YYYY-MM-DD';
}

function matchBest(headers, patterns, used) {
  const normalized = headers.map(h => ({ raw: h, norm: normalizeHeader(h) }));
  for (const pattern of patterns) {
    const hit = normalized.find(h => !used.has(h.norm) && h.norm === pattern);
    if (hit) {
      used.add(hit.norm);
      return hit.raw;
    }
  }
  for (const pattern of patterns) {
    const hit = normalized.find(h => !used.has(h.norm) && h.norm.includes(pattern));
    if (hit) {
      used.add(hit.norm);
      return hit.raw;
    }
  }
  return '';
}

/**
 * Inspects a CSV strictly for column headers and date format pattern,
 * discarding 100% of real row values so zero PII or spend numbers survive.
 */
export function inspectHeadersForWizard(input) {
  const parsed = parseCsv(input);
  const headers = parsed.headers.map(h => h.trim());
  const hasKorean = headers.some(h => /[가-힣]/u.test(h));

  const adUsed = new Set();
  const adMapping = {};
  let adHits = 0;
  for (const [field, patterns] of Object.entries(adHeuristics)) {
    const hit = matchBest(headers, patterns, adUsed);
    if (hit) {
      adMapping[field] = hit;
      adHits++;
    }
  }

  const skuUsed = new Set();
  const skuMapping = {};
  let skuHits = 0;
  for (const [field, patterns] of Object.entries(skuHeuristics)) {
    const hit = matchBest(headers, patterns, skuUsed);
    if (hit) {
      skuMapping[field] = hit;
      skuHits++;
    }
  }

  const suggestedKind = adHits >= 3 ? 'ad' : (skuHits >= 1 ? 'sku' : (adHits >= 2 ? 'ad' : 'sku'));
  const dateFormat = detectDateFormat(parsed.rows, adMapping.date);
  const suggestedCurrency = hasKorean || headers.some(h => /krw|원/i.test(h)) ? 'KRW' : 'USD';
  const suggestedLocale = hasKorean ? 'ko-KR' : 'en-US';

  return {
    headers,
    rowCountDiscarded: parsed.rows.length,
    encoding: parsed.encoding,
    suggestedKind,
    suggestedLocale,
    suggestedCurrency,
    suggestedDateFormat: dateFormat,
    adMapping,
    skuMapping
  };
}

function formatSyntheticDate(isoDate, format) {
  const [y, m, d] = isoDate.split('-');
  if (format === 'YYYY.MM.DD') return `${y}.${m}.${d}.`;
  if (format === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  return isoDate;
}

function escapeCsvCell(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function generateSyntheticCsv(preset) {
  if (preset.kind === 'ad') {
    const cols = preset.columns;
    const headers = [cols.date[0], cols.campaign[0], cols.spend[0], cols.purchases[0], cols.revenue[0]];
    const fmt = preset.dateFormats[0] || 'YYYY-MM-DD';
    const ko = preset.locale.startsWith('ko');
    const unit = preset.currency === 'KRW' || preset.currency === 'JPY' ? 1000 : 10;
    const campaigns = ko
      ? [
          ['가상 전환 캠페인 A', 40 * unit, 5, 160 * unit],
          ['가상 리타겟팅 B', 25 * unit, 3, 95 * unit],
          ['가상 탐색 누수 C', 15 * unit, 0, 0]
        ]
      : [
          ['Synthetic Conversion A', 40 * unit, 5, 160 * unit],
          ['Synthetic Retargeting B', 25 * unit, 3, 95 * unit],
          ['Synthetic Discovery Leak C', 15 * unit, 0, 0]
        ];
    const lines = [headers.map(escapeCsvCell).join(',')];
    const startMs = Date.UTC(2026, 10, 2); // 2026-11-02 .. 2026-11-15 (14 days)
    for (let day = 0; day < 14; day++) {
      const iso = new Date(startMs + day * 86400000).toISOString().slice(0, 10);
      const dateStr = formatSyntheticDate(iso, fmt);
      const factor = day >= 7 ? 1.1 : 1;
      for (const [name, baseSpend, purchases, baseRev] of campaigns) {
        const spend = Math.round(baseSpend * factor);
        const rev = purchases > 0 ? Math.round(baseRev * (day >= 7 ? 0.95 : 1)) : 0;
        lines.push([dateStr, name, spend, purchases, rev].map(escapeCsvCell).join(','));
      }
    }
    return lines.join('\n');
  }

  const entries = Object.entries(preset.columns);
  const ko = preset.locale.startsWith('ko');
  const headers = [...entries.map(([, aliases]) => aliases[0]), ko ? '가상상품명' : 'SyntheticProduct'];
  const row1 = entries.map(([field]) => {
    if (field === 'phone') return '01012345678';
    if (field === 'barcode') return '0880123456789';
    return '000123';
  });
  const row2 = entries.map(([field]) => {
    if (field === 'phone') return '1012345678';
    if (field === 'barcode') return '880123456789';
    return '123';
  });
  return [
    headers.map(escapeCsvCell).join(','),
    [...row1, ko ? '가상 머그컵 A' : 'Synthetic Mug A'].map(escapeCsvCell).join(','),
    [...row2, ko ? '가상 유리컵 B' : 'Synthetic Glass B'].map(escapeCsvCell).join(',')
  ].join('\n');
}

export function sanitizePresetId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'custom-platform';
}

export function buildPresetBundle(options) {
  const id = sanitizePresetId(options.id);
  const kind = options.kind === 'sku' ? 'sku' : 'ad';
  const name = (options.name || id).trim();
  const locale = (options.locale || 'ko-KR').trim();
  const mapping = options.mapping || {};

  const columns = {};
  if (kind === 'ad') {
    for (const field of ['date', 'campaign', 'spend', 'purchases', 'revenue']) {
      const col = (mapping[field] || '').trim();
      if (!col) throw new Error(`Missing header mapping for required ad field "${field}".`);
      columns[field] = [col];
    }
  } else {
    for (const field of ['sku', 'barcode', 'tracking', 'phone', 'orderId']) {
      const col = (mapping[field] || '').trim();
      if (col) columns[field] = [col];
    }
    if (!Object.keys(columns).length) {
      throw new Error('Select at least one identifier column (sku, barcode, tracking, phone, or orderId).');
    }
  }

  const preset = {
    $schema: './schema.json',
    id,
    name,
    kind,
    locale,
    currency: kind === 'ad' ? (options.currency || 'KRW').trim().toUpperCase() : null,
    dateFormats: kind === 'ad' ? [options.dateFormat || 'YYYY-MM-DD'] : [],
    columns
  };

  if (!validatePreset(preset)) {
    throw new Error('Generated preset did not pass schema validation. Check that each mapped column is distinct.');
  }

  const syntheticCsv = generateSyntheticCsv(preset);
  const verification = auditCsv(syntheticCsv, { preset });
  const presetJson = JSON.stringify(preset, null, 2);
  const sampleFileName = kind === 'ad' ? `${id}-14d.csv` : `${id}-sku-sample.csv`;

  const issueTitle = `[Preset] Add ${name} (${id}) CSV preset`;
  const issueBody = [
    `### Platform`,
    `${name} (\`${id}\`, kind: \`${kind}\`)`,
    ``,
    `### Privacy confirmation`,
    `- [x] 100% of real rows were discarded locally. Only header names and synthetic rows are included below.`,
    ``,
    `### Proposed \`presets/${id}.json\``,
    '```json',
    presetJson,
    '```',
    ``,
    `### Synthetic fixture \`samples/${sampleFileName}\` (first 10 lines)`,
    '```csv',
    syntheticCsv.split('\n').slice(0, 10).join('\n'),
    '```'
  ].join('\n');

  const params = new URLSearchParams({
    title: issueTitle,
    labels: 'preset,good first issue',
    body: issueBody
  });
  const issueUrl = `https://github.com/vanosddfdf/adleak/issues/new?${params.toString()}`;

  return {
    preset,
    presetJson,
    sampleFileName,
    syntheticCsv,
    verification,
    issueUrl
  };
}
