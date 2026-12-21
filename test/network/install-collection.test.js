import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { runCommandResult, assertContains } from '../helpers.js';

test('collection install succeeds for project scope with mixed sources', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collection-install-'));
  const homeDir = path.join(tmpDir, 'home');
  fs.mkdirSync(homeDir, { recursive: true });

  try {
    const result = runCommandResult(['install', '--collection', 'test-and-debug', '-p'], {
      cwd: tmpDir,
      env: { ...process.env, HOME: homeDir },
    });
    const combined = `${result.stdout}${result.stderr}`;
    assert.equal(result.status, 0, 'collection install should succeed');
    assertContains(combined, 'Finished: 5 skills completed');

    const installRoot = path.join(tmpDir, '.agents', 'skills');
    ['playwright', 'webapp-testing', 'gh-fix-ci', 'sentry', 'userinterface-wiki'].forEach((skillName) => {
      assert(
        fs.existsSync(path.join(installRoot, skillName, 'SKILL.md')),
        `Expected ${skillName} to be installed into the project collection target`,
      );
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
