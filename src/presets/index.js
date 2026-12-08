import registry from './registry.js';
import { adFields, normalizeHeader, validatePreset } from './validate.js';
export { validatePreset };

function freeze(value) {
  if (value === null || typeof value !== 'object') return value;
  for (const item of Object.values(value)) freeze(item);
  return Object.freeze(value);
}
freeze(registry);

export function listPresets() {
  return [...registry];
}

export function getPreset(id) {
  const preset = registry.find(item => item.id === id);
  if (!preset) throw new Error(`Unknown preset "${id}".`);
  return preset;
}

export function mapColumns(preset, headers) {
  const lookup = new Map();
  for (const header of headers) {
    const canonical = normalizeHeader(header);
    if (lookup.has(canonical)) throw new Error(`Ambiguous CSV headers: "${lookup.get(canonical)}" and "${header}".`);
    lookup.set(canonical, header);
  }
  const mapping = {};
  for (const [field, aliases] of Object.entries(preset.columns)) {
    const matches = aliases.map(alias => lookup.get(normalizeHeader(alias))).filter(header => header !== undefined);
    if (matches.length) mapping[field] = matches;
  }
  return mapping;
}

// Require a usable mapping, then rank by the number of recognized semantic fields.
export function detectPreset(headers) {
  let score = 0;
  let candidate = null;
  for (const preset of registry) {
    const matches = mapColumns(preset, headers);
    if (preset.kind === 'ad' && adFields.some(field => !matches[field])) continue;
    const count = Object.keys(matches).length;
    if (count > score) {
      candidate = preset;
      score = count;
    } else if (count === score) {
      candidate = null;
    }
  }
  return candidate;
}
