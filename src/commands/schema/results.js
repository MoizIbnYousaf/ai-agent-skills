import { DISTRIBUTION_ENUM, TIER_ENUM } from '../registry.js';
import {
  arraySchema,
  booleanSchema,
  enumSchema,
  integerSchema,
  nullableSchema,
  objectSchema,
  stringSchema,
} from './types.js';

export const SERIALIZED_SKILL = objectSchema(
  {
    name: stringSchema('Skill name.'),
    description: stringSchema('Skill description after sanitization.'),
    workArea: nullableSchema(stringSchema('Work area id.')),
    branch: nullableSchema(stringSchema('Branch label.')),
    category: nullableSchema(stringSchema('Category id.')),
    tier: enumSchema(TIER_ENUM, 'Catalog tier.'),
    distribution: enumSchema(DISTRIBUTION_ENUM, 'Distribution mode.'),
    source: nullableSchema(stringSchema('Source repo or source reference.')),
    installSource: nullableSchema(stringSchema('Install source reference.')),
    trust: nullableSchema(stringSchema('Trust level.')),
    origin: nullableSchema(stringSchema('Origin label.')),
    featured: booleanSchema('Featured flag.'),
    verified: booleanSchema('Verified flag.'),
    tags: arraySchema(stringSchema('Tag.')),
    collections: arraySchema(stringSchema('Collection id.')),
    installState: nullableSchema(stringSchema('Install state label.')),
    whyHere: stringSchema('Curator note after sanitization.'),
  },
  ['name', 'description', 'tier', 'distribution', 'featured', 'verified', 'tags', 'collections', 'whyHere'],
);

const skippedSkills = (reason) =>
  arraySchema(
    objectSchema(
      {
        name: nullableSchema(stringSchema('Skill name.')),
        path: stringSchema('Original path.'),
        reason: stringSchema(reason),
      },
      ['path', 'reason'],
    ),
  );

export const IMPORT_RESULT = objectSchema({
  rootDir: stringSchema('Import root directory.'),
  discoveredCount: integerSchema('Total discovered skill folders, including invalid-name candidates.'),
  importedCount: integerSchema('Imported skills.'),
  copiedCount: integerSchema('Copied skills.'),
  inPlaceCount: integerSchema('In-place imported skills.'),
  autoClassifiedCount: integerSchema('Auto-classified skills.'),
  fallbackWorkflowCount: integerSchema('Skills assigned to workflow as a fallback.'),
  needsCurationCount: integerSchema('Skills still needing manual review.'),
  skippedCount: integerSchema('All skipped candidates.'),
  skippedInvalidNameCount: integerSchema('Skipped invalid-name candidates.'),
  skippedDuplicateCount: integerSchema('Skipped duplicates.'),
  failedCount: integerSchema('Failed candidates.'),
  distribution: objectSchema({}, [], 'Imported skill counts by work area.'),
  imported: arraySchema(
    objectSchema({
      name: stringSchema('Skill name.'),
      path: stringSchema('Catalog path.'),
      workArea: stringSchema('Assigned work area.'),
      copied: booleanSchema('Whether files were copied into the workspace.'),
      autoClassified: booleanSchema('Whether work area was inferred heuristically.'),
      needsCuration: booleanSchema('Whether the skill should be reviewed manually.'),
    }),
  ),
  skipped: skippedSkills('Skip reason.'),
  skippedInvalidNames: skippedSkills('Invalid-name reason.'),
  skippedDuplicates: skippedSkills('Duplicate-skip reason.'),
  failures: arraySchema(
    objectSchema({
      path: stringSchema('Original path.'),
      reason: stringSchema('Failure reason.'),
    }),
  ),
});

const PAGE_COUNTS = {
  total: integerSchema('Total matching items.'),
  returned: integerSchema('Returned items after pagination.'),
  limit: nullableSchema(integerSchema('Requested page size.')),
  offset: integerSchema('Requested offset.'),
  fields: arraySchema(stringSchema('Requested field.')),
};

