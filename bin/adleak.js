#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import {
  auditCsv, listPresets, formatKakao, formatSlack, formatMarkdown, formatJson, formatTerminal,
  inspectHeadersForWizard, buildPresetBundle, sanitizePresetId
} from '../src/index.js';

const help = `Usage:
  adleak audit <file> [--preset auto|<preset-id>] [--format terminal|kakao|slack|markdown|json]
  adleak init-preset <file> [--id <preset-id>] [--name <title>] [--kind auto|ad|sku] [--currency KRW|USD]
  adleak presets
  adleak demo`;

async function main(args) {
  if (!args.length || ['--help', '-h', 'help'].includes(args[0])) return help;
  const [command, ...rest] = args;
  const { positionals, values } = parseArgs({ args: rest, allowPositionals: true, options: {
    preset: { type: 'string', default: 'auto' },
    format: { type: 'string', default: 'terminal' },
    id: { type: 'string' },
    name: { type: 'string' },
    kind: { type: 'string', default: 'auto' },
    currency: { type: 'string' }
  } });
  if (command === 'presets' && !rest.length) return listPresets().map(p => p.id + '\t' + p.name).join('\n');
  if (command === 'demo' && !rest.length) {
    const bytes = await readFile(new URL('../samples/meta-kr-14d.csv', import.meta.url));
    return formatTerminal(auditCsv(bytes));
  }
  if (command === 'init-preset' && positionals.length === 1) {
    const bytes = await readFile(positionals[0]);
    const info = inspectHeadersForWizard(bytes);
    const kind = values.kind === 'auto' ? info.suggestedKind : values.kind;
    const rawBase = basename(positionals[0]).replace(/\.[^.]+$/, '');
    const id = sanitizePresetId(values.id || rawBase);
    const bundle = buildPresetBundle({
      id,
      name: values.name || id,
      kind,
      locale: info.suggestedLocale,
      currency: values.currency || info.suggestedCurrency,
      dateFormat: info.suggestedDateFormat,
      mapping: kind === 'ad' ? info.adMapping : info.skuMapping
    });
    return JSON.stringify({
      discardedRealRows: info.rowCountDiscarded,
      presetPath: `presets/${bundle.preset.id}.json`,
      preset: bundle.preset,
      samplePath: `samples/${bundle.sampleFileName}`,
      syntheticCsv: bundle.syntheticCsv,
      issueUrl: bundle.issueUrl
    }, null, 2);
  }
  if (command !== 'audit' || positionals.length !== 1) throw new Error(help);
  const formats = new Map(Object.entries({
    terminal: formatTerminal, kakao: formatKakao, slack: formatSlack, markdown: formatMarkdown, json: formatJson
  }));
  const formatter = formats.get(values.format);
  if (!formatter) throw new Error('Unknown format: ' + values.format);
  const bytes = await readFile(positionals[0]);
  return formatter(auditCsv(bytes, { preset: values.preset }));
}

try {
  console.log(await main(process.argv.slice(2)));
} catch (error) {
  console.error('adleak: ' + error.message);
  process.exitCode = 1;
}
