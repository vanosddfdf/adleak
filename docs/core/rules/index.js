import { simulateUnsafeNumberCoercion } from '../csv.js';

const dayMs = 86400000;
const isoDate = time => new Date(time).toISOString().slice(0, 10);
const ratio = (amount, denominator) => denominator ? amount / denominator : null;

function add(total, row) {
  for (const key of ['spend', 'revenue', 'purchases']) {
    total[key] += row[key];
    if (!Number.isSafeInteger(total[key])) throw new Error('Metric total exceeds the safe integer range.');
  }
}

function metrics(total, unit) {
  const spend = total.spend / unit;
  const revenue = total.revenue / unit;
  return { spend, revenue, purchases: total.purchases,
    roas: ratio(revenue * 100, spend), cpa: ratio(spend, total.purchases) };
}

function summarize(rows, end, unit) {
  const start = end - 6 * dayMs;
  const dates = new Set();
  const groups = new Map();
  const total = { spend: 0, purchases: 0, revenue: 0 };
  let rowCount = 0;
  for (const row of rows) {
    if (row.time < start || row.time > end) continue;
    rowCount++;
    dates.add(row.time);
    if (!groups.has(row.id)) groups.set(row.id, { name: row.name, spend: 0, revenue: 0, purchases: 0 });
    add(groups.get(row.id), row);
    add(total, row);
  }
  const campaigns = [];
  let leakUnits = 0;
  let leakCount = 0;
  for (const group of groups.values()) {
    const leak = group.spend > 0 && group.purchases === 0;
    if (leak) {
      leakUnits += group.spend;
      leakCount++;
    }
    campaigns.push({ name: group.name, ...metrics(group, unit), leak });
  }
  campaigns.sort((a, b) => b.spend - a.spend);
  return {
    campaigns,
    period: { start: isoDate(start), end: isoDate(end), ...metrics(total, unit),
      leakSpend: leakUnits / unit, leakShare: ratio(leakUnits * 100, total.spend), leakCount,
      daysObserved: dates.size, rowCount }
  };
}

export function compareWeeks(rows, unit) {
  const latest = rows.reduce((max, row) => Math.max(max, row.time), -Infinity);
  const { period: current, campaigns } = summarize(rows, latest, unit);
  const { period: previous } = summarize(rows, latest - 7 * dayMs, unit);
  const complete = current.daysObserved === 7 && previous.daysObserved === 7;
  const change = {};
  for (const key of ['spend', 'revenue', 'purchases', 'roas', 'cpa', 'leakSpend']) {
    const before = previous[key];
    const after = current[key];
    change[key] = complete && before !== null && before !== 0 && after !== null
      ? (after - before) / Math.abs(before) * 100 : null;
  }
  const warnings = [];
  if (!complete) warnings.push('Incomplete date coverage. Week-over-week changes require seven observed days in each window.');
  if (change.cpa !== null && change.cpa >= 20) warnings.push('CPA increased by at least 20% week over week.');
  if (change.roas !== null && change.roas <= -20) warnings.push('ROAS fell by at least 20% week over week.');
  if (complete && previous.purchases > 0 && current.purchases === 0 && current.spend > 0) {
    warnings.push('Purchases fell to zero while spend continued. Current CPA is undefined.');
  }
  return { current, previous, change, campaigns, warnings, findings: {
    'zero-purchase-spend': { amount: current.leakSpend, count: current.leakCount, share: current.leakShare,
      topCampaign: campaigns.find(campaign => campaign.leak) ?? null },
    'wow-performance-drop': { warnings }
  } };
}

export function inspectIdentifiers(rows, names) {
  const collisions = [];
  const scientificIds = [];
  const columns = names.map(name => {
    const simulation = simulateUnsafeNumberCoercion(rows, name);
    let leadingZeros = 0;
    let scientific = 0;
    for (const [index, row] of rows.entries()) {
      const value = row[name].trim();
      if (/^0\d/.test(value)) leadingZeros++;
      if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)e[+-]?\d+$/i.test(value)) {
        scientific++;
        scientificIds.push({ column: name, row: index + 2, value: row[name] });
      }
    }
    for (const hit of simulation.collisions) collisions.push({ column: name, ...hit });
    return { name, leadingZeros, scientific, simulation };
  });
  return { columns, findings: { 'leading-zero-collision': collisions, 'scientific-notation-id': scientificIds } };
}
