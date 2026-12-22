import { paginateItems, selectObjectFields } from '../ui/fields.js';
import { emitJsonEnvelope, emitJsonRecord } from '../ui/output.js';

/** End a read command with one structured error. */
export function emitReadError(command, data, { code, message, hint = null }) {
  process.exitCode = 1;
  emitJsonEnvelope(command, data, [{ code, message, hint }]);
}

export function emitCollectionError(command, data, { message, unknown }) {
  emitReadError(command, data, {
    code: 'COLLECTION',
    message,
    hint: unknown ? 'Run `npx ai-agent-skills collections` to inspect valid collection ids.' : null,
  });
}

/** Serialize the requested page, keeping only the requested fields. */
export function selectPage(allItems, serialize, { fields, limit, offset }) {
  const { items, ...counts } = paginateItems(allItems, limit, offset);
  return {
    items: items.map((item) => selectObjectFields(serialize(item), fields)),
    counts: {
      total: counts.total,
      returned: counts.returned,
      limit: counts.limit,
      offset: counts.offset,
      fields,
    },
  };
}

/** Write a page as NDJSON: one summary record, then one record per item. */
export function emitPage(command, summary, itemKey, items) {
  emitJsonRecord(command, { kind: 'summary', ...summary });
  for (const item of items) emitJsonRecord(command, { kind: 'item', [itemKey]: item });
}
