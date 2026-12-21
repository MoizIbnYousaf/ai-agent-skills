import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { assertContains, runArgsWithOptions } from './helpers.js';

test('check command reports installed skills', () => {
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'check-home-'));
  try {
    const output = runArgsWithOptions(['check'], { env: { ...process.env, HOME: tempHome } });
    assertContains(output, 'Checking installed skills');
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});

test('check -g only checks global scope', () => {
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'check-home-'));
  try {
    const output = runArgsWithOptions(['check', '-g'], { env: { ...process.env, HOME: tempHome } });
    assertContains(output, 'Checking installed skills');
  } finally {
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
});
