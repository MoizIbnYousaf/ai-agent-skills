import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { assertContains, createRepoCopy, createWorkspaceFixture, seedWorkspaceCatalog } from './helpers.js';

// These tests edit the catalog, so they run against a private copy of the repository.
const { runArgs, runCommandResult } = createRepoCopy();

test('build-docs --dry-run previews doc generation without writing files', () => {
  const fixture = createWorkspaceFixture();
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const readmeBefore = fs.readFileSync(path.join(fixture.workspaceDir, 'README.md'), 'utf8');

    const result = runCommandResult(['build-docs', '--dry-run', '--format', 'text'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
    });
    assert.equal(result.status, 0, `build-docs --dry-run should succeed: ${result.stdout}${result.stderr}`);
    assertContains(result.stdout, 'Dry Run');

    const readmeAfter = fs.readFileSync(path.join(fixture.workspaceDir, 'README.md'), 'utf8');
    assert.equal(readmeBefore, readmeAfter, 'build-docs dry-run should not change README.md');
  } finally {
    fixture.cleanup();
  }
});

test('build-docs --dry-run --format json emits structured dry-run result', () => {
  const fixture = createWorkspaceFixture();
  try {
    seedWorkspaceCatalog(fixture.workspaceDir);
    const result = runCommandResult(['build-docs', '--dry-run', '--format', 'json'], {
      cwd: fixture.workspaceDir,
      rawFormat: true,
    });
    assert.equal(
      result.status,
      0,
      `build-docs --dry-run json should succeed: ${result.stdout}${result.stderr}`,
    );
    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.data.dryRun, true);
    assert(Array.isArray(parsed.data.actions), 'Expected actions array in dry-run output');
    assert(parsed.data.actions.length > 0, 'Expected at least one action in dry-run output');
  } finally {
    fixture.cleanup();
  }
});

test('build-docs --format json accepts dryRun flag in schema introspection', () => {
  const output = runArgs(['help', 'build-docs', '--format', 'json']);
  const parsed = JSON.parse(output);
  const commands = parsed.data.commands || [];
  const buildDocsCmd = commands.find((c) => c.name === 'build-docs');
  assert(buildDocsCmd, 'Expected build-docs command in schema');
  assert(
    buildDocsCmd.flags.some((flag) => flag.name === 'dryRun' || flag.name === 'dry-run'),
    'Expected dryRun flag in build-docs schema',
  );
});
