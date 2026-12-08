import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const sample = 'samples/meta-kr-14d.csv';
function cli(...args) {
  return spawnSync(process.execPath, ['bin/adleak.js', ...args], { cwd, encoding: 'utf8' });
}

test('CLI demo, presets, audit and helpful errors', () => {
  const demo = cli('demo');
  assert.equal(demo.status, 0, demo.stderr);
  assert.match(demo.stdout, /155,100원/);
  const presets = cli('presets');
  assert.equal(presets.status, 0);
  for (const id of ['meta-kr', 'meta-en', 'naver-sa', 'commerce-sku']) assert.match(presets.stdout, new RegExp(id));
  const audit = cli('audit', sample, '--format', 'kakao');
  assert.equal(audit.status, 0, audit.stderr);
  assert.match(audit.stdout, /15\.67%/);
  const sku = cli('audit', 'samples/sku-edge-cases/04-euckr-encoded.csv', '--format', 'json', '--preset', 'commerce-sku');
  assert.equal(sku.status, 0, sku.stderr);
  assert.equal(JSON.parse(sku.stdout).encoding.name, 'euc-kr');
  const bad = cli('audit', sample, '--format', 'typo');
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /Unknown format/);
  assert.equal(bad.stdout, '');
});

test('MCP subprocess negotiates, streams NDJSON, audits by path and inline CSV, survives bad input', { timeout: 15000 }, async t => {
  const server = spawn(process.execPath, ['bin/adleak-mcp.js'], {
    cwd, env: { ...process.env, ADLEAK_ROOT: cwd }, stdio: ['pipe', 'pipe', 'pipe']
  });
  t.after(() => server.kill());
  const exit = once(server, 'close');
  const output = createInterface({ input: server.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]();
  const read = async () => {
    const response = await output.next();
    assert.equal(response.done, false, 'server closed stdout early');
    return JSON.parse(response.value);
  };
  let id = 0;
  const send = async (method, params) => {
    const line = JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params });
    // No complete message is available after the first part.
    server.stdin.write(line.slice(0, 12));
    server.stdin.write(line.slice(12) + '\r\n');
    const response = await read();
    assert.equal(response.id, id);
    assert.equal(response.jsonrpc, '2.0');
    return response;
  };
  const call = async (name, args) => (await send('tools/call', { name, arguments: args })).result;
  const value = result => {
    assert.ok(!result.isError, result.content[0].text);
    return JSON.parse(result.content[0].text);
  };
  server.stdin.write('broken json\n');
  assert.equal((await read()).error.code, -32700);
  const init = await send('initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'adleak-test', version: '1' }, capabilities: {} });
  assert.equal(init.result.protocolVersion, '2025-11-25');
  assert.ok(init.result.capabilities.tools);
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const { tools } = (await send('tools/list', {})).result;
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['audit_ad_csv', 'inspect_sku_csv', 'list_presets']);
  assert.ok(tools.every(tool => tool.inputSchema.type === 'object'));
  const ids = value(await call('list_presets', {})).map(p => p.id);
  assert.ok(ids.includes('commerce-sku'));
  const ad = value(await call('audit_ad_csv', { path: sample }));
  assert.equal(ad.audit.current.leakSpend, 155100);
  assert.equal(ad.audit.current.roas, 275);
  assert.match(ad.kakao, /15.67%/);
  assert.match(ad.markdown, /\| CPA \|/);
  const sku = value(await call('inspect_sku_csv', {
    csv: 'SKU,상품명,바코드\r\n000123,"도자기\n머그",8.80123E+12\r\n123,유리컵,200'
  }));
  assert.equal(sku.columns.find(c => c.name === 'SKU').lostCount, 1);
  assert.equal(sku.columns.find(c => c.name === '바코드').scientific, 1);
  const korean = value(await call('inspect_sku_csv', { path: 'samples/sku-edge-cases/04-euckr-encoded.csv' }));
  assert.equal(korean.encoding.name, 'euc-kr');
  assert.equal((await call('audit_ad_csv', { path: sample, csv: 'duplicate input' })).isError, true);
  assert.equal((await send('tools/call', { name: 'absent' })).error.code, -32602);
  assert.deepEqual((await send('ping', {})).result, {});
  server.stdin.end();
  assert.equal((await exit)[0], 0);
});

test('preset registry, browser core and binary sample copies match sources byte for byte', () => {
  for (const script of ['generate-presets', 'sync-docs']) {
    const result = spawnSync(process.execPath, ['scripts/' + script + '.js', '--check'], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  }
});

test('static page entry points and relative module imports resolve under a Pages project subpath', async () => {
  const root = new URL('../docs/', import.meta.url);
  const seen = new Set();
  const visit = url => {
    if (seen.has(url.href)) return;
    assert.ok(url.href.startsWith(root.href));
    seen.add(url.href);
    const content = readFileSync(url, 'utf8');
    if (url.pathname.endsWith('.js')) {
      for (const [, specifier] of content.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) {
        assert.ok(specifier.startsWith('.'), specifier);
        visit(new URL(specifier, url));
      }
    }
  };
  const page = readFileSync(new URL('index.html', root), 'utf8');
  for (const [, path] of page.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) visit(new URL(path, root));
  assert.ok(seen.has(new URL('styles.css', root).href));
  assert.ok(seen.has(new URL('app.js', root).href));
  assert.ok(seen.has(new URL('core/index.js', root).href));
  assert.ok(!seen.has(new URL('core/mcp.js', root).href));
});
