import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { runArgsWithOptions, assertContains } from '../helpers.js';

test('update --project refreshes project-scope upstream installs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-update-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-home-'));
  try {
    runArgsWithOptions(['install', 'frontend-design', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const output = runArgsWithOptions(['update', 'frontend-design', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    assertContains(output, 'Updated: frontend-design');
    assertContains(output, 'Target: project');
    assert(
      fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'frontend-design', 'SKILL.md')),
      'Expected project-scope install to remain in .agents/skills',
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});
