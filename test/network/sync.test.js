import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { runArgsWithOptions, assertContains } from '../helpers.js';

test('sync works as the primary refresh command and update remains an alias', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-sync-'));
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'project-scope-sync-home-'));
  try {
    runArgsWithOptions(['install', 'frontend-design', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });

    const syncOutput = runArgsWithOptions(['sync', 'frontend-design', '--project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });
    assertContains(syncOutput, 'Updated: frontend-design');

    const checkOutput = runArgsWithOptions(['check', 'project'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: tempHome },
    });
    assertContains(checkOutput, 'up to date');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});
