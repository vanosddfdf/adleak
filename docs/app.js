import {
  auditAdCsv, auditSkuCsv, formatKakao, formatSlack, formatMarkdown,
  inspectHeadersForWizard, buildPresetBundle
} from './core/index.js';

const words = {
  ko: {
    skip: '본문으로 이동', language: '언어', tools: '분석 도구', adTab: '광고비 분석', skuTab: 'CSV 손상 실험실',
    adTitle: '광고비 누수 분석', skuTitle: 'CSV 손상 실험실',
    adIntro: '구매 0건 캠페인을 찾고, 최근 두 주의 광고 성과를 비교하세요.',
    skuIntro: '같은 파일을 숫자와 문자열로 읽었을 때, 어떤 상품이 사라지는지 비교하세요.',
    sample: '샘플 데이터', adSample: '광고 플랫폼 샘플', dropHint: 'CSV 파일을 여기에 놓거나', choose: '파일 열기',
    kpi: '주간 성과 비교', campaigns: '캠페인별 성과', report: '보고서 복사', copy: '복사', reportFormat: '보고서 형식',
    import: '가져오기 시뮬레이션', importHelp: '같은 키는 마지막 행으로 덮어쓰는 상품 목록을 재현합니다.',
    importMode: '가져오기 모드', unsafe: 'Excel · 숫자 자동변환', safe: 'adleak · 문자열 보존', idColumn: '식별자 열',
    inspection: '식별자 진단', footer: '오픈소스 커머스 CSV 도구', loading: '파일 읽는 중…', problem: 'CSV 읽기 실패',
    sampleSource: '가상 샘플', ownSource: '로컬 파일', rows: '행', insight: '최근 7일 누수 인사이트', allocated: '전체 광고비 중 누수 비중',
    leaking: '구매 0건 지출', rest: '그 외 지출', spend: '광고비', revenue: '매출', purchases: '구매수', leakSpend: '누수 광고비',
    prev: '직전 7일', name: '캠페인', status: '상태', leak: '구매 0건', ok: '구매 발생', idle: '지출 없음', count: '개 캠페인',
    zeros: '앞자리 0', sci: '지수표기', lost: '충돌로 소실', col: '식별자 열', copied: '보고서를 복사했습니다.', copyHelp: '아래 보고서를 선택했습니다. 복사 단축키를 사용하세요.',
    before: '입력 행', after: '보존된 고유 키', lostKeys: '개 고유 키 소실', exact: '모든 문자열 키 보존', previousPage: '이전', nextPage: '다음',
    clean: '숫자 변환 후 충돌한 키가 없습니다.', key: '변환된 키', original: '원본 키', noCols: '지원하는 식별자 열이 없습니다.',
    readAs: '디코딩', partial: '데이터가 있는 날짜', moneyNoSpend: '집행액 없음', kakao: '카카오톡', custom: '내 CSV 파일',
    unsafeClean: '충돌 없음', danger: '손상 가능성', riskHelp: '원본 파일과 대조하세요.', confirmed: '기록된 구매 기준',
    wizTab: '프리셋 제보 · 생성기', wizTitle: '새 플랫폼 프리셋 제보 · 생성기',
    wizIntro: '내 광고·쇼핑몰 CSV를 넣으면 실제 숫자·주문 행은 100% 즉시 폐기하고, 열 이름만으로 기여용 프리셋과 가상 샘플을 자동 생성합니다.',
    wizTry: '빠른 체험', wizId: '프리셋 ID (영문 소문자)', wizName: '플랫폼 표시 이름', wizKind: 'CSV 유형', wizCurrency: '통화 (Currency)',
    wizOut: '생성된 프리셋 & 가상 샘플 (개인정보 0%)', wizSubmit: 'GitHub 이슈로 1클릭 제보'
  },
  en: {
    skip: 'Skip to content', language: 'Language', tools: 'Audit tools', adTab: 'Ad spend audit', skuTab: 'CSV corruption lab',
    adTitle: 'Ad spend leakage audit', skuTitle: 'Silent CSV corruption lab',
    adIntro: 'Find campaigns with zero purchases and compare two weeks of ad performance.',
    skuIntro: 'Import the same identifiers as numbers or strings and see which products survive.',
    sample: 'Sample data', adSample: 'Platform samples', dropHint: 'Drop a CSV here or', choose: 'Open file',
    kpi: 'Week over week', campaigns: 'Campaign breakdown', report: 'Copy report', copy: 'Copy', reportFormat: 'Report format',
    import: 'Import simulation', importHelp: 'Recreate a product lookup where the last row for each key wins.',
    importMode: 'Import mode', unsafe: 'Excel · numeric coercion', safe: 'adleak · preserve strings', idColumn: 'Identifier column',
    inspection: 'Identifier diagnostics', footer: 'Open-source commerce CSV tools', loading: 'Reading file…', problem: 'Could not read CSV',
    sampleSource: 'Synthetic sample', ownSource: 'Local file', rows: 'rows', insight: 'Leakage insight · last 7 days', allocated: 'Share of total spend',
    leaking: 'Zero-purchase spend', rest: 'Other spend', spend: 'Ad spend', revenue: 'Revenue', purchases: 'Purchases', leakSpend: 'Leakage',
    prev: 'Prior 7 days', name: 'Campaign', status: 'Status', leak: 'Zero purchases', ok: 'Purchased', idle: 'No spend', count: ' campaigns',
    zeros: 'Leading zeros', sci: 'Scientific notation', lost: 'Keys lost', col: 'Identifier column', copied: 'Report copied.', copyHelp: 'Report selected. Use your copy shortcut.',
    before: 'Input rows', after: 'Unique keys retained', lostKeys: ' unique keys lost', exact: 'All string keys retained', previousPage: 'Previous', nextPage: 'Next',
    clean: 'No identifiers collide after numeric coercion.', key: 'Coerced key', original: 'Original keys', noCols: 'No supported identifier columns.',
    readAs: 'Decoded as', partial: 'Dates with data', moneyNoSpend: 'No spend', kakao: 'KakaoTalk', custom: 'My CSV file',
    unsafeClean: 'No collisions', danger: 'Possible corruption', riskHelp: 'Compare against your original export.', confirmed: 'Based on reported purchases',
    wizTab: 'Preset wizard', wizTitle: 'Zero-PII platform preset wizard',
    wizIntro: 'Drop any ad or marketplace CSV. Real rows are immediately discarded locally; only headers are kept to generate a preset JSON and synthetic sample.',
    wizTry: 'Quick demo', wizId: 'Preset ID (kebab-case)', wizName: 'Platform display name', wizKind: 'CSV kind', wizCurrency: 'Currency',
    wizOut: 'Generated preset & synthetic sample (0% real data)', wizSubmit: 'Open pre-filled GitHub issue'
  }
};
const adSamples = Object.fromEntries(['meta-kr', 'meta-en', 'naver-sa'].map(key => [key, key + '-14d.csv']));
const skuSamples = [
  ['01-leading-zero-collision.csv', 'SKU 앞자리 0 충돌', 'Leading-zero SKU collision'],
  ['02-scientific-notation.csv', '지수표기 식별자', 'Scientific notation'],
  ['03-utf8-bom-korean.csv', 'UTF-8 BOM 한글 헤더', 'UTF-8 BOM / Korean headers'],
  ['04-euckr-encoded.csv', 'EUC-KR 한글 인코딩', 'EUC-KR encoding'],
  ['05-quoted-commas-multiline.csv', '따옴표 · 쉼표 · 줄바꿈', 'Quoted commas and newlines'],
  ['06-phone-tracking-leading-zeros.csv', '전화번호 · 운송장 앞자리 0', 'Phone and tracking IDs']
];
const formats = { kakao: formatKakao, slack: formatSlack, markdown: formatMarkdown };
const state = {
  lang: 'ko', tab: 'ad', format: 'kakao', mode: 'unsafe', column: '', page: 0,
  ad: { sample: 'meta-kr', ticket: 0 }, sku: { sample: skuSamples[0][0], ticket: 0 }
};
const $ = id => document.getElementById(id);
const all = selector => Array.from(document.querySelectorAll(selector));
const t = key => words[state.lang][key];
const ko = () => state.lang === 'ko';
const el = (tag, content, css) => {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (css) node.className = css;
  return node;
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}
function num(value, digits = 2) {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString(ko() ? 'ko-KR' : 'en-US', { maximumFractionDigits: digits });
}
function money(value) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(ko() ? 'ko-KR' : 'en-US', { style: 'currency', currency: state.ad.report.currency }).format(value);
}
function percent(value) { return Number.isFinite(value) ? num(value) + '%' : '—'; }
function metric(key, value) {
  if (key === 'roas') return percent(value);
  if (key === 'purchases') return num(value);
  return money(value);
}
function option(value, label) {
  const item = el('option', label);
  item.value = value;
  return item;
}
function renderSource(type) {
  const data = state[type];
  const box = $(type + '-source');
  if (data.busy) box.textContent = t('loading');
  else if (data.report) box.replaceChildren(icon('file'), document.createTextNode((data.sample ? t('sampleSource') : t('ownSource')) + ' · ' + data.name));
  else box.textContent = '';
  const error = $(type + '-error');
  error.hidden = !data.error;
  if (data.error) error.textContent = t('problem') + ' · ' + data.error;
}
function syncControls() {
  for (const button of all('[data-ad-sample]')) button.setAttribute('aria-pressed', String(button.dataset.adSample === state.ad.sample));
  const select = $('sku-sample');
  select.replaceChildren(...skuSamples.map(([file, kr, en]) => option(file, ko() ? kr : en)));
  if (!state.sku.sample) select.prepend(option('', t('custom')));
  select.value = state.sku.sample || '';
  for (const lang of ['ko', 'en']) $('lang-' + lang).setAttribute('aria-pressed', String(state.lang === lang));
}
function translate() {
  document.documentElement.lang = state.lang;
  document.title = 'adleak — ' + t(state.tab + 'Title');
  for (const node of all('[data-t]')) node.textContent = t(node.dataset.t);
  for (const node of all('[data-label]')) node.setAttribute('aria-label', t(node.dataset.label));
  document.querySelector('[data-format="kakao"]').textContent = t('kakao');
  syncControls();
  renderSource('ad');
  renderSource('sku');
  if (state.ad.report) renderAd();
  if (state.sku.report) renderSku();
  if (wizState.info) renderWizard();
}
function switchTool(type) {
  state.tab = type;
  for (const name of ['ad', 'sku', 'wiz']) {
    const showing = name === type;
    $('pane-' + name).hidden = !showing;
    const tab = $('tab-' + name);
    tab.tabIndex = showing ? 0 : -1;
    tab.setAttribute('aria-selected', String(showing));
  }
  document.title = 'adleak — ' + t(type + 'Title');
  if (type === 'wiz') {
    if (!wizState.info) loadWizardDemo('coupang');
    return;
  }
  if (!state[type].report && !state[type].busy) load(type, state[type].sample);
}
async function load(type, sample, file) {
  const data = state[type];
  const ticket = ++data.ticket;
  data.error = '';
  data.busy = true;
  data.requested = sample;
  renderSource(type);
  try {
    let bytes, name;
    if (file) {
      name = file.name;
      bytes = await file.arrayBuffer();
    } else {
      name = type === 'ad' ? adSamples[sample] : sample;
      const path = type === 'ad' ? name : 'sku-edge-cases/' + name;
      const response = await fetch(new URL('./samples/' + path, import.meta.url));
      if (!response.ok) throw new Error(name + ' · HTTP ' + response.status);
      bytes = await response.arrayBuffer();
    }
    if (ticket !== data.ticket) return;
    const input = new Uint8Array(bytes);
    const report = type === 'ad' ? auditAdCsv(input, { preset: sample || 'auto' }) : auditSkuCsv(input);
    Object.assign(data, { name, report, sample, busy: false });
    if (type === 'sku') { state.column = ''; state.page = 0; }
    $(type + '-results').hidden = false;
    if (type === 'ad') renderAd(); else renderSku();
  } catch (error) {
    if (ticket !== data.ticket) return;
    data.error = error.message;
  } finally {
    if (ticket === data.ticket) {
      data.busy = false;
      syncControls();
      renderSource(type);
    }
  }
}
const koAlertText = {
  'Incomplete date coverage. Week-over-week changes require seven observed days in each window.':
    '날짜 커버리지가 부족합니다. 전주 대비 비교에는 각 7일치 데이터가 필요합니다.',
  'CPA increased by at least 20% week over week.':
    'CPA가 전주 대비 20% 이상 상승했습니다.',
  'ROAS fell by at least 20% week over week.':
    'ROAS가 전주 대비 20% 이상 하락했습니다.',
  'Purchases fell to zero while spend continued. Current CPA is undefined.':
    '광고비가 집행됐지만 구매수가 0건으로 떨어져 이번 주 CPA를 계산할 수 없습니다.',
  'Decoded as EUC-KR / CP949 after strict UTF-8 decoding failed.':
    'UTF-8 디코딩에 실패해 EUC-KR / CP949 인코딩으로 자동 복구했습니다.',
  'Removed a leading BOM before reading the headers.':
    '헤더 앞의 UTF-8 BOM을 제거하고 정상 파싱했습니다.',
  'Possible mojibake or replacement characters in decoded CSV text.':
    'CSV 텍스트에 깨진 문자(mojibake)가 포함되어 있을 수 있습니다.'
};
function warn(container, messages) {
  container.hidden = !messages.length;
  container.replaceChildren(...messages.map(msg => el('p', (ko() && koAlertText[msg]) || msg, 'alert')));
}
function buildTable(headers) {
  const table = el('table');
  const thead = table.createTHead();
  const headRow = thead.insertRow();
  for (const heading of headers) {
    const th = el('th', heading.label, heading.css);
    th.scope = 'col';
    headRow.append(th);
  }
  return { table, body: table.createTBody() };
}
function cell(row, value, css) {
  const td = row.insertCell();
  if (value instanceof Node) td.append(value); else td.textContent = value;
  if (css) td.className = css;
}
function renderInsight(current) {
  const panel = $('ad-insight');
  panel.dataset.clear = String(current.leakCount === 0);
  const title = el('div', undefined, 'eyebrow');
  title.append(icon('radar'), document.createTextNode(t('insight')));
  const summary = el('div');
  const headline = el('h2');
  const amount = el('strong', money(current.leakSpend));
  if (ko()) headline.append(amount, document.createTextNode('의 구매 0건 지출'));
  else headline.append(amount, document.createTextNode(' in zero-purchase spend'));
  const detail = ko()
    ? '이번 주 전체 ROAS는 ' + percent(current.roas) + '이며, 지출 후 구매가 없었던 캠페인은 ' + current.leakCount + '개입니다.'
    : 'Overall ROAS was ' + percent(current.roas) + '. ' + current.leakCount + (current.leakCount === 1 ? ' campaign spent' : ' campaigns spent') + ' money without a purchase.';
  summary.append(title, headline, el('p', detail));
  const allocation = el('figure', undefined, 'allocation');
  const caption = el('figcaption', undefined, 'chart-head');
  caption.append(el('span', t('allocated')), el('strong', percent(current.leakShare)));
  const grid = el('div', undefined, 'dot-grid');
  grid.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 100; i++) {
    const block = el('i');
    const fill = Math.max(0, Math.min(1, (current.leakShare || 0) - i));
    if (fill) {
      const bar = el('b');
      bar.style.width = fill * 100 + '%';
      block.append(bar);
    }
    grid.append(block);
  }
  const legend = el('div', undefined, 'legend');
  legend.append(el('span', t('leaking')), el('span', t('rest')));
  allocation.append(caption, grid, legend);
  panel.replaceChildren(summary, allocation);
}
function renderReport() {
  const text = formats[state.format](state.ad.report, { locale: state.lang });
  $('report-text').textContent = text;
  for (const button of all('[data-format]')) button.setAttribute('aria-pressed', String(button.dataset.format === state.format));
}
function renderAd() {
  const { current, previous, change, campaigns, warnings } = state.ad.report;
  $('ad-period').hidden = false;
  $('ad-period').replaceChildren(icon('calendar'), document.createTextNode(current.start + ' — ' + current.end));
  $('compare-dates').textContent = t('prev') + ' · ' + previous.start + ' — ' + previous.end;
  renderInsight(current);
  const cards = ['spend', 'revenue', 'roas', 'purchases', 'leakSpend'].map(key => {
    const card = el('article', undefined, 'kpi' + (key === 'leakSpend' ? ' leak' : ''));
    const delta = change[key];
    const signed = Number.isFinite(delta) && delta > 0 ? '+' + percent(delta) : percent(delta);
    let sentiment = '';
    if (delta && key !== 'spend') sentiment = (key === 'leakSpend' ? delta < 0 : delta > 0) ? ' good' : ' bad';
    card.append(el('h3', key === 'roas' ? 'ROAS' : t(key)), el('p', metric(key, current[key]), 'value'), el('span', signed, 'delta' + sentiment), el('p', t('prev') + ' · ' + metric(key, previous[key]), 'prior'));
    return card;
  });
  $('kpis').replaceChildren(...cards);
  warn($('ad-alerts'), warnings);
  const { table, body } = buildTable([t('name'), t('status'), t('spend'), t('revenue'), t('purchases'), 'ROAS', 'CPA'].map((label, i) => ({ label, css: i > 1 ? 'numeric' : '' })));
  for (const c of campaigns) {
    const row = body.insertRow();
    if (c.leak) row.className = 'leaking';
    cell(row, c.name, 'name-cell');
    const status = c.leak ? 'leak' : c.purchases > 0 ? 'ok' : 'idle';
    cell(row, el('span', t(status), 'chip ' + (status === 'idle' ? 'neutral' : status)));
    for (const key of ['spend', 'revenue', 'purchases', 'roas', 'cpa']) cell(row, metric(key, c[key]), 'numeric');
  }
  $('campaign-count').textContent = campaigns.length + t('count');
  $('campaigns').replaceChildren(table);
  renderReport();
}

