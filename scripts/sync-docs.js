// Only these two directories are generated. Keep the MCP filesystem transport out of Pages.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const checkOnly = process.argv.includes('--check');
async function walk(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const files = [];
  for (const entry of entries) {
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) files.push(...await walk(join(directory, entry.name), path));
    else if (entry.isFile()) files.push(path);
    else throw new Error('Unexpected file type: ' + join(directory, entry.name));
  }
  return files.sort();
}

for (const [source, destination] of [['src', 'docs/core'], ['samples', 'docs/samples']]) {
  const from = join(root, source);
  const to = join(root, destination);
  const files = (await walk(from)).filter(path => source !== 'src' || path !== 'mcp.js');
  if (!files.length) throw new Error('Missing source files: ' + source);
  for (const path of await walk(to)) {
    if (!files.includes(path)) {
      if (checkOnly) throw new Error('Unexpected generated file: ' + join(destination, path));
      await rm(join(to, path));
    }
  }
  for (const path of files) {
    const expected = await readFile(join(from, path));
    const target = join(to, path);
    if (checkOnly) {
      if (!(await readFile(target)).equals(expected)) throw new Error('Out of sync: ' + join(destination, path));
    } else {
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, expected);
    }
  }
  console.log(destination + ': ' + files.length + ' files ' + (checkOnly ? 'verified' : 'synchronized'));
}
