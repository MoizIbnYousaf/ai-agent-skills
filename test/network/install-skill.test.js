import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { CLI, runArgs, assertContains } from '../helpers.js';

test('cataloged upstream nested install succeeds for project agent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-nested-'));
  try {
    const output = execFileSync(
      process.execPath,
      [CLI, 'install', 'figma-implement-design', '--agent', 'project'],
      {
        encoding: 'utf8',
        cwd: tmpDir,
      },
    );
    assertContains(output, 'Finished: 1 skill completed');
    const installDir = path.join(tmpDir, '.skills', 'figma-implement-design');
    assert(
      fs.existsSync(path.join(installDir, 'SKILL.md')),
      'Expected figma-implement-design to install into the project agent path',
    );
    const meta = JSON.parse(fs.readFileSync(path.join(installDir, '.skill-meta.json'), 'utf8'));
    assert.equal(meta.sourceType, 'github');
    assert.equal(meta.subpath, 'skills/.curated/figma-implement-design');
    assertContains(meta.installSource, 'openai/skills/skills/.curated/figma-implement-design');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('nested GitHub skill path install dry-run works', () => {
  const output = runArgs([
    'install',
    'anthropics/skills/skills/frontend-design',
    '--agent',
    'project',
    '--dry-run',
  ]);
  assertContains(output, 'Dry Run');
  assertContains(output, 'anthropics/skills/skills/frontend-design');
});
