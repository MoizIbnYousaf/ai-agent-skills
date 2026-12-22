import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { assertContains, run, runArgs } from './helpers.js';

test('source parser: local path prefix is recognized (dry-run)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-local-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), '---\nname: test-local\ndescription: test\n---\n# Test');
    const output = runArgs(['install', tmpDir, '--dry-run']);
    assertContains(output, 'Dry Run');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('source parser: path traversal in source rejected', () => {
  const output = run('install "../../etc"');
  // Should be treated as a local path or rejected
  const combined = output.toLowerCase();
  assert(
    combined.includes('invalid') ||
      combined.includes('error') ||
      combined.includes('not found') ||
      combined.includes('no skill'),
    'Path traversal source should not succeed silently',
  );
});