export const LIST_SUMMARY = objectSchema(
  {
    kind: enumSchema(['summary']),
    ...PAGE_COUNTS,
    filters: objectSchema(
      {
        category: nullableSchema(stringSchema('Category filter.')),
        tags: nullableSchema(stringSchema('Tags filter.')),
        collection: nullableSchema(stringSchema('Collection filter.')),
        workArea: nullableSchema(stringSchema('Work area filter.')),
      },
      [],
    ),
    collection: nullableSchema(
      objectSchema({
        id: stringSchema('Collection id.'),
        title: stringSchema('Collection title.'),
        description: stringSchema('Collection description.'),
      }),
    ),
  },
  ['kind', 'total', 'returned', 'offset', 'fields', 'filters', 'collection'],
);

export const SKILL_ITEM = objectSchema({
  kind: enumSchema(['item']),
  skill: SERIALIZED_SKILL,
});

export const SEARCH_SUMMARY = objectSchema(
  {
    kind: enumSchema(['summary']),
    query: stringSchema('Search query.'),
    ...PAGE_COUNTS,
    filters: objectSchema(
      {
        category: nullableSchema(stringSchema('Category filter.')),
        collection: nullableSchema(stringSchema('Collection filter.')),
        workArea: nullableSchema(stringSchema('Work area filter.')),
      },
      [],
    ),
    suggestions: arraySchema(stringSchema('Fuzzy suggestion.')),
  },
  ['kind', 'query', 'total', 'returned', 'offset', 'fields', 'filters', 'suggestions'],
);

export const COLLECTIONS_SUMMARY = objectSchema({
  kind: enumSchema(['summary']),
  ...PAGE_COUNTS,
});

export const COLLECTION_ITEM = objectSchema({
  kind: enumSchema(['item']),
  collection: objectSchema({
    id: stringSchema('Collection id.'),
    title: stringSchema('Collection title.'),
    description: stringSchema('Collection description.'),
    skillCount: integerSchema('Number of skills in the collection.'),
    installedCount: integerSchema('Installed skills in the collection.'),
    startHere: arraySchema(stringSchema('Recommended first skill.')),
    skills: arraySchema(stringSchema('Skill name.')),
  }),
});

export const SKILL_DETAILS = objectSchema(
  {
    name: stringSchema('Requested skill name.'),
    description: stringSchema('Skill description.'),
    fields: arraySchema(stringSchema('Requested top-level field.'), 'Present only when `--fields` is used.', {
      nullable: true,
    }),
    skill: objectSchema(
      {
        ...SERIALIZED_SKILL.properties,
        sourceUrl: nullableSchema(stringSchema('Canonical source URL.')),
        syncMode: stringSchema('Sync mode.'),
        author: nullableSchema(stringSchema('Author.')),
        license: nullableSchema(stringSchema('License.')),
        labels: arraySchema(stringSchema('Label.')),
        notes: stringSchema('Curator notes.'),
        lastVerified: nullableSchema(stringSchema('Last verification date.')),
        lastUpdated: nullableSchema(stringSchema('Last updated date.')),
      },
      ['syncMode', 'labels', 'notes'],
    ),
    collections: arraySchema(
      objectSchema({
        id: stringSchema('Collection id.'),
        title: stringSchema('Collection title.'),
      }),
    ),
    dependencies: objectSchema({
      dependsOn: arraySchema(stringSchema('Dependency skill.')),
      usedBy: arraySchema(stringSchema('Reverse dependency skill.')),
    }),
    neighboringShelfPicks: arraySchema(stringSchema('Nearby recommendation.')),
    installCommands: arraySchema(stringSchema('Ready-to-run install command.')),
  },
  ['name', 'description', 'skill', 'collections', 'dependencies', 'neighboringShelfPicks', 'installCommands'],
);

