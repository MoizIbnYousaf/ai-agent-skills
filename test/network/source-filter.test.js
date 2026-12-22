import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { runArgs, runCommandResult, assertContains, createWorkspaceFixture } from '../helpers.js';

test('catalog --dry-run previews upstream catalog additions without mutating the workspace', () => {
  const fixture = createWorkspaceFixture();
  try {
    const before = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    const result = runCommandResult(
      [
        'catalog',
        'openai/skills',
        '--skill',
        'linear',
        '--area',
        'workflow',
        '--branch',
        'Linear',
        '--why',
        'This dry run should preview the upstream catalog entry without writing it.',
        '--dry-run',
        '--format',
        'json',
      ],
      {
        cwd: fixture.workspaceDir,
        rawFormat: true,
      },
    );
    assert.equal(result.status, 0, `catalog --dry-run should succeed: ${result.stdout}${result.stderr}`);

    const parsed = JSON.parse(result.stdout);
    assert.equal(parsed.command, 'catalog');
    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.data.dryRun, true);
    assert(parsed.data.entry, 'Expected catalog dry-run to include the entry preview');

    const after = JSON.parse(fs.readFileSync(path.join(fixture.workspaceDir, 'skills.json'), 'utf8'));
    assert.equal(
      JSON.stringify(after),
      JSON.stringify(before),
      'catalog dry-run should not change skills.json',
    );
  } finally {
    fixture.cleanup();
  }
});

test('source parser: owner/repo@skill extracts skill filter (dry-run)', () => {
  const output = runArgs(['install', 'anthropics/skills@frontend-design', '--dry-run']);
  assertContains(output, 'Dry Run');
  assertContains(output, 'anthropics/skills');
});
