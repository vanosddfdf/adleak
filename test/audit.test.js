import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditAdCsv, auditCsv, detectPreset, listPresets, validatePreset } from '../src/index.js';

const sample = name => readFileSync(new URL('../samples/' + name, import.meta.url));

test('meta-kr-14d exact weekly totals, leakage spend, ROAS, CPA, and WoW deltas', () => {
  const report = auditAdCsv(sample('meta-kr-14d.csv'));
  assert.equal(report.preset, 'meta-kr');
  assert.equal(report.currency, 'KRW');
  assert.equal(report.current.start, '2026-11-09');
  assert.equal(report.current.end, '2026-11-15');
  assert.equal(report.current.spend, 990000);
  assert.equal(report.current.revenue, 2722500);
  assert.equal(report.current.purchases, 100);
  assert.equal(report.current.roas, 275);
  assert.equal(report.current.cpa, 9900);
  assert.equal(report.current.leakSpend, 155100);
  assert.equal(report.current.leakCount, 2);
  assert.equal(Number(report.current.leakShare.toFixed(2)), 15.67);

  assert.equal(report.previous.spend, 900000);
  assert.equal(report.previous.revenue, 3150000);
  assert.equal(report.previous.purchases, 120);
  assert.equal(report.previous.roas, 350);
  assert.equal(report.previous.cpa, 7500);
  assert.equal(report.previous.leakSpend, 63000);

  assert.equal(report.change.spend, 10);
  assert.equal(report.change.cpa, 32);
  assert.equal(report.findings['zero-purchase-spend'].topCampaign.name, '신규 탐색 · 머그');
  assert.equal(report.findings['zero-purchase-spend'].topCampaign.spend, 98700);
  assert.ok(report.warnings.some(w => w.includes('CPA increased')));
  assert.ok(report.warnings.some(w => w.includes('ROAS fell')));
});

test('meta-en-14d exact USD totals and leakage findings', () => {
  const report = auditAdCsv(sample('meta-en-14d.csv'));
  assert.equal(report.preset, 'meta-en');
  assert.equal(report.currency, 'USD');
  assert.equal(report.current.spend, 5400);
  assert.equal(report.current.revenue, 16200);
  assert.equal(report.current.purchases, 180);
  assert.equal(report.current.roas, 300);
  assert.equal(report.current.cpa, 30);
  assert.equal(report.current.leakSpend, 720);
  assert.equal(report.current.leakCount, 2);
  assert.equal(report.previous.spend, 4800);
  assert.equal(report.previous.roas, 350);
  assert.equal(report.change.cpa, 25);
  assert.equal(report.findings['zero-purchase-spend'].topCampaign.name, 'Broad discovery');
});

test('naver-sa-14d decodes EUC-KR bytes and computes exact KRW metrics', () => {
  const report = auditAdCsv(sample('naver-sa-14d.csv'));
  assert.equal(report.preset, 'naver-sa');
  assert.equal(report.currency, 'KRW');
  assert.equal(report.encoding.name, 'euc-kr');
  assert.equal(report.current.spend, 630000);
  assert.equal(report.current.revenue, 1890000);
  assert.equal(report.current.purchases, 84);
  assert.equal(report.current.roas, 300);
  assert.equal(report.current.cpa, 7500);
  assert.equal(report.current.leakSpend, 84000);
  assert.equal(report.current.leakCount, 2);
  assert.equal(report.findings['zero-purchase-spend'].topCampaign.name, '신규 키워드');
});

test('all built-in presets pass schema validation and auto-detect unambiguously', () => {
  const presets = listPresets();
  assert.equal(presets.length, 5);
  for (const preset of presets) {
    assert.equal(validatePreset(preset), true, preset.id);
  }
  assert.equal(detectPreset(['일', '캠페인 이름', '지출 금액 (KRW)', '구매', '구매 전환값']).id, 'meta-kr');
  assert.equal(detectPreset(['Day', 'Campaign name', 'Amount spent (USD)', 'Purchases', 'Purchases conversion value']).id, 'meta-en');
  assert.equal(detectPreset(['SKU', '상품명']).id, 'commerce-sku');
  assert.equal(detectPreset(['Order Name', 'Variant SKU', 'Variant Barcode', 'Phone']).id, 'shopify-en');
});

test('shopify-en sample auto-detects and flags leading-zero and scientific-notation corruption', () => {
  const report = auditCsv(sample('shopify-en.csv'));
  assert.equal(report.kind, 'sku');
  assert.equal(report.preset, 'shopify-en');
  assert.ok(report.findings['leading-zero-collision'].length >= 1);
  assert.ok(report.findings['scientific-notation-id'].length >= 1);
});

test('auditCsv rejects mismatched currency, multi-day spans, and wrong kind assertions', () => {
  assert.throws(
    () => auditAdCsv('Reporting starts,Reporting ends,Campaign name,Currency,Amount spent (USD),Purchases,Purchases conversion value\n2026-11-01,2026-11-07,Test,USD,100,1,200', { preset: 'meta-en' }),
    /spans multiple days/
  );
  assert.throws(
    () => auditAdCsv('Day,Campaign name,Currency,Amount spent (USD),Purchases,Purchases conversion value\n2026-11-01,Test,EUR,100,1,200', { preset: 'meta-en' }),
    /Currency mismatch/
  );
  assert.throws(
    () => auditAdCsv('SKU,Product\n000123,Mug\n123,Glass'),
    /Expected ad CSV/
  );
  const autoSku = auditCsv('SKU,Product\n000123,Mug\n123,Glass');
  assert.equal(autoSku.kind, 'sku');
});