const pageSize = 20;

function renderSku() {
  const report = state.sku.report;
  const columns = report.columns || [];
  const select = $('id-column');
  if (!columns.length) {
    select.replaceChildren();
    $('simulation').replaceChildren(el('p', t('noCols'), 'sim-summary'));
    $('sku-inspection').replaceChildren();
    $('encoding-label').textContent = t('readAs') + ' · ' + report.encoding.name;
    warn($('sku-alerts'), report.warnings || []);
    return;
  }
  if (!columns.some(col => col.name === state.column)) state.column = columns[0].name;
  select.replaceChildren(...columns.map(col => option(col.name, col.name)));
  select.value = state.column;

  for (const mode of ['unsafe', 'safe']) {
    $('mode-' + mode).setAttribute('aria-pressed', String(state.mode === mode));
  }

  const active = columns.find(col => col.name === state.column);
  const sim = active.simulation;
  const isSafe = state.mode === 'safe';
  const rows = isSafe ? sim.safeRows : sim.unsafeRows;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  state.page = Math.max(0, Math.min(state.page, totalPages - 1));
  const slice = rows.slice(state.page * pageSize, (state.page + 1) * pageSize);

  const summary = el('div', undefined, 'sim-summary' + (isSafe || sim.lostCount === 0 ? ' safe' : ''));
  let headline;
  let detail;
  if (isSafe) {
    headline = t('exact') + ' (' + num(sim.safeCount) + '/' + num(report.rows.length) + ')';
    detail = sim.lostCount > 0
      ? (ko()
        ? active.name + ' 열의 문자열 원본을 유지해 ' + sim.lostCount + '개 충돌 소실을 막았습니다.'
        : 'Preserved original strings in ' + active.name + ', preventing ' + sim.lostCount + ' key collision(s).')
      : t('clean');
  } else if (sim.lostCount > 0) {
    headline = num(sim.lostCount) + t('lostKeys') + ' (' + num(sim.safeCount) + ' → ' + num(sim.unsafeCount) + ')';
    const hitText = sim.collisions
      .map(hit => hit.originals.join(' / ') + ' → ' + hit.key)
      .join(' · ');
    detail = (ko() ? '충돌 상세: ' : 'Collisions: ') + hitText;
  } else {
    headline = t('unsafeClean') + ' (' + num(sim.unsafeCount) + '/' + num(report.rows.length) + ')';
    detail = active.scientific > 0
      ? (ko()
        ? '충돌은 없지만 지수표기(' + active.scientific + '건)가 이미 손상됐을 수 있습니다. ' + t('riskHelp')
        : 'No collisions, but ' + active.scientific + ' scientific-notation value(s) detected. ' + t('riskHelp'))
      : t('clean');
  }
  summary.append(el('strong', headline, 'sim-stat'), el('p', detail));

  const tableWrap = el('div', undefined, 'sim-table');
  const { table, body } = buildTable(report.headers.map(h => ({ label: h, css: '' })));
  const collidedKeys = new Set(sim.collisions.map(c => c.key));
  for (const row of slice) {
    const tr = body.insertRow();
    if (!isSafe && collidedKeys.has(row[state.column])) tr.className = 'leaking';
    for (const h of report.headers) {
      cell(tr, row[h], h === state.column ? 'key' : '');
    }
  }
  tableWrap.append(table);

  const nodes = [summary, tableWrap];
  if (totalPages > 1) {
    const pager = el('div', undefined, 'pager');
    const prev = el('button', t('previousPage'));
    prev.disabled = state.page === 0;
    prev.addEventListener('click', () => { state.page--; renderSku(); });
    const next = el('button', t('nextPage'));
    next.disabled = state.page >= totalPages - 1;
    next.addEventListener('click', () => { state.page++; renderSku(); });
    pager.append(prev, el('span', (state.page + 1) + ' / ' + totalPages), next);
    nodes.push(pager);
  }
  $('simulation').replaceChildren(...nodes);

  $('encoding-label').textContent = t('readAs') + ' · ' + report.encoding.name.toUpperCase() + (report.encoding.bom ? ' (BOM)' : '') + ' · ' + num(report.rows.length) + ' ' + t('rows');
  const diag = buildTable([
    { label: t('col'), css: '' },
    { label: t('zeros'), css: 'numeric' },
    { label: t('sci'), css: 'numeric' },
    { label: t('lost'), css: 'numeric' },
    { label: t('status'), css: '' }
  ]);
  for (const col of columns) {
    const tr = diag.body.insertRow();
    const risky = col.simulation.lostCount > 0 || col.scientific > 0;
    if (risky) tr.className = 'leaking';
    cell(tr, col.name, 'name-cell');
    cell(tr, num(col.leadingZeros), 'numeric');
    cell(tr, num(col.scientific), 'numeric');
    cell(tr, num(col.simulation.lostCount), 'numeric');
    cell(tr, el('span', risky ? t('danger') : t('unsafeClean'), 'chip ' + (risky ? 'leak' : 'ok')));
  }
  $('sku-inspection').replaceChildren(diag.table);
  warn($('sku-alerts'), report.warnings || []);
}

