import { VERSION } from '../package-info.js';
import fs from 'node:fs';

import { README_MARKERS, writeGeneratedDocs } from '../catalog/docs.js';
import { currentCatalogTimestamp, normalizeListInput } from '../catalog/mutations.js';
import { formatWorkAreaTitle } from '../catalog/skill.js';

function buildWorkspaceReadmeTemplate(libraryName) {
  return `<h1 align="center">${libraryName}</h1>

<p align="center">
  <strong>A personal library of agent skills.</strong>
</p>

<p align="center">
  Your own shelves, managed with ai-agent-skills.
</p>

<!-- GENERATED:library-stats:start -->
<!-- GENERATED:library-stats:end -->

## Library

This workspace is your library root.

Use \`ai-agent-skills\` to keep the catalog, house copies, and generated docs in sync.

## Shelves

<!-- GENERATED:shelf-table:start -->
<!-- GENERATED:shelf-table:end -->

## Collections

<!-- GENERATED:collection-table:start -->
<!-- GENERATED:collection-table:end -->

## Sources

<!-- GENERATED:source-table:start -->
<!-- GENERATED:source-table:end -->
`;
}

const DEFAULT_WORKSPACE_WORK_AREAS = [
  {
    id: 'frontend',
    title: 'Frontend',
    description: 'Interfaces, design systems, browser work, and product polish.',
  },
  {
    id: 'backend',
    title: 'Backend',
    description: 'Systems, data, security, and runtime operations.',
  },
  {
    id: 'mobile',
    title: 'Mobile',
    description: 'Native apps, React Native, device testing, and mobile delivery.',
  },
  {
    id: 'workflow',
    title: 'Workflow',
    description: 'Files, docs, planning, and release work.',
  },
  {
    id: 'agent-engineering',
    title: 'Agent Engineering',
    description: 'Prompts, tools, evaluation, orchestration, and agent runtime design.',
  },
];

function normalizeWorkspaceWorkAreas(workAreas) {
  if (workAreas === undefined) {
    return DEFAULT_WORKSPACE_WORK_AREAS.map((area) => ({ ...area }));
  }

  if (!Array.isArray(workAreas) || workAreas.length === 0) {
    throw new Error('init-library JSON payload requires workAreas to be a non-empty array when provided.');
  }

  return workAreas.map((area) => {
    if (typeof area === 'string') {
      const id = String(area).trim();
      if (!id) {
        throw new Error('workAreas entries must not be blank.');
      }
      const existing = DEFAULT_WORKSPACE_WORK_AREAS.find((candidate) => candidate.id === id);
      return existing ? { ...existing } : { id, title: formatWorkAreaTitle(id), description: '' };
    }

    if (!area || typeof area !== 'object' || Array.isArray(area)) {
      throw new Error('workAreas entries must be strings or objects.');
    }

    const id = String(area.id || '').trim();
    if (!id) {
      throw new Error('Each workAreas object must include an id.');
    }

    const existing = DEFAULT_WORKSPACE_WORK_AREAS.find((candidate) => candidate.id === id);
    return {
      id,
      title: String(area.title || existing?.title || formatWorkAreaTitle(id)).trim(),
      description: String(area.description || existing?.description || '').trim(),
    };
  });
}

function normalizeStarterCollections(collections) {
  if (collections === undefined) {
    return [];
  }

  if (!Array.isArray(collections)) {
    throw new Error('init-library JSON payload requires collections to be an array when provided.');
  }

  return collections.map((collection) => {
    if (typeof collection === 'string') {
      const id = String(collection).trim();
      if (!id) {
        throw new Error('collections entries must not be blank.');
      }
      return {
        id,
        title: formatWorkAreaTitle(id),
        description: '',
        skills: [],
      };
    }

    if (!collection || typeof collection !== 'object' || Array.isArray(collection)) {
      throw new Error('collections entries must be strings or objects.');
    }

    const id = String(collection.id || '').trim();
    if (!id) {
      throw new Error('Each collections object must include an id.');
    }

    return {
      id,
      title: String(collection.title || formatWorkAreaTitle(id)).trim(),
      description: String(collection.description || '').trim(),
      skills: Array.isArray(collection.skills) ? collection.skills : [],
    };
  });
}

export function normalizeAreasFlag(value) {
  if (value == null) return undefined;
  const parsed = normalizeListInput(value);
  if (parsed.length === 0) {
    throw new Error('--areas requires at least one non-empty work area id.');
  }
  return parsed;
}

function readIfExists(targetPath) {
  try {
    return fs.readFileSync(targetPath, 'utf8');
  } catch {
    return null;
  }
}

function hasGeneratedReadmeMarkers(content) {
  if (!content) return false;
  return Object.values(README_MARKERS).every(
    ([start, end]) => content.includes(start) && content.includes(end),
  );
}

function buildManagedReadmeSection() {
  return [
    '## Managed Library',
    '',
    'This repo is initialized as an `ai-agent-skills` workspace.',
    '',
    'Use `ai-agent-skills` to keep the catalog, shelf docs, and house copies in sync.',
    '',
    '<!-- GENERATED:library-stats:start -->',
    '<!-- GENERATED:library-stats:end -->',
    '',
    '### Shelves',
    '',
    '<!-- GENERATED:shelf-table:start -->',
    '<!-- GENERATED:shelf-table:end -->',
    '',
    '### Collections',
    '',
    '<!-- GENERATED:collection-table:start -->',
    '<!-- GENERATED:collection-table:end -->',
    '',
    '### Sources',
    '',
    '<!-- GENERATED:source-table:start -->',
    '<!-- GENERATED:source-table:end -->',
    '',
  ].join('\n');
}

export function ensureWorkspaceReadme(context, libraryName) {
  const existing = readIfExists(context.readmePath);
  if (!existing) {
    fs.writeFileSync(context.readmePath, buildWorkspaceReadmeTemplate(libraryName));
    return { created: true, appended: false, preserved: false };
  }

  if (hasGeneratedReadmeMarkers(existing)) {
    return { created: false, appended: false, preserved: false };
  }

  const trimmed = existing.endsWith('\n') ? existing : `${existing}\n`;
  fs.writeFileSync(context.readmePath, `${trimmed}\n${buildManagedReadmeSection()}`);
  return { created: false, appended: true, preserved: false };
}

export function ensureWorkspaceWorkAreasFile(context, starterData) {
  if (fs.existsSync(context.workAreasPath)) {
    return { created: false, preserved: true };
  }

  writeGeneratedDocs(starterData, context);
  return { created: true, preserved: false };
}

export function createStarterLibraryData(libraryName, librarySlug, options = {}) {
  return {
    version: VERSION,
    updated: currentCatalogTimestamp(),
    total: 0,
    workAreas: normalizeWorkspaceWorkAreas(options.workAreas),
    collections: normalizeStarterCollections(options.collections),
    skills: [],
    libraryName,
    librarySlug,
  };
}
