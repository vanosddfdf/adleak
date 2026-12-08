import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { auditAdCsv, auditSkuCsv, formatKakao, formatMarkdown, listPresets } from './index.js';

const version = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')).version;
const revisions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const catalog = listPresets();
function inputSchema(kind) {
  return {
    type: 'object',
    properties: {
      csv: { type: 'string', description: 'CSV text with a header row.' },
      path: { type: 'string', description: 'Path to a local CSV inside ADLEAK_ROOT (default: server working directory).' },
      preset: { type: 'string', enum: ['auto', ...catalog.filter(p => p.kind === kind).map(p => p.id)] },
      locale: { type: 'string', enum: ['ko', 'en'] }
    },
    oneOf: [{ required: ['csv'] }, { required: ['path'] }],
    additionalProperties: false
  };
}

const toolList = [
  { name: 'audit_ad_csv', description: 'Compare two seven-day periods and find campaigns with spend and zero recorded purchases. Returns metrics plus Kakao and Markdown reports.', inputSchema: inputSchema('ad') },
  { name: 'inspect_sku_csv', description: 'Inspect identifier columns for leading zeros, lost keys under numeric coercion, scientific notation and encoding issues.', inputSchema: inputSchema('sku') },
  { name: 'list_presets', description: 'List installed ad and commerce CSV presets.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } }
];

async function readCsv(args, root) {
  if (Object.hasOwn(args, 'csv')) {
    if (typeof args.csv !== 'string') throw new Error('csv must be a string.');
    return args.csv;
  }
  if (typeof args.path !== 'string' || !args.path.trim()) throw new Error('path must be a nonempty string.');
  const base = await realpath(root);
  const file = await realpath(resolve(base, args.path));
  const location = relative(base, file);
  if (location === '..' || location.startsWith('..' + sep) || isAbsolute(location)) {
    throw new Error('File must be inside ADLEAK_ROOT.');
  }
  if (!(await stat(file)).isFile()) throw new Error('path must point to a regular file.');
  return readFile(file);
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const textResult = value => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });
async function call(tool, args, root) {
  if (!object(args) || Object.keys(args).some(key => !Object.hasOwn(tool.inputSchema.properties, key))) {
    throw new Error('Unexpected tool arguments.');
  }
  if (tool.name === 'list_presets') return textResult(catalog.map(({ id, name, kind, currency }) => ({ id, name, kind, currency })));
  if (Object.hasOwn(args, 'csv') === Object.hasOwn(args, 'path')) throw new Error('Provide exactly one of csv or path.');
  if (args.locale !== undefined && !['ko', 'en'].includes(args.locale)) throw new Error('Unsupported locale.');
  if (args.preset !== undefined && !tool.inputSchema.properties.preset.enum.includes(args.preset)) throw new Error('Unsupported preset for this tool.');
  const input = await readCsv(args, root);
  if (tool.name === 'audit_ad_csv') {
    const audit = auditAdCsv(input, { preset: args.preset });
    return textResult({ audit, kakao: formatKakao(audit, args), markdown: formatMarkdown(audit, args) });
  }
  const audit = auditSkuCsv(input, { preset: args.preset });
  const columns = audit.columns.map(({ name, leadingZeros, scientific, simulation }) => ({
    name, leadingZeros, scientific, safeCount: simulation.safeCount, unsafeCount: simulation.unsafeCount,
    lostCount: simulation.lostCount, collisions: simulation.collisions
  }));
  return textResult({ preset: audit.preset, rowsInspected: audit.rows.length, encoding: audit.encoding,
    columns, findings: audit.findings });
}

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function createSession(root) {
  let phase = 'new';
  return async packet => {
    if (!object(packet) || packet.jsonrpc !== '2.0' || typeof packet.method !== 'string' ||
        (Object.hasOwn(packet, 'id') && typeof packet.id !== 'string' && !Number.isSafeInteger(packet.id))) {
      return rpcError(null, -32600, 'Invalid Request');
    }
    const { method, params = {}, id } = packet;
    if (id === undefined) {
      if (method === 'notifications/initialized' && phase === 'negotiated') phase = 'ready';
      return;
    }
    if (!object(params)) return rpcError(id, -32602, 'Invalid params');
    const ok = result => ({ jsonrpc: '2.0', id, result });
    if (method === 'ping') return ok({});
    if (method === 'initialize') {
      if (phase !== 'new') return rpcError(id, -32600, 'Session already initialized');
      if (typeof params.protocolVersion !== 'string' || !object(params.capabilities) || !object(params.clientInfo) ||
          typeof params.clientInfo.name !== 'string' || typeof params.clientInfo.version !== 'string') {
        return rpcError(id, -32602, 'Expected protocolVersion, capabilities and clientInfo');
      }
      phase = 'negotiated';
      return ok({ protocolVersion: revisions.includes(params.protocolVersion) ? params.protocolVersion : revisions[0],
        capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'adleak', version } });
    }
    if (phase !== 'ready') return rpcError(id, -32002, 'Session is not initialized');
    if (method === 'tools/list') return ok({ tools: toolList });
    if (method !== 'tools/call') return rpcError(id, -32601, 'Method not found');
    const tool = toolList.find(item => item.name === params.name);
    if (!tool) return rpcError(id, -32602, 'Unknown tool');
    try {
      return ok(await call(tool, params.arguments === undefined ? {} : params.arguments, root));
    } catch (error) {
      return ok({ isError: true, content: [{ type: 'text', text: error.message }] });
    }
  };
}

export async function serve(input, output, root = process.env.ADLEAK_ROOT || process.cwd()) {
  const dispatch = createSession(root);
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    let packet;
    let response;
    try {
      packet = JSON.parse(line);
    } catch {
      response = rpcError(null, -32700, 'Parse error');
    }
    response ??= await dispatch(packet);
    if (response && !output.write(JSON.stringify(response) + '\n')) await once(output, 'drain');
  }
}