export const SKILL_PREVIEW = objectSchema(
  {
    name: stringSchema('Skill name.'),
    sourceType: enumSchema(['house', 'upstream'], 'Preview source type.'),
    description: stringSchema('Skill description, for upstream skills.'),
    whyHere: stringSchema('Curator note, for upstream skills.'),
    path: nullableSchema(stringSchema('Local SKILL.md path for house copies.')),
    installSource: nullableSchema(stringSchema('Install source for upstream skills.')),
    content: nullableSchema(stringSchema('Sanitized preview body.')),
    sanitized: booleanSchema('Whether suspicious content was stripped.'),
    fields: arraySchema(stringSchema('Requested top-level field.'), 'Present only when `--fields` is used.'),
  },
  ['name', 'sourceType', 'content', 'sanitized'],
);

export const MESSAGES = objectSchema({
  messages: arraySchema(
    objectSchema({
      level: stringSchema('Captured log level.'),
      message: stringSchema('Captured message.'),
    }),
  ),
});

export const INSTALL_SUMMARY = objectSchema(
  {
    kind: enumSchema(['summary', 'plan']),
    source: nullableSchema(stringSchema('Remote workspace source when listing.')),
    total: nullableSchema(integerSchema('Total discovered skills when listing.')),
    returned: integerSchema('Returned skills when listing.'),
    limit: nullableSchema(integerSchema('Requested page size when listing.')),
    offset: integerSchema('Requested offset when listing.'),
    fields: arraySchema(stringSchema('Requested field when listing.')),
    requested: nullableSchema(integerSchema('Requested skills in a plan.')),
    resolved: nullableSchema(integerSchema('Resolved skills in a plan.')),
    targets: arraySchema(stringSchema('Install target path.'), 'Present for plan rows.', {
      nullable: true,
    }),
  },
  ['kind'],
);

export const INSTALL_ITEM = objectSchema({
  kind: enumSchema(['item', 'install']),
  skill: objectSchema(
    {
      name: stringSchema('Skill name.'),
      tier: enumSchema(TIER_ENUM, 'Skill tier.'),
      workArea: nullableSchema(stringSchema('Work area when listing.')),
      branch: nullableSchema(stringSchema('Branch when listing.')),
      whyHere: nullableSchema(stringSchema('Curator note when listing.')),
      description: stringSchema('Skill description when listing.'),
      relativeDir: nullableSchema(stringSchema('Folder in the source when listing.')),
      source: nullableSchema(stringSchema('Resolved source reference when planning.')),
    },
    ['name'],
  ),
});

/** Each command adds its own details, such as the new catalog entry. */
export const PLANNED_ACTIONS = objectSchema(
  {
    dryRun: booleanSchema('Always true in this variant.', { const: true }),
    actions: arraySchema(
      objectSchema(
        {
          type: stringSchema('Planned action type.'),
          target: stringSchema('Human-readable target.'),
          detail: nullableSchema(stringSchema('Action detail.')),
        },
        ['type', 'target'],
      ),
    ),
  },
  ['dryRun', 'actions'],
  null,
  { additionalProperties: true },
);

export const NEW_LIBRARY = objectSchema(
  {
    libraryName: stringSchema('Library name.'),
    librarySlug: stringSchema('Slugified directory name.'),
    targetDir: stringSchema('Workspace directory.'),
    files: objectSchema({
      config: stringSchema('Workspace config path.'),
      readme: stringSchema('README path.'),
      skillsJson: stringSchema('skills.json path.'),
      workAreas: stringSchema('WORK_AREAS.md path.'),
    }),
    workAreas: arraySchema(stringSchema('Seeded work area id.')),
    import: nullableSchema(
      objectSchema({
        rootDir: stringSchema('Import root.'),
        discovered: integerSchema('Discovered skills.'),
        skipped: integerSchema('Skipped skills.'),
        failed: integerSchema('Failed candidates.'),
      }),
    ),
  },
  ['libraryName', 'librarySlug', 'targetDir', 'files', 'workAreas'],
);

