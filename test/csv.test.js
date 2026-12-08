import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditSkuCsv, decodeCsv, parseCsv, simulateUnsafeNumberCoercion } from '../src/index.js';

const skuFixture = name => readFileSync(new URL('../samples/sku-edge-cases/' + name, import.meta.url));

test('01-leading-zero-collision preserves 000123 and 123 while flagging numeric coercion loss', () => {
  const bytes = skuFixture('01-leading-zero-collision.csv');
  const parsed = parseCsv(bytes);
  assert.deepEqual(parsed.rows.map(r => r.SKU), ['000123', '123']);

  const sim = simulateUnsafeNumberCoercion(parsed.rows, 'SKU');
  assert.equal(sim.safeCount, 2);
  assert.equal(sim.unsafeCount, 1);
  assert.equal(sim.lostCount, 1);
  assert.equal(sim.collisions.length, 1);
  assert.deepEqual(sim.collisions[0], { key: '123', originals: ['000123', '123'], rowNumbers: [2, 3] });

  const report = auditSkuCsv(bytes);
  assert.equal(report.kind, 'sku');
  assert.equal(report.findings['leading-zero-collision'].length, 1);
  assert.equal(report.columns[0].leadingZeros, 1);
});

test('02-scientific-notation flags damaged barcode and tracking identifiers', () => {
  const report = auditSkuCsv(skuFixture('02-scientific-notation.csv'));
  assert.equal(report.findings['scientific-notation-id'].length, 2);
  const cols = Object.fromEntries(report.columns.map(c => [c.name, c]));
  assert.equal(cols['바코드'].scientific, 1);
  assert.equal(cols['운송장번호'].scientific, 1);
});

test('03-utf8-bom-korean strips UTF-8 BOM cleanly before header matching', () => {
  const report = auditSkuCsv(skuFixture('03-utf8-bom-korean.csv'));
  assert.equal(report.encoding.name, 'utf-8');
  assert.equal(report.encoding.bom, true);
  assert.equal(report.encoding.mojibake, false);
  assert.ok(report.headers.includes('상품코드'));
  assert.equal(report.columns[0].leadingZeros, 1);
});

test('04-euckr-encoded falls back from strict UTF-8 to EUC-KR without mojibake', () => {
  const report = auditSkuCsv(skuFixture('04-euckr-encoded.csv'));
  assert.equal(report.encoding.name, 'euc-kr');
  assert.equal(report.encoding.bom, false);
  assert.equal(report.encoding.mojibake, false);
  assert.ok(report.headers.includes('상품코드'));
  assert.equal(report.columns[0].leadingZeros, 1);
});

test('05-quoted-commas-multiline parses RFC-4180 quoted commas, escaped quotes and newlines', () => {
  const parsed = parseCsv(skuFixture('05-quoted-commas-multiline.csv'));
  assert.equal(parsed.rows.length, 2);
  assert.ok(Object.values(parsed.rows[0]).some(v => v.includes(',') || v.includes('\n')));
  const report = auditSkuCsv(skuFixture('05-quoted-commas-multiline.csv'));
  assert.equal(report.rows.length, 2);
});

test('06-phone-tracking-leading-zeros tracks leading zeros across tracking and phone columns', () => {
  const report = auditSkuCsv(skuFixture('06-phone-tracking-leading-zeros.csv'));
  const cols = Object.fromEntries(report.columns.map(c => [c.name, c]));
  assert.equal(cols['운송장번호'].leadingZeros, 2);
  assert.equal(cols['전화번호'].leadingZeros, 2);
});

test('decodeCsv detects mojibake replacement characters and parseCsv rejects malformed CSV', () => {
  const bad = decodeCsv('SKU,Name\n001,broken \uFFFD text');
  assert.equal(bad.encoding.mojibake, true);
  assert.throws(() => parseCsv(''), /CSV is empty/);
  assert.throws(() => parseCsv('A,A\n1,2'), /Duplicate CSV header/);
  assert.throws(() => parseCsv('A,B\n1'), /expected 2/);
  assert.throws(() => parseCsv('A,B\n"unclosed,2'), /Unclosed quoted/);
});