let toastTimer;
function showToast(message) {
  const box = $('toast');
  box.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.textContent = ''; }, 2600);
}

async function copyReport() {
  const pre = $('report-text');
  const text = pre.textContent;
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t('copied'));
      return;
    }
  } catch {
    // Fallback to text selection below.
  }
  const range = document.createRange();
  range.selectNodeContents(pre);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  showToast(t('copyHelp'));
}

function wireDrop(type) {
  const zone = $(type + '-drop');
  const input = $(type + '-file');
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) load(type, '', file);
    input.value = '';
  });
  for (const evt of ['dragenter', 'dragover']) {
    zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('dragging'); });
  }
  for (const evt of ['dragleave', 'drop']) {
    zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('dragging'); });
  }
  zone.addEventListener('drop', e => {
    const file = e.dataTransfer?.files?.[0];
    if (file) load(type, '', file);
  });
}

const wizDemos = {
  coupang: {
    fileName: 'coupang-ads-export.csv',
    id: 'coupang-ads-kr',
    name: '쿠팡 광고 리포트 (KR)',
    csv: '날짜,캠페인명,광고비,총 주문수,총 전환매출액\n2026-11-15,로켓그로스 주방,52000,6,184000\n2026-11-15,신규 키워드 테스트,19000,0,0'
  },
  smartstore: {
    fileName: 'smartstore-orders.csv',
    id: 'smartstore-kr',
    name: '네이버 스마트스토어 주문 (KR)',
    csv: '상품주문번호,판매자 상품코드,송장번호,수취인연락처,상품명\n202611150001,000123,058123456789,01098765432,도자기 머그\n202611150002,123,58123456789,01011112222,유리컵'
  }
};

