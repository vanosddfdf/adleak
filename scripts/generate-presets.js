import { readdir, readFile, writeFile } from 'node:fs/promises';
import { validatePreset } from '../src/presets/validate.js';

const directory = new URL('../presets/', import.meta.url);
const files = (await readdir(directory)).filter(file => file.endsWith('.json') && file !== 'schema.json').sort();
const presets = [];
for (const file of files) {
  const preset = JSON.parse(await readFile(new URL(file, directory), 'utf8'));
  if (!validatePreset(preset) || file !== preset.id + '.json') {
    throw new Error(`Invalid preset or mismatched id in ${file}. See presets/schema.json.`);
  }
  presets.push(preset);
}
const target = new URL('../src/presets/registry.js', import.meta.url);
const source = '// Generated from presets/*.json by scripts/generate-presets.js.\n'
  + 'export default ' + JSON.stringify(presets, null, 2) + ';\n';
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== source) throw new Error('Preset registry is stale. Run npm run sync:docs.');
} else {
  await writeFile(target, source);
}
