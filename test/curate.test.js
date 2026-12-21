import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { loadCatalogData } from '../src/catalog/data.js';
import { generatedDocsAreInSync } from '../src/catalog/docs.js';
import { assertContains, createRepoCopy, restoreCatalogFiles, snapshotCatalogFiles } from './helpers.js';

// These tests edit the catalog, so they run against a private copy of the repository.
const { runCommandResult, ROOT } = createRepoCopy();

test('curate review command prints the derived queue', () => {
  const result = runCommandResult(['curate', 'review']);
  assert.equal(result.status, 0, 'curate review should succeed');
  assertContains(result.stdout, 'Needs Review');
});

test('curate command updates a skill field and regenerates docs', () => {
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const result = runCommandResult([
      'curate',
      'frontend-design',
      '--notes',
      'Temporary test note from the CLI suite.',
    ]);
    assert.equal(result.status, 0, 'curate should succeed');

    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const skill = data.skills.find((entry) => entry.name === 'frontend-design');
    assert.equal(skill.notes, 'Temporary test note from the CLI suite.');

    const sync = generatedDocsAreInSync(loadCatalogData());
    assert(sync.readmeMatches, 'README should stay synced after curate');
    assert(sync.workAreasMatches, 'WORK_AREAS should stay synced after curate');
  } finally {
    restoreCatalogFiles(snapshot);
  }
});

test('curate --json reads payload from stdin', () => {
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const result = runCommandResult(['curate', '--json'], {
      rawFormat: true,
      input: JSON.stringify({
        name: 'frontend-design',
        notes: 'Temporary JSON payload note from the CLI suite.',
      }),
    });
    assert.equal(result.status, 0, `curate --json should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const skill = data.skills.find((entry) => entry.name === 'frontend-design');

    assert.equal(parsed.command, 'curate');
    assert.equal(parsed.status, 'ok');
    assert.equal(skill.notes, 'Temporary JSON payload note from the CLI suite.');
  } finally {
    restoreCatalogFiles(snapshot);
  }
});

test('curate --dry-run previews edits without mutating the catalog', () => {
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const before = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const result = runCommandResult(
      ['curate', 'frontend-design', '--notes', 'Dry-run note', '--dry-run', '--format', 'json'],
      {
        rawFormat: true,
      },
    );
    assert.equal(result.status, 0, `curate --dry-run should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.command, 'curate');
    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.data.dryRun, true);
    assert.equal(parsed.data.skill.notes, 'Dry-run note');

    const after = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    assert.equal(
      JSON.stringify(after),
      JSON.stringify(before),
      'curate dry-run should not change skills.json',
    );
  } finally {
    restoreCatalogFiles(snapshot);
  }
});

test('curate command can add a skill to a collection', () => {
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const result = runCommandResult(['curate', 'frontend-design', '--collection', 'build-systems']);
    assert.equal(result.status, 0, 'curate add-to-collection should succeed');

    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const collection = data.collections.find((entry) => entry.id === 'build-systems');
    assert(collection.skills.includes('frontend-design'), 'frontend-design should be added to build-systems');

    const sync = generatedDocsAreInSync(loadCatalogData());
    assert(sync.readmeMatches, 'README should stay synced after curate collection add');
    assert(sync.workAreasMatches, 'WORK_AREAS should stay synced after curate collection add');
  } finally {
    restoreCatalogFiles(snapshot);
  }
});

test('curate command can remove a skill from a selected collection', () => {
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const result = runCommandResult(['curate', 'frontend-design', '--remove-from-collection', 'build-apps']);
    assert.equal(result.status, 0, 'curate remove-from-collection should succeed');

    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    const buildApps = data.collections.find((entry) => entry.id === 'build-apps');
    const myPicks = data.collections.find((entry) => entry.id === 'my-picks');
    assert(
      !buildApps.skills.includes('frontend-design'),
      'frontend-design should be removed from build-apps',
    );
    assert(
      myPicks.skills.includes('frontend-design'),
      'frontend-design should stay in unrelated collections',
    );

    const sync = generatedDocsAreInSync(loadCatalogData());
    assert(sync.readmeMatches, 'README should stay synced after curate collection removal');
    assert(sync.workAreasMatches, 'WORK_AREAS should stay synced after curate collection removal');
  } finally {
    restoreCatalogFiles(snapshot);
  }
});

test('curate --remove --yes removes a temporary vendored skill', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'curate-remove-'));
  const skillName = `curate-remove-${Date.now()}`;
  const destFolder = path.join(ROOT, 'skills', skillName);
  const snapshot = snapshotCatalogFiles(ROOT);

  try {
    const skillDir = path.join(tmpDir, 'skills', skillName);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      `---\nname: ${skillName}\ndescription: Temporary curated remove test\n---\n# Test`,
    );

    const vendorResult = runCommandResult([
      'vendor',
      tmpDir,
      '--skill',
      skillName,
      '--area',
      'frontend',
      '--branch',
      'Testing',
      '--why',
      'This is a real whyHere long enough to support the temporary remove test.',
    ]);
    assert.equal(vendorResult.status, 0, 'vendor should succeed before remove');
    assert(fs.existsSync(destFolder), 'vendored folder should exist before remove');

    const removeResult = runCommandResult(['curate', skillName, '--remove', '--yes']);
    assert.equal(removeResult.status, 0, 'curate remove should succeed');

    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
    assert(
      !data.skills.some((entry) => entry.name === skillName),
      'temporary skill should be removed from skills.json',
    );
    assert(!fs.existsSync(destFolder), 'temporary vendored folder should be removed');
  } finally {
    if (fs.existsSync(destFolder)) {
      fs.rmSync(destFolder, { recursive: true, force: true });
    }
    restoreCatalogFiles(snapshot);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
