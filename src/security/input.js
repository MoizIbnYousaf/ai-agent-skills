import { resolveCommandAlias } from '../commands/registry.js';

export const AGENT_INPUT_HINT =
  'Remove path traversal (`../`), percent-encoded segments, fragments/query params, and control characters from the input.';

const AGENT_IDENTIFIER_FIELDS = new Set([
  'source',
  'name',
  'skill',
  'skillFilter',
  'collection',
  'removeFromCollection',
  'collectionRemove',
  'workArea',
  'area',
  'category',
  'trust',
  'ref',
  'id',
]);

function validateAgentInput(value, fieldName, options = {}) {
  if (value === null || value === undefined) return true;
  if (typeof value !== 'string') return true;

  const stringValue = String(value);

  if (/[\x00-\x1f\x7f]/.test(stringValue)) {
    throw new Error(`Invalid ${fieldName}: control characters are not allowed.`);
  }

  if (options.rejectPercentEncoding && /%(?:2e|2f|5c|00|23|3f)/i.test(stringValue)) {
    throw new Error(`Invalid ${fieldName}: percent-encoded path or query segments are not allowed.`);
  }

  if (options.rejectTraversal && /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(stringValue)) {
    throw new Error(`Invalid ${fieldName}: path traversal is not allowed.`);
  }

  if (!options.allowQuery && /[?#]/.test(stringValue)) {
    throw new Error(`Invalid ${fieldName}: embedded query parameters or fragments are not allowed.`);
  }

  return true;
}

export function validateAgentValue(value, fieldName, mode = 'text') {
  const options =
    mode === 'identifier'
      ? { allowQuery: false, rejectTraversal: true, rejectPercentEncoding: true }
      : { allowQuery: true, rejectTraversal: false, rejectPercentEncoding: false };

  if (Array.isArray(value)) {
    value.forEach((item, index) => validateAgentValue(item, `${fieldName}[${index}]`, mode));
    return true;
  }

  return validateAgentInput(value, fieldName, options);
}

function validateAgentPayloadValue(value, fieldName = 'payload', parentKey = '') {
  if (value === null || value === undefined) return;

  if (Array.isArray(value)) {
    value.forEach((item, index) => validateAgentPayloadValue(item, `${fieldName}[${index}]`, parentKey));
    return;
  }

  if (typeof value === 'string') {
    const mode =
      AGENT_IDENTIFIER_FIELDS.has(parentKey) ||
      parentKey === 'workAreas' ||
      parentKey === 'collections' ||
      parentKey === 'skills'
        ? 'identifier'
        : 'text';
    validateAgentValue(value, fieldName, mode);
    return;
  }

  if (typeof value === 'object') {
    for (const [key, nestedValue] of Object.entries(value)) {
      validateAgentPayloadValue(nestedValue, fieldName === 'payload' ? key : `${fieldName}.${key}`, key);
    }
  }
}

export function validateParsedAgentInputs(command, parsed, payload = null) {
  const canonical = resolveCommandAlias(command || parsed.command || '');
  const sourceLikeCommands = new Set(['install', 'add', 'catalog', 'vendor']);
  const nameLikeCommands = new Set([
    'info',
    'show',
    'preview',
    'uninstall',
    'remove',
    'rm',
    'sync',
    'update',
    'upgrade',
    'curate',
  ]);
  const freeformParamCommands = new Set(['search', 'help', 'describe']);

  validateAgentValue(parsed.fields, 'fields', 'text');
  validateAgentValue(parsed.collection, 'collection', 'identifier');
  validateAgentValue(parsed.collectionRemove, 'removeFromCollection', 'identifier');
  validateAgentValue(parsed.workArea, 'workArea', 'identifier');
  validateAgentValue(parsed.category, 'category', 'identifier');
  validateAgentValue(parsed.trust, 'trust', 'identifier');
  validateAgentValue(parsed.lastVerified, 'lastVerified', 'text');
  validateAgentValue(parsed.branch, 'branch', 'text');
  validateAgentValue(parsed.tags, 'tags', 'text');
  validateAgentValue(parsed.labels, 'labels', 'text');
  validateAgentValue(parsed.notes, 'notes', 'text');
  validateAgentValue(parsed.why, 'why', 'text');
  validateAgentValue(parsed.description, 'description', 'text');
  validateAgentValue(parsed.skillFilters, 'skill', 'identifier');

  if (sourceLikeCommands.has(canonical)) {
    validateAgentValue(parsed.param, canonical === 'install' ? 'source' : 'source', 'identifier');
  } else if (nameLikeCommands.has(canonical)) {
    validateAgentValue(parsed.param, 'name', 'identifier');
  } else if (canonical === 'init-library') {
    validateAgentValue(parsed.param, 'name', 'identifier');
  } else if (freeformParamCommands.has(canonical)) {
    validateAgentValue(parsed.param, canonical === 'search' ? 'query' : 'command', 'text');
  }

  if (payload) {
    validateAgentPayloadValue(payload);
  }

  return true;
}

export function validateSkillName(name) {
  if (!name || typeof name !== 'string') {
    throw new Error('Skill name is required');
  }

  // Check for path traversal attacks
  if (name.includes('..') || name.includes('/') || name.includes('\\')) {
    throw new Error(`Invalid skill name: "${name}" contains path characters`);
  }

  // Check for valid characters (lowercase, numbers, hyphens)
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/.test(name)) {
    throw new Error(`Invalid skill name: "${name}" must be lowercase alphanumeric with hyphens`);
  }

  // Check length
  if (name.length > 64) {
    throw new Error(`Skill name too long: ${name.length} > 64 characters`);
  }

  return true;
}
