// A U+FFFD or a common UTF-8-as-Latin-1 sequence suggests already damaged text.
const mojibakePattern = /\uFFFD|[\u0080-\u009F]|(?:Ã[\u00A0-\u00BF]|Â[\u00A0-\u00BF]|â€[\s\S]|[ìëí][\u00A0-\u00BF]{2})/u;

export function decodeCsv(input) {
  let text;
  let name = 'unknown';
  let bom = false;
  const warnings = [];

  if (typeof input === 'string') {
    bom = input.startsWith('\uFEFF');
    text = bom ? input.slice(1) : input;
  } else {
    const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : input;
    if (!(bytes instanceof Uint8Array)) {
      throw new TypeError('Input must be CSV text, Uint8Array, or ArrayBuffer');
    }
    bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      name = 'utf-8';
    } catch {
      if (!bom) {
        try {
          text = new TextDecoder('euc-kr', { fatal: true }).decode(bytes);
          name = 'euc-kr';
          warnings.push('Decoded as EUC-KR / CP949 after strict UTF-8 decoding failed.');
        } catch {
          // Neither supported decoder could read all bytes. Keep visible replacement markers.
        }
      }
      if (text === undefined) {
        text = new TextDecoder('utf-8').decode(bytes);
        warnings.push('Invalid byte sequence. Export again from the original source.');
      }
    }
  }
  const mojibake = mojibakePattern.test(text);
  if (bom) warnings.push('Removed a leading BOM before reading the headers.');
  if (mojibake) warnings.push('Possible mojibake or replacement characters in decoded CSV text.');
  return { text, encoding: { name, bom, mojibake, warnings } };
}

export function parseCsv(input) {
  const { text, encoding } = decodeCsv(input);
  let headers;
  const rows = [];
  let record = [];
  let value = '';
  let quoted = false;
  let afterQuote = false;

  function endRecord() {
    record.push(value);
    if (!headers) {
      headers = record;
      if (headers.some(header => !header.trim())) throw new Error('CSV header is empty.');
      if (new Set(headers).size !== headers.length) throw new Error('Duplicate CSV header.');
    } else {
      if (record.length !== headers.length) {
        throw new Error(`CSV record ${rows.length + 2} has ${record.length} fields; expected ${headers.length}.`);
      }
      rows.push(Object.fromEntries(headers.map((header, index) => [header, record[index]])));
    }
    record = [];
    value = '';
    afterQuote = false;
  }

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') {
        value += char;
      } else if (text[index + 1] === '"') {
        value += '"';
        index++;
      } else {
        quoted = false;
        afterQuote = true;
      }
    } else if (char === ',') {
      record.push(value);
      value = '';
      afterQuote = false;
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++;
      endRecord();
    } else if (char === '"' && value === '' && !afterQuote) {
      quoted = true;
    } else if (afterQuote || char === '"') {
      throw new Error(`Unexpected character around a quote in CSV record ${rows.length + 2}.`);
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error('Unclosed quoted CSV field.');
  if (record.length || value || afterQuote) endRecord();
  if (!headers) throw new Error('CSV is empty.');
  return { headers, rows, encoding };
}

const numericId = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

// Model a last-write-wins index. Existing exact duplicates do not count as coercion loss.
export function simulateUnsafeNumberCoercion(rows, idColumn) {
  const safe = new Map();
  const unsafe = new Map();
  const groups = new Map();
  for (const [index, row] of rows.entries()) {
    if (!Object.hasOwn(row, idColumn) || typeof row[idColumn] !== 'string') {
      throw new Error(`Expected a string field named "${idColumn}".`);
    }
    const original = row[idColumn];
    const trimmed = original.trim();
    const key = numericId.test(trimmed) && Number.isFinite(Number(trimmed))
      ? String(Number(trimmed)) : original;
    safe.set(original, row);
    unsafe.set(key, { ...row, [idColumn]: key });
    if (!groups.has(key)) groups.set(key, { originals: new Set(), rowNumbers: [] });
    const group = groups.get(key);
    group.originals.add(original);
    group.rowNumbers.push(index + 2);
  }
  const collisions = [];
  for (const [key, group] of groups) {
    if (group.originals.size > 1) {
      collisions.push({ key, originals: [...group.originals], rowNumbers: group.rowNumbers });
    }
  }
  return {
    safeCount: safe.size, unsafeCount: unsafe.size, lostCount: safe.size - unsafe.size,
    collisions, safeRows: [...safe.values()], unsafeRows: [...unsafe.values()]
  };
}