const wizState = {
  info: null,
  fileName: '',
  id: 'coupang-ads-kr',
  name: '쿠팡 광고 리포트 (KR)',
  kind: 'ad',
  currency: 'KRW',
  mapping: {},
  previewTab: 'json',
  bundle: null
};

const wizFieldLabels = {
  ad: [
    ['date', '날짜 열 (Date)', 'Date column'],
    ['campaign', '캠페인 열 (Campaign)', 'Campaign column'],
    ['spend', '광고비 열 (Spend)', 'Spend column'],
    ['purchases', '구매수 열 (Purchases)', 'Purchases column'],
    ['revenue', '구매 매출 열 (Revenue)', 'Purchase revenue column']
  ],
  sku: [
    ['sku', '상품코드 / SKU', 'SKU / Product code'],
    ['orderId', '주문번호 (선택)', 'Order ID (optional)'],
    ['tracking', '운송장번호 (선택)', 'Tracking No. (optional)'],
    ['phone', '전화번호 (선택)', 'Phone (optional)'],
    ['barcode', '바코드 (선택)', 'Barcode (optional)']
  ]
};

function ingestWizardInput(input, fileName, presetId, presetName) {
  const errBox = $('wiz-error');
  errBox.hidden = true;
  try {
    const info = inspectHeadersForWizard(input);
    wizState.info = info;
    wizState.fileName = fileName;
    wizState.kind = info.suggestedKind;
    wizState.currency = info.suggestedCurrency;
    wizState.id = presetId || fileName.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'custom-platform';
    wizState.name = presetName || wizState.id;
    wizState.mapping = { ...(wizState.kind === 'ad' ? info.adMapping : info.skuMapping) };
    $('wiz-id').value = wizState.id;
    $('wiz-name').value = wizState.name;
    $('wiz-kind').value = wizState.kind;
    $('wiz-currency').value = wizState.currency;
    $('wiz-results').hidden = false;
    $('wiz-source').replaceChildren(icon('file'), document.createTextNode(fileName + ' · ' + info.headers.length + (ko() ? '개 헤더 추출' : ' headers extracted')));
    renderWizard();
  } catch (err) {
    errBox.hidden = false;
    errBox.textContent = t('problem') + ' · ' + err.message;
  }
}

