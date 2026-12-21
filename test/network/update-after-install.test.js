import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { CLI, assertContains } from '../helpers.js';

test('cataloged upstream update succeeds immediately after install', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-update-'));
  try {
    execFileSync(process.execPath, [CLI, 'install', 'frontend-design', '--agent', 'project'], {
      encoding: 'utf8',
      cwd: tmpDir,
    });
    const output = execFileSync(process.execPath, [CLI, 'update', 'frontend-design', '--agent', 'project'], {
      encoding: 'utf8',
      cwd: tmpDir,
    });
    assertContains(output, 'Updated: frontend-design');
    assertContains(output, 'github:anthropics/skills');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
