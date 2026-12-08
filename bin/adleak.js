#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  auditCsv, listPresets, formatKakao, formatSlack, formatMarkdown, formatJson, formatTerminal
} from '../src/index.js';

const help = `Usage:
  adleak audit <file> [--preset auto|<preset-id>] [--format terminal|kakao|slack|markdown|json]
  adleak presets
  adleak demo`;

async function main(args) {
  if (!args.length || ['--help', '-h', 'help'].includes(args[0])) return help;
  const [command, ...rest] = args;
  const { positionals, values } = parseArgs({ args: rest, allowPositionals: true, options: {
    preset: { type: 'string', default: 'auto' }, format: { type: 'string', default: 'terminal' }
  } });
  if (command === 'presets' && !rest.length) return listPresets().map(p => p.id + '\t' + p.name).join('\n');
  if (command === 'demo' && !rest.length) {
    const bytes = await readFile(new URL('../samples/meta-kr-14d.csv', import.meta.url));
    return formatTerminal(auditCsv(bytes));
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
