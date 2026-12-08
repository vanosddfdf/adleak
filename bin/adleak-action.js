#!/usr/bin/env node
import { appendFile, readFile } from 'node:fs/promises';
import { auditCsv, formatMarkdown } from '../src/index.js';

const rawFiles = (process.env.INPUT_FILES || '')
  .split(/[\r\n\s]+/)
  .map(s => s.trim())
  .filter(Boolean);

if (!rawFiles.length) {
  console.error('adleak-action: No CSV files specified in "files" input.');
  process.exit(1);
}

const preset = (process.env.INPUT_PRESET || 'auto').trim();
const failOnLeak = process.env.INPUT_FAIL_ON_LEAK === 'true';
const failOnCollision = process.env.INPUT_FAIL_ON_COLLISION !== 'false';

let totalLeakSpend = 0;
let totalCollisions = 0;
let totalScientific = 0;
const summaryBlocks = ['## adleak CSV Audit Summary\n'];

for (const file of rawFiles) {
  const bytes = await readFile(file);
  const report = auditCsv(bytes, { preset });
  summaryBlocks.push(`### \`${file}\` (\`${report.preset}\`)\n`);
  summaryBlocks.push(formatMarkdown(report, { locale: 'en' }) + '\n');

  if (report.kind === 'ad') {
    totalLeakSpend += report.current.leakSpend;
  } else {
    for (const col of report.columns) {
      totalCollisions += col.simulation.lostCount;
      totalScientific += col.scientific;
    }
  }
}

const md = summaryBlocks.join('\n');
console.log(md);

if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}
if (process.env.GITHUB_OUTPUT) {
  const out = [
    `checked=${rawFiles.length}`,
    `leak_spend=${totalLeakSpend}`,
    `collisions=${totalCollisions}`
  ].join('\n') + '\n';
  await appendFile(process.env.GITHUB_OUTPUT, out);
}

if (failOnLeak && totalLeakSpend > 0) {
  console.error(`adleak-action: Detected ${totalLeakSpend} in zero-purchase ad spend.`);
  process.exit(1);
}
if (failOnCollision && (totalCollisions > 0 || totalScientific > 0)) {
  console.error(`adleak-action: Detected ${totalCollisions} key collision(s) and ${totalScientific} scientific-notation identifier(s).`);
  process.exit(1);
}
