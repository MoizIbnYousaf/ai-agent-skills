import { CATEGORY_ENUM, TRUST_ENUM } from '../registry.js';
import { arraySchema, booleanSchema, enumSchema, objectSchema, oneOfSchema, stringSchema } from './types.js';

const STRING_OR_STRING_ARRAY_SCHEMA = oneOfSchema(
  [
    stringSchema('Comma-separated string form.'),
    arraySchema(stringSchema('Individual value.'), 'Array form.'),
  ],
  'Accepts either a comma-separated string or an array of strings.',
);

const COLLECTION_INPUT_SCHEMA = oneOfSchema(
  [stringSchema('Collection id.'), arraySchema(stringSchema('Collection id.'), 'Collection ids.')],
  'Accepts one collection id or an array of collection ids.',
);

const WORK_AREA_INPUT_SCHEMA = oneOfSchema(
  [
    stringSchema('Work area id.'),
    objectSchema(
      {
        id: stringSchema('Work area id.'),
        title: stringSchema('Display title.'),
        description: stringSchema('Optional description.'),
      },
      ['id'],
    ),
  ],
  'Accepts a work area id or a full work area object.',
);

const STARTER_COLLECTION_INPUT_SCHEMA = oneOfSchema(
  [
    stringSchema('Collection id.'),
    objectSchema(
      {
        id: stringSchema('Collection id.'),
        title: stringSchema('Display title.'),
        description: stringSchema('Optional description.'),
        skills: arraySchema(stringSchema('Skill name.'), 'Optional starter skill ids.'),
      },
      ['id'],
    ),
  ],
  'Accepts a collection id or a full collection object.',
);

function catalogEntrySchema(sourceDescription, required) {
  return objectSchema(
    {
      source: stringSchema(sourceDescription),
      name: stringSchema('Skill name or fallback selector when the source is a bundled catalog entry.'),
      skill: stringSchema('Explicit discovered skill name inside the source.'),
      list: booleanSchema('List discovered skills without mutating the workspace.'),
      workArea: stringSchema('Work area shelf id from skills.json.'),
      branch: stringSchema('Branch label from skills.json.'),
      category: enumSchema(CATEGORY_ENUM, 'Category id from skills.json.'),
      tags: STRING_OR_STRING_ARRAY_SCHEMA,
      labels: STRING_OR_STRING_ARRAY_SCHEMA,
      notes: stringSchema('Curator notes.'),
      trust: enumSchema(TRUST_ENUM, 'Trust level.'),
      whyHere: stringSchema('Curator note stored as `whyHere` in skills.json.'),
      description: stringSchema('Description override stored in skills.json.'),
      collections: COLLECTION_INPUT_SCHEMA,
      lastVerified: stringSchema('Last verification date.'),
      featured: booleanSchema('Mark as featured.'),
      clearVerified: booleanSchema('Clear verified flag.'),
      remove: booleanSchema('Remove the matching catalog entry.'),
      ref: stringSchema('Optional Git ref for upstream sources.'),
      dryRun: booleanSchema('Preview the mutation without writing files.'),
    },
    required,
    'Read from stdin when `--json` is passed. Field names match the editable skills.json entry shape.',
  );
}

const UPSTREAM_ENTRY_SCHEMA = catalogEntrySchema('GitHub repo, git URL, or local path.', ['source']);

/** What each command accepts on stdin with `--json`. Commands that are not listed read nothing. */
const STDIN_SCHEMAS = {
  'init-library': objectSchema(
    {
      name: stringSchema('Library name.'),
      workAreas: arraySchema(WORK_AREA_INPUT_SCHEMA, 'Optional custom starter work areas.'),
      collections: arraySchema(STARTER_COLLECTION_INPUT_SCHEMA, 'Optional starter collections.'),
      import: booleanSchema('Import discovered skills immediately after bootstrap.'),
      autoClassify: booleanSchema('Attempt heuristic work area assignment during import.'),
      dryRun: booleanSchema('Preview without writing files.'),
    },
    ['name'],
    'Read from stdin when `--json` is passed.',
  ),
  uninstall: objectSchema(
    {
      name: stringSchema('Installed skill name to remove.'),
      dryRun: booleanSchema('Preview without deleting files.'),
    },
    ['name'],
    'Read from stdin when `--json` is passed.',
  ),
  curate: objectSchema(
    {
      name: stringSchema('Catalog skill name to edit.'),
      workArea: stringSchema('Work area shelf id.'),
      branch: stringSchema('Branch label.'),
      category: enumSchema(CATEGORY_ENUM, 'Category id.'),
      tags: STRING_OR_STRING_ARRAY_SCHEMA,
      labels: STRING_OR_STRING_ARRAY_SCHEMA,
      notes: stringSchema('Curator notes.'),
      trust: enumSchema(TRUST_ENUM, 'Trust level.'),
      whyHere: stringSchema('Why the skill belongs in the library.'),
      description: stringSchema('Description override.'),
      collections: COLLECTION_INPUT_SCHEMA,
      removeFromCollection: stringSchema('Collection id to remove membership from.'),
      featured: booleanSchema('Mark as featured.'),
      clearVerified: booleanSchema('Clear verified flag.'),
      remove: booleanSchema('Remove the skill from the catalog.'),
      yes: booleanSchema('Skip confirmation for destructive actions.'),
      dryRun: booleanSchema('Preview the edit without writing files.'),
    },
    ['name'],
    'Read from stdin when `--json` is passed.',
  ),
  add: catalogEntrySchema('Bundled skill name, GitHub repo, git URL, or local path.', []),
  catalog: UPSTREAM_ENTRY_SCHEMA,
  vendor: UPSTREAM_ENTRY_SCHEMA,
};

export function buildCommandInputSchema(command) {
  return { stdin: STDIN_SCHEMAS[command] ?? null };
}