export const BUILT_DOCS = objectSchema({
  readmePath: stringSchema('README path.'),
  workAreasPath: stringSchema('WORK_AREAS.md path.'),
});

export const CONFIG = objectSchema({
  path: stringSchema('Resolved config path.'),
  config: objectSchema({}),
});

export const CHECK_REPORT = objectSchema({
  checked: integerSchema('Installed skills checked.'),
  updatesAvailable: integerSchema('Potential updates found.'),
  results: arraySchema(
    objectSchema({
      scope: stringSchema('Install scope.'),
      name: stringSchema('Skill name.'),
      status: stringSchema('Check result status.'),
      detail: stringSchema('Human-readable detail.'),
      sourceType: nullableSchema(stringSchema('Recorded source type.')),
    }),
  ),
});

export const DOCTOR_REPORT = objectSchema({
  checks: arraySchema(
    objectSchema({
      name: stringSchema('Check name.'),
      pass: booleanSchema('Whether the check passed.'),
      detail: stringSchema('Check detail.'),
    }),
  ),
  summary: objectSchema({
    passed: integerSchema('Passed checks.'),
    failed: integerSchema('Failed checks.'),
  }),
});

export const VALIDATION_REPORT = objectSchema({
  target: stringSchema('Path that was validated.'),
  ok: booleanSchema('Validation result.'),
  skillDir: stringSchema('Skill folder.'),
  summary: nullableSchema(
    objectSchema({
      name: stringSchema('Skill name.'),
      description: stringSchema('Skill description.'),
      totalSize: integerSchema('Folder size in bytes.'),
      skillMdSize: integerSchema('SKILL.md size in bytes.'),
    }),
  ),
  errors: arraySchema(stringSchema('Validation error.')),
  warnings: arraySchema(stringSchema('Validation warning.')),
});

export const VERSION_INFO = objectSchema({
  version: stringSchema('CLI version.'),
});

const ARGUMENT = objectSchema(
  {
    name: stringSchema('Argument name.'),
    required: booleanSchema('Whether the argument must be given.'),
    type: stringSchema('Argument type.'),
  },
  ['name', 'required'],
);

const FLAG = objectSchema(
  {
    option: stringSchema('Spelling on the command line.'),
    name: stringSchema('Name in JSON input.'),
    type: stringSchema('Flag type.'),
    enum: arraySchema(stringSchema('Accepted value.')),
    default: { description: 'Default value, of the type of the flag.' },
    description: stringSchema('What the flag does.'),
    alias: stringSchema('Short form.'),
  },
  ['option', 'name', 'type'],
);

export const CLI_DESCRIPTION = objectSchema({
  binary: stringSchema('CLI binary name.'),
  version: stringSchema('CLI version.'),
  defaults: objectSchema({
    interactiveOutput: stringSchema('TTY default output format.'),
    nonTtyOutput: stringSchema('Non-TTY default output format.'),
  }),
  sharedEnums: objectSchema({
    format: arraySchema(stringSchema('Format value.')),
    workArea: arraySchema(stringSchema('Work area enum.')),
    category: arraySchema(stringSchema('Category enum.')),
    trust: arraySchema(stringSchema('Trust enum.')),
    tier: arraySchema(stringSchema('Tier enum.')),
    distribution: arraySchema(stringSchema('Distribution enum.')),
    origin: arraySchema(stringSchema('Origin enum.')),
    syncMode: arraySchema(stringSchema('Sync mode enum.')),
  }),
  globalFlags: arraySchema(FLAG),
  commands: arraySchema(
    objectSchema({
      name: stringSchema('Command name.'),
      aliases: arraySchema(stringSchema('Other name for the command.')),
      summary: stringSchema('Command summary.'),
      args: arraySchema(ARGUMENT),
      flags: arraySchema(FLAG),
      inputSchema: objectSchema({}),
      outputSchema: objectSchema({}),
    }),
    'Command schemas.',
  ),
});