function loadWizardDemo(key) {
  const demo = wizDemos[key];
  ingestWizardInput(demo.csv, demo.fileName, demo.id, demo.name);
}

function renderWizard() {
  const info = wizState.info;
  if (!info) return;
  $('wiz-currency-wrap').hidden = wizState.kind !== 'ad';

  const banner = $('wiz-privacy-banner');
  const titleText = ko()
    ? `실제 데이터 ${num(info.rowCountDiscarded)}행 즉시 폐기 완료 (개인정보·매출 숫자 0% 포함)`
    : `Discarded ${num(info.rowCountDiscarded)} real row(s) locally (0% real spend or customer data retained)`;
  const subText = ko()
    ? `추출된 열 이름 ${info.headers.length}개만 사용해 프리셋 JSON과 100% 가상 샘플 CSV를 생성합니다.`
    : `Only the ${info.headers.length} column header names are used to build the preset JSON and synthetic fixture.`;
  banner.replaceChildren(el('strong', titleText, 'sim-stat'), el('p', subText));

  const mapBox = $('wiz-mappings');
  const fields = wizFieldLabels[wizState.kind];
  const selects = fields.map(([field, krLabel, enLabel]) => {
    const wrap = el('label');
    wrap.append(el('span', ko() ? krLabel : enLabel));
    const sel = el('select');
    sel.name = 'map-' + field;
    sel.append(option('', ko() ? '— 선택 안 함 —' : '— None —'));
    for (const h of info.headers) sel.append(option(h, h));
    sel.value = wizState.mapping[field] || '';
    sel.addEventListener('change', () => {
      wizState.mapping[field] = sel.value;
      updateWizardOutput();
    });
    wrap.append(sel);
    return wrap;
  });
  mapBox.replaceChildren(...selects);
  updateWizardOutput();
}

