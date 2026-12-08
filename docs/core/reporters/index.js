const labels = {
  ko: {
    title: '광고비 누수 보고서', sku: '커머스 CSV 진단', spend: '광고비', revenue: '구매 매출',
    purchases: '구매수', leakSpend: '구매 0건 광고비', top: '최다 누수 캠페인',
    previous: '직전 7일', current: '최근 7일', change: '전주 대비', metric: '지표',
    columns: '식별자 열', rows: '데이터 행', zeros: '앞자리 0', scientific: '지수표기',
    collisions: '숫자 변환 시 사라지는 고유 키', encoding: '인코딩', campaigns: '구매 0건 캠페인 수',
    share: '광고비 비중', warning: '확인 사항', days: '관측 일수'
  },
  en: {
    title: 'Ad spend leakage report', sku: 'Commerce CSV inspection', spend: 'Spend', revenue: 'Purchase revenue',
    purchases: 'Purchases', leakSpend: 'Zero-purchase spend', top: 'Largest leak',
    previous: 'Previous 7 days', current: 'Latest 7 days', change: 'WoW', metric: 'Metric',
    columns: 'Identifier columns', rows: 'Data rows', zeros: 'Leading zeros', scientific: 'Scientific notation',
    collisions: 'Distinct keys lost to coercion', encoding: 'Encoding', campaigns: 'Zero-purchase campaigns',
    share: 'Share of spend', warning: 'Review', days: 'Observed days'
  }
};

const koWarnings = {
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

function context(report, options) {
  const ko = options?.locale ? options.locale === 'ko' : report.preset !== 'meta-en';
  const locale = ko ? 'ko-KR' : 'en-US';
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const currency = report.currency && new Intl.NumberFormat(locale, {
    style: 'currency', currency: report.currency
  });
  const number = value => value == null ? '—' : decimal.format(value);
  const percent = value => value == null ? '—' : number(value) + '%';
  const money = value => {
    if (value == null) return '—';
    if (ko && report.currency === 'KRW') return number(value) + '원';
    return currency.format(value);
  };
  const translateWarning = text => (ko && koWarnings[text]) || text;
  return { l: ko ? labels.ko : labels.en, number, percent, money, translateWarning };
}

// Keep a CSV value on one report line. JSON preserves the original string.
function inline(value, style) {
  const line = String(value).replace(/[\x00-\x1f\x7f-\x9f]+/g, ' ');
  if (style === 'slack') return line.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  if (style === 'markdown') return line.replace(/[\\`*_|<>\[\]#!~]/g, '\\$&');
  return line;
}

function format(report, options, style) {
  const { l, money, number, percent, translateWarning } = context(report, options);
  const title = report.kind === 'sku' ? l.sku : l.title;
  const heading = style === 'markdown' ? '## ' + title : style === 'slack' ? '*' + title + '*' : title;
  const lines = [heading];
  const clean = value => inline(value, style);
  if (report.kind === 'sku') {
    lines.push(l.rows + ' ' + number(report.rows.length) + ' · ' + l.encoding + ' ' + report.encoding.name,
      l.columns + ' ' + number(report.columns.length));
    for (const col of report.columns) {
      lines.push('', clean(col.name), l.zeros + ' ' + col.leadingZeros + ' · ' + l.scientific + ' ' + col.scientific,
        l.collisions + ' ' + col.simulation.lostCount);
      for (const hit of col.simulation.collisions) {
        lines.push('  ' + hit.originals.map(clean).join(' / ') + ' → ' + clean(hit.key));
      }
    }
  } else {
    const { current: c, previous: p } = report;
    lines.push(c.start + ' – ' + c.end + ' · ' + report.preset, '',
      l.leakSpend + ' ' + money(c.leakSpend) + ' · ' + l.share + ' ' + percent(c.leakShare),
      l.campaigns + ' ' + c.leakCount);
    const largest = report.findings['zero-purchase-spend'].topCampaign;
    if (largest) lines.push(l.top + '  ' + clean(largest.name) + ' (' + money(largest.spend) + ')');
    lines.push('', l.previous + ' ' + p.start + ' – ' + p.end,
      l.days + ' ' + p.daysObserved + '/7 → ' + c.daysObserved + '/7');
    const table = style === 'markdown';
    if (table) {
      lines.push('', '| ' + [l.metric, l.previous, l.current, l.change].join(' | ') + ' |', '| --- | ---: | ---: | ---: |');
    }
    for (const [key, label, formatter] of [
      ['spend', l.spend, money], ['revenue', l.revenue, money], ['purchases', l.purchases, number],
      ['roas', 'ROAS', percent], ['cpa', 'CPA', money], ['leakSpend', l.leakSpend, money]
    ]) {
      const delta = report.change[key];
      const change = (delta > 0 ? '+' : '') + percent(delta);
      const before = p.rowCount ? formatter(p[key]) : '—';
      const after = formatter(c[key]);
      lines.push(table ? '| ' + [label, before, after, change].join(' | ') + ' |'
        : label + '  ' + before + ' → ' + after + ' (' + change + ')');
    }
  }
  for (const warning of report.warnings ?? report.encoding?.warnings ?? []) lines.push(l.warning + ' · ' + clean(translateWarning(warning)));
  return lines.join('\n');
}

export const formatKakao = (report, options) => format(report, options, 'kakao');
export const formatSlack = (report, options) => format(report, options, 'slack');
export const formatMarkdown = (report, options) => format(report, options, 'markdown');
export const formatTerminal = (report, options) => format(report, options, 'terminal');
export const formatJson = report => JSON.stringify(report, null, 2);
