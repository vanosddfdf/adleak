import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPresetBundle, inspectHeadersForWizard, validatePreset } from '../src/index.js';

const cwd = fileURLToPath(new URL('../', import.meta.url));

test('Preset Wizard discards 100% of confidential rows and builds valid ad & sku presets', () => {
  const secretCsv = [
    '날짜,캠페인명,광고비,총 주문수,총 전환매출액',
    '2026-11-15,SECRET_VIP_CLIENT_CAMPAIGN,9876543,42,45678900'
  ].join('\n');

  const info = inspectHeadersForWizard(secretCsv);
  assert.equal(info.rowCountDiscarded, 1);
  assert.equal(info.suggestedKind, 'ad');
  assert.equal(info.suggestedCurrency, 'KRW');
  assert.equal(JSON.stringify(info).includes('SECRET_VIP_CLIENT_CAMPAIGN'), false);
  assert.equal(JSON.stringify(info).includes('9876543'), false);

  const bundle = buildPresetBundle({
    id: 'coupang-ads-kr',
    name: '쿠팡 광고 (KR)',
    kind: 'ad',
    locale: info.suggestedLocale,
    currency: info.suggestedCurrency,
    dateFormat: info.suggestedDateFormat,
    mapping: info.adMapping
  });
  assert.equal(validatePreset(bundle.preset), true);
  assert.equal(bundle.verification.kind, 'ad');
  assert.ok(bundle.verification.current.leakSpend > 0);
  for (const field of [bundle.presetJson, bundle.syntheticCsv, bundle.issueUrl]) {
    assert.equal(field.includes('SECRET_VIP_CLIENT_CAMPAIGN'), false);
    assert.equal(field.includes('9876543'), false);
  }
  assert.match(bundle.issueUrl, /^https:\/\/github\.com\/vanosddfdf\/adleak\/issues\/new\?/);

  const skuSecret = '상품주문번호,판매자 상품코드,수취인연락처\n999888777,000999,01055554444';
  const skuInfo = inspectHeadersForWizard(skuSecret);
  assert.equal(skuInfo.suggestedKind, 'sku');
  assert.equal(JSON.stringify(skuInfo).includes('01055554444'), false);
  const skuBundle = buildPresetBundle({
    id: 'smartstore-kr',
    name: '스마트스토어',
    kind: 'sku',
    locale: skuInfo.suggestedLocale,
    mapping: skuInfo.skuMapping
  });
  assert.equal(validatePreset(skuBundle.preset), true);
  assert.equal(skuBundle.verification.kind, 'sku');
  assert.equal(skuBundle.syntheticCsv.includes('01055554444'), false);
});

test('CLI init-preset outputs valid sanitized JSON bundle', () => {
  const res = spawnSync(
    process.execPath,
    ['bin/adleak.js', 'init-preset', 'samples/naver-sa-14d.csv', '--id', 'naver-custom', '--name', 'Naver Custom'],
    { cwd, encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.preset.id, 'naver-custom');
  assert.equal(parsed.discardedRealRows, 70);
  assert.equal(validatePreset(parsed.preset), true);
});

test('Composite GitHub Action writes summary/outputs and enforces collision & leak gates', () => {
  const dir = mkdtempSync(join(tmpdir(), 'adleak-action-'));
  try {
    const summaryPath = join(dir, 'summary.md');
    const outputPath = join(dir, 'output.txt');

    const passRun = spawnSync(process.execPath, ['bin/adleak-action.js'], {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        INPUT_FILES: 'samples/meta-kr-14d.csv samples/sku-edge-cases/03-utf8-bom-korean.csv',
        INPUT_PRESET: 'auto',
        INPUT_FAIL_ON_LEAK: 'false',
        INPUT_FAIL_ON_COLLISION: 'true',
        GITHUB_STEP_SUMMARY: summaryPath,
        GITHUB_OUTPUT: outputPath
      }
    });
    assert.equal(passRun.status, 0, passRun.stderr);
    assert.match(readFileSync(summaryPath, 'utf8'), /adleak CSV Audit Summary/);
    const outputs = readFileSync(outputPath, 'utf8');
    assert.match(outputs, /checked=2/);
    assert.match(outputs, /leak_spend=155100/);
    assert.match(outputs, /collisions=0/);

    const failCollision = spawnSync(process.execPath, ['bin/adleak-action.js'], {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        INPUT_FILES: 'samples/sku-edge-cases/01-leading-zero-collision.csv',
        INPUT_FAIL_ON_COLLISION: 'true'
      }
    });
    assert.notEqual(failCollision.status, 0);
    assert.match(failCollision.stderr, /Detected 1 key collision/);

    const failLeak = spawnSync(process.execPath, ['bin/adleak-action.js'], {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        INPUT_FILES: 'samples/meta-kr-14d.csv',
        INPUT_FAIL_ON_LEAK: 'true'
      }
    });
    assert.notEqual(failLeak.status, 0);
    assert.match(failLeak.stderr, /zero-purchase ad spend/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
