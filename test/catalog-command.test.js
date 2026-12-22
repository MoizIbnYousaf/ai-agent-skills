import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadCatalogData } from '../src/catalog/data.js';
import { createLibraryContext } from '../src/library/context.js';
import { buildUpstreamCatalogEntry, addUpstreamSkillFromDiscovery } from '../src/catalog/mutations.js';
import { assertContains, createRepoCopy, restoreCatalogFiles, snapshotCatalogFiles } from './helpers.js';

// These tests edit the catalog, so they run against a private copy of the repository.
const { ROOT, runCommandResult } = createRepoCopy();

test('catalog command fails fast when --skill is missing', () => {
  const result = runCommandResult(['catalog', 'openai/skills']);
  assert(result.status !== 0, 'catalog should fail without --skill');
  assertContains(`${result.stdout}${result.stderr}`, 'requires --skill');
});

test('upstream catalog entries are forced to upstream/live metadata', () => {
  const data = loadCatalogData();
  const entry = buildUpstreamCatalogEntry({
    source: 'openai/skills',
    parsed: { type: 'github', owner: 'openai', repo: 'skills', url: 'https://github.com/openai/skills' },
    discoveredSkill: {
      name: 'tmp-upstream-skill',
      description: 'Use when testing upstream metadata construction.',
      relativeDir: 'skills/tmp-upstream-skill',
      frontmatter: { author: 'OpenAI', license: 'MIT' },
    },
    fields: {
      workArea: 'frontend',
      branch: 'Testing',
      whyHere: 'This is a real whyHere long enough to satisfy the editorial placement rules.',
      trust: 'reviewed',
      tags: 'test,upstream',
      labels: 'editorial',
    },
    existingCatalog: data,
  });

  assert.equal(entry.tier, 'upstream');
  assert.equal(entry.distribution, 'live');
  assert.equal(entry.vendored, false);
  assert.equal(entry.installSource, 'openai/skills/skills/tmp-upstream-skill');
});

test('upstream catalog entries preserve explicit GitHub refs in installSource and sourceUrl', () => {
  const data = loadCatalogData();
  const entry = buildUpstreamCatalogEntry({
    source: 'https://github.com/openai/skills/tree/dev',
    parsed: {
      type: 'github',
      owner: 'openai',
      repo: 'skills',
      url: 'https://github.com/openai/skills',
      ref: 'dev',
    },
    discoveredSkill: {
      name: 'tmp-upstream-ref-skill',
      description: 'Use when testing GitHub ref preservation.',
      relativeDir: 'skills/tmp-upstream-ref-skill',
      frontmatter: { author: 'OpenAI', license: 'MIT' },
    },
    fields: {
      workArea: 'frontend',
      branch: 'Testing',
      whyHere: 'This is a real whyHere long enough to satisfy the editorial placement rules.',
      trust: 'reviewed',
      tags: 'test,upstream',
      labels: 'editorial',
    },
    existingCatalog: data,
  });

  assert.equal(
    entry.installSource,
    'https://github.com/openai/skills/tree/dev/skills/tmp-upstream-ref-skill',
  );
  assert.equal(entry.sourceUrl, 'https://github.com/openai/skills/tree/dev/skills/tmp-upstream-ref-skill');
});

test('upstream catalog addition can append collection membership', () => {
  const snapshot = snapshotCatalogFiles(ROOT);
  const skillName = `tmp-upstream-${Date.now()}`;

  try {
    const nextData = addUpstreamSkillFromDiscovery(
      {
        source: 'openai/skills',
        parsed: { type: 'github', owner: 'openai', repo: 'skills', url: 'https://github.com/openai/skills' },
        discoveredSkill: {
          name: skillName,
          description: 'Use when testing upstream collection membership.',
          relativeDir: `skills/${skillName}`,
          frontmatter: { author: 'OpenAI', license: 'MIT' },
        },
        fields: {
          workArea: 'frontend',
          branch: 'Testing',
          whyHere:
            'This is a real whyHere long enough to verify collection membership on upstream additions.',
          trust: 'reviewed',
          tags: 'test,upstream',
          labels: 'editorial',
          collections: 'build-systems',
        },
      },
      createLibraryContext(ROOT, 'bundled'),
    );

    const collection = nextData.collections.find((entry) => entry.id === 'build-systems');
    assert(collection, 'build-systems collection should exist');
    assert(
      collection.skills.includes(skillName),
      'new upstream skill should be added to the requested collection',
    );
  } finally {
    restoreCatalogFiles(snapshot);
  }
});
