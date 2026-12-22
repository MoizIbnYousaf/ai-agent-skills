import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validateCatalogData } from '../src/catalog/data.js';

test('catalog validation rejects invalid requires graphs', () => {
  const fixture = {
    version: '1.0.0',
    updated: '2026-03-27T00:00:00Z',
    total: 2,
    workAreas: [{ id: 'frontend', title: 'Frontend', description: 'Frontend work.' }],
    collections: [],
    skills: [
      {
        name: 'alpha',
        description: 'Use when testing dependency validation.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Testing',
        author: 'test',
        license: 'MIT',
        source: 'test/repo',
        sourceUrl: 'https://github.com/test/repo',
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'authored',
        whyHere: 'This is a long enough curator note for alpha.',
        requires: ['beta'],
      },
      {
        name: 'beta',
        description: 'Use when testing dependency validation.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Testing',
        author: 'test',
        license: 'MIT',
        source: 'test/repo',
        sourceUrl: 'https://github.com/test/repo',
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'authored',
        whyHere: 'This is a long enough curator note for beta.',
        requires: ['alpha'],
      },
    ],
  };

  const validation = validateCatalogData(fixture);
  assert(
    validation.errors.some((entry) => entry.includes('Dependency cycle detected')),
    'Expected dependency cycle validation error',
  );
});

test('catalog validation rejects duplicate requires entries', () => {
  const fixture = {
    version: '1.0.0',
    updated: '2026-03-27T00:00:00Z',
    total: 2,
    workAreas: [{ id: 'frontend', title: 'Frontend', description: 'Frontend work.' }],
    collections: [],
    skills: [
      {
        name: 'alpha',
        description: 'Use when testing duplicate dependency validation.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Testing',
        author: 'test',
        license: 'MIT',
        source: 'test/repo',
        sourceUrl: 'https://github.com/test/repo',
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'authored',
        whyHere: 'This is a long enough curator note for alpha.',
        requires: ['beta', 'beta'],
      },
      {
        name: 'beta',
        description: 'Use when testing duplicate dependency validation.',
        category: 'development',
        workArea: 'frontend',
        branch: 'Testing',
        author: 'test',
        license: 'MIT',
        source: 'test/repo',
        sourceUrl: 'https://github.com/test/repo',
        origin: 'authored',
        trust: 'reviewed',
        syncMode: 'authored',
        whyHere: 'This is a long enough curator note for beta.',
        requires: [],
      },
    ],
  };

  const validation = validateCatalogData(fixture);
  assert(
    validation.errors.some((entry) => entry.includes('duplicate dependency')),
    'Expected duplicate dependency validation error',
  );
});
