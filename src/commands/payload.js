import { emitActionableError } from '../ui/output.js';
import { resolveCommandAlias } from './registry.js';

const JSON_INPUT_COMMANDS = new Set(['add', 'catalog', 'vendor', 'curate', 'init-library', 'uninstall']);

export const INVALID_JSON_INPUT = Symbol('invalid-json-input');

async function readJsonStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new Error('Expected a JSON object on stdin when using --json.');
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (cause) {
    throw new Error(`Invalid JSON payload: ${cause.message}`, { cause });
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('JSON payload must be an object.');
  }

  return payload;
}

export async function parseJsonInput(command, parsed) {
  const canonical = resolveCommandAlias(command || '');
  if (!parsed.json || !JSON_INPUT_COMMANDS.has(canonical)) {
    return null;
  }

  try {
    return await readJsonStdin();
  } catch (cause) {
    emitActionableError(
      cause.message,
      'Pipe a JSON object to stdin, for example: echo \'{"name":"frontend-design"}\' | npx ai-agent-skills add --json',
      { code: 'INVALID_JSON_INPUT' },
    );
    process.exitCode = 1;
    return INVALID_JSON_INPUT;
  }
}

export function getPayloadValue(payload, ...keys) {
  if (!payload || typeof payload !== 'object') return undefined;
  for (const key of keys) {
    if (payload[key] !== undefined) {
      return payload[key];
    }
  }
  return undefined;
}

function mergeMutationOption(cliValue, payload, ...keys) {
  return cliValue !== null && cliValue !== undefined ? cliValue : getPayloadValue(payload, ...keys);
}

function mergeMutationNullableBoolean(cliValue, payload, ...keys) {
  if (cliValue !== null && cliValue !== undefined) {
    return cliValue;
  }
  const value = getPayloadValue(payload, ...keys);
  return value === undefined ? null : Boolean(value);
}

export function mergeMutationBoolean(cliValue, payload, ...keys) {
  if (cliValue) return true;
  const value = getPayloadValue(payload, ...keys);
  return value === undefined ? false : Boolean(value);
}

export function resolveMutationSource(param, payload, options = {}) {
  if (param) return param;
  const source = getPayloadValue(payload, 'source');
  if (source !== undefined) return source;
  return options.allowNameFallback ? getPayloadValue(payload, 'name') || null : null;
}

export function buildWorkspaceMutationOptions(parsed, payload = {}) {
  return {
    list: mergeMutationBoolean(parsed.listMode, payload, 'list'),
    skillFilter:
      parsed.skillFilters.length > 0 ? parsed.skillFilters[0] : getPayloadValue(payload, 'skill', 'name'),
    area: mergeMutationOption(parsed.workArea, payload, 'workArea', 'area'),
    branch: mergeMutationOption(parsed.branch, payload, 'branch'),
    category: mergeMutationOption(parsed.category, payload, 'category'),
    tags: mergeMutationOption(parsed.tags, payload, 'tags'),
    labels: mergeMutationOption(parsed.labels, payload, 'labels'),
    notes: mergeMutationOption(parsed.notes, payload, 'notes'),
    trust: mergeMutationOption(parsed.trust, payload, 'trust'),
    whyHere: mergeMutationOption(parsed.why, payload, 'whyHere', 'why'),
    description: mergeMutationOption(parsed.description, payload, 'description'),
    collections: mergeMutationOption(parsed.collection, payload, 'collections', 'collection'),
    lastVerified: mergeMutationOption(parsed.lastVerified, payload, 'lastVerified'),
    featured: mergeMutationNullableBoolean(parsed.featured, payload, 'featured'),
    clearVerified: mergeMutationBoolean(parsed.clearVerified, payload, 'clearVerified'),
    remove: mergeMutationBoolean(parsed.remove, payload, 'remove'),
    ref: parsed.ref || getPayloadValue(payload, 'ref') || null,
    dryRun: mergeMutationBoolean(parsed.dryRun, payload, 'dryRun'),
  };
}

export function buildCurateParsed(parsed, payload = {}) {
  return {
    ...parsed,
    workArea: mergeMutationOption(parsed.workArea, payload, 'workArea', 'area'),
    branch: mergeMutationOption(parsed.branch, payload, 'branch'),
    category: mergeMutationOption(parsed.category, payload, 'category'),
    tags: mergeMutationOption(parsed.tags, payload, 'tags'),
    labels: mergeMutationOption(parsed.labels, payload, 'labels'),
    notes: mergeMutationOption(parsed.notes, payload, 'notes'),
    trust: mergeMutationOption(parsed.trust, payload, 'trust'),
    why: mergeMutationOption(parsed.why, payload, 'whyHere', 'why'),
    description: mergeMutationOption(parsed.description, payload, 'description'),
    collection: mergeMutationOption(parsed.collection, payload, 'collections', 'collection'),
    collectionRemove: mergeMutationOption(
      parsed.collectionRemove,
      payload,
      'removeFromCollection',
      'collectionRemove',
    ),
    featured: mergeMutationNullableBoolean(parsed.featured, payload, 'featured'),
    lastVerified: mergeMutationOption(parsed.lastVerified, payload, 'lastVerified'),
    clearVerified: mergeMutationBoolean(parsed.clearVerified, payload, 'clearVerified'),
    remove: mergeMutationBoolean(parsed.remove, payload, 'remove'),
    yes: mergeMutationBoolean(parsed.yes, payload, 'yes'),
    dryRun: mergeMutationBoolean(parsed.dryRun, payload, 'dryRun'),
  };
}