function updateWizardOutput() {
  const errBox = $('wiz-error');
  try {
    const bundle = buildPresetBundle({
      id: $('wiz-id').value || 'custom-platform',
      name: $('wiz-name').value || 'Custom Platform',
      kind: wizState.kind,
      locale: wizState.info.suggestedLocale,
      currency: $('wiz-currency').value,
      dateFormat: wizState.info.suggestedDateFormat,
      mapping: wizState.mapping
    });
    wizState.bundle = bundle;
    errBox.hidden = true;
    $('wiz-preview').textContent = wizState.previewTab === 'json' ? bundle.presetJson : bundle.syntheticCsv;
    $('wiz-issue-link').href = bundle.issueUrl;
    for (const btn of all('[data-wiz-tab]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.wizTab === wizState.previewTab));
    }
  } catch (err) {
    wizState.bundle = null;
    $('wiz-preview').textContent = (ko() ? '열 매핑을 완성해 주세요: ' : 'Complete column mapping: ') + err.message;
  }
}

$('tab-ad').addEventListener('click', () => switchTool('ad'));
$('tab-sku').addEventListener('click', () => switchTool('sku'));
$('tab-wiz').addEventListener('click', () => switchTool('wiz'));
$('wiz-demo-coupang').addEventListener('click', () => loadWizardDemo('coupang'));
$('wiz-demo-smartstore').addEventListener('click', () => loadWizardDemo('smartstore'));
$('wiz-id').addEventListener('input', updateWizardOutput);
$('wiz-name').addEventListener('input', updateWizardOutput);
$('wiz-currency').addEventListener('change', updateWizardOutput);
$('wiz-kind').addEventListener('change', e => {
  wizState.kind = e.target.value;
  wizState.mapping = { ...(wizState.kind === 'ad' ? wizState.info.adMapping : wizState.info.skuMapping) };
  renderWizard();
});
for (const btn of all('[data-wiz-tab]')) {
  btn.addEventListener('click', () => {
    wizState.previewTab = btn.dataset.wizTab;
    updateWizardOutput();
  });
}
$('wiz-copy').addEventListener('click', async () => {
  const text = $('wiz-preview').textContent;
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t('copied'));
      return;
    }
  } catch { /* fallback */ }
  showToast(t('copyHelp'));
});
{
  const zone = $('wiz-drop');
  const input = $('wiz-file');
  const handleFile = async file => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    ingestWizardInput(bytes, file.name);
  };
  input.addEventListener('change', () => {
    if (input.files?.[0]) handleFile(input.files[0]);
    input.value = '';
  });
  for (const evt of ['dragenter', 'dragover']) zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.add('dragging'); });
  for (const evt of ['dragleave', 'drop']) zone.addEventListener(evt, e => { e.preventDefault(); zone.classList.remove('dragging'); });
  zone.addEventListener('drop', e => { if (e.dataTransfer?.files?.[0]) handleFile(e.dataTransfer.files[0]); });
}
for (const lang of ['ko', 'en']) {
  $('lang-' + lang).addEventListener('click', () => {
    if (state.lang === lang) return;
    state.lang = lang;
    translate();
  });
}
for (const button of all('[data-ad-sample]')) {
  button.addEventListener('click', () => load('ad', button.dataset.adSample));
}
for (const button of all('[data-format]')) {
  button.addEventListener('click', () => {
    state.format = button.dataset.format;
    if (state.ad.report) renderReport();
  });
}
$('copy-report').addEventListener('click', copyReport);
$('sku-sample').addEventListener('change', e => {
  if (e.target.value) load('sku', e.target.value);
});
$('id-column').addEventListener('change', e => {
  state.column = e.target.value;
  state.page = 0;
  if (state.sku.report) renderSku();
});
$('mode-unsafe').addEventListener('click', () => {
  state.mode = 'unsafe';
  if (state.sku.report) renderSku();
});
$('mode-safe').addEventListener('click', () => {
  state.mode = 'safe';
  if (state.sku.report) renderSku();
});

wireDrop('ad');
wireDrop('sku');
translate();
load('ad', 'meta-kr');

