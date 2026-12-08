import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  auditAdCsv, auditSkuCsv, formatKakao, formatSlack, formatMarkdown, formatTerminal, formatJson
} from '../src/index.js';

const fixture = file => readFileSync(new URL('../samples/' + file, import.meta.url));

test('Kakao and terminal show both weeks, share of spend, and largest leaking campaign', () => {
  const report = auditAdCsv(fixture('meta-kr-14d.csv'));
  for (const format of [formatKakao, formatTerminal]) {
    const output = format(report);
    for (const value of ['155,100원', '15.67%', '275%', '350%', '+32%', '98,700원', '구매 0건 캠페인 수 2']) {
      assert.ok(output.includes(value), value);
    }
    assert.match(output, /신규 탐색 · 머그/);
  }
});

test('Slack and Markdown use client formatting and support English', () => {
  const report = auditAdCsv(fixture('meta-en-14d.csv'));
  assert.match(formatSlack(report), /^\*Ad spend leakage report\*/);
  const markdown = formatMarkdown(report, { locale: 'en' });
  assert.match(markdown, /^## Ad spend leakage report/);
  assert.match(markdown, /\| ROAS \| 350% \| 300% \| -14.29% \|/);
  assert.match(markdown, /\$720\.00/);
});

test('JSON round-trips findings and preserves original SKU identifiers', () => {
  const sku = auditSkuCsv(fixture('sku-edge-cases/01-leading-zero-collision.csv'));
  assert.deepEqual(JSON.parse(formatJson(sku)), sku);
  for (const format of [formatKakao, formatSlack, formatMarkdown, formatTerminal]) {
    const summary = format(sku, { locale: 'en' });
    assert.match(summary, /000123 \/ 123 → 123/);
    assert.match(summary, /Distinct keys lost to coercion 1/);
  }
});

test('partial periods print unavailable changes without non-finite numbers', () => {
  const report = auditAdCsv('Day,Campaign name,Amount spent (USD),Purchases,Purchases conversion value\n2026-11-12,Prospecting,12,0,0');
  const output = formatMarkdown(report);
  assert.match(output, /\| CPA \| — \| — \| — \|/);
  assert.doesNotMatch(output, /NaN|Infinity/);
});
