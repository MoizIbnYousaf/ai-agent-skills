import { emitActionableError } from './output.js';

export const DEFAULT_LIST_JSON_FIELDS = ['name', 'tier', 'workArea', 'description'];

export const DEFAULT_COLLECTIONS_JSON_FIELDS = [
  'id',
  'title',
  'description',
  'skillCount',
  'installedCount',
  'startHere',
];

export const DEFAULT_INSTALL_LIST_JSON_FIELDS = ['name', 'description'];

export const DEFAULT_REMOTE_INSTALL_LIST_JSON_FIELDS = ['name', 'tier', 'workArea', 'branch', 'whyHere'];

export function parseFieldMask(value, fallback = null) {
  if (value == null) return fallback;
  const fields = String(value)
    .split(',')
    .map((field) => field.trim())
    .filter(Boolean);
  return fields.length > 0 ? [...new Set(fields)] : fallback;
}

export function selectObjectFields(record, fields) {
  if (!fields || fields.length === 0) return record;
  return fields.reduce((selected, field) => {
    if (Object.prototype.hasOwnProperty.call(record, field)) {
      selected[field] = record[field];
    }
    return selected;
  }, {});
}

export function paginateItems(items, limit = null, offset = null) {
  const normalizedOffset = offset == null ? 0 : offset;
  const normalizedLimit = limit == null ? null : limit;
  const paged =
    normalizedLimit == null
      ? items.slice(normalizedOffset)
      : items.slice(normalizedOffset, normalizedOffset + normalizedLimit);

  return {
    items: paged,
    limit: normalizedLimit,
    offset: normalizedOffset,
    returned: paged.length,
    total: items.length,
  };
}

export function applyTopLevelFieldMask(payload, fields, fallback = null) {
  const resolvedFields = parseFieldMask(fields, fallback);
  if (!resolvedFields || resolvedFields.length === 0) {
    return payload;
  }

  return {
    ...selectObjectFields(payload, resolvedFields),
    fields: resolvedFields,
  };
}

export function resolveReadJsonOptions(parsed, commandName) {
  const fields = parseFieldMask(parsed.fields);
  const limit = parsed.limit;
  const offset = parsed.offset;

  if (limit != null && (!Number.isInteger(limit) || limit < 0)) {
    emitActionableError(
      `Invalid --limit value for ${commandName}.`,
      'Use a non-negative integer such as `--limit 10`.',
      { code: 'INVALID_LIMIT' },
    );
    process.exitCode = 1;
    return null;
  }

  if (offset != null && (!Number.isInteger(offset) || offset < 0)) {
    emitActionableError(
      `Invalid --offset value for ${commandName}.`,
      'Use a non-negative integer such as `--offset 20`.',
      { code: 'INVALID_OFFSET' },
    );
    process.exitCode = 1;
    return null;
  }

  return {
    fields,
    limit,
    offset,
  };
}
